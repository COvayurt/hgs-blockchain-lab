import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getBytes, hexlify, keccak256 } from "ethers";
import {
  inspectContract,
  type SourceBundle,
} from "../src/contract-inspection.js";

const bundle: SourceBundle = JSON.parse(
  await readFile(
    new URL(
      "../../../infrastructure/.generated/contract-source.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
// Public transaction/receipt/runtime snapshot; no key material. Code is from real Besu.
const fixture = JSON.parse(
  await readFile(new URL("./fixtures/hgs-code.json", import.meta.url), "utf8"),
);
function rpcFor(data = fixture) {
  return async (method: string) =>
    (
      ({
        eth_blockNumber: "0x3000",
        eth_getCode: data.code,
        eth_getTransactionByHash: data.tx,
        eth_getTransactionReceipt: data.receipt,
      }) as Record<string, any>
    )[method];
}
test("recompiled sources match real creation and full runtime including constructor immutables", async () => {
  const result = await inspectContract(
    rpcFor(),
    fixture.manifest.contractAddress,
    bundle,
    fixture.manifest,
  );
  assert.equal(result!.verification.status, "VERIFIED");
  assert.equal(result!.verification.creationMatch, true);
  assert.equal(result!.verification.runtimeMatch, true);
  assert.equal(
    result!
      .source!.files.find((f) => f.path === bundle.entrySource)!
      .content.includes("contract HGSSettlement"),
    true,
  );
  assert.ok(
    result!.source!.files.some((f) => f.path.includes("AccessControl.sol")),
  );
  assert.equal(result!.observedAtBlock, 12288);
});
test("source text mutation cannot receive a verified badge", async () => {
  const changed = structuredClone(bundle);
  changed.sources[0].content += "\n// changed";
  const result = await inspectContract(
    rpcFor(),
    fixture.manifest.contractAddress,
    changed,
    fixture.manifest,
  );
  assert.equal(result!.verification.status, "MISMATCH");
  assert.equal(result!.source, null);
});
test("creation receipt/address mismatch cannot expose verified sources", async () => {
  const data = structuredClone(fixture);
  data.receipt.contractAddress = `0x${"9".repeat(40)}`;
  const result = await inspectContract(
    rpcFor(data),
    fixture.manifest.contractAddress,
    bundle,
    fixture.manifest,
  );
  assert.equal(result!.verification.creationMatch, false);
  assert.equal(result!.source, null);
});
test("changing immutable bytes is rejected even if manifest code hash is changed to agree", async () => {
  const data = structuredClone(fixture);
  const bytes = getBytes(data.code);
  bytes[bundle.immutableReferences[0].locations[0].start + 31] ^= 1;
  data.code = hexlify(bytes);
  data.manifest.runtimeBytecodeHash = keccak256(data.code);
  const result = await inspectContract(
    rpcFor(data),
    data.manifest.contractAddress,
    bundle,
    data.manifest,
  );
  assert.equal(result!.verification.creationMatch, true);
  assert.equal(result!.verification.runtimeMatch, false);
  assert.equal(result!.source, null);
});
test("unknown contracts show only real bytecode, and normal accounts have no contract result", async () => {
  const unknown = await inspectContract(
    rpcFor(),
    fixture.manifest.contractAddress,
    bundle,
    null,
  );
  assert.equal(unknown!.verification.status, "UNAVAILABLE");
  assert.equal(unknown!.source, null);
  assert.equal(unknown!.runtimeBytecode, fixture.code);
  const account = await inspectContract(
    rpcFor({ ...fixture, code: "0x" }),
    fixture.manifest.contractAddress,
    bundle,
    null,
  );
  assert.equal(account, null);
});
