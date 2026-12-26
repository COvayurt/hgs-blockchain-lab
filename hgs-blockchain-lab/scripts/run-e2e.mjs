import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { sourceFingerprint } from "./evidence.mjs";
const base = process.env.LAB_BASE_URL ?? "http://127.0.0.1:8080";
const instance =
  process.env.E2E_INSTANCE ??
  `e2e-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
if (!/^e2e-[a-z0-9-]{1,25}$/.test(instance))
  throw Error("E2E requires an explicit test-only deployment instance.");
const source = await sourceFingerprint("e2e");
for (const service of ["api", "web"]) {
  const actual = execFileSync(
    "docker",
    [
      "inspect",
      `hgs-blockchain-lab-${service}-1`,
      "--format",
      '{{index .Config.Labels "org.hgs.source-sha"}}',
    ],
    { encoding: "utf8" },
  ).trim();
  if (actual !== source)
    throw Error(
      `Stale ${service} image. Run npm run lab:build and docker compose up -d before E2E.`,
    );
}
const original = await (await fetch(`${base}/api/config`)).json();
const restore = original.instance.startsWith("e2e-")
  ? JSON.parse(
      execFileSync("docker", ["compose", "config", "--format", "json"], {
        encoding: "utf8",
      }),
    ).services.api.environment.DEMO_INSTANCE
  : original.instance;
const compose = (args, target = instance) =>
  execFileSync("docker", ["compose", ...args], {
    stdio: "inherit",
    env: { ...process.env, DEMO_INSTANCE: target },
  });
async function waitForInstance(target) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      const ready = await fetch(`${base}/api/ready`, {
        signal: AbortSignal.timeout(5000),
      });
      const config = await (
        await fetch(`${base}/api/config`, { signal: AbortSignal.timeout(5000) })
      ).json();
      if (ready.ok && config.instance === target) return;
    } catch {
      /* bounded startup recovery */
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
  throw Error(`Instance ${target} did not become ready.`);
}
compose([
  "run",
  "--rm",
  "tooling",
  "node",
  "blockchain/scripts/deploy.mjs",
  `--instance=${instance}`,
]);
try {
  compose(["up", "-d", "--no-deps", "api"]);
  compose(["restart", "web"]);
  await waitForInstance(instance);
  execFileSync(
    process.execPath,
    [resolve("node_modules/@playwright/test/cli.js"), "test"],
    {
      stdio: "inherit",
      env: { ...process.env, PW_CHANNEL: process.env.PW_CHANNEL ?? "chrome" },
    },
  );
} finally {
  compose(["up", "-d", "--no-deps", "api"], restore);
  compose(["restart", "web"], restore);
  await waitForInstance(restore);
  console.log(
    `Restored ${restore} ledger. No blockchain data or test history was deleted.`,
  );
}
