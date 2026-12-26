import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { sourceFingerprint } from "./evidence.mjs";
const root = process.cwd();
for (const path of [
  "docs/plans/00-master-plan.md",
  "docs/plans/01-blockchain-network.md",
  "docs/plans/02-smart-contracts.md",
  "docs/plans/03-backend-api.md",
  "docs/plans/04-frontend.md",
  "docs/plans/05-infrastructure.md",
  "docs/plans/06-testing.md",
  "docs/research/official-sources.md",
  "docs/architecture/system-architecture.md",
  "docs/architecture/business-flow.md",
  "docs/architecture/blockchain-flow.md",
  "docs/architecture/data-model.md",
  "docs/testing/test-results.md",
  "docs/traceability.md",
  "docs/progress.md",
  "docs/risks.md",
  "docs/demo-guide.md",
])
  await access(path);
const files = [];
const pendingADRs = [];
async function scan(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (entry.name.endsWith(".md")) files.push(path);
  }
}
await scan(resolve(root, "docs"));
const titles = [
  "Amaç",
  "Kapsam",
  "Teknolojiler",
  "Bağımlılıklar",
  "Mimari",
  "Uygulama adımları",
  "Beklenen teslimatlar",
  "Kabul kriterleri",
  "Test stratejisi",
  "Mevcut durum",
  "Bilinen sorunlar",
];
for (const file of files) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    if (/^(https?:|#)/.test(match[1])) continue;
    await access(resolve(dirname(file), match[1].split("#")[0]));
  }
  if (/plans\/0[1-6]-/.test(file))
    for (const title of titles)
      assert.ok(source.includes(`## ${title}`), `${file}: ${title}`);
  if (/decisions\/ADR-/.test(file) && !source.includes("**Durum: Accepted"))
    pendingADRs.push(file);
}
const trace = await readFile("docs/traceability.md", "utf8");
const rows = [...trace.matchAll(/^\|\s+(REQ-\d+)\s+\|/gm)].map((m) => m[1]);
assert.equal(rows.length, 78);
assert.equal(new Set(rows).size, rows.length);
for (const name of [
  "compose.yaml",
  "package-lock.json",
  "scripts/init-network.mjs",
  "scripts/verify-network.mjs",
])
  await access(name);
if (process.argv.includes("--network") || process.argv.includes("--full")) {
  const checks = [
    ["network.json", "network"],
    ["network-operations.json", "network"],
    ["permissioning.json", "network"],
    ["empty-blocks.json", "network"],
  ];
  if (process.argv.includes("--full"))
    checks.push(
      ["contracts-unit.json", "contracts"],
      ["api-unit.json", "api"],
      ["web-unit.json", "web"],
      ["contract-smoke.json", "contracts"],
      ["api-integration.json", "integration"],
      ["e2e.json", "e2e"],
      ["balance-top-up.json", "e2e"],
      ["observer.json", "e2e"],
      ["contract-inspector.json", "e2e"],
      ["runtime.json", "e2e"],
      ["egress.json", "e2e"],
      ["deployment.json", "deployment"],
    );
  for (const [file, scope] of checks) {
    const result = JSON.parse(
      await readFile(`docs/testing/evidence/${file}`, "utf8"),
    );
    assert.equal(result.result, "PASS", `Missing successful evidence: ${file}`);
    assert.equal(result.sourceScope, scope, `Missing source scope: ${file}`);
    assert.equal(
      result.sourceHash,
      await sourceFingerprint(scope),
      `Stale source evidence: ${file}; run the relevant tests again`,
    );
  }
}
if (!process.argv.includes("--structure-only"))
  assert.equal(
    pendingADRs.length,
    0,
    `Unapproved ADRs: ${pendingADRs.join(", ")}`,
  );
if (process.argv.includes("--full")) {
  const unfinished = trace
    .split("\n")
    .filter(
      (line) =>
        line.startsWith("| REQ-") &&
        !/\|\s+Pass(?:\s+[^|]*?)?\s*\|$/.test(line),
    );
  assert.equal(
    unfinished.length,
    0,
    `Requirements still pending: ${unfinished.map((line) => line.split("|")[1].trim()).join(", ")}`,
  );
}
console.log(
  `Plan document structure, ${rows.length} requirement IDs, local links and required artifacts: PASS; pending ADRs: ${pendingADRs.length}`,
);
console.log(
  "This check does not replace contract, API, browser or live-chain tests.",
);
