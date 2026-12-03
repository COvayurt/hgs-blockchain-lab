# Block Observer kullanımı

Sayfa: **http://127.0.0.1:8080/explorer**. Üst menüdeki **Zincir Gözlemcisi** bağlantısıyla da açılır. Salt okunurdur; transaction göndermez, blok oluşturmaz ve demo bakiyesini değiştirmez.

1. Arama alanına ondalık blok numarası veya `0x` ile başlayan 64 hexadecimal karakterlik tam blok hash'i girin; **Bloğu bul** düğmesine basın. Kısaltılmış hash aranmaz. Numara ve hash aynı gerçek bloğu açar.
2. **Özet** sekmesinde hash, parent hash, zaman, gas tüketimi/limiti, base fee ve boyutu inceleyin. Parent hash bağlantısı veya önceki/sonraki düğmeleriyle gezinilebilir. Genesis'te önceki, güncel tip'te sonraki düğmesi devre dışıdır.
3. **Teknik** sekmesindeki **Transactions root**, **State root**, **Receipts root** değerleri gerçek Besu header verisidir. Root'ları göstermek inclusion proof doğrulaması anlamına gelmez.
4. **İşlemler** sekmesinde işlem satırına tıklayın. Gerçek sender/hedef, receipt, gas, event ve bilinen aktif HGS sözleşmesinde çağrılan fonksiyon/parametreler gösterilir. **İşlem girdisi ve temel veriler** altında ham calldata, native tutar ve nonce görülebilir. Bilinmeyen ABI için fonksiyon adı uydurulmaz.
5. **Teknik** sekmesinde **Blok verilerini JSON olarak görüntüle** bölümünde API'nin sunduğu blok alanlarını açın. Bu seçilmiş public alanların JSON'udur; genel amaçlı RPC konsolu değildir.

URL örnekleri:

```text
/explorer?block=42
/explorer?block=<tam-blok-hash>
/explorer?block=42&tx=<tam-transaction-hash>
```

URL doğrudan açılabilir, yenilenebilir ve browser geri/ileri düğmeleriyle gezilebilir. Soldaki canlı liste yaklaşık 5 saniyede yenilenir; seçilmiş tarihsel blok otomatik başka bloğa geçmez. Önceki blokları getir listeyi sayfalar; **Canlı listeye dön** veya **Son bloğa git** tekrar son verilere götürür.

Geçersiz giriş, bulunamayan blok ve RPC bağlantı hatası ayrı mesajlarla gösterilir. Başarısız aramada eski blok yeni sonuçmuş gibi tutulmaz. Yeniden dene, aynı sorguyu tekrar okur. Eski veya boş bloklar da gerçek geçmişin parçasıdır; yeni 24 saatlik boş blok beklemesi eski blokları silmez.

## Sözleşme kodunu inceleme

İşlem ayrıntısındaki **Sözleşme kodunu incele ↗** düğmesine basın. Bilinmeyen hedefte düğme **Hedef adresin kodunu incele ↗** olarak görünür; her adres sözleşme sayılmaz. Normal hesapta çalışan kod olmadığı açıkça belirtilir.

- **Kaynak kod:** `HGSSettlement.sol` ve derlemeye katılan OpenZeppelin import dosyaları seçilebilir.
- **ABI:** constructor, fonksiyon, event ve error tanımları JSON olarak görülür.
- **Bytecode:** gerçek Besu state'inden okunan runtime kodu ve hash'i; eşleşmiş build'in creation bytecode'u ayrıca açılır.
- **Derleme bilgileri:** solc sürümü, London EVM hedefi, optimizer ve kaynak digest'i.

**Yerel build doğrulandı** etiketi; aynı kaynakların aynı compiler input'uyla build sırasında derlenmesi, gerçek deploy transaction'ındaki creation bytecode ve constructor immutable değerleri uygulanmış tam runtime'ın ağ koduyla eşleşmesi anlamına gelir. Bu harici Blockscout/Sourcify doğrulaması veya güvenlik denetimi değildir. Eşleşmeyen ya da yerel deploy kaydı bulunmayan adrese verified kaynak gösterilmez; gerçek bytecode incelenebilir.

Kaynaklar public build paketinden gelir; kaynak dosyası her blokta tekrar tutulmaz. Runtime kodu panelde yazan güncel gözlem bloğundan okunur; seçilmiş eski bloğun historical state'i olduğu iddia edilmez. `contract` query parametresi seçimi URL'de korur; doğrudan açılışta block/tx ilişkisi de kontrol edilir. UI rol seçimi, finansal hareketler ve imzalama simülasyon sayfasında kalır.

## Sekmeli inceleme ve mobil görünüm

Blok/işlem/sözleşme ayrıntıları aynı sağ panelde birbirinin yerine açılır; sayfanın altına yığılmaz. Breadcrumb seçili blok ve işleme dönmenizi sağlar. `tab=technical` veya `tab=transactions` URL'de saklanabilir; doğrudan transaction URL'si İşlemler'i seçer. Root verileri Teknik'tedir. Mobilde soldaki liste yerine Blok seç menüsü kullanılır; önceki sayfa kontrolüyle daha eski bloklara ulaşılır. Kod panelinin Kaynak/ABI/Bytecode/Derleme sekmeleri ve kaynak dosyası seçimi korunur. Ok tuşları ve Home/End sekme odağını/aktif paneli değiştirir.
