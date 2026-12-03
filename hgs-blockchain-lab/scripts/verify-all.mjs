import { execFileSync } from "node:child_process";
const run = (command, args) =>
  execFileSync(command, args, { stdio: "inherit" });
const npm = (name, ...args) => run("npm", ["run", name, ...args]);
const compose = (args) => run("docker", ["compose", ...args]);
// Requires current, already acquired images. Never pulls, resets or deletes chain data.
npm("verify:plan");
npm("format:check");
npm("verify:unit");
npm("verify:network");
compose([
  "run",
  "--rm",
  "--no-deps",
  "tooling",
  "node",
  "scripts/verify-empty-blocks.mjs",
]);
run(process.execPath, ["scripts/verify-operations.mjs"]);
run(process.execPath, ["scripts/verify-permissioning.mjs"]);
for (const instance of ["smoke", "api-integration"]) {
  compose([
    "run",
    "--rm",
    "--pull",
    "never",
    "tooling",
    "node",
    "blockchain/scripts/deploy.mjs",
    `--instance=${instance}`,
  ]);
}
compose([
  "run",
  "--rm",
  "--pull",
  "never",
  "tooling",
  "node",
  "scripts/verify-contract.mjs",
]);
npm("test:integration");
compose([
  "run",
  "--rm",
  "--pull",
  "never",
  "tooling",
  "node",
  "scripts/verify-deployment.mjs",
]);
npm("test:e2e:stack");
// E2E restores the demo as soon as HTTP readiness succeeds. Docker's periodic
// health flag can still say "starting" until its next scheduled check.
const healthDeadline = Date.now() + 60000;
while (true) {
  const statuses = execFileSync(
    "docker",
    [
      "inspect",
      ...["besu-kgm", "besu-ptt", "besu-otoyol", "besu-erg", "api", "web"].map(
        (name) => `hgs-blockchain-lab-${name}-1`,
      ),
      "--format",
      "{{.State.Health.Status}}",
    ],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n");
  if (statuses.every((status) => status === "healthy")) break;
  if (Date.now() >= healthDeadline)
    throw Error(
      "Docker health checks did not finish after E2E demo restoration.",
    );
  await new Promise((done) => setTimeout(done, 500));
}
run(process.execPath, ["scripts/verify-runtime.mjs"]);
run(process.execPath, ["scripts/verify-egress.mjs", "--restart"]);
npm("verify:plan", "--", "--full");
console.log(
  "All required local suites passed. Test ledgers and blockchain history were preserved.",
);
