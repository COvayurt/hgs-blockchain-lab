import { access, mkdir, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import {
  ContractFactory,
  Contract,
  id,
  keccak256,
  getCreateAddress,
  ZeroAddress,
} from "ethers";
import {
  CHAIN_ID,
  deploymentDir,
  networkDir,
  provider,
  readJSON,
  rpc,
  wallet,
  waitForNetwork,
} from "../../scripts/chain.mjs";

const instance =
  process.argv.find((a) => a.startsWith("--instance="))?.split("=")[1] ??
  "demo";
const migrateFrom = process.argv
  .find((a) => a.startsWith("--migrate-from="))
  ?.split("=")[1];
if (!/^[a-z][a-z0-9-]{0,30}$/.test(instance))
  throw Error("Invalid instance name");
await waitForNetwork();
const manifest = await readJSON(resolve(networkDir, "manifest.json"));
const demo = await readJSON("infrastructure/demo.json");
const artifacts = await Promise.all(
  ["HGSSettlement", "HGSSettlementV2"].map(async (name) => {
    const artifact = await readJSON(
      `blockchain/artifacts/contracts/${name}.sol/${name}.json`,
    );
    return {
      artifact,
      hash: createHash("sha256").update(artifact.bytecode).digest("hex"),
    };
  }),
);
const [legacy, latest] = artifacts;
const genesisHash = (await rpc("eth_getBlockByNumber", ["0x0", false])).hash;
await mkdir(deploymentDir, { recursive: true });
const path = resolve(deploymentDir, `${instance}.json`);
if (
  await access(path).then(
    () => true,
    () => false,
  )
) {
  const current = await readJSON(path);
  if (
    current.chainId !== String(CHAIN_ID) ||
    current.genesisHash !== genesisHash ||
    !artifacts.some((entry) => entry.hash === current.artifactHash) ||
    keccak256(await provider.getCode(current.contractAddress)) !==
      current.runtimeBytecodeHash
  )
    throw Error("Deployment mismatch. Automatic redeploy/reset is disabled.");
  console.log(
    `Existing ${instance} deployment retained: ${current.contractAddress}`,
  );
  provider.destroy();
  process.exit(0);
}
const admin = await wallet("admin");
const pendingPath = `${path}.pending.json`;
const existingJournal = await access(pendingPath).then(
  () => readJSON(pendingPath),
  () => null,
);
const selected = existingJournal
  ? artifacts.find((entry) => entry.hash === existingJournal.artifactHash)
  : latest;
if (!selected) throw Error("Unknown deployment journal artifact");
const { artifact, hash: artifactHash } = selected;
let previous = existingJournal?.previous ?? null;
let previousPassageIds = existingJournal?.previousPassageIds ?? [];
if (migrateFrom && !existingJournal) {
  if (!/^[a-z][a-z0-9-]{0,30}$/.test(migrateFrom) || migrateFrom === instance)
    throw Error("Invalid previous instance");
  previous = await readJSON(resolve(deploymentDir, `${migrateFrom}.json`));
  if (
    previous.artifactHash !== legacy.hash ||
    previous.genesisHash !== genesisHash ||
    previous.chainId !== String(CHAIN_ID) ||
    keccak256(await provider.getCode(previous.contractAddress)) !==
      previous.runtimeBytecodeHash
  )
    throw Error("Legacy deployment mismatch");
  const old = new Contract(
    previous.contractAddress,
    legacy.artifact.abi,
    provider,
  );
  const head = await provider.getBlockNumber();
  for (let from = previous.deploymentBlock; from <= head; from += 5000) {
    const logs = await old.queryFilter(
      old.filters.PassageRegistered(),
      from,
      Math.min(head, from + 4999),
    );
    previousPassageIds.push(...logs.map((log) => log.args.passageId));
  }
  if (BigInt(previousPassageIds.length) !== (await old.passageCount()))
    throw Error("Legacy passage history incomplete");
}
const customers = demo.customers.map((c) => ({
  id: id(c.id),
  balanceKurus: BigInt(c.initialBalanceKurus),
}));
const operators = demo.operators.map((o) => ({
  id: id(o.id),
  signer: manifest.signers[o.key],
}));
const tariffs = demo.routes.map((r) => ({
  id: id(r.id),
  operatorId: id(demo.operators.find((o) => o.key === r.operatorKey).id),
  amountKurus: BigInt(r.amountKurus),
}));
const factory = new ContractFactory(artifact.abi, artifact.bytecode, admin);
const args = [
  admin.address,
  manifest.signers.ptt,
  customers,
  operators,
  tariffs,
];
if (selected === latest)
  args.push(previous?.contractAddress ?? ZeroAddress, previousPassageIds);
const tx = await factory.getDeployTransaction(...args, {
  type: 0,
  gasPrice: 0,
});
const estimate = await admin.estimateGas(tx);
let journal;
if (existingJournal) {
  journal = existingJournal;
  if (
    journal.artifactHash !== artifactHash ||
    journal.genesisHash !== genesisHash ||
    keccak256(journal.signedTransaction) !== journal.hash
  )
    throw Error(
      "Pending deployment journal mismatch; refusing a new transaction.",
    );
} else {
  const latest = await admin.getNonce("latest");
  const nonce = await admin.getNonce("pending");
  if (nonce !== latest)
    throw Error(
      "Another admin transaction is pending. No new deployment was sent.",
    );
  if (["demo", "demo-v2"].includes(instance) && nonce !== 0 && !previous)
    throw Error(
      "Demo manifest is missing on an existing chain. Recover metadata; automatic redeployment is disabled.",
    );
  const signedTransaction = await admin.signTransaction({
    ...tx,
    chainId: CHAIN_ID,
    nonce,
    gasLimit: (estimate * 12n) / 10n,
  });
  journal = {
    hash: keccak256(signedTransaction),
    address: getCreateAddress({ from: admin.address, nonce }),
    signedTransaction,
    artifactHash,
    genesisHash,
    previous,
    previousPassageIds,
  };
  await writeFile(pendingPath, JSON.stringify(journal, null, 2), {
    flag: "wx",
    mode: 0o600,
  });
}
let receipt = await provider.getTransactionReceipt(journal.hash);
if (!receipt) {
  try {
    await provider.broadcastTransaction(journal.signedTransaction);
  } catch {
    if (!(await provider.getTransaction(journal.hash)))
      throw Error(
        `Deployment submission is uncertain; journal retained for ${journal.hash}. Retry the same instance after RPC recovery.`,
      );
  }
  receipt = await provider.waitForTransaction(journal.hash, 1, 30000);
}
if (!receipt || receipt.status !== 1) throw Error("Deployment did not succeed");
const address = journal.address;
if (
  !receipt.contractAddress ||
  receipt.contractAddress.toLowerCase() !== address.toLowerCase()
)
  throw Error("Deployment receipt address mismatch.");
const totals = await new Contract(
  address,
  artifact.abi,
  provider,
).getAccountingTotals();
if (totals.initial !== 50000n) throw Error("Unexpected initial ledger total");
const result = {
  instance,
  chainId: String(CHAIN_ID),
  genesisHash,
  contractAddress: address,
  deploymentBlock: receipt.blockNumber,
  deploymentTxHash: receipt.hash,
  runtimeBytecodeHash: keccak256(await provider.getCode(address)),
  artifactHash,
  abi: artifact.abi,
  ...(previous
    ? {
        previous: {
          instance: previous.instance,
          contractAddress: previous.contractAddress,
          deploymentBlock: previous.deploymentBlock,
          runtimeBytecodeHash: previous.runtimeBytecodeHash,
          lastBlock: receipt.blockNumber - 1,
        },
      }
    : {}),
};
await writeFile(`${path}.tmp`, JSON.stringify(result, null, 2));
await rename(`${path}.tmp`, path);
console.log(
  JSON.stringify({
    instance,
    contractAddress: address,
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasPrice: String(receipt.gasPrice),
    gasUsed: String(receipt.gasUsed),
  }),
);
provider.destroy();
