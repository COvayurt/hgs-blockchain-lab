# ADR-0016 — HGS bakiye yükleme ve demo proje kimliği

Tarih: 2026-12-22. **Durum: Accepted — kullanıcı mevcut hesaplara bakiye yüklemek istedi, ayrıca proje sahipleri ve favicon talep etti.**

## Muhasebe ve yetki

PTT/HGS, seçilen sentetik müşteri için pozitif integer kuruş tutarını `topUpBalance(topUpId, customerId, amountKurus)` ile yükler. Başarı halinde müşteri bakiyesi ve toplam yükleme birikimi atomik artar, `BalanceToppedUp` event'i gerçek receipt'te izlenir. Var olan PTT rolü ve sabit signer birlikte kontrol edilir. Yükleme kimliği benzersizdir; aynı kimlik ve içerikle API tekrarı doğrulanmış eski transaction'ı döndürür. Yükleme simüle TL girişidir. Muhasebe eşitliği `initialTotalKurus + totalTopUpKurus = customers + pending + operators + commission` olarak genişler. Tarife ve %2 geçiş komisyonu korunur. Bu yeni talep ADR-0003'ün top-up kapsam dışı kararını günceller.

## Sözleşme geçişi

Önceki sözleşme immutable ve bakiye artırma fonksiyonu içermediğinden `HGSSettlementV2.sol` aynı Besu zincirinde yeni bir adresle deploy edilir. Veri koruma uygulama tercihi mevcut defteri atomik taşımaktır. Constructor, tanımlı müşterilerin ve kurumların bakiyelerini, komisyonu, pending toplamını ve eski geçiş durumlarını önceki sözleşmeden okur. Geçiş kimliklerinin tamlığı passageCount ile, tarife/signer ve toplamlar getter'larla karşılaştırılır. Eski contract, bloklar ve receipt'ler zincirde kalır. Yeni sözleşmenin `previousLedger` adresi ve manifest'teki önceki deploy bloğu/son blok ile API eski işlem geçmişini de okur. Eski defter fiziki olarak zincirde erişilebilir. Uygulamanın aktif instance'ı yeni defterdir.

Yeni kurulum doğrudan V2 kullanır. Mevcut kurulumda `demo-v2`, `--migrate-from=demo` ile açık geçişte oluşturulur. Signed deployment journal ve artifact/genesis/runtime doğrulaması devam eder. Eski ve yeni kaynak paketleri kendi creation/runtime eşleşmeleriyle doğrulanır. Zincir reseti ve volume silme bu kapsamda değildir.

## Arayüz

Geçiş sekmesinde HGS hesabı ve TL tutarı seçilen bakiye yükleme formu vardır. Bekleyen yükleme kimliği tarayıcıda korunur. Mutabakat ekranı toplam yüklemeyi ve gerçek işlem bağlantılarını, gözlemci `topUpBalance` çağrısını ve event'i gösterir. Dashboard ve gözlemci alt bilgisinde BBG664, Abdullah Canberk Ovayurt ve Şeyda Benli yer alır. Sekme ikonu mevcut HGS marka işaretinin 32×32 PNG sürümüdür.

## Kabul

Sıfır bakiye, başarılı yükleme, yetkisiz ve tekrar istek reddi, aynı hash'li API tekrarı, yükleme sonrası geçiş, toplam korunum ve gözlemci kanıtı gerçek Besu ve tarayıcıda doğrulanır. Legacy defterin tamamlanmış ve bekleyen geçişleri yeni deftere aktarılır. Canlı geçiş öncesi ve sonrası muhasebe ile geçmiş karşılaştırılır. Reset veya gerçek banka entegrasyonu yapılmaz.
