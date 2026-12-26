# HGS Blockchain Lab — agent çalışma talimatları

## Yeni oturumda başlangıç

1. [Kalıcı proje bağlamını](docs/project-context.md) okuyun: neden bu sistemi kurduk, teknolojileri neden seçtik, nasıl kuruldu, neler tamamlandı ve hangi işler açık? Ardından `docs/progress.md` dosyasının başındaki en yeni kayıt ve açık işleri okuyun. Eski tarihli teslim sonuçlarını güncel runtime durumu sanmayın.
2. Onaylı kapsam için `docs/plans/00-master-plan.md`, ilgili alt plan ve ilgili `docs/decisions/ADR-*.md` kayıtlarını okuyun. Bütün belgeleri her seferinde baştan okumak gerekmez.
3. `git status` ile mevcut çalışma varsa inceleyin; repository olduğunu varsaymayın. Kullanıcı değişikliklerini koruyun. `rg` ile ilgili kaynakları bulun.
4. Gerektiğinde `docker compose ps`, localhost API ve gerçek RPC üzerinden mevcut durumu salt okunur doğrulayın. Kullanıcı bakiyesini, blok yüksekliğini, sözleşme adresini veya test başarısını eski konuşmadan kopyalamayın.
5. İstenen işin kalan adımlarını ve gerekli mevcut onayları belirleyip onaylı kapsam içinde özerk devam edin.

Bu dosya model hafızası değildir; her oturumun yeniden okuyabileceği proje rehberidir. İlerleme ve karar değişikliklerini aşağıdaki kaynak belgelerde güncelleyin; bu dosyaya büyük konuşma dökümleri veya geçici loglar eklemeyin.

Yeni oturumda geçmiş sohbetin erişilebilir olduğunu varsaymayın. Kullanıcıdan projeyi yeniden anlatmasını istemeden önce bu okuma sırasını izleyin. Kapsamda master plan, karar/onay gerekçesinde ilgili Accepted ADR, uygulama davranışında kaynak kod ve test kanıtı esas alınır. Çelişkide eski kaydı sessizce doğru kabul etmeyin; yeni kullanıcı talimatını ve tarihi kaydederek belgeleri uzlaştırın. Aşağıdaki komut listesi otomatik başlangıç betiği değildir: önce salt okunur kontrol yapın; init/build/deploy ve işlem gönderen testleri yalnız görev gerektiriyorsa çalıştırın.

## Amaç ve dil

Yerelde çalışan üniversite blockchain dersi MVP'si. Dört gerçek Besu validator ve Solidity sözleşmesiyle HGS tahsilat/mutabakatını öğretir. İletişim, belgeler ve kullanıcı metinleri Türkçe; kod ve identifier'lar İngilizcedir. Simüle TL muhasebesi ile gerçek blockchain transaction'ları açıkça ayrılır. Banka, gerçek ödeme, token veya public network entegrasyonu yoktur.

## Onaylı mimari

- Node 24.22.3/npm 11.19.1 workspaces; TypeScript. Exact sürüm kaynağı package.json/package-lock.json ve Compose image digest'leridir; sürümleri kendiliğinden yükseltmeyin.
- Besu 26.11.2, London EVM, chainId 6642026, dört QBFT validator: KGM, PTT, Otoyol, ERG. Hardhat 3 yalnız geliştirme/test/deploy; final ağın yerine geçmez.
- `HGSSettlementV2.sol` (ADR-0016): OpenZeppelin AccessControl, sabit kurum signer eşlemeleri, integer kuruş, %2 komisyon/floor rounding. PTT imzalı `topUpBalance` ayrı gerçek transaction; korunum başlangıç + toplam yüklenen kuruş. Normal geçiş REGISTERED → COLLECTED → DISTRIBUTED (terminal). Eski HGSSettlement, SETTLED/ReceiptConfirmed ve gerçek işlem geçmişi okunur; ayrı confirm yazısı yoktur. V2 geçişi zincir reseti değildir.
- Fastify API + ethers; kurum private key'leri yalnız server-side. Admin key runtime API'ye mount edilmez. UI rol seçimi üretim authentication değildir.
- React/Vite, native CSS/SVG. PostgreSQL, cache, queue veya harici servis yok. Besu kendi kalıcı storage'ını ve named volume'ları kullanır.
- `http://127.0.0.1:8080` yalnız localhost. API/Besu internal ağlarda. Web guarded edge bridge + IPv4/IPv6 OUTPUT filtresi kullanır. Kullanıcı “dışarı şimdilik çıkmasın” dedi; bu koşulu koruyun. ADR-0009'u okumadan ağ izolasyonunu değiştirmeyin.
- ADR-0010: `emptyblockperiodseconds=86400`; işlemli blok periyodu 2 saniye. İşlem geldiğinde önce boş blok gerekmez. Bu tam empty-block disable değildir; 24 saatlik soak testi yapılmış değildir. Eski zincire 9049 transition'ı uygulanmış olması tarihsel bilgidir; reset sonrası bunu yeni zincire taşımayın.
- Validator node key, transaction signer, contract business authorization ve QBFT farklı güven sınırlarıdır. Dört container tek fiziksel host üzerinde bağımsız kurum altyapısı sağlamaz.

## Muhasebe ve veri koruma

Ayşe başlangıç 50000 kuruş. KGM: 10000 brüt, 200 PTT, 9800 net. Otoyol: 25000 brüt, 500 PTT, 24500 net. İki geçiş sonunda 15000/9800/24500/0/700 kuruş; toplam 50000. Bu başlangıç senaryosudur; çalışan demo kullanıcı tarafından değiştirilmiş olabilir. E2E ayrı `e2e-*` sözleşmesinde çalışır; demo instance'ına dönmek defteri sıfırlamak değildir.

Plaka/gerçek kimlik on-chain tutulmaz. Demo isimleri sunum verisidir. Private key veya `.env` değerlerini loglara, belgelere, browser'a, image'a veya Git'e koymayın. `.local/secrets` ve `.local/network` gizli/üretilmiş yerel verilerdir. Init/deploy sırasında mevcut kimlik/geçmişi otomatik ezmeyin.

## Onay sınırları

- ADR-0016 kullanıcı bakiye yükleme, BBG664 proje sahibi alt bilgisi ve favicon talebidir. PTT imzalı simüle TL girişi ve korunum hesabı güncellenmiştir. Önceki immutable sözleşme ve zincirdeki kayıtlar korunur; yeni instance legacy defteri taşır. Banka veya reset onayı değildir.

- ADR-0015 ile kullanıcı üç işlemli akışı ve sekmeli dashboard/gözlemci yerleşimini onayladı. Eski sözleşme/muhasebe korunur; distribute uygulamada terminaldir. Ayrı confirm API/yazı yoktur. Dashboard Geçiş/Geçmiş/Mutabakat; gözlemci Özet/İşlemler/Teknik. Bu karar ADR-0014'ün dört adım tercihinin yerini alır; banka/reset/kalıcı kuyruk onayı değildir.


- ADR-0014 araç/plaka, erken bakiye kontrolü ve UI/UX/animasyon/kanıt indirme kapsamı kullanıcı tarafından 2026-12-03 tarihinde onaylandı. Banka, hesapsız araç, otomatik ilerletme ve kalıcı iş kuyruğu eklenmez. Solidity/geçmiş/anahtarlar ve mevcut blok süreleri korunur.
- İlk A1–A8, revize ADR-0009 ve ADR-0010 kullanıcı tarafından onaylandı. Onaylı kapsamın küçük uygulama ayrıntıları için yeniden izin istemeyin.
- ADR-0011 ile Block Observer kullanıcı tarafından onaylandı ve uygulandı. Bu, zincir reseti veya ayrı source/bytecode viewer onayı değildir; final observer kanıtı `docs/testing/evidence/observer-verification.json` içindedir.
- ADR-0012: kullanıcı sonradan Blockscout örneğiyle source/ABI/bytecode görünümünü açıkça istedi. Yeni onay bu read-only kod panelini kapsar; önceki “source viewer kapsam dışı” kayıtları tarihseldir. Reset hâlâ ayrı onay gerektirir. `scripts/export-contract.mjs` build aşamasında kaynakları tekrar derler; API runtime yalnız public bundle'ı sunar. Tam creation/runtime/immutable eşleşmeden verified göstermeyin.
- Ana teknoloji/sürüm, package manager/monorepo, mimari, konsensüs/topoloji, önemli dependency/servis, contract finans/yetki/key tasarımı, material UI/Compose değişikliği veya kapsam değişimi için ilgili kararı somutlaştırıp kullanıcıya sunun. Onaylı kararı sessiz değiştirmeyin; ADR tutun.
- Kullanıcı başlangıçta destructive reset için **her kullanımda ayrıca açık onay** istedi. Resetin hangi veri/kimlik/volume'ları kaybettireceğini önce somut gösterin; o kapsama açık onay olmadan confirmation flag kullanmayın. Sıradan stop/start/restart veri silmez.
- Mevcut `npm run reset` yalnız dry run'dır. `--confirm=HGS_BLOCKCHAIN_LAB_RESET`, Compose volume'ları ve `.local/network`, `.local/secrets`, `.local/deployment` verilerini siler. Global Docker prune kullanmayın. İlgisiz container/volume'ları silmeyin.
- Yeni kullanıcı talimatı eski proje tercihini açıkça değiştiriyorsa kullanıcının son talimatını esas alın ve kararı belgeleyin. Verilmiş bir onayı unutup tekrar sormayın.

## Komutlar ve doğrulama

Komutlar proje kökünde çalışır. Gerekirse yerel Node için `PATH="$PWD/.local/node-v24.22.3-darwin-arm64/bin:$PATH"` kullanın; global runtime kurmayın/değiştirmeyin.

```sh
npm run init:network
npm run lab:build
npm run lab:up
docker compose ps
npm run verify:unit
npm run verify:network
node scripts/verify-operations.mjs
node scripts/verify-permissioning.mjs
docker compose run --rm --no-deps tooling node scripts/verify-empty-blocks.mjs
npm run test:integration
npm run test:e2e:stack
node scripts/verify-runtime.mjs
node scripts/verify-egress.mjs
npm run verify:plan -- --full
```

- Değişiklikle ilgili anlamlı testleri çalıştırın. Kaynak değişmediğinde bütün suite'leri gereksiz yere tekrarlamayın. Yeni chain/reset sonrası gerçek ağ kanıtlarını yeniden üretin.
- `verify:all` bütün zorunlu suite'leri sırayla çalıştırır. `verify:plan --full` gerçek testin yerine geçmez; şu an 78 gereksinim/16 zorunlu rapor ve sourceHash denetler. Yeni onaylı gereksinimler eklenirse sayıları ve matrisi birlikte güncelleyin.
- `scripts/evidence.mjs` test raporlarını kaynak fingerprint'ine bağlar. Eski hash'li sonucu güncelmiş gibi sunmayın. Tooling image kaynak kopyasını da taşır; infrastructure/template değişiminden sonra gerektiğinde yeniden build edin. İçerideki ve host'taki kaynak aynı olmalıdır.
- Idle-block gözlemini başka işlem gönderen testle paralel koşmayın. Quorum testlerinde ilerleme için pending test transaction gerekir; idle durumda height artmasını beklemeyin.
- `test:e2e:stack` ayrı contract deploy eder, API instance'ını geçici değiştirir, web'i yeniden başlatır, sonunda önceki demo instance'ına döner. Playwright mevcut Chrome channel'ını kullanır. Kullanıcı demo bakiyesini resetlemeyin.
- Web literal API IP kullanır; API yeniden oluşturulunca web restart gerekir. HTTP readiness ile Docker health flag aynı anda hazır olmayabilir; bounded health beklemesi kullanın.
- Test edilmemiş şeyi Pass yazmayın; çalışan gerçek Besu yerine mock kullanmayın. Root değerini göstermek, Merkle inclusion proof doğrulamak değildir.

## Kalıcı bağlamın yerleri

- [docs/project-context.md](docs/project-context.md): amaç, teknoloji gerekçeleri, kurulum akışı, kaynak haritası ve açık işler. Ayrıntılı diyagramlar [high-level-architecture.md](docs/architecture/high-level-architecture.md) içindedir.
- `docs/progress.md`: en yeni durum ve açık işler.
- `docs/plans/00-master-plan.md` ve alt planlar: kapsam ve kabul kriterleri.
- `docs/decisions/`: onaylı kararlar ve açıkça Proposed taslaklar.
- `docs/traceability.md`: requirement → source → test → durum.
- `docs/testing/test-results.md`, `docs/testing/evidence/`: tarih/scope/hash ile gerçek test kanıtı. Tarihsel raporlar mevcut ağın kanıtı sayılmaz.
- `docs/research/official-sources.md`: resmî kaynak/sürüm/erişim kaydı.
- `docs/user-guide/reset.md`: normal restart ve destructive reset farkı.
- `docs/plans/07-explorer-and-fresh-chain.md`: Block Observer ve taze zincir talepleri. Observer ADR-0011, kaynak kodu paneli ADR-0012 ile onaylandı. Reset farklı kapsamdır. Güncel teslim/test durumunu plan/progress/ADR'den okuyun.

Her anlamlı milestone sonunda kaynak-plan uyumunu, testleri ve belgeleri birlikte güncelleyin. Yeni oturumun başlayacağı açık işleri `docs/progress.md` başında bırakın. Amaç, teknoloji, kurulum, onay veya tamamlanan kapsam değiştiyse `docs/project-context.md` özetini de güncelleyin; geçici blok/bakiye/servis değerlerini kalıcı gerçek gibi yazmayın.
