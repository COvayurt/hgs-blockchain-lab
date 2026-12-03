import { useEffect, useState } from "react";
import type { BlockDTO, NetworkDTO, TransactionDTO } from "../../api/src/types";
import { api, shortHash } from "./api";
import { HashValue, TransactionDetails } from "./TransactionDetails";
export function Explorer({
  blocks,
  network,
  transaction,
  transactionLoading,
  highlight,
  onTransaction,
}: {
  blocks: BlockDTO[];
  network: NetworkDTO | null;
  transaction: TransactionDTO | null;
  transactionLoading: boolean;
  highlight: number | null;
  onTransaction(hash: string): void;
}) {
  const [selectedBlock, setSelectedBlock] = useState<BlockDTO | null>(null);
  const [tab, setTab] = useState<"blocks" | "transaction">("blocks");
  const [older, setOlder] = useState<BlockDTO[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (transaction || transactionLoading) setTab("transaction");
  }, [transaction?.hash, transactionLoading]);
  const shown = older ?? blocks;
  async function openBlock(number: number) {
    try {
      setSelectedBlock(await api<BlockDTO>(`/blocks/${number}`));
      setTab("blocks");
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function olderBlocks() {
    try {
      setOlder(
        await api<BlockDTO[]>(
          `/blocks?before=${Math.max(0, shown.at(-1)!.number - 1)}&limit=10`,
        ),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const chain = shown.slice(0, 5).reverse();
  return (
    <section className="explorer panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">GERÇEK AĞ VERİSİ</span>
          <h2>Blokzincir explorer</h2>
        </div>
        <div className="height">
          <span>Güncel blok</span>
          <strong>#{network?.height ?? blocks[0]?.number ?? "—"}</strong>
        </div>
      </div>
      <p className="explainer">
        İşlemi siz gönderirsiniz. Blokları QBFT validator’ları üretir.
      </p>
      <div
        className="linked-blocks"
        aria-label="Hash ile birbirine bağlı gerçek bloklar"
      >
        {chain.map((block, i) => (
          <div className="block-link" key={block.hash}>
            <button
              className={`block-card ${highlight === block.number ? "highlight" : ""} ${selectedBlock?.hash === block.hash ? "selected" : ""}`}
              onClick={() => openBlock(block.number)}
              aria-label={`Blok ${block.number} ayrıntıları`}
            >
              <span className="cube" aria-hidden="true">
                ◇
              </span>
              <strong>#{block.number}</strong>
              <code>{block.hash.slice(0, 8)}…</code>
              <small>{block.transactions.length} işlem</small>
            </button>
            {i < chain.length - 1 && (
              <span
                className={`chain-arrow ${chain[i + 1].parentHash === block.hash ? "valid" : ""}`}
                title={
                  chain[i + 1].parentHash === block.hash
                    ? "Sonraki bloğun parent hash değeri bu bloğun hash değeriyle eşleşiyor."
                    : "Bağ doğrulanamadı."
                }
              >
                →
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="explorer-toolbar">
        <div className="tabs">
          <button
            aria-pressed={tab === "blocks"}
            onClick={() => setTab("blocks")}
          >
            Bloklar
          </button>
          <button
            aria-pressed={tab === "transaction"}
            disabled={!transaction}
            onClick={() => setTab("transaction")}
          >
            İşlem ayrıntısı {transaction ? "•" : ""}
          </button>
        </div>
        {older && (
          <button className="text-button" onClick={() => setOlder(null)}>
            Son bloklara dön
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
      {tab === "transaction" && transactionLoading ? (
        <p role="status" className="muted-text">
          İşlem ayrıntıları yükleniyor…
        </p>
      ) : tab === "transaction" && transaction ? (
        <TransactionDetails transaction={transaction} openBlock={openBlock} />
      ) : selectedBlock ? (
        <div className="block-detail" data-testid="block-detail">
          <div className="detail-title">
            <h3>Blok #{selectedBlock.number}</h3>
            <button
              className="text-button"
              onClick={() => setSelectedBlock(null)}
            >
              Listeye dön
            </button>
          </div>
          <dl className="metadata">
            <dt>Block hash</dt>
            <dd>
              <HashValue value={selectedBlock.hash} />
            </dd>
            <dt>Parent block hash</dt>
            <dd>
              <HashValue value={selectedBlock.parentHash} />
            </dd>
            <dt>Zaman</dt>
            <dd>
              {new Date(selectedBlock.timestamp * 1000).toLocaleString("tr-TR")}
            </dd>
            <dt>Tüketilen gas</dt>
            <dd>{selectedBlock.gasUsed}</dd>
          </dl>
          <h4>Bloktaki işlemler ({selectedBlock.transactions.length})</h4>
          {selectedBlock.transactions.length === 0 ? (
            <p className="muted-text">
              Bu boş blokta işlem yok. Validator’lar işlemsiz blok da
              üretebilir.
            </p>
          ) : (
            selectedBlock.transactions.map((hash) => (
              <button
                className="hash-row"
                key={hash}
                onClick={() => {
                  onTransaction(hash);
                  setTab("transaction");
                }}
              >
                <code>{shortHash(hash, 12)}</code>
                <span>İşlemi incele ↗</span>
              </button>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="block-list">
            <div className="table-head">
              <span>Blok</span>
              <span>Hash / zaman</span>
              <span>İşlem</span>
            </div>
            {shown.map((block) => (
              <button
                className={`block-row ${highlight === block.number ? "highlight" : ""}`}
                key={block.hash}
                onClick={() => openBlock(block.number)}
              >
                <strong>#{block.number}</strong>
                <span>
                  <code>{shortHash(block.hash)}</code>
                  <small>
                    {new Date(block.timestamp * 1000).toLocaleTimeString(
                      "tr-TR",
                    )}
                  </small>
                </span>
                <span
                  className={`count ${block.transactions.length ? "has-transactions" : ""}`}
                >
                  {block.transactions.length}
                </span>
              </button>
            ))}
          </div>
          <button
            className="older-button"
            onClick={olderBlocks}
            disabled={!shown.length || shown.at(-1)?.number === 0}
          >
            Önceki blokları getir ↓
          </button>
        </>
      )}
      <p className="explorer-footnote">
        Bir blok sıfır, bir veya birden çok işlem içerebilir. Her iş adımı ayrı
        bir blok üretmek anlamına gelmez.
      </p>
      {network && (
        <details className="network-details">
          <summary>
            <span className="network-icon" aria-hidden="true">
              ◉
            </span>{" "}
            Validator ağı{" "}
            <span>
              {network.nodes.filter((n) => n.reachable).length}/4 erişilebilir
            </span>
          </summary>
          <div className="validator-grid">
            {network.nodes.map((node, i) => (
              <div key={node.name}>
                <strong>
                  <i className={node.reachable ? "dot live" : "dot"} />
                  {
                    (
                      {
                        kgm: "KGM",
                        ptt: "PTT",
                        otoyol: "Otoyol A.Ş.",
                        erg: "ERG",
                      } as Record<string, string>
                    )[node.name]
                  }
                </strong>
                <span>
                  {node.reachable
                    ? `Blok #${node.height} · ${node.peers} peer`
                    : "Node’a ulaşılamıyor"}
                </span>
              </div>
            ))}
          </div>
          <p>
            İşlem gönderen kurum ile blok öneren validator farklı kavramlardır.
            Dört node tek bilgisayarda çalışır.
          </p>
          <h4>RPC’den alınan validator adresleri</h4>
          {network.validators.map((address) => (
            <code className="validator-address" key={address}>
              {address}
            </code>
          ))}
          {network.proposerMetrics ? (
            <details>
              <summary>Son blokların proposer istatistikleri</summary>
              <pre>{JSON.stringify(network.proposerMetrics, null, 2)}</pre>
            </details>
          ) : (
            <p>Proposer istatistikleri şu an alınamıyor.</p>
          )}
        </details>
      )}
    </section>
  );
}
