import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import {
  Contract,
  JsonRpcProvider,
  Wallet,
  id,
  keccak256,
  type Log,
  type InterfaceAbi,
  ZeroAddress,
} from "ethers";
import type {
  Action,
  ActionResult,
  BalanceTopUp,
  BlockDTO,
  ConfigDTO,
  EventDTO,
  Gateway,
  InstitutionKey,
  NetworkDTO,
  OperatorKey,
  PassageDTO,
  Registration,
  SnapshotDTO,
  TransactionDTO,
  ContractDTO,
} from "./types.js";
import {
  inspectContract,
  type SourceBundle,
  type ContractManifest,
} from "./contract-inspection.js";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
interface Manifest {
  instance: string;
  chainId: string;
  genesisHash: string;
  contractAddress: string;
  runtimeBytecodeHash: string;
  deploymentBlock: number;
  abi: InterfaceAbi;
  previous?: {
    instance: string;
    contractAddress: string;
    deploymentBlock: number;
    runtimeBytecodeHash: string;
    lastBlock: number;
  };
}
interface Demo {
  customers: { id: string; name: string; enabled: boolean }[];
  vehicles: { plate: string; tagId: string; customerId: string }[];
  operators: { id: string; key: OperatorKey; name: string; color: string }[];
  routes: {
    id: string;
    name: string;
    operatorKey: OperatorKey;
    amountKurus: string;
  }[];
}
type Rpc = (method: string, params?: unknown[], url?: string) => Promise<any>;
const readJSON = async (path: string) =>
  JSON.parse(await readFile(path, "utf8"));
const hex = (n: number) => `0x${n.toString(16)}`;
const numeric = (s: string) => Number(BigInt(s));
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export class BesuGateway implements Gateway {
  readonly ledger: Contract;
  private indexedTo: number;
  private logs: EventDTO[] = [];
  private indexing?: Promise<void>;
  private signerLocks = new Map<string, Promise<void>>();
  private reservations = new Map<
    string,
    { customerId: string; amount: bigint }
  >();
  private pending = new Map<
    string,
    { fingerprint: string; promise: Promise<ActionResult> }
  >();
  private readonly publicConfig: ConfigDTO;
  constructor(
    readonly manifest: Manifest,
    readonly demo: Demo,
    readonly signers: Record<InstitutionKey, Wallet>,
    readonly provider: JsonRpcProvider,
    readonly rpc: Rpc,
    readonly receiptTimeout = 20000,
    readonly contractReader?: (address: string) => Promise<ContractDTO | null>,
  ) {
    this.ledger = new Contract(
      manifest.contractAddress,
      manifest.abi,
      provider,
    );
    this.indexedTo =
      (manifest.previous?.deploymentBlock ?? manifest.deploymentBlock) - 1;
    this.publicConfig = {
      chainId: manifest.chainId,
      contractAddress: manifest.contractAddress,
      instance: manifest.instance,
      customers: demo.customers.map((c) => ({ ...c, id: id(c.id) })),
      vehicles: demo.vehicles.map((v) => ({
        ...v,
        customerId: id(v.customerId),
      })),
      operators: demo.operators.map((o) => ({
        ...o,
        id: id(o.id),
        address: signers[o.key].address,
      })),
      routes: demo.routes.map((r) => ({ ...r, id: id(r.id) })),
      pttAddress: signers.ptt.address,
      topUpEnabled: Boolean(this.ledger.interface.getFunction("topUpBalance")),
      previousInstance: manifest.previous?.instance,
    };
  }
  config() {
    return this.publicConfig;
  }
  async contract(address: string): Promise<ContractDTO> {
    if (!this.contractReader)
      throw new AppError(
        503,
        "SOURCE_UNAVAILABLE",
        "Sözleşme kaynak paketi kullanılamıyor.",
      );
    const result = await this.contractReader(address);
    if (!result)
      throw new AppError(
        404,
        "NO_CONTRACT_CODE",
        "Bu adreste çalışan sözleşme kodu yok; normal hesap olabilir.",
      );
    return result;
  }
  async verify() {
    if (
      BigInt(await this.rpc("eth_chainId")) !== 6642026n ||
      this.manifest.chainId !== "6642026"
    )
      throw new AppError(
        503,
        "WRONG_CHAIN",
        "Beklenen özel blokzincire bağlı değil.",
      );
    const genesis = await this.rpc("eth_getBlockByNumber", ["0x0", false]);
    if (
      genesis.hash !== this.manifest.genesisHash ||
      keccak256(await this.provider.getCode(this.manifest.contractAddress)) !==
        this.manifest.runtimeBytecodeHash
    )
      throw new AppError(
        503,
        "WRONG_DEPLOYMENT",
        "Zincir veya sözleşme kimliği uyuşmuyor.",
      );
    if (!same(await this.ledger.pttSigner(), this.signers.ptt.address))
      throw new AppError(503, "WRONG_SIGNER", "PTT imza adresi uyuşmuyor.");
    if (this.publicConfig.topUpEnabled) {
      const previous = this.manifest.previous;
      if (
        !same(
          await this.ledger.previousLedger(),
          previous?.contractAddress ?? ZeroAddress,
        ) ||
        (previous &&
          keccak256(await this.provider.getCode(previous.contractAddress)) !==
            previous.runtimeBytecodeHash)
      )
        throw new AppError(
          503,
          "WRONG_DEPLOYMENT",
          "Önceki defterin kimliği uyuşmuyor.",
        );
    }
    for (const op of this.publicConfig.operators)
      if (!same(await this.ledger.operatorSigners(op.id), op.address))
        throw new AppError(
          503,
          "WRONG_SIGNER",
          "Operatör imza adresi uyuşmuyor.",
        );
    for (const route of this.publicConfig.routes) {
      const actual = await this.ledger.getRoute(route.id);
      if (
        String(actual.amountKurus) !== route.amountKurus ||
        actual.operatorId !==
          this.publicConfig.operators.find((o) => o.key === route.operatorKey)
            ?.id
      )
        throw new AppError(
          503,
          "WRONG_TARIFF",
          "Demo tarifesi sözleşmeyle uyuşmuyor.",
        );
    }
  }
  private decode(
    log: Pick<
      Log,
      "topics" | "data" | "transactionHash" | "blockNumber" | "index"
    >,
  ): EventDTO | null {
    const parsed = this.ledger.interface.parseLog(log);
    if (
      !parsed ||
      ![
        "PassageRegistered",
        "TollCollected",
        "RevenueDistributed",
        "ReceiptConfirmed",
        "BalanceToppedUp",
      ].includes(parsed.name)
    )
      return null;
    const args = Object.fromEntries(
      parsed.fragment.inputs.map((input, index) => [
        input.name,
        String(parsed.args[index]),
      ]),
    );
    return {
      name: parsed.name,
      passageId: args.passageId,
      args,
      transactionHash: log.transactionHash,
      blockNumber: log.blockNumber,
      logIndex: log.index,
    };
  }
  private async index(head: number): Promise<void> {
    if (this.indexing) {
      await this.indexing;
      return this.index(head);
    }
    this.indexing = (async () => {
      for (let from = this.indexedTo + 1; from <= head; from += 5000) {
        const to = Math.min(head, from + 4999);
        const previous = this.manifest.previous;
        const logs = [];
        if (previous && from <= previous.lastBlock) {
          logs.push(
            ...(await this.provider.getLogs({
              address: previous.contractAddress,
              fromBlock: from,
              toBlock: Math.min(to, previous.lastBlock),
            })),
          );
        }
        if (to >= this.manifest.deploymentBlock) {
          logs.push(
            ...(await this.provider.getLogs({
              address: this.manifest.contractAddress,
              fromBlock: Math.max(from, this.manifest.deploymentBlock),
              toBlock: to,
            })),
          );
        }
        for (const log of logs) {
          const decoded = this.decode(log);
          if (decoded) this.logs.push(decoded);
        }
        this.indexedTo = to;
      }
    })();
    try {
      await this.indexing;
    } finally {
      this.indexing = undefined;
    }
  }
  private passageDTO(passageId: string, value: any): PassageDTO {
    return {
      id: passageId,
      customerId: value.customerId,
      routeId: value.routeId,
      operatorId: value.operatorId,
      amountKurus: String(value.amountKurus),
      commissionKurus: String(value.commissionKurus),
      status: Number(value.status),
      registeredAt: Number(value.registeredAt),
    };
  }
  async passage(passageId: string) {
    try {
      return this.passageDTO(
        passageId,
        await this.ledger.getPassage(passageId),
      );
    } catch (error) {
      throw normalizeError(error, this.ledger);
    }
  }
  async snapshot(): Promise<SnapshotDTO> {
    const head = numeric(await this.rpc("eth_blockNumber"));
    await this.index(head);
    const opts = { blockTag: head };
    const totals = await this.ledger.getAccountingTotals(opts);
    const customers = await Promise.all(
      this.publicConfig.customers.map(async (c) => ({
        id: c.id,
        balanceKurus: String(await this.ledger.getCustomerBalance(c.id, opts)),
      })),
    );
    const operators = await Promise.all(
      this.publicConfig.operators.map(async (o) => ({
        id: o.id,
        balanceKurus: String(await this.ledger.getOperatorBalance(o.id, opts)),
      })),
    );
    const ids = this.logs
      .filter((e) => e.name === "PassageRegistered" && e.blockNumber <= head)
      .slice(-50)
      .map((e) => e.passageId!);
    const passages = await Promise.all(
      ids.map(async (p) =>
        this.passageDTO(p, await this.ledger.getPassage(p, opts)),
      ),
    );
    const total =
      totals.customers + totals.pending + totals.operators + totals.commission;
    const topUpKurus = this.publicConfig.topUpEnabled
      ? await this.ledger.totalTopUpKurus(opts)
      : 0n;
    return {
      blockNumber: head,
      blockHash: (await this.rpc("eth_getBlockByNumber", [hex(head), false]))
        .hash,
      customers,
      operators,
      initialTotalKurus: String(totals.initial),
      topUpKurus: String(topUpKurus),
      topUps: this.logs
        .filter((e) => e.name === "BalanceToppedUp" && e.blockNumber <= head)
        .slice(-50),
      pendingKurus: String(totals.pending),
      pttKurus: String(totals.commission),
      totalKurus: String(total),
      conserved: total === totals.initial + topUpKurus,
      passages,
    };
  }
  async history(passageId: string) {
    await this.passage(passageId);
    await this.index(numeric(await this.rpc("eth_blockNumber")));
    const hashes = [
      ...new Set(
        this.logs
          .filter((e) => same(e.passageId ?? "", passageId))
          .map((e) => e.transactionHash),
      ),
    ];
    return Promise.all(hashes.map((hash) => this.transaction(hash)));
  }
  async transaction(hash: string): Promise<TransactionDTO> {
    const tx = await this.rpc("eth_getTransactionByHash", [hash]);
    if (!tx)
      throw new AppError(
        404,
        "UNKNOWN_TRANSACTION",
        "İşlem henüz node tarafından bulunamadı.",
      );
    const receipt = await this.rpc("eth_getTransactionReceipt", [hash]);
    let decodedCall: TransactionDTO["decodedCall"] = null;
    if (tx.to && this.isLedgerAddress(tx.to)) {
      try {
        const decoded = this.ledger.interface.parseTransaction({
          data: tx.input ?? "0x",
          value: tx.value ?? "0x0",
        });
        if (decoded)
          decodedCall = {
            name: decoded.name,
            signature: decoded.signature,
            args: Object.fromEntries(
              decoded.fragment.inputs.map((input, i) => [
                input.name || `arg${i}`,
                String(decoded.args[i]),
              ]),
            ),
          };
      } catch {
        // Unknown selector or malformed input remains visible as raw calldata.
      }
    }
    const events: EventDTO[] = [];
    for (const log of receipt?.logs ?? []) {
      if (!this.isLedgerAddress(log.address)) continue;
      const decoded = this.decode({
        ...log,
        blockNumber: numeric(log.blockNumber),
        index: numeric(log.logIndex),
      });
      if (decoded) events.push(decoded);
    }
    return {
      hash,
      from: tx.from,
      to: tx.to,
      institution:
        [
          ...this.publicConfig.operators.map((o) => ({
            address: o.address,
            name: o.name,
          })),
          { address: this.publicConfig.pttAddress, name: "PTT / HGS" },
        ].find((o) => same(o.address, tx.from))?.name ?? null,
      status: receipt
        ? receipt.status === "0x1"
          ? "CONFIRMED"
          : "REVERTED"
        : "PENDING",
      blockNumber: receipt ? numeric(receipt.blockNumber) : null,
      blockHash: receipt?.blockHash ?? null,
      gasUsed: receipt ? String(BigInt(receipt.gasUsed)) : null,
      gasPrice: receipt
        ? String(BigInt(receipt.effectiveGasPrice ?? tx.gasPrice))
        : null,
      events,
      input: tx.input ?? "0x",
      valueWei: String(BigInt(tx.value ?? "0x0")),
      nonce: numeric(tx.nonce ?? "0x0"),
      contractAddress: receipt?.contractAddress ?? null,
      decodedCall,
    };
  }
  private isLedgerAddress(address: string) {
    return (
      same(address, this.manifest.contractAddress) ||
      Boolean(
        this.manifest.previous &&
        same(address, this.manifest.previous.contractAddress),
      )
    );
  }
  async block(value: string): Promise<BlockDTO> {
    const hash = /^0x[0-9a-fA-F]{64}$/.test(value);
    const block = await this.rpc(
      hash ? "eth_getBlockByHash" : "eth_getBlockByNumber",
      [hash ? value : hex(Number(value)), false],
    );
    if (!block) throw new AppError(404, "UNKNOWN_BLOCK", "Blok bulunamadı.");
    return {
      number: numeric(block.number),
      hash: block.hash,
      parentHash: block.parentHash,
      timestamp: numeric(block.timestamp),
      gasUsed: String(BigInt(block.gasUsed)),
      gasLimit: String(BigInt(block.gasLimit)),
      baseFeePerGas:
        block.baseFeePerGas == null
          ? null
          : String(BigInt(block.baseFeePerGas)),
      stateRoot: block.stateRoot,
      transactionsRoot: block.transactionsRoot,
      receiptsRoot: block.receiptsRoot,
      miner: block.miner,
      extraData: block.extraData,
      nonce: block.nonce,
      difficulty: String(BigInt(block.difficulty)),
      size: numeric(block.size),
      transactions: block.transactions,
    };
  }
  async blocks(before?: number, limit = 10) {
    const head = numeric(await this.rpc("eth_blockNumber"));
    const start = Math.min(before ?? head, head);
    return Promise.all(
      Array.from({ length: Math.min(limit, start + 1) }, (_, i) =>
        this.block(String(start - i)),
      ),
    );
  }
  async network(): Promise<NetworkDTO> {
    const height = numeric(await this.rpc("eth_blockNumber"));
    const validators = await this.rpc("qbft_getValidatorsByBlockNumber", [
      hex(height),
    ]);
    const nodes = await Promise.all(
      ["kgm", "ptt", "otoyol", "erg"].map(async (name) => {
        try {
          const url = `http://besu-${name}:8545`;
          return {
            name,
            reachable: true,
            height: numeric(await this.rpc("eth_blockNumber", [], url)),
            peers: numeric(await this.rpc("net_peerCount", [], url)),
          };
        } catch {
          return { name, reachable: false, height: null, peers: null };
        }
      }),
    );
    let proposerMetrics = null;
    try {
      proposerMetrics = await this.rpc("qbft_getSignerMetrics", [
        hex(Math.max(1, height - 100)),
        hex(height),
      ]);
    } catch {
      /* optional API information */
    }
    return { chainId: "6642026", height, validators, proposerMetrics, nodes };
  }

  async action(
    action: Action,
    institution: InstitutionKey,
    passageId: string,
    registration?: Registration,
  ): Promise<ActionResult> {
    if (!["register", "collect", "distribute"].includes(action))
      throw new AppError(
        410,
        "ACTION_REMOVED",
        "Dağıtım mutabakatı tamamlar; ayrı onay işlemi yoktur.",
      );
    if (
      (action === "collect" || action === "distribute") !==
      (institution === "ptt")
    )
      throw new AppError(
        403,
        "WRONG_INSTITUTION",
        "Bu adım için doğru kurumu seçin.",
      );
    const key = `${passageId.toLowerCase()}:${action}`;
    const fingerprint = JSON.stringify({ institution, registration });
    return this.admit(
      key,
      fingerprint,
      () => this.submit(action, institution, passageId, registration),
      passageId,
    );
  }

  async topUp(request: BalanceTopUp): Promise<ActionResult> {
    if (!this.publicConfig.topUpEnabled)
      throw new AppError(
        409,
        "TOP_UP_UNAVAILABLE",
        "Bu defter bakiye yüklemeyi desteklemiyor.",
      );
    if (
      !/^0x[0-9a-f]{64}$/i.test(request.topUpId) ||
      /^0x0{64}$/i.test(request.topUpId) ||
      !/^[1-9][0-9]{0,72}$/.test(request.amountKurus)
    )
      throw new AppError(
        400,
        "INVALID_INPUT",
        "Yükleme tutarı ve kimliğini kontrol edin.",
      );
    const normalized = {
      ...request,
      topUpId: request.topUpId.toLowerCase(),
      customerId: request.customerId.toLowerCase(),
    };
    return this.admit(
      `${normalized.topUpId}:top-up`,
      JSON.stringify([normalized.customerId, normalized.amountKurus]),
      () => this.submitTopUp(normalized),
    );
  }

  private async submitTopUp({
    topUpId,
    customerId,
    amountKurus,
  }: BalanceTopUp): Promise<ActionResult> {
    await this.verify();
    if (!this.publicConfig.customers.some((c) => same(c.id, customerId)))
      throw new AppError(404, "UnknownCustomer", "HGS hesabı bulunamadı.");
    if (BigInt(amountKurus) > (await this.ledger.MAX_AMOUNT()))
      throw new AppError(400, "InvalidAmount", "Yükleme tutarı geçersiz.");
    const existing = await this.ledger.topUps(topUpId);
    if (existing.amountKurus !== 0n) {
      if (
        !same(existing.customerId, customerId) ||
        String(existing.amountKurus) !== amountKurus
      )
        throw new AppError(
          409,
          "DUPLICATE_PAYLOAD",
          "Yükleme kimliği farklı içerikle zaten kayıtlı.",
        );
      await this.index(numeric(await this.rpc("eth_blockNumber")));
      const event = this.logs.find(
        (e) => e.name === "BalanceToppedUp" && same(e.args.topUpId, topUpId),
      );
      if (!event)
        throw new AppError(
          503,
          "HISTORY_UNAVAILABLE",
          "Yükleme geçmişi henüz doğrulanamadı.",
        );
      const transaction = await this.transaction(event.transactionHash);
      return {
        transactionHash: transaction.hash,
        status: "CONFIRMED",
        submitted: true,
        duplicate: true,
        transaction,
      };
    }
    return this.submitTransaction(
      "ptt",
      "topUpBalance",
      [topUpId, customerId, amountKurus],
      "BalanceToppedUp",
      "topUpId",
      topUpId,
    );
  }

  private async admit(
    key: string,
    fingerprint: string,
    submit: () => Promise<ActionResult>,
    passageId?: string,
  ): Promise<ActionResult> {
    const existing = this.pending.get(key);
    if (existing) {
      if (existing.fingerprint !== fingerprint)
        throw new AppError(
          409,
          "DUPLICATE_PAYLOAD",
          "Aynı işlem kimliği farklı içerikle kullanılamaz.",
        );
      const prior = await existing.promise;
      if (prior.status !== "CONFIRMED") {
        const transaction = await this.transaction(prior.transactionHash).catch(
          () => null,
        );
        if (transaction?.status === "CONFIRMED") {
          this.pending.delete(key);
          if (passageId) this.reservations.delete(passageId.toLowerCase());
          return {
            ...prior,
            status: "CONFIRMED",
            submitted: true,
            transaction,
            duplicate: true,
          };
        }
        if (transaction?.status === "REVERTED") {
          this.pending.delete(key);
          if (passageId) this.reservations.delete(passageId.toLowerCase());
          throw new AppError(
            409,
            "TRANSACTION_REVERTED",
            "İşlem blokta başarısız oldu; muhasebe değişmedi.",
          );
        }
        if (
          !passageId &&
          !transaction &&
          prior.status === "SUBMISSION_UNKNOWN"
        ) {
          // On-chain top-up IDs make resubmission safe even if the first
          // signed transaction eventually arrives after an RPC interruption.
          if (this.pending.get(key) === existing) this.pending.delete(key);
          return this.admit(key, fingerprint, submit);
        }
      }
      return { ...prior, duplicate: true };
    }
    if (this.pending.size >= 16)
      throw new AppError(
        429,
        "BUSY",
        "Bekleyen işlemlerin tamamlanmasını bekleyin.",
      );
    // A single admission queue makes balance commitments atomic across operators.
    const previous = this.signerLocks.get("ledger") ?? Promise.resolve();
    const promise = previous.then(submit);
    const tail = promise.then(
      () => {},
      () => {},
    );
    this.signerLocks.set("ledger", tail);
    this.pending.set(key, { fingerprint, promise });
    try {
      const result = await promise;
      if (result.status === "CONFIRMED") {
        this.pending.delete(key);
        if (passageId) this.reservations.delete(passageId.toLowerCase());
      }
      return result;
    } catch (error) {
      this.pending.delete(key);
      const normalized = normalizeError(error, this.ledger);
      if (normalized.code === "TRANSACTION_REVERTED" && passageId)
        this.reservations.delete(passageId.toLowerCase());
      throw normalized;
    } finally {
      if (this.signerLocks.get("ledger") === tail)
        this.signerLocks.delete("ledger");
    }
  }

  private async submit(
    action: Action,
    institution: InstitutionKey,
    passageId: string,
    registration?: Registration,
  ): Promise<ActionResult> {
    await this.verify();
    let passage: PassageDTO | undefined;
    try {
      passage = await this.passage(passageId);
    } catch (error) {
      if (!(error instanceof AppError) || error.code !== "UnknownPassage")
        throw error;
    }
    if (!passage && action !== "register")
      throw new AppError(404, "UnknownPassage", "Geçiş bulunamadı.");
    const route = this.publicConfig.routes.find((r) =>
      same(r.id, registration?.routeId ?? passage?.routeId ?? ""),
    );
    if (action === "register" && !registration)
      throw new AppError(400, "MISSING_REGISTRATION", "Geçiş bilgisi eksik.");
    if (!route) throw new AppError(400, "UnknownRoute", "Güzergâh bulunamadı.");
    if (institution !== "ptt" && route.operatorKey !== institution)
      throw new AppError(
        403,
        "WrongOperator",
        "Operatör yalnız kendi geçişini kaydedebilir ve onaylayabilir.",
      );
    if (
      passage &&
      registration &&
      (!same(passage.customerId, registration.customerId) ||
        !same(passage.routeId, registration.routeId))
    )
      throw new AppError(
        409,
        "DUPLICATE_PAYLOAD",
        "Geçiş kimliği farklı içerikle zaten kayıtlı.",
      );
    if (action === "register") {
      const normalizePlate = (plate: string) =>
        plate.replace(/\s+/g, "").toUpperCase();
      const vehicle = this.publicConfig.vehicles.find(
        (v) => normalizePlate(v.plate) === normalizePlate(registration!.plate),
      );
      if (!vehicle || !same(vehicle.customerId, registration!.customerId))
        throw new AppError(
          409,
          "VEHICLE_MISMATCH",
          "Okunan plaka ile kişi/HGS hesabı eşleşmiyor. Zincire işlem gönderilmedi.",
        );
      if (registration!.tagId && registration!.tagId !== vehicle.tagId)
        throw new AppError(
          409,
          "TAG_MISMATCH",
          "Etiket ve plaka çelişiyor. Zincire işlem gönderilmedi.",
        );
    }
    const stage = { register: 0, collect: 1, distribute: 2 }[action];
    const event = {
      register: "PassageRegistered",
      collect: "TollCollected",
      distribute: "RevenueDistributed",
    }[action];
    const state = passage?.status ?? 0;
    if (state > stage) {
      const transaction = (await this.history(passageId)).find((t) =>
        t.events.some((e) => e.name === event),
      );
      if (!transaction)
        throw new AppError(
          503,
          "HISTORY_UNAVAILABLE",
          "İşlem geçmişi henüz doğrulanamadı.",
        );
      return {
        transactionHash: transaction.hash,
        status: "CONFIRMED",
        submitted: true,
        duplicate: true,
        transaction,
      };
    }
    if (state !== stage)
      throw new AppError(
        409,
        "InvalidState",
        "Önceki iş adımı henüz tamamlanmadı.",
      );
    if (action === "register") {
      const snapshot = await this.snapshot();
      const customer = snapshot.customers.find((c) =>
        same(c.id, registration!.customerId),
      );
      if (!customer)
        throw new AppError(404, "UnknownCustomer", "HGS hesabı bulunamadı.");
      const registered = snapshot.passages.filter(
        (p) => p.status === 1 && same(p.customerId, customer.id),
      );
      let reserved = registered.reduce(
        (sum, p) => sum + BigInt(p.amountKurus),
        0n,
      );
      for (const [pid, reservation] of this.reservations)
        if (
          same(reservation.customerId, customer.id) &&
          !snapshot.passages.some((p) => same(p.id, pid))
        )
          reserved += reservation.amount;
      const available = BigInt(customer.balanceKurus) - reserved;
      if (available < BigInt(route.amountKurus))
        throw new AppError(
          409,
          "InsufficientBalance",
          `Kullanılabilir HGS bakiyesi yetersiz${reserved > 0n ? "; önceki geçişlerin tahsilatı bekleniyor" : ""}. Zincire işlem gönderilmedi.`,
        );
    }
    if (
      action === "collect" &&
      BigInt(await this.ledger.getCustomerBalance(passage!.customerId)) <
        BigInt(passage!.amountKurus)
    )
      throw new AppError(
        409,
        "InsufficientBalance",
        "HGS bakiyesi yetersiz. Zincire işlem gönderilmedi.",
      );
    const method = {
      register: "registerPassage",
      collect: "collectToll",
      distribute: "distributeRevenue",
    }[action];
    const args =
      action === "register"
        ? [passageId, registration!.customerId, registration!.routeId]
        : [passageId];
    return this.submitTransaction(
      institution,
      method,
      args,
      event,
      "passageId",
      passageId,
      action === "register"
        ? () =>
            this.reservations.set(passageId.toLowerCase(), {
              customerId: registration!.customerId,
              amount: BigInt(route.amountKurus),
            })
        : undefined,
    );
  }

  private async submitTransaction(
    institution: InstitutionKey,
    method: string,
    args: string[],
    event: string,
    idField: string,
    requestId: string,
    beforeBroadcast?: () => void,
  ): Promise<ActionResult> {
    const signer = this.signers[institution];
    const [latest, pending] = await Promise.all(
      ["latest", "pending"].map((tag) =>
        this.rpc("eth_getTransactionCount", [signer.address, tag]),
      ),
    );
    if (latest !== pending)
      throw new AppError(
        409,
        "SIGNER_PENDING",
        "Kurumun önceki işlemi bekliyor; yeni işlem gönderilmedi.",
      );
    const request = await this.ledger
      .getFunction(method)
      .populateTransaction(...args);
    const tx = {
      ...request,
      chainId: 6642026n,
      nonce: numeric(pending),
      type: 0,
      gasPrice: 0n,
      value: 0n,
    };
    const gas = await signer.estimateGas(tx);
    const signed = await signer.signTransaction({
      ...tx,
      gasLimit: (gas * 12n) / 10n,
    });
    const hash = keccak256(signed);
    beforeBroadcast?.();
    try {
      await this.provider.broadcastTransaction(signed);
    } catch {
      try {
        await this.transaction(hash);
      } catch {
        return {
          transactionHash: hash,
          status: "SUBMISSION_UNKNOWN",
          submitted: false,
        };
      }
    }
    let receipt;
    try {
      receipt = await this.provider.waitForTransaction(
        hash,
        1,
        this.receiptTimeout,
      );
    } catch (error: any) {
      if (error.code !== "TIMEOUT") throw error;
    }
    if (!receipt)
      return { transactionHash: hash, status: "PENDING", submitted: true };
    if (receipt.status !== 1)
      throw new AppError(
        409,
        "TRANSACTION_REVERTED",
        "İşlem blokta başarısız oldu; muhasebe değişmedi.",
      );
    const transaction = await this.transaction(hash);
    if (
      !transaction.events.some(
        (e) => e.name === event && same(e.args[idField] ?? "", requestId),
      )
    )
      throw new AppError(
        503,
        "EVENT_MISMATCH",
        "Receipt alındı ancak beklenen event doğrulanamadı.",
      );
    return {
      transactionHash: hash,
      status: "CONFIRMED",
      submitted: true,
      transaction,
    };
  }
  close() {
    this.provider.destroy();
  }
}

export function normalizeError(error: any, ledger?: Contract): AppError {
  if (error instanceof AppError) return error;
  let name = error?.revert?.name;
  const data = error?.data ?? error?.info?.error?.data;
  if (!name && ledger && typeof data === "string") {
    try {
      name = ledger.interface.parseError(data)?.name;
    } catch {
      /* unknown revert */
    }
  }
  const messages: Record<string, string> = {
    UnknownPassage: "Geçiş bulunamadı.",
    UnknownCustomer: "Sürücü bulunamadı.",
    UnknownRoute: "Güzergâh bulunamadı.",
    UnknownOperator: "Operatör bulunamadı.",
    InsufficientBalance: "HGS bakiyesi yetersiz.",
    InvalidState: "Geçiş bu işlem için uygun durumda değil.",
    DuplicatePassage: "Geçiş zaten kayıtlı.",
    DuplicateTopUp: "Yükleme zaten kayıtlı.",
    InvalidAmount: "Yükleme tutarı geçersiz.",
    WrongOperator: "Bu geçiş başka bir operatöre ait.",
    WrongPTT: "PTT imza yetkisi gerekli.",
    AccessControlUnauthorizedAccount: "Kurumun bu işleme yetkisi yok.",
  };
  if (name && messages[name])
    return new AppError(
      name.startsWith("Unknown")
        ? 404
        : name.startsWith("Wrong") ||
            name === "AccessControlUnauthorizedAccount"
          ? 403
          : 409,
      name,
      messages[name],
    );
  return new AppError(
    503,
    "RPC_UNAVAILABLE",
    "Blokzincir bağlantısı veya işlem sonucu doğrulanamadı.",
  );
}

export async function loadGateway(
  instance = process.env.DEMO_INSTANCE ?? "demo",
) {
  if (!/^[a-z][a-z0-9-]{0,30}$/.test(instance))
    throw Error("Invalid deployment instance");
  const deploymentDir =
    process.env.DEPLOYMENT_DIR ?? resolve(".local/deployment");
  const manifest: Manifest = await readJSON(
    resolve(deploymentDir, `${instance}.json`),
  );
  const demo: Demo = await readJSON("infrastructure/demo.json");
  const url = process.env.RPC_URL ?? "http://besu-ptt:8545";
  const provider = new JsonRpcProvider(url, undefined, {
    cacheTimeout: -1,
    pollingInterval: 500,
  });
  const signers = {} as Record<InstitutionKey, Wallet>;
  for (const name of ["kgm", "ptt", "otoyol", "erg"] as const)
    signers[name] = new Wallet(
      (
        await readFile(
          resolve(process.env.SECRETS_DIR ?? ".local/secrets", `${name}.key`),
          "utf8",
        )
      ).trim(),
      provider,
    );
  const rpc: Rpc = async (method, params = [], endpoint = url) => {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(5000),
      });
      const result = (await response.json()) as any;
      if (!response.ok || result.error) throw Error("RPC rejected request");
      return result.result;
    } catch {
      throw new AppError(
        503,
        "RPC_UNAVAILABLE",
        "Blokzincir bağlantısı kurulamadı.",
      );
    }
  };
  const bundle: SourceBundle = await readJSON(
    "infrastructure/.generated/contract-source.json",
  );
  const v2Bundle: SourceBundle = await readJSON(
    "infrastructure/.generated/contract-source-v2.json",
  );
  const contractReader = async (address: string) => {
    let registered: ContractManifest | null = null;
    for (const name of await readdir(deploymentDir)) {
      if (!/^[a-z][a-z0-9-]{0,30}\.json$/.test(name)) continue;
      const item = await readJSON(resolve(deploymentDir, name));
      if (
        same(item.contractAddress ?? "", address) &&
        item.genesisHash === manifest.genesisHash
      ) {
        registered = item;
        break;
      }
    }
    const selected =
      [bundle, v2Bundle].find(
        (item) =>
          createHash("sha256").update(item.creationBytecode).digest("hex") ===
          registered?.artifactHash,
      ) ?? bundle;
    return inspectContract(rpc, address, selected, registered);
  };
  const gateway = new BesuGateway(
    manifest,
    demo,
    signers,
    provider,
    rpc,
    20000,
    contractReader,
  );
  try {
    await gateway.verify();
    return gateway;
  } catch (error) {
    gateway.close();
    throw error;
  }
}
