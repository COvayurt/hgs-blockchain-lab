import type { ConfigDTO, PassageDTO } from "../../api/src/types";
import { money, stages } from "./api";
export function PassageTable({
  passages,
  config,
  selected,
  plateFor,
  onSelect,
}: {
  passages: PassageDTO[];
  config: ConfigDTO;
  selected: string;
  plateFor(id: string): string | undefined;
  onSelect(id: string): void;
}) {
  return (
    <section className="panel passage-ledger">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">ARAÇTAN MUTABAKATA</span>
          <h2>Geçiş defteri</h2>
        </div>
        <span className="tag">{passages.length} geçiş</span>
      </div>
      {passages.length ? (
        <div className="passage-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Plaka / kişi</th>
                <th>İşletmeci</th>
                <th>Ücret</th>
                <th>Aşama</th>
              </tr>
            </thead>
            <tbody>
              {[...passages].reverse().map((p) => (
                <tr key={p.id} className={selected === p.id ? "selected" : ""}>
                  <td>
                    <button
                      aria-pressed={selected === p.id}
                      onClick={() => onSelect(p.id)}
                    >
                      <strong>{plateFor(p.id) ?? "Plaka kaydı yok"}</strong>
                      <small>
                        {config.customers.find((c) => c.id === p.customerId)
                          ?.name ?? "Sentetik müşteri"}
                      </small>
                    </button>
                  </td>
                  <td>
                    {config.operators.find((o) => o.id === p.operatorId)?.name}
                  </td>
                  <td>{money(p.amountKurus)}</td>
                  <td>
                    <span className={`tag ${p.status === 4 ? "success" : ""}`}>
                      {stages[p.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-state">
          Henüz zincire kaydedilmiş geçiş yok. Bir araç seçerek başlayın.
        </p>
      )}
      <p className="ledger-note">
        Plaka eşleştirmesi bu tarayıcıda tutulur; zincir kaydı müşteri kimliğini
        içerir. Eski veya başka tarayıcıdan başlatılan kayıtlara plaka
        atfedilmez.
      </p>
    </section>
  );
}
