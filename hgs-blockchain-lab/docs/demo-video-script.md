# HGS Blockchain Lab — 90 saniyelik sunum

**BBG664 · Abdullah Canberk Ovayurt & Şeyda Benli**

**Toplam süre 1 dakika 30 saniye.** Konuşma metnini ekran geçişleriyle eş zamanlı okuyun.

[Dashboard](http://127.0.0.1:8080) · [Zincir Gözlemcisi](http://127.0.0.1:8080/explorer)

## Konuşma ve ekran akışı

### 00:00–00:08 · Proje tanıtımı

**Ekran** Dashboard.

> BBG664 kapsamında geliştirdiğimiz HGS Blockchain Lab, dört kurum arasında HGS tahsilatını ve gelir dağılımını blockchain üzerinde simüle ediyor.

### 00:08–00:24 · Docker mimarisi

**Ekran** Docker Desktop → `hgs-blockchain-lab`, ardından mimari diyagramı.

> Docker'da React web arayüzü, Fastify API ve KGM, PTT, Otoyol A.Ş., ERG olmak üzere dört Hyperledger Besu validator çalışıyor. API, kurum adına işlemi imzalayıp blockchain ağına gönderiyor.

### 00:24–00:36 · Konsensüs ve kurum yetkileri

**Ekran** Mutabakat → Validator ağı veya mimari diyagramı.

> QBFT ile dört validator'dan en az üçü bloğu kesinleştiriyor. Operatör kendi geçişini kaydediyor. PTT tahsilatı ve dağıtımı imzalıyor. Akıllı sözleşme yetkiyi ve muhasebe kurallarını denetliyor.

### 00:36–00:54 · KGM geçişi

**Ekran** Ayşe'nin aracı ve KGM Otoyolu → Geçiş Yap → KGM ile kayıt → PTT ile tahsilat → PTT ile dağıtım.

> İlk geçişte PTT, Ayşe'nin HGS hesabından 100 TL tahsil ediyor. Akıllı sözleşme yüzde iki komisyonla 98 TL'yi KGM'ye, 2 TL'yi PTT'ye aktarıyor.

### 00:54–01:04 · Bakiye yükleme

**Ekran** HGS bakiye yükle → Ayşe → 100 TL → Bakiye yükle.

> İkinci geçiş öncesinde PTT imzasıyla 100 TL bakiye yüklüyoruz. Bu işlem de blockchain üzerinde onaylanıyor.

### 01:04–01:20 · Otoyol A.Ş. geçişi

**Ekran** Yeni geçişe hazırlan → Otoyol A.Ş. → kayıt, tahsilat ve dağıtım.

> İkinci geçişte aynı üç işlem tamamlanıyor. 250 TL'nin 245 TL'si Otoyol A.Ş.'ye, 5 TL'si PTT'ye dağıtılıyor.

### 01:20–01:30 · Mutabakat ve kanıt

**Ekran** Mutabakat → son işlem bağlantısı → Zincir Gözlemcisi.

> Mutabakatta toplam muhasebenin korunduğunu görüyoruz. Gözlemcide gerçek transaction hash'ini ve işlemin kesinleştiği bloğu inceleyebiliyoruz.

## Sunumda kullanılacak diyagramlar

### Docker mimarisi

```mermaid
flowchart TD
    User["Kullanıcı / Tarayıcı"]
    subgraph Docker["Docker Compose"]
        Web["web · React / NGINX"]
        API["api · Fastify / ethers.js"]
        subgraph Besu["Hyperledger Besu · QBFT"]
            PTT["PTT validator"]
            KGM["KGM validator"]
            OTO["Otoyol A.Ş. validator"]
            ERG["ERG validator"]
            PTT <--> KGM
            PTT <--> OTO
            PTT <--> ERG
            KGM <--> OTO
            KGM <--> ERG
            OTO <--> ERG
        end
        Web <-->|HTTP| API
        API <-->|JSON-RPC| PTT
    end
    User <-->|"localhost:8080"| Web
```

### İşlem ve onay akışı

```mermaid
sequenceDiagram
    actor U as Kullanıcı
    participant A as API
    participant P as PTT Besu RPC
    participant V as Dört validator
    U->>A: Arayüzden işlem isteği
    A->>A: Kurum anahtarıyla imzala
    A->>P: İmzalı transaction
    P->>V: P2P paylaşım
    V->>V: EVM ve QBFT (en az 3/4)
    A->>P: Receipt sorgusu
    P-->>A: Blok, hash, event
    A-->>U: Onaylı sonuç
```

### HGS iş akışı

```mermaid
flowchart LR
    A["Operatör · Kayıt"] --> B["PTT · Tahsilat"] --> C["PTT · Dağıtım"] --> D["Mutabakat"]
```

## Kayıt öncesi hazırlık

- Dashboard'da Ayşe'nin hesabını ve KGM güzergâhını hazır bulundurun. Docker Desktop ve Markdown önizlemesini açık tutun.
- 24 Aralık 2026 kontrolünde Ayşe'nin bakiyesi 300 TL idi. Bu kayıt planı 300 → 200 → 300 → 50 TL akışını ve toplam 7 blockchain transaction'ını hedefler. Çekime başlamadan güncel bakiyeyi kontrol edin.
- Kayıt sırasında transaction onayını bekleyin. Bekleme süreleri uzarsa onaylı sonucu gösteren görüntülerle videoyu 01:30'a kırpın.
- TL tutarları simüle edilmiş muhasebe değerleridir. Transaction, receipt, blok ve konsensüs gerçek Besu ağından gelir. Dört validator aynı fiziksel bilgisayarda ayrı container'larda çalışır ve kendi kalıcı Docker volume'larına sahiptir.

Dosyayı açmak için proje kökünde şu komutu çalıştırın.

```bash
open -a "Visual Studio Code" docs/demo-video-script.md
```

`⌘ + Shift + V` ile Mermaid diyagramlarının çizildiği Markdown önizlemesini açın.
