import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/server.js";
import { AppError } from "../src/gateway.js";
import type { Gateway } from "../src/types.js";
const hash = `0x${"1".repeat(64)}`;
const body = {
  passageId: hash,
  customerId: hash,
  routeId: hash,
  plate: "34 DEM 001",
};
function stub(overrides: Partial<Gateway> = {}): Gateway {
  return {
    config: () => ({ chainId: "6642026" }) as any,
    contract: async () => ({}) as any,
    verify: async () => {},
    close() {},
    snapshot: async () => ({ passages: [] }) as any,
    passage: async () => ({}) as any,
    history: async () => [],
    blocks: async () => [],
    block: async () => ({}) as any,
    transaction: async () => ({ hash }) as any,
    network: async () => ({}) as any,
    action: async () => ({
      status: "CONFIRMED",
      submitted: true,
      transactionHash: hash,
    }),
    ...overrides,
  };
}
test("contract inspection accepts only an address and preserves no-code/RPC failure statuses", async (t) => {
  const app = createApp(
    stub({
      contract: async (address) => {
        if (address === `0x${"1".repeat(40)}`)
          throw new AppError(404, "NO_CONTRACT_CODE", "Sözleşme kodu yok.");
        throw new AppError(503, "RPC_UNAVAILABLE", "RPC yok.");
      },
    }),
  );
  t.after(() => app.close());
  assert.equal(
    (await app.inject("/api/contracts/../../secrets")).statusCode,
    404,
  );
  assert.equal((await app.inject("/api/contracts/0x123")).statusCode, 400);
  assert.equal(
    (await app.inject(`/api/contracts/0x${"1".repeat(40)}`)).statusCode,
    404,
  );
  assert.equal(
    (await app.inject(`/api/contracts/0x${"2".repeat(40)}`)).statusCode,
    503,
  );
});
test("observer validates block identifiers and preserves not-found versus RPC errors", async (t) => {
  const app = createApp(
    stub({
      block: async (value) => {
        if (value === "999")
          throw new AppError(404, "UNKNOWN_BLOCK", "Blok bulunamadı.");
        if (value === "998")
          throw new AppError(503, "RPC_ERROR", "RPC bağlantısı yok.");
        return { number: 42, hash } as any;
      },
    }),
  );
  t.after(() => app.close());
  for (const identifier of [hash, "42", "0"])
    assert.equal(
      (await app.inject(`/api/blocks/${identifier}`)).statusCode,
      200,
    );
  for (const identifier of ["0x123", "-1", "1e3", "100000000"])
    assert.equal(
      (await app.inject(`/api/blocks/${identifier}`)).statusCode,
      400,
    );
  assert.equal((await app.inject("/api/blocks/999")).statusCode, 404);
  assert.equal((await app.inject("/api/blocks/998")).statusCode, 503);
});
test("fixed action endpoints dispatch the matching institution and payload", async (t) => {
  const calls: unknown[][] = [];
  const app = createApp(
    stub({
      action: async (...args) => {
        calls.push(args);
        return { status: "CONFIRMED", submitted: true, transactionHash: hash };
      },
    }),
  );
  t.after(() => app.close());
  const registered = await app.inject({
    method: "POST",
    url: "/api/operators/kgm/passages",
    headers: { "x-demo-institution": "kgm" },
    payload: body,
  });
  assert.equal(registered.statusCode, 200);
  assert.deepEqual(calls[0], ["register", "kgm", hash, body]);
  for (const action of ["collect", "distribute"])
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: `/api/ptt/passages/${hash}/${action}`,
          headers: { "x-demo-institution": "ptt" },
          payload: {},
        })
      ).statusCode,
      200,
    );
  assert.equal(calls[1][1], "ptt");
});
test("role selector mismatch cannot select another signer", async (t) => {
  let called = false;
  const app = createApp(
    stub({
      action: async () => {
        called = true;
        throw Error("must not run");
      },
    }),
  );
  t.after(() => app.close());
  const response = await app.inject({
    method: "POST",
    url: "/api/operators/kgm/passages",
    headers: { "x-demo-institution": "otoyol" },
    payload: body,
  });
  assert.equal(response.statusCode, 403);
  assert.equal(called, false);
});
test("rejects arbitrary signer/amount fields, invalid IDs and excessive pagination", async (t) => {
  const app = createApp(stub());
  t.after(() => app.close());
  for (const extra of [
    { from: "0x123" },
    { privateKey: "secret" },
    { amountKurus: "1" },
  ])
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/api/operators/kgm/passages",
          headers: { "x-demo-institution": "kgm" },
          payload: { ...body, ...extra },
        })
      ).statusCode,
      400,
    );
  assert.equal((await app.inject("/api/passages/invalid")).statusCode, 400);
  assert.equal((await app.inject("/api/blocks?limit=51")).statusCode, 400);
});
test("enforces local Host/Origin and JSON writes", async (t) => {
  const app = createApp(stub());
  t.after(() => app.close());
  assert.equal(
    (
      await app.inject({
        url: "/api/config",
        headers: { host: "attacker.example" },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        url: "/api/config",
        headers: { origin: "https://attacker.example" },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: `/api/ptt/passages/${hash}/collect`,
        headers: { "content-type": "text/plain" },
        payload: "{}",
      })
    ).statusCode,
    415,
  );
});
test("returns pending receipt as 202 without claiming success", async (t) => {
  const app = createApp(
    stub({
      action: async () => ({
        status: "PENDING",
        submitted: true,
        transactionHash: hash,
      }),
    }),
  );
  t.after(() => app.close());
  const result = await app.inject({
    method: "POST",
    url: `/api/ptt/passages/${hash}/collect`,
    headers: { "x-demo-institution": "ptt" },
    payload: {},
  });
  assert.equal(result.statusCode, 202);
  assert.equal(result.json().status, "PENDING");
});
test("wrong-chain readiness fails and RPC errors never expose raw details", async (t) => {
  const app = createApp(
    stub({
      verify: async () => {
        throw new AppError(503, "WRONG_CHAIN", "Yanlış zincir.");
      },
      snapshot: async () => {
        throw Error("privateKey=secret-and-stack");
      },
    }),
  );
  t.after(() => app.close());
  assert.equal((await app.inject("/api/ready")).json().code, "WRONG_CHAIN");
  const result = await app.inject("/api/snapshot");
  assert.equal(result.statusCode, 503);
  assert.ok(!result.body.includes("secret"));
  assert.ok(!result.body.includes("stack"));
});

test("vehicle-aware registration requires a plate before dispatching to the signer", async (t) => {
  let writes = 0;
  const app = createApp(
    stub({
      action: async () => {
        writes++;
        throw new Error("must not dispatch");
      },
    }),
  );
  t.after(() => app.close());
  const { plate, ...missingPlate } = body;
  const response = await app.inject({
    method: "POST",
    url: "/api/operators/kgm/passages",
    headers: { "x-demo-institution": "kgm" },
    payload: missingPlate,
  });
  assert.equal(response.statusCode, 400);
  assert.equal(writes, 0);
});

test("legacy confirmation route is absent and cannot dispatch a fourth write", async (t) => {
  let calls = 0;
  const app = createApp(
    stub({
      action: async () => {
        calls++;
        throw Error("unexpected write");
      },
    }),
  );
  t.after(() => app.close());
  const response = await app.inject({
    method: "POST",
    url: `/api/operators/kgm/passages/${hash}/confirm`,
    headers: { "x-demo-institution": "kgm" },
    payload: {},
  });
  assert.equal(response.statusCode, 404);
  assert.equal(calls, 0);
});
