# Yerel kurulum ve işletim

Güncelleme: 2026-12-02 (belge bağlamı ve gereksinim sayısı). Kurulum/runtime kabul kayıtları 2026-11-26, Observer/kod paneli son kabulü 2026-11-28 tarihlidir; mevcut servis sağlığı yeniden kontrol edilmelidir. Teknoloji gerekçeleri ve kurulum geçmişi [kalıcı bağlamda](../project-context.md) özetlenir. Localhost erişimi revize [ADR-0009](../decisions/ADR-0009-localhost-web-ingress.md) ile açıldı; dış bağlantılar container-içi filtreyle kapalı tutulur. Normal Compose dosyası çözümü içerir, ayrı override gerekmez. Chrome browser kabulü ve `verify:all` exit0 ile tamamlandı.

## Ön koşullar

- macOS Apple Silicon / ARM64 üzerinde doğrulandı. Node 24.22.3 LTS + npm 11.19.1; exact paketler root lockfile'da. Windows/Linux veya x86 image'ları test edilmedi. Node/NGINX digest'leri ARM64 platform manifest'idir.
- Docker Desktop açık; Engine 29.1.3, Compose 2.40.3 kullanıldı. Host 24 GiB, Docker VM 7.65 GiB. Dört Besu node düşük yükte yaklaşık 0.5–0.85 GiB/node gözlendi; 1 GiB heap/1.5 GiB container sınırı genel Besu kapasite önerisi değildir.
- Chain subnet `172.29.166.0/24` ve localhost web portu 8080 boş olmalı. Çakışma varsa mevcut çalışan genesis/enode verisini elle değiştirmeyin; önce mimari değişikliği değerlendirin.
- İlk npm/image edinimi ve build internet gerektirir. Kaynaklar hazırlandıktan sonra runtime dış servis kullanmaz. Browser E2E için mevcut Google Chrome 158.0.8127.37 kullanılır; alternatif Playwright Chromium önceden indirilmelidir.

## İlk edinim

Proje kökünde, `node --version` ve `npm --version` ile exact sürümleri kontrol edin. Bu çalışma alanına indirilen doğrulanmış Node dağıtımı kullanılıyorsa:

```sh
export PATH="$PWD/.local/node-v24.22.3-darwin-arm64/bin:$PATH"
node --version
npm --version
npm ci --ignore-scripts
npm run init:network
npm run lab:build
npm run lab:up
docker compose ps
```

Node dağıtımı `.local` altında yerel kolaylıktır, repository'nin zorunlu parçası değildir. Yeni makinede resmî Node 24.22.3 kurulmalıdır. `init:network` mevcut `.env` yoksa host UID/GID ve WEB_PORT üretir. `.env.example` içindeki 1000/1000 değerlerini macOS'ta körlemesine kopyalamayın. `.local/network` ve `.local/secrets` 0700; private key dosyaları 0600'dür.

Başlatma sırası: storage-init (yalnız volume sahipliği ve eksik public allowlist kopyası) → dört Besu healthcheck → deploy/reuse → API readiness → web. Storage-init geçici root job'dır; altı servisin runtime process'leri non-root'tur. Web ayrıca scoped root filtre bootstrap'ı yapıp UID101/capability0'a düşer. Besu JNA native library için yalnız `/tmp` exec tmpfs gerekir. Allowlist Besu tarafından normalize edildiğinden public kopyası data volume'da writable'dır; source config read-only kalır.

Beklenen hedef URL `http://127.0.0.1:8080`; RPC/P2P/API host portları yoktur. Internal-only port yayını sorunu guarded edge bridge ile çözüldü. Web giriş portu yalnız localhost; web yeni bağlantı olarak sadece API:3000'e ulaşabilir. IPv4/IPv6/DNS dış çıkışı engellenir.

## Normal durdurma ve devam

```sh
npm run lab:stop
docker compose start
# Kaynak/image güncellemesinden sonra:
npm run lab:build
docker compose up -d --no-build --pull never
```

Named volume'lar ve anahtar/config klasörleri korunur. `docker compose down` volume'ları korur fakat container'ları kaldırır; sıradan durdurma için `stop` yeterlidir. `down --volumes`, volume rm/prune ve generated key silme normal işletim komutu değildir. API container yeniden yaratıldığında NGINX'in eski upstream DNS adresini bırakmaması için `docker compose restart web` kullanılır.

Deployment `.local` host klasöründe değil named `deployment` volume'unda tutulur. Mevcut manifest + genesis + artifact + runtime code hash uyuşursa sözleşme korunur. Yeni deploy gönderilmeden signed transaction journal'ı kalıcı yazılır; belirsiz sonuçta aynı hash uzlaştırılır. Default demo manifest'i mevcut zincirde kayıpsa otomatik yeni demo açılmaz. Metadata uyuşmazlığında açılışın durması veri koruma davranışıdır.

ADR-0016 sonrası yeni kurulum V2 deploy eder. Mevcut yerel demo, veri korunarak `demo-v2` instance'ına taşındı; `.env` içindeki `DEMO_INSTANCE=demo-v2` normal açılışta bu sözleşmeyi yeniden seçer. Önceki `demo` manifest'i ve gerçek geçiş receipt'leri korunur. [Geçiş kararı](../decisions/ADR-0016-balance-top-up.md).

## Doğrulama

```sh
npm run verify:unit
npm run verify:network
npm run verify:operations
npm run verify:permissioning
npm run test:integration
npm run test:e2e:stack
npm run verify:runtime
node scripts/verify-egress.mjs --restart
npm run verify:plan -- --network --structure-only  # Yalnız belge/ağ kanıtı denetimi
npm run verify:plan -- --full
# Aynı required suite'leri sırayla:
npm run verify:all
```

Network/operations gerçek ücretsiz transaction ve kesinti/restart testi yapar; işlemler ve history korunur. Permissioning geçici yetkisiz non-validator fixture'ını çalıştırır, sonra durdurur; test container/identity/volume'unu silmez. API integration `api-integration`, contract smoke `smoke` ledger'ını kullanır. Bu testlerin ilk kurulum deployment'ları `verify:all` tarafından oluşturulur; tek başına integration önceden deployment ister.

E2E ayrı `e2e-<timestamp>` sözleşmesi deploy eder, API'yi geçici bu instance'a yönlendirir; finally ile önceki demo instance'ını geri yükler. Test browser profili kullanıcı profilinden bağımsızdır. `PW_CHANNEL=chrome` varsayılandır; bundled Chromium önceden indirilmişse `PW_CHANNEL=chromium` seçilebilir. Test defterleri disk/zincir history'sinde kalır; tekrar test yeni kayıt ekler.

`verify:plan` doküman/link/78 requirement/artifact/ADR denetler; `--full` için 16 zorunlu rapor vardır. `--full` kaynak içerik hash'i güncel başarılı suite raporlarını zorunlu tutar; eski rapor veya yalnız compilation yeterli değildir. Çalışan image'ın kaynak hash'i de E2E öncesi kontrol edilir. Bir test başarısızsa rapor dosyasının eski PASS kopyası tek başına başarı değildir; komut exit'i ve sourceHash birlikte değerlendirilir.

## İnternetsiz çalışma sınırı

Önceden edinilmiş Besu/Node/NGINX image'ları, build edilmiş üç uygulama image'ı, generated keys/genesis ve persistent volume'lar gerekir. Runtime için `docker compose up -d --no-build --pull never` kullanılabilir. `lab:build`, `npm ci`, browser indirme ve `verify:audit` ilk edinim/güncelleme adımlarıdır; offline çalışma testi değildir. Host'u küresel olarak internetten ayırma yapılmadı. API/Besu internal ağda; web namespace OUTPUT deny-by-default ve DNS reject kuralı uygular. Browser dış HTTP engeli ayrıca E2E kapsamındadır. Egress/restart kernel probe kanıtı egress.json; browser kabulü ayrı e2e.json ile değerlendirilir.

## Sorun giderme

`docker compose ps`, `docker compose logs --tail=100 api`, `docker compose logs --tail=100 besu-ptt` ile sağlık ve hata türünü inceleyin. Anahtar dosyalarını veya tam secret klasörünü paylaşmayın. Yanlış chain/genesis/code/tarife durumunda API 503 verir. Pending işlemde tekrar yeni passage ID üretmeyin; aynı kayıt/history ve nonce sonucunu bekleyin. Docker bellek/disk sıkışması otomatik veri silerek çözülmez.

## Korunacak veriler

Dört `*-data` named volume, `deployment` volume, `.local/network`, `.local/secrets` birlikte korunmalıdır. Çalışan native DB klasörünü gelişigüzel kopyalamak tutarlı backup garantisi vermez. 2026-12-02 onaylı resetinden önce servisler durdurularak yerel yedek alındı ve arşivlerin tamamı okunup SHA-256 ile doğrulandı; geri yükleme testi yapılmadı. Anahtar içeren `.local/backups` da korunmalıdır. Otomatik backup/restore akışı yoktur; normal restart persistence testinden ayrı konudur. Secret'ler at-rest şifreli değildir. [Reset ve veri kaybı](reset.md).

## Web bootstrap ve ağ filtresi

Web container başlangıçta root ve yalnız dört scoped capability ile filter kurar; NGINX açılırken UID/GID101 ve tüm capability0'a düşer. `docker inspect` Config.User=root göstermesi runtime root olduğu anlamına gelmez; verify:runtime /proc/1/status okur. Filtre/capability düşürme başarısızsa web açılmaz. Docker Engine bu container için NET_ADMIN ve IPv4/IPv6 Netfilter desteklemelidir. Host veya daemon firewall kuralı değiştirilmez. NGINX error log inherited stderr, access log off'tur. Browser kaynakları yereldir; runtime dış DNS/CDN kullanmaz. İlk image build için pinned Alpine utility edinimi gerekir; image hazırken offline startup bu paketleri yeniden indirmez.
