import { expect, test } from "@playwright/test";
import { writeEvidence } from "../../scripts/evidence.mjs";
import type {
  ActionResult,
  ConfigDTO,
  SnapshotDTO,
  TransactionDTO,
} from "../../apps/api/src/types";

test("PTT loads a depleted account, preserves accounting and enables the next passage", async ({
  page,
  request,
}) => {
  page.setDefaultTimeout(15000);
  const config: ConfigDTO = await (await request.get("/api/config")).json();
  expect(config.instance).toMatch(/^e2e-/);
  expect(config.topUpEnabled).toBe(true);
  const snapshot = async (): Promise<SnapshotDTO> =>
    (await request.get("/api/snapshot")).json();
  const before = await snapshot();
  const customer = config.customers[1];
  const vehicle = config.vehicles.find((v) => v.customerId === customer.id)!;
  const balance = (state: SnapshotDTO) =>
    state.customers.find((c) => c.id === customer.id)!.balanceKurus;
  expect(balance(before)).toBe("0");
  const rejection = await request.post("/api/ptt/top-ups", {
    headers: { "x-demo-institution": "kgm" },
    data: {
      topUpId: "0x" + "a".repeat(64),
      customerId: customer.id,
      amountKurus: "10000",
    },
  });
  expect(rejection.status()).toBe(403);
  expect((await snapshot()).blockNumber).toBe(before.blockNumber);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "HGS simülasyonu" }),
  ).toBeVisible();
  const next = page.getByRole("button", { name: /Yeni geçişe hazırlan/ });
  if (await next.isVisible()) await next.click();
  await page
    .getByRole("combobox", { name: "Araç / plaka" })
    .selectOption(vehicle.plate);
  await page
    .getByRole("radio", { name: config.routes[0].name, exact: true })
    .check();
  await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
  await expect(page.getByRole("alert")).toContainText("Kullanılabilir bakiye");
  await page.locator(".top-up-panel summary").click();
  await page
    .getByLabel("HGS hesabı", { exact: true })
    .selectOption(customer.id);
  await page.getByLabel("Yükleme tutarı (TL)").fill("125,50");
  await page.getByRole("button", { name: "Bakiye yükle", exact: true }).click();
  await expect(page.locator(".top-up-panel [role=status]")).toContainText(
    "125,50 TL bakiye yüklemesi zincirde onaylandı",
  );
  const loaded = await snapshot();
  expect(balance(loaded)).toBe("12550");
  expect(BigInt(loaded.totalKurus) - BigInt(before.totalKurus)).toBe(12550n);
  expect(loaded.conserved).toBe(true);
  const event = loaded.topUps!.at(-1)!;
  expect(event.name).toBe("BalanceToppedUp");
  const tx: TransactionDTO = await (
    await request.get(`/api/transactions/${event.transactionHash}`)
  ).json();
  expect(tx.from.toLowerCase()).toBe(config.pttAddress.toLowerCase());
  expect(tx.decodedCall?.name).toBe("topUpBalance");
  expect(tx.status).toBe("CONFIRMED");
  const replay = await request.post("/api/ptt/top-ups", {
    headers: { "x-demo-institution": "ptt" },
    data: {
      topUpId: event.args.topUpId,
      customerId: customer.id,
      amountKurus: "12550",
    },
  });
  expect(replay.status()).toBe(200);
  const replayResult: ActionResult = await replay.json();
  expect(replayResult.transactionHash).toBe(tx.hash);
  expect(replayResult.duplicate).toBe(true);
  expect((await snapshot()).blockNumber).toBe(loaded.blockNumber);
  const conflict = await request.post("/api/ptt/top-ups", {
    headers: { "x-demo-institution": "ptt" },
    data: {
      topUpId: event.args.topUpId,
      customerId: customer.id,
      amountKurus: "12551",
    },
  });
  expect(conflict.status()).toBe(409);
  await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
  await expect(
    page.getByText("Zincir dışı talep", { exact: true }),
  ).toBeVisible();
  for (const [actor, action, stage] of [
    ["KGM", "Geçişi Onayla ve Blokzincire Kaydet", "Kayıtlı"],
    ["PTT / HGS", "Tahsilat Yap", "Tahsil edildi"],
    ["PTT / HGS", "Geliri Dağıt", "Tamamlandı"],
  ]) {
    await page.getByRole("button", { name: actor, exact: true }).click();
    await page.getByRole("button", { name: new RegExp(action) }).click();
    await expect(page.locator(".passage-ident .tag")).toHaveText(stage);
  }
  const after = await snapshot();
  expect(balance(after)).toBe("2550");
  expect(after.totalKurus).toBe(loaded.totalKurus);
  expect(after.conserved).toBe(true);
  await expect(page.locator(".project-credit")).toContainText(
    "Abdullah Canberk Ovayurt & Şeyda Benli",
  );
  expect(
    (await request.get("/favicon.png")).headers()["content-type"],
  ).toContain("image/png");
  await page.goto(
    `/explorer?block=${event.blockNumber}&tx=${event.transactionHash}&tab=transactions`,
  );
  await expect(page.getByTestId("decoded-call")).toContainText("topUpBalance");
  await expect(page.locator(".project-credit")).toContainText("BBG664");
  await writeEvidence("balance-top-up.json", "e2e", {
    timestamp: new Date().toISOString(),
    result: "PASS",
    instance: config.instance,
    transaction: tx,
    previousBalanceKurus: balance(before),
    loadedBalanceKurus: balance(loaded),
    finalBalanceKurus: balance(after),
    topUpKurus: "12550",
    conserved: after.conserved,
    duplicateReusedHash: true,
    unauthorizedRejected: true,
    conflictRejected: true,
    faviconVerified: true,
    projectCreditVerified: true,
  });
});
