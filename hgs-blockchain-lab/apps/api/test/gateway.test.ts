import { test } from "node:test";
import assert from "node:assert/strict";
import { Wallet, id, keccak256, Interface } from "ethers";
import { BesuGateway, AppError } from "../src/gateway.js";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const config: any = {
  customers: [{ id: "CUSTOMER_001", name: "Demo", enabled: true }],
  vehicles: [
    { plate: "34 DEM 001", tagId: "TAG-001", customerId: "CUSTOMER_001" },
  ],
  operators: [{ id: "KGM", key: "kgm", name: "KGM", color: "blue" }],
  routes: [
    { id: "ROUTE_KGM", operatorKey: "kgm", name: "Demo", amountKurus: "10000" },
  ],
};
const abi = [
  "function registerPassage(bytes32 passageId, bytes32 customerId, bytes32 routeId)",
  "function collectToll(bytes32 passageId)",
  "function getPassage(bytes32) view returns (uint256)",
];
test("block observer preserves real header fields and uses number/hash RPC lookups", async () => {
  const calls: unknown[][] = [];
  const raw = {
    number: "0x2a",
    hash: id("block"),
    parentHash: id("parent"),
    timestamp: "0x64",
    gasUsed: "0x5208",
    gasLimit: "0x1c9c380",
    baseFeePerGas: "0x0",
    stateRoot: id("state"),
    transactionsRoot: id("transactions"),
    receiptsRoot: id("receipts"),
    miner: "0x" + "0".repeat(40),
    nonce: "0x0000000000000000",
    extraData: "0x1234",
    difficulty: "0x1",
    size: "0x100",
    transactions: [id("tx")],
  };
  const { gateway } = setup({}, async (...args) => {
    calls.push(args);
    return raw;
  });
  const byNumber = await gateway.block("42");
  const byHash = await gateway.block(raw.hash);
  assert.deepEqual(byHash, byNumber);
  assert.equal(calls[0][0], "eth_getBlockByNumber");
  assert.deepEqual(calls[0][1], ["0x2a", false]);
  assert.equal(calls[1][0], "eth_getBlockByHash");
  assert.equal(byNumber.stateRoot, raw.stateRoot);
  assert.equal(byNumber.transactionsRoot, raw.transactionsRoot);
  assert.equal(byNumber.receiptsRoot, raw.receiptsRoot);
  assert.equal(byNumber.gasUsed, "21000");
  assert.equal(byNumber.gasLimit, "30000000");
  assert.equal(byNumber.baseFeePerGas, "0");
  const { gateway: missing } = setup({}, async () => null);
  await assert.rejects(
    missing.block("42"),
    (error: any) => error.statusCode === 404,
  );
});
test("decodes calldata only for the bound HGS contract and keeps unknown input raw", async () => {
  const input = new Interface(abi).encodeFunctionData("collectToll", [
    id("passage"),
  ]);
  for (const [to, data, expected] of [
    ["0x" + "1".repeat(40), input, true],
    ["0x" + "2".repeat(40), input, false],
    ["0x" + "1".repeat(40), "0x1234", false],
    [null, input, false],
  ] as const) {
    const { gateway } = setup({}, async (method) =>
      method === "eth_getTransactionByHash"
        ? {
            from: "0x" + "3".repeat(40),
            to,
            input: data,
            value: "0x0",
            nonce: "0x7",
          }
        : {
            status: "0x1",
            blockNumber: "0x2a",
            blockHash: id("block"),
            gasUsed: "0x5208",
            effectiveGasPrice: "0x0",
            logs: [],
            contractAddress: to === null ? "0x" + "4".repeat(40) : null,
          },
    );
    const result = await gateway.transaction(id("tx"));
    assert.equal(result.input, data);
    assert.equal(result.nonce, 7);
    assert.equal(Boolean(result.decodedCall), expected);
    if (expected) {
      assert.equal(result.decodedCall!.name, "collectToll");
      assert.equal(result.decodedCall!.args.passageId, id("passage"));
    }
    if (to === null) assert.ok(result.contractAddress);
  }
});
function setup(
  providerOverrides: object = {},
  rpcOverrides?: (...args: any[]) => Promise<any>,
) {
  const provider: any = {
    destroy() {},
    estimateGas: async () => 80000n,
    broadcastTransaction: async () => ({}),
    waitForTransaction: async () => null,
    getCode: async () => "0x",
    ...providerOverrides,
  };
  const signers: any = Object.fromEntries(
    ["kgm", "ptt", "otoyol", "erg"].map((name) => [
      name,
      Wallet.createRandom().connect(provider),
    ]),
  );
  const manifest: any = {
    chainId: "6642026",
    instance: "unit",
    contractAddress: "0x" + "1".repeat(40),
    runtimeBytecodeHash: keccak256("0x"),
    genesisHash: "genesis",
    deploymentBlock: 0,
    abi,
  };
  const gateway = new BesuGateway(
    manifest,
    config,
    signers,
    provider,
    rpcOverrides ?? (async () => "0x0"),
    5,
  );
  Object.defineProperty(gateway.ledger, "getCustomerBalance", {
    value: async () => 50000n,
    configurable: true,
  });
  return { gateway, provider };
}
test("checks actual chain ID before allowing contract interaction", async () => {
  const { gateway } = setup({}, async () => "0x1");
  await assert.rejects(gateway.verify(), (e: any) => e.code === "WRONG_CHAIN");
});
test("checks pinned genesis/code and refuses another deployment", async () => {
  const { gateway } = setup({}, async (method) =>
    method === "eth_chainId" ? "0x65596a" : { hash: "wrong-genesis" },
  );
  await assert.rejects(
    gateway.verify(),
    (e: any) => e.code === "WRONG_DEPLOYMENT",
  );
});
test("deduplicates simultaneous same-payload requests; conflicts cannot enter submit", async () => {
  const { gateway } = setup();
  let calls = 0;
  (gateway as any).submit = async () => {
    calls++;
    await wait(15);
    return { status: "CONFIRMED", submitted: true, transactionHash: id("tx") };
  };
  const registration = {
    passageId: id("p"),
    customerId: id("c"),
    routeId: id("r"),
    plate: "34 DEM 001",
  };
  const first = gateway.action(
    "register",
    "kgm",
    registration.passageId,
    registration,
  );
  const second = gateway.action(
    "register",
    "kgm",
    registration.passageId,
    registration,
  );
  await assert.rejects(
    gateway.action("register", "kgm", registration.passageId, {
      ...registration,
      customerId: id("other"),
    }),
    (e: any) => e.code === "DUPLICATE_PAYLOAD",
  );
  assert.equal((await first).transactionHash, (await second).transactionHash);
  assert.equal(calls, 1);
});
test("serializes different actions using the same institutional signer", async () => {
  const { gateway } = setup();
  let active = 0,
    peak = 0;
  (gateway as any).submit = async () => {
    active++;
    peak = Math.max(peak, active);
    await wait(10);
    active--;
    return { status: "CONFIRMED", submitted: true, transactionHash: id("tx") };
  };
  await Promise.all([
    gateway.action("collect", "ptt", id("a")),
    gateway.action("collect", "ptt", id("b")),
  ]);
  assert.equal(peak, 1);
});
test("signed zero-fee transaction timeout remains pending; receipt revert is a conflict", async () => {
  for (const reverted of [false, true]) {
    const { gateway } = setup({
      waitForTransaction: async () => {
        if (reverted) return { status: 0 };
        throw Object.assign(Error("timeout"), { code: "TIMEOUT" });
      },
    });
    gateway.verify = async () => {};
    gateway.passage = async (pid) => ({
      id: pid,
      customerId: id("CUSTOMER_001"),
      routeId: id("ROUTE_KGM"),
      operatorId: id("KGM"),
      amountKurus: "10000",
      commissionKurus: "200",
      status: 1,
      registeredAt: 0,
    });
    if (reverted)
      await assert.rejects(
        gateway.action("collect", "ptt", id("p")),
        (e: any) => e.code === "TRANSACTION_REVERTED" && e.statusCode === 409,
      );
    else {
      const result = await gateway.action("collect", "ptt", id("p"));
      assert.equal(result.status, "PENDING");
      assert.equal(result.submitted, true);
    }
  }
});
test("restart with a pending signer nonce refuses an additional transaction", async () => {
  const { gateway } = setup({}, async (_m, p) =>
    p[1] === "pending" ? "0x1" : "0x0",
  );
  gateway.verify = async () => {};
  gateway.passage = async (pid) => ({
    id: pid,
    customerId: id("CUSTOMER_001"),
    routeId: id("ROUTE_KGM"),
    operatorId: id("KGM"),
    amountKurus: "10000",
    commissionKurus: "200",
    status: 1,
    registeredAt: 0,
  });
  await assert.rejects(
    gateway.action("collect", "ptt", id("p")),
    (e: any) => e instanceof AppError && e.code === "SIGNER_PENDING",
  );
});

function registrationFixture(balance = "50000", passages: any[] = []) {
  let broadcasts = 0;
  const { gateway } = setup({
    broadcastTransaction: async () => {
      broadcasts++;
      return {};
    },
  });
  gateway.verify = async () => {};
  gateway.passage = async () => {
    throw new AppError(404, "UnknownPassage", "missing");
  };
  gateway.snapshot = async () =>
    ({
      customers: [{ id: id("CUSTOMER_001"), balanceKurus: balance }],
      passages,
    }) as any;
  const registration = {
    passageId: id("first"),
    customerId: id("CUSTOMER_001"),
    routeId: id("ROUTE_KGM"),
    plate: "34 dem 001",
    tagId: "TAG-001",
  };
  return { gateway, registration, broadcasts: () => broadcasts };
}
test("insufficient balance is rejected before signing/broadcasting a registration", async () => {
  const f = registrationFixture("5000");
  await assert.rejects(
    f.gateway.action(
      "register",
      "kgm",
      f.registration.passageId,
      f.registration,
    ),
    (e: any) => e.code === "InsufficientBalance",
  );
  assert.equal(f.broadcasts(), 0);
});
test("plate/person and tag conflicts never enter broadcast", async () => {
  for (const patch of [
    { plate: "06 DEM 999" },
    { customerId: id("other") },
    { tagId: "TAG-wrong" },
  ]) {
    const f = registrationFixture();
    await assert.rejects(
      f.gateway.action("register", "kgm", f.registration.passageId, {
        ...f.registration,
        ...patch,
      }),
      (e: any) => ["VEHICLE_MISMATCH", "TAG_MISMATCH"].includes(e.code),
    );
    assert.equal(f.broadcasts(), 0);
  }
});
test("registered but uncollected commitments are reconstructed from chain state", async () => {
  const f = registrationFixture("15000", [
    {
      id: id("older"),
      customerId: id("CUSTOMER_001"),
      status: 1,
      amountKurus: "10000",
    },
  ]);
  await assert.rejects(
    f.gateway.action(
      "register",
      "kgm",
      f.registration.passageId,
      f.registration,
    ),
    (e: any) => e.code === "InsufficientBalance",
  );
  assert.equal(f.broadcasts(), 0);
});
test("registrations from different operators cannot reserve the same balance while a receipt is pending", async () => {
  const f = registrationFixture("15000");
  const otherRoute = {
    ...f.gateway.config().routes[0],
    id: id("ROUTE_OTOYOL"),
    operatorKey: "otoyol" as const,
  };
  f.gateway.config().routes.push(otherRoute);
  const second = {
    ...f.registration,
    passageId: id("second"),
    routeId: otherRoute.id,
  };
  const outcomes = await Promise.allSettled([
    f.gateway.action(
      "register",
      "kgm",
      f.registration.passageId,
      f.registration,
    ),
    f.gateway.action("register", "otoyol", second.passageId, second),
  ]);
  assert.equal(outcomes[0].status, "fulfilled");
  assert.equal(outcomes[1].status, "rejected");
  if (outcomes[1].status === "rejected")
    assert.equal(outcomes[1].reason.code, "InsufficientBalance");
  assert.equal(f.broadcasts(), 1);
});

test("removed confirmation cannot be invoked through the gateway", async () => {
  const f = registrationFixture();
  await assert.rejects(
    f.gateway.action("confirm" as any, "kgm", id("old")),
    (e: any) => e.code === "ACTION_REMOVED",
  );
  assert.equal(f.broadcasts(), 0);
});
