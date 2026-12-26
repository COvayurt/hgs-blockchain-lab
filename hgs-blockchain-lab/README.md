# HGS Blockchain Lab

[Yeni oturum için proje bağlamı: amaç, karar gerekçeleri, kurulum ve açık işler](docs/project-context.md). Agent başlangıç sırası: [AGENTS.md](AGENTS.md).

[Üst düzey mimari: Mermaid diyagramları ve teknoloji açıklamaları](docs/architecture/high-level-architecture.md).

Block Observer işlem detayından **Sözleşme kodunu incele ↗** açılır: HGS Solidity/OpenZeppelin kaynakları, ABI, creation/runtime bytecode ve compiler bilgileri. Yerel build ve gerçek deploy/runtime tam eşleşmesi doğrulanır; tanınmayan veya eşleşmeyen kod verified diye sunulmaz. Kod paneli güncel gözlem bloğunu açık gösterir; harici verification servisi veya runtime compiler gerektirmez.

**[Block Observer](http://127.0.0.1:8080/explorer)**: ayrı read-only sayfada blok numarası veya tam hash ile arama; gerçek header/gas/üç root, blok işlemleri, receipt/event ve bilinen HGS fonksiyon/input incelemesi. Doğrudan URL örneği `/explorer?block=42`; transaction seçimi de URL'de korunur. Yeni sayfa mevcut zinciri sıfırlamaz. Kullanım: [Block Observer rehberi](docs/user-guide/block-observer.md).

Türkçe HGS eğitim uygulaması: dört gerçek **Hyperledger Besu 26.11.2 QBFT validator**, Solidity muhasebe sözleşmesi, React simulator ve uygulama içi blockchain explorer.

**Yerel adres: [http://127.0.0.1:8080](http://127.0.0.1:8080)**

22 Aralık 2026: [ADR-0016](docs/decisions/ADR-0016-balance-top-up.md) ile HGS hesaplarına PTT imzalı bakiye yükleme eklendi. Geçiş sekmesinde **HGS bakiye yükle**, Mutabakat'ta yükleme geçmişi ve toplam yüklenen tutar görünür. Toplam muhasebe başlangıç bakiyesi ile simüle TL yüklemelerini birlikte izler.

27 Kasım 2026: [ADR-0010](docs/decisions/ADR-0010-empty-block-delay.md) ile boş blok beklemesi **24 saat** olarak onaylandı. İşlem geldiğinde normal 2 saniyelik QBFT periyodu kullanılır; önce boş blok gerekmez. Son bloktan itibaren 24 saat işlemsiz kalırsa boş blok üretilebilir. Bu, boş blokları tamamen kapatma değildir. Mevcut zincir config transition ile korunur; kısa idle/işlem/restart testleri test kaydında tutulur. 24 saatlik soak çalıştırılmadı.

Eski 2 saniyelik boş blok ayarıyla kurulmuş ağ için, hazır stack üzerinde bir kez `node scripts/configure-block-timing.mjs` çalıştırılır. Bu onaylı komut kısa validator duruşu, config yedeği ve aynı geçişin dört node'a uygulanmasını yapar; reset veya volume silmez. Sonraki normal açılışlarda tekrar gerekmez. Yeni kurulum template'i doğrudan 86400 saniye kullanır. Davranış testi: `docker compose run --rm --no-deps tooling node scripts/verify-empty-blocks.mjs`. Test sırasında başka transaction göndermeyin.

26 Kasım 2026: localhost + no-egress düzeltmesi çalışıyor. Gerçek browser iki geçiş/sekiz transaction, explorer, mobil/reduced-motion ve altı servis restart kalıcılığı geçti. **`npm run verify:all` exit0 ile tamamlandı:** 43 unit test, gerçek Besu integration/E2E, runtime/no-egress ve62 gereksinim için güncel sourceHash kabulü geçti. [ADR-0009](docs/decisions/ADR-0009-localhost-web-ingress.md) kapsamında web'e guarded edge bridge eklendi; runtime dış IPv4/IPv6/DNS bağlantıları kernel filtresiyle reddedilir. API ve Besu internal ağlarda kalır.

## Çalıştırma

Doğrulanan ortam: macOS Apple Silicon, Node **24.22.3**, npm **11.19.1**, Docker Desktop Engine **29.1.3**, Compose **2.40.3**. Node ve NGINX image digest'leri ARM64 içindir. Başka mimaride digest değişimini incelemeden çalıştırmayın. Ayrıntılar [yerel kurulum](docs/user-guide/local-setup.md).

```sh
cd hgs-blockchain-lab
npm ci --ignore-scripts
npm run init:network
npm run lab:build
npm run lab:up
docker compose ps
```

Init yalnız eksik ortamda yerel geliştirme anahtarlarını ve genesis'i üretir. Mevcut kimlik/genesis uyuşmazlığında durur; veri silmez. Deploy mevcut doğrulanmış sözleşmeyi kullanır. Arayüz `http://127.0.0.1:8080` üzerindedir. Yalnız localhost portu yayınlanır; RPC/API/P2P host portu yoktur.

```sh
npm run lab:stop           # Verileri koruyarak durdurur
docker compose start      # Aynı container ve volume'larla devam eder
npm run verify:unit       # Contract + API + frontend, typecheck/build ve kanıt
npm run verify:plan       # Belgeler, yerel linkler, artifact ve ADR onayları
node scripts/verify-egress.mjs --restart  # Kapalı çıkış + localhost + fail-closed
npm run verify:all        # Hazır güncel stack üzerinde tüm required suite'ler
npm run reset             # Yalnız DRY RUN; hiçbir veri silmez
```

`verify:all`, bütün gerekli suite raporlarının güncel kaynak hash'iyle eşleşmesini ve 78 gereksinim/ADR kabulünü denetler. Idle-block, observer, contract-inspector ve bakiye yükleme dahil 16 zorunlu kanıt raporu vardır. Aktif demo defterini tüketmeden ayrı test sözleşmeleri kullanır; E2E tamamlanınca demo instance'ını geri yükler. Test geçmişi silinmez. Destructive reset ayrı açık onay gerektirir; [reset açıklaması](docs/user-guide/reset.md).

`verify:unit` kaynak bundle'ını contract test/build'inden sonra otomatik üretir. API testleri tek başına ilk kez çalıştırılacaksa önce `npm run build -w blockchain`, ardından `node scripts/export-contract.mjs` gerekir. Bundle `infrastructure/.generated` altında üretilir; Git'e eklenmez ve Docker içinde yeniden derlenir. Yalnız public source/ABI/code içerir.

## İşleyiş

Ayşe'nin 500 TL başlangıç bakiyesi KGM 100 TL ve Otoyol A.Ş. 250 TL geçişlerinde kullanılır. Her geçişte operatör kaydı → HGS tahsilatı → HGS dağıtımı üç ayrı gerçek transaction'dır. Dağıtım mutabakatı tamamlar; ayrı operatör onay işlemi yoktur. Komisyon eğitim varsayımı olarak %2; tutarlar integer kuruş. Beklenen son durum:

| Hesap            |  TL |
| ---------------- | --: |
| Ayşe             | 150 |
| KGM              |  98 |
| Otoyol A.Ş.      | 245 |
| ERG              |   0 |
| PTT komisyon     |   7 |
| Dağıtım bekleyen |   0 |
| Toplam           | 500 |

[Demo kılavuzu](docs/demo-guide.md), [muhasebe ve state machine](docs/architecture/business-flow.md), [API](docs/architecture/api-proposal.md).

## Teknik sınırlar

TL bakiyeleri simüle iç muhasebedir; transaction, receipt, event ve bloklar gerçek özel Besu ağından gelir. Banka, gerçek ödeme, ERC token, PostgreSQL ve public ağ bağlantısı yoktur. Native bakiye edinmek gerekmez; `gasUsed` ölçülür, `gasPrice=0` parasal maliyeti sıfırlar. Kullanıcı transaction gönderir, blokları QBFT validator'ları üretir.

Kurum seçimi yalnız eğitim kontrolüdür; production authentication değildir. Dört server-side business key validator key'lerinden ayrıdır; admin key runtime API'de yoktur. Web başlangıçta yalnız kendi namespace'inde filtre kurmak için sınırlı root bootstrap kullanır; NGINX UID101 ve bütün capability0 ile çalışır. Filtre kurulamazsa açılmaz. Tek host ve tek API gerçek kurum/altyapı bağımsızlığı sağlamaz. Yerel demo anahtarları production veya public ağlarda kullanılmaz.

## Belgeler ve kanıt

[Ana plan](docs/plans/00-master-plan.md), [mimari](docs/architecture/system-architecture.md), [ADR/onay paketi](docs/decisions/approval-request.md), [resmî kaynaklar](docs/research/official-sources.md), [izlenebilirlik](docs/traceability.md), [test sonuçları](docs/testing/test-results.md), [riskler](docs/risks.md), [ilerleme](docs/progress.md).

API runtime npm audit: **0 bulgu**. Geliştirme araç ağacında **9 bulgu (6 high, 3 moderate)** kaldı; [bağımlılık raporu](docs/testing/evidence/dependency-audit.json). Bu sonuç OS image güvenlik taraması veya bağımsız security audit değildir.

Son teslim kaydı: [final-verification.json](docs/testing/evidence/final-verification.json). Başarılı E2E ayrı test sözleşmesinde iki geçişi tamamlar; aktif demo500 TL ve sıfır geçiş ile hazır bırakılır. Genel security audit veya production ödeme sistemi iddiası yoktur.

## Araç/plaka ve manuel HGS akışı

Araç/plaka seçimi kişi ve HGS hesabını eşleştirir. Ayşe'nin iki aracı aynı hesabı kullanır; Mehmet/Zeynep'in sıfır bakiyeleri yetersiz bakiye deneyidir. Plaka/etiket çelişkisi ve yetersiz bakiye ilk zincir kaydından önce reddedilir. Dört kurum adımı manuel kalır; plaka okuma ve finansal adımlar kendi animasyonlarını kullanır. Geçiş tablosu ve JSON kanıt indirme vardır. Banka, hesapsız araç, otomatik ilerletme, replay ve kalıcı iş kuyruğu yoktur. [Karar ve sınırlar](docs/decisions/ADR-0014-vehicle-flow-and-feedback.md), [demo rehberi](docs/demo-guide.md).

Plaka tarayıcıdaki yerel sunum etiketidir; zincire yazılmaz. Normal runtime'da kullanıcı HGS işlemi başlatmadan transaction gönderilmez. İlk kurulum/test işlemleri teknik istisnalardır; boş blok beklemesi 24 saattir. Kaynak kodu paneli, ağ izolasyonu ve mevcut zincir geçmişi korunur.

## Sekmeli çalışma alanları

Dashboard Geçiş/Geçmiş/Mutabakat olarak ayrılır. Geçişte araç ve aktif eylem birlikte; Geçmiş'te arama/sayfalama, transaction bağlantıları ve JSON kanıt; Mutabakat'ta kurum gelirleri ve ağ özeti bulunur. Zincir Gözlemcisi Özet/İşlemler/Teknik bölümleriyle çalışır; işlem ve sözleşme kodu aynı içerik alanını kullanır. Mobilde Blok seç kontrolü vardır. Sekmeler ok/Home/End ile kullanılabilir, taslak/bekleyen istek korunur. [ADR-0015](docs/decisions/ADR-0015-tabbed-workspaces-and-three-actions.md).

Korunan sözleşmenin DISTRIBUTED=3 durumu uygulamada terminaldir. Eski SETTLED=4/ReceiptConfirmed kayıtları ve eski ABI okunabilir; normal API confirm işlemi sunmaz. Sözleşme veya geçmişi sıfırlamak gerekmez.
