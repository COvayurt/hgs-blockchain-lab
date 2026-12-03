import { writeEvidence } from "./evidence.mjs";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Contract, id } from "ethers";
import { provider, deploymentDir, readJSON, wallet } from "./chain.mjs";
const manifest = await readJSON(resolve(deploymentDir, "smoke.json"));
const ledger = new Contract(manifest.contractAddress, manifest.abi, provider);
const pid = id("SMOKE_PASSAGE_001");
let state = 0;
try {
  state = Number((await ledger.getPassage(pid)).status);
} catch {
  /* first run */
}
const actions = [
  ["kgm", "registerPassage", [pid, id("CUSTOMER_001"), id("ROUTE_KGM")]],
  ["ptt", "collectToll", [pid]],
  ["ptt", "distributeRevenue", [pid]],
  ["kgm", "confirmReceipt", [pid]],
];
for (const [index, [name, method, args]] of actions.entries()) {
  if (state > index) continue;
  const signer = await wallet(name);
  assert.equal(await provider.getBalance(signer.address), 0n);
  const transaction = await ledger
    .connect(signer)
    [method](...args, { type: 0, gasPrice: 0 });
  const receipt = await transaction.wait(1, 30000);
  assert.equal(receipt.status, 1);
  assert.equal(receipt.gasPrice, 0n);
  const totals = await ledger.getAccountingTotals();
  assert.equal(
    totals.customers + totals.pending + totals.operators + totals.commission,
    50000n,
  );
}
assert.equal((await ledger.getPassage(pid)).status, 4n);
assert.equal(await ledger.getCustomerBalance(id("CUSTOMER_001")), 40000n);
assert.equal(await ledger.getOperatorBalance(id("KGM")), 9800n);
assert.equal(await ledger.getPTTCommissionBalance(), 200n);
const logs = [];
const head = await provider.getBlockNumber();
for (let from = manifest.deploymentBlock; from <= head; from += 5000) {
  logs.push(
    ...(await provider.getLogs({
      address: manifest.contractAddress,
      topics: [null, pid],
      fromBlock: from,
      toBlock: Math.min(head, from + 4999),
    })),
  );
}
assert.equal(logs.length, 4);
const transactions = [];
for (const log of logs) {
  const receipt = await provider.getTransactionReceipt(log.transactionHash);
  const tx = await provider.getTransaction(log.transactionHash);
  transactions.push({
    hash: tx.hash,
    from: tx.from,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    gasUsed: String(receipt.gasUsed),
    gasPrice: String(receipt.gasPrice),
    event: ledger.interface.parseLog(log).name,
  });
}
const report = {
  timestamp: new Date().toISOString(),
  instance: "smoke",
  contractAddress: manifest.contractAddress,
  deploymentTransaction: manifest.deploymentTxHash,
  nativeCurrencyRequired: false,
  transactions,
  finalKurus: {
    customer: "40000",
    kgm: "9800",
    ptt: "200",
    pending: "0",
    total: "50000",
  },
  result: "PASS",
};
await writeEvidence("contract-smoke.json", "contracts", report);
console.log(JSON.stringify(report, null, 2));
provider.destroy();
