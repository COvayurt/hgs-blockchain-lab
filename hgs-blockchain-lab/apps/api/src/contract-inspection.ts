import { createHash } from "node:crypto";
import {
  Interface,
  getBytes,
  hexlify,
  keccak256,
  toBeHex,
  toUtf8Bytes,
  zeroPadValue,
} from "ethers";
import type { ContractDTO } from "./types.js";

export interface SourceBundle {
  contractName: string;
  entrySource: string;
  compilerVersion: string;
  settings: Record<string, any>;
  sources: { path: string; content: string }[];
  sourceDigest: string;
  abi: any[];
  creationBytecode: string;
  runtimeBytecode: string;
  immutableReferences: {
    name: string;
    locations: { start: number; length: number }[];
  }[];
}
export interface ContractManifest {
  contractAddress: string;
  genesisHash: string;
  deploymentBlock: number;
  deploymentTxHash: string;
  artifactHash: string;
  runtimeBytecodeHash: string;
}
type Rpc = (method: string, params?: unknown[]) => Promise<any>;

export function expectedRuntime(
  bundle: SourceBundle,
  deploymentInput: string,
): string {
  if (
    !deploymentInput
      .toLowerCase()
      .startsWith(bundle.creationBytecode.toLowerCase())
  )
    throw Error("Creation bytecode mismatch");
  const iface = new Interface(bundle.abi);
  const args = iface
    .getAbiCoder()
    .decode(
      iface.deploy.inputs,
      `0x${deploymentInput.slice(bundle.creationBytecode.length)}`,
    );
  const total = args[2].reduce(
    (sum: bigint, customer: any) => sum + BigInt(customer[1]),
    0n,
  );
  const values: Record<string, string> = {
    pttSigner: zeroPadValue(args[1], 32),
    initialTotalKurus: toBeHex(total, 32),
    ...(args.length > 5 ? { previousLedger: zeroPadValue(args[5], 32) } : {}),
  };
  const code = getBytes(bundle.runtimeBytecode);
  for (const reference of bundle.immutableReferences) {
    if (!(reference.name in values)) throw Error("Unsupported immutable");
    const value = getBytes(values[reference.name]);
    for (const location of reference.locations) {
      if (
        location.length !== value.length ||
        location.start < 0 ||
        location.start + location.length > code.length
      )
        throw Error("Invalid immutable location");
      code.set(value, location.start);
    }
  }
  return hexlify(code);
}

export async function inspectContract(
  rpc: Rpc,
  address: string,
  bundle: SourceBundle,
  manifest: ContractManifest | null,
): Promise<ContractDTO | null> {
  const observedAtBlock = Number(BigInt(await rpc("eth_blockNumber")));
  const runtimeBytecode: string = await rpc("eth_getCode", [
    address,
    `0x${observedAtBlock.toString(16)}`,
  ]);
  if (runtimeBytecode === "0x") return null;
  const result: ContractDTO = {
    address,
    observedAtBlock,
    runtimeBytecode,
    runtimeBytecodeHash: keccak256(runtimeBytecode),
    contractName: null,
    deployment: null,
    source: null,
    verification: {
      status: "UNAVAILABLE",
      reason:
        "Bu adres için yerel kaynak/deploy kaydı yok. Ağdan okunan bytecode gösteriliyor.",
      creationMatch: null,
      runtimeMatch: null,
    },
  };
  if (!manifest) return result;
  const sourceIntact =
    keccak256(toUtf8Bytes(JSON.stringify(bundle.sources))) ===
    bundle.sourceDigest;
  const artifactMatches =
    createHash("sha256").update(bundle.creationBytecode).digest("hex") ===
    manifest.artifactHash;
  const [tx, receipt] = await Promise.all([
    rpc("eth_getTransactionByHash", [manifest.deploymentTxHash]),
    rpc("eth_getTransactionReceipt", [manifest.deploymentTxHash]),
  ]);
  const creationMatch = Boolean(
    sourceIntact &&
    artifactMatches &&
    tx &&
    tx.to === null &&
    tx.hash?.toLowerCase() === manifest.deploymentTxHash.toLowerCase() &&
    receipt?.status === "0x1" &&
    receipt.contractAddress?.toLowerCase() === address.toLowerCase() &&
    Number(BigInt(receipt.blockNumber)) === manifest.deploymentBlock &&
    tx.input?.toLowerCase().startsWith(bundle.creationBytecode.toLowerCase()),
  );
  let runtimeMatch = false;
  if (creationMatch) {
    try {
      runtimeMatch =
        expectedRuntime(bundle, tx.input).toLowerCase() ===
          runtimeBytecode.toLowerCase() &&
        result.runtimeBytecodeHash === manifest.runtimeBytecodeHash;
    } catch {
      /* Invalid constructor/immutable metadata cannot be marked verified. */
    }
  }
  result.verification = {
    status: creationMatch && runtimeMatch ? "VERIFIED" : "MISMATCH",
    reason:
      creationMatch && runtimeMatch
        ? "Yerel kaynaklar aynı solc ayarlarıyla derlendi. Creation bytecode deploy işlemiyle; constructor immutable değerleri uygulanmış runtime bytecode ağdaki kodla tam eşleşti."
        : "Kaynak, deploy işlemi veya çalışan bytecode eşleşmesi doğrulanamadı. Bu adres doğrulanmış kaynak olarak gösterilmez.",
    creationMatch,
    runtimeMatch,
  };
  if (creationMatch && runtimeMatch) {
    result.contractName = bundle.contractName;
    result.deployment = {
      transactionHash: manifest.deploymentTxHash,
      blockNumber: manifest.deploymentBlock,
    };
    result.source = {
      entrySource: bundle.entrySource,
      files: bundle.sources,
      digest: bundle.sourceDigest,
      compilerVersion: bundle.compilerVersion,
      settings: bundle.settings,
      abi: bundle.abi,
      creationBytecode: bundle.creationBytecode,
    };
  }
  return result;
}
