# Test ve doğrulama sonuçları

## ADR-0016 HGS yükleme — 2026-12-22

Son kaynak 74 unit (19 contract/28 API/27 web), typecheck ve build geçti. Ayrı gerçek Besu sözleşmesinde Chrome iki test 41,3 saniye geçti. [Bakiye yükleme kanıtı](evidence/balance-top-up.json): sıfır bakiyeli müşteri 12550 kuruş yükledi, 10000 kuruş geçişi tamamladı, 2550 kuruş müşteri bakiyesi kaldı. PTT dışı kurum ve değişik tutarla tekrar reddedildi, aynı yükleme kimliği aynı hash döndürdü. Footer/favicon ve gözlemci gerçek çağrı/event doğrulandı. [Canlı migrasyon](evidence/top-up-migration.json): mevcut legacy defterden yeni V2 sözleşmesine üç geçiş, tüm muhasebe ve geçmiş taşındı, iki kaynak da verified. Testler aktif demo hesabına bakiye yüklemedi. İlk tarayıcı koşusunda form etiketinin test seçicisi zaman aşımına uğradı, son koşu iki testi geçti.

Eski API integration, V2 deploy journal recovery, runtime, restart sonrası egress, format ve plan yapısı da geçti. Bu değişiklik kapsamında tam verify:all yeniden çalıştırılmadı. Aşağıdaki daha eski ağ ve smoke raporları kendi tarih ve sourceHash'lerine aittir.

## ADR-0015 sekmeli alanlar ve üç işlem — 2026-12-03 — final kabul

[Final rapor](evidence/tabbed-layout-verification.json). Son kaynakla 72 unit (17 contract/28 API/27 web), typecheck/build/format geçti. Korunan sözleşmenin legacy fonksiyonları contract testlerinde kalır; normal API yalnız üç action sunar, confirm HTTP 404 ve gateway action 410 verir. Ayrı api-three-step gerçek Besu integration üç işlem, dağıtımda tamamlanma, aynı hash'li tekrar, sıfır bloklu hatalı istekler, source ve restart ile geçti.

Son Chrome 1 test/31.3 saniye: iki geçiş/6 business transaction, dağıtım sonrası dördüncü işlem yok; sekme klavyesi; taslak ve bekleyen gerçek API cevabı boyunca sekme değişimi; ilk ekran ana eylemi (1366x768); 1440x900/390px/320px; salt okunur kanıt indirme; observer/source ve back-forward/reload; restart muhasebe/geçmiş kalıcılığı. Bekleyen istek testi gerçek cevabı sekme değişimine kadar bekletir, veri mock etmez; observer hata testi yalnız açıkça belirlenmiş negatif isteği intercept eder. Browser-back taslak dönüşü unit testi de geçti. İlk 30 saniyelik Chrome koşusu son test/kontrast düzeltmelerinden önceydi.

Görüntüler incelendi. Dashboard desktop 943px (önceki 2796), mobil 1545px (3972); observer JSON 1552/1694px (3200/4337), sözleşme kodu desktop 1504px (3934). Sayılar belirli görüntüleme durumlarına aittir. Tam WCAG sertifikasyonu veya her durumda sıfır kaydırma iddiası yoktur.

Runtime/key/bundle/localhost ve web restart sonrası IPv4/IPv6/DNS no-egress, nginx yetkisiyle firewall değiştirme reddi ve fail-closed geçti. Demo sözleşme kimliği/muhasebe/geçişleri başlangıç snapshot'ıyla birebir korundu. Son 12 saniye idle yükseklik sabit; 24 saat soak değildir. Solidity/genesis değişmedi ve reset yapılmadı; ayrı test işlemleri zincirde kalır. Toplu verify:all yeniden koşulmadı; değişmeyen ağ/contract/deploy raporları kendi tarih/sourceHash kapsamlarında korundu.

## Araç/plaka geliştirmesi — 2026-12-03 — son kabul

[Final araç akışı raporu](evidence/vehicle-flow-verification.json). Son kaynakla 17 sözleşme + 26 API + 25 web = 68 birim test/typecheck/build geçti. API negatifleri: yetersiz bakiye ve kimlik/etiket çelişkisinde sıfır broadcast; zincirdeki tahsil edilmemiş taahhütler; farklı operatörlerin eşzamanlı taleplerinde aynı bakiyenin tekrar kullanılamaması; plaka zorunluluğu. Web negatifleri: yetersiz bakiye/etiket çelişkisinde taslak ve POST olmaması; receipt bekleme/onay görsellerinin ayrılması.

Gerçek Besu API integration geçti: ayrı api-integration sözleşmesinde yetersiz bakiye, etiket/plaka/kişi ve güzergâh hataları block height/geçişleri değiştirmedi. Dört aşama, tekrar istekte aynı hash, muhasebe, API restart ve source doğrulaması korundu.

Chrome son kabul 1 test/31.2 saniye: ayrı e2e instance'ında önce yetersiz bakiye/çelişki retleriyle sıfır yeni blok; ardından iki manuel geçiş/8 business transaction; %2 komisyon ve toplam eşitliği; her aşamada receipt temelli görsel onay; JSON download içeriği ve download sonrası sabit height; desktop/mobile screenshot incelemesi; mobil overflow yok; reduced motion; observer/source ve altı servisin restart kalıcılığı. İlk 32.2 saniyelik koşu sonrası görsel kontrolde mobil tablo düzeni düzeltildi ve son kaynakla tekrar doğrulandı.

Runtime/anahtar/bundle/localhost izolasyonu ve web restart sonrası IPv4/IPv6/DNS dış erişim reddi, yetkisiz firewall değişiminin reddi, fail-closed fixture geçti. Deploy reuse/journal testi ayrı instance'da demo'ya dokunmadan geçti. Geliştirme öncesi demo contract/muhasebe/geçişleri birebir korundu; ayrı E2E sonunda demo restore edildi. 12 saniyelik son runtime idle gözleminde height sabit kaldı. Bu 24 saat soak değildir. Toplu verify:all tekrar koşulmadı; değişmeyen ağ/sözleşme raporları kendi tarih ve kaynak hash'leriyle korunur.

## 2026-12-02 — Onaylı yeni zincir

[ADR-0013](../decisions/ADR-0013-approved-chain-reset.md) kapsamında yedek sonrası destructive reset exit0; arşivler tamamen okunup SHA-256 ile doğrulandı. Geri yükleme testi yapılmadı. [chain-reset.json](evidence/chain-reset.json) yeni genesis, onay, yedek, demo ve 15 raporun tarih/sourceHash bilgisini kaydeder.

Yeni zincirde 12 canlı rapor tekrar PASS: network, empty-blocks (12+12 saniye; 24 saat soak değil), network-operations (3/4 ilerleme, 2/4 duruş, restart/receipt), permissioning, contract-smoke, api-integration, deployment, e2e, observer, contract-inspector, runtime, egress. Chrome 1 test/29.3 saniye; ayrı test sözleşmesinde iki geçiş/8 transaction, kaynak/import/ABI/runtime, numara/hash/URL/mobile ve restart kontrolleri geçti. Demo test sonunda aynı yeni contract'ta 50000 kuruş ve sıfır geçişle korundu; altı servis healthy. `.env` yedekle birebir eşit. 3 unit raporu kaynakları değişmediği ve hash'leri eşleştiği için korundu; tekrar çalıştırılmış sayılmaz. Toplu `verify:all` çalıştırılmadı.

İlk permissioning denemesi yeni fixture'ın yardımcı RPC adresi eski kaldığı için DNS hatası verdi. Fixture durduruldu; aynı assertion'lar yeni endpoint ile tekrar geçince rapor yenilendi. Ana/yardımcı betik yalnız fixture adı/volume/dizin/IP/endpoint için tek seferlik uyarlandı, repo kaynakları değiştirilmedi. Eski fixture/container/volume/kimlik silinmedi. Varsayılan permissioning komutu eski fixture ile farklı genesis'te durur; yeni fixture bilgisi güncel raporda bulunur. Eski tarihli aggregate raporlar bu yeni zincirin kabulü değildir. `npm run verify:plan -- --full` exit0: 65 gereksinim, 15 rapor/sourceHash, yerel link/artifact ve Accepted ADR kapısı geçti.

## 2026-12-02 — Kalıcı bağlam belgeleri

Yalnız dokümantasyon değişti. `npm run verify:plan -- --full` exit0: 65 requirement, 15 zorunlu başarılı raporun mevcut sourceHash eşleşmesi, artifact/link ve ADR kapısı geçti. Üst AGENTS → proje AGENTS → [kalıcı bağlam](../project-context.md) okuma zinciri ve AGENTS/README/bağlam içindeki 73 yerel bağlantı ayrıca salt okunur denetlendi. Değişen sekiz Markdown dosyasında Prettier kontrolü exit0. Uygulama kodu/anahtar/chain/container değişmedi; contract/API/browser veya canlı ağ testleri yeniden çalıştırılmadı. Bu sonuç belge bütünlüğü ve mevcut kanıt uyumudur; bugünkü runtime sağlığı iddiası değildir.

## 2026-11-28 — ADR-0012 Contract source inspector

Son kabul: [contract-source-verification.json](evidence/contract-source-verification.json). 15 required rapor PASS/CURRENT; full plan kapısı65 gereksinimle exit0. Son Chrome koşusu **24.6 saniye,1 test Pass**, instance `e2e-20261128185700`; code paneli dahil iki geçiş/8 tx ve restart kalıcılığı. Kaynak görünümü9099 işlem bloğundan açıldı; deployment9098, bytecode gözlem bloğu9106. Runtime key/UID/port/izolasyon ve no-egress/fail-closed tekrar geçti. Mevcut kullanıcı HGS contract'ı da ayrıca VERIFIED döndü; finansal/geçiş snapshot'ı geliştirme öncesiyle eşit, demo40000 kuruş/1 passage,6 healthy servis. Zincir/kimlik/veri silinmedi. Değişmeyen network/smoke/deployment kanıtları güncel kaynak hash'iyle korundu; full verify:all koşulmadı.

İlk gerçek Chrome koşusu26.6 saniyede geçti; contract source/import/ABI/runtime/compiler/reload/mobile ve iki HGS geçişi/8 transaction/restart doğrulandı. Desktop görüntüsü incelendi. Mobil full-page capture uzun sayfayı tekrar eden raster artefaktı üretti; ayrı yeni Chrome oturumunda DOM'da tek header/inspector ve390px overflow'suz viewport doğrulandı, kaynak kod viewport görüntüsü doğru görüldü. Kalıcı test ekran kaydı bu yüzden source paneline scroll edilerek viewport capture kullanacak şekilde düzeltildi; uygulama kaynak kodu değişmedi. Son test fingerprint'iyle image/browser/runtime/egress raporları yenilenir; ilk koşu final hash diye kullanılmaz.

`verify:unit` son koşusu exit0:17 contract/21 API/22 web =60 test; derlemeler geçti. `export-contract.mjs` aynı Hardhat input'unu solc0.8.39 ile yeniden derleyerek creation/runtime artifact eşleşmesini doğruladı. API testleri gerçek public Besu snapshot'ı, source mutation, receipt adres uyuşmazlığı, manifest hash'i de değiştirilmiş immutable bytecode müdahalesinde ret, unknown contract ve normal account ayrımını kapsar. İlk web build'i testteki RTL `exact` seçeneği nedeniyle başarısız oldu; seçenek düzeltildi, son build/test geçti. Format sonrası22 web testi/build ayrıca yenilendi.

Gerçek API integration exit0: mevcut ayrı `api-integration` deployment'ı korundu; kaynak, creation ve immutable dahil runtime eşleşmesi VERIFIED, gözlem bloğundaki RPC code birebir eşit ve PTT normal hesabı404 kontrol edildi. Chrome source/import/ABI/code/compiler/direct URL/mobile ve HGS/restart kabulü yürütülüyor; tamamlanmadan final kanıt sayılmaz.

## 2026-11-28 — ADR-0011 Block Observer

Final kabul: [observer-verification.json](evidence/observer-verification.json). 14 required rapor PASS ve CURRENT; `verify:plan --full` exit0/64 requirement. Runtime key/UID/port/isolation ve no-egress/fail-closed yeniden geçti. Güncel `/explorer` HTTP200, altı servis healthy. Canlı kullanıcı demo'su geliştirme öncesindeki40000 kuruş/1 passage ile aynı instance/contract'ta korundu; reset yapılmadı. Bu ekin tamamlandığına ilişkin güncel kayıt budur; aşağıdaki ilk koşu/sürüyor ifadeleri tarihseldir.

Son CSS/kontrast kaynağıyla tekrar: frontend build ve19 test exit0; imajlar yeni fingerprint ile build edildi. Browser testinin son koşusu **23.1 saniye, 1 test Pass**; instance `e2e-20261128114107`. Observer 9081 numaralı gerçek blok üzerinde kontrol edildi; 8 business transaction ile final15000/9800/24500/0/700 kuruş ve restart kalıcılığı tekrar doğrulandı. `observer.json` ve `e2e.json` aynı güncel e2e hash'ine bağlıdır. İlk 23.9 saniyelik koşu tarihsel kaldı. Uygulama kodu değişmeyen network/contract smoke/deployment suite'leri bu ek için tekrar çalıştırılmadı; mevcut kaynak hash'li kanıtları korunur. Toplu `verify:all` bu değişiklikte çalıştırılmış sayılmaz.

İlk doğrulama: `npm run verify:unit` exit0; 17 contract, 15 API ve19 frontend testi; TypeScript ve Vite production build geçti. API testleri gerçek RPC alanlarının DTO'ya aktarımı, numara/hash routing, malformed/unknown ABI ve yabancı hedefte decode uydurmama, 400/404/503 ayrımını kapsar. Frontend testleri doğrudan hash URL, roots/header, calldata görünümü, invalid/404/RPC hata/retry, parent/genesis/tip, popstate ve yavaş eski yanıtın yeni seçimi ezmemesini kontrol eder.

Gerçek Besu API integration exit0: eski `api-integration` sözleşmesi korunarak dört historical işlemin root/gas/input değerleri doğrudan RPC ile karşılaştırıldı; numara/hash aynı DTO'yu verdi. Yeni E2E instance'ında gerçek Chrome browser ilk koşusu 23.9 saniyede geçti; iki HGS geçişi/8 işlem, observer araması/direct URL/tx reload/back-forward/root/call/mobile/genesis/404 ve explicit 503 retry denendi. Başarılı blockchain verileri gerçek Besu'dan geldi; yalnız hata-state isteği browser route interception ile kontrollü503 döndürdü. Servis restart sonrası test bakiyeleri ve hash'ler korundu; kullanıcı demo instance'ına geri dönüldü.

Desktop/mobile screenshot'ları incelendi; blok listesi numaralarının kontrastı, sayfalama düğmesi zemini ve observer yazı boyutları iyileştirildi. Bu CSS değişikliğinden sonra frontend19 test/build ve imaj/browser kabulü güncel kaynakla tekrarlanır. Eski kaynak hash'li ilk koşu final kanıt olarak kullanılmaz. Güncel sonuç dosyaları aşağıdaki tarihsel raporlardan ayrı değerlendirilir.

## 2026-11-27 — ADR-0010 ek doğrulaması

Ek kapsamın son kabulü: [block-timing-verification.json](evidence/block-timing-verification.json). Güncel tooling imajıyla 13 zorunlu rapor PASS/CURRENT; `verify:plan --full` exit0 ve 63 requirement. Son idle testinde 9068 yüksekliği sabit kaldı; işlem doğrudan 9069'a alındı; ardından tekrar sabit kaldı. Normal restart/genesis/receipt korunması, node/account izinleri, browser iki geçiş ve runtime/no-egress geçti. Toplu `verify:all` bu değişiklikte yeniden çalıştırılmadı; değişmeyen unit/contract/API/deployment kaynaklarının önceki güncel hash kanıtları korundu.

Güncel default demo 40000 kuruş ve bir SETTLED KGM geçişi içeriyor; bu geçiş 6821/6830/6834/6877 bloklarında, 9049 transition'ından önce tamamlanmış. KGM9800/PTT200/pending0/toplam50000 kuruş. Önceki 50000 kuruş/0 passage teslim kaydı tarihsel durumdur; bu değişiklik için o başlangıç beklentisiyle yapılan salt okunur assertion başarısız oldu. Güncel kullanıcı defteri ve geçmişi değiştirilmedi. E2E ayrı sözleşmede çalıştı; default demo instance'ına dönüş bakiye resetlemesi değildir.

Son belge/kanıt denetiminde iki kontrol hatası görüldü: Markdown tablo hizalamasındaki boşluklar nedeniyle requirement parser 0 satır buldu; parser whitespace kabul edecek şekilde düzeltildi ve 63 benzersiz ID kontrolü korundu. Ayrıca tooling imajındaki eski genesis template'i ile host template'i farklı sourceHash üretti; full gate eski kanıtı doğru şekilde reddetti. Yerel imajlar güncel kaynakla yeniden build edildi; ağ/operasyon/izin/idle raporları güncel imajla sırayla yeniden üretildi. Sözleşme/API/web runtime kaynakları değişmedi. Bu başarısız kapılar başarılı test diye sunulmaz.

24 saatlik empty-block delay mevcut ağda transition 9049 ile uygulandı. Genesis hash ve kalıcı veri korundu; `init-network.mjs` mevcut yapılandırmayı kabul etti. `verify-empty-blocks.mjs` izole tekrarında exit0: 9050 yüksekliği 12 saniye sabit; gerçek işlem doğrudan 9051'e alınmış; sonra tekrar 12 saniye sabit. 24 saatlik soak çalıştırılmadı. İlk denemede idle testi sürerken başka network testini başlatmam nedeniyle ikinci test gerçek işlem gönderdi ve post-idle assertion başarısız oldu. Bu koşu Pass sayılmadı; diğer işlem gönderen testler bitince idle testi tek başına yeniden koşuldu ve geçti. Bu bir Besu hatası değildi; testleri ardışık çalıştırma gereği plana işlendi.

Ek doğrulama sonuçları: `verify-network.mjs` exit0; dört validator/peer3/ortak hash/native0/gasPrice0/outsider ret. `verify-operations.mjs` exit0: 3/4 ile 9051→9052, 2/4 ile pending işlem varken 9052 sabit, recovery 9053, restart ve yeni işlem 9054; eski receipt hash korundu. `verify-permissioning.mjs` exit0: outsider node TCP4 erişimine rağmen peer0, ana node'lar peer3. Retained fixture verisi silinmedi.

`npm run test:e2e:stack` exit0; Chrome158 üzerinde 1 test 22.9 saniyede geçti. Ayrı `e2e-20261127044231` sözleşmesinde sekiz business transaction 9056–9063 bloklarına alındı; final Ayşe15000/KGM9800/Otoyol24500/ERG0/PTT700/pending0/toplam50000 kuruş. Altı servis restart sonrası yükseklik 9063 olarak kaldı; bütün receipt/hash ve bakiyeler korundu. Default demo finally ile geri getirildi. İlk 26 Kasım full-suite kabulü aşağıda tarihsel olarak korunur; bu değişiklikte sözleşme/API/web unit kaynakları değiştirilmedi ve bu suite'ler tekrar çalıştırılmadı.

Güncelleme: **2026-11-26**. Güncel durum aşağıdadır; tarihsel M0/M1 kayıtları daha önceki durumu gösterir. **`npm run verify:all` exit0; bütün required suite ve full plan/sourceHash kapısı geçti.** Kanıtlar aynı kaynak scope/hash ile ilişkilendirilir; komut exit'i ve sourceHash birlikte değerlendirilir.

Port forwarding bağımsız incelemesi: [port-forwarding-review.json](evidence/port-forwarding-review.json). NGINX syntax/listen/source-runtime eşleşmesi ve Compose config hash/port interpolation doğru. Aynı image için Compose dışı internal-only yeni CLI container'da farklı host port18080 de etkinleşmedi. Container iç HTTP200, host curl exit7; sorunun yeniden üretimi doğrulandı, localhost erişimi hâlâ başarısız. Dışa çıkış açılmadı, fixture durduruldu. Bu inceleme uygulama E2E Pass değildir.

| Kontrol / komut                                                   | Sonuç                       | Kanıt / sınır                                                                                                                                                              |
| ----------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify:unit`                                             | Exit 0                      | 17 sözleşme, 12 API, 14 web testi; contract/API/web TypeScript ve Vite production build                                                                                    |
| Hardhat3/Solidity0.8.39 London/OZ5.7.0                            | Pass                        | [contracts-unit.json](evidence/contracts-unit.json), [log](evidence/contracts-unit.log); ikinci funded customer/ERG config genişleme dahil                                 |
| API Node test/Fastify inject                                      | Pass                        | [api-unit.json](evidence/api-unit.json), [log](evidence/api-unit.log); chain/code, signer, schema, duplicate/nonce, timeout/revert                                         |
| Frontend Vitest/RTL                                               | Pass                        | [web-unit.json](evidence/web-unit.json), [log](evidence/web-unit.log); role/state/amount/receipt/draft/loading/config retry/stale snapshot                                 |
| `docker compose run --rm tooling node scripts/verify-network.mjs` | Exit 0                      | [network.json](evidence/network.json); 4 validator, peer3, ortak blockhash, native0/gasPrice0/gasUsed21000; outsider account ret                                           |
| `node scripts/verify-operations.mjs`                              | Exit 0                      | [network-operations.json](evidence/network-operations.json); tek kayıpta ilerleme, iki kayıpta durma, recovery ve receipt korunması                                        |
| `node scripts/verify-permissioning.mjs`                           | Exit 0                      | [permissioning.json](evidence/permissioning.json); dört TCP erişimi, probe0 peer, main3 peer; probe durduruldu, veriler saklandı                                           |
| Contract deploy/write Besu smoke                                  | Exit 0                      | [contract-smoke.json](evidence/contract-smoke.json); ayrı smoke ledger, gerçek dört receipt, native para/token gerekmedi                                                   |
| `docker compose run --rm tooling node tests/integration/api.mjs`  | Exit 0                      | [api-integration.json](evidence/api-integration.json); doğru signer, duplicate aynı hash, cross-op ret, aynı blockTag, gerçek tx/parent, restart                           |
| Deployment reuse + signed journal recovery                        | Exit 0                      | [deployment.json](evidence/deployment.json); yalnız yeni test manifest'i taşındı, aynı hash/adres kurtarıldı, recovery0 yeni transaction; default demo korunur             |
| `npm run lab:build` + Compose up                                  | Exit 0                      | Güncel üç yerel image üretildi; altı permanent service healthy; image label kaynak hash içerir. Localhost yayını hâlâ yok                                                  |
| `npm run verify:audit`                                            | Exit 0, development bulgulu | [dependency-audit.json](evidence/dependency-audit.json): API production0, tüm dev ağaç9 (6 high/3 moderate); npm registry taraması, OS image audit değil                   |
| Runtime privilege/network/secret scan                             | Exit0 / PASS                | [runtime.json](evidence/runtime.json): altı non-root process/read-only healthy servis, API admin key yok, 3997 API dosyası + web bundle/image key scan; localhost8080 açık |
| Web no-egress / fail-closed / restart                             | Exit0 / PASS                | [egress.json](evidence/egress.json); IPv4/IPv6/DNS ret, kernel reject counter artışı, API izinli, UID101/all caps0, missing NET_ADMIN exit4                                |
| UI browser iki geçiş / 8 real transaction                         | Exit0 / PASS                | [e2e.json](evidence/e2e.json); Chrome158.0.8127.37, gerçek Besu sekiz receipt/event/block                                                                                  |
| UI desktop/mobile/reduced-motion                                  | PASS                        | [desktop](evidence/ui-acceptance-desktop.png), [mobile](evidence/ui-acceptance-mobile.png); görsel inceleme + otomatik yatay taşma testi                                   |
| Final ledger 150/98/245/0/7 TL + altı servis restart              | PASS                        | [e2e.json](evidence/e2e.json), sekiz hash/block korunması; default demo restored                                                                                           |
| Browser dış HTTP engeli ile offline runtime kapsamı               | PASS                        | Dış HTTP engelli browser0 external request; API/Besu internal, web kernel OUTPUT deny. Host global internet kesilmedi; cache'siz build/offline acquisition iddiası yok     |
| `npm run reset`                                                   | DRY RUN exit 0              | Hiçbir veri silinmedi; destructive branch çalıştırılmadı                                                                                                                   |
| `verify:plan --network --structure-only`                          | Exit0                       | 62 gereksinim, mandatory docs/artifact, local links ve current network evidence; pending ADR1                                                                              |
| `npm run verify:plan`                                             | Exit0                       | Pending ADR0, zorunlu belgeler/artifact/link/62ID                                                                                                                          |
| `verify:plan --full`                                              | Exit0 / PASS                | Bütün12 required JSON/sourceHash,62 Pass gereksinim, accepted ADR ve artifact/link denetimi                                                                                |

## Düzeltilen hatalar ve test sınırı

İlk network startup'ta read-only allowlist normalization ve noexec tmpfs/JNA hataları görüldü; writable public data kopyası ve exec /tmp ile düzeltildi. Paralel ilk smoke nonce çakışması test akışı seri yapılarak giderildi. İlk Contract.queryFilter argümanı hatalıydı; gerçek getLogs filtresi kullanıldı ve mined işlem tekrarlanmadı. Son başarılı koşular tabloda yer alır.

Yeni UI bağlantı kesintisi testi, yazma butonunun RPC hatasında yanlışlıkla pending etiketi aldığını gösterdi. `disabled` ve `busy` ayrıldı; tekrar koşu 14/14 geçti. Bu component kanıtıdır; henüz browser tasarım veya E2E kabulü değildir.

Playwright Chromium159 download beş DNS denemesinde başarısız oldu; TLS doğrulaması kapatılmadı. Onaylı Playwright resmî channel desteğiyle var olan Chrome158 kullanacak. Docker Desktop web internal-only ağda healthy olmasına rağmen actual port listesi boş/curl connection refused. ADR-0009 çözüm önerisi onaylanmadan uygulanmadı.

`contracts-unit.json` güncel otomatik rapordur; eski `contract-unit.json` tarihsel 16 test özetidir. Eksik veya eski sourceHash `verify:plan --full` ile reddedilir. Npm advisory raporu internet gerektirir; offline runtime doğrulamasıyla karıştırılmaz. Reset gerçek silme veya backup/restore testi yapılmadı.

# Tarihsel test kayıtları

Tarih: 2026-11-25. **Uygulama henüz geliştirilmedi; contract/API/frontend/integration/E2E testleri çalıştırılmadı.** Bu belge compilation veya deployment başarı iddiası içermez.

| Kontrol                                      | Durum                  | Kanıt / sınır                                                                                                                                                                                       |
| -------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Başlangıç dizini ve üst AGENTS.md incelemesi | Gözlendi               | Dizin boş; uygulanabilir dosya bulunmadı                                                                                                                                                            |
| Ortam sürümleri                              | Gözlendi               | environment.md komut çıktısı özeti                                                                                                                                                                  |
| Docker daemon erişimi                        | Gözlendi               | İzinli salt okunur docker info: 29.1.3/aarch64/14 CPU/8216887296 byte                                                                                                                               |
| Host RAM/disk                                | Gözlendi               | sysctl 24 GiB; df yaklaşık 101 GiB boş                                                                                                                                                              |
| Resmî doküman araştırması                    | Yapıldı                | official-sources.md; runtime uyumluluğu doğrulanmış değildir                                                                                                                                        |
| M0 belge varlığı/bağlantı/plan alanları      | Geçti (yalnız doküman) | Ad hoc Python kontrolü, exit 0: 34 Markdown; 18 zorunlu dosya; 6 alt plan alanları; 51 local link; 8 Proposed ADR; 62 Pending requirement; 9 muhasebe satırı toplam 50000 kuruş; 0 uygulama dosyası |
| Contract unit                                | Çalıştırılmadı         | Source/dependency yok                                                                                                                                                                               |
| Backend unit/integration                     | Çalıştırılmadı         | API/Besu deployment yok                                                                                                                                                                             |
| Frontend component                           | Çalıştırılmadı         | UI source yok                                                                                                                                                                                       |
| Actual Besu / zero-fee / quorum              | Çalıştırılmadı         | Network başlatılmadı                                                                                                                                                                                |
| Browser E2E                                  | Çalıştırılmadı         | Playwright onay/kurulum yok                                                                                                                                                                         |
| Persistence / offline runtime                | Çalıştırılmadı         | Compose kurulmadı                                                                                                                                                                                   |
| verify:plan                                  | Henüz uygulanmadı      | M0 ad hoc belge incelemesi kalıcı komutun yerine geçmez                                                                                                                                             |

## Uygulama sonrası kanıt şablonu

Her suite için tarih, command, exit code, exact Node/package/image/compiler sürümleri, source revision/content hash, report path ve sonuç eklenecek. Besu testinde chainId/genesisHash/contract/deploymentBlock/gerçek transaction hash ve receipt ilişkisi kaydedilecek. Restart öncesi/sonrası state karşılaştırılacak. Skipped veya environment yüzünden koşmayan test Pass sayılmayacak. Log ve raporlara private key yazılmayacak.

## M0 statik belge incelemesi

2026-11-25 tarihinde, proje dışına kalıcı script yazmadan Python standard library ile belge kontrolü çalıştırıldı (exit code 0). Zorunlu dosyalar, alt plan başlıkları, relative Markdown link hedefleri, ADR Proposed durumu, unique/ardışık gereksinim listesi ve Pending statüsü, muhasebe tablosu toplamları denetlendi. Son satır `[15000, 0, 9800, 24500, 0, 700, 50000]` kuruş olarak doğrulandı (Ayşe, pending, KGM, Otoyol, ERG, PTT, toplam).

Bu komut `verify:plan` uygulaması değildir; yalnız bu teslimin doküman denetimidir. Ağ/contract/API/web davranışını, dış URL'lerin her zaman erişilebilirliğini veya package peer/runtime uyumunu kanıtlamaz. Uygulama testleri tabloda çalıştırılmadı olarak kalır.

## Kısmi onay güncellemesi belge denetimi

2026-11-25: Kullanıcı yanıtı sonrası yerel Markdown bağlantıları ve docs-only sınırı ad hoc Python kontrolüyle tekrar doğrulandı (exit 0, broken link yok, uygulama dosyası yok). ADR-0001/0004/0005/0006/0007/0008 Accepted; ADR-0002 kullanıcı Istanbul revizyonuyla teknik uyumluluk bekliyor; ADR-0003 Proposed. Önceki sekiz Proposed sonucu ilk M0 tesliminin tarihsel kaydıdır. Uygulama/Besu testleri hâlâ çalıştırılmadı.

## M1 gerçek Besu sonuçları

- `docker compose run --rm tooling node scripts/verify-network.mjs`: exit 0; dört validator/ortak hash, gasPrice 0/native balance 0 gerçek receipt, outsider account ret. Kanıt: evidence/network.json.
- `node scripts/verify-operations.mjs`: exit 0; bir node toleransı, iki node quorum kaybı, recovery ve normal restart persistence. Kanıt: evidence/network-operations.json.
- İlk startup ve paralel smoke koşuları başarısız oldu; mount/native library/writable allowlist ve test error eşlemesi düzeltildi. Başarı kanıtı yalnız son exit-0 koşularıdır.
- `npm audit --omit=dev`: 0 runtime bulgu. Full audit 11 development-chain bulgusu; henüz tamamı giderildiği iddia edilmiyor.
- Yabancı P2P node ret testi henüz koşmadı; contract/API/web/E2E henüz yok.

## M2 doğrulama ve M3 başlangıcı

HGSSettlement.sol onaylı tek contract/AccessControl/fixed signer/lifecycle/kuruş modelini uygular. Hardhat 3.22.0 yerel pinned solc 0.8.39 ile London bytecode üretti; 16 unit test ve TypeScript kontrolü exit 0. Contract source/test hash ve sonuç contract-unit.json içinde. Demo ve smoke ayrı deployment olarak gerçek Besu'ya gasPrice 0/native para almadan deploy edildi. Smoke ledger'da register/collect/distribute/confirm gerçek 4 receipt/event ile doğrulandı (contract-smoke.json); demo 50000 kuruş başlangıcı korunuyor. Tekrar demo deploy komutu aynı manifest/contract'ı kullanır; veri silmez.

İlk event queryFilter çağrısı API biçimi hatası verdi; getLogs address/topics filtresiyle düzeltildi ve mevcut mined işlemler tekrar gönderilmeden kanıt toplandı. Muhasebe/yetki tasarımında sapma yok. M3 öncesi API planı ve ADR-0005 yeniden okundu; doğru signer/receipt/readiness ve explorer endpoint'leri uygulanacak.

## M3 API doğrulaması ve M4 geçişi

API TypeScript build ve 12 isolated Node test/inject testi geçti. Actual Besu entegrasyonu ayrı api-integration ledger'ında dört business transaction, doğru signer.from, duplicate aynı hash, cross-operator ret, aynı blockTag state eşleşmesi, gerçek block-parent ilişkileri ve API restart sonrası idempotency/history ile exit 0 geçti. Kanıt api-unit.json ve api-integration.json. API image prod dependency audit 0; runtime API yalnız dört business key mount eder, admin key yalnız deploy job'dadır. RPC/management proxy yok. Chain/code/route/readiness guard ve bounded pagination uygulanmıştır.

M3 kaynak-plan kontrolü onaylı mimariyle uyumlu. M4 planı/ADR-0006/UI wireframe okundu; React/Vite native CSS/SVG tasarımı uygulanıyor. Sites becerisinin local-only akışı kullanılıyor; cloud registration/publication yok.

## Revize A9 kabul ve giderilen startup hataları

No-egress koşuluyla etkili çözüm yetkilendirildi. Bootstrap DNS dönüş paketi için loopback kuralı, Alpine /bin/setpriv yolu ve root stdout descriptor'ına non-root yeniden açma izin hatası düzeltilerek fail-closed davranışı korundu. NGINX error_log stderr ve access_log off kullanır. Son başarılı egress raporunda localhost/API200, UID101, bütün capability setleri0, DNS/IPv4/IPv6 ret, reject counter artışı ve missing-NET_ADMIN exit4 doğrulandı. İlk başarısız startup denemeleri Pass sayılmadı.

Cua görünür browser host'u erişilemedi; gerçek otomatik browser testi onaylı Playwright/Chrome channel ile çalıştı. Desktop/mobile screenshot'ları doğrudan incelendi; tamamlanmış geçiş caption/timeline metni düzeltilerek son E2E tekrar doğrulandı. Cloud yayın yapılmadı.

## Uzun zincir smoke betiği düzeltmesi

Tam suite ilk koşusunda zincir 5000 bloktan uzun olduğunda contract-smoke `eth_getLogs` tek aralık isteği Besu -32005 ile reddedildi; bu başarısız koşu kaydedildi. API zaten5000 blok chunk kullanıyordu. `scripts/verify-contract.mjs` aynı sınıra uyan aralıklara bölündü; script ayrıca contracts source fingerprint kapsamına eklendi. Para/state/config reset veya RPC limit artırımı yapılmadı. Son başarılı full suite sonucu bu düzeltmeden sonra değerlendirilir.

## Docker health geçişi

İkinci full koşuda tüm functional suite ve browser geçti, fakat E2E finally demo'yu restore edip HTTP readiness200 gördüğünde Docker health flag hâlâ starting idi; runtime checker bu nedenle beklenen healthy koşulunu sağlayamadı. Verify-all akışına altı servisin scheduled healthcheck sonucunu bounded bekleme eklendi. Kontrol gevşetilmedi; healthy koşulu aynen korunur. Son full koşu bu değişiklikle exit0 geçti.

## Son başarılı full koşu

[Final rapor](evidence/final-verification.json): `npm run verify:all` exit0; contracts17/API12/web14 ve gerçek Chrome E2E1 geçti. Network, quorum/restart, permissioning, bounded contract smoke, API integration, deployment recovery, browser, runtime ve egress raporları PASS ve güncel kaynak hash'indedir. E2E ledger'ında sekiz gerçek transaction ve final150/98/245/0/7TL, pending0, toplam500TL doğrulandı. Demo restore edilmiş500TL/0 passage, altı servis healthy. Önceki başarısız denemeler yukarıda tutuldu; yalnız bu son başarılı koşu final kabulüdür.
