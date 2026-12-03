# ADR-0004 Kurum yetkileri ve anahtar yönetimi

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

UI rolünü değiştirerek contract yetkisi kazanılmamalı. Demo role switch yine de bütün kurum adımlarını kontrollü çalıştırabilmelidir.

## Öneri

OZ DEFAULT_ADMIN_ROLE ayrı deployer; PTT_ROLE ve OPERATOR_ROLE. Her operatorId sabit signer'a bağlı; PTT fonksiyonları role + atanmış PTT adresi kontrol eder. Generic role grant başka adrese business hakkı vermez. Dört validator key ve dört business key farklı; admin beşinci business key. Runtime API yalnız dört institution key; admin yok. Dosya tabanlı read-only secret mount; browser key içermez. Üretim auth yok; açık etiketli yerel rol simülasyonu.

## Gerekçe ve avantajlar

Sözleşme iş yetkisini node/consensus kimliğinden ayırır. Kurum binding cross-operator saldırısını önler. Admin'i runtime'dan çıkarmak ayrı bir privilege sınırı sağlar. Üretim auth/Vault/HSM demo için gereksiz entegrasyondur.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Tek signer + UI role | Basit | İstenen kurum imzası/ownership'i sağlamaz |
| MetaMask/customer wallet | Kullanıcı imzalar | Kurum key'leri browser'a taşınmamalı; demo kurulum yükü |
| JWT/login/OIDC | Gerçek kimlik kontrolüne temel | Yerel rol eğitiminde ek servis/hesap kapsamı |
| Vault/HSM | Daha güçlü key custody | Yerel MVP için ek hizmet ve işletim |
| Sadece generic roles | Hazır basit RBAC | Başka operatörün geçişini kayıt/onay riskini tek başına çözmez |

## Karmaşıklık ve güvenlik etkisi

Local API trusted signer broker; compromise dört kurum anahtarını etkiler. Role switch üretim authorization değildir. Admin standart revoke/grant gücünü korur fakat sabit signer değişmez; runtime admin endpoint yok. Secret mount at-rest encryption değildir; key loglanmaz/commit edilmez; public network'te kullanılmaz.

## Plana etkisi

M1 key/allowlist hazırlığı; M2 contract binding; M3 endpoint dispatch ve Host/Origin/JSON kontrolleri. Auth, signer rotasyonu veya farklı custody çözümü yeni major karar olarak onaya gelir.

## Resmî kaynaklar

Erişim: 2026-11-25. [AccessControl](https://docs.openzeppelin.com/contracts/5.x/access-control), [Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A4 - ok” yanıtı (yetki/anahtar modelinin açıklanması istendi; bu istek onayı geri çekmiyor). Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.

## A4 için ayrıntılı açıklama

| Kimlik | Sayı | Nerede tutulur? | Ne yapar? |
|---|---:|---|---|
| Validator key | 4 | Her Besu container'ında yalnız kendi key'i | P2P node kimliği ve QBFT consensus imzası |
| Institution transaction key | 4 | API'ye ayrı read-only secret dosyaları | KGM/Otoyol/ERG kendi geçişini kaydeder/onaylar; PTT tahsil/dağıtım yapar |
| Admin/deployer key | 1 | Yalnız geçici deployment/admin işlemi; API dışında | Constructor deployment ve standart role administration |
| Müşteri | 0 key | Demo customerId/config | Ayşe'nin 50000 kuruşu bir contract ledger kaydıdır |

UI KGM seçildiğinde API herhangi bir adresi yetkili yapmaz; kayıtlı KGM signer'ıyla sabit eylemi çalıştırır. Contract msg.sender'ı OPERATOR_ROLE ve operatorId→signer bağıyla denetler. Otoyol signer'ı KGM geçişini onaylamaya çalışırsa contract reddeder. PTT signer'ı OPERATOR_ROLE sahibi değildir; tahsil/dağıtım fonksiyonlarına erişir. Admin ayrı bir roldür; kendiliğinden PTT/operator hakkı veya balance mint yetkisi taşımaz. Sabit adres bağları nedeniyle yalnız ek role grant etmek başka adrese business işlem hakkı vermez; revoke akışı durdurabilir.

Demo kullanıcısı kurumlar arasında geçebilir; gerçek kurum çalışanı kimlik doğrulaması yoktur. Tek API dört business key'i tuttuğundan aynı server ele geçirilirse dört kurum da etkilenir. Bu eğitim sınırı korunur; browser'a anahtar verilmez. İleride gerçek kurum bağımsızlığı istenirse ayrı kurum signer servisleri/custody/auth tasarımı yeni onay gerektirir.
