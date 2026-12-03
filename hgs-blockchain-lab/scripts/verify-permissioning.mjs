import { execFileSync } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { Wallet } from "ethers";
import { writeEvidence } from "./evidence.mjs";
import assert from "node:assert/strict";
const fixture = "hgs-blockchain-lab-peer-probe";
const volume = "hgs-blockchain-lab_peer-probe-data";
const directory = resolve(".local/peer-probe");
const exists = (path) =>
  access(path).then(
    () => true,
    () => false,
  );
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8" }).trim();
const network = JSON.parse(
  await readFile(".local/network/manifest.json", "utf8"),
);
const genesis = await readFile(".local/network/genesis.json");
const genesisFileHash = createHash("sha256").update(genesis).digest("hex");
let identity;
if (await exists(resolve(directory, "identity.json"))) {
  identity = JSON.parse(
    await readFile(resolve(directory, "identity.json"), "utf8"),
  );
  if (identity.genesisFileHash !== genesisFileHash) {
    const prior = JSON.parse(
      await readFile(resolve(directory, "genesis.json"), "utf8"),
    );
    const current = JSON.parse(genesis);
    // An approved scheduling transition does not change the genesis block or
    // require deleting the retained fixture's key or blockchain volume.
    delete prior.config.transitions;
    delete current.config.transitions;
    assert.deepEqual(
      prior,
      current,
      "Retained fixture belongs to another genesis; refusing automatic reset.",
    );
    await writeFile(resolve(directory, "genesis.json"), genesis);
    identity.genesisFileHash = genesisFileHash;
    await writeFile(
      resolve(directory, "identity.json"),
      JSON.stringify(identity),
    );
  }
} else {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const wallet = Wallet.createRandom();
  await writeFile(resolve(directory, "key"), wallet.privateKey.slice(2), {
    flag: "wx",
    mode: 0o600,
  });
  await writeFile(resolve(directory, "genesis.json"), genesis, { flag: "wx" });
  await writeFile(
    resolve(directory, "static-nodes.json"),
    JSON.stringify(network.validators.map((v) => v.enode)),
    { flag: "wx" },
  );
  identity = { address: wallet.address, genesisFileHash };
  await writeFile(
    resolve(directory, "identity.json"),
    JSON.stringify(identity),
    { flag: "wx" },
  );
}
let present = false;
try {
  docker("inspect", fixture, "--format", "{{.Id}}");
  present = true;
} catch {
  /* first fixture run */
}
if (!present) {
  docker(
    "volume",
    "create",
    "--label",
    "org.hgs.fixture=permissioning",
    volume,
  );
  docker(
    "run",
    "--rm",
    "--network",
    "none",
    "--cap-drop",
    "ALL",
    "--cap-add",
    "CHOWN",
    "-v",
    `${volume}:/data`,
    "node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824",
    "node",
    "-e",
    `require('fs').chownSync('/data',${process.getuid()},${process.getgid()})`,
  );
  docker(
    "run",
    "-d",
    "--name",
    fixture,
    "--label",
    "org.hgs.fixture=permissioning",
    "--network",
    "hgs-blockchain-lab_chain",
    "--ip",
    "172.29.166.99",
    "--user",
    `${process.getuid()}:${process.getgid()}`,
    "--memory",
    "1g",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges:true",
    "--read-only",
    "--tmpfs",
    "/tmp:rw,exec,nosuid,size=256m",
    "-e",
    "JAVA_OPTS=-Xms64m -Xmx512m",
    "-v",
    `${directory}:/probe:ro`,
    "-v",
    `${volume}:/var/lib/besu`,
    "-v",
    `${directory}/static-nodes.json:/var/lib/besu/static-nodes.json:ro`,
    "hyperledger/besu:26.11.2@sha256:19d6cf7fffda207c814778b301b9d4eb8f6f2d7acaad7e4ca4a974784b4f8554",
    "--genesis-file=/probe/genesis.json",
    "--data-path=/var/lib/besu",
    "--node-private-key-file=/probe/key",
    "--network-id=6642026",
    "--p2p-host=172.29.166.99",
    "--discovery-enabled=false",
    "--bootnodes=",
    "--rpc-http-enabled=true",
    "--rpc-http-host=0.0.0.0",
    "--rpc-http-api=ETH,NET,WEB3",
    `--host-allowlist=localhost,${fixture},172.29.166.99`,
    "--min-gas-price=0",
    "--tx-pool-enable-balance-check=false",
    "--logging=DEBUG",
  );
} else docker("start", fixture);
try {
  const output = docker(
    "compose",
    "run",
    "--rm",
    "--no-deps",
    "-e",
    `PROBE_ADDRESS=${identity.address}`,
    "tooling",
    "node",
    "scripts/check-peer.mjs",
  );
  const observations = JSON.parse(output);
  const logs = docker("logs", "--tail", "300", fixture)
    .split("\n")
    .filter((line) => /allowlist|permission|unauthori|disconnect/i.test(line))
    .slice(-20);
  await writeEvidence("permissioning.json", "network", {
    timestamp: new Date().toISOString(),
    ...observations,
    logs,
    fixtureRetained: true,
    blockchainDataDeleted: false,
  });
  console.log(JSON.stringify(observations, null, 2));
} finally {
  docker("stop", fixture);
  console.log(
    "Non-validator test fixture stopped; its container, identity and volume were retained.",
  );
}
