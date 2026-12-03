import type { ConfigDTO, SnapshotDTO } from "../../api/src/types";
import { money } from "./api";

export const normalizePlate = (value: string) =>
  value.replace(/\s+/g, "").toUpperCase();

export function VehicleSelector({
  config,
  snapshot,
  plate,
  disabled,
  onChange,
  experiment,
  onExperiment,
  customerId,
}: {
  config: ConfigDTO;
  snapshot: SnapshotDTO;
  plate: string;
  disabled: boolean;
  onChange(plate: string): void;
  experiment: string;
  onExperiment(value: string): void;
  customerId?: string;
}) {
  const vehicle = config.vehicles.find(
    (v) => normalizePlate(v.plate) === normalizePlate(plate),
  );
  const customer = config.customers.find(
    (c) => c.id === (vehicle?.customerId ?? customerId),
  );
  const balance = snapshot.customers.find(
    (c) => c.id === customer?.id,
  )?.balanceKurus;
  return (
    <div className="vehicle-selector">
      <label>
        Araç / plaka
        <select
          aria-label="Araç / plaka"
          value={vehicle?.plate ?? ""}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          {!vehicle && (
            <option value="">
              {disabled ? "Geçmiş kayıt · plaka kaydı yok" : "Araç seçin"}
            </option>
          )}
          {config.vehicles.map((v) => (
            <option key={v.plate} value={v.plate}>
              {v.plate} ·{" "}
              {config.customers.find((c) => c.id === v.customerId)?.name}
            </option>
          ))}
        </select>
      </label>
      <div className="vehicle-account">
        <span className="plate-badge">
          {vehicle?.plate ?? "Plaka kaydı yok"}
        </span>
        <div>
          <span>HGS hesabı sahibi</span>
          <strong>{customer?.name ?? "—"}</strong>
          <small>{vehicle?.tagId ?? "Sentetik demo aracı"}</small>
        </div>
        <div>
          <span>HGS bakiyesi</span>
          <strong>{balance == null ? "—" : money(balance)}</strong>
        </div>
      </div>
      <details className="reading-experiments">
        <summary>Plaka okuma deneyi</summary>
        <label>
          Okunan plaka
          <input
            aria-label="Okunan plaka"
            value={plate}
            maxLength={20}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
        <label>
          Okuma durumu
          <select
            aria-label="Okuma durumu"
            value={experiment}
            disabled={disabled}
            onChange={(e) => onExperiment(e.target.value)}
          >
            <option value="normal">Plaka ve etiket eşleşiyor</option>
            <option value="plate-only">Yalnız plaka okundu</option>
            <option value="conflict">Etiket / plaka çelişkisi</option>
          </select>
        </label>
        <p>
          Okuma eğitim amacıyla simüle edilir. Yetersiz bakiye için Mehmet veya
          Zeynep'in aracını seçin. Tüm araçlar bir HGS hesabına bağlıdır.
        </p>
      </details>
    </div>
  );
}
