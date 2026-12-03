# Docker Compose tasarım önerisi

Durum: ADR-0007 onaylandı ve compose.yaml içinde uygulandı; EVM **London**. Dört Besu, API ve web sağlıklı çalışıyor. Web localhost port yayını revize ADR-0009 ile guarded edge bridge üzerinden sağlanıyor. Bootstrap OUTPUT filtresi dış bağlantıları engeller; runtime UID101/capability0.

## Servis ve bağlantılar

| Servis | Image adayı | Ağ | Host portu | State ve kimlik |
|---|---|---|---|---|
| besu-kgm | hyperledger/besu:26.11.2 | chain | Yok | kgm-data; yalnız kendi validator key'i |
| besu-ptt | Aynı | chain | Yok | ptt-data; ana RPC, kendi validator key'i |
| besu-otoyol | Aynı | chain | Yok | otoyol-data; kendi validator key'i |
| besu-erg | Aynı | chain | Yok | erg-data; kendi validator key'i |
| api | Node 24.22.3 Debian slim tabanlı proje image'ı | chain + app | Yok | Dört business signing key read-only; admin yok |
| web | nginx/nginx-unprivileged:1.30.8 tabanlı image adayı | app + guarded edge | 127.0.0.1:8080→8080 | Statik Vite build; /api reverse proxy |
| network-init | Pinned Besu + Node tooling, geçici komut | Gerektiği kadar | Yok | İlk üretim; mevcut dosya/anahtarları ezmez |
| deploy | Proje Node/Hardhat tooling, one-shot | chain | Yok | Admin key; deployment metadata volume |

NGINX bir yedinci daimi servis değil, web container'ının static/reverse proxy runtime'ıdır. Altı daimi container vardır. Image tag/digest ve ARM64 desteği edinim/build sırasında doğrulandı. Tag yoksa sessiz başka sürüm seçilmez.

`chain` ve `app` proje kapsamlı bridge network'leri için runtime dış erişimini kapatan internal yapı önerilir. Besu statik peer adresleri için küçük bir private subnet kullanılır; Docker ağlarıyla çakışma kontrolü M1'de yapılır. P2P 30303 ve RPC 8545 container içinde kalır. Browser yalnız web origin'ine bağlanır. CORS wildcard gerekmez. Hosttan debugging/deploy için RPC açmak yerine compose içi job kullanılır.

## Genesis ve izinler

Dört node aynı genesis/chainId 6642026 kullanır. Validator listesi Besu generator tarafından extraData'ya yazılır. Her node kendi kalıcı node key'ini korur. Statik peer ve node allowlist dört enode ile sınırlanır; hesap allowlist dört kurum signer'ı ve deployer ile sınırlanır. PERM/ADMIN/DEBUG/TRACE API açılmaz. Node'lar için ETH, NET, WEB3 ve QBFT namespace'leri gerekli iç sorgular için yeterlidir; API yalnız seçili read metotlarını sunar.

Local allowlist consensus kuralı veya global kimlik doğrulama değildir; bütün node'larda tutarlı uygulanması ve test edilmesi gerekir. Browser rolü bu ağ izinlerini değiştiremez.

## Kalıcılık ve secret yönetimi

Dört named volume `/var/lib/besu` üzerinde; Besu'nun desteklediği yerel veri deposu kullanılır. `/opt/besu` üstüne volume mount edilmez. Genesis/config read-only bind mount; her validator'a sadece kendi key dosyası. API dört business key'i, deploy job sadece admin key'i alır. Key'ler proje içi gitignored local secret dizininde dosya olarak üretilir, uygun owner-only host izinleriyle tutulur; Compose secret/bind mount yoluyla read-only sunulur. Compose secrets disk şifreleme veya HSM sağlamaz. Non-root container'ın dosya okuma izinleri image UID/GID ile deneysel doğrulanır.

.env.example yalnız chain/port/path gibi secret olmayan placeholder'ları taşır. VITE_ alanlarında key bulunmaz. Local demo key'leri public/production ağında kullanılmaz. Docker socket hiçbir container'a mount edilmez.

Deployment metadata volume chainId/genesis/contract/bytecode/ABI sürümünü saklar. API bunu read-only okur. Manifest eksik ama eski chain doluysa otomatik yeni sözleşme ile kullanıcı geçmişi gizlenmez; durup kurtarma yönergesi gösterilir.

## Startup ve sağlık

1. Kullanıcı onaylı init: gerekli dosyalar yoksa üretim; mevcut ortamda kimlik/config doğrulama.
2. Dört validator birbirinin healthcheck'ini beklemeden paralel başlar; circular dependency yok.
3. Besu healthcheck local RPC chainId kontrolü yapar; blok ilerlemesi operasyon testinde ayrıca doğrulanır. Init bitişi `service_completed_successfully`; node health `service_healthy` ile ifade edilir.
4. Compose dört node healthcheck sonucunu bekler. Deploy job PTT RPC üzerinden chainId, dört validator ve pozitif head için bounded retry uygular; mevcut manifest varsa genesis/code/artifact hash eşleşmesini de zorunlu tutar. Dört node ortak hash/peering ve head ilerlemesi ayrıca verify:network/verify:operations ile test edilir. Health yalnız process çalışması değildir.
5. Manifest/code eşleşiyorsa deployment reuse; yoksa yalnız yeni ortamda deploy. Deploy job başarılı tamamlanınca API açılır; API ayrıca chain/code/signer kontrolü yapar.
6. Web API readiness sonrası başlar. Çalışma sırasında kopmalar API retry ve Türkçe bağlantı uyarısıyla yönetilir; Compose depends_on kalıcı sağlık garantisi değildir.

Besu image içinde curl/wget bulunmadı; mevcut /usr/bin/bash ile /dev/tcp JSON-RPC healthcheck uygulandı. Ek runtime paket kurulmadı. Yeni ana altyapı servisi eklenmez.

Daimi servislerde `unless-stopped`, one-shot job'larda otomatik restart yok. Non-root, cap_drop=ALL/no-new-privileges ve uyumlu read-only rootfs/tmpfs hedeflenir; Besu data volume yazılabilir kalır. Docker image'ın kendi kullanıcı kimliği incelenmeden rastgele UID zorlanmaz.

## Kaynak ve işletim

Host 24 GiB; Docker şu an 7.65 GiB. Resmî Besu kaynak yönergeleri düşük heap başarısını garanti etmez. M1'de JVM/native memory, CPU, startup süresi ve block ilerlemesi ölçülür; dört node sayısı korunur. Gerekli kaynak artışı host yüküyle değerlendirilir ve sistem ayarı kullanıcı bilgisi dışında değiştirilmez.

Normal `restart` ve volume silmeyen `down`/`up` veri korumalıdır; deneysel test zorunludur. `down -v` ve reset yıkıcıdır, ilk mimari onayı bunları yetkilendirmez. Reset gelecekteki ayrı komutla, açık uyarı ve o andaki kullanıcı onayıyla sadece bu projenin verisine uygulanır.

Offline runtime: önce npm/solc/browser ve image edinimi/build tamamlanır; ardından internet olmadan hazır image'larla ağ/deploy/API/web çalışması denenir. Tamamen cache'siz offline rebuild taahhüt edilmez; gerekli image/compiler cache ve export/import yönergeleri final belgelerde belirtilecektir.

## Uygulanan ingress/egress revizyonu

No-egress koşulu korunarak ADR-0009 uygulandı. Web image'ında pinned iptables/setpriv ve web-entrypoint.sh vardır. Root bootstrap yalnız container içinde NET_ADMIN/SETUID/SETGID/SETPCAP kullanır; filter başarılıysa non-root NGINX'e bütün capability'leri düşürerek exec eder. Web Config.User=root başlangıç kimliğidir; runtime UID101 ve CapBnd0 /proc/1/status ile doğrulanır. API/Besu cap_dropALL/non-root ve internal ağları korunur. Bu değişiklik yalnız localhost girişini açar, yeni dış bağlantılara izin vermez. Filtreleme desteklenmezse açılış fail-closed durur. Uygulama key'i web'e verilmez.
