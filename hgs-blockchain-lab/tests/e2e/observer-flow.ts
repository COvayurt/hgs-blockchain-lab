import { expect, type Page, type APIRequestContext } from "@playwright/test";
import type {
  BlockDTO,
  TransactionDTO,
  ContractDTO,
} from "../../apps/api/src/types";
import { writeEvidence } from "../../scripts/evidence.mjs";

export async function verifyObserver(
  page: Page,
  request: APIRequestContext,
  transaction: TransactionDTO,
) {
  const block: BlockDTO = await (
    await request.get(`/api/blocks/${transaction.blockNumber}`)
  ).json();
  const byHash: BlockDTO = await (
    await request.get(`/api/blocks/${block.hash}`)
  ).json();
  expect(byHash).toEqual(block);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByRole("link", { name: "Zincir Gözlemcisi", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Zincir Gözlemcisi", exact: true }),
  ).toBeVisible();
  const search = page.getByLabel("Blok numarası veya blok hash’i");
  await search.fill(block.hash);
  await page.getByRole("button", { name: "Bloğu bul", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: `Blok #${block.number}`, exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Teknik", exact: true }).click();
  for (const root of [
    block.stateRoot,
    block.transactionsRoot,
    block.receiptsRoot,
  ])
    await expect(page.getByText(root, { exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`block=${block.hash}`));
  await page
    .getByRole("button", { name: "← Önceki blok", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: `Blok #${block.number - 1}`,
      exact: true,
    }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: `Blok #${block.number}`, exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", {
      name: `Blok #${block.number - 1}`,
      exact: true,
    }),
  ).toBeVisible();
  await search.fill(String(block.number));
  await page.getByRole("button", { name: "Bloğu bul", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: `Blok #${block.number}`, exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /^İşlemler/ }).click();
  await page
    .getByRole("button", {
      name: `İşlem ${block.transactions.indexOf(transaction.hash) + 1} incele`,
      exact: true,
    })
    .click();
  await expect(page.getByTestId("transaction-detail")).toBeVisible();
  await expect(page.getByTestId("decoded-call")).toBeVisible();
  await expect(page.getByText(transaction.to!, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("decoded-call")).toBeVisible();
  const contract: ContractDTO = await (
    await request.get(`/api/contracts/${transaction.to}`)
  ).json();
  expect(contract.verification.status).toBe("VERIFIED");
  await page
    .getByRole("button", { name: "Sözleşme kodunu incele ↗", exact: true })
    .click();
  await expect(
    page.getByText("✓ Yerel build doğrulandı", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("contract-source")).toContainText(
    "contract HGSSettlement",
  );
  await expect(page).toHaveURL(/contract=0x/);
  await page.reload();
  await expect(page.getByTestId("contract-source")).toContainText(
    "contract HGSSettlement",
  );
  const importPath = contract.source!.files.find((file) =>
    file.path.endsWith("/AccessControl.sol"),
  )!.path;
  await page.getByLabel("Kaynak dosyası").selectOption(importPath);
  await expect(page.getByTestId("contract-source")).toContainText(
    "abstract contract AccessControl",
  );
  await page.getByRole("tab", { name: "ABI", exact: true }).click();
  await expect(page.getByTestId("contract-abi")).toContainText(
    "registerPassage",
  );
  await page.getByRole("tab", { name: "Bytecode", exact: true }).click();
  await expect(page.getByTestId("contract-bytecode")).toHaveText(
    contract.runtimeBytecode,
  );
  await page
    .getByRole("tab", { name: "Derleme bilgileri", exact: true })
    .click();
  await expect(
    page.getByText(`solc ${contract.source!.compilerVersion}`, { exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Kaynak kod", exact: true }).click();
  await page
    .getByLabel("Kaynak dosyası")
    .selectOption(contract.source!.entrySource);
  await expect(page.getByTestId("transaction-detail")).toHaveCount(0);
  await page.screenshot({
    path: "docs/testing/evidence/contract-inspector-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await expect(page.locator(".site-header")).toHaveCount(1);
  await page.getByTestId("contract-source").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "docs/testing/evidence/contract-inspector-mobile.png",
    fullPage: false,
  });
  await writeEvidence("contract-inspector.json", "e2e", {
    timestamp: new Date().toISOString(),
    result: "PASS",
    address: contract.address,
    selectedTransaction: transaction.hash,
    selectedBlock: block.number,
    observedAtBlock: contract.observedAtBlock,
    deployment: contract.deployment,
    verification: contract.verification,
    runtimeBytecodeHash: contract.runtimeBytecodeHash,
    sourceDigest: contract.source!.digest,
    sourceFiles: contract.source!.files.map((file) => file.path),
    sourceAndImportsVisible: true,
    abiAndBytecodeVisible: true,
    directURLReload: true,
    mobileNoHorizontalOverflow: true,
    externalVerificationServiceUsed: false,
    blockchainDataDeleted: false,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByRole("button", { name: "Kod görünümünü kapat", exact: true })
    .click();
  await page.getByRole("tab", { name: "Teknik", exact: true }).click();
  await page
    .getByText("Blok verilerini JSON olarak görüntüle", { exact: true })
    .click();
  await expect(
    page.locator(".observer-json").last().locator("pre"),
  ).toContainText(block.hash);
  await page.screenshot({
    path: "docs/testing/evidence/observer-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/testing/evidence/observer-mobile.png",
    fullPage: true,
  });
  await search.fill("0x123");
  await page.getByRole("button", { name: "Bloğu bul", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("64 haneli");
  await search.fill("99999999");
  await page.getByRole("button", { name: "Bloğu bul", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Blok bulunamadı");
  await expect(page.getByTestId("observer-block")).toHaveCount(0);
  await page.goto("/explorer?block=0");
  await expect(
    page.getByRole("heading", { name: "Blok #0", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "← Önceki blok", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("tabpanel")).toContainText("Bu blokta işlem yok");
  // A real failed browser request must have a visible error and no stale block.
  await page.route(`**/api/blocks/${block.number}`, (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "RPC test bağlantısı kesildi." }),
    }),
  );
  await search.fill(String(block.number));
  await page.getByRole("button", { name: "Bloğu bul", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "RPC test bağlantısı kesildi",
  );
  await expect(page.getByTestId("observer-block")).toHaveCount(0);
  await page.unroute(`**/api/blocks/${block.number}`);
  await page.getByRole("button", { name: "Yeniden dene", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: `Blok #${block.number}`, exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await writeEvidence("observer.json", "e2e", {
    timestamp: new Date().toISOString(),
    result: "PASS",
    blockNumber: block.number,
    blockHash: block.hash,
    roots: {
      state: block.stateRoot,
      transactions: block.transactionsRoot,
      receipts: block.receiptsRoot,
    },
    numberAndHashSameBlock: true,
    directURLAndReload: true,
    browserBackForward: true,
    transactionHash: transaction.hash,
    contractCallDecoded: true,
    invalidInputAndNotFound: true,
    rpcErrorAndRetry: true,
    genesisBoundary: true,
    mobileNoHorizontalOverflow: true,
    merkleInclusionProofVerified: false,
    rpcFailureTest:
      "Only the explicit error-state request was intercepted; block/transaction acceptance data came from real Besu.",
    blockchainDataDeleted: false,
  });
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("customer-balance")).toHaveText("150,00 TL");
}
