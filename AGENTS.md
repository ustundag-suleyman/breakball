# breakball - Proje Çalışma Kuralları

## Proje Adı ve Marka
- **Proje / Oyun Adı**: `breakball` (arayüzde, sayfa başlığında, dokümantasyonda ve paket meta verilerinde `breakball` adı kullanılır)

## Ortak Kök Klasör
`/Users/suleymanustundag/OpenBot/Shared/arena-futbol`

## Klasör Sahipliği
- `design/`: **Tasarımcı** (UX/UI akışları, tasarım sistemi, renk/tipografi token'ları, ekran düzenleri, Canvas/HUD spesifikasyonu ve geliştirici teslimatı)
- `shared/`: **Backend** (ilk sözleşme ve tip tanımları) ve **Frontend** (tüketici; değişiklik gerekirse Backend/CTO ile mutabakat)
- `backend/`: **Backend** (Node.js + TypeScript + Express + Socket.IO, 60 Hz sunucu otoriteli fizik motoru, oda/lobi/şifre/host yönetimi, sohbet, güvenlik ve birim testleri)
- `frontend/`: **Frontend** (React + TypeScript + Vite + HTML5 Canvas 2D istemci, Web Audio API ses efektleri, lobi/maç arayüzleri ve istemci yumuşatma)
- `docs/`: **CTO** ve ekip dokümantasyonu (`docs/PROJECT_SPEC.md` tek doğruluk kaynağıdır)

## İş Akışı
1. **Tasarımcı** `design/` altında UX/UI tasarım sistemini ve geliştirici teslimatını tamamlar.
2. **Backend** `shared/` sözleşmesini, `backend/` sunucusunu, 60 Hz fizik motorunu ve birim testlerini tamamlar.
3. **Frontend**, `design/` tasarımını ve `shared/` sözleşmesini kullanarak `frontend/` istemcisini geliştirir ve backend ile entegre eder.
4. **QA/Reviewer** tüm kodu, güvenliği, çoklu sekme senkronizasyonunu ve otomatik testleri bağımsız doğrular; bulgu varsa ilgili geliştiriciye iletir.
5. **Release/DevOps** QA onayı sonrası commit, sürümleme ve yerel/yayın kontrollerini yürütür.

## Doğrulama Komutları (Kurulum Sonrası)
- Kökten tek komutla geliştirme: `npm run dev`
- Testler: `npm test`
- Derleme (TypeScript + Vite build): `npm run build`
