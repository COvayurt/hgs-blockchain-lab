import assert from "node:assert/strict";
import { resolve } from "node:path";
import {
  networkDir,
  readJSON,
  rpc,
  wallet,
  provider,
  sleep,
  waitForNetwork,
} from "./chain.mjs";
import { writeEvidence } from "./evidence.mjs";

await waitForNetwork();
const genesis = await readJSON(resolve(networkDir, "genesis.json"));
const head = await rpc("eth_getBlockByNumber", ["latest", false]);
const activeHeight = Number(BigInt(head.number)) + 1;
const policy = [...(genesis.config.transitions?.qbft ?? [])]
  .filter((item) => item.block <= activeHeight)
  .sort((a, b) => a.block - b.block)
  .reduce(
    (value, item) => item.emptyblockperiodseconds ?? value,
    genesis.config.qbft.emptyblockperiodseconds ?? 0,
  );
assert.equal(policy, 86400);
const configuration = await readJSON(resolve(networkDir, "manifest.json"));
for (const node of configuration.validators)
  assert.deepEqual(
    await readJSON(resolve(networkDir, node.name, "genesis.json")),
    genesis,
  );
const heights = () =>
  Promise.all(
    configuration.validators.map((node) =>
      rpc("eth_blockNumber", [], `http://besu-${node.name}:8545`).then((n) =>
        Number(BigInt(n)),
      ),
    ),
  );
// Longer than several normal two-second periods. This is not a 24-hour soak test.
const before = await heights();
await sleep(12000);
assert.deepEqual(
  await heights(),
  before,
  "Idle network must not generate a block during the observation window.",
);
const signer = await wallet("ptt");
const started = Date.now();
const transaction = await signer.sendTransaction({
  to: signer.address,
  value: 0,
  gasLimit: 21000,
  type: 0,
  gasPrice: 0,
});
const receipt = await transaction.wait(1, 30000);
assert.equal(receipt.status, 1);
assert.equal(
  receipt.blockNumber,
  before[0] + 1,
  "The next block must contain the submitted transaction, without an intervening empty block.",
);
const block = await rpc("eth_getBlockByHash", [receipt.blockHash, false]);
assert.ok(block.transactions.includes(transaction.hash));
await sleep(12000);
assert.ok((await heights()).every((height) => height === receipt.blockNumber));
await writeEvidence("empty-blocks.json", "network", {
  timestamp: new Date().toISOString(),
  result: "PASS",
  emptyBlockPeriodSeconds: policy,
  idleObservationSecondsBeforeAndAfter: 12,
  full24HourSoakExecuted: false,
  idleHeightsBefore: before,
  blockNumber: receipt.blockNumber,
  blockHash: receipt.blockHash,
  transactionHash: transaction.hash,
  transactionCount: block.transactions.length,
  transactionWaitMs: Date.now() - started - 12000,
  noInterveningEmptyBlock: true,
  finalHeights: await heights(),
  genesisHash: (await rpc("eth_getBlockByNumber", ["0x0", false])).hash,
  simulatedLedgerChanged: false,
});
console.log(
  `PASS: idle height stable; transaction included directly in block ${receipt.blockNumber}; idle height stable again. 24-hour soak not executed.`,
);
provider.destroy();
