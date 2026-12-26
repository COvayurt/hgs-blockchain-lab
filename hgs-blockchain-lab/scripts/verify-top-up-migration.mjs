import assert from "node:assert/strict";
import { loadGateway } from "../apps/api/dist/gateway.js";
import { writeEvidence } from "./evidence.mjs";

// Run immediately at cutover, before allowing any writes to the new defter.
const previous = await loadGateway(process.argv[2] ?? "demo");
const current = await loadGateway(process.argv[3] ?? "demo-v2");
try {
  const before = await previous.snapshot();
  const after = await current.snapshot();
  const oldConfig = previous.config();
  const newConfig = current.config();
  assert.equal(newConfig.topUpEnabled, true);
  assert.equal(newConfig.previousInstance, oldConfig.instance);
  assert.equal(newConfig.chainId, oldConfig.chainId);
  assert.equal(
    await current.ledger.previousLedger(),
    oldConfig.contractAddress,
  );
  assert.notEqual(newConfig.contractAddress, oldConfig.contractAddress);
  for (const field of [
    "customers",
    "operators",
    "initialTotalKurus",
    "pendingKurus",
    "pttKurus",
    "totalKurus",
    "conserved",
    "passages",
  ]) {
    assert.deepEqual(after[field], before[field], field);
  }
  assert.equal(after.topUpKurus, "0");
  const count = await previous.ledger.passageCount();
  assert.equal(await current.ledger.passageCount(), count);
  const ids = [];
  for (
    let from = previous.manifest.deploymentBlock;
    from <= before.blockNumber;
    from += 5000
  ) {
    const logs = await previous.ledger.queryFilter(
      previous.ledger.filters.PassageRegistered(),
      from,
      Math.min(before.blockNumber, from + 4999),
    );
    ids.push(...logs.map((log) => log.args.passageId));
  }
  assert.equal(BigInt(ids.length), count);
  for (const id of ids) {
    assert.deepEqual(await current.passage(id), await previous.passage(id));
    assert.deepEqual(await current.history(id), await previous.history(id));
  }
  for (const address of [
    oldConfig.contractAddress,
    newConfig.contractAddress,
  ]) {
    assert.equal(
      (await current.contract(address)).verification.status,
      "VERIFIED",
    );
  }
  const report = {
    timestamp: new Date().toISOString(),
    result: "PASS",
    scope: "cutover before new user writes",
    previous: oldConfig.contractAddress,
    current: newConfig.contractAddress,
    chainId: newConfig.chainId,
    passagesPreserved: ids.length,
    customers: after.customers,
    operators: after.operators,
    pendingKurus: after.pendingKurus,
    commissionKurus: after.pttKurus,
    totalKurus: after.totalKurus,
    balancesPreserved: true,
    previousTransactionsPreserved: true,
    bothSourcesVerified: true,
  };
  await writeEvidence("top-up-migration.json", "deployment", report);
  console.log(JSON.stringify(report, null, 2));
} finally {
  previous.close();
  current.close();
}
