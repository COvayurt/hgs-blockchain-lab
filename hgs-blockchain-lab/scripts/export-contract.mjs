import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import solc from "solc";
import { keccak256, toUtf8Bytes } from "ethers";

for (const [contractName, filename] of [
  ["HGSSettlement", "contract-source.json"],
  ["HGSSettlementV2", "contract-source-v2.json"],
]) {
  const artifact = JSON.parse(
    await readFile(
      `blockchain/artifacts/contracts/${contractName}.sol/${contractName}.json`,
      "utf8",
    ),
  );
  const build = JSON.parse(
    await readFile(
      `blockchain/artifacts/build-info/${artifact.buildInfoId}.json`,
      "utf8",
    ),
  );
  assert.ok(solc.version().startsWith(build.solcLongVersion));
  // Recompile the exact self-contained Hardhat input, never retrieve imports online.
  const output = JSON.parse(solc.compile(JSON.stringify(build.input)));
  assert.ok(
    !(output.errors ?? []).some((error) => error.severity === "error"),
    "Source bundle compilation failed",
  );
  const compiled =
    output.contracts[artifact.inputSourceName][artifact.contractName];
  assert.equal(`0x${compiled.evm.bytecode.object}`, artifact.bytecode);
  assert.equal(
    `0x${compiled.evm.deployedBytecode.object}`,
    artifact.deployedBytecode,
  );
  const immutableNames = Object.fromEntries(
    output.sources[artifact.inputSourceName].ast.nodes
      .filter(
        (node) =>
          node.nodeType === "ContractDefinition" &&
          node.name === artifact.contractName,
      )
      .flatMap((node) =>
        node.nodes
          .filter(
            (item) =>
              item.nodeType === "VariableDeclaration" &&
              item.mutability === "immutable",
          )
          .map((item) => [String(item.id), item.name]),
      ),
  );
  const sources = Object.entries(build.input.sources).map(([path, source]) => ({
    path,
    content: source.content,
  }));
  const bundle = {
    contractName: artifact.contractName,
    entrySource: artifact.inputSourceName,
    compilerVersion: build.solcLongVersion,
    settings: build.input.settings,
    sources,
    sourceDigest: keccak256(toUtf8Bytes(JSON.stringify(sources))),
    abi: artifact.abi,
    creationBytecode: artifact.bytecode,
    runtimeBytecode: artifact.deployedBytecode,
    immutableReferences: Object.entries(artifact.immutableReferences).map(
      ([id, locations]) => ({ name: immutableNames[id], locations }),
    ),
  };
  await mkdir("infrastructure/.generated", { recursive: true });
  await writeFile(
    `infrastructure/.generated/${filename}`,
    JSON.stringify(bundle),
  );
  console.log(
    `Recompiled public source bundle: ${bundle.contractName}, ${sources.length} files, solc ${bundle.compilerVersion}.`,
  );
}
