# ADR-0008 Test araçları ve kanıta bağlı doğrulama

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

Compilation yeterli değildir; finansal güvenlik ve actual Besu/browser/restart davranışı test edilmelidir.

## Öneri

Contract için Hardhat 3 resmî ethers/Mocha hattı; API için Node built-in test/assert + Fastify inject; web için Vitest 5.1.1/RTL 16.3.3; Chromium E2E için Playwright 1.65.1 eklenmesi. verify:plan stage-aware artifact/ADR/trace/test evidence kontrolü; verify:all required suite'leri çalıştırır. Mock yalnız unit'te.

## Gerekçe ve avantajlar

İstenen test katmanlarını doğru seviyede kanıtlar. Playwright kullanıcı button'ları, receipt görünümü ve block drilldown'u gerçek ağla doğrular. API testine ayrı framework gerekmiyor. Plan checker stale evidence veya yalnız dosya varlığı üzerinden tamamlandı iddiasını önler.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Sadece manuel demo | Az dependency | Tekrarlanabilir regresyon/negatif kanıt yok |
| Jest | Yaygın test araçları | Vite frontend için ayrıca transform/config |
| Cypress | Güçlü browser tooling | MVP'de Playwright yeterli; iki E2E aracı gereksiz |
| API-only E2E | Daha hızlı | Gerçek UI action/state/explorer bağını test etmez |
| Üç browser E2E | Geniş coverage | Yerel MVP edinim/süre yükü; başlangıç Chromium |

## Karmaşıklık ve güvenlik etkisi

Browser binary ilk edinim ve offline cache gerekir. Test log'ları key taşımaz. Test zinciri ayrılır; veri silme işlemi her seferinde ayrıca açık onay gerektirir. Environment yüzünden koşmayan integration test Pending/Blocked; Pass değil.

## Plana etkisi

M1 ağ testleriyle başlayıp M2–M5 katmanları eklenir; M6 DoD kontrolü ve Türkçe test raporu. Playwright onaylanmazsa browser kabul testi yöntemi ve otomasyon kapsamı yeniden kararlaştırılır; sessiz çıkarılmaz.

## Resmî kaynaklar

Erişim: 2026-11-25. [Hardhat testing](https://hardhat.org/docs/guides/testing/using-ethers), [Vitest](https://vitest.dev/guide/), [RTL](https://testing-library.com/docs/react-testing-library/intro/), [Playwright](https://playwright.dev/docs/intro). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A8 - ok” yanıtı. Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.
