export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    signal: options?.signal ?? AbortSignal.timeout(30000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      data.message ?? "İstek tamamlanamadı.",
      response.status,
      data.code,
    );
  return data;
}
export function money(value: string | bigint) {
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  return `${amount < 0n ? "-" : ""}${String(absolute / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${String(absolute % 100n).padStart(2, "0")} TL`;
}
export const shortHash = (value: string, length = 6) =>
  `${value.slice(0, length + 2)}…${value.slice(-length)}`;
export const stages = [
  "Talep oluşturuldu",
  "Zincire kaydedildi",
  "Tahsil edildi",
  "Mutabakat tamamlandı",
  "Mutabakat tamamlandı",
];
export const eventLabels: Record<string, string> = {
  PassageRegistered: "Geçiş kaydı",
  TollCollected: "Tahsilat",
  RevenueDistributed: "Gelir dağıtımı",
  ReceiptConfirmed: "Alındı onayı",
  BalanceToppedUp: "HGS bakiye yükleme",
};
