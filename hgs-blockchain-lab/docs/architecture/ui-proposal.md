# Türkçe dashboard yerleşim önerisi

Durum: UI tasarımı ADR-0006 kapsamında 2026-11-25 tarihinde kullanıcı tarafından onaylandı. Bu çizim wireframe'dir; çalışan ekran veya sahte canlı veri değildir.

```text
┌────────────────────────────────────────────────────────────────────────┐
│ HGS Blockchain Lab      Yerel eğitim demosu      Ağ: gerçek Besu        │
│ Simüle TL muhasebesi    Chain ID / bağlantı / son güncelleme            │
├───────────────────────────────┬────────────────────────────────────────┤
│ HGS SİMÜLASYONU                │ BLOKZİNCİR EXPLORER                   │
│ Sürücü: Ayşe                  │ Güncel yükseklik / 4 validator        │
│ Yol: KGM / Otoyol A.Ş.         │ İşlem gönderen ≠ block proposer       │
│ Bakiye / geçiş ücreti          │                                        │
│ Araç → gişe (basit SVG)        │ Gerçek block kartı → sonraki block     │
│ Geçiş Yap                     │ Hash / parentHash / timestamp / tx sayısı│
│                               │                                        │
│ Aktif kurum: KGM / PTT / ...   │ Seçilen block                          │
│ Duruma uygun TEK ana eylem     │ Block hash / parent / tx listesi        │
│ Taslak→Kayıt→Tahsil→Dağıt→Onay │                                        │
│                               │ Seçilen transaction                    │
│ Müşteri / pending / net / PTT  │ Hash / from / to / status / block       │
│ Kısa muhasebe akışı            │ Gas used / effective gas price / events│
├───────────────────────────────┴────────────────────────────────────────┤
│ Seçili geçişin gerçek transaction geçmişi ve kurum etiketleri          │
│ Geçiş ID / contract adresi / dışa kopyala / son doğrulama block'u       │
└────────────────────────────────────────────────────────────────────────┘
```

Masaüstünde yaklaşık %45 simulator/%55 explorer; dar ekranda dikey bölümler ve erişilebilir sekmeler. Block/tx ayrıntıları inline panel veya dialog olur; temel gezinme bir router bağımlılığı gerektirmez.

Kurum paleti önerisi: KGM mavi, PTT amber, Otoyol teal, ERG mor; müşteri koyu nötr, ağ slate. Renk her zaman metin/ikon/şekille desteklenir. Native CSS ve küçük SVG bileşenleri; harici component kit, chart engine ve animasyon paketi başlangıçta yok. Sistem fontları kullanılır.

## Etkileşim kuralları

- “Geçiş Yap” yalnız zincir dışı istek yaratır. “Henüz blokzincire gönderilmedi” açıklaması gösterilir.
- Sonraki butonlar tam kullanıcı talebindeki Türkçe metinleri kullanır. İlgili kurum ve state uygun değilse sebep anlaşılır biçimde gösterilir.
- Submission sırasında işlem paketi/loader; hash geldikten sonra kopyalanabilir gerçek hash; receipt sonrasında gerçek block vurgusu.
- Finansal akış: tahsilatta müşteri→pending; dağıtımda pending→operator+PTT. Değerler receipt/state sonrası kesinleşir. Alındı onayında yeni para animasyonu yoktur.
- Draft, pending transaction ve settled passage açıkça farklı statülerdir. RPC koptuğunda son verinin block ve zamanı görünür; eski veri “canlı” gösterilmez.
- Son 10 block başlangıç görünümü, daha eski için bounded pagination. Block kartları hash/parent bağına göre bağlanır. Boş veya çok işlemli block'lar doğru gösterilir.
- Passage geçmişi dört iş transaction'ını, ikinci passage kendi dört transaction'ını gösterir. Deploy ayrı teknik kayıt olabilir.
- Öğretici kısa metin: “Validator'lar blok üretir. Bir blok sıfır, bir veya birden çok işlem içerebilir.”
- Validator panelinde yapılandırılmış validator kümesi, erişilen head/peer bilgisi ve destekleniyorsa gerçek proposer istatistiği. Yapılandırılmış kurum etiketi ile gerçek RPC observation ayırt edilir.

## Erişilebilirlik ve hareket

Klavye focus, semantik button/list/dialog, aria-live kısa status, okunabilir kontrast ve tam hash kopyalama gerekir. Reduced-motion ayarında nesne hareketi kapanır; akış okları, tutarlar ve status kalır. Animasyon paragraf hareket ettirmez ve network gerçeğinin yerine geçmez.

## Onay konusu

İki panelli görünüm, native CSS/SVG, ek UI/animation framework kullanmama ve polling önerisi. Component library veya maddi yerleşim değişikliği sonraki onaya gider. Uygulama onaydan sonra gerçek verilerle hazırlanıp görsel olarak kontrol edilecektir.

## ADR-0014 uygulanan arayüz eki

Sürücü yerine araç/plaka seçilir; kişi ve hesap kendiliğinden eşleşir. Aynı kişinin birden çok aracı aynı bakiye kartını kullanır. Okuma deneyleri daraltılabilir paneldedir. Tahsilat başlamadan yetersiz bakiye/kimlik çelişkisi yerel uyarıyla sonlanır; backend kayıt öncesi yeniden kontrol eder.

Aktif aşamanın yanında sıradaki kurum/görev gösterilir. Araç okuma animasyonu ve kayıt receipt'ine bağlı gişeden çıkış ayrı; tahsilat, HGS komisyonu/net dağıtım ve operatör onayı ayrı işlem sahnesidir. Hareket başlangıcı kullanıcı eylemidir, başarı gerçek receipt sonrası gösterilir; tarihsel kayıt seçimi sahneyi yeniden oynatmaz. Mobil geçiş defteri iki sütunlu satırlara dönüşür. İşlem beklerken geçiş seçimini değiştirmek engellenir.

Ağ başlığında sağlıklı/işlem bekleyen durum ayrımı görünür. Bağlantı hatasında son doğrulanmış veri ve blok gösterimi korunur. Geçiş tablosu ve seçili geçişin salt okunur kanıt indirmesi eklenmiştir. Yerel plaka etiketi zincir kanıtı sayılmaz; eski kayıtlara plaka uydurulmaz. Banka/hesapsız araç/otomatik ilerletme/replay arayüzü yoktur.

## ADR-0015 sekmeli yerleşim

Üç iş aşaması kayıt/tahsilat/dağıtım olarak tek durum göstergesidir; ayrı kabul/onay transaction'ı yoktur. Dashboard Geçiş/Geçmiş/Mutabakat sekmeleri tek aktif panel gösterir. Geçişte araç ve ana eylem yan yana; geçmiş ve kurum gelirleri bu panelin altına yığılmaz. Tam explorer yerine gerçek son işlem/blok bağlantısı bulunur. Geçmiş altı satır/sayfa ve arama sunar.

Gözlemci masaüstünde altı blokluk sayfalı liste + seçili içerik; mobilde Blok seç menüsüdür. Özet/İşlemler/Teknik sekmeleri; işlem ve sözleşme ayrıntısı birbirinin yerine açılır. Tam hash kopyalanır, kimlik/ham alanlar gerektiğinde açılır. Kod/JSON sınırlı iç kaydırma alanıdır. Sekme rolleri/roving focus/ok-Home-End ve resize ile ölçülen sticky header korunur. 320px reflow ve reduced-motion sınanır. Tam WCAG uygunluk sertifikasyonu yoktur.
