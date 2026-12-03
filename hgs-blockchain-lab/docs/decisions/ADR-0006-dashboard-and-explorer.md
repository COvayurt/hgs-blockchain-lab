# ADR-0006 Dashboard ve gerçek explorer tasarımı

Tarih: 2026-11-25. **Durum: Accepted — kullanıcı tarafından onaylandı.**

## Bağlam

Uygulama idari form koleksiyonu değil; her iş adımı, gerçek transaction ve finansal etki anlaşılmalıdır.

## Öneri

React 19.3.0/TS/Vite 8.3.8 SPA; sol simülasyon ve sağ gerçek explorer, altta passage transaction geçmişi. Native CSS/SVG, sistem fontları; ayrı UI/animation/diagram framework yok. Yaklaşık 2 saniye polling; receipt sonrası refresh. Reduced motion/keyboard/mobile zorunlu. Kurum, müşteri ve ağ ayrı görsel etiketlerle gösterilir.

## Gerekçe ve avantajlar

İki panel iş eylemi ile chain sonucunu yan yana gösterir. Native CSS/SVG gerekli araç/para paketlerini yeterli sadelikte anlatır. Dependency ve offline edinim yükünü azaltır; tasarım özgürlüğü sağlar.

## Alternatifler ve dezavantajlar

| Alternatif | Avantaj | Dezavantaj / karar |
|---|---|---|
| Hazır UI kit/Tailwind | Hızlı hazır bileşenler | Yeni dependency/tasarım sistemi; başlangıç için şart değil |
| Framer Motion/React Flow | Zengin etkileşim | Basit akış için fazla; gerçek chain'le bağ yine elle kurulmalı |
| Next.js/SSR | Server rendering | Yerel dashboard/ayrı API için gerekmez |
| Hosted explorer | Hazır ayrıntılar | Kendi explorer ve offline gereksinimini karşılamaz |
| Tek form ekranı | Kolay geliştirme | Öğretici görselleştirme hedefine yetersiz |

## Karmaşıklık ve güvenlik etkisi

Browser'a secret yok. Bakiye state'i receipt sonrası kesinleşir. Gönderen kurum/proposer farklı gösterilir. Hash'ler gerçek RPC'den; DRAFT aşamasında transaction uydurulmaz. Bir action=bir block varsayımı ve “Create Block” düğmesi yok.

## Plana etkisi

M4 ui-proposal.md wireframe uygulanır. Material library/yerleşim değişikliği onaya gelir. Gelecekte ek route/customer için bileşen tasarımı veri odaklı tutulur.

## Resmî kaynaklar

Erişim: 2026-11-25. [React versions](https://react.dev/versions), [Vite guide](https://vite.dev/guide/), [UI wireframe](../architecture/ui-proposal.md). Exact sürüm/kısıt matrisi [official-sources](../research/official-sources.md) içinde.

## Kabul kaydı

Onaylayan: kullanıcı. Tarih: 2026-11-25. Referans: kullanıcının “A6 - ok” yanıtı. Onay teknik test sonucu değildir. Kullanıcı sonraki yanıtında A2 için London ve A3 için açık onay verdi; ortak implementasyon bütün ilk onaylar tamamlandıktan sonra başladı. Onaylı kapsam dışı değişiklikler yeniden onaya gider.
