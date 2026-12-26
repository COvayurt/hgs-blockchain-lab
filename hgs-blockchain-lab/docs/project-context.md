# HGS Blockchain Lab — kalıcı proje bağlamı

## Güncel teslim — bakiye yükleme (2026-12-22, ADR-0016)

Kullanıcı yetersiz HGS bakiyesi olan kişilerin yeniden para yükleyebilmesini, BBG664 ortak proje sahipleri Abdullah Canberk Ovayurt ve Şeyda Benli'nin alt bilgide yer almasını ve sekme ikonunu istedi. HGSSettlementV2 aynı zincirde eski demo defterinin bakiyelerini ve üç geçmiş geçişini taşıyan yeni sözleşmedir. Önceki `demo` sözleşmesi saklanır; yerel `.env` aktif `demo-v2` seçimini kalıcı tutar. Bakiye yükleme PTT imzalı tek gerçek transaction, simüle TL, pozitif integer kuruş ve benzersiz yükleme kimliği kullanır. Muhasebe eşitliği başlangıç + kümülatif yüklemeye göre kontrol edilir. Geçiş üç adımlı kalır. Eski ve yeni kaynak doğrulaması ayrı bundle ile yapılır. [ADR-0016](decisions/ADR-0016-balance-top-up.md), [yükleme kanıtı](testing/evidence/balance-top-up.json), [canlı migrasyon karşılaştırması](testing/evidence/top-up-migration.json). 74 unit, Chrome/Besu iki test ve mevcut defter karşılaştırması geçti. 78 gereksinim/16 zorunlu rapor. Canlı bakiye ve blok yüksekliği her oturumda tekrar okunmalıdır.

Güncelleme: 2026-12-22. Yeni oturumun geçmiş sohbet olmadan projeye devam edebilmesi için hazırlanmıştır. Bu belge devir özetidir; kapsamın kaynağı [master plan](plans/00-master-plan.md), kararların kaynağı [ADR kayıtları](decisions/), tarihli ilerlemenin kaynağı [progress](progress.md), uygulamanın kanıtı kaynak kod ve [test raporlarıdır](testing/test-results.md). Son uygulama geliştirme kabulü ADR-0016, ayrıca onaylanan yedek/reset 2026-12-02 tarihlidir; canlı servis sağlığı veya bakiyeler her oturumda yeniden kontrol edilir.

## Güncel teslim — sekmeli çalışma alanları ve üç işlem (ADR-0015)

Kullanıcı onaylı tamamlandı. Normal akış register → collect → distribute; dağıtım uygulamada tamamlanmadır. Solidity/ABI ve kullanıcı defteri değiştirilmedi: ham DISTRIBUTED=3 terminal, eski SETTLED=4/ReceiptConfirmed geçmişi okunur. Ayrı confirm HTTP/gateway yazısı yoktur; eski fonksiyonun ABI'de kalması normal uygulamanın onu çağırdığı anlamına gelmez. Dashboard Geçiş/Geçmiş/Mutabakat, gözlemci Özet/İşlemler/Teknik; işlem ve kod aynı içerik alanını değiştirir. Mobil blok seçici, arama/sayfalama, erişilebilir sekmeler, taslak/bekleyen istek ve browser-back korunumu vardır.

Son kabul: 72 unit (17/28/27), ayrı üç işlemli Besu API integration, Chrome 31.3 saniye iki geçiş/6 business transaction + observer/source/download/320px/klavye/restart ve runtime/no-egress. Dashboard desktop 943px/mobil1545px; önceki2796/3972. Demo contract/muhasebe/geçişler birebir korundu; reset yok. 75 gereksinim/15 zorunlu rapor; [final rapor](testing/evidence/tabbed-layout-verification.json). Açık uygulama işi yok. 24 saat soak/backup restore/tam WCAG sertifikasyonu yapılmadı. Aşağıdaki dört adımlı teslimler tarihsel bağlamdır.

## Güncel teslim — 2026-12-03

ADR-0014 kullanıcı onaylı: temel proje korunarak plaka → kişi/HGS hesabı eşleştirmesi, ilk transaction öncesi bakiye/taahhüt kontrolü ve UI/UX/animasyon/kanıt indirme geliştirmesi tamamlandı. Banka, hesapsız araç, otomatik ilerletme, kalıcı iş kuyruğu ve replay eklenmez. Sözleşme, %2 komisyon ve mevcut demo defteri korunur. Mehmet/Zeynep'in mevcut sıfır bakiyeli hesapları olumsuz senaryo için arayüzden seçilebilir. Plaka yalnız konfigürasyon/tarayıcı etiketi; zincire yazılmaz. Yeni kabul ve açık durum progress'in en üst kaydındadır; aşağıdaki eski “açık talep yok” ifadeleri önceki teslim tarihine aittir.

Son kabul: 68 unit (17/26/25), gerçek Besu integration ve Chrome 31.2 saniye HGS/observer/source/download/mobil/restart, runtime/no-egress geçti. Demo contract/muhasebe/geçişleri geliştirme öncesiyle birebir korundu. 70 gereksinim/15 zorunlu rapor; ayrıntı [araç akışı kabulü](testing/evidence/vehicle-flow-verification.json). Açık uygulama işi yok; 24 saat soak ve backup restore yapılmadı.

## Neden yaptık?

Üniversite blockchain dersinde HGS geçişinin çok taraflı kaydını ve gelir mutabakatını görünür kılmak için. Kullanıcı hangi kurumun hangi işlemi imzaladığını, sözleşmenin uyguladığı kuralı, gerçek receipt/event'i ve işlemin bulunduğu gerçek bloğu inceleyebilsin istendi.

Eğitim modeli: operatör geçişi kaydeder; PTT/HGS müşteriden tahsil eder, %2 komisyonu ayırarak operatöre dağıtır; ilgili operatör alındıyı onaylar. Türkiye'deki bütün gerçek HGS anlaşmalarını temsil ettiği iddia edilmez. TL tutarları sözleşme içi simülasyondur; blockchain, imzalar, EVM çalıştırması ve bloklar gerçektir. Banka, gerçek ödeme, ERC token veya public chain yoktur.

## Nasıl çalışıyor?

```mermaid
flowchart LR
    Browser["Tarayıcı: React / TypeScript"] -->|"127.0.0.1:8080"| Web["NGINX: statik web + reverse proxy"]
    Web --> API["Fastify API + ethers: kurum imzası"]
    API -->|"JSON-RPC"| PTT["Besu PTT"]
    PTT <-->|"P2P / QBFT"| KGM["Besu KGM"]
    PTT <-->|"P2P / QBFT"| OTO["Besu Otoyol"]
    PTT <-->|"P2P / QBFT"| ERG["Besu ERG"]
    Source["Solidity + OpenZeppelin"] --> Build["Hardhat / solc: test, build, deploy"]
    Build -.->|"Deploy transaction"| PTT
```

Şema ana iş yolunu gösterir; validator'lar kendi aralarında full-mesh bağlantılıdır. Her Besu node aynı sözleşmenin kodunu/durumunu kendi kalıcı volume'unda tutar. Sözleşme ayrı servis değildir. Dört validator için quorum üçtür; bir validator kaybı tolere edilir. Hepsi tek bilgisayarda olduğundan gerçek kurum/arıza alanı bağımsızlığı yoktur. [Ayrıntılı Mermaid diyagramları ve teknoloji açıklamaları](architecture/high-level-architecture.md).

Validator node kimliği, transaction signer'ı, sözleşme yetkisi ve konsensüs farklı şeylerdir. Validator olmak tahsilat yetkisi vermez. Browser kurum private key'lerini alamaz. API önceden tanımlanmış kurum signer'larını kullanır; sözleşme de rol ve sabit adres/operatör sahipliğini kontrol eder. UI rol seçimi yerel demo kontrolüdür; production authentication değildir.

## Hangi teknolojiyi neden seçtik?

Sürümler projede pinlenmiş değerlerdir; bugünkü en yeni sürüm iddiası değildir. Exact bağımlılıklar manifest/lockfile'da, image digest'leri Compose/Dockerfile'larda; araştırma tarihleri ve uyumluluk kısıtları [resmî kaynak kaydındadır](research/official-sources.md).

| Teknoloji / tercih                                     | Görevi ve seçim nedeni                                                                                                                                                                                              | Karar                                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Besu 26.11.2 + QBFT, dört validator                    | Gerçek izinli EVM ağı ve çok taraflı konsensüs. Hardhat-only final ağ şartını karşılamaz. Beşinci RPC node ek JVM/RAM gerektirdiği için eklenmedi.                                                                  | [ADR-0002](decisions/ADR-0002-besu-qbft-network.md)                                                           |
| London EVM, chainId 6642026                            | Kullanıcının açıklama sonrası onayladığı execution hedefi; genesis ve compiler aynı hedefi kullanır. London konsensüs adı değildir. Zero base fee + gasPrice 0 ile native coin bakiyesi gerekmez; gas ölçümü sürer. | [ADR-0002](decisions/ADR-0002-besu-qbft-network.md)                                                           |
| Solidity/solc 0.8.39 + OpenZeppelin 5.7.0              | Tek HGSSettlement ile muhasebe/durum/yetki. AccessControl rol altyapısı sağlar; token oluşturmaz. Sabit kurum adresi kontrolleri ayrıca uygulanır.                                                                  | [ADR-0003](decisions/ADR-0003-settlement-ledger.md), [ADR-0004](decisions/ADR-0004-authorization-and-keys.md) |
| Hardhat 3.22.0                                         | Derleme, izole contract testleri ve deploy geliştirme araçları. Kalıcı blockchain node'u değildir; tek sözleşme için deploy script/manifest yeterli olduğundan Ignition eklenmedi.                                  | [ADR-0001](decisions/ADR-0001-runtime-and-workspaces.md)                                                      |
| Node 24.22.3, npm 11.19.1 workspaces, TypeScript 6.0.3 | API/web/blockchain tek monorepo ve lockfile ile yönetilir; ek package manager veya Nx/Turbo gerektirmez.                                                                                                            | [ADR-0001](decisions/ADR-0001-runtime-and-workspaces.md)                                                      |
| Fastify 5.12.8 + ethers 6.17.0                         | Küçük, schema doğrulamalı API; server-side imzalama, RPC, receipt ve ABI/event çözümleme. Büyük backend framework'üne ihtiyaç yok.                                                                                  | [ADR-0005](decisions/ADR-0005-api-and-chain-queries.md)                                                       |
| React 19.3.0 + Vite 8.3.8 + CSS/SVG                    | Adım kontrollü Türkçe simulator ve gerçek explorer. Vite build aracıdır; runtime NGINX sunar. Basit animasyon/gezinme için ek UI/router kütüphanesi kullanılmadı.                                                   | [ADR-0006](decisions/ADR-0006-dashboard-and-explorer.md), [ADR-0011](decisions/ADR-0011-block-observer.md)    |
| Docker Compose + NGINX 1.30.8                          | Tek makinede tekrarlanabilir kurulum; ayrı kimlik/volume/healthcheck. Altı daimi servis: dört Besu + API + web; init/deploy/tooling geçici işler. PostgreSQL/cache/queue yok; state/events yeterli.                 | [ADR-0007](decisions/ADR-0007-compose-and-persistence.md)                                                     |
| Mocha/Chai, Node test runner, Vitest/RTL, Playwright   | Contract negatif/muhasebe testleri, API testleri, UI bileşenleri ve gerçek Chrome/Besu uçtan uca kabulü birbirini tamamlar.                                                                                         | [ADR-0008](decisions/ADR-0008-tests-and-evidence.md)                                                          |

## Nasıl kuruldu, hangi sorunlar çözüldü?

1. Önce resmî dokümanlar, master/alt planlar ve ADR'ler hazırlandı. İlk A1–A8 kullanıcı onayından sonra uygulama başladı; son EVM tercihi London oldu.
2. Init script'i dört ayrı validator kimliği, kurum transaction signer'ları, allowlist/statik peer/genesis yapılandırmasını üretti. Besu storage için dört named volume kullanır; deployment manifest/journal ayrı deployment volume'undadır.
3. Sözleşme gerçek Besu'ya deploy edildi. Constructor başlangıç muhasebesini oluşturur; normal işlemlerde keyfî bakiye üretimi yoktur. Deploy/reuse mevcut genesis/artifact/runtime ile uzlaştırılır; uyuşmazlıkta otomatik reset yapılmaz.
4. API ve dashboard bağlandı. Explorer gerçek RPC verilerini gösterir; kullanıcı işlem gönderir ve receipt bekler. Aynı blokta birden fazla işlem olabilir.
5. Internal-only ağda port yayınının localhost'a ulaşmaması, no-egress koşulu korunarak çözüldü: web'e edge bridge + container içi IPv4/IPv6 OUTPUT filtresi eklendi. Yalnız localhost:8080 yayınlanır; API/Besu internal kalır. Filtre kurulamazsa web açılmaz; bootstrap sonrası NGINX UID101/capability0 çalışır. Host global firewall'u değiştirilmedi. [ADR-0009](decisions/ADR-0009-localhost-web-ingress.md).
6. Boş blok sıklığına itiraz sonrası mevcut zincir silinmeden config transition ile boş blok beklemesi 86400 saniye yapıldı; işlemli blok periyodu 2 saniye kaldı. İşlemden önce boş blok gerekmez. Bu tam kapatma değildir; 24 saat soak testi yapılmadı. Eski zincirin transition yüksekliği yeni genesis'e kopyalanmaz. [ADR-0010](decisions/ADR-0010-empty-block-delay.md).
7. `/explorer` Block Observer ve ardından Blockscout örneğiyle source/ABI/bytecode paneli eklendi. Kaynaklar build çıktısından, runtime kodu gerçek ağdan alınır; creation ve immutable uygulanmış tam runtime eşleşmeden doğrulanmış gösterilmez. [ADR-0011](decisions/ADR-0011-block-observer.md), [ADR-0012](decisions/ADR-0012-contract-source-inspector.md).
8. 2026-12-02 tarihinde kullanıcı veri kaybı kapsamına ayrıca “olur” onayı verdi. Servisler durdurularak beş volume, metadata/anahtarlar ve eski test kanıtları `.local/backups/pre-reset-20261202T182122Z/` altında yedeklendi; arşivler tamamen okunup SHA-256 ile doğrulandı. Reset confirmation dalı exit0 ile çalıştı; yeni kimlikler ve genesis ile demo 50000 kuruş/sıfır geçişte açıldı. `.env` korundu. Template baştan 86400 saniye bekler, eski transition taşınmaz. Geri yükleme testi yapılmadı. [ADR-0013](decisions/ADR-0013-approved-chain-reset.md).

## İş kuralları ve blok inceleme sınırları

`Geçiş Yap` zincir dışı taslaktır. Sonra `REGISTERED → COLLECTED → DISTRIBUTED → SETTLED`: kayıt/alındı onayı ilgili operatöre, tahsilat/dağıtım PTT'ye aittir. Tahsilatta müşteri → pending; dağıtımda pending → operatör neti + PTT komisyonu. Son onay yeni para hareketi yapmaz. Değerler integer kuruş, komisyon 200 bps ve aşağı yuvarlamadır; toplam korunur. Çift kayıt/tahsilat/dağıtım/mutabakat ve başka operatörün işlemini sahiplenme reddedilir.

Yeni demo: Ayşe 50000; KGM 10000 = 9800 + 200; Otoyol 25000 = 24500 + 500. Final Ayşe/KGM/Otoyol/ERG/PTT: **15000/9800/24500/0/700 kuruş**, pending 0. Bu beklenen test sonucudur; canlı kullanıcı defterinin bugünkü bakiyesi değildir. Demo isimleri off-chain, müşteri/geçiş kimlikleri sentetiktir.

Observer numara/hash ile blok, parent/hash/root, transaction, receipt, gas, calldata ve event inceletir. Kaynak kod her blokta tekrar tutulmaz: deploy transaction creation code taşır; sonraki çağrılar hedef/calldata taşır. Merkle Patricia trie root'larını Besu üretir; root gösterimi inclusion proof ürettiğimiz anlamına gelmez. Kod paneli güncel gözlem bloğunu gösterir; eski seçili bloğun historical state'ini okuduğu iddia edilmez. [Kullanım](user-guide/block-observer.md).

## Yeni oturumda nereden devam edilir?

- **Tamamlanan kapsam:** M0–M6, boş blok gecikmesi, Observer ve kaynak paneli. Son uygulama kabulü 2026-11-28: 17 contract + 21 API + 22 web = 60 unit; gerçek Besu integration/Chrome HGS-explorer-source/restart/runtime/no-egress kabulü. 65 requirement/15 zorunlu rapor kaynak kapısı geçti. O günün raporları bugünkü canlı sağlık kanıtı değildir. [Son kabul raporu](testing/evidence/contract-source-verification.json).
- **Son iş:** açık kullanıcı onayıyla yedek/reset ve yeni ağın doğrulanması; son test kapsamı ve sonuç [progress](progress.md) başındadır. Önceki 9000 üzeri yükseklikler ve sözleşme adresleri eski zincire aittir.
- **Açık talep:** taze zincir/reset uygulandı; Observer/source paneli de tamamlandı. Sonraki her reset yine somut kayıp kapsamına ayrıca onay gerektirir; bu oturumun onayı tekrar kullanılmaz. `npm run reset` confirmation olmadan hâlâ dry run'dır. [Reset rehberi](user-guide/reset.md), [ek plan](plans/07-explorer-and-fresh-chain.md).
- **Sınırlar:** production auth/gerçek para yok; tek host; ARM64 ortamında doğrulandı. Durdurulmuş ağın yerel yedeği ve arşiv bütünlüğü kontrol edildi; geri yükleme testi, bağımsız güvenlik/OS image taraması ve 24 saat soak yapılmadı. Eski npm audit bulguları güncel tarama sayılmaz. [Riskler](risks.md).
- **Korunacak durum:** dört Besu volume + deployment volume + `.local/network` + `.local/secrets` + anahtar içeren `.local/backups`. Private key/.env içeriklerini yazdırmayın. Eski ayrı permission fixture'ı yeni genesis ile kullanılmaz; yeni test için ayrı fixture oluşturuldu. Testler kullanıcı demo bakiyesini başlangıca döndürmez; E2E ayrı instance kullanıp önceki instance'a döner.

Önce `docker compose ps` ve gerekiyorsa `curl --fail http://127.0.0.1:8080/api/ready` ile salt okunur kontrol yapın. Mevcut adres, chainId, bakiyeler ve history'yi API/RPC/manifest'ten doğrulayın. Bu incelemede workspace Git repository değildi; sonraki oturumda tekrar kontrol edin. İlk edinim ile mevcut sistemi devam ettirme farklı işlemlerdir; sırf yeni oturum açıldı diye init/build/deploy/test çalıştırmayın. [Kurulum ve offline koşulları](user-guide/local-setup.md).

Mevcut container'lar durdurulmuşsa normal devam `docker compose start`; kaynak/image değiştiyse kurulum rehberini izleyin. API yeniden oluşturulursa web'i restart edin: NGINX/filtre literal API IP kullanır. Normal restart veri silmez. Test komutları [AGENTS.md](../AGENTS.md) içindedir; integration/E2E/quorum testleri işlem veya geçici kesinti oluşturduğundan sıradan sağlık kontrolü değildir.

## Kaynak haritası ve devri güncel tutma

| Değişiklik alanı                  | Başlangıç noktası                                                                                                                                                                             |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Muhasebe/yetki/state machine      | [HGSSettlement.sol](../blockchain/contracts/HGSSettlement.sol), [sözleşme planı](plans/02-smart-contracts.md)                                                                                 |
| Ağ/genesis/peering                | [init-network.mjs](../scripts/init-network.mjs), [QBFT template](../infrastructure/besu/qbft-template.json), [ağ planı](plans/01-blockchain-network.md)                                       |
| API/signer/state/explorer         | [server.ts](../apps/api/src/server.ts), [gateway.ts](../apps/api/src/gateway.ts), [API planı](plans/03-backend-api.md)                                                                        |
| Simulator / Observer / kod paneli | [App.tsx](../apps/web/src/App.tsx), [BlockObserver.tsx](../apps/web/src/BlockObserver.tsx), [ContractInspector.tsx](../apps/web/src/ContractInspector.tsx), [web planı](plans/04-frontend.md) |
| Source/bytecode eşleştirme        | [export-contract.mjs](../scripts/export-contract.mjs), [contract-inspection.ts](../apps/api/src/contract-inspection.ts)                                                                       |
| Container/ağ/volume               | [compose.yaml](../compose.yaml), [Docker dosyaları](../infrastructure/docker/), [altyapı planı](plans/05-infrastructure.md)                                                                   |
| Test/kanıt/izlenebilirlik         | [test planı](plans/06-testing.md), [evidence.mjs](../scripts/evidence.mjs), [traceability](traceability.md)                                                                                   |

Her anlamlı değişiklikte plan/ADR, progress ve traceability güncellenir; mimari/kurulum/onay veya açık iş değiştiyse bu özet de güncellenir. Geçmiş kayıtları bugünkü durum gibi okumayın; yeni tarihli kayıt ve açıkça onun yerini alan onay esas alınır. `npm run verify:plan -- --full` belge/link/artifact/ADR ve kaynak hash'ine bağlı mevcut raporları denetler; canlı testleri yeniden çalıştırmaz.
