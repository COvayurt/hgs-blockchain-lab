# ADR-0011 Ayrı Block Observer sayfası

Tarih: 2026-11-28. **Durum: Accepted — kullanıcının doğrudan uygulama talebi.**

## Karar ve onay

Kullanıcı “implementasyona geri dönelim ... yeni sayfada block observer ekle ... hash numarasından block görebilelim ... block içini gözlemleyebilelim” dedi. Önceden sunulan `/explorer` yerleşimi mevcut tasarım, React/TypeScript ve native CSS ile uygulanacak. Bu onay yalnız read-only observer genişlemesini kapsar; ayrı zincir reseti onayı değildir. Mevcut zincir/anahtarlar korunacak.

## Tasarım

Simülasyon ve Block Observer arasında normal aynı-origin bağlantılar. `/explorer?block=<number-or-hash>` doğrudan açılır; History API ile blok seçimi browser back/forward'a yansır. Yeni router paketi yok. Mevcut `/api/blocks/:value` endpoint'i genişletilmiş DTO ile gerçek gas/header/root alanlarını sunar. Blok işleminden gerçek receipt/event ve bilinen HGS ABI'si için decode edilmiş input gösterilir. Bilinmeyen ABI veya normal hesap hedefi sözleşmeymiş gibi gösterilmez.

Son blok listesi polling ile yenilenir; seçilmiş tarihsel blok sabit kalır. Arama, bulunamadı, RPC hatası, loading, genesis/tip sınırları ve hızlı seçimlerde eski yanıtların yeni seçimi ezmemesi ele alınır. Üç root görüntülenir; inclusion proof doğrulandığı iddia edilmez. Ayrı Solidity kaynak/bytecode inceleme sayfası bu teslimin parçası değildir; block/transaction/contract address/function/input/event incelemesi sağlanır.

## Alternatifler ve etkiler

React Router yeni bir dependency olurdu; iki sayfa ve query state için tarayıcı API'leri yeterli. Harici explorer/index/database eklemek yerel MVP'ye gerekmez. Mevcut API sorgusu ve Besu storage'ı kullanılır. Yeni signer, write endpoint, port, ağ veya consensus ayarı yoktur. Sözleşme finansal kuralları değişmez. API DTO ve ilgili testler genişler; sourceHash'e bağlı API/web/integration/browser kanıtları yenilenir.

## Kaynaklar

Erişim 2026-11-28: [Besu ETH](https://docs.besu-eth.org/public-networks/reference/api/eth), [ethers Interface](https://docs.ethers.org/v6/api/abi/), [History API](https://developer.mozilla.org/en-US/docs/Web/API/History/pushState). ethers belgelerinin bir alt URL'si web aracında erişilemedi; kullanılan parseTransaction API'si kurulu ethers 6.17.0 tipleri ve testleriyle ayrıca doğrulanır. Önceki [yerleşim planı](../plans/07-explorer-and-fresh-chain.md) içindeki reset ve kapsam dışı source-viewer işleri ayrı tutulur.
