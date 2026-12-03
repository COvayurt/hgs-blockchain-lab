import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { sourceFingerprint, writeEvidence } from "./evidence.mjs";

const docker = (args, options = {}) => {
  try {
    return execFileSync("docker", args, {
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      ...options,
    });
  } catch (error) {
    // Never echo captured file contents or secret scanner input on failure.
    throw Error(
      `Docker runtime check failed: ${args[0]} (exit ${error.status ?? "unknown"})`,
    );
  }
};
const inspect = (name) =>
  JSON.parse(docker(["inspect", `hgs-blockchain-lab-${name}-1`]))[0];
const names = ["besu-kgm", "besu-ptt", "besu-otoyol", "besu-erg", "api", "web"];
const containers = Object.fromEntries(
  names.map((name) => [name, inspect(name)]),
);
const source = await sourceFingerprint("e2e");
const preflight = process.argv.includes("--preflight");
const secrets = [];
for (const name of await readdir(".local/secrets")) {
  if (!name.endsWith(".key")) continue;
  const path = resolve(".local/secrets", name);
  assert.equal(
    (await stat(path)).mode & 0o077,
    0,
    `Private key permissions: ${name}`,
  );
  secrets.push((await readFile(path, "utf8")).trim().replace(/^0x/, ""));
}
function checkNoSecret(contents, location) {
  assert.ok(
    !secrets.some((secret) => contents.includes(secret)),
    `Private key found in ${location}`,
  );
}
async function scan(path) {
  if ((await stat(path)).isDirectory()) {
    for (const name of await readdir(path)) await scan(resolve(path, name));
  } else checkNoSecret(await readFile(path, "utf8"), path);
}
await scan("apps/web/dist");
for (const name of names) {
  const container = containers[name];
  assert.equal(container.State.Health.Status, "healthy", `${name} health`);
  if (name === "web") {
    const status = docker(["exec", container.Id, "cat", "/proc/1/status"]);
    assert.match(status, /Uid:\s+101\s+101\s+101\s+101/);
    assert.match(status, /CapBnd:\s+0+\b/);
    assert.match(status, /CapEff:\s+0+\b/);
  } else
    assert.ok(
      container.Config.User && !/^(0|root)(:|$)/.test(container.Config.User),
      `${name} must run non-root`,
    );
  assert.equal(
    container.HostConfig.ReadonlyRootfs,
    true,
    `${name} read-only rootfs`,
  );
  assert.ok(container.HostConfig.CapDrop.includes("ALL"));
  assert.ok(
    container.HostConfig.SecurityOpt.includes("no-new-privileges:true"),
  );
  checkNoSecret(JSON.stringify(container.Config.Env), `${name} environment`);
  checkNoSecret(
    docker([
      "history",
      "--no-trunc",
      "--format",
      "{{.CreatedBy}}",
      container.Image,
    ]),
    `${name} image history`,
  );
  if (name !== "web")
    assert.deepEqual(
      container.HostConfig.PortBindings ?? {},
      {},
      `${name} host ports`,
    );
}
for (const name of ["api", "web"])
  assert.equal(
    containers[name].Config.Labels["org.hgs.source-sha"],
    source,
    `${name} stale image`,
  );
const apiMounts = containers.api.Mounts;
assert.ok(
  !apiMounts.some((m) => m.Source.endsWith("/admin.key")),
  "Admin key must not be mounted in API",
);
assert.equal(
  apiMounts.filter((m) => m.Destination.startsWith("/run/secrets/")).length,
  4,
);
assert.ok(
  apiMounts.every((m) => !m.RW),
  "API mounts must be read-only",
);
const runtimeScan = docker(
  [
    "exec",
    "-i",
    containers.api.Id,
    "node",
    "-e",
    `const fs=require('fs');const keys=JSON.parse(fs.readFileSync(0,'utf8'));let files=0;function walk(p){for(const f of fs.readdirSync(p,{withFileTypes:true})){const q=p+'/'+f.name;if(f.isDirectory())walk(q);else if(f.isFile()){const data=fs.readFileSync(q,'utf8');if(keys.some(k=>data.includes(k)))throw Error('Private key content in runtime path: '+q);files++;}}}walk('/workspace');process.stdout.write(JSON.stringify({files}));`,
  ],
  { input: JSON.stringify(secrets) },
);
const webFiles = docker([
  "exec",
  containers.web.Id,
  "sh",
  "-c",
  "find /usr/share/nginx/html -type f -exec cat {} \\;",
]);
checkNoSecret(webFiles, "web runtime assets");
for (const name of ["chain", "app"]) {
  const network = JSON.parse(
    docker(["network", "inspect", `hgs-blockchain-lab_${name}`]),
  )[0];
  assert.equal(network.Internal, true, `${name} network must be internal`);
}
const ports = containers.web.NetworkSettings.Ports["8080/tcp"];
if (!preflight || ports?.length) {
  assert.equal(ports?.length, 1, "Web port must actually be published");
  assert.equal(ports[0].HostIp, "127.0.0.1");
}
const nodeNetworks = Object.keys(
  containers["besu-kgm"].NetworkSettings.Networks,
);
assert.deepEqual(nodeNetworks, ["hgs-blockchain-lab_chain"]);
assert.ok(
  !Object.keys(containers.api.NetworkSettings.Networks).some((n) =>
    n.endsWith("_edge"),
  ),
);
const report = {
  timestamp: new Date().toISOString(),
  result: ports?.length === 1 ? "PASS" : "PARTIAL",
  localhostIngressVerified: ports?.length === 1,
  nonRootReadOnlyServices: names,
  apiAdminKeyAbsent: true,
  institutionalKeyFilePermissions: "0600 or stricter",
  exposedPorts: (ports ?? []).map((p) => ({
    service: "web",
    hostIp: p.HostIp,
    port: p.HostPort,
  })),
  privateNetworkIsolation: true,
  bundleAndRuntimeKeyScan: "PASS",
  scannedApiRuntimeFiles: JSON.parse(runtimeScan).files,
  limitations: [
    "Content scans and container checks are bounded checks, not a security audit.",
    "File-backed development keys are not encrypted at rest.",
  ],
};
await writeEvidence("runtime.json", "e2e", report);
console.log(JSON.stringify(report, null, 2));
