import { createHash } from "node:crypto";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";

const scopes = {
  contracts: [
    "scripts/verify-contract.mjs",
    "blockchain/contracts",
    "blockchain/test",
    "blockchain/hardhat.config.ts",
    "blockchain/package.json",
    "package-lock.json",
  ],
  api: [
    "scripts/export-contract.mjs",
    "blockchain/contracts",
    "blockchain/hardhat.config.ts",
    "apps/api/src",
    "apps/api/test",
    "apps/api/package.json",
    "infrastructure/demo.json",
    "package-lock.json",
  ],
  web: [
    "apps/web/src",
    "apps/web/index.html",
    "apps/web/public",
    "apps/web/test",
    "apps/web/vite.config.ts",
    "apps/web/package.json",
    "package-lock.json",
  ],
  network: [
    "compose.yaml",
    "infrastructure/besu",
    "scripts/init-network.mjs",
    "scripts/chain.mjs",
    "scripts/verify-network.mjs",
    "scripts/configure-block-timing.mjs",
    "scripts/verify-empty-blocks.mjs",
    "scripts/verify-operations.mjs",
    "scripts/probe.mjs",
    "scripts/check-peer.mjs",
    "scripts/verify-permissioning.mjs",
  ],
  integration: [
    "scripts/export-contract.mjs",
    "apps/api/src",
    "tests/integration",
    "blockchain/contracts",
    "infrastructure/demo.json",
    "package-lock.json",
  ],
  deployment: [
    "blockchain/scripts",
    "blockchain/contracts",
    "blockchain/hardhat.config.ts",
    "infrastructure/demo.json",
    "scripts/verify-deployment.mjs",
    "scripts/verify-top-up-migration.mjs",
    "package-lock.json",
  ],
  e2e: [
    ".dockerignore",
    "scripts/export-contract.mjs",
    "apps/api/src",
    "apps/web/src",
    "apps/web/index.html",
    "apps/web/public",
    "tests/e2e",
    "playwright.config.ts",
    "blockchain/contracts",
    "blockchain/scripts",
    "blockchain/hardhat.config.ts",
    "infrastructure/demo.json",
    "compose.yaml",
    "infrastructure/docker",
    "scripts/run-e2e.mjs",
    "scripts/build-images.mjs",
    "scripts/verify-runtime.mjs",
    "scripts/verify-egress.mjs",
    "package-lock.json",
  ],
};
export async function sourceFingerprint(scope) {
  if (!scopes[scope]) throw Error(`Unknown evidence scope ${scope}`);
  const files = [];
  async function collect(path) {
    if ((await stat(path)).isDirectory()) {
      for (const entry of (await readdir(path)).sort())
        await collect(resolve(path, entry));
    } else files.push(path);
  }
  for (const path of scopes[scope]) await collect(resolve(path));
  const hash = createHash("sha256");
  for (const file of files.sort())
    hash
      .update(relative(process.cwd(), file))
      .update("\0")
      .update(await readFile(file))
      .update("\0");
  return hash.digest("hex");
}
export async function writeEvidence(name, scope, body) {
  const output = process.env.EVIDENCE_DIR ?? "docs/testing/evidence";
  const report = {
    ...body,
    sourceScope: scope,
    sourceHash: await sourceFingerprint(scope),
  };
  await writeFile(
    resolve(output, name),
    JSON.stringify(report, null, 2) + "\n",
  );
  return report;
}
