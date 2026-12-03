# Geliştirme ortamı incelemesi

Erişim tarihi: 2026-11-25, Europe/Istanbul. İşlemler salt okunur ortam kontrolüdür; container/image/network başlatılmadı veya indirilmedi.

| Kontrol | Gözlem |
|---|---|
| Çalışma dizini | `/Users/covayurt/Documents/Education/MSc/BBG664/Project` |
| Başlangıç içeriği | Boş; mevcut hgs-blockchain-lab yok |
| Uygulanabilir AGENTS.md | Çalışma dizininde ve köke kadar üst dizinlerde bulunmadı |
| Git repository | Çalışma dizini bir Git repository değil; initialize edilmedi |
| İşletim sistemi | macOS 26.7.3, Apple Silicon arm64 |
| Fiziksel RAM | 25769803776 byte = 24 GiB |
| Host boş disk | `df -h .` çıktısında yaklaşık 101 GiB; Docker VM disk kotası ayrıca ölçülmedi |
| Git | 2.50.1 (Apple Git-155) |
| Node.js | 24.5.0 |
| npm | 11.5.1 |
| Corepack | Komut mevcut; sürümü/aktivasyonu denenmedi |
| pnpm | PATH'te bulunmadı |
| Docker CLI ve daemon | 29.1.3 |
| Docker Compose | v2.40.3-desktop.1 |
| Docker daemon mimarisi | aarch64 |
| Docker kaynakları | 14 CPU, 8216887296 byte ≈ 7.65 GiB RAM |
| Python | 3.12.9; yalnızca belge üretimi/incelemesi için mevcut |

İlk sandbox içi `docker info` erişimi permission denied verdi. Yetkili salt okunur tekrar denemede daemon bilgileri okundu; sorun daemon'un kapalı olması değildi. Host RAM okuması da salt okunur izinli işlemle tamamlandı. Sistem ayarı değiştirilmedi.

Besu, Hardhat ve diğer proje bağımlılıkları kurulmadı. Image cache'i ve image platform desteği incelenmedi. Docker RAM ayarı otomatik değiştirilmeyecek. Onaydan sonra M1 kaynak deneyi ve sürüm uyumluluk kontrolü yapılacak.
