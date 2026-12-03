# ADR-0001 Runtime ve monorepo

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

Kod paylaşımı/tek komutla doğrulama gerekir; başlangıç dizini boştur. Paket yöneticisi ve monorepo henüz seçilmedi.

## Öneri

Node 24.22.3 LTS, npm 11.19.1 workspaces, TypeScript 6.0.3 ESM. apps/web, apps/api, blockchain workspace; infrastructure/scripts/docs ve tests/e2e kökte. Tek package-lock. Hardhat deployment script; ignition ilk sürümde yok.

## Gerekçe ve avantajlar

npm makinede var, ekstra monorepo orchestrator gerekmiyor. Hardhat 3.22.0 kaynak paketi TypeScript ~6.0.3 kullanıyor; TS 7'ye ilk MVP'de geçmemek entegrasyon belirsizliğini azaltır. Node 24 hattı mevcut ortama yakın ve resmî LTS seçeneğidir.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / neden önerilmedi |
|---|---|---|
| pnpm workspaces | Verimli disk/bağımlılık yönetimi | Ek yönetici kurulumu ve farklı workspace davranışı |
| Ayrı üç repo | Bağımsız yaşam döngüsü | ABI/sürüm senkronizasyonu ve kurulum yükü |
| npm + Turborepo/Nx | Task cache/graph | Küçük MVP için yeni araç ve config |
| Node 26 / TypeScript 7 | Daha yeni ana sürümler | Şu an zorunlu özellik yok; Hardhat source hattına göre daha fazla doğrulama |
| Ignition | Deployment state yönetimi | Tek sözleşme için ayrı modül/state katmanı; manifestli script yeterli |

## Karmaşıklık ve güvenlik etkisi

Exact direct dependency pin ve lockfile; npm ci; lifecycle script/dependency kaynağı incelemesi. Hoisted dependency'ye örtük güvenilmez; workspace kendi ihtiyacını tanımlar. Ortak toolchain peer çakışması riski M1'de test edilir.

## Plana etkisi

M1'de onaylı skeleton/lockfile hazırlanır. İlk aşamada sadece docs oluşturulmuştur. packages/shared veya major araç eklemek yeniden değerlendirilir.

## Resmî kaynaklar

Erişim: 2026-11-25. [npm workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/), [Node](https://nodejs.org/en/download/archive/v24.22.3), [Hardhat package](https://raw.githubusercontent.com/NomicFoundation/hardhat/hardhat@3.22.0/packages/hardhat/package.json). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A1 - ok” yanıtı. Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.
