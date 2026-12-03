# QBFT boş blok davranışı incelemesi

Erişim tarihi: 2026-11-27. İncelenen sürüm: Besu 26.11.2. İlk incelemede ağ değiştirilmedi. Sonraki kullanıcı onayıyla [ADR-0010](../decisions/ADR-0010-empty-block-delay.md) kabul edildi ve 86400 saniyelik bekleme mevcut zincire transition ile uygulandı. Aşağıdaki tam engelleme sınırı geçerlidir; kısa gözlem ile 24 saatlik soak birbirinden ayrılır.

## Talep ve mevcut durum

Kullanıcı, işlem içermeyen blokların üretilmemesini istiyor. Mevcut onaylı ADR-0002 ve `infrastructure/besu/qbft-template.json` iki saniyelik block period kullanıyor; empty-block delay tanımlı değil. Önceki localhost/no-egress düzeltmesi blok üretimini değiştirmedi.

## Resmî belgeler ve sürüme bağlı kaynak doğrulaması

- [Besu QBFT belgesi](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft): `emptyblockperiodseconds`, boş bloklar arasındaki minimum süreyi uzatır. Varsayılan `0`, boş blokları değil bu ek beklemeyi kapatır.
- [26.11.2 BlockTimer.java](https://github.com/besu-eth/besu/blob/26.11.2/consensus/common/src/main/java/org/hyperledger/besu/consensus/common/bft/BlockTimer.java#L146): `checkEmptyBlockExpired`, parent timestamp ile empty-block period toplamını mevcut zamanla karşılaştırır. Sonlu pozitif süre sonunda bekleme biter; sıfır veya negatif değer sonsuz bekleme sağlamaz.
- [26.11.2 QbftBlockHeightManager.java](https://github.com/besu-eth/besu/blob/26.11.2/consensus/qbft-core/src/main/java/org/hyperledger/besu/consensus/qbft/core/statemachine/QbftBlockHeightManager.java#L219): aday blok işlem içeriyorsa öneri gönderilir. Boşsa süre kontrol edilir; süre dolmuşsa boş blok önerisi gönderilir. Süre dolmamışsa round timer iptal edilerek block timer yeniden kurulur.
- [26.11.2 JsonBftConfigOptions.java](https://github.com/besu-eth/besu/blob/26.11.2/config/src/main/java/org/hyperledger/besu/config/JsonBftConfigOptions.java): empty-block period varsayılanı `0`, türü integer. İncelenen timer yolu herhangi bir disable sentinel uygulamıyor.

Sonuç: incelenen standart QBFT uygulamasında bu ayarla boş blokları tamamen kapatmak mümkün değil. Çok büyük bir süre de tam kapatma değil, uzun ertelemedir. Bu sonuç kaynak incelemesidir; yeni bir ağ ayarı uygulanmış veya deneysel kabul testi geçirilmiş değildir.

## Karar seçenekleri

| Seçenek                                                   | Sonuç                                                                             | Maliyet / sınır                                                                                       |
| --------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Desteklenen uzun empty-block period, örneğin 86400 saniye | İşlem geldiğinde normal kısa periyot; sessizlikte yaklaşık 24 saat sonra boş blok | Basit ve standart Besu; kullanıcının kesin sıfır boş blok talebini tam karşılamaz                     |
| Özel Besu QBFT değişikliği                                | İşlemsiz önerileri tamamen bastıracak davranış geliştirilebilir                   | Özel client build, round/liveness/validator davranışı testleri ve bakım gerekir; MVP için önerilmiyor |
| Farklı client veya konsensüs mimarisi araştırması         | Talebe uygun alternatif ayrıca değerlendirilebilir                                | Mevcut zorunlu Besu/QBFT tasarımını etkileyebilir; uyumluluk henüz araştırılıp doğrulanmadı           |

Explorer'da boş blokları gizlemek zincir davranışını değiştirmez ve bu talebin çözümü olarak sunulmaz. Validator'ları API üzerinden durdurup başlatmak da çözüm olarak önerilmez.

## Onay ve doğrulama sınırı

Son karar: kullanıcı “ok 24 saat de olur” dedi. [BftFork](https://github.com/besu-eth/besu/blob/26.11.2/config/src/main/java/org/hyperledger/besu/config/BftFork.java) `emptyblockperiodseconds` transition alanını okuyor; [QbftForksSchedulesFactory](https://github.com/besu-eth/besu/blob/26.11.2/consensus/qbft/src/main/java/org/hyperledger/besu/consensus/qbft/QbftForksSchedulesFactory.java) bunu fork config'e uyguluyor. Bu iki kaynak 2026-11-27'de doğrulandı. Böylece mevcut ağ geçmişini değiştirmeden gelecekteki blok için ayar seçilebiliyor. Uygulama/deney raporu: [test sonuçları](../testing/test-results.md). Aşağıdaki ilk karar öncesi durum tarihsel kayıttır.

Kullanıcının başlangıçtaki konsensüs yapılandırması ve mimari için onay kapıları geçerlidir. ADR-0002 sessizce değiştirilmedi. Yukarıdaki seçeneklerden biri kabul edilirse mevcut geçmiş korunarak uygulanabilirliği ayrıca doğrulanacak, ilgili plan/ADR/test kanıtları güncellenecektir. Reset veya volume silme yapılmadı. Önceki başarılı testler boş blokların kapatıldığını kanıtlamaz.
