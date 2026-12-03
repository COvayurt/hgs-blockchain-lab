# ADR-0005 API ve zincir sorguları

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

API güvenli kurum imzaları, gerçek receipt ve explorer verisi sunmalı; DB gereksinimi gösterilmemiştir.

## Öneri

Fastify 5.12.8 + Node/TS + ethers 6.17.0; küçük REST API; schema validation ve Node test/inject. Tek process ve sabit endpoint→signer dispatch. Bounded receipt wait; 202 pending hash; error/state/event uzlaştırma. Polling, bounded log chunks/pagination; on-chain state tek kaynak. DB/Redis/harici queue yok. Snapshot aynı blockTag'den.

## Gerekçe ve avantajlar

Fastify routing/validation/logging/test altyapısını küçük bağımlılık alanıyla verir. Event ve contract sorguları MVP ölçeğinde yeterli. Açık transaction lifecycle timeout ve gerçek failure ayrımını korur.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Node HTTP | Framework yok | Routing/validation/error handling el işi |
| Express | Yaygın ve küçük | Validation/test/log düzeni için daha çok seçim |
| NestJS | Büyük sistem modülerliği | Decorator/DI/build karmaşıklığı gereksiz |
| PostgreSQL event index | Hızlı sorgu/history | Sync/migration/yeni state kaynağı; başlangıçta gerek yok |
| WebSocket subscriptions | Düşük push gecikmesi | Reconnect/filter recovery; küçük ağda polling yeterli |

## Karmaşıklık ve güvenlik etkisi

Arbitrary RPC/ABI/from/key endpoint yok. Read API bounded; QBFT vote ve yönetim metotları forward edilmez. Same-origin, Host/Origin ve content-type kontrolü lokal browser riskini azaltır. In-flight/nonce kilitleri process içidir; restart'ta zincir uzlaştırması ve unknown state güvenli duruşu gerekir; exactly-once HTTP garantisi verilmez.

## Plana etkisi

M3 endpoints api-proposal.md'ye göre; receipt/event/state consistency testleri zorunlu. DB veya yeni major dependency gereksinimi doğarsa ayrı onay; mevcut planın varsayımı olan block/event sorguları önce ölçülür.

## Resmî kaynaklar

Erişim: 2026-11-25. [Fastify LTS](https://fastify.dev/docs/latest/Reference/LTS/), [ethers providers](https://docs.ethers.org/v6/api/providers/), [QBFT API](https://docs.besu-eth.org/private-networks/reference/api/qbft). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A5 - ok” yanıtı. Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.
