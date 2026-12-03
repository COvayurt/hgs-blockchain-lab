# ADR-0012 Blok işleminden sözleşme kaynak kodu inceleme

Tarih: 2026-11-28. **Durum: Accepted — kullanıcının Blockscout örneğiyle açık uygulama talebi.**

## Karar

Block Observer içinde işlemden erişilen read-only sözleşme paneli: kaynak dosyaları, ABI, creation/runtime bytecode ve compiler bilgileri. Yeni bağımlılık, servis, port, genel read/write contract konsolu veya public-chain entegrasyonu yok. Kullanıcının verdiği Blockscout Contract/Code sekmesi gerçek Chrome'da salt okunur incelendi; örnekte EIP-1167 proxy/creation/deployed code bölümleri görülüyor. Örnek kod HGS'ye kopyalanmaz; kendi HGS sözleşmemiz gösterilir.

## Doğrulama modeli

Hardhat build-info'daki aynı compiler input, mevcut solc0.8.39 ile build aşamasında çevrimdışı tekrar derlenir. Artifact creation/runtime bytecode eşleşmeden public source bundle üretilmez. Solidity ve OpenZeppelin import kaynakları, ABI, settings ve immutable konumları bundle'da bulunur. API runtime'a solc veya özel anahtar eklenmez; yalnız public build çıktısı kopyalanır.

Read-only contract endpoint ağdaki runtime code'u sabit bir güncel block tag'de okur. Aynı genesis'e ait yerel deployment manifest'i, gerçek creation transaction/receipt, tam creation bytecode ve constructor parametrelerinden hesaplanan immutable değerler uygulanmış tam runtime bytecode karşılaştırılır. Başarılı durumda “Yerel build doğrulandı” gösterilir; bu harici Blockscout/Sourcify doğrulaması veya bağımsız güvenlik denetimi değildir. Mismatch/tanınmayan adres doğrulanmış kaynak olarak sunulmaz. Bytecode güncel gözlem bloğuna aittir; eski seçili blokta historical state sorgulandığı iddia edilmez.

## Alternatifler ve etkiler

Yalnız repo dosyasını göstermek deployment eşleşmesini kanıtlamaz. Runtime immutable alanlarını maskeleyip geçmek yerine gerçek constructor değerleri uygulanır. Runtime compiler/harici verification servisi eklemek MVP'ye gereksizdir. Build aşamasında küçük deterministik bundle export edilir. Normal hesapta `eth_getCode=0x` doğru404, kayıtsız contract'ta bytecode ve doğrulama yok durumu gösterilir. Eski E2E instance'ları dahil yerel deployment kayıtları read-only aranır; private journal/anahtar dosyaları sunulmaz.

## Kabul

REQ-065; kaynak/creation/runtime/immutable mismatch negatif API testleri, source/ABI/code sekmeleri ve hata UI testleri; gerçek Besu kaydıyla deployment eşleşmesi ve Chrome block→transaction→contract/reload/mobile. Önceki zincir/ledger korunur; reset yapılmaz. Ayrıntılı durum progress/test kaydına işlenir.

## Kaynaklar

2026-11-28: [Kullanıcı örneği](https://eth.blockscout.com/address/0x36ec63bCcd148554C86C03BA4A6423625c984A7f?tab=contract), [Solidity compiler](https://docs.soliditylang.org/en/v0.8.39/using-the-compiler.html), [Besu eth_getCode](https://docs.besu-eth.org/public-networks/reference/api/eth/state). Blockscout web metin aracı erişemedi; mevcut Chrome ile okundu, ekran görüntüsü yalnız yerel araştırma dizininde tutuldu.
