import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Action,
  ActionResult,
  ConfigDTO,
  InstitutionKey,
  NetworkDTO,
  SnapshotDTO,
  TransactionDTO,
} from "../../api/src/types";
import { api, eventLabels, money, shortHash } from "./api";
import { ActionControls } from "./ActionControls";
import { RoadScene } from "./RoadScene";
import { Tabs, TabPanel } from "./Tabs";
import { HashValue } from "./TransactionDetails";
import { SiteHeader } from "./SiteHeader";
import { VehicleSelector, normalizePlate } from "./VehicleSelector";
import { OperationScene, type OperationFeedback } from "./OperationScene";
import { PassageTable } from "./PassageTable";
import { TopUpPanel } from "./TopUpPanel";
type Draft = {
  id: string;
  customerId: string;
  routeId: string;
  instance: string;
  plate: string;
  tagId?: string;
};
const storageKey = "hgs-lab-draft-v1";
function storedDraft(): Draft | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    return value &&
      /^0x[0-9a-f]{64}$/i.test(value.id) &&
      typeof value.plate === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}
function newId() {
  return `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

const dashboardTabs = [
  { value: "live", label: "Geçiş" },
  { value: "history", label: "Geçmiş" },
  { value: "settlement", label: "Mutabakat" },
] as const;
type DashboardTab = (typeof dashboardTabs)[number]["value"];
const tabFromURL = (): DashboardTab => {
  const value = new URLSearchParams(location.search).get("tab");
  return value === "history" || value === "settlement" ? value : "live";
};
export function App() {
  const [tab, setTab] = useState<DashboardTab>(tabFromURL);
  const resumeId = useRef("");
  useEffect(() => {
    const onPop = () => {
      const next = tabFromURL();
      setTab(next);
      if (next === "live" && resumeId.current)
        setSelectedPassage(resumeId.current);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [config, setConfig] = useState<ConfigDTO | null>(null);
  const configRef = useRef<ConfigDTO | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotDTO | null>(null);
  const [network, setNetwork] = useState<NetworkDTO | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [draft, setDraft] = useState<Draft | null>(storedDraft);
  const [routeId, setRouteId] = useState("");
  const [plate, setPlate] = useState("");
  const [experiment, setExperiment] = useState("normal");
  const [scan, setScan] = useState<"idle" | "scanning" | "ready" | "rejected">(
    "idle",
  );
  const [localError, setLocalError] = useState("");
  const [operation, setOperation] = useState<OperationFeedback | null>(null);
  const sequence = useRef(0);
  const [vehicleRecords, setVehicleRecords] = useState<Record<string, string>>(
    () => {
      try {
        return JSON.parse(
          localStorage.getItem("hgs-lab-vehicle-records-v1") ?? "{}",
        );
      } catch {
        return {};
      }
    },
  );
  const [institution, setInstitution] = useState<InstitutionKey | "driver">(
    "driver",
  );
  const [selectedPassage, setSelectedPassage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<ActionResult | null>(null);
  const [transaction, setTransaction] = useState<TransactionDTO | null>(null);
  const [history, setHistory] = useState<TransactionDTO[]>([]);
  const [motions, setMotions] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const [state, status, currentConfig] = await Promise.all([
        api<SnapshotDTO>("/snapshot"),
        api<NetworkDTO>("/chain/status"),
        configRef.current ?? api<ConfigDTO>("/config"),
      ]);
      if (!configRef.current) {
        configRef.current = currentConfig;
        setConfig(currentConfig);
        setPlate(currentConfig.vehicles[0].plate);
        setRouteId(currentConfig.routes[0].id);
        setDraft((d) => {
          if (!d || d.instance === currentConfig.instance) return d;
          if (d.instance === currentConfig.previousInstance)
            return { ...d, instance: currentConfig.instance };
          return null;
        });
      }
      setSnapshot(state);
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
  const selectedVehicle = config?.vehicles.find(
    (v) =>
      normalizePlate(v.plate) === normalizePlate(activeDraft?.plate || plate),
  );
  const selectedCustomer = config?.customers.find(
    (c) =>
      c.id ===
      (passage?.customerId ||
        activeDraft?.customerId ||
        selectedVehicle?.customerId),
  );
  const localPlate = (pid: string) =>
    vehicleRecords[`${config?.instance}:${pid}`] ??
    vehicleRecords[`${config?.previousInstance}:${pid}`];
  const shownPlate = passage
    ? localPlate(passage.id)
    : activeDraft?.plate || plate;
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
        setOperation((o) =>
          o
            ? {
                ...o,
                status: tx.status === "CONFIRMED" ? "confirmed" : "error",
              }
            : null,
        );
        setTransaction(tx);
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
  async function createDraft() {
    if (!config || !snapshot || !selectedRoute || scan === "scanning") return;
    setLocalError("");
    setMessage("");
    setOperation(null);
    setScan("scanning");
    await new Promise((resolve) => setTimeout(resolve, motions ? 950 : 0));
    const vehicle = config.vehicles.find(
      (v) => normalizePlate(v.plate) === normalizePlate(plate),
    );
    let reason = "";
    if (!vehicle) reason = "Okunan plaka kayıtlı araçla eşleşmiyor.";
    else if (experiment === "conflict")
      reason = "Etiket ve plaka çelişiyor; kişi/HGS hesabı doğrulanamadı.";
    else {
      const customerBalance = BigInt(
        snapshot.customers.find((c) => c.id === vehicle.customerId)
          ?.balanceKurus ?? "0",
      );
      const reserved = snapshot.passages
        .filter((p) => p.customerId === vehicle.customerId && p.status === 1)
        .reduce((n, p) => n + BigInt(p.amountKurus), 0n);
      if (customerBalance - reserved < BigInt(selectedRoute.amountKurus))
        reason = `Kullanılabilir bakiye ${money(customerBalance - reserved)}, gerekli tutar ${money(selectedRoute.amountKurus)}. Geçiş başlatılamadı.`;
    }
    if (reason) {
      setScan("rejected");
      setLocalError(`${reason} Zincire işlem gönderilmedi.`);
      return;
    }
    const next: Draft = {
      id: newId(),
      routeId,
      customerId: vehicle!.customerId,
      instance: config.instance,
      plate: vehicle!.plate,
      ...(experiment === "plate-only" ? {} : { tagId: vehicle!.tagId }),
    };
    setDraft(next);
    setSelectedPassage(next.id);
    setHistory([]);
    setScan("ready");
    setMessage(
      "Plaka ve HGS hesabı eşleşti. Talep hazır; henüz zincire gönderilmedi.",
    );
  }
  function changePlate(value: string) {
    setPlate(value);
    setScan("idle");
    setLocalError("");
  }
  function rememberVehicle(passageId: string, value: string) {
    setVehicleRecords((records) => {
      const next = { ...records, [`${config!.instance}:${passageId}`]: value };
      try {
        localStorage.setItem(
          "hgs-lab-vehicle-records-v1",
          JSON.stringify(next),
        );
      } catch {
        /* Local label is optional; chain evidence remains intact. */
      }
      return next;
    });
  }
  function changeTab(value: DashboardTab) {
    if (tab === "live") resumeId.current = activeId;
    if (value === "live" && tab !== "live")
      setSelectedPassage(
        resumeId.current || draft?.id || snapshot?.passages.at(-1)?.id || "new",
      );
    const query = new URLSearchParams(window.location.search);
    query.set("tab", value);
    window.history.pushState(null, "", `${window.location.pathname}?${query}`);
    setTab(value);
    if (!busy && !pending) setOperation(null);
    if (scan !== "scanning") setScan("idle");
  }
  function selectPassage(value: string) {
    if (busy || pending) return;
    setSelectedPassage(value);
    setOperation(null);
    setTransaction(null);
    setLocalError("");
    setScan("idle");
  }
  async function exportEvidence() {
    if (!passage || !config) return;
    try {
      const transactions = await api<TransactionDTO[]>(
        `/passages/${passage.id}/transactions`,
      );
      const observed = await api<SnapshotDTO>("/snapshot");
      const record = {
        format: "hgs-evidence-v1",
        recordedAt: new Date().toISOString(),
        chainId: config.chainId,
        contractAddress: config.contractAddress,
        localVehicleLabel: {
          plate: shownPlate ?? null,
          customerName: selectedCustomer?.name,
          source: "browser-local; not on-chain or independently verified",
        },
        observedAtBlock: observed.blockNumber,
        passage: observed.passages.find((p) => p.id === passage.id),
        transactions,
        accounting: {
          totalKurus: observed.totalKurus,
          conserved: observed.conserved,
          pendingKurus: observed.pendingKurus,
          hgsCommissionKurus: observed.pttKurus,
        },
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(record, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `hgs-gecis-${passage.id.slice(2, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Geçişin zincir kanıtı ve yerel araç etiketi indirildi.");
    } catch (e) {
      setLocalError((e as Error).message);
    }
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
    setLocalError("");
    setOperation({ action, status: "waiting", sequence: ++sequence.current });
    setMessage("İşlem gönderiliyor; validator onayı bekleniyor…");
    const path =
      action === "register"
        ? `/operators/${operator.key}/passages`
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
                plate: activeDraft?.plate ?? shownPlate,
                ...(activeDraft?.tagId ? { tagId: activeDraft.tagId } : {}),
              }
            : {},
        ),
      });
      if (action === "register" && activeDraft)
        rememberVehicle(activeId, activeDraft.plate);
      if (result.status === "CONFIRMED" && result.transaction) {
        setOperation((o) => (o ? { ...o, status: "confirmed" } : null));
        setTransaction(result.transaction);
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
      setLocalError((e as Error).message);
      setOperation((o) => (o ? { ...o, status: "error" } : null));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  function nextPassage() {
    setDraft(null);
    setScan("idle");
    setLocalError("");
    setOperation(null);
    setTransaction(null);
    setSelectedPassage("new");
    setHistory([]);
    setInstitution("driver");
    setMessage("Yeni geçiş için güzergâhı seçin.");
    const unused = config?.routes.find(
      (r) => !snapshot?.passages.some((p) => p.routeId === r.id),
    );
    if (unused) setRouteId(unused.id);
  }
  const completed = stage >= 3;
  const active = Boolean(activeDraft || passage);
  const lastProof = transaction ?? history.at(-1);
  const proofURL = (tx: TransactionDTO) =>
    `/explorer?block=${tx.blockNumber ?? ""}&tx=${tx.hash}&tab=transactions`;
  return (
    <div className={`app dashboard-app ${motions ? "" : "motion-off"}`}>
      <SiteHeader current="simulation">
        <span className={`connection ${error ? "disconnected" : ""}`}>
          <i className="dot live" />
          {error
            ? "Bağlantı doğrulanamıyor"
            : busy || pending
              ? "İşlem onayı bekleniyor"
              : "Ağ sağlıklı · işlem bekleniyor"}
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
      <main className="compact-main">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">HGS İŞLEM LABORATUVARI</p>
            <h1>Dashboard</h1>
          </div>
          <span className="workspace-caption">
            Simüle TL · gerçek Besu · blok #{snapshot?.blockNumber ?? "—"}
          </span>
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
            <div className="dashboard-summary" aria-label="HGS özeti">
              <div>
                <span>{selectedCustomer?.name ?? "HGS"} · bakiye</span>
                <strong data-testid="customer-balance">
                  {balance == null ? "—" : money(balance)}
                </strong>
              </div>
              <div>
                <span>Dağıtım bekleyen</span>
                <strong data-testid="pending-balance">
                  {money(snapshot.pendingKurus)}
                </strong>
              </div>
              <div>
                <span>HGS komisyonu</span>
                <strong data-testid="ptt-balance">
                  {money(snapshot.pttKurus)}
                </strong>
              </div>
              <div>
                <span>Defter toplamı</span>
                <strong>{money(snapshot.totalKurus)}</strong>
                <small className={snapshot.conserved ? "green" : "red"}>
                  {snapshot.conserved
                    ? "✓ Toplam korunuyor"
                    : "Muhasebe tutarsızlığı"}
                </small>
              </div>
            </div>
            <Tabs
              id="dashboard"
              label="Dashboard bölümleri"
              tabs={dashboardTabs}
              value={tab}
              onChange={changeTab}
            />
            <TabPanel id="dashboard" value="live" active={tab}>
              <div className="dashboard-workspace">
                <section className="panel vehicle-panel">
                  <div className="panel-heading">
                    <h2>Araç ve hesap</h2>
                    <span className="tag">Sentetik demo</span>
                  </div>
                  <VehicleSelector
                    config={config}
                    snapshot={snapshot}
                    customerId={selectedCustomer?.id}
                    plate={
                      activeDraft?.plate || (passage ? shownPlate || "" : plate)
                    }
                    disabled={active || scan === "scanning"}
                    onChange={changePlate}
                    experiment={experiment}
                    onExperiment={(v) => {
                      setExperiment(v);
                      setScan("idle");
                      setLocalError("");
                    }}
                  />
                  {config.topUpEnabled && (
                    <TopUpPanel
                      key={config.contractAddress}
                      config={config}
                      snapshot={snapshot}
                      customerId={selectedCustomer?.id}
                      disabled={Boolean(error) || busy || Boolean(pending)}
                      refresh={refresh}
                    />
                  )}
                  <fieldset
                    className="route-picker"
                    disabled={active || scan === "scanning"}
                  >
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
                          checked={selectedRoute?.id === route.id}
                          onChange={() => {
                            setRouteId(route.id);
                            setScan("idle");
                            setLocalError("");
                          }}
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
                  <p className="panel-footnote">
                    Plaka uygulamada eşleştirilir; zincirde sentetik müşteri
                    kimliği bulunur.
                  </p>
                </section>
                <section
                  className="panel passage-workspace"
                  aria-labelledby="passage-heading"
                >
                  <div className="panel-heading">
                    <h2 id="passage-heading">HGS simülasyonu</h2>
                    <span className={`tag ${completed ? "success" : ""}`}>
                      {completed
                        ? "Tamamlandı"
                        : active
                          ? "Manuel akış"
                          : "Araç hazır"}
                    </span>
                  </div>
                  {active && (
                    <div className="passage-ident">
                      <span>Geçiş</span>
                      <code title={activeId}>{shortHash(activeId, 8)}</code>
                      <span className={`tag ${completed ? "success" : ""}`}>
                        {passage
                          ? completed
                            ? "Tamamlandı"
                            : stage === 1
                              ? "Kayıtlı"
                              : "Tahsil edildi"
                          : "Zincir dışı talep"}
                      </span>
                    </div>
                  )}
                  <ol
                    className="business-steps"
                    aria-label="Üç işlemli geçiş aşamaları"
                  >
                    {["Kayıt", "Tahsilat", "Dağıtım"].map((label, i) => (
                      <li
                        key={label}
                        className={
                          stage > i
                            ? "done"
                            : stage === i && active
                              ? "current"
                              : ""
                        }
                      >
                        <span>{stage > i ? "✓" : i + 1}</span>
                        {label}
                      </li>
                    ))}
                  </ol>
                  {localError && (
                    <div className="validation-error" role="alert">
                      <strong>İşlem durduruldu</strong>
                      <p>{localError}</p>
                    </div>
                  )}
                  <div className="primary-task">
                    {!active ? (
                      <>
                        <p>
                          Plakayı okuyup kişi, güzergâh ve kullanılabilir
                          bakiyeyi kontrol edin.
                        </p>
                        <button
                          className="primary"
                          disabled={
                            Boolean(error) || busy || scan === "scanning"
                          }
                          onClick={() => void createDraft()}
                        >
                          {scan === "scanning"
                            ? "Plaka okunuyor…"
                            : "Geçiş Yap"}{" "}
                          <span aria-hidden="true">→</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {!completed && (
                          <>
                            <div className="task-heading">
                              <span>Sıradaki görev</span>
                              <strong>
                                {stage === 0
                                  ? `${operator?.name} · geçişi kaydet`
                                  : stage === 1
                                    ? "HGS · tahsilat yap"
                                    : "HGS · geliri dağıt ve tamamla"}
                              </strong>
                            </div>
                            <div
                              className="institution-buttons"
                              aria-label="Aktif kurum"
                            >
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
                          </>
                        )}
                        <ActionControls
                          status={stage}
                          institution={institution}
                          operator={operator?.key ?? "kgm"}
                          operatorName={operator?.name ?? "KGM"}
                          busy={busy || Boolean(pending)}
                          disabled={Boolean(error)}
                          onAction={act}
                        />
                        {stage === 0 && !pending && (
                          <button
                            className="secondary cancel-draft"
                            disabled={busy}
                            onClick={nextPassage}
                          >
                            Talebi iptal et
                          </button>
                        )}
                        {completed && (
                          <button
                            className="primary new-passage"
                            disabled={busy || Boolean(pending)}
                            onClick={nextPassage}
                          >
                            Yeni geçişe hazırlan →
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  <div className="live-message" aria-live="polite">
                    {message ||
                      "Her kurum adımı kullanıcı tarafından başlatılır."}
                    {pending && (
                      <span>
                        Bekleyen işlem: {shortHash(pending.transactionHash)}
                      </span>
                    )}
                  </div>
                  {!passage || operation?.action === "register" ? (
                    <RoadScene
                      phase={
                        passage
                          ? "passed"
                          : scan === "rejected"
                            ? "rejected"
                            : activeDraft
                              ? "ready"
                              : scan === "scanning"
                                ? "scanning"
                                : "idle"
                      }
                      plate={shownPlate ?? ""}
                      animate={tab === "live" && scan !== "idle"}
                      operatorName={operator?.name ?? "KGM"}
                      color={operator?.color ?? "#2563eb"}
                    />
                  ) : (
                    <OperationScene
                      completed={completed}
                      operation={operation}
                      amount={selectedRoute?.amountKurus ?? "0"}
                      operatorName={operator?.name ?? "Operatör"}
                      commission={String(
                        (BigInt(selectedRoute?.amountKurus ?? "0") * 200n) /
                          10000n,
                      )}
                    />
                  )}
                  <div
                    className="proof-summary"
                    aria-label="Seçili geçişin zincir kanıtı"
                  >
                    <div>
                      <strong>Zincir kanıtı</strong>
                      <span>
                        {lastProof
                          ? `${lastProof.status === "CONFIRMED" ? "Onaylandı" : "Bekleniyor"} · blok #${lastProof.blockNumber ?? "—"}`
                          : "Henüz zincir işlemi yok"}
                      </span>
                    </div>
                    {lastProof && (
                      <a href={proofURL(lastProof)}>
                        {shortHash(lastProof.hash)} · Gözlemcide aç ↗
                      </a>
                    )}
                  </div>
                </section>
              </div>
            </TabPanel>
            <TabPanel id="dashboard" value="history" active={tab}>
              <PassageTable
                passages={snapshot.passages}
                config={config}
                selected={activeId}
                plateFor={localPlate}
                onSelect={selectPassage}
              />
              <section className="panel history">
                <div className="panel-heading">
                  <h2>Geçişin işlem geçmişi</h2>
                  <select
                    aria-label="Kayıtlı geçiş"
                    disabled={busy || Boolean(pending)}
                    value={passage?.id ?? ""}
                    onChange={(e) => selectPassage(e.target.value)}
                  >
                    <option value="">Geçiş seçin</option>
                    {snapshot.passages.map((p, i) => (
                      <option key={p.id} value={p.id}>
                        {i + 1}. geçiş ·{" "}
                        {
                          config.customers.find((c) => c.id === p.customerId)
                            ?.name
                        }{" "}
                        · {money(p.amountKurus)}
                      </option>
                    ))}
                  </select>
                </div>
                {passage && (
                  <button
                    className="secondary evidence-download"
                    onClick={() => void exportEvidence()}
                  >
                    Geçiş kanıtlarını indir ↗
                  </button>
                )}
                {history.length ? (
                  <div className="history-list">
                    {history.map((tx, i) => (
                      <a
                        key={tx.hash}
                        className="history-row"
                        href={proofURL(tx)}
                      >
                        <span className="history-number">{i + 1}</span>
                        <span>
                          <strong>
                            {eventLabels[tx.events[0]?.name] ?? "İşlem"}
                          </strong>
                          <small>{tx.institution}</small>
                        </span>
                        <code>{shortHash(tx.hash)}</code>
                        <span>Blok #{tx.blockNumber} ↗</span>
                        <span className="tag success">Onaylandı</span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state">
                    İşlem geçmişi için bir geçiş seçin.
                  </p>
                )}
              </section>
            </TabPanel>
            <TabPanel id="dashboard" value="settlement" active={tab}>
              <section className="panel settlement-panel">
                <div className="panel-heading">
                  <h2>Mutabakat ve kurum gelirleri</h2>
                  <span className="tag success">
                    {snapshot.conserved
                      ? "Muhasebe eşitliği korunuyor"
                      : "Muhasebeyi kontrol edin"}
                  </span>
                </div>
                <div className="settlement-grid">
                  {config.operators.map((op) => (
                    <div className="settlement-card" key={op.id}>
                      <span>{op.name}</span>
                      <strong data-testid={`operator-${op.key}`}>
                        {money(
                          snapshot.operators.find((o) => o.id === op.id)
                            ?.balanceKurus ?? "0",
                        )}
                      </strong>
                    </div>
                  ))}
                  <div className="settlement-card">
                    <span>HGS komisyonu · %2</span>
                    <strong>{money(snapshot.pttKurus)}</strong>
                  </div>
                </div>
                <p>
                  HGS dağıtımı operatör gelirini ve komisyonu kesinleştirir.
                  Operatör için ayrıca onay transaction'ı gönderilmez.
                </p>
                {config.topUpEnabled && (
                  <p>
                    Başlangıç defteri {money(snapshot.initialTotalKurus)} ·
                    toplam bakiye yüklemesi {money(snapshot.topUpKurus ?? "0")}{" "}
                    · defter toplamı {money(snapshot.totalKurus)}.
                  </p>
                )}
                {!!snapshot.topUps?.length && (
                  <details>
                    <summary>HGS bakiye yükleme geçmişi</summary>
                    <div className="history-list">
                      {snapshot.topUps
                        .slice()
                        .reverse()
                        .map((event) => (
                          <a
                            className="history-row"
                            key={event.transactionHash}
                            href={`/explorer?block=${event.blockNumber}&tx=${event.transactionHash}&tab=transactions`}
                          >
                            <span>
                              {config.customers.find(
                                (c) => c.id === event.args.customerId,
                              )?.name ?? "HGS"}
                            </span>
                            <strong>{money(event.args.amountKurus)}</strong>
                            <span>Blok #{event.blockNumber} ↗</span>
                          </a>
                        ))}
                    </div>
                  </details>
                )}
                <details>
                  <summary>Zincir durumu ve eski kayıtlar</summary>
                  <p>
                    Korunan sözleşmede DISTRIBUTED (3) uygulamanın tamamlanmış
                    durumudur. SETTLED (4) ve eski alındı-onayı işlemleri geçmiş
                    kayıtlarda bulunabilir; ham zincir verileri değiştirilmez.
                  </p>
                  <HashValue value={config.contractAddress} />
                </details>
              </section>
              <section className="panel network-overview">
                <h2>Validator ağı</h2>
                <div className="network-grid">
                  {network?.nodes.map((n) => (
                    <div key={n.name}>
                      <strong>{n.name}</strong>
                      <span>
                        {n.reachable
                          ? `Erişilebilir · blok #${n.height}`
                          : "Erişilemiyor"}
                      </span>
                    </div>
                  ))}
                </div>
                <p>
                  QBFT · {network?.validators.length ?? 0} validator. Ağ durumu
                  okumadır; yeni transaction oluşturmaz.
                </p>
              </section>
            </TabPanel>
            <footer className="site-footer">
              <span>Simüle TL · gerçek para transferi yapılmaz</span>
              <span className="project-credit">
                © 2026 BBG664 · Abdullah Canberk Ovayurt &amp; Şeyda Benli ·
                Ortak proje
              </span>
              <span>
                Son doğrulama {updatedAt} · blok #{snapshot.blockNumber}
              </span>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
