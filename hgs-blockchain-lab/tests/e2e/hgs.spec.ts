import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeEvidence } from "../../scripts/evidence.mjs";
import { verifyObserver } from "./observer-flow";
import type {
  ActionResult,
  ConfigDTO,
  PassageDTO,
  SnapshotDTO,
  TransactionDTO,
  BlockDTO,
} from "../../apps/api/src/types";

test("three-action passages, tabbed workspaces, responsive layout and preserved chain", async ({
  page,
  request,
  browser,
}) => {
  const config: ConfigDTO = await (await request.get("/api/config")).json();
  expect(config.instance).toMatch(/^e2e-/);
  const errors: string[] = [],
    external: string[] = [];
  const origin = new URL(process.env.LAB_BASE_URL ?? "http://127.0.0.1:8080")
    .origin;
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    external.push(url);
    return route.abort("internetdisconnected");
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const snapshot = async (): Promise<SnapshotDTO> =>
    (await request.get("/api/snapshot")).json();
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "HGS simülasyonu" }),
  ).toBeVisible();
  const initial = await snapshot();
  const primary = await page
    .getByRole("button", { name: /^Geçiş Yap/ })
    .boundingBox();
  expect(primary!.y + primary!.height).toBeLessThanOrEqual(768);
  await tab("Geçiş").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Geçmiş")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tab("Mutabakat")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(tab("Geçiş")).toHaveAttribute("aria-selected", "true");
  expect((await snapshot()).blockNumber).toBe(initial.blockNumber);
  const low = config.vehicles.find(
    (v) => v.customerId === config.customers[1].id,
  )!;
  await page
    .getByRole("combobox", { name: "Araç / plaka" })
    .selectOption(low.plate);
  await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Zincire işlem gönderilmedi",
  );
  expect((await snapshot()).blockNumber).toBe(initial.blockNumber);
  await page
    .getByRole("combobox", { name: "Araç / plaka" })
    .selectOption(config.vehicles[0].plate);
  await page.locator(".reading-experiments summary").click();
  await page
    .getByRole("combobox", { name: "Okuma durumu" })
    .selectOption("conflict");
  await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Etiket ve plaka çelişiyor",
  );
  expect((await snapshot()).blockNumber).toBe(initial.blockNumber);
  await page
    .getByRole("combobox", { name: "Okuma durumu" })
    .selectOption("normal");
  await page.locator(".reading-experiments summary").click();
  const allTransactions: TransactionDTO[] = [],
    passages: PassageDTO[] = [];
  let draftPreserved = false,
    pendingPreserved = false;
  for (const [index, route] of config.routes.entries()) {
    const op = config.operators.find((o) => o.key === route.operatorKey)!;
    if (index)
      await page.getByRole("button", { name: /Yeni geçişe hazırlan/ }).click();
    await page.getByRole("radio", { name: route.name, exact: true }).check();
    await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
    await expect(
      page.getByText("Zincir dışı talep", { exact: true }),
    ).toBeVisible();
    const passageId = await page.evaluate(
      () => JSON.parse(localStorage.getItem("hgs-lab-draft-v1")!).id,
    );
    await tab("Geçmiş").click();
    await tab("Mutabakat").click();
    await tab("Geçiş").click();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("hgs-lab-draft-v1")!).id,
      ),
    ).toBe(passageId);
    await expect(
      page.getByText("Zincir dışı talep", { exact: true }),
    ).toBeVisible();
    draftPreserved = true;
    const steps = [
      {
        actor: op.name,
        label: "Geçişi Onayla ve Blokzincire Kaydet",
        path: `/api/operators/${op.key}/passages`,
        target: 1,
      },
      {
        actor: "PTT / HGS",
        label: "Tahsilat Yap",
        path: `/api/ptt/passages/${passageId}/collect`,
        target: 2,
      },
      {
        actor: "PTT / HGS",
        label: "Geliri Dağıt",
        path: `/api/ptt/passages/${passageId}/distribute`,
        target: 3,
      },
    ];
    for (const step of steps) {
      await page.getByRole("button", { name: step.actor, exact: true }).click();
      const button = page.getByRole("button", { name: new RegExp(step.label) });
      await expect(button).toBeEnabled();
      if (!index && step.target === 1) {
        const box = await button.boundingBox();
        expect(box!.y + box!.height).toBeLessThanOrEqual(768);
        await page.screenshot({
          path: "docs/testing/evidence/dashboard-action-desktop.png",
          fullPage: true,
        });
      }
      let releaseResponse: (() => void) | undefined;
      const heldReply = !index && step.target === 1;
      if (heldReply) {
        const gate = new Promise<void>((resolve) => {
          releaseResponse = resolve;
        });
        await page.route(`**${step.path}`, async (route) => {
          const response = await route.fetch();
          await gate;
          await route.fulfill({ response });
        });
      }
      const responsePromise = page.waitForResponse(
        (r) =>
          new URL(r.url()).pathname === step.path &&
          r.request().method() === "POST",
      );
      await button.click();
      if (heldReply) {
        await expect(
          page.getByRole("button", { name: /İşlem sonucu bekleniyor/ }),
        ).toBeDisabled();
        await tab("Geçmiş").click();
        releaseResponse!();
      }
      const response = await responsePromise;
      if (heldReply) await page.unroute(`**${step.path}`);
      expect([200, 202]).toContain(response.status());
      const result: ActionResult = await response.json();
      expect(result.submitted).toBe(true);
      await expect
        .poll(
          async () =>
            (await snapshot()).passages.find((p) => p.id === passageId)?.status,
        )
        .toBeGreaterThanOrEqual(step.target);
      if (!index && step.target === 1) {
        await tab("Geçiş").click();
        pendingPreserved = true;
      }
      await expect(page.locator(".passage-ident .tag")).toHaveText(
        step.target === 3
          ? "Tamamlandı"
          : step.target === 2
            ? "Tahsil edildi"
            : "Kayıtlı",
      );
    }
    await expect(
      page.getByText(
        "Operatör geliri zincirde doğrulandı. Ayrı onay işlemi gerekmez.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Alacağı Onayla/ }),
    ).toHaveCount(0);
    const height = (await snapshot()).blockNumber;
    const removed = await request.post(
      `/api/operators/${op.key}/passages/${passageId}/confirm`,
      { headers: { "x-demo-institution": op.key }, data: {} },
    );
    expect(removed.status()).toBe(404);
    expect((await snapshot()).blockNumber).toBe(height);
    const history: TransactionDTO[] = await (
      await request.get(`/api/passages/${passageId}/transactions`)
    ).json();
    expect(history).toHaveLength(3);
    expect(history.map((t) => t.events[0].name)).toEqual([
      "PassageRegistered",
      "TollCollected",
      "RevenueDistributed",
    ]);
    allTransactions.push(...history);
    passages.push((await snapshot()).passages.find((p) => p.id === passageId)!);
  }
  const final = await snapshot();
  expect(final.conserved).toBe(true);
  expect(final.totalKurus).toBe("50000");
  expect(final.pendingKurus).toBe("0");
  expect(final.customers[0].balanceKurus).toBe("15000");
  expect(final.pttKurus).toBe("700");
  expect(final.operators.map((o) => o.balanceKurus)).toEqual([
    "9800",
    "24500",
    "0",
  ]);
  expect(new Set(allTransactions.map((t) => t.hash)).size).toBe(6);
  for (const tx of allTransactions) {
    expect(tx.status).toBe("CONFIRMED");
    expect(tx.gasPrice).toBe("0");
    const block: BlockDTO = await (
      await request.get(`/api/blocks/${tx.blockNumber}`)
    ).json();
    expect(block.hash).toBe(tx.blockHash);
    expect(block.transactions).toContain(tx.hash);
  }
  await tab("Mutabakat").click();
  await expect(page.getByTestId("operator-kgm")).toHaveText("98,00 TL");
  await expect(page.getByTestId("operator-otoyol")).toHaveText("245,00 TL");
  await tab("Geçmiş").click();
  await expect(page.locator(".history-row")).toHaveCount(3);
  const heightBeforeDownload = (await snapshot()).blockNumber;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Geçiş kanıtlarını indir/ }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const evidence = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(evidence.transactions).toHaveLength(3);
  expect(evidence.localVehicleLabel.plate).toBe(config.vehicles[0].plate);
  expect((await snapshot()).blockNumber).toBe(heightBeforeDownload);
  await page.getByLabel("Geçişlerde ara").fill("eşleşmeyen");
  await expect(page.getByText("Aramanızla eşleşen geçiş yok.")).toBeVisible();
  await page.getByLabel("Geçişlerde ara").fill("");
  await tab("Geçiş").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({
    path: "docs/testing/evidence/ui-acceptance-desktop.png",
    fullPage: true,
  });
  const dashboardDesktopHeight = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  expect(dashboardDesktopHeight).toBeLessThan(1600);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/testing/evidence/ui-acceptance-mobile.png",
    fullPage: true,
  });
  const dashboardMobileHeight = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await page.setViewportSize({ width: 320, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await verifyObserver(page, request, allTransactions[0]);
  execFileSync(
    "docker",
    [
      "compose",
      "restart",
      "besu-kgm",
      "besu-ptt",
      "besu-otoyol",
      "besu-erg",
      "api",
      "web",
    ],
    { stdio: "pipe" },
  );
  await expect
    .poll(
      async () => {
        try {
          return (await request.get("/api/ready", { timeout: 5000 })).status();
        } catch {
          return 0;
        }
      },
      { timeout: 90000 },
    )
    .toBe(200);
  await page.reload();
  await expect(page.getByTestId("customer-balance")).toHaveText("150,00 TL");
  const persisted = await snapshot();
  expect(persisted.customers).toEqual(final.customers);
  expect(persisted.operators).toEqual(final.operators);
  expect(persisted.passages).toEqual(final.passages);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
  await writeEvidence("e2e.json", "e2e", {
    timestamp: new Date().toISOString(),
    result: "PASS",
    instance: config.instance,
    chainId: config.chainId,
    contractAddress: config.contractAddress,
    browser: browser.version(),
    channel: process.env.PW_CHANNEL ?? "chrome",
    passages,
    transactions: allTransactions,
    businessTransactionCount: 6,
    distributionIsFinal: true,
    noFourthConfirmationTransaction: true,
    draftPreservedAcrossTabs: draftPreserved,
    pendingPreservedAcrossTabs: pendingPreserved,
    mainActionVisibleAt1366x768: true,
    dashboardDesktopHeight,
    dashboardMobileHeight,
    finalKurus: {
      customer: "15000",
      kgm: "9800",
      otoyol: "24500",
      erg: "0",
      ptt: "700",
      pending: "0",
      total: "50000",
    },
    blockBeforeRestart: final.blockNumber,
    blockAfterRestart: persisted.blockNumber,
    persistence: true,
    reducedMotion: true,
    mobileNoHorizontalOverflow: true,
    reflow320: true,
    pageErrors: errors,
    browserExternalNetworkBlocked: true,
    externalRequests: external,
  });
});
