# İş akışı ve kuruş muhasebesi

Durum: ADR-0003/0004 kullanıcı tarafından onaylandı; contract ve API üzerinde uygulandı. Bu model eğitim amaçlı PTT/HGS tahsilat ve mutabakat varsayımıdır; banka veya gerçek ödeme yoktur.

ADR-0015 güncel normal uygulama akışını üç transaction'a indirdi. Dağıtım operatör gelirini/komisyonu kesinleştirir; ayrıca confirm API çağrısı yoktur. Mevcut Solidity değişmediği için aşağıdaki SETTLED/confirmReceipt açıklamaları eski sözleşme yeteneği ve geçmiş uyumluluğudur; normal uygulamada kullanılmaz. Ham DISTRIBUTED=3 uygulamada terminal, eski SETTLED=4 de tamamlanmıştır.

## Durum makinesi

Zincir dışında `DRAFT` bir geçiş isteği vardır. `NONE` yalnızca zincirde bulunmayan passage için dahili sentinel'dir; kayıtlı passage sayılmaz.

```mermaid
stateDiagram-v2
  [*] --> DRAFT: Geçiş Yap (zincir dışı)
  DRAFT --> REGISTERED: İlgili operatör registerPassage
  REGISTERED --> COLLECTED: PTT collectToll
  COLLECTED --> DISTRIBUTED: PTT distributeRevenue
  DISTRIBUTED --> [*]: Mutabakat tamamlandı (ADR-0015)
```

Hiçbir adım atlanmaz veya geriye alınmaz. ADR-0016 ile PTT imzalı simüle TL yükleme ayrı işlem olarak eklenmiştir. İptal/iade, fiyat değiştirme, withdrawal veya reset contract fonksiyonu yoktur. İş transaction'ı başarısızsa muhasebe/state atomik olarak değişmez.

## Yetkili adımlar

| UI adımı | Signer ve kontrol | On-chain sonuç |
|---|---|---|
| Geçiş Yap | Signer yok; sentetik customer/route seçimi | Yok; hash/block uydurulmaz |
| Geçişi Onayla ve Blokzincire Kaydet | OPERATOR_ROLE + o operatorId'ye bağlı adres | REGISTERED, sabit tarife snapshot'ı, PassageRegistered |
| Tahsilat Yap | PTT_ROLE + atanmış PTT adresi | Müşteri azalır; pending artar; COLLECTED, TollCollected |
| Geliri Dağıt | Aynı PTT | Pending azalır; net operator ve komisyon artar; DISTRIBUTED, RevenueDistributed |
| Alacağı Onayla | OPERATOR_ROLE + passage'ın aynı operatör adresi | Yalnızca SETTLED ve ReceiptConfirmed; bakiye değişmez |

## Muhasebe kuralı

Tüm tutarlar uint256 kuruş, JS tarafında bigint, API'de ondalık integer string olur. Oran sabit `commissionBps=200`, payda 10000: `commission = floor(grossKurus * 200 / 10000)`, `operatorNet = grossKurus - commission`. Kesirli kuruş aşağı yuvarlanır; kalan operatörde kaldığından conservation korunur. Tutar pozitif olmalı, çarpım taşması reddedilmelidir; constructor tarife üst sınırı bu çarpımı güvenli tutar. Oran değiştirilebilir değildir; passage komisyonu kayıt sırasında snapshot olarak tutulabilir veya aynı sabitten tek sefer hesaplanır.

Yeni demo başlangıcında constructor sentetik customer listesi Ayşe 50000, Mehmet/Zeynep 0; operatör bakiyeleri, pending ve PTT 0 olarak oluşturur. `initialTotalKurus=50000` sabit kayıt olur. ADR-0016 ile runtime PTT yüklemesi müşteri bakiyesini ve `totalTopUpKurus` değerini artırır. Korunum hesabı başlangıç + toplam yüklemeye göre yapılır. V2 constructor'ı önceki defteri koruyarak da çalışabilir.

Her aşamada şu eşitlik korunur:

`totalCustomerBalances + pendingDistributionKurus + totalOperatorBalances + pttCommissionKurus = initialTotalKurus`

`pendingDistributionKurus = sum(amountKurus for passage.status == COLLECTED)`.

Operator bakiyesi DISTRIBUTED aşamasında kazanılmış iç defter geliridir; henüz onaylanmamış olması ayrı bir ikinci parasal hesap yaratmaz. SETTLED aşaması alındı teyididir. Pending dağıtım ve settlement bekleme kavramları farklıdır.

## İki senaryonun hesap tablosu

Tüm hücreler kuruştur.

| Aşama | Ayşe | Pending | KGM | Otoyol | ERG | PTT | Toplam |
|---|---:|---:|---:|---:|---:|---:|---:|
| Constructor | 50000 | 0 | 0 | 0 | 0 | 0 | 50000 |
| KGM REGISTERED | 50000 | 0 | 0 | 0 | 0 | 0 | 50000 |
| KGM COLLECTED | 40000 | 10000 | 0 | 0 | 0 | 0 | 50000 |
| KGM DISTRIBUTED | 40000 | 0 | 9800 | 0 | 0 | 200 | 50000 |
| KGM SETTLED | 40000 | 0 | 9800 | 0 | 0 | 200 | 50000 |
| Otoyol REGISTERED | 40000 | 0 | 9800 | 0 | 0 | 200 | 50000 |
| Otoyol COLLECTED | 15000 | 25000 | 9800 | 0 | 0 | 200 | 50000 |
| Otoyol DISTRIBUTED | 15000 | 0 | 9800 | 24500 | 0 | 700 | 50000 |
| Otoyol SETTLED | 15000 | 0 | 9800 | 24500 | 0 | 700 | 50000 |

## Kimlik ve tekrar önleme

Backend/UI bir taslak için sentetik bytes32 passageId üretir ve retry'da aynı ID kullanır. Contract aynı ID'yi yeniden kaydetmez. API aynı ID ile farklı içerik gelirse 409 döndürür. State guard ikinci collection/distribution/receipt'i reddeder. Aynı fiziksel geçiş için kötü niyetle farklı ID üretildiğini zincir tek başına anlayamaz; gerçek sensör/oracle ve gerçek dünya duplicate tespiti kapsam dışıdır. Demo UI tek aktif taslak ve sabit iş akışıyla kazara çoğaltmayı azaltır.

Gelecekte Mehmet/Zeynep'e başlangıç fonu veya ERG'ye tarife verilmesi yeni constructor konfigürasyonu/test senaryosuyla mümkündür. Çalışan mevcut sözleşmede para basma veya key değiştirme yolu eklenmeyecektir; canlı veri migrasyonu MVP dışındadır.

## ADR-0014 erken kabul ve kullanıcı geri bildirimi

Araç seçimi → simüle plaka okuma → kişi/HGS hesabı eşleşmesi → bakiye/taahhüt kontrolü → zincir dışı taslak. İlk REGISTERED işleminden önce backend aynı kontrolleri gerçek zincir durumuyla tekrarlar. Yetersiz bakiye veya kimlik/etiket çelişkisinde bu istek transaction/blok üretmez. Ağ diğer geçerli işlemleri aynı kesinleşmiş zincir üzerinde işler; hata fork/reorg gerektirmez.

Kayıt, tahsilat, dağıtım ve operatör alındı onayı manuel kalır. Fiziksel araç kayıt receipt'iyle gişeden çıkar; mali mutabakat ayrı animasyonda devam eder. Polling ve animasyon transaction üretmez. İlk deploy ve açıkça çalıştırılan testler teknik transaction üretebilir. Boş blok beklemesi 86400 saniye, işlemli periyot 2 saniye korunur.
