import { useEffect, useState, useRef } from "react";
import type { BlockDTO, TransactionDTO } from "../../api/src/types";
import { api, shortHash } from "./api";
import { SiteHeader } from "./SiteHeader";
import { HashValue, TransactionDetails } from "./TransactionDetails";
import { ContractInspector } from "./ContractInspector";
import { Tabs, TabPanel } from "./Tabs";
type ObserverTab = "overview" | "transactions" | "technical";

const isBlockId = (value: string) =>
  /^(0x[0-9a-fA-F]{64}|[0-9]{1,8})$/.test(value);
const selectionFromURL = () => {
  const query = new URLSearchParams(window.location.search);
  return {
    block: query.get("block") ?? "",
    tx: query.get("tx") ?? "",
    contract: query.get("contract") ?? "",
    tab: (query.get("tab") === "technical"
      ? "technical"
      : query.get("tab") === "transactions" || query.get("tx")
        ? "transactions"
        : "overview") as ObserverTab,
  };
};

export function BlockObserver() {
  const contentRef = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState(selectionFromURL);
  const [input, setInput] = useState(selection.block);
  const [recent, setRecent] = useState<BlockDTO[]>([]);
  const [older, setOlder] = useState<BlockDTO[] | null>(null);
  const [listError, setListError] = useState("");
  const [listLoading, setListLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [block, setBlock] = useState<BlockDTO | null>(null);
  const [blockLoading, setBlockLoading] = useState(false);
  const [blockError, setBlockError] = useState("");
  const [transaction, setTransaction] = useState<TransactionDTO | null>(null);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [transactionError, setTransactionError] = useState("");
  const [retry, setRetry] = useState(0);
  const head = recent[0]?.number;
  const selectedId = selection.block || (head == null ? "" : String(head));

  useEffect(() => {
    const onPop = () => setSelection(selectionFromURL());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    setInput(selection.block);
    setFormError("");
  }, [selection.block]);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const data = await api<BlockDTO[]>("/blocks?limit=6", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setRecent(data);
          setListError("");
        }
      } catch (error) {
        if (!controller.signal.aborted) setListError((error as Error).message);
      } finally {
        if (!controller.signal.aborted)
          timer = setTimeout(poll, document.hidden ? 10000 : 5000);
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setBlock(null);
    setBlockError("");
    setBlockLoading(false);
    if (!selectedId) return () => controller.abort();
    if (!isBlockId(selectedId)) {
      setBlockError(
        "Geçerli bir blok numarası veya 0x ile başlayan 64 haneli hash girin.",
      );
      return () => controller.abort();
    }
    setBlockLoading(true);
    api<BlockDTO>(`/blocks/${encodeURIComponent(selectedId)}`, {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setBlock(value);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setBlockError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBlockLoading(false);
      });
    return () => controller.abort();
  }, [selectedId, retry]);
  useEffect(() => {
    const controller = new AbortController();
    setTransaction(null);
    setTransactionError("");
    setTransactionLoading(false);
    if (!selection.tx || !block) return () => controller.abort();
    if (!block.transactions.includes(selection.tx)) {
      setTransactionError("Bu işlem seçilen blokta bulunmuyor.");
      return () => controller.abort();
    }
    setTransactionLoading(true);
    api<TransactionDTO>(`/transactions/${selection.tx}`, {
      signal: controller.signal,
    })
      .then((value) => {
        if (controller.signal.aborted) return;
        if (value.blockHash && value.blockHash !== block.hash)
          throw Error("İşlemin receipt bilgisi seçilen blokla uyuşmuyor.");
        setTransaction(value);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setTransactionError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTransactionLoading(false);
      });
    return () => controller.abort();
  }, [selection.tx, block]);

  function navigate(
    value: string,
    tx = "",
    contract = "",
    tab: ObserverTab = tx ? "transactions" : "overview",
  ) {
    const query = new URLSearchParams();
    if (value) query.set("block", value);
    if (tx) query.set("tx", tx);
    if (contract) query.set("contract", contract);
    if (tab !== (tx ? "transactions" : "overview")) query.set("tab", tab);
    const url = `/explorer${query.size ? `?${query}` : ""}`;
    if (url !== window.location.pathname + window.location.search)
      window.history.pushState(null, "", url);
    setSelection({ block: value, tx, contract, tab });
    contentRef.current?.focus({ preventScroll: true });
    setFormError("");
  }
  async function loadOlder() {
    const last = (older ?? recent).at(-1);
    if (!last || last.number === 0) return;
    setListLoading(true);
    try {
      setOlder(
        await api<BlockDTO[]>(`/blocks?before=${last.number - 1}&limit=6`),
      );
      setListError("");
    } catch (error) {
      setListError((error as Error).message);
    } finally {
      setListLoading(false);
    }
  }

  const displayed = older ?? recent;
  const contractValid =
    selection.contract &&
    transaction &&
    [transaction.to, transaction.contractAddress].some(
      (address) => address?.toLowerCase() === selection.contract.toLowerCase(),
    );
  return (
    <div className="app observer-app compact-observer">
      <SiteHeader current="observer">
        <span className="connection">
          <i className={`dot ${recent.length && !listError ? "live" : ""}`} />
          {listError ? "Bağlantı doğrulanamıyor" : "Salt okunur · Besu"}
        </span>
      </SiteHeader>
      <main className="compact-main">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">GERÇEK BLOKZİNCİR VERİSİ</p>
            <h1>Zincir Gözlemcisi</h1>
          </div>
          <span className="workspace-caption">
            Güncel blok{" "}
            <strong data-testid="observer-height">
              {head == null ? "—" : `#${head}`}
            </strong>{" "}
            · QBFT
          </span>
        </div>
        <section className="panel observer-search" aria-label="Blok arama">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const value = input.trim().replace(/^0X/, "0x");
              if (!isBlockId(value)) {
                setFormError(
                  "Blok numarası veya 0x ile başlayan 64 haneli tam hash girin.",
                );
                return;
              }
              navigate(value);
              setRetry((value) => value + 1);
            }}
          >
            <label htmlFor="block-search">Blok numarası veya blok hash’i</label>
            <div className="observer-search-row">
              <input
                id="block-search"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Örn. 42 veya tam blok hash’i"
                autoComplete="off"
                spellCheck={false}
                maxLength={80}
              />
              <button className="primary" type="submit">
                Bloğu bul
              </button>
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setOlder(null);
                  navigate("");
                }}
              >
                Son bloğa git
              </button>
            </div>
          </form>
          {formError && (
            <p role="alert" className="inline-error">
              {formError}
            </p>
          )}
        </section>
        <div className="mobile-block-picker">
          <label htmlFor="mobile-block-select">Blok seç</label>
          <select
            id="mobile-block-select"
            value={block?.number ?? ""}
            onChange={(event) => navigate(event.target.value)}
          >
            <option value="" disabled>
              Blok seçin
            </option>
            {block &&
              !displayed.some((item) => item.number === block.number) && (
                <option value={block.number}>
                  #{block.number} · seçili blok
                </option>
              )}
            {displayed.map((item) => (
              <option value={item.number} key={item.hash}>
                #{item.number} · {item.transactions.length} işlem
              </option>
            ))}
          </select>
          <button
            className="secondary"
            disabled={
              listLoading || !displayed.length || displayed.at(-1)?.number === 0
            }
            onClick={() => void loadOlder()}
          >
            Önceki bloklar
          </button>
        </div>
        <div className="observer-workspace">
          <aside className="panel observer-list" aria-label="Blok listesi">
            <div className="panel-heading">
              <h2>{older ? "Önceki bloklar" : "Son bloklar"}</h2>
              {older && (
                <button className="text-button" onClick={() => setOlder(null)}>
                  Canlı listeye dön
                </button>
              )}
            </div>
            {listError && (
              <p role="alert" className="inline-error">
                Blok listesi güncellenemedi: {listError}
              </p>
            )}
            {!recent.length && !listError && (
              <p role="status">Blok listesi yükleniyor…</p>
            )}
            <div className="block-list">
              {displayed.map((item) => (
                <button
                  key={item.hash}
                  className={`block-row ${block?.hash === item.hash ? "observer-selected" : ""}`}
                  onClick={() => navigate(String(item.number))}
                  aria-label={`Blok ${item.number} aç`}
                  aria-current={block?.hash === item.hash ? "true" : undefined}
                >
                  <strong>#{item.number}</strong>
                  <span>
                    <code>{shortHash(item.hash)}</code>
                    <small>
                      {new Date(item.timestamp * 1000).toLocaleTimeString(
                        "tr-TR",
                      )}
                    </small>
                  </span>
                  <span className="count">
                    {item.transactions.length} işlem
                  </span>
                </button>
              ))}
            </div>
            <button
              className="older-button"
              disabled={
                listLoading ||
                !displayed.length ||
                displayed.at(-1)?.number === 0
              }
              onClick={() => void loadOlder()}
            >
              {listLoading ? "Yükleniyor…" : "Önceki blokları getir ↓"}
            </button>
          </aside>
          <section
            ref={contentRef}
            tabIndex={-1}
            className="panel observer-detail"
            aria-label="Blok içeriği"
            aria-busy={blockLoading}
          >
            {blockLoading && (
              <p role="status" className="observer-loading">
                Blok içeriği yükleniyor…
              </p>
            )}
            {blockError && (
              <div role="alert" className="inline-error">
                <p>{blockError}</p>
                <button
                  className="secondary"
                  onClick={() => setRetry((value) => value + 1)}
                >
                  Yeniden dene
                </button>
              </div>
            )}
            {!block && !blockLoading && !blockError && (
              <p className="empty-state">
                Listeden bir blok seçin veya numara/hash ile arayın.
              </p>
            )}
            {block && (
              <div data-testid="observer-block">
                <nav
                  className="context-breadcrumb"
                  aria-label="İnceleme konumu"
                >
                  <button onClick={() => navigate(String(block.number))}>
                    Blok #{block.number}
                  </button>
                  {selection.tx && (
                    <>
                      <span>›</span>
                      <button
                        onClick={() =>
                          navigate(
                            selection.block || String(block.number),
                            selection.tx,
                          )
                        }
                      >
                        İşlem {shortHash(selection.tx, 4)}
                      </button>
                    </>
                  )}
                  {selection.contract && (
                    <>
                      <span>›</span>
                      <span>Sözleşme</span>
                    </>
                  )}
                </nav>
                <div className="detail-title">
                  <h2>Blok #{block.number}</h2>
                  <span className="tag">{block.transactions.length} işlem</span>
                </div>
                <div className="observer-neighbors">
                  <button
                    className="secondary"
                    disabled={block.number === 0}
                    onClick={() => navigate(String(block.number - 1))}
                  >
                    ← Önceki blok
                  </button>
                  <button
                    className="secondary"
                    disabled={head == null || block.number >= head}
                    onClick={() => navigate(String(block.number + 1))}
                  >
                    Sonraki blok →
                  </button>
                </div>
                {selection.contract ? (
                  <>
                    {transactionLoading && (
                      <p role="status">İşlem ve receipt yükleniyor…</p>
                    )}
                    {transactionError && (
                      <p role="alert" className="inline-error">
                        {transactionError}
                      </p>
                    )}
                    {contractValid ? (
                      <ContractInspector
                        address={selection.contract}
                        onClose={() =>
                          navigate(
                            selection.block || String(block.number),
                            selection.tx,
                          )
                        }
                      />
                    ) : (
                      transaction && (
                        <p role="alert" className="inline-error">
                          Sözleşme adresi seçili işlemin hedefi/oluşturduğu
                          adres ile uyuşmuyor.
                        </p>
                      )
                    )}
                  </>
                ) : (
                  <>
                    <Tabs
                      id="observer"
                      label="Blok bölümleri"
                      tabs={[
                        { value: "overview", label: "Özet" },
                        {
                          value: "transactions",
                          label: `İşlemler (${block.transactions.length})`,
                        },
                        { value: "technical", label: "Teknik" },
                      ]}
                      value={selection.tab}
                      onChange={(tab) =>
                        navigate(
                          selection.block || String(block.number),
                          selection.tx,
                          "",
                          tab,
                        )
                      }
                    />
                    <TabPanel
                      id="observer"
                      value="overview"
                      active={selection.tab}
                    >
                      <div className="block-facts">
                        <div>
                          <span>Zaman</span>
                          <strong>
                            {new Date(block.timestamp * 1000).toLocaleString(
                              "tr-TR",
                            )}
                          </strong>
                        </div>
                        <div>
                          <span>Tüketilen gas / limit</span>
                          <strong>
                            {block.gasUsed} / {block.gasLimit}
                          </strong>
                        </div>
                        <div>
                          <span>Blok boyutu</span>
                          <strong>{block.size} byte</strong>
                        </div>
                        <div>
                          <span>Base fee</span>
                          <strong>
                            {block.baseFeePerGas == null
                              ? "Bu header'da yok"
                              : `${block.baseFeePerGas} wei`}
                          </strong>
                        </div>
                      </div>
                      <dl className="metadata compact-metadata">
                        <dt>Blok hash’i</dt>
                        <dd>
                          <HashValue value={block.hash} />
                        </dd>
                        <dt>Parent hash</dt>
                        <dd>
                          <HashValue value={block.parentHash} />
                          {block.number > 0 && (
                            <button
                              className="text-button"
                              onClick={() => navigate(block.parentHash)}
                            >
                              Parent bloğu hash ile aç ↗
                            </button>
                          )}
                        </dd>
                      </dl>
                      <p className="panel-footnote">
                        Kesinleşmiş blok verisi Besu’dan okunur. Bu ekran
                        transaction göndermez.
                      </p>
                      {!block.transactions.length && (
                        <p className="empty-state">
                          Bu blokta işlem yok. Boş bloklar da zincir geçmişinin
                          parçasıdır.
                        </p>
                      )}
                    </TabPanel>
                    <TabPanel
                      id="observer"
                      value="transactions"
                      active={selection.tab}
                    >
                      {selection.tx ? (
                        <>
                          <button
                            className="text-button back-to-transactions"
                            onClick={() =>
                              navigate(
                                selection.block || String(block.number),
                                "",
                                "",
                                "transactions",
                              )
                            }
                          >
                            ← İşlem listesine dön
                          </button>
                          {transactionLoading && (
                            <p role="status">İşlem ve receipt yükleniyor…</p>
                          )}
                          {transactionError && (
                            <p role="alert" className="inline-error">
                              {transactionError}
                            </p>
                          )}
                          {transaction && (
                            <TransactionDetails
                              transaction={transaction}
                              openBlock={(number) => navigate(String(number))}
                              onContract={(address) =>
                                navigate(
                                  selection.block || String(block.number),
                                  selection.tx,
                                  address,
                                )
                              }
                            />
                          )}
                        </>
                      ) : (
                        <>
                          <h3>Bloktaki işlemler</h3>
                          {!block.transactions.length ? (
                            <p className="empty-state">Bu blokta işlem yok.</p>
                          ) : (
                            <div className="observer-transactions">
                              {block.transactions.map((hash, index) => (
                                <button
                                  className="hash-row"
                                  key={hash}
                                  onClick={() =>
                                    navigate(
                                      selection.block || String(block.number),
                                      hash,
                                    )
                                  }
                                  aria-label={`İşlem ${index + 1} incele`}
                                >
                                  <span>{index + 1}</span>
                                  <code>{hash}</code>
                                  <span>İncele ↗</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </TabPanel>
                    <TabPanel
                      id="observer"
                      value="technical"
                      active={selection.tab}
                    >
                      <div className="observer-roots">
                        {[
                          [
                            "Transactions root",
                            block.transactionsRoot,
                            "İşlem trie root hash’i.",
                          ],
                          [
                            "State root",
                            block.stateRoot,
                            "Blok sonundaki global durum root hash’i.",
                          ],
                          [
                            "Receipts root",
                            block.receiptsRoot,
                            "Receipt trie root hash’i.",
                          ],
                        ].map(([label, value, explanation]) => (
                          <section className="observer-root" key={label}>
                            <h3>{label}</h3>
                            <HashValue value={value} />
                            <p>{explanation}</p>
                          </section>
                        ))}
                      </div>
                      <p className="observer-note">
                        Root görüntülemek, Merkle inclusion proof doğrulaması
                        değildir.
                      </p>
                      <details className="observer-json">
                        <summary>Blok verilerini JSON olarak görüntüle</summary>
                        <pre>{JSON.stringify(block, null, 2)}</pre>
                      </details>
                    </TabPanel>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
        <footer className="site-footer">
          <span>Salt okunur Zincir Gözlemcisi</span>
          <span className="project-credit">
            © 2026 BBG664 · Abdullah Canberk Ovayurt &amp; Şeyda Benli · Ortak
            proje
          </span>
          <span>Bloklar konsensüsle oluşur; bu sayfa blok üretmez.</span>
        </footer>
      </main>
    </div>
  );
}
