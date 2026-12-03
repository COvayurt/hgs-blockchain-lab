# Test ve plan doğrulama geliştirme planı

## Contract source test eki — ADR-0012

17 contract/21 API/22 web testi; public gerçek Besu deployment fixture'ıyla immutable dahil tam runtime eşleşmesi ve source/creation/receipt/runtime bozulmasında ret. Build export aynı input'u mevcut solc ile tekrar derleyerek artifact bytecode'una eşitliğini assert eder. Gerçek API integration ve Chrome block→tx→contract source/import/ABI/bytecode/reload/mobile kabulü eklenir. `contract-inspector.json` e2e scope'unda15. required rapordur; REQ-065 ile toplam65 requirement. Özel key veya signed pending journal fixture'a/bundle'a eklenmez. Test sırasında E2E kendi ledger'ını kullanır.

## Block Observer test eki — 2026-11-28

REQ-064/ADR-0011 için API 15 ve web19 unit testi; gerçek Besu API integration'da root/header ve numara/hash aynı-block eşleşmesi; Chrome'da `/explorer` araması, doğrudan URL/tx reload, back/forward, genesis sınırı, input/404/RPC hata ve retry, mobile overflow kontrolü eklenir. Yeni browser akışı ayrı e2e contract kullanan mevcut suite içinde çalışır, `observer.json` e2e source scope'u ile yazılır. Explicit 503 hata durumu için yalnız ilgili browser isteği intercept edilir; başarılı block/call kabulü gerçek Besu'dandır. Toplam64 gereksinim ve14 required rapor full plan kapısına bağlanır. Finansal ledger/consensus source'u değişmez; reset yapılmaz.

## 2026-11-27 ek test kapsamı

ADR-0010/REQ-063 için `scripts/verify-empty-blocks.mjs` gerçek Besu üzerinde 12 saniye idle, işlemli bir sonraki blok ve yeniden 12 saniye idle kontrolü ekler. Rapor `empty-blocks.json`, network source scope'una bağlıdır ve full plan kapısında zorunludur. 24 saatlik soak çalıştırılmadığı rapora yazılır. Ağ testleri sırayla koşulur; idle gözlemine paralel başka işlem gönderilmez. Quorum/normal restart testleri artık ilerleme öncesi test transaction gönderir; boş blok üretimi beklemez. Permission fixture aynı genesis header'ı koruyan config transition'ını kimlik/data silmeden benimser. Toplam 63 requirement izlenir.

## Amaç

Teknik doğruluğu, güven sınırını, para korunmasını ve gerçek Besu entegrasyonunu tekrar üretilebilir kanıtla doğrulamak.

## Kapsam

Contract unit/negatif; API unit/integration; web component; actual Besu API/browser E2E; persistence/offline/quorum; verify:plan ve DoD denetimi.

## Teknolojiler

Hardhat 3 ethers/Mocha resmî plugin hattı; Node built-in test/assert + Fastify inject API için; Vitest 5.1.1 + RTL 16.3.3 web için; Playwright 1.65.1 Chromium (onaylı); mevcut Chrome channel fallback kullanılır.

## Bağımlılıklar

ADR-0008 ve Playwright onayı alındı; M1–M5 çıktıları. İzole test volume üretimi kapsamda; silme/reset her seferinde ayrı açık onay gerektirir.

## Mimari

Mock yalnız isolated unit testlerde. Integrated stack gerçek Besu + HGSSettlement kullanır. Kanıt kaydı: tarih, exact tool/image sürümleri, command/exit, source revision veya content hash, genesis/deployment ve receipt hash'leri; secret yok.

## Uygulama adımları

1. Test catalog ve traceability eşlemesini kur; Pending veya skipped testleri Pass sayma.
2. Contract suite: kurum/cross-operator, geçiş/duplicate, bakiye/insufficient, amount/commission, invalid state/double settlement ve event.
3. Her successful/failed transition sonrası conservation; birden fazla passage ve rounding sınırlarını kontrol et.
4. API suite: signer, chain/code, RPC outage, timeout/revert, decode, duplicate, schema, concurrent nonce ve error redaction.
5. Web suite: state/role action matrix, kurum label, integer TL format, tx render, balance/loading/error/reduced motion.
6. Actual Besu integration: deploy/constructor, zero native balance/gas fee; sekiz business transaction ve state/event consistency.
7. Browser E2E: Ayşe KGM 100 TL ve Otoyol 250 TL akışlarını düğmelerle tamamla; passage→transaction→block detayına git.
8. Chain state'inden 150/98/245/0/7 TL ve pending 0 doğrula; sekiz business receipt ve gerçek block bağlantılarını getir.
9. Volume silmeden tüm servisleri restart et; genesis/deployment/tx/final bakiyeleri ve UI'nin yeniden zincirden toparlanmasını doğrula.
10. Offline runtime ve validator kesinti testlerini kaydet; verify:all required suite atlanmasını hata sayar; belgeleri güncelle.

## Beklenen teslimatlar

Test kaynakları, makinece okunabilir sonuçlar, RPC/receipt kanıtları, test-results.md, verify-plan aracı ve milestone denetimleri.

## Kabul kriterleri

Kullanıcının zorunlu test kategorileri kapsanır. DoD için required suite'ler gerçekten çalışmış ve geçmiş olmalı. Ortam yüzünden koşmayan test Pending/Blocked olarak görünür. Belge varlığı integration pass yerine geçmez.

## Test stratejisi

Ayrıntılı katalog docs/testing/test-catalog.md içinde. Happy path sonrasında negatif/edge ve restart zorunlu; exact sekiz business transaction sayısı deploy/bootstrap transaction'larından ayrı tutulur. Bir block'a tek transaction varsayılmaz.

## Bilinen sorunlar

Playwright bundled Chromium CDN DNS indirmesi başarısız oldu; resmî channel desteğiyle mevcut Google Chrome 158 kullanılacak. Development npm audit 9 bulgu; API runtime audit 0. Bu sonuç security audit veya OS image taraması değildir.

## Mevcut durum

17 sözleşme + 12 API + 14 web testi, typecheck/build exit 0. Besu ağ, quorum/restart, node/account permission ve contract/API integration gerçek ağla test edildi. Suite sourceHash ve image label kontrolleri var. Deployment journal recovery, runtime/ingress ve no-egress/fail-closed/restart geçti. Chrome browser iki geçiş/sekiz işlem, explorer, mobil/reduced-motion ve altı servis persistence kabulü geçti. Son kaynak verify:all ve full plan kapısı exit0 ile geçti.

## Final milestone denetimi

2026-11-26: Onaylı plan/kod/işlev karşılaştırıldı; ilgili suite ve `verify:all`/`verify:plan --full` exit0. Kaynak hash'i güncel kanıtlar docs/testing/evidence/final-verification.json içinde. Bilinen sınırlar risk kaydında; blockchain verisi silinmedi.
