# ADR-0010 Boş bloklar için 24 saatlik bekleme

Tarih: 2026-11-27. **Durum: Accepted — kullanıcı 24 saatlik beklemeyi onayladı.**

## Bağlam ve karar

Kullanıcı sürekli işlemsiz blok üretimini istemiyor. Besu 26.11.2 standart QBFT, boş blokları tümüyle kapatan bir ayar sunmuyor; `emptyblockperiodseconds` bekleme süresidir. Kullanıcı “ok 24 saat de olur fakat işlem geldiğinde, boş blok mu oluşur önce yoksa işlemleri mi alır?” yanıtıyla 24 saatlik seçeneği kabul etti.

`emptyblockperiodseconds=86400` seçildi. İşlem içeren aday blok, boş blok beklemesinden bağımsız olarak normal `blockperiodseconds=2` ve QBFT ile önerilir. Önceden boş blok oluşturmak gerekmez. Son bloktan itibaren 24 saat dolarsa boş blok da önerilebilir. Tam bu sınırda gönderilen işlem öneriyle yarışabilir; her gönderilen işlem için “bir sonraki blok garantisi” verilmez. İki saniye kesin receipt süresi değildir.

Mevcut ağda dört node durdurularak aynı genesis config'e bir sonraki blokta başlayan QBFT transition eklenir. Genesis header, kimlikler, chainId, sözleşme, native bakiye ve kalıcı volume'lar korunur. Yeni ağların template'i baştan 86400 kullanır. Var olan ağ init işlemi transition ile benimsenen ayarı tanır; init geçmişi değiştirmez.

## Alternatifler ve etkiler

- 30 saniye gibi kısa bekleme: daha çok boş blok; kullanıcı 24 saat seçti.
- Özel Besu patch'i: tam engelleme geliştirilebilir ancak client build, liveness testi ve bakım yükü getirir; seçilmedi.
- Farklı client/konsensüs: mevcut Besu/QBFT kapsamını etkiler; seçilmedi.

Yeni servis, paket, port veya yetki eklenmez. Boşken block height sabit kalması tek başına ağ arızası değildir; RPC/peer sağlığı ayrıca izlenir. Quorum testleri ilerleme beklemeden önce gerçek sıfır ücretli test işlemi gönderir. Test işlemleri TL ledger'ını değiştirmez ve normal uygulama akışına periyodik sahte işlem eklenmez.

## Uygulama ve doğrulama

`node scripts/configure-block-timing.mjs` yalnız bu onaylı eski ayardan geçiş içindir; config yedeği `.local/network/timing-backups` altında korunur. Zincir silmez veya resetlemez. `docker compose run --rm --no-deps tooling node scripts/verify-empty-blocks.mjs` kısa işlemsiz pencerelerde yüksekliğin sabit olduğunu, işlem gönderilince araya boş blok girmeden gerçek receipt oluştuğunu ve ardından tekrar beklediğini kontrol eder. 24 saatlik kesintisiz bekleme testi çalıştırılmış sayılmaz. Quorum/restart/permissioning ve browser senaryosu ayrıca yeniden doğrulanır.

## Resmî kaynaklar

Erişim 2026-11-27: [QBFT](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft), [BftFork transition alanı](https://github.com/besu-eth/besu/blob/26.11.2/config/src/main/java/org/hyperledger/besu/config/BftFork.java), [QBFT transition uygulaması](https://github.com/besu-eth/besu/blob/26.11.2/consensus/qbft/src/main/java/org/hyperledger/besu/consensus/qbft/QbftForksSchedulesFactory.java), [proposer davranışı](https://github.com/besu-eth/besu/blob/26.11.2/consensus/qbft-core/src/main/java/org/hyperledger/besu/consensus/qbft/core/statemachine/QbftBlockHeightManager.java). Ayrıntı: [araştırma](../research/empty-block-behavior.md).
