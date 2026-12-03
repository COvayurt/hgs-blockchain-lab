# Verileri koruma ve açık reset

Normal `docker compose stop/start/restart` zinciri, sözleşmeyi ve bakiyeleri korur. Reset için kullanıcıdan her kullanımda ayrıca açık onay alınır; A1–A8 mimari onayı veri silme yetkisi değildir.

## 2026-12-02 tarihinde onaylanan reset

Kullanıcı, beş volume ile üretilmiş ağ/anahtar/deployment dizinlerinin kaybı gösterildikten sonra “olur” diyerek bu kullanımı onayladı. [ADR-0013](../decisions/ADR-0013-approved-chain-reset.md) bu tek resetin onayını kaydeder. Servisler durduruldu; `.local/backups/pre-reset-20261202T182122Z/` altında beş volume, metadata/anahtarlar ve tarihsel test kanıtları yedeklendi. Arşivlerin tüm dosyaları okunarak doğrulandı ve SHA-256 özetleri kaydedildi. Dizin 0700, dosyalar 0600; arşivler gizli anahtar içerir, yalnız yerelde tutulur. **Geri yükleme testi yapılmadı.**

Confirmation dalı exit0 ile çalıştı; yalnız aşağıdaki kapsam kaldırıldı. Ardından mevcut template ile yeni dört validator ve kurum/admin signer'ları üretildi; demo 50000 kuruş ve sıfır geçişle açıldı. `.env` yedekteki dosyayla birebir aynı kaldı. Kaynak/image fingerprint'leri eşleştiği için mevcut image'lar `--no-build --pull never` ile kullanıldı. Genesis baştan 86400 saniye boş blok beklemesi kullanır; eski 9049 transition'ı taşınmadı. Deploy ve doğrulamalar gerçek işlem ürettiği için zincir yüksekliği sıfırda kalmaz.

Son doğrulama kapsamı ve sonucu [ilerleme kaydında](../progress.md) tutulur. Bu onay sonraki resetler için geçerli değildir; eski blok bağlantıları yeni zincirde kullanılamaz.

## Komut ve kayıp kapsamı

```sh
npm run reset
```

Bu komut yalnız **DRY RUN** yapar. Gerçek script `scripts/reset.mjs`, exact proje adı `hgs-blockchain-lab` için Compose `down --volumes` ve yalnız `.local/network`, `.local/secrets`, `.local/deployment` kaldırmayı planlar. Bütün geçişler, blok geçmişi, deployment manifest'leri ve bu kimliklerin demo bakiyeleri kaybolur; aynı eski zincire dönülemez. `.env`, indirilen runtime/browser, test kanıtları ve ilgisiz Docker kaynakları korunur. Global prune kullanılmaz.

Gerçek reset ancak kayıp kapsamı incelenip ayrı açık onay verildikten sonra sahip tarafından şu confirmation ile çalıştırılır:

```sh
npm run reset -- --confirm=HGS_BLOCKCHAIN_LAB_RESET
```

**Bu destructive komut 2026-12-02 tarihinde ayrı kullanıcı onayıyla çalıştırıldı.** Otomatik testler reset kullanmaz. Permissioning test fixture'ının ayrı `hgs-blockchain-lab-peer-probe` container'ı, `hgs-blockchain-lab_peer-probe-data` volume'u ve `.local/peer-probe` kimliği Compose reset kapsamı dışındadır; durdurulmuş test kaydı olarak kalır. Bunların silinmesi de ayrıca değerlendirilir. Yeni genesis sonrası fixture eski genesis ile uyuşmazsa test güvenli biçimde durur. Yeni zincir doğrulaması için aynı testin yalnız fixture adı/volume/dizin/IP ve yardımcı RPC adresi değerleri değiştirilerek ayrı fixture kullanılır; eski fixture başlatılmaz veya silinmez. Bu tek seferlik uyarlama güncel permissioning raporunda açıkça belirtilir; varsayılan komut eski fixture'a karşı güvenli durmaya devam eder.

Tekrar gösterim için geçmişi silmek yerine mevcut settled kayıtların explorer geçmişi incelenebilir. Ayrı bir demo instance'ı deploy etmek yeni başlangıç bakiyeli ayrı sözleşme yaratır; mevcut sözleşmenin parasını sıfırlamaz. Bu davranış arayüzde otomatik reset olarak sunulmaz.
