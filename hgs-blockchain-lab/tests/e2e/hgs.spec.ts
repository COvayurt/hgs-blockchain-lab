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

test("two real Besu passages, explorer, reduced motion and service persistence", async ({
  page,
  request,
  browser,
}) => {
  const config: ConfigDTO = await (await request.get("/api/config")).json();
  expect(
    config.instance,
    "E2E must use a separate test ledger, never the user demo",
  ).toMatch(/^e2e-/);
  const consoleErrors: string[] = [];
  const externalRequests: string[] = [];
  const localOrigin = new URL(
    process.env.LAB_BASE_URL ?? "http://127.0.0.1:8080",
  ).origin;
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (new URL(url).origin === localOrigin) return route.continue();
    externalRequests.push(url);
    return route.abort("internetdisconnected");
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  const getSnapshot = async (): Promise<SnapshotDTO> =>
    (await request.get("/api/snapshot")).json();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "HGS simülasyonu" }),
  ).toBeVisible();
  const initial = await getSnapshot();
  const lowVehicle = config.vehicles.find(
    (v) => v.customerId === config.customers[1].id,
  )!;
  await page
    .getByRole("combobox", { name: "Araç / plaka" })
    .selectOption(lowVehicle.plate);
  await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Zincire işlem gönderilmedi",
  );
  expect((await getSnapshot()).blockNumber).toBe(initial.blockNumber);
  expect((await getSnapshot()).passages).toHaveLength(0);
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
  expect((await getSnapshot()).blockNumber).toBe(initial.blockNumber);
  await page
    .getByRole("combobox", { name: "Okuma durumu" })
    .selectOption("normal");
  await page.locator(".reading-experiments summary").click();
  const allTransactions: TransactionDTO[] = [];
  const passages: PassageDTO[] = [];
  for (const [index, route] of config.routes.entries()) {
    const op = config.operators.find((o) => o.key === route.operatorKey)!;
    let current = (await getSnapshot()).passages.find(
      (p) => p.routeId === route.id,
    );
    let passageId: string;
    if (current) {
      passageId = current.id;
      await page
        .getByRole("combobox", { name: "Kayıtlı geçiş" })
        .selectOption(current.id);
    } else {
      const next = page.getByRole("button", { name: /Yeni geçişe hazırlan/ });
      if (await next.isVisible()) await next.click();
      await page.getByRole("radio", { name: route.name, exact: true }).check();
      await page.getByRole("button", { name: /^Geçiş Yap/ }).click();
      await expect(
        page.getByText("Zincir dışı talep", { exact: true }),
      ).toBeVisible();
      passageId = await page.evaluate(
        () => JSON.parse(localStorage.getItem("hgs-lab-draft-v1")!).id,
      );
    }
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
      {
        actor: op.name,
        label: "Alacağı Onayla",
        path: `/api/operators/${op.key}/passages/${passageId}/confirm`,
        target: 4,
      },
    ];
    for (const step of steps) {
      current = (await getSnapshot()).passages.find((p) => p.id === passageId);
      if ((current?.status ?? 0) >= step.target) continue;
      await page.getByRole("button", { name: step.actor, exact: true }).click();
      const button = page.getByRole("button", { name: new RegExp(step.label) });
      await expect(button).toBeEnabled();
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            new URL(r.url()).pathname === step.path &&
            r.request().method() === "POST",
        ),
        button.click(),
      ]);
      expect([200, 202]).toContain(response.status());
      const result: ActionResult = await response.json();
      expect(result.submitted).toBe(true);
      await expect
        .poll(
          async () =>
            (await getSnapshot()).passages.find((p) => p.id === passageId)
              ?.status,
        )
        .toBeGreaterThanOrEqual(step.target);
      await expect(page.getByTestId("operation-scene")).toHaveAttribute(
        "data-state",
        "confirmed",
      );
    }
    await expect(page.locator(".passage-ident .tag")).toHaveText("SETTLED");
    await expect(
      page.getByText("Geçiş kaydı onaylandı · mali adımlar elle devam eder", {
        exact: true,
      }),
    ).toBeVisible();
    const final = await getSnapshot();
    expect(final.conserved).toBe(true);
    expect(final.totalKurus).toBe("50000");
    expect(final.pendingKurus).toBe("0");
    const expectedCustomer =
      50000n -
      final.passages
        .filter((p) => p.status >= 2)
        .reduce((sum, p) => sum + BigInt(p.amountKurus), 0n);
    expect(final.customers[0].balanceKurus).toBe(String(expectedCustomer));
    await expect(page.getByTestId("customer-balance")).toHaveText(
      expectedCustomer === 40000n ? "400,00 TL" : "150,00 TL",
    );
    const history: TransactionDTO[] = await (
      await request.get(`/api/passages/${passageId}/transactions`)
    ).json();
    expect(history).toHaveLength(4);
    allTransactions.push(...history);
    passages.push(final.passages.find((p) => p.id === passageId)!);
  }
  const final = await getSnapshot();
  expect(final.operators.map((o) => o.balanceKurus)).toEqual([
    "9800",
    "24500",
    "0",
  ]);
  expect(final.pttKurus).toBe("700");
  await expect(page.getByTestId("operator-kgm")).toHaveText("98,00 TL");
  await expect(page.getByTestId("operator-otoyol")).toHaveText("245,00 TL");
  await expect(page.getByTestId("ptt-balance")).toHaveText("7,00 TL");
  expect(new Set(allTransactions.map((t) => t.hash)).size).toBe(8);
  for (const transaction of allTransactions) {
    expect(transaction.status).toBe("CONFIRMED");
    expect(transaction.gasPrice).toBe("0");
    expect(BigInt(transaction.gasUsed!)).toBeGreaterThan(0n);
    const block: BlockDTO = await (
      await request.get(`/api/blocks/${transaction.blockNumber}`)
    ).json();
    expect(block.hash).toBe(transaction.blockHash);
    expect(block.transactions).toContain(transaction.hash);
    const parent: BlockDTO = await (
      await request.get(`/api/blocks/${block.number - 1}`)
    ).json();
    expect(block.parentHash).toBe(parent.hash);
  }
  const heightBeforeDownload = (await getSnapshot()).blockNumber;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Geçiş kanıtlarını indir/ }).click();
  const download = await downloadPromise;
  const downloaded = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of downloaded!) chunks.push(Buffer.from(chunk));
  const evidence = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(evidence.format).toBe("hgs-evidence-v1");
  expect(evidence.transactions).toHaveLength(4);
  expect(evidence.localVehicleLabel.plate).toBe(config.vehicles[0].plate);
  expect((await getSnapshot()).blockNumber).toBe(heightBeforeDownload);
  await expect(page.locator(".history-row")).toHaveCount(4);
  await page.locator(".history-row").first().click();
  await expect(page.getByTestId("transaction-detail")).toBeVisible();
  await page
    .getByTestId("transaction-detail")
    .getByRole("button", { name: /^Blok #/ })
    .click();
  await expect(page.getByTestId("block-detail")).toBeVisible();
  await expect(
    page.getByText("Parent block hash", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/testing/evidence/ui-acceptance-desktop.png",
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("customer-balance")).toHaveText("150,00 TL");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/testing/evidence/ui-acceptance-mobile.png",
    fullPage: true,
  });
  const heightBefore = final.blockNumber;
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
  const persisted = await getSnapshot();
  expect(persisted.operators.map((o) => o.balanceKurus)).toEqual([
    "9800",
    "24500",
    "0",
  ]);
  expect(persisted.pttKurus).toBe("700");
  for (const transaction of allTransactions) {
    const recovered: TransactionDTO = await (
      await request.get(`/api/transactions/${transaction.hash}`)
    ).json();
    expect(recovered.blockHash).toBe(transaction.blockHash);
  }
  expect(consoleErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  const report = {
    timestamp: new Date().toISOString(),
    result: "PASS",
    instance: config.instance,
    chainId: config.chainId,
    contractAddress: config.contractAddress,
    browser: browser.version(),
    channel: process.env.PW_CHANNEL ?? "chrome",
    passages,
    transactions: allTransactions,
    finalKurus: {
      customer: "15000",
      kgm: "9800",
      otoyol: "24500",
      erg: "0",
      ptt: "700",
      pending: "0",
      total: "50000",
    },
    blockBeforeRestart: heightBefore,
    blockAfterRestart: persisted.blockNumber,
    persistence: true,
    reducedMotion: true,
    mobileNoHorizontalOverflow: true,
    pageErrors: consoleErrors,
    browserExternalNetworkBlocked: true,
    externalRequests,
  };
  await writeEvidence("e2e.json", "e2e", report);
});
