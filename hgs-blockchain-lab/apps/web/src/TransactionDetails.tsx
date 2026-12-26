import type { TransactionDTO } from "../../api/src/types";
import { eventLabels, money } from "./api";
export function HashValue({ value }: { value: string }) {
  return (
    <span className="hash-value">
      <code>{value}</code>
      <button
        className="copy"
        aria-label="Değeri kopyala"
        title="Kopyala"
        onClick={(e) => {
          const button = e.currentTarget;
          navigator.clipboard
            ?.writeText(value)
            .then(() => {
              button.textContent = "✓";
            })
            .catch(() => {
              button.textContent = "Seçin";
            });
        }}
      >
        ⧉
      </button>
    </span>
  );
}
export function TransactionDetails({
  transaction: t,
  openBlock,
  onContract,
}: {
  transaction: TransactionDTO;
  openBlock(number: number): void;
  onContract?(address: string): void;
}) {
  return (
    <div className="transaction-detail" data-testid="transaction-detail">
      <div className="detail-title">
        <h3>İşlem ayrıntıları</h3>
        <span
          className={`tag ${t.status === "CONFIRMED" ? "success" : "muted"}`}
        >
          {t.status === "CONFIRMED"
            ? "Onaylandı"
            : t.status === "PENDING"
              ? "Blok bekliyor"
              : "Başarısız"}
        </span>
      </div>
      <dl className="metadata">
        <dt>Transaction hash</dt>
        <dd>
          <HashValue value={t.hash} />
        </dd>
        <dt>Gönderen kurum</dt>
        <dd>
          {t.institution ?? "Diğer hesap"}
          <HashValue value={t.from} />
        </dd>
        <dt>Hedef adres</dt>
        <dd>{t.to ? <HashValue value={t.to} /> : "Sözleşme kurulumu"}</dd>
        {onContract && (t.contractAddress || t.to) && (
          <>
            <dt>Kod inceleme</dt>
            <dd>
              <button
                className="secondary"
                onClick={() => onContract(t.contractAddress || t.to!)}
              >
                {t.contractAddress || t.decodedCall
                  ? "Sözleşme kodunu incele"
                  : "Hedef adresin kodunu incele"}{" "}
                ↗
              </button>
            </dd>
          </>
        )}
        {t.contractAddress && (
          <>
            <dt>Oluşturulan sözleşme</dt>
            <dd>
              <HashValue value={t.contractAddress} />
            </dd>
          </>
        )}
        <dt>İşlemin bulunduğu blok</dt>
        <dd>
          {t.blockNumber !== null ? (
            <button
              className="text-button"
              onClick={() => openBlock(t.blockNumber!)}
            >
              Blok #{t.blockNumber} ↗
            </button>
          ) : (
            "Henüz bir blokta değil"
          )}
        </dd>
        {t.blockHash && (
          <>
            <dt>Block hash</dt>
            <dd>
              <HashValue value={t.blockHash} />
            </dd>
          </>
        )}
        <dt>Tüketilen gas</dt>
        <dd>{t.gasUsed ?? "Receipt bekleniyor"}</dd>
        <dt>Gas birim fiyatı</dt>
        <dd>
          {t.gasPrice === null ? "Receipt bekleniyor" : `${t.gasPrice} wei`}
        </dd>
      </dl>
      {t.decodedCall && (
        <section className="observer-call" data-testid="decoded-call">
          <span className="eyebrow">HGS SÖZLEŞME ÇAĞRISI</span>
          <h4>{t.decodedCall.name}</h4>
          <details>
            <summary>Çağrı parametreleri</summary>
            <code>{t.decodedCall.signature}</code>
            <dl className="metadata">
              {Object.entries(t.decodedCall.args).map(([name, value]) => (
                <div className="observer-argument" key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <code>{value}</code>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      )}
      {t.input !== undefined && (
        <details className="observer-json">
          <summary>İşlem girdisi ve temel veriler</summary>
          <dl className="metadata">
            <dt>Native tutar</dt>
            <dd>{t.valueWei ?? "—"} wei</dd>
            <dt>Nonce</dt>
            <dd>{t.nonce ?? "—"}</dd>
          </dl>
          {!t.decodedCall && t.to && t.input !== "0x" && (
            <p>
              Bu hedef/girdi için bilinen HGS ABI’siyle çözümlenmiş çağrı yok.
              Ham calldata gösteriliyor.
            </p>
          )}
          <pre>{t.input}</pre>
        </details>
      )}
      <p className="gas-note">
        Gas, hesaplama miktarını ölçer. Bu özel ağda parasal işlem maliyeti
        sıfırdır.
      </p>
      {t.events.map((event, index) => (
        <div className="event" key={`${event.transactionHash}-${index}`}>
          <span className="event-label">CONTRACT EVENT</span>
          <h4>{eventLabels[event.name] ?? event.name}</h4>
          <code className="event-name">{event.name}</code>
          <dl>
            {Object.entries(event.args)
              .filter(([key]) => key.endsWith("Kurus"))
              .map(([key, value]) => (
                <div key={key}>
                  <dt>
                    {(
                      {
                        passageId: "Geçiş ID",
                        customerId: "Sürücü ID",
                        operatorId: "Operatör ID",
                        routeId: "Güzergâh ID",
                        amountKurus:
                          event.name === "BalanceToppedUp"
                            ? "Yüklenen tutar"
                            : "Geçiş ücreti",
                        newBalanceKurus: "Yeni bakiye",
                        remainingBalanceKurus: "Kalan bakiye",
                        grossKurus: "Tahsil edilen",
                        commissionKurus: "HGS komisyonu",
                        netKurus: "Operatör net geliri",
                      } as Record<string, string>
                    )[key] ?? key}
                  </dt>
                  <dd>
                    {key.endsWith("Kurus") ? (
                      money(value)
                    ) : (
                      <code>{value}</code>
                    )}
                  </dd>
                </div>
              ))}
          </dl>
          <details>
            <summary>Olay kimlikleri</summary>
            <dl>
              {Object.entries(event.args)
                .filter(([key]) => !key.endsWith("Kurus"))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>
                      <code>{value}</code>
                    </dd>
                  </div>
                ))}
            </dl>
          </details>
        </div>
      ))}
    </div>
  );
}
