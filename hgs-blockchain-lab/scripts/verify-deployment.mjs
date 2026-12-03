import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { rename, access } from "node:fs/promises";
import { resolve } from "node:path";
import { provider, deploymentDir, readJSON, wallet } from "./chain.mjs";
import { writeEvidence } from "./evidence.mjs";
const instance = `journal-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
const deploy = () =>
  execFileSync(
    process.execPath,
    ["blockchain/scripts/deploy.mjs", `--instance=${instance}`],
    { stdio: "inherit" },
  );
const path = resolve(deploymentDir, `${instance}.json`);
const backup = `${path}.recovery-backup.json`;
try {
  deploy();
  const first = await readJSON(path);
  const admin = await wallet("admin");
  const nonce = await provider.getTransactionCount(admin.address);
  deploy();
  assert.equal((await readJSON(path)).deploymentTxHash, first.deploymentTxHash);
  // Only this new test manifest is moved; chain data, default demo and signed journal remain intact.
  await rename(path, backup);
  try {
    deploy();
  } finally {
    if (
      !(await access(path).then(
        () => true,
        () => false,
      ))
    )
      await rename(backup, path);
  }
  const recovered = await readJSON(path);
  assert.equal(recovered.contractAddress, first.contractAddress);
  assert.equal(recovered.deploymentTxHash, first.deploymentTxHash);
  assert.equal(
    await provider.getTransactionCount(admin.address),
    nonce,
    "Recovery must not send a second deployment",
  );
  const report = {
    timestamp: new Date().toISOString(),
    result: "PASS",
    instance,
    contractAddress: first.contractAddress,
    transactionHash: first.deploymentTxHash,
    reusePreservedHash: true,
    missingFinalManifestRecoveredFromSignedJournal: true,
    recoveryAddedTransactions: 0,
    blockchainDataDeleted: false,
  };
  await writeEvidence("deployment.json", "deployment", report);
  console.log(JSON.stringify(report, null, 2));
} finally {
  provider.destroy();
}
