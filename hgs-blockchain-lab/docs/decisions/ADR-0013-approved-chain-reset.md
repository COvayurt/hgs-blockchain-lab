# ADR-0013 Yedek sonrası açık zincir reseti

Tarih: 2026-12-02. **Durum: Accepted — kullanıcı somut veri kaybı kapsamına “olur” yanıtıyla bu reseti onayladı.**

## Bağlam ve karar

Kullanıcı “please reset the chain” istedi. Canlı durum salt okunur incelendi: blok 9113, Ayşe 15000 kuruş ve iki tamamlanmış geçiş. Beş Compose blockchain/deployment volume'u, `.local/network`, `.local/secrets`, `.local/deployment` kaybı; eski blok/işlem/bakiye/kimliklerin aktif ağdan kaldırılması ve yeni demonun 50000 kuruş/sıfır geçişle başlaması açıklandı. Kullanıcı bu kapsama ayrıca onay verdi. Bu onay gelecekteki resetleri yetkilendirmez.

Servisler durdurulduktan sonra beş volume, ağ/anahtar/deployment metadata'sı ve eski test kanıtları `.local/backups/pre-reset-20261202T182122Z/` altında yedeklendi. Dizin 0700, arşivler 0600; içerikler tamamen okunarak ve SHA-256 özetleriyle doğrulandı. Geri yükleme testi yapılmadı. Yedekler anahtar içerir ve yalnız yerelde tutulur.

Yalnız mevcut `scripts/reset.mjs` confirmation dalı kullanılır. `.env`, runtime/browser, kaynaklar ve ilgisiz Docker kaynakları korunur. Global prune yapılmaz. Eski permissioning fixture'ı silinmez veya yeni genesis ile başlatılmaz; yeni doğrulama gerekirse ayrı kimlik/container/volume kullanır.

## Yeni ağ ve doğrulama

Mevcut onaylı template ile dört yeni validator ve beş ayrı kurum/admin signer üretilir. ChainId 6642026, London, zero-fee, QBFT, işlemli blok periyodu 2 saniye ve genesis'ten 86400 saniyelik boş blok beklemesi korunur. Eski 9049 transition'ı taşınmaz. Localhost/no-egress mimarisi değişmez. Deploy gerçek işlem olduğundan son yükseklik sıfır kalmaz.

Yeni ağa ait ağ/idle/işlem/quorum/restart ve uygulama kanıtları yeniden üretilir; demo bakiyesi testlerden ayrı tutulur. Yeni permissioning fixture için ana ve yardımcı betiğin yalnız fixture adı/volume/dizin/IP/RPC endpoint değerleri uyarlanır; test assertion'ları değiştirilmez. Varsayılan komut eski fixture ile genesis uyuşmazlığında durmaya devam eder. Sonuçlar [progress](../progress.md), [reset rehberi](../user-guide/reset.md) ve `docs/testing/evidence/chain-reset.json` içinde kaydedilir. Eski raporlar yeni genesis'in kanıtı sayılmaz.
