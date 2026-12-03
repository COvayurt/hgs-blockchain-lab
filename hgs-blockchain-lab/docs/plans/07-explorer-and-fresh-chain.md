# Ayrı blok gezgini ve taze zincir — değişiklik planı

## 2026-12-02 — Taze zincir onayı ve uygulaması

Kullanıcı somut veri kaybı ve yedek kapsamına “olur” yanıtıyla ayrıca onay verdi; [ADR-0013](../decisions/ADR-0013-approved-chain-reset.md) Accepted. Servisler durdurularak beş volume ve ağ/anahtar/deployment metadata'sı `.local/backups/pre-reset-20261202T182122Z/` altında yedeklendi; arşivler tamamen okunup SHA-256 ile doğrulandı. Geri yükleme testi yapılmadı. Onaylı confirmation dalı exit0 ile çalıştırıldı; yeni kimlikler ve genesis ile demo 50000 kuruş/sıfır geçişte açıldı. ChainId/London/zero-fee/dört validator/24 saat bekleme/localhost/no-egress korunur; eski 9049 transition'ı taşınmaz. `.env`, kaynaklar ve eski ayrı test fixture'ları korundu. Son doğrulama sonucu [progress](../progress.md) içindedir. Aşağıdaki reset bekleme kayıtları bu onaydan önceki tarihsel aşamalardır.

## Kaynak kodu paneli onayı — ADR-0012

Son kabul tamamlandı:60 unit ve gerçek API/Chrome/runtime/no-egress geçti. Source ve import seçimi, ABI/runtime/compiler, URL/reload/mobile kontrol edildi. `contract-source-verification.json`15 güncel kanıtı bağlar;65 gereksinim izlenir. Kullanıcı defteri değişmedi; reset ayrı kalır.

Kullanıcı Blockscout örneğiyle sözleşme kaynak kodunu gözlemleme istedi. Önceki source-viewer kapsam dışı kayıtlarının üzerine bu yeni onay geçti. Observer'da block→tx→contract bağlantısıyla HGS/import kaynakları, ABI, creation/runtime bytecode ve compiler bilgileri uygulanır. Kaynak public build paketinden gelir; compiler yeniden derleme ve gerçek deploy/immutable-runtime eşleşmesi yapılır. Runtime bytecode güncel gözlem bloğundandır; historical-state veya dış verification iddiası yok. Reset kapsam dışı/onaya bağlı kalır. Test ve son durum progress/ADR-0012/REQ-065 kayıtlarındadır.

## Güncel kapsam — 2026-11-28

Block Observer teslimi uygulandı. API15/web19/contract17 testleri ve gerçek Besu API integration geçti. Son CSS/kontrast kaynağıyla Chrome kabulü 23.1 saniyede geçti: block numara/hash, header/root, calldata/event, direct URL/tx reload/back-forward, genesis, malformed/404/503-retry, mobile ve servis restart. [observer.json](../testing/evidence/observer.json) ve [e2e.json](../testing/evidence/e2e.json) kanıttır; 24 saatlik soak veya Merkle proof doğrulaması değildir. Yeni sayfa mevcut zincirde çalışır; reset yapılmadı. Aşağıdaki onaylı güncel kapsam, önceki geniş taslaktaki reset/source-viewer işlerini içermez.

Kullanıcı ayrı Block Observer'ın uygulanmasını açıkça istedi; ADR-0011 Accepted. `/explorer` üzerindeki read-only blok arama/inceleme, root/header ve işlem çağrısı çözümleme kapsamı uygulanıyor. Yeni dependency, mimari servis veya consensus değişimi yok. Reset/kimlik silme ve ayrı Solidity kaynak/bytecode sayfası bu onayın parçası değildir; reset çalıştırılmayacak. Aşağıdaki ilk taslak, önceki geniş talebin tarihsel kapsamını korur; güncel kabul ADR-0011 ve REQ-064 ile sınırlıdır.

Tarih: 2026-11-27. Durum: taslak; sayfa yerleşimi ve destructive reset kapsamı için kullanıcı onayı bekliyor. Uygulama kodu veya blockchain verisi değiştirilmedi. AGENTS.md dosyalarının oluşturulması ayrıca kullanıcı tarafından açıkça istendi ve tamamlandı.

## Amaç

Kullanıcının ek isteği: bloktaki işlemden ilgili sözleşmeye ulaşılmalı; contract adresi, decode edilmiş fonksiyon/input, event'ler ve sözleşme kodu incelenebilmelidir. Kaynak kod her blokta tekrar saklanıyormuş gibi gösterilmez.

Simülatörden ayrı, numara veya hash ile blok aranan ve gerçek blok içeriğinin incelendiği bir sayfa. Kullanıcı ayrıca zinciri genesis'ten başlatmak istiyor; veri kaybı kapsamı onaylandıktan sonra kontrollü yeni ağ kurulacak.

## Mevcut durum ve kapsam

Dashboard içindeki Explorer son/önceki blokları ve işlem detaylarını gösteriyor; ayrı sayfa ve serbest arama formu yok. API `/api/blocks/:value` üzerinden blok numarası veya 32-byte hash kabul ediyor, Besu `eth_getBlockByNumber` / `eth_getBlockByHash` çağırıyor. `BlockDTO` şu an number/hash/parentHash/timestamp/gasUsed/transactions alanlarını taşıyor; root alanlarını browser'a vermiyor.

Gerçek Besu #9069 bloğunda 2026-11-27 salt okunur RPC incelemesi `transactionsRoot`, `stateRoot`, `receiptsRoot` alanlarının varlığını doğruladı. Bu blok numarası tarihsel kanıttır; yeni zincirden sonra beklenmemelidir. Kendi Merkle tree implementasyonumuz veya inclusion proof doğrulama ekranımız yok. Root'ları Besu hesaplar; root görüntüleme proof doğrulaması diye sunulmaz.

## Teknolojiler ve bağımlılıklar

Sözleşme incelemesi için mevcut ethers ABI parsing kullanılacak; yeni decode kütüphanesi eklenmeyecek. Deploy işlemi `to=null` ve receipt `contractAddress` ile, normal çağrı hedef adres/input ile ayrılacak. Her hedef adres sözleşme sayılmayacak. Bilinen HGS ABI'si için fonksiyon ve giriş parametreleri çözümlenecek; bilinmeyen/verisi çözülemeyen çağrıda ham input ve açık durum gösterilecek. Ayrı sözleşme görünümünde adres, deploy bilgisi, ağdan okunan bytecode ve projedeki Solidity kaynağı ayrıştırılacak; kaynak gösterimi otomatik source verification diye sunulmayacak. Bytecode için block tag açık yazılacak; historical state bulunamaması doğru hata olarak gösterilecek. Bu özellikler henüz uygulanmadı.

Mevcut React/TypeScript/Vite, native CSS, Fastify ve ethers. Yeni router/UI/chart kütüphanesi, veritabanı, servis veya image ana sürümü önerilmiyor. Blok arama Besu'nun desteklenen RPC erişimini kullanır; bunun için ikinci bir Merkle root sistemi veya harici block index tutulmaz. Root alanları gerçek RPC cevabından DTO'ya eklenir.

## Önerilen sayfa yerleşimi

Adres `/explorer`; üst menüde **Simülasyon | Blok Gezgini**. Mevcut renkler, tipografi ve kart stili korunur. NGINX SPA fallback ve doğrudan URL açılışı test edilir; yeni router paketi gerekmez.

```text
Simülasyon | Blok Gezgini                  Ağ / güncel yükseklik

Blok numarası veya 0x… hash [____________________] [Ara]

Son bloklar / sayfalama      Seçilen blok #...
#... hash · işlem sayısı     Hash / parent hash / tarih
#... hash · işlem sayısı     Gas used / gas limit / işlem sayısı
                            [Önceki blok] [Sonraki blok]

Transactions root | State root | Receipts root
Gerçek değer + her birinin tek cümlelik Türkçe açıklaması

Bloktaki işlemler → mevcut gerçek işlem/receipt/event ayrıntıları
Genişletilebilir blok verileri (API JSON)
```

Arama numara veya tam hash kabul eder; invalid input, bulunamadı, loading ve RPC hataları farklı gösterilir. Genesis'te önceki blok, tip'te sonraki blok butonu devre dışıdır. Hash/numara ile doğrudan paylaşılabilir URL, back/forward, mobile ve klavye erişimi kabul testine dahildir. Sonuçlar numara/hash üzerinden aynı bloğa gitmelidir. Bilinmeyen bloğa sahte alan üretilmez.

## Reset önerisi ve veri kaybı kapsamı

İncelenen mevcut komut: `npm run reset` **DRY RUN**, hiçbir veri silmedi. Gerçek confirmation ile script şunları kaldırır:

- Compose projesinin dört Besu data volume'u ve deployment volume'u: `hgs-blockchain-lab_kgm-data`, `ptt-data`, `otoyol-data`, `erg-data`, `deployment` (hepsinde aynı proje prefix'i).
- `.local/network`, `.local/secrets`, `.local/deployment`: üretilmiş genesis/node kimlikleri, kurum/demo key'leri ve host deployment verisi.

Sonuç: aktif ağdaki bütün eski blok/transaction/geçiş/bakiyeler kaldırılır; yeni validator ve business key'leri, genesis ve contract adresi üretilebilir. Dedicated chainId, London, dört validator, zero-fee, 24 saat empty-block beklemesi ve localhost/no-egress tercihi korunur. Ayşe yeni demo'da 50000 kuruş ve sıfır geçişle başlar. Deploy gerçek transaction olduğundan zincir sürekli #0'da kalmaz.

Öneri: onay sonrası **önce servisleri durdurarak tutarlı yerel yedek** (dört chain volume'u, deployment ve ilgili metadata/key'ler) al, dosyaları `.local/backups/` altında dar izinlerle tut ve arşiv okunabilirliğini/dosya listesini doğrula; sonra yalnız yukarıdaki proje verisini resetle. Yedek secret içerir; repo'ya veya dış servise gönderilmez. Yedek alma burada henüz uygulanmadı; geri yükleme testi yapılmış sayılmaz.

`.env`, runtime/browser indirmeleri, source/docs, test kanıtları ve ilgisiz Docker kaynakları korunur. Compose dışındaki eski permissioning/fail-closed fixture'ları silinmez; yeni genesis ile eski permission fixture yeniden kullanılmaz. Gerektiğinde yeni ağa ait ayrı fixture oluşturulur, eskisi durdurulmuş kayıt olarak tutulur. Eski test kanıtları tarihsel kalır; yeni ağa yeni rapor üretilir. Global prune yoktur.

## Uygulama adımları

1. Kullanıcı sayfa yerleşimini ve yedek sonrası yukarıdaki veri/kimlik resetini onaylar. Başlangıçtaki reset-onay kuralı nedeniyle confirmation flag bu onaydan önce kullanılmaz.
2. Kararı ADR'ye Accepted olarak kaydet; master/ilgili alt planlar ve traceability kapsamını güncelle.
3. API DTO'ya gerçek root/gasLimit gibi seçilen header alanlarını ekle; mevcut read-only endpoint'i kullan.
4. Ayrı sayfa, menü, arama/direkt URL, parent/komşu bloklar, gerçek işlem detayları ve root açıklamalarını uygula.
5. Hedefli API/frontend testleri ve mevcut gerçek ağda browser arama akışını doğrula. Root görüntülemeyi proof doğrulamasından ayır.
6. Kontrollü yedek al; onaylı tam reseti uygula; yeni template ile init/build/up/deploy. Eski 9049 transition'ını yeni ağa taşıma.
7. Yeni ağda dört validator/zero-fee/24h config/idle/işlem/persistence ve yeni gezgini test et. Test geçişlerini ayrı sözleşmelerde çalıştır; aktif yeni demo'yu 500 TL başlangıcında koru.
8. Yeni genesis/contract manifest, test raporları ve belgeleri güncelle. Yedekten geri yükleme yapılmadıysa bunu ayrıca belirt.

## Beklenen teslimatlar ve kabul kriterleri

- Ayrı `/explorer` sayfası; numara/hash aynı gerçek bloğu açar; doğrudan URL/back/forward çalışır.
- Gerçek hash/parent/timestamp/gas/işlemler ve üç root alanı; işlem detayları açılır. Arama indeksi ile root bütünlük taahhüdü doğru ayrılır.
- Hatalar, genesis/tip sınırları, boş bloklar, mobil ve reduced motion davranışı test edilir.
- Onaylı yedek/reset sonrası dört node'lu gerçek yeni ağ; yeni demo 50000 kuruş/0 geçiş. Ağa özgü test verisi veya eski hash yeni ağmış gibi sunulmaz.
- AGENTS.md yeni oturum için kaynakları ve onay sınırlarını gösterir; ephemeral bakiyeyi kalıcı varsayım yapmaz.

## Test stratejisi

API root alanlarının gerçek RPC cevabıyla eşleşmesi; numara/hash araması, 400/404/RPC hata ayrımı. Frontend arama/loading/error/roots/komşular testleri; Chrome üzerinde doğrudan URL, back/forward, transaction geçişi ve mobile. Gerçek yeni Besu ağı ve persistent restart testleri; backup arşiv kontrolü. Destructive işlem başarısı gerçekleşmeden veya testler koşmadan Pass yazılmaz.

## Bilinen sorunlar

Tam reset eski canlı blok bağlantılarını yeni ağda geçersiz kılar. Yedekten erişim/geri yükleme ayrı işlemdir. Merkle proof üretme/doğrulama, hesap bazında geçmiş state sorgulama veya harici indexing MVP'nin bu genişlemesine dahil değildir. Eski permission fixture yeni genesis ile uyumsuz olabilir; veri silmeden ayrı fixture gerekir. Ortamda tek host bağımsızlık sınırı sürer.

## Resmî kaynaklar

Erişim 2026-11-27: [Besu ETH RPC](https://docs.besu-eth.org/public-networks/reference/api/eth), [Merkle Patricia Trie ve üç root](https://ethereum.org/developers/docs/data-structures-and-encoding/patricia-merkle-trie/). Kaynak dosyalar `apps/api/src/gateway.ts`, `apps/api/src/types.ts`, `apps/web/src/Explorer.tsx`, `scripts/reset.mjs` ve mevcut reset rehberiyle karşılaştırıldı.
