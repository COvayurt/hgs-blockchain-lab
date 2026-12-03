# Docker ve yerel işletim geliştirme planı

## Contract source build eki — ADR-0012

Son API/tooling build'leri yeniden compile edilmiş public bundle üretti; altı servis healthy. Runtime key scan4000 dosya, UID/capability/localhost/isolation ve no-egress/fail-closed doğrulandı. API runtime'da compiler veya yeni secret yok; kullanıcı ledger'ı aynı kaldı. Final source hash kanıtı `contract-source-verification.json` içinde.

API build stage mevcut Hardhat/solc ile bundle export eder; production stage yalnız public JSON'u kopyalar. Tooling image da aynı script'i çalıştırır. `infrastructure/.generated` Git/build context dışında; image içinde deterministik olarak yeniden üretilir. Runtime'da compiler, yeni servis/port veya secret mount yok. Compose topolojisi ve no-egress korunur; API/web güncellemesi veri silmeden yapılır.

## 2026-11-27 işletim eki

ADR-0010, mevcut Besu container/volume topolojisini değiştirmeden 86400 saniyelik empty-block delay ekler. Kontrollü kısa duruşta aynı QBFT transition dört genesis config'e yazılır; header/geçmiş/anahtarlar korunur. RPC sağlık kontrolü idle block height artışına dayanmaz. Boşken sabit height beklenen davranıştır. `scripts/configure-block-timing.mjs` config yedeğini korur; işlem veri silmez. Eski template ile kurulmuş ağlarda bu onaylı migration komutu init'ten önce çalıştırılır; normal init otomatik migration yapmaz.

## Amaç

Veri koruyan, tekrar üretilebilir ve ilk edinimden sonra internetsiz yerel çalıştırma.

## Kapsam

4 Besu + API + web; geçici init/deploy jobs; private networks, named volumes, key mount, sağlık kontrolleri, build/persistence/reset kılavuzu.

## Teknolojiler

Docker Engine mevcut 29.1.3 ve Compose mevcut 2.40.3; Besu 26.11.2, Node 24.22.3 Debian slim ve NGINX unprivileged 1.30.8 image adayları; tag+digest pin. Ek daimi servis yok.

## Bağımlılıklar

ADR-0007 onayı; image ARM64/digest/UID kontrolü; M1 ağ, M2 deployment, M3/M4 build ve kaynak yeterliliği.

## Mimari

Ayrıntılar compose-proposal.md içindedir. Besu backend ağı ve web/API app ağı. Yalnız 127.0.0.1:8080 web portu. Her node /var/lib/besu ayrı volume; /opt/besu mount yok. Deployment metadata ayrı volume; key dosyaları yalnız gerekli servise read-only.

## Uygulama adımları

1. Image platform/digest ve UID/GID doğrula; seçilen binary flag'lerini kontrol et. Ana sürüm uyumsuzluğunda dur ve onay iste.
2. Root lockfile, multi-stage Dockerfile, .gitignore/.dockerignore/.env.example hazırla; final image'da dev tooling bırakma.
3. Init yalnız eksik ortamda üretir; mevcut genesis/key uyuşmazlığında durur; overwrite/reset yapmaz.
4. Volume izinlerini ve node identity kalıcılığını kur; dört node'u paralel başlat, cyclic dependency yaratma.
5. Local RPC/chainId healthcheck; deploy job öncesinde quorum/ilerleyen head readiness; yalnız process start'ına güvenme.
6. Manifest/code eşleşirse deployment reuse; mismatch'te sessiz redeploy yok; deploy job başarılı olmadan API write readiness açma.
7. Non-root, cap_drop/no-new-privileges, uygulanabilir read-only filesystem ve tmpfs; secret'leri env/image/browser'a koyma.
8. Normal restart/down-up ile genesis, contract, geçmiş ve final bakiyeleri karşılaştır; image/volume silme yok.
9. Image/npm/compiler/browser ilk edinimi sonrası offline runtime testi yap; internetten rebuild ile hazır image'ı çalıştırmayı ayrı belgeleyerek sınırı açıkla.
10. Reset aracı yalnız proje volume'larını kapsar; explicit confirmation ve her kullanım öncesinde kullanıcı onayı gerektirir.

## Beklenen teslimatlar

Compose, Dockerfile'lar, örnek env/ignore, bootstrap/deploy/start/verify script'leri ve Türkçe işletim belgeleri.

## Kabul kriterleri

Onaylı servisler healthy, yalnız localhost web açık, normal restart veriyi korur; açılışta duplicate deployment yok. İlk edinimden sonra offline runtime. Secret repository/image/browser'a sızmaz.

## Test stratejisi

compose config; ARM64 image smoke; actual startup/readiness; volume persistence; API/web restart recovery; offline runtime; secret file izinleri. Genel mimari onayı veri silme izni değildir.

## Bilinen sorunlar

Node ve NGINX digest'leri ARM64'e özeldir. Docker RAM 7.65 GiB üzerinde düşük yük çalıştı; kapasite garantisi değildir. Internal-only port sorunu ADR-0009 kapsamında guarded edge bridge + container-içi egress filtresiyle çözülüyor. Bootstrap root, runtime NGINX UID101/capability0; host firewall değişmez. Destructive reset yalnız dry run incelendi, gerçek silme çalıştırılmadı.

## Mevcut durum

Dört Besu + API + web healthy; init/deploy jobs, pinned image, non-root, read-only rootfs ve key mount ayrımı mevcut. Demo deployment tekrar kullanımı ve signed journal recovery geçti. Runtime key/privilege/network ve ingress kontrolleri PASS. Eski PARTIAL kanıtı başarılı son koşuyla değiştirildi. Kullanıcı etkili no-egress çözümünü yetkilendirdi; revize ADR-0009 Accepted. Web guard localhost/egress/fail-closed/restart testlerini geçti. Gerçek browser tüm-stack E2E/persistence de geçti; son source verify:all exit0 ile doğrulandı.

## Final milestone denetimi

2026-11-26: Onaylı plan/kod/işlev karşılaştırıldı; ilgili suite ve `verify:all`/`verify:plan --full` exit0. Kaynak hash'i güncel kanıtlar docs/testing/evidence/final-verification.json içinde. Bilinen sınırlar risk kaydında; blockchain verisi silinmedi.
