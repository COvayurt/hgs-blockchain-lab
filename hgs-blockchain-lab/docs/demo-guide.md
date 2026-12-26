# Demo kılavuzu

**Bakiye yükleme (ADR-0016):** Geçiş sekmesinde HGS bakiye yükle bölümünü açın, hesap ve TL tutarı seçin, Bakiye yükle düğmesine basın. PTT imzalı onaylı zincir işlemi oluşur. Yüklemeden sonra yeni geçişe devam edebilirsiniz. Yükleme geçmişi Mutabakat altında, ilgili işlem de Zincir Gözlemcisi'nde bulunur.

**Güncel kullanım ADR-0015:** Dashboard Geçiş/Geçmiş/Mutabakat sekmeleri; iş sırası kayıt → tahsilat → dağıtım ve tamamlanmadır. Ayrı alındı-onayı düğmesi yoktur. Bu dosyanın önceki teslimlere ait dört adım açıklamaları tarihsel bağlamdır; en alttaki güncel sekmeli kullanım esas alınır.

## Block Observer gösterimi — 2026-11-28

Üst menüden **Block Observer** veya http://127.0.0.1:8080/explorer açılır. Gerçek bir işlem bloğunun numarası ve ardından hash'i aranır; aynı block hash/root/işlem içeriğine ulaşıldığı gösterilir. Parent bağlantısı, işlem receipt'i ve HGS fonksiyon/input/event çözümlemesi incelenir. Üç root bütünlük taahhüdüdür; bu ekran inclusion proof doğrulaması yapmaz. JSON görünümü açılabilir; browser geri/ileri ve doğrudan URL desteklenir. Ayrıntı [rehberde](user-guide/block-observer.md).

Canlı demo başlangıç senaryosunda olmak zorunda değildir. Bu geliştirme öncesi kullanıcı demo'sunda Ayşe400 TL ve bir tamamlanmış KGM geçişi vardı; testler ayrı instance'ta koşar. Yeni başlangıç için mevcut defteri veya zinciri kendiliğinden resetlemeyin. Aşağıdaki 26 Kasım kaydı ilk teslim durumudur.

Durum: 2026-11-26. Sözleşme/API/component ve iki geçişin gerçek Chrome browser kabulü geçti. Arayüz http://127.0.0.1:8080 üzerinde. Demo adımları ayrı E2E ledger'ında doğrulandı; aktif demo500 TL ile korunuyor. Başlatma komutları user-guide/local-setup.md içindedir.

## Gösterim hedefi

Simüle TL muhasebesi ile gerçek Besu transaction'ını ayırt ederek iki geçişi tamamlamak. Bu eğitim modeli gerçek bankacılık/ödeme değildir. Dört container tek host üzerinde olduğundan gerçek kurum bağımsızlığı gösterilmez.

## Ön koşullar

Onaylı mimari; dört healthy validator ve doğru chainId/genesis; deploy edilmiş doğru contract; constructor Ayşe bakiyesi 500 TL; API signer binding hazır; localhost web. Demo sıfırlamak için otomatik veri silme yapılmaz; yeni reset isteği ayrıca açık onay gerektirir.

## KGM geçişi

1. Ayşe ve KGM seç, “Geçiş Yap”: araç/gişe ve sentetik geçiş ID görünür; zincirde henüz kayıt yok.
2. KGM seç, “Geçişi Onayla ve Blokzincire Kaydet”: gerçek registerPassage receipt, sender, hash, block ve REGISTERED.
3. PTT/HGS seç, “Tahsilat Yap”: Ayşe 400 TL; pending 100 TL; COLLECTED.
4. PTT/HGS ile “Geliri Dağıt”: pending 0; KGM 98 TL; PTT 2 TL; DISTRIBUTED.
5. KGM seç, “Alacağı Onayla”: SETTLED; bakiye değişmez. Dört transaction explorer'da incelenir.

## Otoyol A.Ş. geçişi

“Yeni geçişe hazırlan” ile yeni zincir dışı talep oluşturun, Otoyol A.Ş. yolunu seçin. Aynı adımlar Otoyol kurumu ile: ücret 250 TL, komisyon 5 TL, net 245 TL. Son tablo Ayşe 150/KGM 98/Otoyol 245/ERG 0/PTT 7 TL ve pending 0; toplam 500 TL.

## Explorer anlatımı

Passage history'den bir gerçek transaction aç; from ile contract adresini, receipt status/gasUsed ve decoded event'i göster. Block'a geç; hash/parentHash/timestamp ve transaction listesini incele. Komşu block'un parent bağıyla ilişkisini göster. Validator kümesi/proposer istatistiği destekleniyorsa gerçek RPC verisiyle açıklanır. İşlem gönderen kurum block proposer değildir. Kullanıcı işlem gönderir; validator'lar block üretir. Empty block veya aynı block'ta çok transaction olabilir.

## Kalıcılık gösterimi

Veri silmeden servisleri restart et; aynı genesis, contract, sekiz business transaction ve final bakiyeleri tekrar oku. Normal restart reset değildir. İlk dependency/image edinimi sonrası internet olmadan başlatmayı ayrıca doğrula. Yanlış chain/RPC error durumunda ekranın açık hata/stale state davranışı gösterilir.

Gerçek deployment/smoke/API transaction kanıtları testing/evidence içinde; iki geçişin sekiz UI transaction hash'i e2e.json içinde kaydedildi. Aktif demo sözleşmesi testler tarafından tüketilmedi; Ayşe 500 TL ile başlıyor. Yerel browser taslağı yalnız geçiş talebidir; tarayıcı kapansa da zincire yazılmış geçmiş explorer üzerinden tekrar okunur.

## Araç/plaka akışı (ADR-0014)

Araç/plaka listesinden sentetik aracı seçin; kişi ve HGS bakiyesi otomatik eşleşir. Ayşe'nin iki aracı aynı hesabı kullanır. Mehmet/Zeynep'in sıfır bakiyeli araçlarında Geçiş Yap, yalnız yerel uyarı üretir; zincire işlem göndermez. Plaka okuma deneyi bölümünde yalnız plaka okuma veya etiket/plaka çelişkisi seçilebilir. Hesapsız araç yoktur.

Yeterli bakiyede araç yaklaşır, plaka okunur, zincir dışı talep oluşur. Operatör → HGS → HGS → operatör sırasıyla kayıt, tahsilat, dağıtım ve alındı onayını elle yürütün. Araç kayıt onayında çıkar; mali mutabakat ayrı animasyonla devam eder. Onaylar gerçek receipt sonrası gösterilir. Eski geçişleri açmak animasyonu tekrar oynatmaz. Animasyon anahtarını veya reduced-motion tercihini kullanabilirsiniz.

Geçiş defterinden kayıt seçilebilir. Geçiş kanıtlarını indir, gerçek zincirden işlem/receipt özetlerini ve muhasebe gözlemini JSON olarak alır; yeni işlem göndermez. Plaka tarayıcıdaki yerel etikettir ve bağımsız zincir kanıtı değildir; eski veya başka tarayıcı kayıtlarında plaka kaydı yok yazılır. Dışa aktarma replay veya geri yükleme değildir.

Normal runtime yalnız kullanıcı HGS adımlarını gönderir. Ekran yenileme, plaka animasyonu, explorer ve sağlık kontrolleri blok üretmek için transaction göndermez. İlk deploy ve elle başlatılan test transaction'ları teknik istisnalardır. Boş blok beklemesi 24 saattir; tamamen kapalı değildir.

## Güncel sekmeli kullanım (ADR-0015)

Dashboard Geçiş sekmesinde araç/hesap solda, aktif aşama ve tek ana eylem sağdadır. Geçmiş sekmesinde arama/sayfalama, seçili geçişin gerçek transaction bağlantıları ve JSON kanıt indirme bulunur. Mutabakat sekmesi operatör/HGS gelirleri ile validator özetini gösterir. Sekmeler taslağı veya bekleyen isteği silmez, otomatik işlem başlatmaz. İş aşamaları sekme değildir: kayıt → tahsilat → dağıtım; üçüncü transaction'dan sonra mutabakat tamamdır. Ayrı Alacağı Onayla düğmesi veya confirm HTTP yazısı yoktur.

Mevcut sözleşme korunur: ham DISTRIBUTED=3 uygulamada terminaldir; eski SETTLED=4 ve ReceiptConfirmed geçmişi salt okunur kalır. Yeni sözleşme, reset veya geçmiş silme yapılmaz. Kaynak panelinde eski confirmReceipt fonksiyonunun bulunması normal uygulamanın onu çağırdığı anlamına gelmez.

Zincir kanıtı bağlantısı gözlemciyi ilgili blok/işlem seçili açar. Özet blok bilgilerini, İşlemler liste/seçili transaction'ı, Teknik root/JSON verisini gösterir. Sözleşme kodu aynı alanda açılır; breadcrumb veya Kod görünümünü kapat önceki işleme döndürür. Mobilde blok listesi Blok seç kontrolündedir. Sekmeler sol/sağ ok, Home/End ve Tab ile gezilebilir. Erişilebilirlik iyileştirmeleri tam WCAG uygunluk sertifikasyonu değildir.
