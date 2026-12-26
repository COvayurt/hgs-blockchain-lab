# Akıllı sözleşmeler geliştirme planı

## Amaç

Geçiş lifecycle ve integer kuruş muhasebesini zincirde doğru ve yetkili uygulamak.

## Kapsam

HGSSettlement.sol ilk sürümün değiştirilemez kaynak kodudur. ADR-0016 ile HGSSettlementV2.sol aynı geçiş kurallarına PTT imzalı yükleme ve legacy defterden constructor geçişi ekler. ERC token, proxy, gerçek ödeme veya withdrawal yok.

## Teknolojiler

Solidity 0.8.39; OpenZeppelin Contracts 5.7.0 AccessControl; Hardhat 3.22.0/ethers 6.17.0 ve Hardhat 3 uyumlu resmî ethers/Mocha plugin hattı. Compiler EVM hedefi London.

## Bağımlılıklar

M0, ADR-0003/0004 onayı; M1 Besu, signer/public manifest ve compiler/fork uyumluluğu.

## Mimari

Constructor toplam 50000 kuruş yaratır. REGISTERED→COLLECTED→DISTRIBUTED→SETTLED. Role + sabit signer + passage.operatorId birlikte doğrulanır. Commission=200 bps floor; ücret on-chain route tarifesinden alınır. Dağıtımda net gelir oluşur; confirmReceipt yalnız statü değiştirir. Ayrıntılar business-flow.md ve data-model.md içindedir.

## Uygulama adımları

1. Onaylı state machine/getter/event/constructor arayüzünü test vakalarına bağla.
2. Compiler pin, optimizer ve evmVersion=london; import dependency tree ve bilinen compiler bug kayıtlarını kontrol et.
3. Constructor: sıfır/duplicate address-ID, customer varlığı, pozitif ve çarpım taşmasına karşı sınırlandırılmış tarife, route/operator bağı ve toplamları doğrula.
4. Dört transition, NONE sentinel, duplicate passage ve role/operator guard'larını uygula.
5. Customer/pending/operator/PTT aggregate'lerini atomik güncelle; bütün business fonksiyonları non-payable; external para/contract çağrısı yapma.
6. Custom error ve indexed passageId event'leri; kişisel bilgi saklama.
7. Unit happy/negative, rounding sınırı ve çoklu passage interleaving conservation testlerini çalıştır.
8. Aynı bytecode'u Besu'ya native bakiyesiz/ücretsiz deploy et; manifest/runtime code ve constructor state'ini doğrula; admin key'i API'ye verme.
9. Besu contract-write smoke ve gerçek receipt/event kontrolü yap; belgeler ve traceability güncelle.

## Beklenen teslimatlar

HGSSettlement.sol, unit testler, ABI/artifact, idempotent deployment script/manifest, güvenlik notları ve Besu kanıtları.

## Kabul kriterleri

Yetkisiz veya başka operatör kayıt/onay yapamaz. Double collect/distribute/settle ve hatalı state reddedilir. Başlangıç senaryosunda yükleme yapılmadan Ayşe 15000, KGM 9800, Otoyol 24500, ERG 0, PTT 700 kuruş; toplam her adımda 50000. V2 yalnız PTT signer'ına yükleme yetkisi verir ve başlangıç + kümülatif yükleme eşitliğini korur. Event/state eşleşir.

## Test stratejisi

Hardhat izole pozitif/negatif suite + actual Besu integration. 1/49/50/51/99/100 kuruş rounding, amount overflow, insufficient balance, unknown ID/route, cross-operator, role grant edilmiş yanlış sabit signer, çoklu geçiş ve receipt doğrulaması.

## Bilinen sorunlar

AccessControl admin güçlüdür ve revoke işlemi akışı durdurabilir; runtime API admin key almaz. Signer rotasyonu/refund kapsam dışı. Top-up ADR-0016 ile onaylıdır. London import/deploy uyumu deneysel doğrulandı.

## Mevcut durum

M2 tamamlandı. 17 Hardhat testi + TypeScript exit 0; gerçek Besu deploy ve dört action smoke geçti. İkinci müşteri/ERG senaryosunun yalnız constructor config ile genişlemesi izole testte doğrulandı. Kaynak/kanıt eşleşmesi verify:plan --full ile denetlenir.

## M2 doğrulama ve M3 başlangıcı

HGSSettlement.sol onaylı tek contract/AccessControl/fixed signer/lifecycle/kuruş modelini uygular. Hardhat 3.22.0 yerel pinned solc 0.8.39 ile London bytecode üretti; 16 unit test ve TypeScript kontrolü exit 0. Contract source/test hash ve sonuç contract-unit.json içinde. Demo ve smoke ayrı deployment olarak gerçek Besu'ya gasPrice 0/native para almadan deploy edildi. Smoke ledger'da register/collect/distribute/confirm gerçek 4 receipt/event ile doğrulandı (contract-smoke.json); demo 50000 kuruş başlangıcı korunuyor. Tekrar demo deploy komutu aynı manifest/contract'ı kullanır; veri silmez.

İlk event queryFilter çağrısı API biçimi hatası verdi; getLogs address/topics filtresiyle düzeltildi ve mevcut mined işlemler tekrar gönderilmeden kanıt toplandı. Muhasebe/yetki tasarımında sapma yok. M3 öncesi API planı ve ADR-0005 yeniden okundu; doğru signer/receipt/readiness ve explorer endpoint'leri uygulanacak.
