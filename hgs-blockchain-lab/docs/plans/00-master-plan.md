# HGS Blockchain Lab ana geliştirme planı

## Bakiye yükleme ve proje kimliği — 2026-12-22

[ADR-0016](../decisions/ADR-0016-balance-top-up.md) ile kullanıcı isteği doğrultusunda PTT imzalı bakiye yükleme, toplam yükleme ile muhasebe korunumu, eski defterin yeni sözleşmeye veri koruyarak geçişi ve arayüz proje kimliği kapsama eklendi. REQ-076–078. Eski zincir geçmişi korunur. Üç adımlı geçiş normal iş akışı sürer. Kabul testleri ve canlı geçiş durumu [progress](../progress.md) kaydında tutulur.

## Onaylı sekmeli çalışma alanları ve üç işlem — 2026-12-03

[ADR-0015](../decisions/ADR-0015-tabbed-workspaces-and-three-actions.md): register/collect/distribute; dağıtım uygulamada terminal, ayrı onay yazısı yok. Mevcut sözleşmenin ham DISTRIBUTED=3 / eski SETTLED=4 alanları değiştirilmez. Dashboard ve gözlemci görev sekmeleri, bağlamsal panel değişimi, erişilebilirlik/reflow ve taslak/bekleyen işlem korunumu. REQ-071–075 ile toplam 75 gereksinim/15 zorunlu rapor. Önceki dört adım/sekiz business transaction kayıtları tarihsel kabullerdir. Tamamlandı: 72 unit, gerçek üç işlemli API/Besu, Chrome iki geçiş/6 işlem/sekme/320px/source/restart ve runtime/egress kabulü. [Final rapor](../testing/evidence/tabbed-layout-verification.json).

## Onaylı araç ve arayüz geliştirmesi — 2026-12-03

[ADR-0014](../decisions/ADR-0014-vehicle-flow-and-feedback.md) kullanıcı tarafından onaylandı. REQ-066–070: plaka/kişi/HGS hesabı eşleştirmesi, ilk zincir kaydından önce bakiye/taahhüt kontrolü, manuel kurum akışını koruyan UI/UX ve receipt temelli animasyonlar, salt okunur kanıt indirme. Banka, hesapsız araç, otomatik ilerletme, kalıcı iş kuyruğu ve replay yoktur. Sözleşme/anahtarlar/geçmiş, 2 saniye işlemli/86400 saniye boş blok ayarı ve ağ izolasyonu korunur. Bu ek önceki tek etkin sürücü kısıtını kaldırır; mevcut sıfır bakiyeli hesaplar olumsuz senaryo için seçilebilir. İlk 65 gereksinim tarihsel kabulü korunur; yeni kaynakla etkilenen raporlar yeniden üretildi. Toplam 70 gereksinim / 15 zorunlu rapor. 68 unit ve gerçek Besu/Chrome/runtime/egress kabulü geçti; [son kabul](../testing/evidence/vehicle-flow-verification.json).

## Kayıtları okuma notu — 2026-12-02

M0–M6 ve sonradan onaylanan ADR-0010/0011/0012 kapsamı tamamlandı. 2026-12-02 kabulünde toplam 65 gereksinim/15 zorunlu rapor vardı; aşağıdaki 62/63/64 sayıları ve ilk teslim bakiyeleri tarihli aşama kayıtlarıdır. Source viewer artık kapsamdadır. 2026-12-02 tarihinde ayrıca kapsamı gösterilip onaylanan yedek/reset [ADR-0013](../decisions/ADR-0013-approved-chain-reset.md) ile uygulandı; sonraki resetler yine ayrı onay gerektirir. Yeni oturum özeti [project-context.md](../project-context.md), son çalışma ve doğrulama kaydı [progress.md](../progress.md) içindedir. Bunlar canlı servis/bakiye doğrulamasının yerine geçmez.

## Onaylı sözleşme kaynak inceleme eki — 2026-11-28

Tamamlandı:60 unit, gerçek Besu API integration, Chrome source/ABI/code/compiler/mobile/reload ve HGS/restart, runtime/no-egress kabulü geçti. 65 requirement/15 required report kaynak kapısı exit0. Final `docs/testing/evidence/contract-source-verification.json`; mevcut kullanıcı defteri korunur, reset yok.

ADR-0012/REQ-065: block→transaction→contract kaynak/ABI/creation-runtime bytecode/compiler incelemesi. Yeni teknoloji/dependency yok. Build sırasında aynı input/solc ile public kaynak bundle oluşturulur; runtime compiler yok. API tam creation ve immutable uygulanmış runtime eşleşmesini doğrular; unknown/mismatch verified değildir. 65 requirement/15 required rapor hedeflenir. Önceki ADR-0011 tesliminde kapsam dışı olan source viewer, kullanıcının bu açık yeni talebiyle kapsama girmiştir. Reset ayrı kalır.

## Onaylı Block Observer eki — 2026-11-28

Bu ek tamamlandı ve doğrulandı:51 unit, gerçek API integration, Chrome observer/HGS/restart ve runtime/egress kabulü. 64 requirement/14 rapor full plan kapısı exit0; final `docs/testing/evidence/observer-verification.json`. Canlı demo ve zincir geçmişi korundu; reset/source-code viewer ayrı kapsamdır.

ADR-0011 ile ayrı `/explorer` sayfası onaylandı; REQ-064 dahil toplam64 gereksinim. Mevcut endpoint genişletilerek numara/hash araması, gerçek header/root verileri, işlem ve bilinen sözleşme input/event incelemesi sağlanır. Yeni router/dependency/servis veya reset yok. API/web unit, gerçek API integration ve browser akışıyla kabul edilir; observer raporu dahil14 required kaynak kanıtı denetlenir.

## Onaylı ek kapsam — 2026-11-27

[ADR-0010](../decisions/ADR-0010-empty-block-delay.md) ile `emptyblockperiodseconds=86400` onaylandı. İşlemli blok periyodu 2 saniye kalır; boş blok önkoşulu yoktur. Mevcut ağ gelecekteki QBFT transition ile geçmişi/volume'ları korunarak güncellenir. Yeni ağ template'i doğrudan 86400 kullanır. REQ-063 eklendi; toplam 63 gereksinim izlenir. Bu değişiklik client fork'u, yeni servis veya reset içermez. Ağ/operasyon/izin ve browser kabulü yeniden doğrulanır. İlk M6 kabulü aşağıda tarihsel olarak tutulur; ek talep testleri tamamlanmadan yeni kabul verilmez.

Güncelleme: 2026-11-26. Sürüm: 0.1. Durum: **A1–A8 onaylı; M1–M3 doğrulandı; M0–M6 tamamlandı. ADR-0009 revize no-egress çözümü ve final kabul doğrulandı.**

Bu belge onaylı kapsamın kaynak belgesidir. A1–A8 Accepted; kullanıcı son yanıtında A2 için London ve A3 için sözleşme/AccessControl tasarımını açıkça onayladı. M0 tamamlandı. Milestone durumu aşağıdaki tabloda ve güncel kanıt kayıtlarında tutulur. [Onay paketi](../decisions/approval-request.md) planın ayrılmaz parçasıdır.

## Amaç ve kapsam

Dört kurum validator'ının gerçek QBFT ağı üzerinde, Ayşe'nin KGM ve Otoyol A.Ş. geçişlerini adım adım işleyen yerel eğitim MVP'si geliştirilecektir. Kullanıcı işlemleri gerçek receipt, block ve event verileriyle inceleyebilecektir. Kod ve teknik adlar İngilizce, iletişim ve belgeler Türkçe olacaktır.

Ayşe 50000 kuruş ile başlar. KGM geçişi 10000 kuruş, komisyon 200, net gelir 9800; Otoyol geçişi 25000 kuruş, komisyon 500, net gelir 24500'dür. Son durum: Ayşe 15000, KGM 9800, Otoyol 24500, ERG 0, PTT 700, dağıtım bekleyen 0; toplam 50000 kuruş. Mehmet ve Zeynep sentetik demo tanımlarıyla 0 bakiye alır; geçişleri ilk senaryoda etkin değildir.

Kapsam: gerçek Besu ağı, tek Solidity sözleşmesi, kurum adresine bağlı yetkiler, adım kontrollü muhasebe, küçük API, Türkçe React dashboard, yerleşik explorer, kalıcı Compose kurulumu, negatif testler, gerçek ağ E2E, yeniden başlatma testi ve kanıta bağlı belgeler.

Kapsam dışı: banka, gerçek TL/kripto transferi, ERC token, public network, PostgreSQL, Redis, message broker, bulut servisleri, MetaMask zorunluluğu, üretim kimlik doğrulaması, proxy upgrade, mikroservisler, gerçek plaka/kimlik verisi, yüksek erişilebilirlik iddiası.

## Onaylı teknoloji ve yapı

Sürüm adaylarının kaynakları ve deneysel doğrulama sınırı [araştırma kaydında](../research/official-sources.md) yer alır. Ana adaylar: Besu 26.11.2, Hardhat 3.22.0, Solidity 0.8.39 (EVM London), OpenZeppelin 5.7.0, ethers 6.17.0, Node 24.22.3 LTS, npm 11.19.1 workspaces, TypeScript 6.0.3, React 19.3.0, Vite 8.3.8, Fastify 5.12.8. Web statik sunucusu NGINX 1.30.8 unprivileged image kullanılır. Bu exact sürümler lockfile/image digest ile kuruldu; derleme, unit test ve gerçek Besu deploy/API entegrasyonu çalıştırıldı. Gerçek Chrome browser kabulü de geçti.

Uygulanan monorepo: `apps/web`, `apps/api`, `blockchain/{contracts,test,scripts}`, `infrastructure/{besu,docker}`, `scripts`, `tests/e2e`, `docs`, `compose.yaml`, `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `.dockerignore`. `blockchain/ignition` ilk MVP'de gerekmiyor: tek sözleşme için Hardhat deployment script'i ve manifest yeterlidir. ABI/deployment manifest'i build çıktısı olarak tüketilir; bağımsız bir shared package başlangıçta eklenmez.

## Mimari

Tarayıcı → localhost web/reverse proxy → tek API → kurum signer'ı → Besu JSON-RPC → dört QBFT validator → HGSSettlement state/events. Zincir iş verisinin tek doğruluk kaynağıdır. Demo isimleri yalnızca sunum konfigürasyonundadır. Zincir dışı geçiş taslağı oturum/localStorage içinde tutulabilir; kaybı zincirde işlem kaybı anlamına gelmez. [Mimari](../architecture/system-architecture.md), [veri modeli](../architecture/data-model.md), [blokzincir akışı](../architecture/blockchain-flow.md).

## Kilometre taşları

| Aşama | Çalışma ve çıktı                                                                                | Bağımlılık                                        | Çıkış kanıtı                                                                                                        | Durum                                                                           |
| ----- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| M0    | Ortam, resmî araştırma, planlar, ADR önerileri, UI ve Compose taslağı                           | Yok                                               | Belgelerin varlığı ve tutarlılık incelemesi; açık kullanıcı onayı                                                   | Tamamlandı                                                                      |
| M1    | Sürüm/peer kontrolü, dört Besu validator, genesis, izinler, sıfır ücret, volume, ağ script'leri | M0 onayı; image/ARM64, London ve kaynak uygunluğu | 4 validator, ilerleyen aynı zincir, sıfır native bakiyeyle gerçek receipt, normal restart'ta aynı genesis ve geçmiş | Tamamlandı; güncel ağ/operasyon/izin kanıtı PASS                                |
| M2    | HGSSettlement, constructor başlangıcı, roller, geçiş, muhasebe, event, unit test                | M1; ADR-0003/0004 onayı                           | Negatif testler ve conservation; aynı bytecode ile Besu deploy smoke                                                | Tamamlandı; 17 unit test ve gerçek Besu smoke                                   |
| M3    | Fastify API, signer dispatch, transaction/receipt, state ve explorer                            | M2                                                | API unit ve gerçek Besu integration raporu                                                                          | Tamamlandı; 12 unit test ve gerçek Besu integration                             |
| M4    | Türkçe simulator ve explorer, animasyon, erişilebilirlik                                        | M3; ADR-0006 UI onayı                             | Component testleri ve browser akışı                                                                                 | Tamamlandı; component/build + gerçek browser kabulü                             |
| M5    | Tam Compose, idempotent deploy, E2E, offline çalıştırma ve persistence                          | M1–M4                                             | İki geçiş, sekiz iş transaction'ı, final hesaplar, restart ve offline run kanıtı                                    | Tamamlandı; localhost/no-egress, E2E, runtime offline kapsamı ve restart kanıtı |
| M6    | README, kurulum/demolar, traceability, risk/limit ve son denetim                                | M5                                                | Definition of Done denetimi, güncel test delilleri                                                                  | Tamamlandı; verify:all exit0, güncel sourceHash ve62 requirement kabulü         |

M1 ağ servisleriyle başladı; M3/M4 API/web aynı onaylı Compose topolojisine eklendi. Kullanıcının no-egress koşuluyla etkili çözüm talimatı sonrası, ek web bridge ve container-içi OUTPUT filtresi revize ADR-0009 kapsamında uygulandı; altı daimi servis korunuyor. İki aşamada da final mimari onayının dışına çıkılmaz.

## Onay ve değişiklik yönetimi

İlk onay sekiz ADR'yi, alt sistem planlarını, muhasebe kurallarını, ana sürümleri, güven sınırını, UI ve Compose tasarımını birlikte kapsamalıdır. Kullanıcının hangi maddeleri kabul ettiği tarih ve konuşma referansıyla ADR'lere işlenir; taslaklar kendiliğinden kabul edilmez. Onaylı kapsam içinde rutin dosya/ad/patch düzeyi ayrıntılar yürütülür; ana sürüm, altyapı bağımlılığı veya davranış değişikliği yeni onaya gider. Sürüm uyumsuzluğu sessiz fallback gerekçesi değildir.

Blockchain verisi silme, volume kaldırma, genesis değiştirme veya reset için ayrıca o anda açık onay gerekir; ilk mimari onayı gelecekteki reset izni değildir. Çalışan zincirde açılış script'i otomatik reset/redeploy yapmaz.

## Sürekli doğrulama

Her milestone başında onaylı ana plan, ADR'ler, repo durumu, bağımlılıklar ve kalan işler incelenir. Sonunda ilgili testler çalıştırılır, kaynak kod planla karşılaştırılır, alt plan/progress/traceability/test-results/risks güncellenir. Sapmalar ve eksikler raporlanır. Geçmemiş test veya olmayan kaynak için Pass yazılmaz.

Önerilen komut ailesi: `verify:plan`, `verify:network`, `test:contracts`, `test:api`, `test:web`, `test:integration`, `test:e2e`, `verify:all`. Komutlar uygulanmıştır; `verify:all` A9 onayı ve güncel hazır image gerektirir. `verify:plan` aşamaya bağlı zorunlu dosyaları, ADR durumlarını, izlenebilirlik referanslarını ve mevcut kaynak sürümüne bağlı test kanıtlarını denetler. Statik belge denetimi işlevsel test yerine geçmez. Çalışmayan/atlanmış integration suite tam doğrulamayı başarısız yapar.

## Definition of Done

Kullanıcı talebindeki tüm DoD maddeleri [izlenebilirlikte](../traceability.md) kanıtla karşılanır: dört validator/QBFT; gerçek ücretsiz iş transaction'ları; on-chain yetki/muhasebe; iki UI senaryosu; doğru 150/98/245/0/7 TL; okunabilir blok/transaction/events; tekrar üretilebilir Compose; normal restart'ta veri; testler; güncel Türkçe belgeler ve açık limitler. Simüle para her ekranda ayırt edilir.

## Teslimatlar, test stratejisi ve mevcut durum

Alt planlar: [ağ](01-blockchain-network.md), [sözleşme](02-smart-contracts.md), [API](03-backend-api.md), [web](04-frontend.md), [altyapı](05-infrastructure.md), [test](06-testing.md). Katman testleri ve gerçek Besu E2E birlikte zorunludur. M0'da uygulama testleri çalıştırılmaz.

## Bilinen konular

Docker'a 7.65 GiB RAM ayrılmıştır; host 24 GiB'dir. Dört JVM düşük yükte çalıştı; kapasite testi yapılmadı. ARM64 image/digest/plugin/TS6 derleme ve runtime uyumu doğrulandı. Browser ve runtime kabulü geçti; son full source gate exit0 ile geçti. API prod advisory0, dev ağaç9 bulgu. Ayrıntılar [risklerde](../risks.md).

## Final kabul kaydı

2026-11-26: `npm run verify:all` exit0. 17 contract+12 API+14 web unit, typecheck/build, gerçek Besu network/quorum/node-account izinleri, uzun history bounded smoke, API integration, deployment journal recovery, Chrome E2E/sekiz transaction, mobil/reduced-motion, altı servis restart persistence, runtime key/privilege/ingress ve no-egress/fail-closed testleri geçti. `verify:plan --full` sourceHash/required artifact/accepted ADR/62 Pass gereksinim kapısı exit0. Final kanıt docs/testing/evidence/final-verification.json; gerçek işlem hash'leri e2e.json. Aktif demo50000 kuruş ve0 passage ile hazır. Bilinen limitler risks.md'de; destructive reset/backup-restore/OS scan yapılmadı.
