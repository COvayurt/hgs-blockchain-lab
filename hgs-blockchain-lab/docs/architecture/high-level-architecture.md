# HGS Blockchain Lab — Üst düzey mimari

Bu belge, mevcut uygulamanın ana bileşenlerini ve aralarındaki akışı açıklar. Diyagramlar Markdown içindeki **Mermaid** koduyla çizilir. 2026-11-28 ADR-0011 ile `/explorer` Block Observer; ADR-0012 ile işlemden açılan kaynak/ABI/bytecode/compiler paneli eklenmiştir. Source build çıktısından, runtime code gerçek Besu state'inden okunur; deployment eşleşmesi doğrulanır.

## 1. Sistemin amacı

HGS geçiş ücretinin operatör tarafından kaydedilmesini, PTT/HGS tarafından tahsil edilmesini, komisyon ayrılarak dağıtılmasını ve operatörün alındı onayını gerçek bir özel blockchain üzerinde göstermek. Para, sözleşmenin tuttuğu **simüle TL muhasebesidir**; transaction, blok ve sözleşme çalıştırılması gerçektir.

## 2. Ana mimari diyagramı

```mermaid
flowchart LR
    Browser["Kullanıcı tarayıcısı<br/>React + TypeScript<br/>HGS simülatörü ve mevcut explorer"]

    subgraph Local["Tek bilgisayar üzerinde yerel sistem"]
        Keys["Yerel kurum anahtar dosyaları<br/>KGM - PTT - Otoyol - ERG"]

        subgraph Compose["Docker Compose"]
            Web["Web container<br/>NGINX<br/>Statik dosyalar ve reverse proxy"]
            API["API container<br/>Node.js + Fastify + TypeScript<br/>ethers.js ile imzalama ve RPC"]

            subgraph Chain["İzinli Besu ağı - QBFT"]
                KGM["KGM validator<br/>Besu + EVM + HGSSettlement"]
                PTT["PTT validator<br/>Besu + EVM + HGSSettlement"]
                OTO["Otoyol validator<br/>Besu + EVM + HGSSettlement"]
                ERG["ERG validator<br/>Besu + EVM + HGSSettlement"]

                KGM <-->|"P2P / QBFT"| PTT
                KGM <--> OTO
                KGM <--> ERG
                PTT <--> OTO
                PTT <--> ERG
                OTO <--> ERG
            end

            KData[("kgm-data")]
            PData[("ptt-data")]
            OData[("otoyol-data")]
            EData[("erg-data")]
            KGM <--> KData
            PTT <--> PData
            OTO <--> OData
            ERG <--> EData
        end

        Keys -.->|"Salt okunur mount; yalnız API imzalar"| API
    end

    Browser <-->|"HTTP - 127.0.0.1:8080"| Web
    Web <-->|"Uygulama API - HTTP/JSON"| API
    API <-->|"İmzalı işlem ve okuma - JSON-RPC"| PTT
```

**Diyagramın okunması:** React tarayıcıda çalışır; NGINX, derlenmiş dosyalarını sunar ve `/api` isteklerini backend'e iletir. Backend kurum anahtarıyla işlem imzalar ve PTT node'unun RPC uç noktasına gönderir. PTT node'u ağın tek sahibi veya tek doğrulayıcısı değildir; işlem dört node'lu ağa yayılır. API ayrıca diğer node'lardan sağlık, peer ve zincir bilgilerini salt okunur sorgular; diyagramda ana iş yolu gösterilmiştir.

`HGSSettlement` ayrı bir container değildir. Aynı sözleşme adresindeki kod ve kesinleşmiş durum, dört node'un her birinde bulunur; EVM sözleşmeyi aynı kurallarla çalıştırır. Her node kendi kimliğine ve kendi kalıcı storage volume'una sahiptir. Dört container aynı bilgisayardadır; gerçek kurumlar arası altyapı bağımsızlığı sağlamaz.

## 3. Bir blockchain işleminin akışı

```mermaid
sequenceDiagram
    actor User as Kullanıcı
    participant Browser as React arayüzü
    participant API as Fastify API ve ethers.js
    participant RPC as PTT Besu JSON-RPC
    participant Validators as Dört Besu validator

    User->>Browser: Kuruma ait iş adımını seçer
    Browser->>API: Tanımlı action endpoint'ine istek
    API->>API: Girdi, kurum, chainId ve contract kontrolü
    API->>API: Doğru kurum anahtarıyla imzala
    API->>RPC: eth_sendRawTransaction
    RPC-->>API: Transaction hash
    RPC->>Validators: İşlemi P2P üzerinden paylaş
    Validators->>Validators: Blok önerisini ve EVM sonucunu doğrula
    Validators->>Validators: QBFT ile bloğu kesinleştir
    API->>RPC: Transaction receipt ve event sorgula
    RPC-->>API: Durum, block hash, block number ve logs
    API->>RPC: Güncel sözleşme durumunu oku
    RPC-->>API: Bakiye ve geçiş durumu
    API-->>Browser: Gerçek işlem sonucu ve güncel veriler
    Browser-->>User: Finansal akış ve ilgili bloğu göster
```

Başarılı işlem, sadece hash alınmasıyla tamamlanmış sayılmaz; receipt ve sözleşme sonucu değerlendirilir. Receipt henüz yoksa API bekleyen/belirsiz durumu döndürebilir. Her iş adımı bir transaction gönderir; her transaction'ın mutlaka ayrı bir blok oluşturması gerekmez.

QBFT, işlemlerin hangi blokta ve sırada kesinleştiği üzerinde uzlaşma sağlar. Sözleşmenin yetki kontrolleri ise işlemi gönderen adresin ilgili iş adımını yapabilmesini belirler. Validator olmak, operatör veya PTT yetkisi vermez.

## 4. HGS iş süreci

```mermaid
flowchart TD
    Draft["Geçiş Yap<br/>Zincir dışı geçiş taslağı"]
    Registered["REGISTERED<br/>Operatör: registerPassage"]
    Collected["COLLECTED<br/>PTT: collectToll<br/>Müşteri bakiyesinden pending hesaba"]
    Distributed["DISTRIBUTED<br/>PTT: distributeRevenue<br/>Pending hesaptan operatör ve komisyona"]
    Settled["SETTLED<br/>İlgili operatör: confirmReceipt<br/>Yeni para hareketi olmadan alındı onayı"]

    Draft --> Registered
    Registered --> Collected
    Collected --> Distributed
    Distributed --> Settled
```

| Senaryo                       | Ayşe bakiyesi |        Operatör net geliri | PTT komisyonu |
| ----------------------------- | ------------: | -------------------------: | ------------: |
| Başlangıç                     |        500 TL |                       0 TL |          0 TL |
| KGM geçişi tamamlanınca       |        400 TL |                 KGM: 98 TL |   Toplam 2 TL |
| Otoyol geçişi de tamamlanınca |        150 TL | KGM: 98 TL, Otoyol: 245 TL |   Toplam 7 TL |

Bu tablo başlangıç demo senaryosudur; canlı demo bakiyesinin her zaman başlangıçta olduğu anlamına gelmez. Tüm tutarlar sözleşmede integer **kuruş** olarak tutulur. Komisyon 200 basis point, yani %2'dir; bölmede aşağı yuvarlanır, kalan operatör net tutarında kalır. Müşteri, pending, operatör ve komisyon toplamı korunur.

## 5. Teknolojiler ve görevleri

### Kullanıcı arayüzü ve uygulama katmanı

| Teknoloji             | Projedeki sürüm  | Nedir, burada ne yapar?                                                                                                                                                           |
| --------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React                 | 19.3.0           | Etkileşimli kullanıcı arayüzü kütüphanesi. Simülasyon adımlarını, bakiyeleri, blokları ve işlem detaylarını tarayıcıda gösterir.                                                  |
| TypeScript            | 6.0.3            | JavaScript'e statik tipler ekler. Frontend/backend veri modellerinin ve fonksiyonların geliştirme sırasında kontrol edilmesini sağlar. Runtime veri doğrulamasının yerini tutmaz. |
| Vite                  | 8.3.8            | Frontend geliştirme ve build aracıdır. React uygulamasını tarayıcıya sunulacak HTML/CSS/JavaScript çıktısına dönüştürür. Compose dağıtımında kalıcı Vite sunucusu çalışmaz.       |
| Native CSS ve SVG     | Web standartları | Responsive yerleşim, araç/geçiş ve para akışı görselleri. Ayrı animasyon veya UI framework'ü kullanılmaz.                                                                         |
| NGINX                 | 1.30.8           | HTTP sunucusu ve reverse proxy. Vite build çıktısını sunar, aynı origin altındaki API isteklerini Fastify'a yönlendirir.                                                          |
| Node.js               | 24.22.3          | Backend JavaScript çalışma ortamı. Derlenmiş TypeScript API'sini ve geliştirme/işletim script'lerini çalıştırır.                                                                  |
| Fastify               | 5.12.8           | HTTP API framework'ü. Route'ları, request schema doğrulamasını, hata yanıtlarını ve sabit kurum action endpoint'lerini sağlar.                                                    |
| ethers.js             | 6.17.0           | EVM ağıyla etkileşim kütüphanesi. Kurum signer'larını, transaction imzalamayı, RPC/contract çağrılarını ve ABI üzerinden event çözümlemeyi sağlar.                                |
| HTTP/JSON ve JSON-RPC | Protokol         | Browser–API iletişimi HTTP/JSON'dur. API–Besu iletişimi `eth_*`, `net_*`, `qbft_*` gibi tanımlı JSON-RPC yöntemlerini kullanır. Browser'a genel amaçlı RPC proxy açılmaz.         |

### Blockchain ve sözleşme katmanı

| Teknoloji              | Projedeki sürüm / tercih | Nedir, burada ne yapar?                                                                                                                                                                                 |
| ---------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hyperledger Besu       | 26.11.2                  | Gerçek EVM blockchain istemcisi. P2P ağı, transaction pool, bloklar, RPC, EVM execution ve kalıcı blockchain storage'ını çalıştırır.                                                                    |
| QBFT                   | Dört validator           | İzinli ağdaki konsensüs protokolü. Dört validator kurulumunda blok kesinleşmesi için üç validator'lık quorum kullanılır; bir validator kaybıyla çalışma mümkündür, iki kayıpta quorum yoktur.           |
| EVM                    | London kuralları         | Smart contract bytecode'unu çalıştıran sanal makine. London, bu projede seçilmiş execution kurallarıdır; konsensüs protokolünün adı değildir.                                                           |
| Solidity / solc        | 0.8.39                   | Smart contract dili ve derleyicisi. `HGSSettlement.sol`, TL muhasebesini, tarifeleri, geçiş durumlarını ve kurum yetkilerini tanımlar; solc bunu EVM bytecode'una derler.                               |
| OpenZeppelin Contracts | 5.7.0                    | Sözleşme kütüphanesi. Bu projede `AccessControl` rol altyapısı için kullanılır. Ayrıca operatöre ait signer adresi ve PTT signer eşlemesi sözleşmede kontrol edilir. Token oluşturmak için kullanılmaz. |
| Besu storage / BONSAI  | Node başına ayrı storage | Besu kendi kalıcı storage'ını yönetir; BONSAI world-state saklama biçimidir. Her node farklı Docker volume'una yazar. Blockchain PostgreSQL'de tutulmaz.                                                |
| Merkle Patricia Trie   | Besu'nun yerleşik yapısı | State, transaction ve receipt bütünlüğünü root hash'leriyle temsil eden yapıdır. Uygulamaya özel ikinci bir Merkle ağacı yazılmamıştır.                                                                 |

Ücretsiz işlem ağında `gasPrice=0` ve `baseFee=0` kullanılır. Gas tüketimi ölçülmeye devam eder; parasal transaction ücreti sıfırdır. Kuruş bakiyeleri native coin veya ERC token bakiyesi değildir. Chain ID `6642026`'dır. İşlemli bloklar için minimum periyot 2 saniyedir; empty-block beklemesi 86400 saniye olarak ayarlanmıştır. İşlem geldiğinde önce boş blok gerekmez. Bu, boş blokları tamamen kapatma veya kesin 2 saniyede receipt garantisi değildir. [Besu QBFT](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft), [free-gas belgesi](https://docs.besu-eth.org/private-networks/how-to/configure/free-gas).

### Geliştirme, deployment ve test araçları

| Teknoloji                       | Projedeki sürüm / tercih                | Görevi                                                                                                                                                                  |
| ------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hardhat                         | 3.22.0                                  | Solidity build, izole contract testleri ve geliştirme araçları. Deploy script'leri sözleşmeyi gerçek Besu'ya kurar; Hardhat Network final blockchain değildir.          |
| npm workspaces                  | npm 11.19.1                             | `apps/web`, `apps/api` ve `blockchain` paketlerini tek monorepo içinde yönetir. Exact dependency sürümleri ve lockfile tekrar üretilebilir kurulumu destekler.          |
| Docker                          | Container altyapısı                     | Besu, API ve web süreçlerini bağımlılıklarıyla paketler. Image sürümleri/digest'leri Compose ve Dockerfile'larda sabitlenir.                                            |
| Docker Compose                  | Compose V2                              | Container, internal network, named volume, healthcheck ve başlangıç bağımlılıklarını tek YAML tanımından yönetir.                                                       |
| Mocha ve Chai                   | 12.0.3 / 6.3.0                          | Hardhat contract testlerinin test runner ve assertion araçlarıdır. Yetki, durum geçişi ve muhasebe değişmezleri sınanır.                                                |
| Node test runner                | Node.js ile yerleşik                    | Backend birim testlerini çalıştırır. Fastify injection ve test double'larıyla API davranışı izole kontrol edilir; gerçek Besu integration testleri ayrıca vardır.       |
| Vitest                          | 5.1.1                                   | Frontend test runner. UI state, formatting, loading ve error davranışlarını test eder.                                                                                  |
| React Testing Library / jsdom   | 16.3.3 / 31.0.1                         | React bileşenlerini test DOM'unda kullanıcı etkileşimleri üzerinden sınar. Gerçek browser testinin yerine geçmez.                                                       |
| Playwright                      | 1.65.1                                  | Gerçek Chrome üzerinde iki geçişi, explorer'ı, mobile/reduced-motion davranışını ve restart sonrası kalıcılığı uçtan uca test eder.                                     |
| Prettier                        | 3.9.10                                  | Kaynak kod ve Markdown biçimini tutarlı tutar.                                                                                                                          |
| iptables / ip6tables ve setpriv | Web image'ında sabitlenmiş OS paketleri | Web container'ının dış IPv4/IPv6/DNS çıkışını sınırlar; bootstrap sonrasında NGINX'in kullanıcı ve capability yetkilerini düşürür. Host genel firewall'u değiştirilmez. |

Ana teknoloji sürümleri `package.json`, workspace manifest'leri ve Compose/Dockerfile'lardan alınmıştır. Transitive paketlerin tamamı tabloda tekrar edilmez; `package-lock.json` içindedir. Resmî kaynak/sürüm matrisi: [official-sources.md](../research/official-sources.md).

## 6. Blok içinde sözleşmeyi nasıl görürüz?

ADR-0012 kapsamında işlemden **Sözleşme kodunu incele** paneli açılır. HGS ve OpenZeppelin source dosyaları, ABI, creation/runtime bytecode ve compiler bilgileri aynı observer içinde gösterilir. Public kaynak bundle'ı aynı Hardhat input'u ve solc ile build sırasında üretilir; API runtime compiler veya dış verification servisi çalıştırmaz. Gerçek deploy transaction'ı ve constructor immutable değerleri uygulanmış tam runtime ağ koduyla eşleşirse yerel build doğrulama etiketi verilir. Kodun gözlem bloğu gösterilir; historical-state okuması iddia edilmez.

Bir blok transaction'ları içerir. Sözleşme ilk kez **deploy transaction** ile oluşturulur. Daha sonraki normal çağrılar sözleşme adresini ve ABI ile kodlanmış çağrı verisini, yani `calldata` taşır. Solidity kaynak kodunun tamamı her blokta tekrar yazılmaz.

```mermaid
flowchart LR
    Source["HGSSettlement.sol<br/>Projede kaynak kod"]
    Build["Hardhat ile solc<br/>Derleme"]
    Artifact["Creation bytecode ve ABI<br/>Build çıktıları"]
    Deploy["Deploy transaction<br/>Creation bytecode ve constructor parametreleri"]
    Account["Sözleşme hesabı<br/>Runtime bytecode ve storage"]
    Call["Normal transaction<br/>Sözleşme adresi ve calldata"]
    EVM["Besu içindeki EVM<br/>Yetki ve iş kurallarını çalıştırır"]
    Receipt["Transaction receipt<br/>Sonuç, gas ve event logları"]

    Source --> Build --> Artifact --> Deploy --> Account
    Call --> EVM
    Account -->|"Kod ve mevcut durum"| EVM
    EVM -->|"Başarılıysa durum değişikliği"| Account
    EVM --> Receipt
```

Receipt ve loglar execution sonuçlarıdır; transaction body ile aynı veri yapısı değildir. Blok header'ındaki `receiptsRoot` bu sonuçların, `stateRoot` ise blok sonrası global state'in bütünlüğüne taahhüt verir.

| Gezgin üzerinden erişilecek bilgi         | Kaynak                                 | Mevcut durum                                                                                                       |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| İşlemin hedef adresi ve göndereni         | `eth_getTransactionByHash`             | API ve işlem ekranında var                                                                                         |
| Başarı/revert, block hash/number ve gas   | `eth_getTransactionReceipt`            | API ve işlem ekranında var                                                                                         |
| HGS event'leri ve parametreleri           | Receipt logları + proje ABI'si         | Decode edilerek gösteriliyor                                                                                       |
| Çağrılan fonksiyon ve giriş parametreleri | Transaction input + doğru ABI          | Aktif HGS contract için API ve işlem ekranında çözümlenir; bilinmeyen input ham gösterilir                         |
| Deploy edilen sözleşme adresi             | Deployment receipt `contractAddress`   | Deploy manifest'inde ve deployment transaction ayrıntısında gösterilir                                             |
| Çalışan bytecode                          | `eth_getCode(address, blockTag)`       | Güncel gözlem bloğuyla kod panelinde gösterilir; tam runtime karşılaştırılır                                       |
| Okunabilir Solidity kaynak kodu           | Yeniden derlenmiş public kaynak paketi | HGS ve OpenZeppelin import'ları kod panelinde gösterilir; creation ve immutable dahil runtime eşleşmesi doğrulanır |

Her transaction'ın hedefi sözleşme olmak zorunda değildir. Planlanan ekran normal hesap transferini, sözleşme çağrısını ve deploy işlemini ayırmalıdır. Bilinmeyen ABI için fonksiyon adı uydurulmamalı; ham input gösterilmelidir. Kaynak dosyasını göstermek tek başına deployed bytecode ile source eşleşmesinin doğrulandığı anlamına gelmez. `eth_getCode` için seçilen block tag açık gösterilir; eski state'in bulunabilirliği storage geçmişine bağlıdır. [JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/), [Solidity compiler](https://docs.soliditylang.org/en/v0.8.39/using-the-compiler.html).

## 7. Merkle root ve blok arama farklı görevlerdir

| Alan               | Temsil ettiği veri                                                |
| ------------------ | ----------------------------------------------------------------- |
| `transactionsRoot` | Bloktaki transaction trie'ının root hash'i                        |
| `receiptsRoot`     | Bloktaki receipt trie'ının root hash'i                            |
| `stateRoot`        | Blok sonrası global hesap ve sözleşme state trie'ının root hash'i |
| `parentHash`       | Önceki bloğun hash'i; bloklar arasındaki bağlantı                 |

Besu bu alanları üretir ve doğrular. Root değerlerini ekranda göstermek, ayrıca transaction inclusion proof üretip doğruladığımız anlamına gelmez. Ayrı bir proof ekranı mevcut değildir. [Merkle Patricia Trie açıklaması](https://ethereum.org/developers/docs/data-structures-and-encoding/patricia-merkle-trie/).

Blok bulmak için API numara aramasında `eth_getBlockByNumber`, hash aramasında `eth_getBlockByHash` kullanır. Bu nedenle arama için yeni bir Merkle sistemi veya PostgreSQL indeksi kurmaya gerek yoktur. `BlockDTO` üç gerçek root'u ve diğer header alanlarını `/explorer` sayfasına taşır. Sayfa doğrudan URL, numara/hash arama, parent/komşu bloklar, işlem ve JSON incelemesini sağlar.

## 8. Verinin ve anahtarların yeri

| Veri                                                      | Bulunduğu yer                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| Geçiş, tarife, bakiye, pending, operatör geliri, komisyon | Sözleşme state'i; Besu node'larında kalıcı storage                 |
| Blok, transaction ve receipt/event geçmişi                | Besu blockchain storage'ı                                          |
| Sözleşme runtime bytecode'u                               | Blockchain account state'i                                         |
| Solidity source, ABI ve deployment script'leri            | Proje/build dosyaları; kaynak kod kendiliğinden her bloğa yazılmaz |
| Kurum transaction-signing key'leri                        | Yerel dosyalar; API'ye salt okunur mount                           |
| Admin/deployer key                                        | Yalnız kontrollü deployment işi; runtime API mount'unda yok        |
| Validator node key'leri                                   | Her Besu node'una ait ayrı yerel kimlik dosyası                    |
| Demo adları ve sunum konfigürasyonu                       | Zincir dışı demo dosyaları ve arayüz                               |
| Henüz gönderilmemiş geçiş taslağı                         | Tarayıcı state'i / localStorage; blockchain kaydı değildir         |

## 9. Çalıştırma ve güven sınırları

Altı sürekli servis vardır: web, API ve dört Besu. `storage-init`, `deploy` ve `tooling` yardımcı işlerdir; Hardhat kalıcı yedinci bir blockchain node'u değildir. Deployment manifest'leri için ayrıca `deployment` named volume'u bulunur.

Host'a yalnız `127.0.0.1:8080` yayınlanır. API portu 3000, Besu RPC portu 8545 ve node'ların P2P portları Docker iç ağında kalır. API `app` ve `chain` internal ağlarına bağlıdır. Web `app` ve localhost publication için kullanılan `edge` ağına bağlıdır; kendi network namespace'indeki çıkış filtresi yalnız gerekli internal API erişimine ve mevcut bağlantı cevaplarına izin verir. Runtime dış IPv4/IPv6/DNS çıkışı engellenir.

Bu tek API, yerel eğitim için dört kurum signer'ına erişir. UI'da kurum değiştirmek production authentication değildir. Contract rollerini node konsensüsüyle karıştırmamak gerekir. Sistem gerçek banka transferi yapmaz; token, public chain bağlantısı, PostgreSQL, Redis, message queue veya bulut servisi içermez.

Normal restart veriyi korur. Taze zincir kurmak için reset ayrı ve onaya bağlı işlemdir; reset yapılmamıştır. `/explorer` arama/root/input incelemesi ADR-0011, kaynak/ABI/bytecode/compiler paneli ADR-0012 kapsamındadır. Public kaynak paketi build aşamasında aynı compiler ile üretilir; API runtime compiler veya dış verification servisi kullanmaz. Reset [genişleme planında](../plans/07-explorer-and-fresh-chain.md) ayrı kapsamdır.

## 10. Diyagramları Markdown ile çizdirme

Dosyadaki ilgili `mermaid` kod bloğunu, üçlü backtick satırlarıyla birlikte Mermaid destekleyen Markdown belgesine kopyalayın. Düz Markdown desteği tek başına diyagram render edeceği anlamına gelmez; kullanılan editörün Mermaid desteği açık olmalıdır. Mermaid düzenleyicisine yapıştırırken yalnız `flowchart` veya `sequenceDiagram` ile başlayan içeriği alın.

Bu diyagramlar açıklayıcı şemalardır; canlı veri sorgulamaz ve gerçek block hash üretmez. Ana topoloji [compose.yaml](../../compose.yaml), bağımlılıklar workspace manifest'leri, iş kuralları [HGSSettlement.sol](../../blockchain/contracts/HGSSettlement.sol), API davranışı [gateway.ts](../../apps/api/src/gateway.ts) ile karşılaştırılmıştır.
