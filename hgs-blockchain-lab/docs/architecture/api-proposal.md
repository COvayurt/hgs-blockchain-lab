# API arayüzü ve transaction yönetimi önerisi

Durum: ADR-0005 kullanıcı tarafından onaylandı. Path ve DTO isimleri teknik İngilizce, mesajlar Türkçe.

| Method ve endpoint | İşlev | Signer / veri |
|---|---|---|
| GET /api/health | Process liveness | Secret yok |
| GET /api/ready | Chain/genesis/contract/signer kontrolleri | Uygun değilse 503 |
| GET /api/config | Sentetik demo tanımları, izinli action'lar | Public adresler olabilir; key yok |
| GET /api/snapshot | Tüm bakiyeler, pending, passage özetleri | Aynı blockTag ve blockHash |
| POST /api/ptt/top-ups | ADR-0016: `topUpId`, `customerId`, pozitif `amountKurus` string; onaylı veya bekleyen receipt | PTT signer; V2 defteri |
| GET /api/passages | Bounded kayıt listesi | Event'lerden aday ID, contract'tan state |
| GET /api/passages/:id | Temel passage state | getPassage |
| GET /api/passages/:id/transactions | Dört stage event'i ve receipt | Gerçek hash ve log metadata |
| POST /api/operators/:operatorId/passages | passageId/customerId/routeId/plate kaydı; isteğe bağlı tagId | Route operator'ına sabit signer; role mismatch ret |
| POST /api/ptt/passages/:id/collect | Tahsilat | Sabit PTT signer |
| POST /api/ptt/passages/:id/distribute | Gelir dağıtımı | Sabit PTT signer |
| GET /api/chain/status | Height/node erişimi/validator kümesi | Allowlisted read RPC |
| GET /api/blocks | Yakın block'lar ve cursor | Limit varsayılan 10, maksimum 50 |
| GET /api/blocks/:numberOrHash | Block hash/parent/time/tx | Besu verisi |
| GET /api/transactions/:hash | Tx/receipt/gas/decoded event | Pending receipt null olabilir |

Draft oluşturmak için server signer veya zincir transaction'ı gerekmez. Browser sentetik ID üretir ve aynı taslağın retry'larında korur. API raw private key, arbitrary signer address veya arbitrary ABI method kabul etmez. Institution selector gerçek authentication değildir; lokal demo bütün sabit kurum adımlarını çalıştırabilir.

İş response'u transactionHash, pending/mined/reverted durumu ve varsa blockNumber/blockHash/gasUsed/decodedEvents içerir. Kuruş, gas ve büyük sayı alanları integer string; HTTP schema bunları açık tanımlar.

Receipt yaklaşık 20 saniye bounded beklenebilir; 202 pending response hash taşır ve browser GET transaction endpoint'ini sorgular. Yazma action'ı otomatik polling ile tekrarlanmaz. Wrong chain/deployment 503; schema 400; unknown passage 404; state/payload conflict 409; unauthorized institution/ownership 403; RPC unavailable 503. Kesin HTTP eşleme routine uygulama detayıdır, contract hatası kaybolmamalıdır.

Tek process/signer için seri nonce gönderimi ve in-flight passage/action kilidi kullanılır. PTT'nin iki paralel geçişi nonce çakışması üretmemelidir. Bir request'in iki kez gönderilmesi, transport timeout veya server restart hash/state/event sorgularıyla uzlaştırılır. Tamamlanan aynı action mevcut sonucu döndürebilir; ID aynı içerik farklıysa 409. Contract state guard ikinci muhasebeyi reddeder. Süresiz exactly-once HTTP garantisi veya DB'siz kalıcı job queue iddiası yoktur.

Transaction hash alınmadan belirsiz bağlantı kesintisi yaşanırsa yeni gönderimden önce signer pending nonce ve passage state/log taraması yapılır; karar verilemiyorsa pending/unknown uyarısı ile durulur. Uygun çözüm bulunmadan ikinci finansal action tetiklenmez. Bu davranış integration testinde kanıtlanmalıdır.

API genel internet için yayınlanmaz. Same-origin proxy, Host/Origin allowlist, JSON content-type, request boyutu/sayfalama sınırı ve secret redaction yerel browser saldırı yüzeyini azaltır. Bunlar üretim kullanıcı kimlik doğrulamasının yerini tutmaz.

## ADR-0014 eki

Kayıt isteğinde plate zorunludur. Backend normalize edilmiş plakayı konfigürasyondaki customerId ile eşleştirir, varsa tagId'yi doğrular; bu iki alan sözleşme çağrısına eklenmez. Kayıt öncesi güncel zincir snapshot'ından bakiye ve REGISTERED geçiş taahhütleri kontrol edilir. Yazılar tek admission sırasındadır; receipt'i beklenen gönderimler geçici rezervasyona katılır. Reddedilen istekte sign/broadcast yoktur. Okuma/sağlık endpoint'leri transaction göndermez. Kalıcı iş kuyruğu yoktur.

## ADR-0015 güncel HTTP akışı

Yalnız register/collect/distribute yazıları vardır. Ayrı operator confirm endpoint'i yoktur (404); gateway de kaldırılan action'ı reddeder. Dağıtım terminaldir. Ham passage.status=3 (DISTRIBUTED) veya eski 4 (SETTLED) değiştirilmeden sunulur. Eski ReceiptConfirmed event'leri history/decoder tarafından okunur. Dashboard yalnız ilgili geçişin kısa kanıtını gösterir; ayrıntı için `/explorer?block=...&tx=...` bağlantısı kullanılır. Gözlemci `tab=technical` ve `tab=transactions` bağlamını URL'de saklayabilir.
