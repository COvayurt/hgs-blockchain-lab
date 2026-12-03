import type { Action } from "../../api/src/types";
import { money } from "./api";

export type OperationFeedback = {
  action: Action;
  status: "waiting" | "confirmed" | "error";
  sequence: number;
};
export function OperationScene({
  operation,
  amount,
  operatorName,
  commission,
  completed = false,
}: {
  operation: OperationFeedback | null;
  amount: string;
  operatorName: string;
  commission: string;
  completed?: boolean;
}) {
  if (!operation)
    return (
      <div className="operation-scene resting">
        <span className="operation-symbol">◎</span>
        <div>
          <strong>
            {completed
              ? "Operatör geliri kaydedildi"
              : "Her adım sizin kontrolünüzde"}
          </strong>
          <p>
            {completed
              ? "HGS dağıtımı kesinleşti; yeni bir onay işlemi gönderilmeyecek."
              : "Sonraki kurum işlemini elle başlatın. Başarı, gerçek blok onayından sonra gösterilir."}
          </p>
        </div>
      </div>
    );
  const waiting = operation.status === "waiting";
  const labels = {
    register: [operatorName, "Ortak zincir", "Geçiş kaydı"],
    collect: ["HGS müşteri hesabı", "Dağıtım bekleyen", "Tahsilat"],
    distribute: ["Dağıtım bekleyen", operatorName, "Gelir dağıtımı"],
  }[operation.action];
  return (
    <div
      key={`${operation.action}:${operation.sequence}`}
      className={`operation-scene ${operation.action} ${operation.status}`}
      data-testid="operation-scene"
      data-operation={operation.action}
      data-state={operation.status}
      aria-label={`${labels[2]} görseli`}
    >
      <div className="operation-heading">
        <strong>{labels[2]}</strong>
        <span>
          {waiting
            ? "Blok onayı bekleniyor"
            : operation.status === "confirmed"
              ? "Zincirde onaylandı"
              : "Tamamlanamadı"}
        </span>
      </div>
      <div className="operation-route">
        <div className="operation-node">{labels[0]}</div>
        <div className="operation-track">
          <span className="operation-packet">
            {waiting ? "···" : operation.status === "confirmed" ? "✓" : "!"}
          </span>
        </div>
        <div className="operation-node">{labels[1]}</div>
      </div>
      <p>
        {operation.action === "register"
          ? "İmzalı geçiş kaydı validator'lara iletilir. Henüz tahsilat yok."
          : operation.action === "collect"
            ? `${money(amount)} · müşteri hesabından dağıtım bekleyen hesaba`
            : `${money(BigInt(amount) - BigInt(commission))} ${operatorName} + ${money(commission)} HGS komisyonu`}
      </p>
      {operation.action === "distribute" && (
        <div className="distribution-branches">
          <span>
            ↳ {operatorName} · {money(BigInt(amount) - BigInt(commission))}
          </span>
          <span>↳ HGS · {money(commission)}</span>
        </div>
      )}
    </div>
  );
}
