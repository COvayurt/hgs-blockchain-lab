import { writeEvidence } from "./evidence.mjs";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Wallet } from "ethers";
import {
  CHAIN_ID,
  networkDir,
  provider,
  readJSON,
  rpc,
  wallet,
  waitForNetwork,
  sleep,
} from "./chain.mjs";

await waitForNetwork();
const manifest = await readJSON(resolve(networkDir, "manifest.json"));
const nodes = [];
for (const item of manifest.validators) {
  const url = `http://besu-${item.name}:8545`;
  assert.equal(BigInt(await rpc("eth_chainId", [], url)), CHAIN_ID);
  const validators = await rpc(
    "qbft_getValidatorsByBlockNumber",
    ["latest"],
    url,
  );
  assert.deepEqual(
    validators.map((a) => a.toLowerCase()).sort(),
    manifest.validators.map((v) => v.address.toLowerCase()).sort(),
  );
  nodes.push({
    name: item.name,
    url,
    height: Number(BigInt(await rpc("eth_blockNumber", [], url))),
    peers: Number(BigInt(await rpc("net_peerCount", [], url))),
  });
}
const commonHeight = Math.min(...nodes.map((n) => n.height));
const hashes = await Promise.all(
  nodes.map((n) =>
    rpc(
      "eth_getBlockByNumber",
      [`0x${commonHeight.toString(16)}`, false],
      n.url,
    ).then((b) => b.hash),
  ),
);
assert.equal(new Set(hashes).size, 1);
assert.ok(nodes.every((n) => n.peers >= 2));
const signer = await wallet("ptt");
assert.equal(await provider.getBalance(signer.address), 0n);
const before = Number(BigInt(await rpc("eth_blockNumber")));
const transaction = await signer.sendTransaction({
  to: signer.address,
  value: 0,
  gasLimit: 21000,
  type: 0,
  gasPrice: 0,
});
const receipt = await transaction.wait(1, 30000);
assert.equal(receipt.status, 1);
assert.equal(receipt.gasPrice, 0n);
assert.ok(receipt.gasUsed > 0n);
assert.equal(await provider.getBalance(signer.address), 0n);
assert.equal(
  BigInt(
    (await rpc("eth_getBlockByHash", [receipt.blockHash, false])).baseFeePerGas,
  ),
  0n,
);
const outsider = Wallet.createRandom().connect(provider);
await assert.rejects(
  outsider.sendTransaction({
    to: signer.address,
    gasPrice: 0,
    type: 0,
    gasLimit: 21000,
    value: 0,
  }),
  /permission|allowlist|unauthori|not authorized/i,
);
await sleep(2500);
assert.ok(Number(BigInt(await rpc("eth_blockNumber"))) > before);
const evidence = {
  timestamp: new Date().toISOString(),
  chainId: String(CHAIN_ID),
  client: await rpc("web3_clientVersion"),
  genesisHash: (await rpc("eth_getBlockByNumber", ["0x0", false])).hash,
  nodes,
  commonHeight,
  commonHash: hashes[0],
  zeroFeeTransaction: {
    hash: transaction.hash,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    gasUsed: String(receipt.gasUsed),
    gasPrice: "0",
    nativeBalanceBeforeAndAfter: "0",
  },
  outsiderRejected: true,
  result: "PASS",
};
await writeEvidence("network.json", "network", evidence);
console.log(JSON.stringify(evidence, null, 2));
provider.destroy();
