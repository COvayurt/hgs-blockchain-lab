# Blokzincir ağı geliştirme planı

## 2026-11-27 ek kapsam

ADR-0010 onaylandı: boş blok beklemesi 86400 saniye, normal block period 2 saniye. Mevcut zincire geçiş `scripts/configure-block-timing.mjs` ile config yedeği ve gelecek blok transition üzerinden uygulanır; named volume/kimlik/geçmiş korunur. Yeni template 86400 kullanır. `scripts/verify-empty-blocks.mjs` birden fazla normal periyot boyunca idle yükseklik, doğrudan işlemli sonraki blok ve yeniden idle kontrolü yapar. Quorum testi artık gerçek pending transaction ile ilerlemeyi ölçer. 24 saatlik soak beklenen kabulün parçası değildir; çalıştırılmadığı açıkça belgelenir. Güncel sonuç test kaydında tutulur.

## Amaç

Gerçek Besu üzerinde dört validator ile QBFT, sıfır parasal işlem maliyeti ve kalıcılığı doğrulamak.

## Kapsam

Dört validator, node/account allowlist, genesis/fork, statik peering, consensus/RPC kontrolleri. Final ağ Hardhat Network olmayacak.

## Teknolojiler

Besu 26.11.2, QBFT, London EVM, Besu BONSAI native storage, Docker Compose ve HTTP JSON-RPC. Kaynak/sürüm kayıtları official-sources.md içindedir.

## Bağımlılıklar

M0 ve ADR-0001/0002/0004/0007 onayı; Docker erişimi; ARM64 image ve kaynak uygunluğu.

## Mimari

KGM/PTT/Otoyol/ERG: ayrı validator key, ayrı named volume. PTT ana RPC olur, diğer node RPC uçları yalnız iç ağdan sağlık/chain consistency için okunur. Genesis ve ücret ayarları aynı. Node allowlist yalnız dört enode; account allowlist dört business signer + admin/deployer. P2P/RPC host portu açılmaz. Validator listesi contract rollerinden bağımsızdır.

## Uygulama adımları

1. Onay kaydı ve sürümleri kontrol et; image ARM64 manifest/digest ve binary --help/subcommand desteğini kaydet.
2. Dört JVM RAM/CPU/disk bütçesini ölç; mevcut 7.65 GiB Docker belleğinde başarı varsayma, sistem ayarı değiştirme.
3. Besu operator generate-blockchain-config ile dört validator/genesis extraData üret; business key'leri ayrı üret; mevcut çıktıyı ezme.
4. ChainId/networkId 6642026, London'a kadar block-0 fork çizgisi, QBFT blockperiod=2/requesttimeout=4/epoch=30000 ve gasLimit=30000000 (zeroBaseFee=true, genesis baseFeePerGas=0) oluştur.
5. Dört node'a min-gas-price=0, tx-pool-enable-balance-check=false ve allowlist uygula; native para tahsis etme; tx-pool-price-bump kullanma.
6. Statik peering ve sabit Compose iç adres/enode eşleşmelerini çakışma kontrolüyle kur; data-path=/var/lib/besu kullan.
7. M1 temel Compose ile node'ları başlat; aynı genesis, dört validator, peer ve ilerleyen ortak block hash kontrolü yap.
8. Native bakiyesi 0 olan izinli signer ile value=0/gasPrice=0 transaction gönder; gerçek receipt/status/gasUsed/effectiveGasPrice ve baseFee=0 kanıtını kaydet.
9. Bir validator kaybıyla ilerlemeyi, iki validator kaybıyla durmayı ve node'ların geri dönünce toparlanmasını test et.
10. Volume silmeden restart; eski block/transaction/receipt ve genesis korunmasını doğrula; plan/progress/traceability/test-results güncelle.

## Beklenen teslimatlar

Genesis/config, public node manifest, verify-network ve zero-fee smoke script'leri, gerçek RPC kanıtları ve kaynak ölçümü.

## Kabul kriterleri

Dört validator ve ortak bloklar; sıfır bakiyeyle sıfır maliyetli gerçek receipt; allowlist dışındaki account/node için ret; normal restart'ta aynı zincir. M1 basit transaction smoke, M2 contract deploy/write testinin yerini tutmaz.

## Test stratejisi

Actual Besu integration: chainId/genesis/peer/quorum, free-gas, izinler, bir ve iki node kesintisi, normal restart persistence. Silme/reset gerektiren işlemlerde ayrıca açık onay alınır.

## Bilinen sorunlar

Düşük yüklü deneyde node başına yaklaşık 0.5–0.85 GiB gözlendi; 1 GiB heap genel Besu bellek önerisi değildir. Tek host bağımsızlık sağlamaz. Besu allowlist normalize etmek için data volume içindeki kopyayı yazar; exec tmpfs native library için gerekir.

## Mevcut durum

M1 gerçek Besu üzerinde doğrulandı. Dört validator, London/free gas, sıfır native bakiye, account ret, quorum/restart kanıtı var. 26 Kasım yabancı node probe testi geçti; güncel source hash kanıtı PASS.

## M1 uygulama kanıtı

Kod: compose.yaml, infrastructure/besu/qbft-template.json, healthcheck.sh, scripts/init-network.mjs, verify-network.mjs, verify-operations.mjs. Test komutları ve kanıtlar testing/evidence/network.json ve network-operations.json içinde PASS. Actual Besu free-gas/4 peer/chain/quorum ve restart doğrulandı. Yabancı P2P node ve account allowlist ret testleri geçti; permissioning.json kanıtı mevcut. İlk config mount ve tmpfs/native library startup hataları düzeltildi, eski başarısız denemeler pass sayılmadı.

## Final milestone denetimi

2026-11-26: Onaylı plan/kod/işlev karşılaştırıldı; ilgili suite ve `verify:all`/`verify:plan --full` exit0. Kaynak hash'i güncel kanıtlar docs/testing/evidence/final-verification.json içinde. Bilinen sınırlar risk kaydında; blockchain verisi silinmedi.
