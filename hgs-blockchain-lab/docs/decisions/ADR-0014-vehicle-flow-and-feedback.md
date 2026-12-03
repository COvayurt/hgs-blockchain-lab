# ADR-0014 — Plaka eşleştirmesi, erken bakiye kontrolü ve işlem geri bildirimi

Tarih: 2026-12-03. **Durum: Accepted — kullanıcı revize kapsamı “Tamam güzel devam edelim” ile onayladı.**

## Karar ve kapsam

Temel uygulama hgs-blockchain-lab olarak kalır. Diğer projeden araç/plaka eşleştirmesi ve ilgili hata senaryoları uyarlanır; Java backend, banka, PostgreSQL, otomatik iş ilerletme ve kalıcı işlem kuyruğu taşınmaz. HGS tahsil eder, %2 komisyon ayırır, operatöre net gelir dağıtır; dört kurum adımı manuel kalır.

Sentetik plaka → kişi/HGS hesabı eşleştirmesi uygulama konfigürasyonundadır. Plaka/etiket Solidity calldata'sına eklenmez. Yeni sürümün kayıt isteği plakayı zorunlu taşır; backend hesapla eşleşmesini doğrular. Aynı müşteri birden çok araç kullanabilir. Eski zincir kayıtlarında plaka bulunmadığı açıkça gösterilir; tarayıcıdaki yeni geçiş eşleştirmesi yalnız yerel sunum bilgisidir.

İlk register transaction'ından önce, güncel müşteri bakiyesinden henüz tahsil edilmemiş kayıtların taahhütleri düşülür. API yazıları sıralanır; gönderilip sonucu beklenen kayıtlar da geçici rezervasyon olarak hesaba katılır. Tahsilat öncesi güncel bakiye tekrar okunur. Red durumunda imza/broadcast yapılmaz. Sözleşmenin mevcut muhasebe/yetki kontrolleri son savunmadır. Bu garanti uygulamanın yönettiği signer/istek akışı içindir; dışarıdan gönderilen transaction'ın revert olması blokta bulunmasını engellemez. Restart sırasında belirsiz gönderimleri kalıcı kurtarma bu kapsamda değildir.

Araç yaklaşma/plaka okuma, kayıt/receipt bekleme, tahsilat, dağıtım ve alındı onayı ayrı görsel durumlardır. Onay görselleri gerçek receipt/state değişimini izler. Animasyon kullanıcı isteğiyle başlar; geçmişe bakma veya polling geçmiş işlemleri tekrar oynatmaz. Reduced motion ve animasyon kapatma korunur.

Geçiş tablosu kişi/araç/ücret/aşama bilgisini gösterir. Seçili geçişin gerçek transaction/receipt kanıtları JSON olarak indirilebilir. Bu dosya replay, yeni senaryo veya bağımsız doğrulama değildir; yerel araç etiketiyle zincir kanıtı ayrılır.

Normal runtime'da yalnız kullanıcının başlattığı HGS işlemleri gönderilir. Polling, sağlık kontrolü, animasyon ve dışa aktarma transaction üretmez. İlk deploy ve açıkça çalıştırılan doğrulama testleri teknik istisnalardır. QBFT 2 saniye/boş blok 86400 saniye ayarı ve localhost/no-egress sınırı korunur. Reset yoktur.

## Kabul

- Plaka/kişi veya etiket uyuşmazlığı ve geçersiz güzergâh broadcast öncesi reddedilir.
- Yetersiz bakiyeli kayıt zincir yüksekliğini/geçiş sayısını değiştirmez; ardından yeterli bakiyeli işlem aynı zincirde başarılıdır.
- Tekrarlanan geçiş isteği ikinci tahsilat/transaction üretmez.
- Manuel iki geçiş, %2 komisyon, muhasebe eşitliği, explorer/source paneli ve restart korunur.
- Masaüstü/mobil akış, hata geri bildirimi, animasyon durumları ve kanıt indirme sınanır.
- Doğrulama kullanıcı demo defterini değiştirmeyen ayrı test instance'ında yapılır.
