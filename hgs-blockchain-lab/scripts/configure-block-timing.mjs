import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";

const nodes = ["kgm", "ptt", "otoyol", "erg"];
const compose = (...args) =>
  execFileSync("docker", ["compose", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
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
const files = [
  "genesis.json",
  ...nodes.map((name) => `${name}/genesis.json`),
].map((file) => resolve(".local/network", file));
const original = await readFile(files[0], "utf8");
for (const file of files) assert.equal(await readFile(file, "utf8"), original);
const genesis = JSON.parse(original);
assert.equal(genesis.config.chainId, 6642026);
assert.equal(genesis.config.qbft.blockperiodseconds, 2);
const transitions = genesis.config.transitions?.qbft ?? [];
const effective = [...transitions]
  .sort((a, b) => a.block - b.block)
  .reduce(
    (value, item) => item.emptyblockperiodseconds ?? value,
    genesis.config.qbft.emptyblockperiodseconds ?? 0,
  );
if (effective === 86400) {
  console.log(
    "24-hour empty-block delay already configured; no files or services changed.",
  );
  process.exit(0);
}
assert.equal(
  effective,
  0,
  "Unexpected existing policy; review it before changing consensus configuration.",
);
const beforeGenesis = JSON.parse(probe("block", "0x0")).hash;
const backup = resolve(
  ".local/network/timing-backups",
  new Date().toISOString().replaceAll(":", "-"),
);
await mkdir(backup, { recursive: true, mode: 0o700 });
await writeFile(resolve(backup, "genesis.json"), original, {
  flag: "wx",
  mode: 0o600,
});
// First remove quorum; the remaining RPC then reports a stable final height.
compose("stop", "besu-kgm", "besu-otoyol", "besu-erg");
let written = false;
try {
  const parent = JSON.parse(probe("block", "latest"));
  const block = Number(BigInt(parent.number)) + 1;
  assert.ok(
    transitions.every((item) => item.block < block),
    "A future transition already exists; refusing to replace it.",
  );
  compose("stop", "besu-ptt");
  genesis.config.transitions ??= {};
  genesis.config.transitions.qbft = [
    ...transitions,
    { block, emptyblockperiodseconds: 86400 },
  ];
  const updated = JSON.stringify(genesis, null, 2) + "\n";
  try {
    for (const file of files) {
      await writeFile(`${file}.timing-tmp`, updated, { mode: 0o600 });
      await rename(`${file}.timing-tmp`, file);
    }
    written = true;
  } catch (error) {
    // No validator is running yet: restore the complete original config on I/O failure.
    for (const file of files) await writeFile(file, original, { mode: 0o600 });
    throw error;
  }
  await writeFile(
    resolve(backup, "transition.json"),
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        block,
        emptyBlockPeriodSeconds: 86400,
        parentNumber: Number(BigInt(parent.number)),
        parentHash: parent.hash,
        genesisHash: beforeGenesis,
        blockchainDataDeleted: false,
      },
      null,
      2,
    ) + "\n",
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    `Configured transition at block ${block}; existing chain and keys retained. Backup: ${backup}`,
  );
} finally {
  compose("start", ...nodes.map((name) => `besu-${name}`));
}
probe("ready");
assert.equal(JSON.parse(probe("block", "0x0")).hash, beforeGenesis);
console.log(
  `Genesis hash retained. Configuration updated: ${written}. Run verify-empty-blocks.mjs to verify live behavior.`,
);
