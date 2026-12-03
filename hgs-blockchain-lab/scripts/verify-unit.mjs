import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { writeEvidence } from "./evidence.mjs";
const npmCli =
  process.env.npm_execpath ??
  resolve(dirname(process.execPath), "../lib/node_modules/npm/bin/npm-cli.js");
const groups = [
  {
    name: "contracts",
    commands: [
      ["run", "test:contracts"],
      ["run", "typecheck", "-w", "blockchain"],
    ],
    count: /(\d+) passing/,
  },
  {
    name: "api",
    commands: [
      ["run", "build", "-w", "apps/api"],
      ["node", "scripts/export-contract.mjs"],
      ["run", "test:api"],
    ],
    count: /tests\s+(\d+)/,
  },
  {
    name: "web",
    commands: [
      ["run", "build", "-w", "apps/web"],
      ["run", "test:web"],
    ],
    count: /Tests\s+(\d+) passed/,
  },
];
let failed = false;
for (const group of groups) {
  let output = "",
    exitCode = 0;
  for (const args of group.commands) {
    const directNode = args[0] === "node";
    const result = spawnSync(
      process.execPath,
      directNode ? args.slice(1) : [npmCli, ...args],
      {
        encoding: "utf8",
        env: { ...process.env, FORCE_COLOR: "0" },
      },
    );
    output += `$ ${directNode ? "" : "npm "}${args.join(" ")}\n${result.stdout ?? ""}${result.stderr ?? ""}`;
    process.stdout.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    if (result.status !== 0) {
      exitCode = result.status ?? 1;
      break;
    }
  }
  const clean = output.replace(/\x1b\[[0-9;]*m/g, "");
  const count = Number(clean.match(group.count)?.[1] ?? 0);
  if (!count) exitCode = 1;
  await writeFile(`docs/testing/evidence/${group.name}-unit.log`, output);
  await writeEvidence(`${group.name}-unit.json`, group.name, {
    timestamp: new Date().toISOString(),
    commands: group.commands,
    exitCode,
    testsPassed: count,
    result: exitCode === 0 ? "PASS" : "FAIL",
  });
  if (exitCode) failed = true;
}
process.exitCode = failed ? 1 : 0;
