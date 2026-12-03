# Frontend ve eğitim görselleştirmesi geliştirme planı

## Contract source eki — ADR-0012

Son kabul:22 frontend testi/build ve gerçek Chrome'da kaynak/import/ABI/bytecode/compiler/URL-reload/mobile geçti. Source paneli desktop ve mobile viewport görüntüsü incelendi. Final rapor `docs/testing/evidence/contract-source-verification.json`.

Observer'da işlem hedefi/oluşturulan contract için kod inceleme düğmesi ve URL'de `contract` seçimi. Kaynak/import dosya seçimi, ABI, bytecode ve compiler sekmeleri; verified/mismatch/unavailable ayrımı. Source build paketinden, code güncel gözlem bloğundan gelir; historical-state veya dış verification hizmeti iddiası yok. Yeni syntax-highlighting/UI paketi eklenmez. 22 web testi; gerçek Chrome ile block→tx→source, reload, import/ABI/code ve mobile kabulü yapılır.

## Block Observer eki — 2026-11-28

Son kabul:19 frontend testi/build ve güncel Chrome observer/mobile/direct URL/back-forward/negative-state kontrolü geçti. Screenshot'lar incelendi; kontrast ve okunabilirlik düzeltmesinden sonra testler tekrarlandı. `/explorer` yayında; mevcut dashboard akışı ve8 transaction HGS E2E korunur. Final rapor `docs/testing/evidence/observer-verification.json`.

ADR-0011 onaylı ayrı `/explorer` sayfası, native link/History API ve mevcut CSS diliyle uygulanır. Numara/hash arama, header/root/JSON, gerçek işlem ve decode edilmiş HGS çağrısı; genesis/tip sınırları, hatalar, loading ve eski response race kontrolü dahil. Arama read-only'dir; root görüntüsü inclusion proof değildir. Hedefler 19 web unit testi, typecheck/Vite build ve gerçek Chrome desktop/mobile/direct URL/back-forward kabulü. İlk unit/build geçti; final browser sonucu test kaydındadır. Ayrı kaynak kodu/bytecode görüntüleyicisi ve reset bu ekin parçası değildir.

## Amaç

Her business adımını gerçek block/receipt ve simüle muhasebe hareketiyle ilişkilendiren Türkçe öğrenme arayüzü.

## Kapsam

Responsive dashboard, Ayşe/KGM/Otoyol akışı, kurum kontrolü, bakiye/komisyon/pending, bağlı block explorer, transaction/event detayları. Mehmet/Zeynep/ERG açıklamalı pasif demo seçenekleri.

## Teknolojiler

React 19.3.0, TypeScript 6.0.3, Vite 8.3.8, native CSS/SVG, fetch/2 saniye polling; Vitest 5.1.1, RTL 16.3.3. Ek animasyon/UI/global state framework önerilmez.

## Bağımlılıklar

M3 endpoint DTO; ADR-0006 UI/wireframe ve ADR-0008 test onayı. Ayrıntılı çizim ui-proposal.md içindedir.

## Mimari

SimulationPanel, FinancialLedger, PassageTimeline, NetworkStatus, BlockChainView, BlockDetail ve TransactionDetail. Zincir state'i API snapshot'tan; draft ve ekran tercihi yerel UI state'inden. Reduced-motion bütün bilgileri korur.

## Uygulama adımları

1. Onaylı wireframe, kurum renkleri ve erişilebilir etiketleri uygula; runtime font/icon CDN kullanma.
2. Geçiş Yap ile DRAFT oluştur; transaction varmış gibi hash gösterme; route tarifesini zincirle karşılaştır.
3. Role + state'e göre butonlar; yanlış kurumda Türkçe yönlendirme; in-flight tekrar tıklamasını kapat.
4. Submitting/pending/receipt success/revert/RPC disconnected durumlarını ayır; timeout'u failed veya success sayma.
5. Bakiye/net/komisyonu receipt sonrası güncelle; kısa obje/para akışı animasyonu kullan.
6. Gerçek hash/parentHash block bağlantıları, clickable block/transaction detail ve passage transaction geçmişi ekle.
7. Gönderen kurum ile block proposer ayrımını ve empty/multi-tx block açıklamasını göster; desteklenmeyen validator verisini uydurma.
8. Klavye, mobile, reduced motion, loading/error/retry, polling cleanup ve görünmeyen sekme backoff uygula.
9. Component testleri ve onaylı Chromium browser E2E ile iki senaryo/drilldown çalıştır; belgeleri güncelle.

## Beklenen teslimatlar

Türkçe web uygulaması, native CSS/SVG görseller, component testler, gerçek ekran/E2E kanıtları.

## Kabul kriterleri

Bütün iş aşamaları kontrollü; doğru kurum/state buttons ve integer TL formatı. Her başarılı action gerçek receipt'e bağlı. Animasyon kapalıyken kullanılabilir. Explorer gerçek block/parent/transaction/event/gas bilgilerini gösterir; “blok oluştur” butonu yok.

## Test stratejisi

Component: state/role matrix, amount formatting, receipt detayları, balance refresh, loading/error. Browser: real API+Besu iki senaryo, block/tx drilldown, responsive/reduced motion.

## Bilinen sorunlar

Localhost erişimi revize ADR-0009 ile çözüldü. Desktop/mobile screenshot gerçek browser akışında alındı ve incelendi; yatay taşma görülmedi. Bağlantı hatası sırasında son snapshot korunur, yazma kapatılır; yeni test bunu doğruladı.

## Mevcut durum

M4 kaynakları, production build ve 14 component testi tamamlandı. App/ActionControls/RoadScene/Explorer/TransactionDetails native CSS/SVG ile uygulandı. Gerçek Chrome browser iki geçiş/sekiz tx, explorer drilldown, mobil ve reduced-motion kabulü geçti. Görsel incelemede tamamlanmış geçiş caption/timeline düzeltildi; son kaynak verify:all exit0 ile doğrulandı.

## Final milestone denetimi

2026-11-26: Onaylı plan/kod/işlev karşılaştırıldı; ilgili suite ve `verify:all`/`verify:plan --full` exit0. Kaynak hash'i güncel kanıtlar docs/testing/evidence/final-verification.json içinde. Bilinen sınırlar risk kaydında; blockchain verisi silinmedi.
