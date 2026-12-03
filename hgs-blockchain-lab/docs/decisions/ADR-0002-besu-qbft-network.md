# ADR-0002 Besu QBFT ve ücretsiz işlem ağı

Tarih: 2026-11-25. **Durum: Accepted — son kullanıcı onayıyla London EVM.**

## Bağlam

Final sistem gerçek Besu, dört validator, izinli katılım, native para gerektirmeyen işlem ve kalıcı storage gerektirir.

## Öneri

Besu 26.11.2; dört kurum validator'ı, header selection QBFT; chainId/networkId=6642026; period=2s, timeout=4s, epoch=30000. London block 0; zeroBaseFee=true ve genesis baseFeePerGas=0. Compiler evmVersion=london. Tüm node'larda min-gas-price=0 ve tx-pool-enable-balance-check=false. Type0/gasPrice0/value0; native alloc yok; block gasLimit 30000000, standart contract boyut limiti. BONSAI, ayrı named volumes, node/account allowlist ve statik peering; ayrı RPC node yok.

## Gerekçe ve avantajlar

Kullanıcı tercihini karşılar, dört node bir validator kaybına tolerans gösteren quorum deneyine yeter. Açık London hedefi onaylandı; compiler ile genesis aynı EVM kurallarını kullanır. Sıfır ücret gas hesaplamasını kaldırmadan token ihtiyacını ortadan kaldırır.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Hardhat-only | Hızlı ve hafif | Final gerçek Besu şartını karşılamaz; yalnız unit test |
| IBFT 2.0 | Desteklenen PoA | Kullanıcı QBFT istedi; değişim gerekçesi yok |
| Istanbul EVM | Eski legacy kurallar | Kullanıcı açıklama sonrası London seçti; compiler hedef desteği deprecated. |
| Beşinci RPC node | RPC/validator yük izolasyonu | Ek JVM/RAM; mevcut bütçede gereksiz |
| Sınırsıza yakın gas/contract limit | Büyük deploy'lar | Kaynak tüketimi riski; küçük sözleşmede ihtiyaç yok |

## Karmaşıklık ve güvenlik etkisi

Ücretsiz işlem spam kaynağı olabilir; RPC/P2P host'a açılmaz, allowlist ve bounded API gerekir. Dört container tek host bağımsız kurum/arıza alanı oluşturmaz. Node key business signer değildir. Resource/ARM64/CLI smoke başarısızsa sessiz başka client/fork seçilmez.

## Plana etkisi

M1 temel altyapı ve network verification; M2 gerçek contract free-gas smoke. Tam genesis/CLI geçerliliği çalıştırılarak onaylı tercihler içinde doğrulanır. Fork/consensus/node sayısı değişimi yeniden onaya gider.

## Resmî kaynaklar

Erişim: 2026-11-25. [QBFT](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft), [free gas](https://docs.besu-eth.org/private-networks/how-to/configure/free-gas), [permissioning](https://docs.besu-eth.org/private-networks/how-to/use-local-permissioning), [release](https://github.com/besu-eth/besu/releases/tag/26.11.2). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

2026-11-27 ek kararı: [ADR-0010](ADR-0010-empty-block-delay.md), boş blok beklemesini 86400 saniye olarak onayladı. İşlemli blok periyodu 2 saniye kalır; mevcut zincir resetlenmeden transition kullanılır.

Onaylayan: kullanıcı. Tarih: 2026-11-25. Son referans: “A2, ok london olsun”. Önceki Istanbul tercihi bu açık kullanıcı kararıyla değiştirildi. QBFT/dört validator ve diğer kararlar korunur. Derleyici, image ve gerçek ücretsiz transaction uyumu M1/M2'de test edilecektir; onay test başarısı değildir.
