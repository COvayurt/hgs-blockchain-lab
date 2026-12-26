import { expect } from "chai";
import { network } from "hardhat";
import { describe, it, after } from "mocha";

const connection = await network.create();
const { ethers } = connection;
const customer = ethers.id("CUSTOMER_001");
const empty = ethers.id("CUSTOMER_002");
const operator = ethers.id("KGM");
const route = ethers.id("ROUTE_KGM");
const topUp = ethers.id("TOP_UP");

describe("HGSSettlementV2 balance loading", function () {
  after(async () => connection.close());
  async function setup() {
    const [admin, ptt, kgm, outsider] = await ethers.getSigners();
    const args = [
      admin.address,
      ptt.address,
      [
        { id: customer, balanceKurus: 50000n },
        { id: empty, balanceKurus: 0n },
      ],
      [{ id: operator, signer: kgm.address }],
      [{ id: route, operatorId: operator, amountKurus: 10000n }],
    ];
    return { admin, ptt, kgm, outsider, args };
  }
  it("loads a zero balance account once through the PTT signer and conserves funded money through settlement", async () => {
    const { admin, ptt, kgm, outsider, args } = await setup();
    const ledger = await ethers.deployContract("HGSSettlementV2", [
      ...args,
      ethers.ZeroAddress,
      [],
    ]);
    for (const signer of [admin, kgm, outsider]) {
      await expect(
        ledger.connect(signer).getFunction("topUpBalance")(
          topUp,
          empty,
          12550n,
        ),
      ).to.be.revertedWithCustomError(
        ledger,
        "AccessControlUnauthorizedAccount",
      );
    }
    await expect(
      ledger.connect(ptt).getFunction("topUpBalance")(topUp, empty, 0n),
    ).to.be.revertedWithCustomError(ledger, "InvalidAmount");
    await expect(
      ledger.connect(ptt).getFunction("topUpBalance")(
        topUp,
        ethers.id("UNKNOWN"),
        1n,
      ),
    ).to.be.revertedWithCustomError(ledger, "UnknownCustomer");
    await expect(
      ledger.connect(ptt).getFunction("topUpBalance")(topUp, empty, 12550n),
    )
      .to.emit(ledger, "BalanceToppedUp")
      .withArgs(topUp, empty, 12550n, 12550n);
    await expect(
      ledger.connect(ptt).getFunction("topUpBalance")(topUp, empty, 12550n),
    ).to.be.revertedWithCustomError(ledger, "DuplicateTopUp");
    const passage = ethers.id("NEW_PASSAGE");
    await ledger.connect(kgm).getFunction("registerPassage")(
      passage,
      empty,
      route,
    );
    await ledger.connect(ptt).getFunction("collectToll")(passage);
    await ledger.connect(ptt).getFunction("distributeRevenue")(passage);
    expect(await ledger.getCustomerBalance(empty)).to.equal(2550n);
    const totals = await ledger.getAccountingTotals();
    expect(
      totals.customers + totals.pending + totals.operators + totals.commission,
    ).to.equal(totals.initial + (await ledger.totalTopUpKurus()));
    expect(await ledger.totalTopUpKurus()).to.equal(12550n);
  });
  it("migrates legacy balances, completed and pending passages without replaying transfers", async () => {
    const { ptt, kgm, args } = await setup();
    const previous = await ethers.deployContract("HGSSettlement", args);
    const ids = [
      ethers.id("DONE"),
      ethers.id("COLLECTED"),
      ethers.id("REGISTERED"),
    ];
    for (const id of ids)
      await previous.connect(kgm).getFunction("registerPassage")(
        id,
        customer,
        route,
      );
    await previous.connect(ptt).getFunction("collectToll")(ids[0]);
    await previous.connect(ptt).getFunction("distributeRevenue")(ids[0]);
    await previous.connect(ptt).getFunction("collectToll")(ids[1]);
    const address = await previous.getAddress();
    const before = await previous.getAccountingTotals();
    await expect(
      ethers.deployContract("HGSSettlementV2", [
        ...args,
        address,
        ids.slice(0, 2),
      ]),
    ).to.be.revertedWithCustomError(previous, "InvalidConfiguration");
    const ledger = await ethers.deployContract("HGSSettlementV2", [
      ...args,
      address,
      ids,
    ]);
    expect(await ledger.getAccountingTotals()).to.deep.equal(before);
    expect(await ledger.previousLedger()).to.equal(address);
    expect(await ledger.passageCount()).to.equal(3n);
    for (const id of ids)
      expect(await ledger.getPassage(id)).to.deep.equal(
        await previous.getPassage(id),
      );
    await ledger.connect(ptt).getFunction("distributeRevenue")(ids[1]);
    await ledger.connect(ptt).getFunction("collectToll")(ids[2]);
    await ledger.connect(ptt).getFunction("distributeRevenue")(ids[2]);
    expect(await ledger.getCustomerBalance(customer)).to.equal(20000n);
    expect(await previous.getAccountingTotals()).to.deep.equal(before);
  });
});
