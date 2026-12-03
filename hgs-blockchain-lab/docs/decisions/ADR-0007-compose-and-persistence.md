# ADR-0007 Compose topolojisi ve kalıcılık

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

Tek bilgisayarda altı daimi servis, korunmuş blockchain verisi ve tekrarlanabilir offline runtime gerekir.

## Öneri

4 Besu + API + web; geçici init/deploy jobs. Mevcut Docker 29.1.3/Compose 2.40.3; Node 24.22.3 slim, NGINX unprivileged 1.30.8, Besu pinned tag+digest. İç chain/app networks; yalnız 127.0.0.1:8080. Dört data volume ve deployment metadata volume. Health/readiness; parallel validator startup; idempotent deployment; minimal privilege. Ayrıntılar compose-proposal.md onay kapsamındadır.

## Gerekçe ve avantajlar

Altı container görevleri karşılar. Aynı origin proxy ile API/RPC host portları kapalı kalır. Persistent node identity/genesis/code doğrulaması normal restart ve yeniden çalıştırmayı güvenli tutar. NGINX web runtime'ı bir yedinci daimi servis eklemez.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Host native Besu | Docker overhead yok | Java/node process ve kurulum taşınabilirliği yükü |
| Dedicated RPC node | İzolasyon | Ek JVM ve memory |
| Vite preview runtime | Hızlı | Final statik servis için uygun kalıcı sunucu seçimi değil |
| API'yi de host'a açma | Kolay debug | Gereksiz erişim/CORS yüzeyi |
| Otomatik reset/redeploy | Her demo temiz başlar | Geçmişi/veriyi kaybettirir, kullanıcı onay kuralını ihlal eder |

## Karmaşıklık ve güvenlik etkisi

Non-root image desteği/UID test edilir, key dosyası yalnız gerekli servise; Docker socket yok. depends_on'a ek readiness gerekir. 24 GiB host/7.65 GiB Docker kaynak riski ölçülmeden çözülmüş sayılamaz. Reset ayrı açık onay ister; genel mimari onay bunu kapsamaz.

## Plana etkisi

M1 ağ Compose temelini, M5 API/web ve offline/persistence tamamlanmasını yapar. Image tag veya ARM64 uygun değilse farklı major sessiz seçilmez. Kaynak ayarı kullanıcı bilgisi dışında değiştirilmez.

## Resmî kaynaklar

Erişim: 2026-11-25. [Startup order](https://docs.docker.com/compose/how-tos/startup-order/), [Volumes](https://docs.docker.com/engine/storage/volumes/), [NGINX image](https://github.com/nginx/docker-nginx-unprivileged), [Besu Docker](https://docs.besu-eth.org/public-networks/get-started/install/run-docker-image). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A7 - ok” yanıtı. Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.
