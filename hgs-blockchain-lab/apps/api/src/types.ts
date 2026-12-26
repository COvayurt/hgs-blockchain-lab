export type OperatorKey = "kgm" | "otoyol" | "erg";
export type InstitutionKey = OperatorKey | "ptt";
export type Action = "register" | "collect" | "distribute";
export interface Registration {
  passageId: string;
  customerId: string;
  routeId: string;
  plate: string;
  tagId?: string;
}
export interface BalanceTopUp {
  topUpId: string;
  customerId: string;
  amountKurus: string;
}
export interface PassageDTO {
  id: string;
  customerId: string;
  routeId: string;
  operatorId: string;
  amountKurus: string;
  commissionKurus: string;
  status: number;
  registeredAt: number;
}
export interface EventDTO {
  name: string;
  passageId?: string;
  args: Record<string, string>;
  transactionHash: string;
  blockNumber: number;
  logIndex: number;
}
export interface TransactionDTO {
  hash: string;
  from: string;
  to: string | null;
  institution: string | null;
  status: "PENDING" | "CONFIRMED" | "REVERTED";
  blockNumber: number | null;
  blockHash: string | null;
  gasUsed: string | null;
  gasPrice: string | null;
  events: EventDTO[];
  input?: string;
  valueWei?: string;
  nonce?: number;
  contractAddress?: string | null;
  decodedCall?: {
    name: string;
    signature: string;
    args: Record<string, string>;
  } | null;
}
export interface ActionResult {
  transactionHash: string;
  status: "CONFIRMED" | "PENDING" | "SUBMISSION_UNKNOWN";
  submitted: boolean;
  duplicate?: boolean;
  transaction?: TransactionDTO;
}
export interface BlockDTO {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  gasUsed: string;
  gasLimit: string;
  baseFeePerGas: string | null;
  stateRoot: string;
  transactionsRoot: string;
  receiptsRoot: string;
  miner: string;
  extraData: string;
  nonce: string;
  difficulty: string;
  size: number;
  transactions: string[];
}
export interface ConfigDTO {
  chainId: string;
  contractAddress: string;
  instance: string;
  customers: { id: string; name: string; enabled: boolean }[];
  vehicles: { plate: string; tagId: string; customerId: string }[];
  operators: {
    id: string;
    key: OperatorKey;
    name: string;
    color: string;
    address: string;
  }[];
  routes: {
    id: string;
    name: string;
    operatorKey: OperatorKey;
    amountKurus: string;
  }[];
  pttAddress: string;
  topUpEnabled?: boolean;
  previousInstance?: string;
}
export interface SnapshotDTO {
  blockNumber: number;
  blockHash: string;
  customers: { id: string; balanceKurus: string }[];
  operators: { id: string; balanceKurus: string }[];
  initialTotalKurus: string;
  topUpKurus?: string;
  topUps?: EventDTO[];
  pendingKurus: string;
  pttKurus: string;
  totalKurus: string;
  conserved: boolean;
  passages: PassageDTO[];
}
export interface NetworkDTO {
  chainId: string;
  height: number;
  validators: string[];
  proposerMetrics: unknown[] | null;
  nodes: {
    name: string;
    reachable: boolean;
    height: number | null;
    peers: number | null;
  }[];
}
export interface Gateway {
  contract(address: string): Promise<ContractDTO>;
  verify(): Promise<void>;
  config(): ConfigDTO;
  snapshot(): Promise<SnapshotDTO>;
  passage(id: string): Promise<PassageDTO>;
  history(id: string): Promise<TransactionDTO[]>;
  blocks(before?: number, limit?: number): Promise<BlockDTO[]>;
  block(id: string): Promise<BlockDTO>;
  transaction(hash: string): Promise<TransactionDTO>;
  network(): Promise<NetworkDTO>;
  action(
    action: Action,
    institution: InstitutionKey,
    id: string,
    registration?: Registration,
  ): Promise<ActionResult>;
  topUp?(request: BalanceTopUp): Promise<ActionResult>;
  close(): void;
}

export interface ContractDTO {
  address: string;
  observedAtBlock: number;
  runtimeBytecode: string;
  runtimeBytecodeHash: string;
  contractName: string | null;
  deployment: { transactionHash: string; blockNumber: number } | null;
  verification: {
    status: "VERIFIED" | "MISMATCH" | "UNAVAILABLE";
    reason: string;
    creationMatch: boolean | null;
    runtimeMatch: boolean | null;
  };
  source: {
    entrySource: string;
    files: { path: string; content: string }[];
    digest: string;
    compilerVersion: string;
    settings: Record<string, any>;
    abi: unknown[];
    creationBytecode: string;
  } | null;
}
