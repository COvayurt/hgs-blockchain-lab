import {
  mkdir,
  readFile,
  writeFile,
  readdir,
  access,
  chmod,
} from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { Wallet, SigningKey } from "ethers";

const root = process.cwd();
const local = resolve(root, ".local");
const network = resolve(local, "network");
const secret = resolve(local, "secrets");
const manifestPath = resolve(network, "manifest.json");
const exists = async (path) =>
  access(path).then(
    () => true,
    () => false,
  );
const envPath = resolve(root, ".env");
if (await exists(envPath)) {
  const env = await readFile(envPath, "utf8");
  if (
    !env.includes(`LAB_UID=${process.getuid()}\n`) ||
    !env.includes(`LAB_GID=${process.getgid()}\n`)
  )
    throw Error(
      "Existing .env UID/GID does not match the local key owner. Configuration was not overwritten.",
    );
}
const template = JSON.parse(
  await readFile(
    resolve(root, "infrastructure/besu/qbft-template.json"),
    "utf8",
  ),
);
function verifySubset(expected, actual) {
  for (const [key, value] of Object.entries(expected)) {
    const actualKey = Object.keys(actual).find(
      (k) => k.toLowerCase() === key.toLowerCase(),
    );
    if (!actualKey)
      throw Error(`Existing genesis is missing ${key}; refusing overwrite.`);
    if (value && typeof value === "object")
      verifySubset(value, actual[actualKey]);
    else if (value !== actual[actualKey])
      throw Error(
        `Existing genesis ${key} differs from the approved template; refusing overwrite.`,
      );
  }
}
if (await exists(manifestPath)) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.chainId !== 6642026)
    throw Error("Existing network configuration mismatch; refusing overwrite.");
  if (manifest.fork !== "london" || manifest.validators.length !== 4)
    throw Error("Existing network topology/fork mismatch.");
  const existingConfig = JSON.parse(
    await readFile(resolve(network, "genesis.json"), "utf8"),
  ).config;
  // Existing chains retain their historical settings and adopt the approved
  // empty-block delay through an explicit transition, without resetting data.
  for (const transition of [...(existingConfig.transitions?.qbft ?? [])].sort(
    (a, b) => a.block - b.block,
  )) {
    if (transition.emptyblockperiodseconds !== undefined)
      existingConfig.qbft.emptyblockperiodseconds =
        transition.emptyblockperiodseconds;
  }
  verifySubset(template.genesis.config, existingConfig);
  for (const name of ["kgm", "ptt", "otoyol", "erg", "admin"]) {
    const signer = new Wallet(
      (await readFile(resolve(secret, `${name}.key`), "utf8")).trim(),
    );
    if (signer.address !== manifest.signers[name])
      throw Error("Existing business key does not match its public registry.");
  }
  for (const validator of manifest.validators) {
    const key = (
      await readFile(resolve(network, validator.name, "key"), "utf8")
    )
      .trim()
      .replace(/^0x/, "");
    if (new Wallet(`0x${key}`).address !== validator.address)
      throw Error("Existing validator key mismatch.");
    if (
      !Buffer.from(
        await readFile(resolve(network, validator.name, "genesis.json")),
      ).equals(await readFile(resolve(network, "genesis.json")))
    )
      throw Error("Node genesis mismatch; no file was changed.");
  }
  console.log("Existing local network configuration retained.");
  process.exit(0);
}
if (await exists(network))
  throw Error(
    "Incomplete network exists. Inspect it; automatic overwrite/reset is disabled.",
  );
execFileSync("docker", ["info", "--format", "{{.ServerVersion}}"], {
  stdio: "ignore",
});
const existingVolumes = execFileSync(
  "docker",
  [
    "volume",
    "ls",
    "--filter",
    "label=com.docker.compose.project=hgs-blockchain-lab",
    "--format",
    "{{.Name}}",
  ],
  { encoding: "utf8" },
).trim();
if (existingVolumes)
  throw Error(
    "Project volumes exist without local network metadata. Recover the existing metadata; automatic key/genesis regeneration is disabled.",
  );
await mkdir(network, { recursive: true, mode: 0o700 });
await mkdir(secret, { recursive: true, mode: 0o700 });
execFileSync(
  "docker",
  [
    "run",
    "--rm",
    "--user",
    `${process.getuid()}:${process.getgid()}`,
    "-v",
    `${root}:/work`,
    "-w",
    "/work",
    "hyperledger/besu:26.11.2@sha256:19d6cf7fffda207c814778b301b9d4eb8f6f2d7acaad7e4ca4a974784b4f8554",
    "operator",
    "generate-blockchain-config",
    "--config-file=/work/infrastructure/besu/qbft-template.json",
    "--to=/work/.local/network/generated",
    "--private-key-file-name=key",
  ],
  { stdio: "inherit" },
);
const keysDir = resolve(network, "generated/keys");
const folders = (await readdir(keysDir)).sort();
if (folders.length !== 4) throw Error("Expected four generated validators.");
const institutions = ["kgm", "ptt", "otoyol", "erg"];
const signers = {};
for (const name of [...institutions, "admin"]) {
  const wallet = Wallet.createRandom();
  await writeFile(resolve(secret, `${name}.key`), wallet.privateKey, {
    mode: 0o600,
    flag: "wx",
  });
  signers[name] = wallet.address;
}
const validators = [];
for (const [index, name] of institutions.entries()) {
  const privateKey = (
    await readFile(resolve(keysDir, folders[index], "key"), "utf8")
  )
    .trim()
    .replace(/^0x/, "");
  const wallet = new Wallet(`0x${privateKey}`);
  const pub = SigningKey.computePublicKey(wallet.privateKey, false).slice(4);
  const ip = `172.29.166.${11 + index}`;
  const dir = resolve(network, name);
  await mkdir(dir, { mode: 0o700 });
  await writeFile(resolve(dir, "key"), privateKey, { mode: 0o600, flag: "wx" });
  validators.push({
    name,
    address: wallet.address,
    enode: `enode://${pub}@${ip}:30303`,
    ip,
  });
}
const permissions = `nodes-allowlist=${JSON.stringify(validators.map((v) => v.enode))}\naccounts-allowlist=${JSON.stringify(Object.values(signers))}\n`;
for (const validator of validators) {
  const dir = resolve(network, validator.name);
  await writeFile(resolve(dir, "permissions_config.toml"), permissions);
  await writeFile(
    resolve(dir, "static-nodes.json"),
    JSON.stringify(
      validators.filter((v) => v.name !== validator.name).map((v) => v.enode),
      null,
      2,
    ),
  );
  await writeFile(
    resolve(dir, "config.toml"),
    `genesis-file="/config/genesis.json"
data-path="/var/lib/besu"
node-private-key-file="/config/key"
data-storage-format="BONSAI"
network-id=6642026
p2p-host="${validator.ip}"
discovery-enabled=false
bootnodes=[]
rpc-http-enabled=true
rpc-http-host="0.0.0.0"
rpc-http-api=["ETH","NET","WEB3","QBFT"]
host-allowlist=["localhost","besu-${validator.name}","${validator.ip}"]
min-gas-price=0
tx-pool-enable-balance-check=false
permissions-nodes-config-file-enabled=true
permissions-accounts-config-file-enabled=true
rpc-max-logs-range=5000
logging="INFO"
`,
  );
}
const genesis = await readFile(resolve(network, "generated/genesis.json"));
await writeFile(resolve(network, "genesis.json"), genesis);
for (const name of institutions)
  await writeFile(resolve(network, name, "genesis.json"), genesis);
if (!(await exists(envPath)))
  await writeFile(
    envPath,
    `LAB_UID=${process.getuid()}\nLAB_GID=${process.getgid()}\nWEB_PORT=8080\n`,
    { flag: "wx", mode: 0o600 },
  );
await writeFile(
  manifestPath,
  JSON.stringify(
    { chainId: 6642026, fork: "london", validators, signers },
    null,
    2,
  ),
  { flag: "wx" },
);
await chmod(secret, 0o700);
console.log(
  "Four validator identities and five separate local-only business/admin keys generated. No native currency allocated.",
);
