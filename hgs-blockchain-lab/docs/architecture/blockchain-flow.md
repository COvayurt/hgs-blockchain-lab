# Blokzincir işlemi ve explorer akışı

Durum: A1–A8 onaylı; London EVM uygulanır. Gerçek Besu contract/API işlemleri doğrulandı; revize A9 ile localhost erişimi açıldı ve gerçek browser iki geçiş/sekiz işlem kabulü geçti.

```mermaid
sequenceDiagram
  actor User as Kullanıcı
  participant Web
  participant API
  participant Signer as Kurum signer
  participant RPC as Besu RPC
  participant QBFT as Dört validator
  User->>Web: Yetkili iş adımı
  Web->>API: Sabit action endpoint + passageId
  API->>RPC: chainId, contract, state kontrolü
  API->>Signer: Doğru kurumla type 0 / gasPrice 0 imzala
  Signer->>RPC: eth_sendRawTransaction
  RPC-->>API: Gerçek transaction hash
  RPC->>QBFT: Yayın ve consensus
  QBFT-->>RPC: İşlemi içeren block, EVM sonucu
  API->>RPC: Receipt bekle, logs çöz, state oku
  API-->>Web: Receipt veya pending hash / hata
  Web->>API: Block ve transaction detayları
  API-->>Web: Gerçek hash, parentHash, events
```

Transaction gönderimi ile mining farklı durumlardır: hazırlanıyor, gönderildi (gerçek hash), block bekleniyor, başarılı receipt, revert veya bağlantı belirsizliği. `receipt.status=1` ve ilgili event/state olmadan iş tamamlanmış gösterilmez. Timeout iptal anlamına gelmez; aynı hash sorgulanır, körlemesine tekrar transaction gönderilmez.

API kısa süre receipt bekler; süre dolarsa 202 ve gerçek hash döndürür. Hash'ten önce hata olduysa transaction oluşturulduğu iddia edilmez. Geçici istek yarıda kesilirse aynı passageId/action ve event/state sorgusu ile toparlanılır. API restart'ında pending işlemler zincirden/ilgili signer nonce'undan uzlaştırılmadan yeni yazma kabul edilmez; güvenli biçimde belirsizlik göstermek çift gönderimden önceliklidir.

## Ağ önerisi

KGM/PTT/Otoyol/ERG için dört sabit validator. chainId/networkId 6642026 (yerel eğitim seçimi; global benzersizlik iddiası yok). QBFT block header validator selection. 4 node'da quorum 3, bir validator kaybıyla çalışma testi; iki validator kaybıyla ilerlemenin durması gösterilir. Aynı host arızasına tolerans yoktur. Block period 2 saniye, request timeout 4 saniye, epoch 30000; gerçek gecikme garanti değildir. ADR-0010 ile empty-block period 86400 saniyedir. İşlemli blok için önceden boş blok gerekmez; aday blok işlem içeriyorsa boş blok beklemesi uygulanmaz. İşlemsizken son bloktan itibaren 24 saat dolunca boş blok önerilebilir. Tam sınırdaki transaction öneriyle yarışabilir. Mevcut zincire gelecekteki QBFT transition uygulanır; geçmiş silinmez.

Genesis fork çizgisi London block 0; compiler evmVersion=london. zeroBaseFee=true ve genesis baseFeePerGas=0. Hardhat test hardfork'u London. Tüm node'larda min-gas-price=0 ve tx-pool-enable-balance-check=false; tx-pool-price-bump özel ayarı yok. Type0 legacy, gasPrice=0, value=0; gas estimate sonrası sınırlı marj. Native alloc boş. Block gasLimit 30000000; contract boyut sınırı kaldırılmaz. Gas accounting vardır, parasal maliyet sıfırdır. BaseFee/effectiveGasPrice=0 ve sıfır native bakiye gerçek receipt ile doğrulanacaktır.

## Explorer veri kaynakları

| Ekran                    | RPC/kaynak                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| Height ve blocks         | eth_blockNumber, eth_getBlockByNumber / eth_getBlockByHash                                             |
| İşlem ve receipt         | eth_getTransactionByHash, eth_getTransactionReceipt                                                    |
| Event ve passage geçmişi | eth_getLogs, contract ABI parseLog; contract address + indexed passageId filtresi                      |
| Bakiye/durum             | eth_call, aynı blockTag; chainId ve deployment code doğrulaması                                        |
| Node görünümü            | Her node için eth_chainId, eth_blockNumber; aynı yükseklikte block hash karşılaştırması; net_peerCount |
| Validator kümesi         | qbft_getValidatorsByBlockNumber                                                                        |
| Proposer istatistiği     | qbft_getSignerMetrics, destek/sınır kontrolüyle                                                        |

QBFT proposer istatistikleri tüm validator imzalarını kanıtlayan animasyon değildir. UI desteklenmeyen metot için “bu bilgi alınamıyor” gösterir; validator verisi uydurmaz. `from` işlem gönderen kurum adresidir; block proposer olduğu çıkarımı yapılmaz.

2 saniyelik polling, görünmeyen sekmede yavaşlama ve receipt sonrası anlık refresh önerilir. Bloklar numaraya göre sayfalanır; parent-hash bağlantıları veriyle doğrulanır. Event taraması deploymentBlock'tan başlar ve bounded chunk kullanır. Bir block'ta birden fazla işlem veya sıfır işlem olabilir. İşlem hash'inden gerçek receipt block'una vurgu yapılır; “blok oluştur” düğmesi yoktur.
