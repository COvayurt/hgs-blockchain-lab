# Backend API geliştirme planı

## Contract source eki — ADR-0012

Son kabul:21 API testi, kaynak recompile, gerçek eski HGS deployment'ında creation/immutable-runtime eşleşmesi ve Chrome kabulü geçti. Mismatch/normal account ve private dosya sunmama sınırları korunur. Final rapor `docs/testing/evidence/contract-source-verification.json`.

Read-only `/api/contracts/:address`: güncel sabit blokta `eth_getCode`, aynı-genesis deploy registry ve gerçek tx/receipt ile kaynak bağı. Tam creation bytecode, compiler/source bundle digest ve immutable uygulanmış tam runtime karşılaştırılır. Source bundle build'de üretilir; API runtime'a compiler veya key eklenmez. Unknown contract source=null; normal hesap404; uyuşmazlıkta verified yok. 21 API testi gerçek public code fixture ve negatif kontrolleri kapsar. Gerçek integration kabulü ayrıca yürütülür.

## Block Observer eki — 2026-11-28

Son kabul:15 API testi/build, gerçek RPC root/hash/input karşılaştırmalı integration ve Chrome observer akışı geçti. Beklenen DTO/read-only/yetki sınırlarıyla kaynak uyumlu; final rapor `docs/testing/evidence/observer-verification.json`. Esas finansal/contract/signing kuralları değişmedi.

ADR-0011 kapsamında mevcut block endpoint'ine gasLimit/baseFee, üç root, miner/extraData/nonce/difficulty/size eklenir. Transaction endpoint raw input/value/nonce, deployment contractAddress ve yalnız bağlı HGS contract için ABI ile decode edilmiş çağrıyı sunar. Yeni write veya generic RPC endpoint yoktur. 400/404/RPC hata ayrımı ve yabancı/malformed input için decode uydurmama test edilir. Kabul: 15 API unit testi, gerçek RPC ile root/hash eşleşmeli integration ve browser akışı. İlk unit/build geçti; güncel final durum test kaydında tutulur.

## Amaç

Kurum anahtarlarını browser'a vermeden gerçek Besu transaction, state ve explorer verisi sağlamak.

## Kapsam

Sınırlı business endpoint, signer dispatch, validation, receipt takibi, state/events/blocks. Database, arbitrary ABI/RPC proxy ve üretim authentication yok.

## Teknolojiler

Node 24.22.3 LTS, TypeScript 6.0.3, Fastify 5.12.8 JSON Schema/inject, ethers 6.17.0; ESM. API testleri Node built-in test/assert ile yapılır.

## Bağımlılıklar

M2 ABI/deployment; ADR-0004/0005 onayı; server-side local secret dosyaları; beklenen chainId/genesis/code.

## Mimari

Route→service→chain adapter tek process. Dört Wallet sabit registry'de; admin yok. Passage/action in-flight kilidi ve signer başına nonce seri gönderim; harici queue servisi yok. Snapshot aynı blockTag ile okunur, event/RPC sorguları sınırlanır. Endpoint taslağı api-proposal.md içindedir.

## Uygulama adımları

1. ChainId, genesis, contract code ve signer binding doğrulanmadan write readiness verme.
2. JSON Schema ile amount string/bytes32/hash/address ve pagination sınırları; raw key/from/method/ABI girdisini reddet.
3. UI rolünü kimlik doğrulama kabul etme; endpoint/route ve zincirdeki passage operatörüne göre sabit signer seç; role mismatch'i reddet.
4. Estimate→type0/gasPrice0/value0 sign/send→hash→bounded receipt wait→event/state doğrulama akışını uygula.
5. Receipt timeout: 202+hash; revert: Türkçe hata; RPC belirsizliğinde hash/state uzlaştırma; körlemesine tekrar gönderme.
6. Duplicate ID farklı payload için 409; tamamlanmış aynı action için mevcut zincir sonucunu dön; contract guard son savunma olsun.
7. Snapshot, passage, geçmiş, block/transaction/validator sorgularını bounded event chunk/pagination ile uygula.
8. Allowed Host/Origin, JSON write content-type, istek boyutu ve log redaction uygula; ham RPC yönetim metotlarını forward etme.
9. Inject unit ve real Besu signer/consistency/nonce/restart integration testlerini çalıştır; plan ve kanıtları güncelle.

## Beklenen teslimatlar

API, endpoint belgesi, signer registry, health/readiness, unit/integration test kaynakları ve raporları.

## Kabul kriterleri

Yanlış chain/code'da yazma yok. Receipt.from doğru kurum; gerçek hash/block/status. Key browser bundle/response/log'da yok. Duplicate request ikinci ücret oluşturmaz. Snapshot aynı block'tan, event decode ABI ile doğru. UI rol değişimi sabit signer/ownership kontrolünü atlayamaz.

## Test stratejisi

Unit: inject + mocked provider adapter. Integration: actual Besu; wrong chain, outage, timeout/retry, revert, concurrent PTT nonce, duplicate payload, event decoding ve API restart recovery.

## Bilinen sorunlar

Tek API dört kurum için güvenilen demo signer broker'ıdır; üretim auth veya bağımsız custody yok. Pending nonce belirsizliğinde yeni işlem gönderilmez. Event cache yalnız process belleğinde; restart sonrası zincirden tekrar kurulur.

## Mevcut durum

M3 tamamlandı: strict TypeScript build, 12 unit/inject testi ve gerçek Besu dört action/receipt/event/history/restart integration geçti. API yalnız dört business key kullanır. Güncel image ve integration kanıtı kaynak hash ile yenileniyor.

## M3 API doğrulaması ve M4 geçişi

API TypeScript build ve 12 isolated Node test/inject testi geçti. Actual Besu entegrasyonu ayrı api-integration ledger'ında dört business transaction, doğru signer.from, duplicate aynı hash, cross-operator ret, aynı blockTag state eşleşmesi, gerçek block-parent ilişkileri ve API restart sonrası idempotency/history ile exit 0 geçti. Kanıt api-unit.json ve api-integration.json. API image prod dependency audit 0; runtime API yalnız dört business key mount eder, admin key yalnız deploy job'dadır. RPC/management proxy yok. Chain/code/route/readiness guard ve bounded pagination uygulanmıştır.

M3 kaynak-plan kontrolü onaylı mimariyle uyumlu. M4 planı/ADR-0006/UI wireframe okundu; React/Vite native CSS/SVG tasarımı uygulanıyor. Sites becerisinin local-only akışı kullanılıyor; cloud registration/publication yok.
