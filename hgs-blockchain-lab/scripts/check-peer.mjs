import assert from "node:assert/strict";
import { createConnection } from "node:net";
import { rpc, sleep } from "./chain.mjs";
const endpoint = "http://hgs-blockchain-lab-peer-probe:8545";
const deadline = Date.now() + 60000;
while (true) {
  try {
    await rpc("eth_chainId", [], endpoint);
    break;
  } catch (error) {
    if (Date.now() > deadline) throw error;
    await sleep(1000);
  }
}
for (const name of ["kgm", "ptt", "otoyol", "erg"])
  await new Promise((done, reject) => {
    const socket = createConnection(
      { host: `besu-${name}`, port: 30303 },
      () => {
        socket.end();
        done();
      },
    );
    socket.setTimeout(3000, () => socket.destroy(Error("P2P TCP timeout")));
    socket.once("error", reject);
  });
await sleep(8000);
const probePeers = Number(BigInt(await rpc("net_peerCount", [], endpoint)));
assert.equal(
  probePeers,
  0,
  "A node outside all validator allowlists must not establish peers",
);
const validators = await rpc("qbft_getValidatorsByBlockNumber", ["latest"]);
assert.equal(validators.length, 4);
assert.ok(
  !validators
    .map((v) => v.toLowerCase())
    .includes(process.env.PROBE_ADDRESS.toLowerCase()),
);
const nodes = [];
for (const name of ["kgm", "ptt", "otoyol", "erg"]) {
  const peers = Number(
    BigInt(await rpc("net_peerCount", [], `http://besu-${name}:8545`)),
  );
  assert.equal(peers, 3);
  nodes.push({ name, peers });
}
console.log(
  JSON.stringify({
    probePeers,
    validators,
    probeAddress: process.env.PROBE_ADDRESS,
    tcpReachableValidatorCount: 4,
    nodes,
    result: "PASS",
  }),
);
