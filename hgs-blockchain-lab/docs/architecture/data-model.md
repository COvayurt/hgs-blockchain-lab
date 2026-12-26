# Veri modeli önerisi

Durum: taslak, ADR-0003/0005'e bağlı. Gerçek isim ve plaka zincirde tutulmaz; sentetik tanımlar da gerçek kimlik hash'i değildir.

## On-chain modeller

| Model | Alanlar ve kurallar |
|---|---|
| Customer | bytes32 customerId, exists, balanceKurus; constructor başlangıcı |
| Operator | bytes32 operatorId, exists, signingAddress, revenueBalanceKurus; adresler sıfır/farklılık kontrolü |
| Route tariff | bytes32 routeId, operatorId, amountKurus; constructor'da KGM 10000 ve OTOYOL 25000; runtime keyfi ücret yok |
| Passage | bytes32 passageId, customerId, routeId, operatorId, amountKurus, commissionKurus, status, registeredAt; kritik ilişki ve tutarlar değişmez |
| Aggregates | initialTotalKurus, totalTopUpKurus (V2), totalCustomerBalances, pendingDistributionKurus, totalOperatorBalances, pttCommissionKurus, passageCount |
| TopUp (V2) | Benzersiz bytes32 topUpId, customerId, pozitif amountKurus; PTT signer ile atomik kredi |
| Authorization | DEFAULT_ADMIN_ROLE, OPERATOR_ROLE, PTT_ROLE; operatorId/adres bağı, pttSigner |

Passage listesi zincirde sonsuz dizi olarak taranmaz. Temel geçiş state'i mapping'de; explorer listelemesi deploymentBlock'tan itibaren sayfalanmış PassageRegistered event'lerinden türetilir, son durum getPassage ile doğrulanır. Passage ID event'te indexed olur. Müşteri/operatör listeleri küçük constructor tanımlarıdır; toplamlar iterasyon gerektirmeyen aggregate hesaplardan ve testte tüm listeden karşılaştırılır.

## Sözleşme arayüzü önerisi

| Method | Girdi | Yetki / çıktı |
|---|---|---|
| constructor | admin, pttSigner, operator bindings, customers/balances, tariffs | Yalnız deployment; initialTotal, geçerli benzersiz tanımlar |
| registerPassage | passageId, customerId, routeId | Tarifenin operatörü; tutar client'tan alınmaz |
| collectToll | passageId | PTT; REGISTERED ve yeterli bakiye |
| distributeRevenue | passageId | PTT; COLLECTED ve yeterli pending |
| topUpBalance (V2) | topUpId, customerId, amountKurus | PTT; yeni yükleme kimliği, pozitif tutar, var olan müşteri |
| confirmReceipt | passageId | O geçişin operatörü; DISTRIBUTED |
| getPassage | passageId | Varlık kontrolü ve tuple |
| getCustomerBalance / getOperatorBalance | sentetik ID | Kuruş |
| getPTTCommissionBalance / getAccountingTotals | Yok | Commission ve conservation snapshot |

`ADMIN_ROLE` için ayrı eşanlamlı rol yaratmak yerine OpenZeppelin `DEFAULT_ADMIN_ROLE` önerilir. Admin anahtarı runtime API'de yoktur. Standart role yönetimi admin'e aittir; role verilmesi tek başına sabit signer bağını değiştirmez. Admin normal kullanıcı akışından para üretemez. Signer rotasyonu MVP dışıdır; revoke işlemleri akışı durdurabileceğinden admin saklama sorumluluğu belgelenir.

Custom error adayları: UnknownCustomer, UnknownOperator, UnknownRoute, DuplicatePassage, InvalidAmount, InvalidState, InsufficientBalance, WrongOperator, WrongPTT, InvalidConfiguration. Türkçe UI mesajına API üzerinden eşlenir; debug stack browser'a verilmez.

Event adayları: PassageRegistered(passageId indexed, customerId indexed, operatorId indexed, routeId, amountKurus); TollCollected(passageId indexed, customerId indexed, amountKurus, remainingBalanceKurus); RevenueDistributed(passageId indexed, operatorId indexed, grossKurus, commissionKurus, netKurus); ReceiptConfirmed(passageId indexed, operatorId indexed). Timestamp/block/transaction/sender RPC receipt'ten elde edilir.

## Zincir dışı modeller

- DemoConfig: isim, kurum rengi/etiketi, route sunum metni; finansal doğruluk zincirdeki tarifeyle karşılaştırılır.
- DraftPassage: passageId, customerId, routeId, plate, optional tagId, instance; henüz transaction değildir, yeniden başlatmada kaybolabilir.
- DeploymentManifest: chainId, genesisHash, contractAddress, deploymentBlock, deploymentTxHash, runtimeBytecodeHash, ABI sürümü; key içermez. Uyumsuz manifest ile yazma kapatılır.
- TransactionView: gerçek hash, from, to, receipt status, blockNumber/blockHash, gasUsed, effectiveGasPrice, decoded logs ve passageId.
- AccountingSnapshot: blockNumber/blockHash, bütün kuruş string'leri ve total; aynı blockTag'den okunur.

API hiçbir parasal alanı floating-point JSON number olarak taşımaz. Gösterim 2 basamaklı Türkçe para biçimidir; tam sayıyı bölüp float'a dönüştürmeden string/bigint ile formatlanır.

## ADR-0014 araç sunum modeli

`infrastructure/demo.json` vehicles: plate, tagId, customerId. Sentetik dört aracın ikisi Ayşe'nin aynı HGS hesabına bağlıdır; Mehmet/Zeynep mevcut sıfır bakiyeleriyle olumsuz senaryolardır. Plaka/etiket on-chain Passage'a eklenmez. Tarayıcı yeni geçişin plate etiketini instance + passageId anahtarıyla yerel tutar; bu veri bağımsız doğrulanmış zincir kaydı değildir. Başka tarayıcı veya eski geçişte plaka kaydı yok gösterilir. Contract ABI, bakiyeler ve constructor finans kuralları değişmez.

## ADR-0015 tamamlanma semantiği

Solidity Passage yapısı/enum/ABI değiştirilmedi. Ham status=3 DISTRIBUTED, normal uygulamanın terminal durumudur; ayrıca confirm HTTP eylemi bulunmaz. Eski status=4 SETTLED ve ReceiptConfirmed geçmişi okunur. Yeni normal geçiş üç transaction taşır. Bu ayrım yalnız bir UI etiketi değildir: API/gateway dördüncü yazıyı sunmaz ve dağıtım receipt'i kesin finansal sonucu verir.
