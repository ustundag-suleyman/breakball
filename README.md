# breakball

Tarayıcı tabanlı, 60 Hz sunucu otoriteli 2D gerçek zamanlı çok oyunculu arena futbol oyunu.

## Klasör Yapısı (Monorepo)

- `shared/` (`@breakball/shared`): Ortak TypeScript tipleri, 1v1/2v2/3v3 saha boyutları, fizik sabitleri, doğrulama yardımcıları ve Socket.IO olay sözleşmeleri.
- `backend/` (`@breakball/backend`): Node.js + TypeScript + Express + Socket.IO sunucusu, 60 Hz sunucu otoriteli fizik motoru, oda/lobi/şifre/host yönetimi, sohbet ve güvenlik katmanı.
- `frontend/` (`@breakball/frontend`): React + TypeScript + Vite + HTML5 Canvas 2D istemcisi ve Web Audio API ses motoru.
- `design/`: Tasarım sistemi ve UX/UI teslimatları.
- `docs/`: Proje dokümantasyonu (`docs/PROJECT_SPEC.md`).

## Kurulum ve Çalıştırma

```bash
# Bağımlılıkları kur
npm install

# Kökten tek komutla geliştirme (shared + backend + frontend)
npm run dev

# Tip kontrolü (tüm çalışma alanları)
npm run typecheck

# Tüm otomatik testleri çalıştır
npm test

# Tüm çalışma alanlarını derle (TypeScript + Vite)
npm run build
```

## Varsayılan Adresler ve Uç Noktalar

- **Frontend (Oyun Arayüzü)**: `http://localhost:5173`
  - **Davet Linki Akışı**: `http://localhost:5173/room/:code` (ör. `http://localhost:5173/room/7AF9Y7`). Davet edilen oyuncu doğrudan oda sayfasına yönlenir; kullanıcı adı yoksa hızlı isim girişi, oda şifreliyse şifre doğrulama modalı açılır.
- **Backend API & Socket.IO**: `http://localhost:3001` (`PORT` ortam değişkeni ile değiştirilebilir)
  - `GET /health`: Sunucu sağlık ve durum bilgisi
  - `GET /api/rooms`: Canlı açık/şifreli oda listesi (şifreler asla döndürülmez)
  - `GET /api/rooms/:code`: Oda kodu ile önizleme (`/room/:code` davet linkleri için)

## Oyun Kontrolleri

| Aksiyon | Klavye | Fare | Açıklama |
| :--- | :--- | :--- | :--- |
| **Hareket** | `WASD` veya `Ok Tuşları` | - | Oyuncu diskini 8 yönde hareket ettirir |
| **Vuruş (Şut / Pas)** | `Boşluk (Space)` | `Sol Tık` | Basılı tutunca vuruş halkası açılır; top menzile girince vuruş yapılır |
| **Atılma (Dash)** | `Shift` veya `B` | `Sağ Tık` | Kısa hız patlaması (en fazla 3 şarj, her şarj 5 saniyede bir dolar) |
| **Birleşik Aksiyon** | - | `Orta Tık` | Atılma ve vuruşu aynı anda tetikler |

## İki Sekme ile Yerel Çok Oyunculu Test

1. Kök klasörde `npm run dev` komutunu çalıştırın.
2. İlk tarayıcı sekmesinde `http://localhost:5173` adresini açın, kullanıcı adı belirleyip **Lobi Oluştur** üzerinden format (`1v1`, `2v2`, `3v3`), isteğe bağlı şifre, süre ve gol limitini seçin.
3. Bekleme lobisindeki **Davet Linkini Kopyala** (`/room/:code`) butonunu veya 6 karakterli oda kodunu kullanarak ikinci tarayıcı sekmesinden farklı bir kullanıcı adıyla katılın.
4. Oyuncuları **Takım A** / **Takım B** sütunlarına yerleştirip host olarak **Maçı Başlat** butonuna basın.

## Canlı Dağıtım (Vercel + Render / Railway / Fly.io)

- **Frontend (Vercel)**: Kök dizindeki `vercel.json` dosyası `@breakball/shared` ve `@breakball/frontend` paketlerini derler, çıktıyı `frontend/dist` klasöründen sunar ve `/room/:code` davet bağlantıları için SPA yönlendirmesini yapar.
  - Backend hazır olduğunda Vercel proje ayarlarına `VITE_BACKEND_URL` ortam değişkenini (ör. `https://breakball-backend.onrender.com`) ekleyip yeniden dağıtın.
- **Backend (Render / Railway / Fly.io)**: Gerçek zamanlı 60 Hz oyun motoru ve Socket.IO sunucusu için kalıcı Node.js servisi gerekir.
  - **Render (Blueprint)**: Kök dizindeki `render.yaml` ile depoyu bağlayıp `CORS_ORIGIN` değerine canlı Vercel adresini (ör. `https://breakball.vercel.app`) girmeniz yeterlidir.
  - **Railway / Fly.io**: Derleme komutu `npm ci && npm run build --workspace=@breakball/shared && npm run build --workspace=@breakball/backend`, başlatma komutu `npm run start --workspace=@breakball/backend`, sağlık kontrolü `/health`, ortam değişkeni `CORS_ORIGIN=<vercel-url>`.
