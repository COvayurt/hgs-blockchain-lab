# Sistem mimarisi

2026-11-28 ADR-0011: `/explorer` ayrı Block Observer sayfasıdır. Mevcut React/NGINX/API mimarisinde numara/hash araması ve header/root/işlem incelemesi sunar; yeni container, router paketi, database veya RPC proxy eklenmedi. Native History API blok/transaction seçimini URL'ye taşır. Ayrıntı [kullanım rehberinde](../user-guide/block-observer.md).

Sunum ve rapor için Mermaid diyagramları, teknoloji açıklamaları ve blok/sözleşme ilişkisini bir araya getiren [üst düzey mimari belgesi](high-level-architecture.md) hazırlanmıştır. Mevcut sistem ve planlanan gezgin genişlemesi orada açıkça ayrılır.

Durum: A1–A8 onaylandı ve uygulandı; **London EVM**. ADR-0009 no-egress koşuluyla revize edildi ve uygulandı. Topoloji dört Besu + API + web; chain/app internal ağları, yalnız web için guarded edge bridge. Web bootstrap filtresi yeni dış bağlantıları reddeder, runtime NGINX UID101/capability0 çalışır.

```mermaid
flowchart LR
  B[Tarayıcı Türkçe React] -->|HTTP localhost 8080| W[Web NGINX]
  W -->|Sadece uygulama endpointleri| A[Fastify API]
  A -->|İmzalı raw transaction / okuma| P[Besu PTT RPC]
  P <-->|QBFT P2P| K[Besu KGM]
  P <-->|QBFT P2P| O[Besu Otoyol]
  P <-->|QBFT P2P| E[Besu ERG]
  K <--> O
  K <--> E
  O <--> E
  P --> S[HGSSettlement her node aynı state]
  A -.salt okunur sağlık ve zincir doğrulaması.-> K
  A -.-> O
  A -.-> E
```

## Bileşen ve sınırlar

| Bileşen        | Sorumluluk                                                       | Kalıcılık ve güven                                                                 |
| -------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Web            | Geçiş taslağı, kurum kontrolü, öğrenme akışı, explorer           | Anahtar yok; demo adları sunum konfigürasyonu; localStorage yalnızca taslak/tercih |
| API            | Sabit signer yönlendirmesi, validation, receipt ve event sorgusu | Tek process; kurum anahtarlarına sahip güvenilen demo servisi                      |
| HGSSettlement  | Bakiye, geçiş state, tarife, komisyon ve kurum yetkisi           | Zincirde temel iş state'i; event tek doğruluk kaynağı değil                        |
| 4 Besu         | İşlem doğrulama, contract execution, QBFT, RPC                   | Her node ayrı kimlik, ayrı named volume; Besu yerel storage                        |
| Deployment job | Derleme/deploy ve manifest doğrulama                             | Geçici servis; admin anahtarı sadece burada; tekrar deploy otomatik değil          |

Ayrı RPC node, database, cache ve queue servisi önerilmez. API belleğindeki geçici kilit ve bekleyen istek bilgisi harici kuyruk değildir. Esas durum yeniden başlatmada zincirden okunur. Tüm bakiyeler aynı blockTag üzerinden alınarak tutarlı snapshot üretilir.

## Beş ayrı kimlik/yetki kavramı

1. Validator node key: P2P kimliği ve QBFT imzaları; yalnızca o node'a verilir.
2. Transaction signer: KGM, PTT, Otoyol, ERG için dört ayrı server-side key; validator key'lerinden farklıdır.
3. Business authorization: contract role ve sabit operatorId→signer bağı birlikte kontrol edilir.
4. Consensus: validator çoğunluğu sıralama/finality sağlar; kurumun muhasebe onayı değildir.
5. EVM execution: tüm node'lar transaction'ı aynı kurallarla çalıştırır; yetki hatası revert üretir.

Admin/deployer beşinci business signer'dır; runtime API'ye verilmez. Müşterinin cüzdanı gerekmez. Müşteri bakiyesi sentetik customerId altında simüle TL alacağıdır.

## Güven modeli

Rol seçimi kullanıcı kimliğini doğrulamaz. Yerel demo kullanıcısı kurum rolleri arasında geçerek izin verilen sabit eylemleri tetikleyebilir. Browser'ın adres, key, arbitrary ABI method veya raw transaction seçmesine izin verilmez. API signer'ı endpoint ve kayıtlı passage.operatorId üzerinden belirler; UI kurum bilgisi sadece izin tutarlılığı kontrolüdür. API ele geçirilirse içindeki dört kurum anahtarı risk altındadır; contract UI tıklamasıyla yetki artırılmasını engellese de server compromise'a karşı kurum bağımsızlığı sağlamaz.

Host'a yalnızca web 127.0.0.1:8080 açılır. API/RPC ve P2P Compose ağında kalır. İsteğe bağlı diagnostic RPC exposure yeni port tasarımı olarak ayrıca değerlendirilir. Browser ham RPC proxy'si bulunmaz. QBFT namespace içerde açık olsa da API yalnızca belirli read metotlarını sunar; vote/permission/admin/debug metotlarını forward etmez.

Dört container tek fiziksel bilgisayarda çalışır. Bu birden çok node'u gösterir; gerçek kurum, altyapı, anahtar muhafazası veya arıza alanı bağımsızlığı sağlamaz. Tüm ağa host sahibi hâkimdir.

## Alternatifler

Hardhat-only final ağ gerçek Besu gereksinimini karşılamaz. Ayrı RPC node izolasyonu artırır ancak beşinci JVM ekler. PostgreSQL indekslemeyi kolaylaştırır ancak MVP ölçeğinde state ve event sorguları yeterlidir. WebSocket yerine 2 saniyelik HTTP polling ile başlangıç yapılması bağlantı/yeniden bağlanma durumlarını azaltır; kısa gecikme ve ek sorgu maliyeti vardır. Bunlar proje önerileridir; kabul kaydı ADR'lerde tutulacaktır.

## Yerel giriş ve kapalı çıkış

Tarayıcı yalnız127.0.0.1:8080'de yayınlanan web portuna ulaşır. Web app+edge üzerinde; API app+chain üzerinde; Besu yalnız chain üzerinde. Web'in root bootstrap süreci yalnız kendi network namespace'inde OUTPUT deny kurar, internal API IPv4:3000'ü sabitler, DNS'i kapatır; sonra UID/GID101'e geçip bütün capability setlerini sıfırlar. Established bağlantı cevapları izinli olduğundan tarayıcıya HTTP cevapları gider. Kernel policy kurulmadan veya privilege düşmeden HTTP sunucusu açılmaz. Host firewall/global Docker ayarı değişmez. Ayrıntı ADR-0009 ve web-entrypoint.sh; egress.json gerçek probe kanıtıdır. API yeniden yaratılırsa literal upstream'i tazelemek için web restart edilir.
