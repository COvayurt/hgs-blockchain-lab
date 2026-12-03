# Test kataloğu ve kanıt standardı

Bu katalog M0'da tanımlanmış mantıksal test ID'lerini korur. Uygulanan testler ve gerçek çalıştırma sonuçları [test-results.md](test-results.md), [traceability](../traceability.md) ve sourceHash bağlı raporlardadır; katalog satırı tek başına başarı kanıtı değildir.

2026-11-28 observer eki: `apps/web/test/observer.test.tsx`, API gateway/server testleri, gerçek RPC karşılaştırmalı `tests/integration/api.mjs` ve `tests/e2e/observer-flow.ts`. Browser raporu [observer.json](evidence/observer.json); root görüntülemesi inclusion proof doğrulaması değildir.

| Grup         | ID      | Kontrol                                                                                                |
| ------------ | ------- | ------------------------------------------------------------------------------------------------------ |
| Network      | NET-01  | Final provider Besu; clientVersion ve actual RPC                                                       |
| Network      | NET-02  | Dört farklı validator ve public address/enode                                                          |
| Network      | NET-03  | Node identity ve data volume ayrı/persistent                                                           |
| Network      | NET-04  | ChainId/genesis bütün node'larda eşleşir                                                               |
| Network      | NET-05  | Ortak head/hash; 1 kayıp toleransı/2 kayıpta duruş/toparlanma                                          |
| Network      | NET-06  | Native balance 0, actual mined type0 tx, effectiveGasPrice 0, gasUsed pozitif; London header baseFee=0 |
| Network      | NET-07  | Node/account allowlist ret ve management metot yüzeyi                                                  |
| Contract     | SC-01   | Kurum rolleri, wrong PTT ve role granted wrong fixed signer ret                                        |
| Contract     | SC-02   | Integer kuruş ve overflow bound                                                                        |
| Contract     | SC-03   | Constructor 50000 toplam, duplicate/zero config ret, runtime mint yok                                  |
| Contract     | SC-04   | Dört valid transition ve sentinel/missing passage                                                      |
| Contract     | SC-05   | Customer/pending/operator/PTT ayrımı ve getter state                                                   |
| Contract     | SC-06   | Commission floor 200bps; 1/49/50/51/99/100 sınırları ve net kalan                                      |
| Contract     | SC-07   | Her transition/failed action sonrası conservation; interleaved passage                                 |
| Contract     | SC-08   | KGM/Otoyol/ERG cross-operator register/confirm ret                                                     |
| Contract     | SC-09   | Duplicate passage ID ret; ilk kayıt bozulmaz                                                           |
| Contract     | SC-10   | Double collection/distribution/receipt ret                                                             |
| Contract     | SC-11   | Insufficient balance/invalid state/unknown customer ret                                                |
| Contract     | SC-12   | Invalid operator/route/amount/commission configuration ret                                             |
| Contract     | SC-13   | Dört event'in alanları/ID/amount ve receipt tutarlılığı                                                |
| Contract     | SC-14   | ABI/state/event içinde gerçek ad/plaka/secret yok                                                      |
| Contract     | SC-15   | Farklı constructor config ile yeni customer/operator senaryosu                                         |
| API          | API-01  | Doğru signer.from ve operator binding, role selector bypass yok                                        |
| API          | API-02  | Wrong chain/genesis/code fail-closed                                                                   |
| API          | API-03  | RPC unavailable/reconnect ve readiness                                                                 |
| API          | API-04  | Signed submit→receipt status/hash/block doğru                                                          |
| API          | API-05  | Timeout pending; revert/error mapping; hash'siz belirsizliğin güvenli duruşu                           |
| API          | API-06  | ABI event decode ve address/topic filtreleme                                                           |
| API          | API-07  | Duplicate request, farklı payload conflict, ikinci charge yok                                          |
| API          | API-08  | Concurrent signer nonce ve process restart recovery                                                    |
| API          | API-09  | Aynı blockTag snapshot, chain state ile exact tutarlılık                                               |
| API          | API-10  | Schema/pagination/Host/Origin/content-type, key/admin/log/RPC exposure yok                             |
| Web          | WEB-01  | State × institution action matrix ve buton metinleri                                                   |
| Web          | WEB-02  | Türkçe TL integer formatı ve büyük tutar                                                               |
| Web          | WEB-03  | DRAFT aşamasında hash/block iddiası yok                                                                |
| Web          | WEB-04  | Vehicle/passage/finansal akış, receipt sonrası balance refresh                                         |
| Web          | WEB-05  | Receipt/gasUsed/effectiveGasPrice gösterimi                                                            |
| Web          | WEB-06  | Simüle para/gerçek chain ve signer/validator ayrımı                                                    |
| Web          | WEB-07  | Responsive/keyboard/reduced motion/etiketler                                                           |
| Web          | WEB-08  | Loading/error/stale/disconnect/retry/polling cleanup                                                   |
| Explorer     | EXP-01  | Height ve recent gerçek blocks                                                                         |
| Explorer     | EXP-02  | Block detail/hash/parent/time/transaction list                                                         |
| Explorer     | EXP-03  | Tx detail/from/to/status/receipt/block/gas                                                             |
| Explorer     | EXP-04  | Passage dört action history ve decoded events                                                          |
| Explorer     | EXP-05  | Parent-hash linked kartlar gerçek data ile                                                             |
| Explorer     | EXP-06  | Empty/multiple tx blocks; action ile birebir block varsayımı yok                                       |
| Explorer     | EXP-07  | Actual validator/proposer verisi veya açık unavailable                                                 |
| Integration  | INT-01  | Native 0 ile contract deploy + dört business method                                                    |
| Integration  | INT-02  | Actual Besu her stage accounting conservation                                                          |
| Integration  | INT-03  | API snapshot/events/receipt ile raw RPC state eşleşmesi                                                |
| E2E          | E2E-01  | Browser KGM 100 TL: register, collect, distribute, confirm                                             |
| E2E          | E2E-02  | Browser Otoyol 250 TL: aynı dört stage                                                                 |
| E2E          | E2E-03  | 150/98/245/0/7 TL, pending 0; sekiz actual business receipt block'ta                                   |
| E2E          | E2E-04  | Servis restart sonrası aynı genesis/deploy/tx/bakiye/UI toparlanma                                     |
| Ops          | OPS-01  | Normal restart/down-up volume persistence                                                              |
| Ops          | OPS-02  | Secret permissions, mount scope ve production reuse uyarısı                                            |
| Ops          | OPS-03  | Altı daimi servis + ephemeral job topolojisi                                                           |
| Ops          | OPS-04  | Pins/lockfile/ARM64/image digest ve compiler uyumu                                                     |
| Ops          | OPS-05  | Localhost-only/non-root/capabilities/ignore/env                                                        |
| Ops          | OPS-06  | Health/readiness ve repeat startup'ta deployment reuse                                                 |
| Ops          | OPS-07  | Reset script hedef sınırı ve confirmation; actual silme yalnız açık onayla                             |
| Ops          | OPS-08  | Önceden hazırlanmış image/cache ile offline runtime                                                    |
| Plan         | PLAN-01 | verify:plan eksik artifact/ADR/stale test evidence tespit eder                                         |
| Plan         | PLAN-02 | Her milestone kod/plan/trace/sonuç güncelliği                                                          |
| Plan         | PLAN-03 | Onay kapıları, M0 docs-only ve karar değişikliği kaydı                                                 |
| Architecture | ARCH-01 | DoD/source/config incelemesi; token/DB/banka/secret/claim sınırları                                    |

## E2E yürütme sözleşmesi

Yeni ve ayrı test deployment/volume ilk edinimde hazırlanır; mevcut demo zinciri otomatik temizlenmez. Testte gereken initialize/reset/delete için o andaki açık onay alınır. Aynı zincirde iki senaryo toplam sekiz business transaction üretir; deployment ve bootstrap/event kayıtları ayrıca sınıflanır. Block sayısı sekiz varsayılmaz.

Her kanıt command, timestamp, exact versions/image digests, source revision/content hash, chainId/genesis hash, contract/deployment block ve sonucu içerir. E2E receipt JSON'ları key barındırmaz. Normal restart öncesi/sonrası aynı seçilmiş snapshot ve geçmiş transaction'lar karşılaştırılır. Ağ kesintisi/revert/timeout durumları başarılı iş gibi sayılmaz.

## verify:plan tasarımı

Aşamaya göre required docs/artifact listesi; Accepted ADR kayıtları; traceability içindeki mevcut source/test path'leri; test report exit/status ve source revision bağını doğrular. M0 modu yalnız doküman kontrolü, implementation modu kaynak ve test delili kontrolü yapar. Checker bir requirement'ın semantik doğruluğunu tek başına kanıtlayamaz; milestone code review/test zorunludur. Şu anda executable komut yoktur.
