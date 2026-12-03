import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { id } from "ethers";
import { loadGateway } from "../../apps/api/dist/gateway.js";
import { createApp } from "../../apps/api/dist/server.js";
import { writeEvidence } from "../../scripts/evidence.mjs";
const instance = "api-three-step";
let gateway = await loadGateway(instance);
let app = createApp(gateway);
const config = gateway.config();
const passageId = id("API_INTEGRATION_PASSAGE_001");
const registration = {
  passageId,
  customerId: config.customers[0].id,
  routeId: config.routes[0].id,
  plate: config.vehicles[0].plate,
};
const post = (path, institution, body = {}) =>
  app.inject({
    method: "POST",
    url: path,
    headers: { "x-demo-institution": institution },
    payload: body,
  });
const paths = {
  register: "/api/operators/kgm/passages",
  collect: `/api/ptt/passages/${passageId}/collect`,
  distribute: `/api/ptt/passages/${passageId}/distribute`,
  confirm: `/api/operators/kgm/passages/${passageId}/confirm`,
};
try {
  assert.equal((await app.inject("/api/ready")).statusCode, 200);
  assert.equal(
    (await post("/api/operators/otoyol/passages", "otoyol", registration))
      .statusCode,
    403,
  );
  const beforeRejections = await gateway.snapshot();
  for (const [patch, expectedCode] of [
    [
      {
        customerId: config.customers[1].id,
        plate: config.vehicles.find(
          (v) => v.customerId === config.customers[1].id,
        ).plate,
      },
      "InsufficientBalance",
    ],
    [{ tagId: "WRONG-TAG" }, "TAG_MISMATCH"],
    [
      {
        plate: config.vehicles.find(
          (v) => v.customerId === config.customers[1].id,
        ).plate,
      },
      "VEHICLE_MISMATCH",
    ],
    [{ routeId: id("UNKNOWN_ROUTE") }, "UnknownRoute"],
  ]) {
    const rejected = await post(paths.register, "kgm", {
      ...registration,
      passageId: id(`REJECTED_${expectedCode}`),
      ...patch,
    });
    assert.equal(
      rejected.statusCode,
      expectedCode === "UnknownRoute" ? 400 : 409,
      rejected.body,
    );
    assert.equal(rejected.json().code, expectedCode);
  }
  const afterRejections = await gateway.snapshot();
  assert.equal(
    afterRejections.blockNumber,
    beforeRejections.blockNumber,
    "Rejected requests must not generate a block",
  );
  assert.deepEqual(afterRejections.passages, beforeRejections.passages);
  const register = await post(paths.register, "kgm", registration);
  assert.equal(register.statusCode, 200, register.body);
  assert.equal(
    register.json().transaction.from.toLowerCase(),
    config.operators[0].address.toLowerCase(),
  );
  const duplicate = await post(paths.register, "kgm", registration);
  assert.equal(
    duplicate.json().transactionHash,
    register.json().transactionHash,
  );
  assert.equal(
    (
      await post(paths.register, "kgm", {
        ...registration,
        customerId: config.customers[1].id,
      })
    ).statusCode,
    409,
  );
  assert.equal((await post(paths.collect, "kgm")).statusCode, 403);
  const before = await gateway.passage(passageId);
  if (before.status === 1)
    assert.equal((await post(paths.distribute, "ptt")).statusCode, 409);
  const collect = await post(paths.collect, "ptt");
  assert.equal(collect.statusCode, 200, collect.body);
  assert.equal(collect.json().transaction.events[0].name, "TollCollected");
  assert.equal(
    collect.json().transaction.from.toLowerCase(),
    config.pttAddress.toLowerCase(),
  );
  const again = await post(paths.collect, "ptt");
  assert.equal(again.json().transactionHash, collect.json().transactionHash);
  const distribute = await post(paths.distribute, "ptt");
  assert.equal(distribute.statusCode, 200, distribute.body);
  const beforeRemovedAction = await gateway.snapshot();
  assert.equal((await post(paths.confirm, "kgm")).statusCode, 404);
  assert.equal(
    (await gateway.snapshot()).blockNumber,
    beforeRemovedAction.blockNumber,
  );
  const snapshot = (await app.inject("/api/snapshot")).json();
  assert.equal(snapshot.customers[0].balanceKurus, "40000");
  assert.equal(snapshot.operators[0].balanceKurus, "9800");
  assert.equal(snapshot.pttKurus, "200");
  assert.equal(snapshot.pendingKurus, "0");
  assert.equal(snapshot.conserved, true);
  const inspectedResponse = await app.inject(
    `/api/contracts/${config.contractAddress}`,
  );
  assert.equal(inspectedResponse.statusCode, 200, inspectedResponse.body);
  const inspected = inspectedResponse.json();
  assert.equal(inspected.verification.status, "VERIFIED");
  assert.equal(inspected.verification.creationMatch, true);
  assert.equal(inspected.verification.runtimeMatch, true);
  assert.ok(
    inspected.source.files.some((file) =>
      file.content.includes("contract HGSSettlement"),
    ),
  );
  assert.equal(
    inspected.runtimeBytecode,
    await gateway.rpc("eth_getCode", [
      config.contractAddress,
      `0x${inspected.observedAtBlock.toString(16)}`,
    ]),
  );
  assert.equal(
    (await app.inject(`/api/contracts/${config.pttAddress}`)).statusCode,
    404,
  );
  const raw = await gateway.ledger.getCustomerBalance(config.customers[0].id, {
    blockTag: snapshot.blockNumber,
  });
  assert.equal(String(raw), snapshot.customers[0].balanceKurus);
  const history = (
    await app.inject(`/api/passages/${passageId}/transactions`)
  ).json();
  assert.equal(history.length, 3);
  for (const transaction of history) {
    assert.equal(transaction.status, "CONFIRMED");
    assert.equal(transaction.gasPrice, "0");
    assert.ok(BigInt(transaction.gasUsed) > 0n);
    const block = (
      await app.inject(`/api/blocks/${transaction.blockNumber}`)
    ).json();
    assert.equal(block.hash, transaction.blockHash);
    assert.ok(block.transactions.includes(transaction.hash));
    const byHash = (await app.inject(`/api/blocks/${block.hash}`)).json();
    assert.deepEqual(byHash, block);
    const rpcBlock = await gateway.rpc("eth_getBlockByHash", [
      block.hash,
      false,
    ]);
    for (const field of ["stateRoot", "transactionsRoot", "receiptsRoot"])
      assert.equal(block[field], rpcBlock[field]);
    assert.equal(block.gasLimit, String(BigInt(rpcBlock.gasLimit)));
    assert.ok(transaction.decodedCall?.name);
    assert.equal(
      transaction.input,
      (await gateway.rpc("eth_getTransactionByHash", [transaction.hash])).input,
    );
    const parent = (await app.inject(`/api/blocks/${block.number - 1}`)).json();
    assert.equal(block.parentHash, parent.hash);
  }
  await app.close();
  gateway = await loadGateway(instance);
  app = createApp(gateway);
  assert.equal(
    (await post(paths.distribute, "ptt")).json().transactionHash,
    distribute.json().transactionHash,
  );
  assert.equal((await gateway.passage(passageId)).status, 3);
  const report = {
    timestamp: new Date().toISOString(),
    instance,
    contractAddress: config.contractAddress,
    passageId,
    correctInstitutionSigning: true,
    distributionIsFinal: true,
    removedConfirmationEndpointCreatedNoBlock: true,
    invalidVehicleAndInsufficientFundsCreatedNoBlock: true,
    duplicateRequestPreservedHash: true,
    forbiddenOperatorRejected: true,
    sameBlockStateConsistent: true,
    apiRestartRecovered: true,
    snapshot,
    transactions: history,
    result: "PASS",
  };
  await writeEvidence("api-integration.json", "integration", report);
  console.log(
    JSON.stringify({
      result: "PASS",
      contractAddress: config.contractAddress,
      transactionCount: history.length,
      apiRestartRecovered: true,
    }),
  );
} finally {
  await app.close();
}
