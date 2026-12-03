# ADR-0009 Localhost web erişimi için bridge

Tarih: 2026-11-26. **Durum: Accepted — revize edilmiş no-egress çözümü; kullanıcı “tamam çöz bunu, en efektif şekilde olsun” talimatı kapsamında.**

## Sorun ve kanıt

Docker Desktop 29.1.3 üzerinde web yalnız internal app ağına bağlıyken sağlıklı çalıştı, fakat gerçek localhost erişimi olmadı. HostConfig.PortBindings 127.0.0.1:8080 tanımlı olmasına rağmen NetworkSettings.Ports içinde 8080/tcp listesi boş; curl connection refused verdi. Bu, bu makinede gözlenen davranıştır; bütün Docker kurulumları için genelleme değildir.

## İlk öneri — tarihsel, filtresiz hali uygulanmadı

`infrastructure/docker/compose.edge.yaml` yalnız web container'ını mevcut internal app ağına ek olarak normal bridge `edge` ağına bağlar. API yalnız internal app+chain ağlarında, Besu yalnız internal chain ağında kalır. Yeni servis, teknoloji, host portu veya RPC erişimi eklenmez. Port hâlâ 127.0.0.1:8080'dir. Named volume, genesis, key ve finansal state değişmez.

## Alternatifler

- App ağını bütünüyle normal bridge yapmak daha az config gerektirir fakat API'ye de dışarı yönlü ağ yolu verir; önerilmez.
- Web'i host üzerinde çalıştırmak localhost erişimini çözer fakat onaylı tam Compose dağıtımından uzaklaşır.
- Web'e ayrı edge bridge eklemek API/Besu izolasyonunu koruyarak hedef yerel erişimi sağlar; bir ağ tanımı ekler.

## İlk önerinin güvenlik ve plan etkisi — tarihsel

Web container'ı edge bridge üzerinden dışarı yönlü ağ erişimi kazanır. Uygulama dış servis kullanmaz ve internet olmadan çalışmalıdır; bu davranış ayrıca test edilecek. Web'de kurum secret'ı yoktur. API/P2P/RPC host'a açılmaz. A7'nin internal ağ ayrıntısı bu maddeyle sınırlı olarak revize edilir; altı daimi servis mimarisi korunur.

M4 localhost önizleme ve M5 browser E2E bu onaya bağlıdır. Diğer test/dokümantasyon işleri devam edebilir. Onay gelmeden override uygulanmayacak.

## Kaynaklar

Erişim: 2026-11-26. [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/), [bridge networks](https://docs.docker.com/engine/network/drivers/bridge/). Makineye özgü kanıt: docker inspect ve curl sonucu, M4 ilerleme kaydı.

## Kabul kaydı

Onay yok. Kullanıcı “dışarı şimdilik çıkmasın” dedi. Normal bridge ile web'e outbound yol veren ilk öneri bu koşulu karşılamaz; uygulanmadı. Localhost ingress ihtiyacı ve container internet egress politikası ayrı gereksinimler olarak ele alınacak. Yeni çözüm doğrulanmadan dışa çıkışın kapalı kaldığı iddia edilmeyecek.

## Nedenin netleştirilmesi ve salt okunur yeniden kontrol

2026-11-26: Web container içinde HTTP başarılı; web'den API `/api/ready` başarılı. Mac'ten `curl --noproxy '*' http://127.0.0.1:8080/` exit7/connection refused. HostConfig.PortBindings içinde 127.0.0.1:8080 var; actual NetworkSettings.Ports `{"8080/tcp":[]}`. Web yalnız internal app bridge ağına bağlı ve endpoint Gateway alanı boş. Ağ IPAM'inde bridge adresi bulunması container'a default route sağlandığı anlamına gelmez.

[Moby discussion #53256](https://github.com/moby/moby/discussions/53256) içindeki 28 Ekim yanıtına göre published port kurulumu default-gateway endpoint üzerinden yapılır; sadece internal ağlardaki container'da bu endpoint olmadığı için istek config'de tutulsa da etkin port oluşmaz. Bu açıklama yerel gözlemimizle uyumludur. Bunun yalnız Docker Desktop'a özgü bir uygulama hatası olduğu iddia edilmez.

Mac'teki Docker Engine Linux VM içinde çalışır; tarayıcı host localhost'una bağlanır, container localhost'una değil. Bağlantının Docker Desktop backend tarafından VM içindeki container'a taşınması gerekir. [Docker Desktop networking](https://docs.docker.com/desktop/features/networking/), erişim 2026-11-26. Bu incelemede hiçbir ağ/port/system ayarı değiştirilmedi.

## Dockerfile / Compose bağımsız port incelemesi

2026-11-26: Kullanıcının talebiyle Web.Dockerfile, nginx.conf, .env ve resolved Compose yeniden karşılaştırıldı. EXPOSE8080, nginx listen8080 ve resolved host127.0.0.1/published8080/target8080 tutarlı. `nginx -t` geçti; /proc/net/tcp 0.0.0.0:8080 LISTEN gösterdi; `http://web:8080/` gerçek container ağ adresinden HTTP200 döndü. Çalışan nginx.conf source ile birebir ve Compose web config hash'i runtime etiketiyle aynı; eski/yanlış Compose uygulanması bulgusu yok.

Compose kullanmadan aynı image ID ile yalnız mevcut internal app ağına bağlı yeni test container'ı oluşturulup başlatıldı; farklı host portu127.0.0.1:18080 istendi. Container iç HTTP başarılı iken effective port listesi yine boş ve host curl exit7 oldu. Böylece hata yalnız eski container, Compose port interpolation veya 8080 portuna özgü olmadı. Normal bridge kontrolü no-egress isteğini korumak için çalıştırılmadı. Test container'ı durduruldu, volume/secret/blockchain mount edilmedi; daimi topoloji veya egress değiştirilmedi. Kanıt: [port-forwarding-review.json](../testing/evidence/port-forwarding-review.json).

## Son karar — kapalı çıkışla localhost erişimi

İlk yalnız normal bridge önerisi uygulanmadı. Kullanıcı dışarı çıkışın kapalı kalmasını istedi; ardından “tamam çöz bunu, en efektif şekilde olsun” diyerek sorunun bu koşulla çözülmesini yetkilendirdi. Bu kayıt eski koşulsuz bridge önerisinin kabulü değildir.

Altı daimi servis korunur. Yalnız web app+edge bridge'e bağlanır; API app+chain, Besu chain üzerinde kalır. Host yayını yalnız127.0.0.1:8080. Web entrypoint, kendi network namespace'inde IPv4/IPv6 OUTPUT default DROP kurar; yalnız internal API:3000, kendi loopback'i ve kurulmuş bağlantıların cevaplarına izin verir. Docker DNS sadece bootstrap sırasında `api` adresini çözmek için kullanılır, NGINX başlamadan önce engellenir. NGINX upstream literal IP ile üretilir. Filtre veya privilege drop hatasında HTTP server açılmaz; her restart kuralları yeniden uygular.

Bootstrap kısa süre UID0 ve yalnız NET_ADMIN/SETUID/SETGID/SETPCAP ile çalışır. Sonra setpriv UID/GID101'e geçer, effective/ambient/inheritable/bounding capability'leri tamamen düşürür; no-new-privileges korunur. Runtime NGINX non-root olur; Docker Config.User bootstrap nedeniyle root gösterir. Root filesystem read-only; yalnız /tmp yazılır. Host firewall, Docker Desktop global ayarı, Docker socket veya blockchain volume değişmez.

Web image'ına küçük OS araçları olarak iptables1.8.13-r0 ve util-linux setpriv2.42.3-r1 eklenir; ana application teknoloji/sürümleri değişmez. Yalnız image build edinimi internet kullanır; runtime yeni dış bağlantı başlatamaz. Desteklenen IPv6 filtreleme veya capability yoksa fail-closed açılış durur. Kaynaklar erişim2026-11-26: [Alpine iptables](https://pkgs.alpinelinux.org/package/v3.24/main/aarch64/iptables), [Alpine setpriv](https://pkgs.alpinelinux.org/package/v3.24/main/armhf/setpriv), [Netfilter](https://ipset.netfilter.org/iptables.man.html), [util-linux setpriv](https://github.com/util-linux/util-linux/blob/master/sys-utils/setpriv.1.adoc).

Alternatifler: ayrı proxy aynı filtre olmadan yine outbound olanağı verir ve yedinci servis ekler; host proxy tam Compose işletimini zorlaştırır; global host firewall ilgisiz container'ları etkileyebilir; Docker Desktop air-gap Business aboneliğine bağlıdır. Seçilen çözüm ek daimi servis olmadan yalnız web namespace'inde erişim politikası uygular. Bedeli root bootstrap ve iki OS utility'dir; runtime UID/capability ve gerçek egress-ret testleriyle doğrulanacaktır.

Kabul kanıtları üretildi: localhost HTTP/API200, IPv4/IPv6/DNS ret, kernel reject counter artışı, internal API erişimi, NGINX UID101 ve CapEff/CapPrm/CapInh/CapAmb/CapBnd0, missing NET_ADMIN exit4 fail-closed, web restart ve browser E2E geçti. Güncel sourceHash ile son koşu egress.json/runtime.json/e2e.json içindedir. Host sahibi/Docker yöneticisi güvenilen aktördür.
