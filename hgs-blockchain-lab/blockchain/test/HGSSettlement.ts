import { expect } from "chai";
import { network } from "hardhat";
import { describe, it, beforeEach, after } from "mocha";

const connection = await network.create();
const { ethers } = connection;
const C = ethers.id("CUSTOMER_001"),
  C2 = ethers.id("CUSTOMER_002");
const K = ethers.id("KGM"),
  O = ethers.id("OTOYOL"),
  E = ethers.id("ERG");
const R = ethers.id("ROUTE_KGM"),
  R2 = ethers.id("ROUTE_OTOYOL");
const P = ethers.id("PASSAGE_001"),
  P2 = ethers.id("PASSAGE_002");
describe("HGSSettlement", function () {
  let ledger: any;
  let admin: any, ptt: any, kgm: any, otoyol: any, erg: any, outsider: any;
  async function config(amount = 10000n) {
    return [
      admin.address,
      ptt.address,
      [
        { id: C, balanceKurus: 50000n },
        { id: C2, balanceKurus: 0n },
      ],
      [
        { id: K, signer: kgm.address },
        { id: O, signer: otoyol.address },
        { id: E, signer: erg.address },
      ],
      [
        { id: R, operatorId: K, amountKurus: amount },
        { id: R2, operatorId: O, amountKurus: 25000n },
      ],
    ];
  }
  async function conserved() {
    const t = await ledger.getAccountingTotals();
    expect(t.customers + t.pending + t.operators + t.commission).to.equal(
      t.initial,
    );
    expect(t.initial).to.equal(50000n);
    expect(
      (await ledger.getCustomerBalance(C)) +
        (await ledger.getCustomerBalance(C2)),
    ).to.equal(t.customers);
    expect(
      (await ledger.getOperatorBalance(K)) +
        (await ledger.getOperatorBalance(O)) +
        (await ledger.getOperatorBalance(E)),
    ).to.equal(t.operators);
  }
  beforeEach(async function () {
    [admin, ptt, kgm, otoyol, erg, outsider] = await ethers.getSigners();
    ledger = await ethers.deployContract("HGSSettlement", await config());
  });
  after(async () => {
    await connection.close();
  });

  it("bootstraps only synthetic accounts with exactly 50000 kurus and no runtime mint", async () => {
    await conserved();
    expect(await ledger.getCustomerBalance(C)).to.equal(50000n);
    expect(await ledger.getPTTCommissionBalance()).to.equal(0n);
    expect(
      ledger.interface.fragments.some((f: any) =>
        /mint|topUp|bootstrap/i.test(f.name ?? ""),
      ),
    ).to.equal(false);
  });
  it("conserves all money through both passages, confirming without a second credit", async () => {
    for (const [pid, route, signer] of [
      [P, R, kgm],
      [P2, R2, otoyol],
    ]) {
      await ledger.connect(signer).registerPassage(pid, C, route);
      await conserved();
      await ledger.connect(ptt).collectToll(pid);
      await conserved();
      await ledger.connect(ptt).distributeRevenue(pid);
      await conserved();
      const before = await ledger.getAccountingTotals();
      await ledger.connect(signer).confirmReceipt(pid);
      await conserved();
      expect(await ledger.getAccountingTotals()).to.deep.equal(before);
      expect((await ledger.getPassage(pid)).status).to.equal(4n);
    }
    expect(await ledger.getCustomerBalance(C)).to.equal(15000n);
    expect(await ledger.getOperatorBalance(K)).to.equal(9800n);
    expect(await ledger.getOperatorBalance(O)).to.equal(24500n);
    expect(await ledger.getOperatorBalance(E)).to.equal(0n);
    expect(await ledger.getPTTCommissionBalance()).to.equal(700n);
  });
  it("rejects unauthorized institutional actions and cross-operator registration", async () => {
    for (const signer of [admin, ptt, outsider])
      await expect(
        ledger.connect(signer).registerPassage(P, C, R),
      ).to.be.revertedWithCustomError(
        ledger,
        "AccessControlUnauthorizedAccount",
      );
    for (const signer of [otoyol, erg])
      await expect(
        ledger.connect(signer).registerPassage(P, C, R),
      ).to.be.revertedWithCustomError(ledger, "WrongOperator");
    await ledger.connect(kgm).registerPassage(P, C, R);
    await expect(
      ledger.connect(kgm).collectToll(P),
    ).to.be.revertedWithCustomError(ledger, "AccessControlUnauthorizedAccount");
    await expect(
      ledger.connect(otoyol).distributeRevenue(P),
    ).to.be.revertedWithCustomError(ledger, "AccessControlUnauthorizedAccount");
    await conserved();
  });
  it("generic role grants cannot bypass the fixed operator/PTT address binding", async () => {
    await ledger.grantRole(await ledger.OPERATOR_ROLE(), outsider.address);
    await ledger.grantRole(await ledger.PTT_ROLE(), outsider.address);
    await expect(
      ledger.connect(outsider).registerPassage(P, C, R),
    ).to.be.revertedWithCustomError(ledger, "WrongOperator");
    await ledger.connect(kgm).registerPassage(P, C, R);
    await expect(
      ledger.connect(outsider).collectToll(P),
    ).to.be.revertedWithCustomError(ledger, "WrongPTT");
    await conserved();
  });
  it("rejects duplicate passage IDs, unknown/zero IDs and unknown routes/customers/operators", async () => {
    await ledger.connect(kgm).registerPassage(P, C, R);
    await expect(
      ledger.connect(kgm).registerPassage(P, C, R),
    ).to.be.revertedWithCustomError(ledger, "DuplicatePassage");
    await expect(
      ledger.connect(kgm).registerPassage(ethers.ZeroHash, C, R),
    ).to.be.revertedWithCustomError(ledger, "InvalidConfiguration");
    await expect(
      ledger.connect(kgm).registerPassage(P2, ethers.ZeroHash, R),
    ).to.be.revertedWithCustomError(ledger, "UnknownCustomer");
    await expect(
      ledger.connect(kgm).registerPassage(P2, C, ethers.ZeroHash),
    ).to.be.revertedWithCustomError(ledger, "UnknownRoute");
    await expect(
      ledger.getOperatorBalance(ethers.ZeroHash),
    ).to.be.revertedWithCustomError(ledger, "UnknownOperator");
    await expect(ledger.getPassage(P2)).to.be.revertedWithCustomError(
      ledger,
      "UnknownPassage",
    );
    await conserved();
  });
  it("rejects insufficient balance atomically", async () => {
    await ledger.connect(kgm).registerPassage(P, C2, R);
    await expect(
      ledger.connect(ptt).collectToll(P),
    ).to.be.revertedWithCustomError(ledger, "InsufficientBalance");
    expect((await ledger.getPassage(P)).status).to.equal(1n);
    await conserved();
  });
  it("rejects skipped transitions and double collection/distribution/confirmation", async () => {
    await expect(
      ledger.connect(ptt).collectToll(P),
    ).to.be.revertedWithCustomError(ledger, "UnknownPassage");
    await ledger.connect(kgm).registerPassage(P, C, R);
    await expect(
      ledger.connect(ptt).distributeRevenue(P),
    ).to.be.revertedWithCustomError(ledger, "InvalidState");
    await expect(
      ledger.connect(kgm).confirmReceipt(P),
    ).to.be.revertedWithCustomError(ledger, "InvalidState");
    await ledger.connect(ptt).collectToll(P);
    await expect(
      ledger.connect(ptt).collectToll(P),
    ).to.be.revertedWithCustomError(ledger, "InvalidState");
    await ledger.connect(ptt).distributeRevenue(P);
    await expect(
      ledger.connect(ptt).distributeRevenue(P),
    ).to.be.revertedWithCustomError(ledger, "InvalidState");
    await expect(
      ledger.connect(otoyol).confirmReceipt(P),
    ).to.be.revertedWithCustomError(ledger, "WrongOperator");
    await expect(
      ledger.connect(ptt).confirmReceipt(P),
    ).to.be.revertedWithCustomError(ledger, "AccessControlUnauthorizedAccount");
    await ledger.connect(kgm).confirmReceipt(P);
    await expect(
      ledger.connect(kgm).confirmReceipt(P),
    ).to.be.revertedWithCustomError(ledger, "InvalidState");
    await conserved();
  });
  it("emits exact passage/customer/operator/amount data at every stage", async () => {
    await expect(ledger.connect(kgm).registerPassage(P, C, R))
      .to.emit(ledger, "PassageRegistered")
      .withArgs(P, C, K, R, 10000n);
    await expect(ledger.connect(ptt).collectToll(P))
      .to.emit(ledger, "TollCollected")
      .withArgs(P, C, 10000n, 40000n);
    await expect(ledger.connect(ptt).distributeRevenue(P))
      .to.emit(ledger, "RevenueDistributed")
      .withArgs(P, K, 10000n, 200n, 9800n);
    await expect(ledger.connect(kgm).confirmReceipt(P))
      .to.emit(ledger, "ReceiptConfirmed")
      .withArgs(P, K);
  });
  it("handles interleaved collected passages without distributing another operator revenue", async () => {
    await ledger.connect(kgm).registerPassage(P, C, R);
    await ledger.connect(otoyol).registerPassage(P2, C, R2);
    await ledger.connect(ptt).collectToll(P);
    await conserved();
    await ledger.connect(ptt).collectToll(P2);
    await conserved();
    expect((await ledger.getAccountingTotals()).pending).to.equal(35000n);
    await ledger.connect(ptt).distributeRevenue(P2);
    await conserved();
    expect(await ledger.getOperatorBalance(K)).to.equal(0n);
    expect((await ledger.getAccountingTotals()).pending).to.equal(10000n);
    await ledger.connect(ptt).distributeRevenue(P);
    await conserved();
  });
  for (const amount of [1n, 49n, 50n, 51n, 99n, 100n])
    it(`floors commission for ${amount} kurus and preserves the remainder`, async () => {
      ledger = await ethers.deployContract(
        "HGSSettlement",
        await config(amount),
      );
      await ledger.connect(kgm).registerPassage(P, C, R);
      await ledger.connect(ptt).collectToll(P);
      await ledger.connect(ptt).distributeRevenue(P);
      expect(await ledger.getPTTCommissionBalance()).to.equal(
        (amount * 200n) / 10000n,
      );
      expect(await ledger.getOperatorBalance(K)).to.equal(
        amount - (amount * 200n) / 10000n,
      );
      await conserved();
    });
  it("rejects invalid constructor amounts and duplicate/zero/overlapping identities", async () => {
    const factory = await ethers.getContractFactory("HGSSettlement");
    await expect(
      factory.deploy(...(await config(0n))),
    ).to.be.revertedWithCustomError(ledger, "InvalidAmount");
    await expect(
      factory.deploy(...(await config(ethers.MaxUint256))),
    ).to.be.revertedWithCustomError(ledger, "InvalidAmount");
    const original: any[] = await config();
    const badCases = [
      [ethers.ZeroAddress, ...original.slice(1)],
      [admin.address, admin.address, ...original.slice(2)],
      [
        admin.address,
        ptt.address,
        [
          { id: C, balanceKurus: 0 },
          { id: C, balanceKurus: 1 },
        ],
        ...original.slice(3),
      ],
      [
        admin.address,
        ptt.address,
        original[2],
        [{ id: K, signer: ptt.address }],
        original[4],
      ],
      [
        admin.address,
        ptt.address,
        original[2],
        [
          { id: K, signer: kgm.address },
          { id: O, signer: kgm.address },
        ],
        original[4],
      ],
    ];
    for (const args of badCases)
      await expect(factory.deploy(...args)).to.be.revertedWithCustomError(
        ledger,
        "InvalidConfiguration",
      );
    const wrongRoute = [...original];
    wrongRoute[4] = [{ id: R, operatorId: ethers.ZeroHash, amountKurus: 1 }];
    await expect(factory.deploy(...wrongRoute)).to.be.revertedWithCustomError(
      ledger,
      "UnknownOperator",
    );
  });
  it("extends the demo with a funded second customer and an ERG route using configuration alone", async () => {
    const route = ethers.id("ROUTE_ERG");
    const cfg: any[] = await config();
    cfg[2] = [
      { id: C, balanceKurus: 50000n },
      { id: C2, balanceKurus: 10000n },
    ];
    cfg[4].push({ id: route, operatorId: E, amountKurus: 7000n });
    ledger = await ethers.deployContract("HGSSettlement", cfg);
    await ledger.connect(erg).registerPassage(P, C2, route);
    await ledger.connect(ptt).collectToll(P);
    await ledger.connect(ptt).distributeRevenue(P);
    await ledger.connect(erg).confirmReceipt(P);
    expect(await ledger.getCustomerBalance(C2)).to.equal(3000n);
    expect(await ledger.getOperatorBalance(E)).to.equal(6860n);
    expect(await ledger.getPTTCommissionBalance()).to.equal(140n);
    const totals = await ledger.getAccountingTotals();
    expect(totals.initial).to.equal(60000n);
    expect(
      totals.customers + totals.pending + totals.operators + totals.commission,
    ).to.equal(60000n);
  });
});
