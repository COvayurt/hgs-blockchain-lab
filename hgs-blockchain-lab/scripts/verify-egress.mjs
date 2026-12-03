import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { writeEvidence } from "./evidence.mjs";
const docker = (args) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
const base = process.env.LAB_BASE_URL ?? "http://127.0.0.1:8080";
if (process.argv.includes("--restart")) docker(["compose", "restart", "web"]);
const deadline = Date.now() + 90000;
while (true) {
  try {
    if (
      (await fetch(`${base}/api/ready`, { signal: AbortSignal.timeout(3000) }))
        .ok
    )
      break;
  } catch {}
  if (Date.now() > deadline)
    throw Error("Guarded localhost web did not become ready.");
  await new Promise((done) => setTimeout(done, 500));
}
const web = JSON.parse(docker(["inspect", "hgs-blockchain-lab-web-1"]))[0];
const policy = JSON.parse(
  docker(["exec", web.Id, "cat", "/tmp/hgs-network-policy.json"]),
);
assert.equal(policy.policy, "deny-external-v1");
const status = docker(["exec", web.Id, "cat", "/proc/1/status"]);
assert.match(status, /Uid:\s+101\s+101\s+101\s+101/);
for (const name of ["CapEff", "CapPrm", "CapInh", "CapAmb", "CapBnd"])
  assert.match(status, new RegExp(`${name}:\\s+0+\\b`));
assert.match(status, /NoNewPrivs:\s+1/);
const ipv4 = docker(["exec", web.Id, "iptables", "-S", "OUTPUT"]);
const ipv6 = docker(["exec", web.Id, "ip6tables", "-S", "OUTPUT"]);
assert.match(ipv4, /-P OUTPUT DROP/);
assert.match(ipv6, /-P OUTPUT DROP/);
assert.ok(
  ipv4.includes(`-d ${policy.apiIp}/32 -p tcp -m tcp --dport 3000 -j ACCEPT`),
);
assert.ok(ipv4.includes("-d 127.0.0.11/32 -j REJECT"));
assert.match(ipv4, /-A OUTPUT -j REJECT(?: --reject-with \S+)?\s*$/);
const rejectCount = () =>
  docker(["exec", web.Id, "iptables", "-nvxL", "OUTPUT"])
    .split("\n")
    .filter((line) => /\bREJECT\b/.test(line))
    .reduce((sum, line) => sum + Number(line.trim().split(/\s+/)[0]), 0);
const before = rejectCount();
const denied = [];
for (const [name, command] of [
  [
    "external-ipv4",
    ["wget", "-T", "2", "-q", "-O", "/dev/null", "http://198.51.100.1/"],
  ],
  [
    "external-ipv6",
    ["wget", "-T", "2", "-q", "-O", "/dev/null", "http://[2001:db8::1]/"],
  ],
  ["external-dns", ["timeout", "3", "getent", "hosts", "example.com"]],
  ["change-firewall-as-nginx", ["iptables", "-P", "OUTPUT", "ACCEPT"]],
]) {
  let exitCode = 0;
  try {
    docker(["exec", "--user", "101:101", web.Id, ...command]);
  } catch (error) {
    exitCode = error.status ?? 1;
  }
  assert.notEqual(exitCode, 0, `${name} must be denied`);
  denied.push({ name, exitCode });
}
const after = rejectCount();
assert.ok(
  after > before,
  "Kernel reject counter must increase for denied probes",
);
docker([
  "exec",
  "--user",
  "101:101",
  web.Id,
  "wget",
  "-q",
  "-O",
  "/dev/null",
  "--header=Host: api:3000",
  `http://${policy.apiIp}:3000/api/ready`,
]);
assert.equal((await fetch(base)).status, 200);
assert.equal((await fetch(`${base}/api/ready`)).status, 200);

// Missing NET_ADMIN must terminate bootstrap before any HTTP server is started.
const fixture = `hgs-lab-web-failclosed-${Date.now()}`;
docker([
  "create",
  "--pull=never",
  "--name",
  fixture,
  "--label",
  "org.hgs.fixture=fail-closed",
  "--network",
  "none",
  "--read-only",
  "--tmpfs",
  "/tmp",
  "--cap-drop=ALL",
  "--security-opt",
  "no-new-privileges:true",
  web.Image,
]);
docker(["start", fixture]);
docker(["wait", fixture]);
const failed = JSON.parse(docker(["inspect", fixture]))[0];
assert.notEqual(failed.State.ExitCode, 0);
assert.equal(failed.State.Running, false);
const failedLogs = spawnSync("docker", ["logs", fixture], { encoding: "utf8" });
assert.match(
  failedLogs.stdout + failedLogs.stderr,
  /permission denied|must be root/i,
);
const report = {
  timestamp: new Date().toISOString(),
  result: "PASS",
  localhostHttp: 200,
  localhostApi: 200,
  internalApiAllowed: true,
  runtimeUid: 101,
  runtimeCapabilities: "all zero including bounding set",
  noNewPrivileges: true,
  policy,
  ipv4,
  ipv6,
  denied,
  rejectPacketsBefore: before,
  rejectPacketsAfter: after,
  failClosedWithoutNetAdmin: true,
  failClosedExitCode: failed.State.ExitCode,
  failClosedFixture: fixture,
  fixtureStoppedAndRetained: true,
  verifiedAfterWebRestart: process.argv.includes("--restart"),
  limitation:
    "Kernel rules and bounded probes; host owner and Docker administrator remain trusted.",
};
await writeEvidence("egress.json", "e2e", report);
console.log(JSON.stringify(report, null, 2));
