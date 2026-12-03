import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Action,
  ActionResult,
  BlockDTO,
  ConfigDTO,
  InstitutionKey,
  NetworkDTO,
  PassageDTO,
  SnapshotDTO,
  TransactionDTO,
} from "../../api/src/types";
import { api, eventLabels, money, shortHash, stages } from "./api";
import { ActionControls } from "./ActionControls";
import { RoadScene } from "./RoadScene";
import { Explorer } from "./Explorer";
import { HashValue } from "./TransactionDetails";
import { SiteHeader } from "./SiteHeader";
type Draft = {
  id: string;
  customerId: string;
  routeId: string;
  instance: string;
};
const storageKey = "hgs-lab-draft-v1";
function storedDraft(): Draft | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    return value && /^0x[0-9a-f]{64}$/i.test(value.id) ? value : null;
  } catch {
    return null;
  }
}
function newId() {
  return `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function App() {
  const [config, setConfig] = useState<ConfigDTO | null>(null);
  const configRef = useRef<ConfigDTO | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotDTO | null>(null);
  const [blocks, setBlocks] = useState<BlockDTO[]>([]);
  const [network, setNetwork] = useState<NetworkDTO | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [draft, setDraft] = useState<Draft | null>(storedDraft);
  const [routeId, setRouteId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [institution, setInstitution] = useState<InstitutionKey | "driver">(
    "driver",
  );
  const [selectedPassage, setSelectedPassage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ActionResult | null>(null);
  const [transaction, setTransaction] = useState<TransactionDTO | null>(null);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [history, setHistory] = useState<TransactionDTO[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [motions, setMotions] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const [state, recent, status, currentConfig] = await Promise.all([
        api<SnapshotDTO>("/snapshot"),
        api<BlockDTO[]>("/blocks"),
        api<NetworkDTO>("/chain/status"),
        configRef.current ?? api<ConfigDTO>("/config"),
      ]);
      if (!configRef.current) {
        configRef.current = currentConfig;
        setConfig(currentConfig);
        setCustomerId(currentConfig.customers[0].id);
        setRouteId(currentConfig.routes[0].id);
        setDraft((d) =>
          d && d.instance !== currentConfig.instance ? null : d,
        );
      }
      setSnapshot(state);
      setBlocks(recent);
      setNetwork(status);
      setError("");
      setUpdatedAt(new Date().toLocaleTimeString("tr-TR"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await refresh();
      if (alive) timer = setTimeout(poll, document.hidden ? 10000 : 2000);
    }
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [refresh]);
  useEffect(() => {
    if (draft) localStorage.setItem(storageKey, JSON.stringify(draft));
    else localStorage.removeItem(storageKey);
  }, [draft]);
  const activeId =
    selectedPassage || draft?.id || snapshot?.passages.at(-1)?.id || "";
  const passage = snapshot?.passages.find((p) => p.id === activeId);
  const activeDraft = draft?.id === activeId ? draft : null;
  const selectedRoute = config?.routes.find(
    (r) => r.id === (passage?.routeId || activeDraft?.routeId || routeId),
  );
  const operator = config?.operators.find(
    (o) => o.key === selectedRoute?.operatorKey,
  );
  const selectedCustomer = config?.customers.find(
    (c) =>
      c.id === (passage?.customerId || activeDraft?.customerId || customerId),
  );
  const balance = snapshot?.customers.find(
    (c) => c.id === selectedCustomer?.id,
  )?.balanceKurus;
  const stage = passage?.status ?? 0;
  useEffect(() => {
    let alive = true;
    if (passage)
      api<TransactionDTO[]>(`/passages/${passage.id}/transactions`)
        .then((h) => {
          if (alive) setHistory(h);
        })
        .catch((e) => {
          if (alive) setMessage(e.message);
        });
    else setHistory([]);
    return () => {
      alive = false;
    };
  }, [passage?.id, passage?.status]);
  useEffect(() => {
    if (!pending) return;
    let alive = true;
    api<TransactionDTO>(`/transactions/${pending.transactionHash}`)
      .then((tx) => {
        if (!alive || tx.status === "PENDING") return;
        setPending(null);
        setTransaction(tx);
        setHighlight(tx.blockNumber);
        setMessage(
          tx.status === "CONFIRMED"
            ? "İşlem gerçek bir blokta onaylandı."
            : "İşlem başarısız; muhasebe değişmedi.",
        );
        void refresh();
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pending, snapshot?.blockNumber, refresh]);
  async function openTransaction(hash: string) {
    setTransactionLoading(true);
    setTransaction(null);
    try {
      const tx = await api<TransactionDTO>(`/transactions/${hash}`);
      setTransaction(tx);
      setHighlight(tx.blockNumber);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setTransactionLoading(false);
    }
  }
  function createDraft() {
    const next = {
      id: newId(),
      routeId,
      customerId,
      instance: config!.instance,
    };
    setDraft(next);
    setSelectedPassage(next.id);
    setHistory([]);
    setMessage("Geçiş talebi hazır. Henüz blokzincire gönderilmedi.");
  }
  async function act(action: Action) {
    if (
      !operator ||
      !activeId ||
      !selectedRoute ||
      !selectedCustomer ||
      institution === "driver"
    )
      return;
    setBusy(true);
    setMessage("İşlem gönderiliyor; validator onayı bekleniyor…");
    const path =
      action === "register"
        ? `/operators/${operator.key}/passages`
        : action === "confirm"
          ? `/operators/${operator.key}/passages/${activeId}/confirm`
          : `/ptt/passages/${activeId}/${action}`;
    try {
      const result = await api<ActionResult>(path, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-demo-institution": institution,
        },
        body: JSON.stringify(
          action === "register"
            ? {
                passageId: activeId,
                customerId: selectedCustomer.id,
                routeId: selectedRoute.id,
              }
            : {},
        ),
      });
      if (result.status === "CONFIRMED" && result.transaction) {
        setTransaction(result.transaction);
        setHighlight(result.transaction.blockNumber);
        setPending(null);
        setMessage(
          `${eventLabels[result.transaction.events[0]?.name] ?? "İşlem"} blokzincirde onaylandı.`,
        );
      } else {
        setPending(result);
        setMessage(
          result.submitted
            ? "İşlem gönderildi; henüz receipt alınmadı. Durum otomatik izleniyor."
            : "İşlem imzalandı, ancak node’a ulaştığı doğrulanamadı. Yeni işlem gönderilmeden durum izleniyor.",
        );
      }
      await refresh();
    } catch (e) {
      setMessage((e as Error).message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  function nextPassage() {
    setDraft(null);
    setSelectedPassage("new");
    setHistory([]);
    setInstitution("driver");
    setMessage("Yeni geçiş için güzergâhı seçin.");
    const unused = config?.routes.find(
      (r) => !snapshot?.passages.some((p) => p.routeId === r.id),
    );
    if (unused) setRouteId(unused.id);
  }
  const active = Boolean(activeDraft || passage);
  return (
    <div className={`app ${motions ? "" : "motion-off"}`}>
      <SiteHeader current="simulation">
        <span className="environment-label">Eğitim ortamı</span>
        <span className={`connection ${error ? "disconnected" : ""}`}>
          <i className="dot live" />
          {error ? "Bağlantı doğrulanamıyor" : "Yerel Besu ağı"}
        </span>
        <label className="motion-toggle">
          <input
            type="checkbox"
            checked={motions}
            onChange={(e) => setMotions(e.target.checked)}
          />{" "}
          Animasyon
        </label>
      </SiteHeader>
      <main>
        <div className="page-title">
          <div>
            <p className="eyebrow">HGS İŞLEM LABORATUVARI</p>
            <h1>Her geçişin arkasındaki zinciri keşfedin.</h1>
            <p>
              Simüle TL hareketlerini yönetin, gerçek blokzincir kayıtlarını yan
              yana inceleyin.
            </p>
          </div>
          <div className="chain-badge">
            QBFT <span>4 validator</span>
            <small>Chain ID · 6642026</small>
          </div>
        </div>
        {error && (
          <div role="alert" className="error-banner">
            <strong>Bağlantı uyarısı</strong> {error}{" "}
            {snapshot && `Son doğrulanmış veri: blok #${snapshot.blockNumber}.`}
            <button onClick={() => void refresh()}>Yeniden dene</button>
          </div>
        )}
        {!config || !snapshot ? (
          <section className="loading-state" role="status">
            <span className="loading-dot" />
            Besu ağına bağlanılıyor…
            <p>Gerçek sözleşme durumu ve bloklar yükleniyor.</p>
          </section>
        ) : (
          <>
            <div className="summary-grid">
              <div className="metric balance-metric">
                <span>{selectedCustomer?.name ?? "Ayşe"} · HGS bakiyesi</span>
                <strong data-testid="customer-balance">
                  {money(balance ?? "0")}
                </strong>
                <small>Blok #{snapshot.blockNumber} ile doğrulandı</small>
              </div>
              <div className="metric">
                <span>Dağıtım bekleyen gelir</span>
                <strong data-testid="pending-balance">
                  {money(snapshot.pendingKurus)}
                </strong>
                <small>Tahsil edilmiş, henüz dağıtılmamış</small>
              </div>
              <div className="metric">
                <span>PTT komisyonu</span>
                <strong data-testid="ptt-balance">
                  {money(snapshot.pttKurus)}
                </strong>
                <small>Eğitim varsayımı · %2</small>
              </div>
              <div className="metric conservation">
                <span>Defter toplamı</span>
                <strong>{money(snapshot.totalKurus)}</strong>
                <small className={snapshot.conserved ? "green" : "red"}>
                  {snapshot.conserved
                    ? "✓ Muhasebe eşitliği korunuyor"
                    : "Muhasebe tutarsızlığı"}
                </small>
              </div>
            </div>
            <div className="workspace">
              <section className="simulation panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">ADIM ADIM SENARYO</span>
                    <h2>HGS simülasyonu</h2>
                  </div>
                  <span className="tag">Simüle TL</span>
                </div>
                <div className="driver-row">
                  <label>
                    Sürücü
                    <select
                      aria-label="Sürücü"
                      value={selectedCustomer?.id ?? customerId}
                      disabled={active}
                      onChange={(e) => setCustomerId(e.target.value)}
                    >
                      {config.customers.map((c) => (
                        <option key={c.id} value={c.id} disabled={!c.enabled}>
                          {c.name}
                          {!c.enabled ? " · sonraki senaryo" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="driver-avatar" aria-hidden="true">
                    {selectedCustomer?.name.charAt(0)}
                  </div>
                  <div className="driver-note">
                    <strong>{selectedCustomer?.name}</strong>
                    <span>Sentetik demo hesabı</span>
                  </div>
                </div>
                <fieldset className="route-picker" disabled={active}>
                  <legend>Güzergâh</legend>
                  {config.routes.map((route) => (
                    <label
                      className={`route-option ${selectedRoute?.id === route.id ? "selected" : ""}`}
                      key={route.id}
                    >
                      <input
                        type="radio"
                        name="route"
                        aria-label={route.name}
                        value={route.id}
                        checked={selectedRoute?.id === route.id}
                        onChange={() => setRouteId(route.id)}
                      />
                      <span>
                        {
                          config.operators.find(
                            (o) => o.key === route.operatorKey,
                          )?.name
                        }
                        <small>{route.name}</small>
                      </span>
                      <strong>{money(route.amountKurus)}</strong>
                    </label>
                  ))}
                </fieldset>
                <RoadScene
                  settled={stage === 4}
                  key={activeId}
                  active={active}
                  operatorName={operator?.name ?? "KGM"}
                  color={operator?.color ?? "#2563eb"}
                />
                {!active ? (
                  <button
                    className="primary"
                    disabled={Boolean(error) || busy}
                    onClick={createDraft}
                  >
                    Geçiş Yap <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <>
                    <div className="passage-ident">
                      <span>Geçiş kimliği</span>
                      <code title={activeId}>{shortHash(activeId, 10)}</code>
                      <span className={`tag ${stage === 4 ? "success" : ""}`}>
                        {stage === 0
                          ? "Zincir dışı talep"
                          : [
                              "",
                              "REGISTERED",
                              "COLLECTED",
                              "DISTRIBUTED",
                              "SETTLED",
                            ][stage]}
                      </span>
                    </div>
                    <ol className="timeline" aria-label="Geçiş aşamaları">
                      {stages.map((label, i) => (
                        <li
                          className={i <= stage ? "complete" : ""}
                          key={label}
                        >
                          <span>{i < stage || stage === 4 ? "✓" : i + 1}</span>
                          <small>{label}</small>
                        </li>
                      ))}
                    </ol>
                    <p className="step-explanation">
                      {
                        [
                          "Geçiş isteği hazır. Henüz transaction veya zincir kaydı yok.",
                          "Operatör geçişi zincire kaydetti. Müşteri bakiyesi henüz değişmedi.",
                          "PTT tahsilatı tamamladı. Tutar dağıtım bekleyen gelir hesabında.",
                          "Net gelir ve PTT komisyonu ayrıldı. Operatörün alındı onayı bekleniyor.",
                          "Operatör alacağını onayladı. Bu onay yeni bir finansal hareket yaratmaz.",
                        ][stage]
                      }
                    </p>
                    <div className="institution-picker">
                      <span className="field-label">
                        Aktif kurum ·{" "}
                        {institution === "driver"
                          ? "Sürücü"
                          : institution === "ptt"
                            ? "PTT / HGS"
                            : config.operators.find(
                                (o) => o.key === institution,
                              )?.name}
                      </span>
                      <div className="institution-buttons">
                        <button
                          aria-pressed={institution === "driver"}
                          onClick={() => setInstitution("driver")}
                        >
                          Sürücü
                        </button>
                        {config.operators.map((o) => (
                          <button
                            key={o.key}
                            aria-pressed={institution === o.key}
                            style={
                              {
                                "--institution-color": o.color,
                              } as React.CSSProperties
                            }
                            onClick={() => setInstitution(o.key)}
                          >
                            {o.name}
                          </button>
                        ))}
                        <button
                          aria-pressed={institution === "ptt"}
                          className="ptt"
                          onClick={() => setInstitution("ptt")}
                        >
                          PTT / HGS
                        </button>
                      </div>
                      <small>Rol seçimi yerel eğitim kontrolüdür.</small>
                    </div>
                    <ActionControls
                      status={stage}
                      institution={institution}
                      operator={operator?.key ?? "kgm"}
                      operatorName={operator?.name ?? "KGM"}
                      busy={busy || Boolean(pending)}
                      disabled={Boolean(error)}
                      onAction={act}
                    />
                    {stage === 4 && (
                      <button
                        className="secondary new-passage"
                        onClick={nextPassage}
                      >
                        Yeni geçişe hazırlan →
                      </button>
                    )}
                  </>
                )}
                <div className="live-message" aria-live="polite">
                  {message ||
                    "İlk adımda yalnızca bir geçiş talebi oluşturulur."}
                  {pending?.submitted && (
                    <button
                      className="text-button"
                      onClick={() =>
                        void openTransaction(pending.transactionHash)
                      }
                    >
                      Bekleyen işlemi incele ↗
                    </button>
                  )}
                </div>
                {selectedRoute && (
                  <div className={`money-flow phase-${stage}`}>
                    <div>
                      <span>Tahsilat</span>
                      <strong>
                        {money(stage >= 2 ? selectedRoute.amountKurus : "0")}
                      </strong>
                    </div>
                    <span className="flow-arrow">→</span>
                    <div>
                      <span>{operator?.name} net gelir</span>
                      <strong>
                        {money(
                          stage >= 3
                            ? BigInt(selectedRoute.amountKurus) -
                                (BigInt(selectedRoute.amountKurus) * 200n) /
                                  10000n
                            : "0",
                        )}
                      </strong>
                    </div>
                    <span className="flow-plus">+</span>
                    <div>
                      <span>PTT payı</span>
                      <strong>
                        {money(
                          stage >= 3
                            ? (BigInt(selectedRoute.amountKurus) * 200n) /
                                10000n
                            : "0",
                        )}
                      </strong>
                    </div>
                  </div>
                )}
                <p className="simulation-disclaimer">
                  TL tutarları sözleşmenin iç muhasebesidir. Gerçek para veya
                  banka transferi yapılmaz.
                </p>
              </section>
              <Explorer
                blocks={blocks}
                network={network}
                transaction={transaction}
                transactionLoading={transactionLoading}
                highlight={highlight}
                onTransaction={(hash) => void openTransaction(hash)}
              />
            </div>
            <section className="operator-balances panel">
              <div>
                <span className="eyebrow">KURUMLARIN İÇ DEFTER GELİRLERİ</span>
                <h2>Operatör gelirleri</h2>
              </div>
              {config.operators.map((op) => (
                <div className="operator-total" key={op.id}>
                  <span
                    className="operator-icon"
                    style={{ background: op.color }}
                  >
                    {op.name.charAt(0)}
                  </span>
                  <div>
                    <span>{op.name}</span>
                    <strong data-testid={`operator-${op.key}`}>
                      {money(
                        snapshot.operators.find((o) => o.id === op.id)
                          ?.balanceKurus ?? "0",
                      )}
                    </strong>
                  </div>
                </div>
              ))}
            </section>
            <section className="history panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">GEÇİŞTEN GERÇEK RECEIPT’E</span>
                  <h2>Geçişin işlem geçmişi</h2>
                </div>
                <select
                  aria-label="Kayıtlı geçiş"
                  value={passage?.id ?? ""}
                  onChange={(e) => setSelectedPassage(e.target.value)}
                >
                  <option value="">Geçiş seçin</option>
                  {snapshot.passages.map((p, i) => (
                    <option key={p.id} value={p.id}>
                      {i + 1}. geçiş ·{" "}
                      {
                        config.operators.find((o) => o.id === p.operatorId)
                          ?.name
                      }{" "}
                      · {money(p.amountKurus)}
                    </option>
                  ))}
                </select>
              </div>
              {history.length ? (
                <div className="history-list">
                  {history.map((tx, i) => (
                    <button
                      key={tx.hash}
                      className="history-row"
                      onClick={() => void openTransaction(tx.hash)}
                    >
                      <span className="history-number">{i + 1}</span>
                      <span>
                        <strong>
                          {eventLabels[tx.events[0]?.name] ?? "İşlem"}
                        </strong>
                        <small>{tx.institution}</small>
                      </span>
                      <code>{shortHash(tx.hash, 10)}</code>
                      <span>Blok #{tx.blockNumber} ↗</span>
                      <span className="tag success">Onaylandı</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-state">
                  Bu talep için henüz blokzincir işlemi yok. Operatör kaydıyla
                  başlayın.
                </p>
              )}
              <div className="contract-footer">
                <span>Sözleşme</span>
                <HashValue value={config.contractAddress} />
              </div>
            </section>
            <footer className="site-footer">
              <span>HGS Blockchain Lab · Üniversite eğitim MVP’si</span>
              <span>
                Son doğrulama {updatedAt} · Blok #{snapshot.blockNumber}
              </span>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
