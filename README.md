# BBG664 — HGS Gelir Mutabakatı

Hacettepe Üniversitesi Bilişim Enstitüsü, 2026–2027 Güz Dönemi

**Abdullah Canberk Ovayurt ve Şeyda Benli**

İzinli bir blok zinciri üzerinden HGS geçiş kaydı, tahsilat ve operatörlere gelir dağıtımını gösteren ders projesi. Uygulama, dört Hyperledger Besu doğrulayıcısı (KGM, PTT, Otoyol A.Ş. ve ERG), QBFT konsensüsü, Solidity akıllı sözleşmesi, Fastify API ve React arayüzünden oluşur. TL bakiyeleri simüle edilir. İşlem, receipt ve blok verileri gerçek yerel Besu ağından okunur.

| Ekran | Yerel adres |
| --- | --- |
| HGS uygulaması | [http://127.0.0.1:8080](http://127.0.0.1:8080) |
| Blok zinciri gözlemcisi | [http://127.0.0.1:8080/explorer](http://127.0.0.1:8080/explorer) |

## 1. AI agent ile çalıştırma

Depoyu bilgisayarınıza klonlayıp kök dizinini Codex, Claude Code veya terminal erişimi olan başka bir kodlama agent'ında açın. Agent'a aşağıdaki promptu verin.

```text
Bu depodaki BBG664 HGS gelir mutabakatı projesini yerel bilgisayarımda çalıştır.

Önce kökteki AGENTS.md ve hgs-blockchain-lab/AGENTS.md dosyalarını oku.
Proje bağlamı ve en güncel ilerleme için hgs-blockchain-lab/docs/project-context.md
ve hgs-blockchain-lab/docs/progress.md dosyalarını incele.

Uygulama komutlarını hgs-blockchain-lab/ dizininde çalıştır.
Node 24.22.3, npm 11.19.1, Docker Engine ve Docker Compose erişimini kontrol et.
Yerel Node dağıtımı varsa proje talimatlarındaki PATH ayarını kullan.
Docker ve localhost API üzerinden mevcut servis durumunu kontrol et.

Sistem zaten çalışıyorsa sağlık kontrolünü doğrula. Mevcut kurulum durmuşsa
aynı zincir ve deployment ile yeniden başlat. Gerçekten ilk kurulumsa
README'deki manuel kurulum adımlarını sırayla uygula.

Mevcut blockchain verilerini, anahtarları, bakiyeleri ve volume'ları koru.
Açık onayım olmadan reset veya veri silme işlemi yapma. Başlangıç kontrolü
amacıyla HGS işlemi gönderen testleri çalıştırma.

Uygulamanın localhost üzerinde cevap verdiğini, /api/ready sonucunu ve
/api/chain/status üzerinden dört QBFT doğrulayıcısının durumunu kontrol et.
Bir hata olursa ilgili servis loglarını incele ve güvenli şekilde gider.
Sonunda çalışan URL'leri paylaş ve uygulamayı açık bırak.
```

Agent'ın çalışma ortamında terminal, Docker daemon ve ilk kurulum için paket/image kaynaklarına erişim bulunmalıdır. Docker Desktop kapalıysa açın ve Docker erişimi için gereken yerel izinleri verin.

## 2. Manuel çalıştırma

### Ön koşullar

- Docker Desktop (Docker Engine ve Compose v2) çalışır durumda olmalı.
- Node.js **24.22.3** ve npm **11.19.1** kurulu olmalı.
- Doğrulanan ortam macOS Apple Silicon (ARM64). Docker'a yeterli RAM ayırın; geliştirme ortamında yaklaşık 8 GB ayrıldı. Pinlenmiş Docker image digest'leri nedeniyle başka platformlarda uyumluluk ayrıca değerlendirilmelidir.
- Host üzerinde `127.0.0.1:8080` ve Docker ağında `172.29.166.0/24` kullanılabilir olmalı.
- İlk paket ve image edinimi için internet erişimi gerekir. Hazır image'larla normal çalışma tamamen yereldir.

### İlk kurulum

Depo kökünden terminalde aşağıdaki komutları çalıştırın.

```sh
cd hgs-blockchain-lab
node --version
npm --version
docker info --format '{{.ServerVersion}}'
docker compose version
```

Bu makinede proje için önceden indirilmiş yerel Node dağıtımı bulunuyorsa `node` ve `npm` komutlarından önce şu PATH ayarını kullanabilirsiniz.

```sh
export PATH="$PWD/.local/node-v24.22.3-darwin-arm64/bin:$PATH"
```

Sürümler uygun olduğunda paketleri yükleyin, ağı hazırlayın, image'ları derleyin ve servislere başlayın.

```sh
npm ci --ignore-scripts
npm run init:network
npm run lab:build
npm run lab:up
```

`init:network` ilk kurulumda yerel geliştirme kimliklerini ve genesis yapılandırmasını üretir. Compose, dört Besu doğrulayıcısını başlatır, akıllı sözleşmeyi deploy eder veya mevcut deployment'ı doğrulayıp kullanır, ardından API ve web arayüzünü açar.

### Başlatma ve sağlık kontrolü

Dört Besu doğrulayıcısı, API ve web olmak üzere altı sürekli servis bulunur. `storage-init` ve `deploy` görevleri başarıyla bitince `Exited (0)` olarak görünebilir. Servislerin hazır olması birkaç dakika sürebilir.

```sh
docker compose ps -a
curl --fail http://127.0.0.1:8080/api/ready
curl --fail http://127.0.0.1:8080/api/chain/status
```

Başarıyla hazır olduğunda tarayıcıdan **[http://127.0.0.1:8080](http://127.0.0.1:8080)** adresini açın. Docker RPC ve API portları yalnız dahili ağda kullanılır.

### Daha önce kurulmuş projeyi yeniden açma

Depo kökünden `cd hgs-blockchain-lab` komutunu çalıştırın. Hazır image'lar ve mevcut ağ yapılandırmasıyla internetten yeni image çekmeden başlatabilirsiniz.

```sh
docker compose up -d --no-build --pull never
docker compose ps -a
curl --fail http://127.0.0.1:8080/api/ready
```

Aynı `.local` ağ yapılandırması, anahtarlar ve Docker volume'ları kullanıldığında zincir geçmişi ve aktif sözleşme korunur. Kaynak kod veya image güncellendiyse önce `npm run lab:build` çalıştırın.

### Durdurma

Uygulama dizininden aşağıdaki komutla servisleri durdurun.

```sh
docker compose stop
```

`docker compose up -d --no-build --pull never` ile tekrar devam edebilirsiniz. `docker compose down --volumes` ve reset işlemleri blockchain verisini silebilir. Veri silme ve yeniden genesis oluşturma işlemleri için [reset rehberini](hgs-blockchain-lab/docs/user-guide/reset.md) inceleyin.

### Sorun giderme

```sh
docker compose ps -a
docker compose logs --tail=100 besu-ptt
docker compose logs --tail=100 deploy
docker compose logs --tail=100 api
docker compose logs --tail=100 web
```

Başlangıçta API henüz hazır değilse sağlık kontrolünü servisler hazır olduktan sonra tekrarlayın. API container'ı yeniden oluşturulmuşsa `docker compose restart web` kullanın. Ayrıntılı kurulum ve işletim açıklamaları [yerel kurulum rehberinde](hgs-blockchain-lab/docs/user-guide/local-setup.md) bulunur.

## 3. Uygulamanın kullanımı

1. Geçiş sekmesinden bir araç ve güzergâh seçin.
2. İlgili otoyol işletmecisi adına geçiş kaydını zincire gönderin.
3. PTT adına geçiş ücretini tahsil edin.
4. PTT adına geliri dağıtın. Üçüncü blockchain işlemiyle mutabakat tamamlanır.
5. Geçmiş, Mutabakat ve Blok Gözlemcisi ekranlarında işlemleri, blokları ve gelir dağıtımını inceleyin.

[Demo kılavuzu](hgs-blockchain-lab/docs/demo-guide.md)

## 4. Teknik belgeler

- [Uygulama README](hgs-blockchain-lab/README.md)
- [Agent çalışma talimatları](hgs-blockchain-lab/AGENTS.md)
- [Proje bağlamı ve teknik mimari](hgs-blockchain-lab/docs/project-context.md)
- [Mimari diyagramlar](hgs-blockchain-lab/docs/architecture/high-level-architecture.md)
- [Test sonuçları](hgs-blockchain-lab/docs/testing/test-results.md)
