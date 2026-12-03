# ADR-0015 — Sekmeli çalışma alanları ve üç işlemli mutabakat

Tarih: 2026-12-03. **Durum: Accepted — kullanıcı üç işlemli akışı ve UI/UX yerleşim raporunu “tamam, bunu deneyelim” ile onayladı.**

## Akış ve veri koruma

Normal uygulama akışı register → collect → distribute olarak üç manuel transaction'dır. Dağıtım, sözleşmede operatör netini ve HGS komisyonunu atomik kesinleştirir. Ayrı confirm HTTP/yazma eylemi kaldırılır. Dağıtım sonrası uygulama mutabakatı tamamlanmış gösterir; yeni onay transaction'ı gönderilmez.

Mevcut değiştirilemez sözleşme ve kullanıcı defteri korunur; yeni sözleşme veya reset gerekmez. Sözleşmenin ham status=3 (DISTRIBUTED) alanı uygulama için terminaldir; ham status=4 ve ReceiptConfirmed event'i eski kayıtlarda okunabilir kalır. Ham zincir verisi SETTLED olarak değiştirilmez/uydurulmaz. Legacy confirmReceipt ABI'sinin kaynak panelinde görünmesi onun normal uygulama tarafından çağrıldığı anlamına gelmez. Bu sınır UI/rehberde açıklanır. Sözleşme fonksiyonunu fiziksel olarak kaldırmak gelecekte yeni deploy/migrasyon gerektirir ve bu teslimin parçası değildir.

## Yerleşim

- Ana gezinme Dashboard / Zincir Gözlemcisi.
- Dashboard: Geçiş / Geçmiş / Mutabakat sekmeleri. Araç/hesap ve aktif aşama yan yana; tam explorer yerine kısa gerçek işlem/blok kanıtı ve gözlemciye bağlamsal bağlantı.
- Üç iş adımı sekme değildir; durum göstergesidir. Sekme değişimi taslağı ve bekleyen işlemi korur; otomatik iş başlatmaz veya sekme değiştirmez.
- Gözlemci: blok listesi ve seçili panel; Özet / İşlemler / Teknik. İşlem ve sözleşme ayrıntıları aşağı eklenmek yerine seçili içerik alanını değiştirir. Breadcrumb, URL ve geri/ileri bağlamı korunur. Mobil blok listesi kompakt seçici olur.
- Gerçek tablist/tab/tabpanel, ok/Home/End klavye gezintisi, görünür odak; AA metin kontrastı, büyük dokunma kontrolleri, 320px reflow ve reduced-motion. Normal masaüstünde ana eylem ilk görünümde hedeflenir; zoom/mobilde doğal dikey kaydırma engellenmez.
- Geçmiş listesi arama/sayfalama kullanır; uzun ham veri/kod dışındaki iç içe kaydırma kutuları azaltılır.

## Kabul

İki yeni geçiş için toplam altı business transaction, dağıtımdan sonra yeni onay yok; eski demo ve sözleşme kimliği korunur. Taslak/bekleyen işlem sekme değişiminden etkilenmez. 1366×768 / 1440×900 ana eylem görünürlüğü ve 390px/320px reflow, sekme klavyesi, gözlemci blok/işlem/kod URL/geri-ileri, source verification, JSON indirme ve no-egress gerçek Besu/Chrome üzerinde sınanır. Tam WCAG sertifikasyonu iddia edilmez.
