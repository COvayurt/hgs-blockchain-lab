import type { Action, InstitutionKey } from "../../api/src/types";
export function nextAction(
  status: number,
): { action: Action; label: string; ptt: boolean } | null {
  return (
    (
      [
        {
          action: "register",
          label: "Geçişi Onayla ve Blokzincire Kaydet",
          ptt: false,
        },
        { action: "collect", label: "Tahsilat Yap", ptt: true },
        { action: "distribute", label: "Geliri Dağıt", ptt: true },
        { action: "confirm", label: "Alacağı Onayla", ptt: false },
      ] as const
    )[status] ?? null
  );
}
export function ActionControls({
  status,
  institution,
  operator,
  operatorName,
  busy,
  disabled = false,
  onAction,
}: {
  status: number;
  institution: InstitutionKey | "driver";
  operator: InstitutionKey;
  operatorName: string;
  busy: boolean;
  disabled?: boolean;
  onAction(action: Action): void;
}) {
  const next = nextAction(status);
  if (!next)
    return (
      <div className="settled" role="status">
        <span>✓</span>
        <div>
          <strong>Mutabakat tamamlandı</strong>
          <small>Operatör alacağını onayladı. Tüm adımlar zincirde.</small>
        </div>
      </div>
    );
  const expected = next.ptt ? "ptt" : operator;
  const allowed = institution === expected;
  return (
    <div className="action-controls">
      <button
        className="primary"
        disabled={busy || disabled || !allowed}
        onClick={() => onAction(next.action)}
      >
        {busy ? "İşlem sonucu bekleniyor…" : next.label}
        <span aria-hidden="true">→</span>
      </button>
      <p className="hint">
        {allowed
          ? "Bu adım gerçek bir blokzincir işlemi gönderir."
          : `Devam etmek için ${next.ptt ? "PTT / HGS" : operatorName} kurumunu seçin.`}
      </p>
    </div>
  );
}
