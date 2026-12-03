import { writeEvidence } from "./evidence.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const compose = (...args) =>
  execFileSync("docker", ["compose", ...args], { encoding: "utf8" }).trim();
const probe = (...args) =>
  compose(
    "run",
    "--rm",
    "--no-deps",
    "tooling",
    "node",
    "scripts/probe.mjs",
    ...args,
  );
const evidence = JSON.parse(
  await readFile("docs/testing/evidence/network.json", "utf8"),
);
const initial = Number(probe("head"));
let oneLoss, stoppedHeight;
let blockedTransaction;
try {
  compose("stop", "besu-erg");
  probe("send");
  await pause(7000);
  oneLoss = Number(probe("head"));
  assert.ok(
    oneLoss > initial,
    "Three validators must continue producing blocks",
  );
  compose("stop", "besu-otoyol");
  await pause(5000);
  stoppedHeight = Number(probe("head"));
  blockedTransaction = probe("send");
  await pause(7000);
  assert.equal(
    Number(probe("head")),
    stoppedHeight,
    "Two validators must not reach quorum",
  );
  assert.equal(JSON.parse(probe("receipt", blockedTransaction)), null);
} finally {
  compose("start", "besu-erg", "besu-otoyol");
}
probe("wait", String(stoppedHeight ?? initial));
const beforeRestart = Number(probe("head"));
compose("restart", "besu-kgm", "besu-ptt", "besu-otoyol", "besu-erg");
probe("ready");
probe("send");
probe("wait", String(beforeRestart));
const preserved = JSON.parse(
  probe("receipt", evidence.zeroFeeTransaction.hash),
);
assert.equal(preserved.blockHash, evidence.zeroFeeTransaction.blockHash);
const report = {
  timestamp: new Date().toISOString(),
  initial,
  oneValidatorLostHeight: oneLoss,
  twoValidatorsLostStableHeight: stoppedHeight,
  beforeRestart,
  afterRestart: Number(probe("head")),
  preservedTransaction: evidence.zeroFeeTransaction.hash,
  blockHash: preserved.blockHash,
  volumesDeleted: false,
  quorumTestUsesPendingTransactions: true,
  blockedTransaction,
  result: "PASS",
};
await writeEvidence("network-operations.json", "network", report);
console.log(JSON.stringify(report, null, 2));
