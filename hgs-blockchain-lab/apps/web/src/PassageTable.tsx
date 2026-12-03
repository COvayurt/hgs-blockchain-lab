import { useState } from "react";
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
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const filtered = [...passages]
    .reverse()
    .filter((p) =>
      [
        plateFor(p.id),
        config.customers.find((c) => c.id === p.customerId)?.name,
        config.operators.find((o) => o.id === p.operatorId)?.name,
        p.id,
      ].some((value) =>
        value
          ?.toLocaleLowerCase("tr-TR")
          .includes(query.toLocaleLowerCase("tr-TR")),
      ),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const currentPage = Math.min(page, pages - 1);
  return (
    <section className="panel passage-ledger">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">ARAÇTAN MUTABAKATA</span>
          <h2>Geçiş defteri</h2>
        </div>
        <span className="tag">{passages.length} geçiş</span>
      </div>
      <div className="history-search">
        <label htmlFor="passage-search">Geçişlerde ara</label>
        <input
          id="passage-search"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Plaka, kişi, işletmeci veya geçiş kimliği"
        />
      </div>
      {filtered.length ? (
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
              {filtered.slice(currentPage * 6, currentPage * 6 + 6).map((p) => (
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
                    <span className={`tag ${p.status >= 3 ? "success" : ""}`}>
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
          {passages.length
            ? "Aramanızla eşleşen geçiş yok."
            : "Henüz zincire kaydedilmiş geçiş yok. Bir araç seçerek başlayın."}
        </p>
      )}
      <div className="pagination">
        <span aria-live="polite">
          {filtered.length} sonuç · {currentPage + 1} / {pages}
        </span>
        <button
          className="secondary"
          disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
        >
          Önceki sayfa
        </button>
        <button
          className="secondary"
          disabled={currentPage + 1 >= pages}
          onClick={() => setPage(currentPage + 1)}
        >
          Sonraki sayfa
        </button>
      </div>
      <p className="ledger-note">
        Plaka eşleştirmesi bu tarayıcıda tutulur; zincir kaydı müşteri kimliğini
        içerir. Eski veya başka tarayıcıdan başlatılan kayıtlara plaka
        atfedilmez.
      </p>
    </section>
  );
}
