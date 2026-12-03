# İlk mimari ve uygulama onay paketi

Tarih: 2026-11-25. **Durum: tam onay; A1–A8 onaylandı; implementasyon başladı.** A1–A8 Accepted; son kullanıcı kararı A2 London ve A3 onayıdır. Bu belge ilk onay paketinin kaydıdır. Uygulama sonradan geliştirildi; güncel durum progress.md içindedir. Ek A9 localhost ingress önerisi onay bekliyor.

## Kapsamın anlaşılması

Amaç Ayşe'nin 500 TL'den başlayıp KGM 100 TL ve Otoyol A.Ş. 250 TL geçişlerini beş açık UI adımıyla görmesi; dört kurumun ayrı validator'larıyla gerçek Besu QBFT, kurum signer'larıyla gerçek contract transaction'ları, PTT tahsil/dağıtım, operatör alındı onayı ve web explorer üzerinden receipt/block/event incelemesidir. Para yalnız integer kuruş iç defteridir. Banka/token/public ağ/DB yok. Mehmet, Zeynep ve ERG genişlemeye hazır sentetik konfigürasyondur, ilk happy path Ayşe'dir.

## Onaya sunulan kararlar

| Paket | Önerilen karar | İncelenecek belge |
|---|---|---|
| A1 | Node 24.22.3 LTS, npm 11.19.1 workspaces, TS 6.0.3 ESM; apps/web + apps/api + blockchain; tek lockfile; Hardhat script deploy | [ADR-0001](ADR-0001-runtime-and-workspaces.md) |
| A2 | Besu 26.11.2, 4 QBFT validator, chainId 6642026, London EVM, 2s/4s/30000, zero-fee/native 0, allowlist, volume; ayrı RPC node yok | [ADR-0002](ADR-0002-besu-qbft-network.md) |
| A3 | Solidity 0.8.39/OZ 5.7.0 tek HGSSettlement; constructor-only başlangıç, sabit route tarife, 200bps floor; collection/pending/distribution/confirmation ayrımı | [ADR-0003](ADR-0003-settlement-ledger.md), [iş akışı](../architecture/business-flow.md), [model](../architecture/data-model.md) |
| A4 | DEFAULT_ADMIN_ROLE + OPERATOR_ROLE + PTT_ROLE ve sabit signer binding; 4 validator key ile 4 kurum key ayrı; admin deploy-only; local file secret; üretim auth olmayan rol simülasyonu | [ADR-0004](ADR-0004-authorization-and-keys.md) |
| A5 | Fastify 5.12.8 + ethers 6.17.0 küçük API, receipt/pending lifecycle, sınırlı REST/query, process içi nonce/kilit ve chain uzlaştırma; DB/queue yok | [ADR-0005](ADR-0005-api-and-chain-queries.md), [API](../architecture/api-proposal.md) |
| A6 | React 19.3.0/Vite 8.3.8, iki panelli Türkçe dashboard + passage geçmişi, native CSS/SVG, polling, reduced motion; ek UI/animation library yok | [ADR-0006](ADR-0006-dashboard-and-explorer.md), [wireframe](../architecture/ui-proposal.md) |
| A7 | Mevcut Docker 29.1.3/Compose 2.40.3; 4 Besu + API + NGINX 1.30.8 web; ephemeral init/deploy; yalnız localhost 8080; named volumes/health/secrets/idempotent startup | [ADR-0007](ADR-0007-compose-and-persistence.md), [Compose](../architecture/compose-proposal.md) |
| A8 | Hardhat 3.22.0 ethers/Mocha test hattı; Node test/inject API; Vitest 5.1.1/RTL 16.3.3 web; Playwright 1.65.1 Chromium actual Besu E2E; verify:plan ve kanıt kayıtları | [ADR-0008](ADR-0008-tests-and-evidence.md), [test planı](../plans/06-testing.md) |

## Kararların etkisi

Tek contract/API ve native CSS yaklaşımı öğrenilebilirlik/bakım yükünü düşük tutar. Buna karşılık API dört kurumun key'lerini tuttuğundan üretim kurum bağımsızlığı sağlamaz; rol seçici gerçek auth değildir. Event sorguları MVP'de DB ihtiyacını azaltır fakat history büyürse sorgu ölçümü gerekebilir. Polling basittir; yaklaşık iki saniye gecikme vardır. Ayrı RPC node olmaması bellek kazandırır; RPC yükü validator ile paylaşılır. Constructor-only bootstrap mint riskini kapatır; mevcut instance içinde bakiye yükleme/signer rotasyonu yapılmaz.

Her ADR alternatiflerin avantaj/dezavantajlarını ve güvenlik/karmaşıklık etkilerini ayrıca açıklar. [Ana plan](../plans/00-master-plan.md) ve altı alt plan da bu onaya dahildir. Başlangıçta bütün kaynaklar boş olduğundan mevcut kodla migration sorunu yoktur.

## Uyumluluk ve kaynak koşulları

Resmî sayfalar 2026-11-25'te kontrol edildi; exact sürüm/gerekçe/kısıt [kaynak kaydındadır](../research/official-sources.md). İlk öneri sırasında sürümler adaydı; M1–M3 sırasında install/compile/real Besu run doğrulandı. M1 başında image ARM64/digest, binary flags, plugin peer ve compiler London uyumu kontrol edilecek. Küçük resmî build/test plugin ve tip paketlerinin exact patch'leri ana hatlar içinde sabitlenecek; major veya kapsam değişimi yeni onay gerektirir.

24 GiB host RAM / 7.65 GiB Docker tahsisi dört Besu JVM için risktir. Resmî kaynak yönergesine göre minimum kaynak ihtiyacı düşük heap'in sorunsuz olacağı varsayımını desteklemiyor. İlk iş mevcut bütçeyi ölçmek; sistem RAM ayarı otomatik değiştirilmeyecek. Daha yüksek tahsis gereksinimi ölçümle ayrıca bildirilecek; dört validator şartı azaltılmayacak.

## Onayın anlamı ve sınırı

A1–A8 onayı, bu tasarımla M1–M6 implementasyon, bağımlılık/image edinimi, non-destructive deploy ve testlere devam etme iznidir. Yeni ana teknoloji/sürüm, mimari değişiklik, database/queue/cache/external service veya finansal/güvenlik kuralı değişimi yeniden onaya gelir.

**Veri silme/reset, volume silme, mevcut genesis değiştirme bu onaya dahil değildir.** Her gerçek yıkıcı işlem için ayrıca açık onay istenir. Sistem ayarı değişikliği de otomatik yapılmaz. Hiçbir mesaj cevapsız bırakıldığı için kabul edilmiş sayılmaz.

## Kullanıcı karar kaydı

2026-11-25: A1/A4/A5/A6/A7/A8 ilk kullanıcı yanıtıyla Accepted. Son kullanıcı yanıtı “A2, ok london olsun / A3, ok / A4, Çok iyi.” ile A2 London ve A3 Accepted. Bütün A1–A8 kararları onaylandı. Uygulama M1–M6 boyunca onaylı kapsamda devam eder. Veri silme/reset izni verilmedi. Ana sürüm/kapsam değişimi ayrıca onay gerektirir.
