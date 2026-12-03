# ADR-0003 Sözleşme ve mali muhasebe kuralları

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

Müşteri HGS bakiyesi, pending revenue, operator net geliri ve PTT komisyonu ayrı tutulmalı; para korunmalı, çift tahsil/dağıtım/onay engellenmelidir.

## Öneri

Tek non-upgradeable HGSSettlement.sol; Solidity 0.8.39/evmVersion london ve OZ 5.7.0. Constructor Ayşe=50000, Mehmet/Zeynep=0 kuruş ve sabit iki route tarifesi kurar; sonradan arbitrary para yaratma yok. REGISTERED→COLLECTED→DISTRIBUTED→SETTLED. 200 bps komisyon, floor rounding ve kalan operatöre. Collection müşteri→pending; distribution pending→operator+PTT; confirmation yalnız state değiştirir. amount client'tan alınmaz; route tarifesinden bulunur. Getter, custom error ve dört event; temel state mapping'de.

## Gerekçe ve avantajlar

Tek contract bütün finansal güncellemeleri atomik tutar. Pending hesap collection/distribution ayrımını eğitimde görünür kılar. Constructor bootstrap runtime yetkili bile olsa para yaratma yüzeyini kapatır. Floor ve net=gross-commission her kuruşu bir hesaba atar.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Çoklu contract | Modüler sorumluluk | Cross-contract yetki/atomiklik; MVP için fazla |
| Tek collect+distribute | Daha az işlem | İstenen adımlı öğrenme/pending ayrımı kaybolur |
| Operatör onayında gelir yazma | Onay ve kredi aynı anda | İstenen distribution anlamını değiştirir; ayrı payable defteri gerekebilir |
| Runtime bootstrap/top-up | Esnek demo sıfırlama | Para yaratma yüzeyi, conservation koşullarını karmaşıklaştırır |
| Client'tan serbest amount | Senaryo esnekliği | Operatörün keyfi ücret seçmesi; constructor tarife daha açık |

## Karmaşıklık ve güvenlik etkisi

No token/no value/no external transfer; checked uint256 ve multiplication bound. Duplicate ID ve state guard zorunlu. Aynı fiziksel olayın farklı sentetik ID ile yeniden sunulması oracle olmadan çözülemez; demo sınırı belgelenir. Admin balance mint yapamaz.

## Plana etkisi

M2 acceptance state machine/data-model ile birebir. ERG tarifesi ve diğer customer funding yeni constructor demo konfigürasyonuyla eklenebilir; çalışan sözleşmede migration/top-up kapsam dışı. Muhasebe/commission değişimi yeniden onay gerektirir.

## Resmî kaynaklar

Erişim: 2026-11-25. [Compiler](https://docs.soliditylang.org/en/v0.8.39/using-the-compiler.html), [Solidity security](https://docs.soliditylang.org/en/latest/security-considerations.html), [OZ AccessControl](https://docs.openzeppelin.com/contracts/5.x/access-control). Ayrıntılı [iş akışı](../architecture/business-flow.md). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: “A3, ok”. OpenZeppelin AccessControl, muhasebe/state machine ve London compiler hedefi onaylandı. Testler henüz çalıştırılmadı.

## OpenZeppelin kullanım açıklaması

OpenZeppelin Contracts uygulamanın içine derlenen açık kaynak Solidity modülleridir. Burada yalnız AccessControl ile role membership, onlyRole kontrolü ve admin grant/revoke altyapısı önerilir. HGS bakiyesi/komisyon/transition kuralları ve “yalnız kendi operatörünün geçişi” adres bağı bizim HGSSettlement kodumuzda kalır. Token veya harici servis eklenmez. Alternatif bütün role kontrollerini kendimiz yazmaktır; küçük dependency tasarrufuna karşı daha fazla özel güvenlik kodu/test bakım yükü getirir. Öneri OZ'yi yalnız gereken role modülüyle kullanmaktır; güvenli sözleşme garantisi değildir.
