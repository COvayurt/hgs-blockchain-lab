import { useEffect, useRef, useState } from "react";
import type {
  ActionResult,
  BalanceTopUp,
  ConfigDTO,
  EventDTO,
  SnapshotDTO,
} from "../../api/src/types";
import { api, ApiError, money } from "./api";

function readPending(key: string): BalanceTopUp | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    return value &&
      /^0x[0-9a-f]{64}$/i.test(value.topUpId) &&
      /^0x[0-9a-f]{64}$/i.test(value.customerId) &&
      /^[1-9][0-9]*$/.test(value.amountKurus)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function TopUpPanel({
  config,
  snapshot,
  customerId,
  disabled,
  refresh,
}: {
  config: ConfigDTO;
  snapshot: SnapshotDTO;
  customerId?: string;
  disabled: boolean;
  refresh(): Promise<void>;
}) {
  const storageKey = `hgs-lab-top-up:${config.contractAddress}`;
  const [pending, setPending] = useState(() => readPending(storageKey));
  const [expanded, setExpanded] = useState(Boolean(pending));
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("100");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [confirmed, setConfirmed] = useState<EventDTO | null>(null);
  const accountId =
    pending?.customerId || selectedId || customerId || config.customers[0].id;
  const balance =
    snapshot.customers.find((c) => c.id === accountId)?.balanceKurus ?? "0";
  function finish(event: EventDTO) {
    setConfirmed(event);
    setPending(null);
    localStorage.removeItem(storageKey);
    setNotice(
      `${money(event.args.amountKurus)} bakiye yüklemesi zincirde onaylandı.`,
    );
    setFailure("");
  }
  useEffect(() => {
    if (!pending) return;
    const event = snapshot.topUps?.find(
      (e) => e.args.topUpId === pending.topUpId,
    );
    if (event) finish(event);
  }, [pending, snapshot.topUps]);

  async function submit() {
    if (sending.current || disabled) return;
    setFailure("");
    setNotice("");
    let request = pending;
    if (!request) {
      if (!/^\d+(?:[,.]\d{1,2})?$/.test(amount) || amount.length > 72) {
        setFailure(
          "Pozitif bir TL tutarı girin (en fazla iki ondalık basamak).",
        );
        return;
      }
      const [lira, kurus = ""] = amount.split(/[,.]/);
      const cents = BigInt(lira) * 100n + BigInt(kurus.padEnd(2, "0"));
      if (cents <= 0n) {
        setFailure("Yükleme tutarı sıfırdan büyük olmalı.");
        return;
      }
      request = {
        topUpId: `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("")}`,
        customerId: accountId,
        amountKurus: String(cents),
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(request));
      } catch {
        setFailure("Yükleme isteği tarayıcıda kaydedilemedi.");
        return;
      }
      setPending(request);
    }
    sending.current = true;
    setBusy(true);
    try {
      const result = await api<ActionResult>("/ptt/top-ups", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-demo-institution": "ptt",
        },
        body: JSON.stringify(request),
      });
      const event = result.transaction?.events.find(
        (e) =>
          e.name === "BalanceToppedUp" && e.args.topUpId === request!.topUpId,
      );
      if (result.status === "CONFIRMED" && event) finish(event);
      else
        setNotice(
          "Zincir onayı bekleniyor. Gerekirse aynı yüklemeyi yeniden sorgulayın.",
        );
      await refresh();
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        !["SIGNER_PENDING", "BUSY"].includes(error.code ?? "")
      ) {
        setPending(null);
        localStorage.removeItem(storageKey);
      }
      setFailure((error as Error).message);
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }

  return (
    <details
      className="top-up-panel"
      open={expanded}
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary>＋ HGS bakiye yükle</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          HGS hesabı
          <select
            aria-label="HGS hesabı"
            value={accountId}
            disabled={busy || Boolean(pending)}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {config.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <span className="top-up-balance">
          Mevcut bakiye <strong>{money(balance)}</strong>
        </span>
        <label>
          Yükleme tutarı (TL)
          <input
            aria-label="Yükleme tutarı (TL)"
            inputMode="decimal"
            value={
              pending ? money(pending.amountKurus).replace(/ TL$/, "") : amount
            }
            disabled={busy || Boolean(pending)}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <button className="primary" type="submit" disabled={busy || disabled}>
          {busy
            ? "Onay bekleniyor…"
            : pending
              ? "Yüklemeyi yeniden sorgula"
              : "Bakiye yükle"}
        </button>
        <p>Simüle TL yüklemesi · PTT / HGS imzası</p>
        {failure && (
          <p role="alert" className="top-up-error">
            {failure}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        {confirmed && (
          <a
            href={`/explorer?block=${confirmed.blockNumber}&tx=${confirmed.transactionHash}&tab=transactions`}
          >
            Yükleme işlemini incele ↗
          </a>
        )}
      </form>
    </details>
  );
}
