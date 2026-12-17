# breakball — Frontend Geliştirici Teslimatı (Handoff)

Bu belge `frontend/` uygulaması (React + TypeScript + Vite + HTML5 Canvas 2D + Web Audio API) için doğrudan uygulanabilir CSS tokenlarını, Canvas çizim ölçü/renk spesifikasyonunu, bileşen hiyerarşisini ve ses tasarım rehberini içerir.

> **Sözleşme Notu**: Fizik ölçüleri (saha genişlik/yükseklik, kale ağzı, oyuncu/top yarıçapı, vuruş menzili, dash şarj sayısı ve yenilenme süresi) için tek doğruluk kaynağı `shared/` sabitleridir. Aşağıdaki Canvas çizim kuralları `shared/` dünya koordinatlarını (`worldUnits`) ekrana oranlayarak çizmek üzere tasarlanmıştır.

---

## 1. Doğrudan Kullanılabilir CSS Değişkenleri (`tokens.css`)

```css
:root {
  /* === Yüzey & Arka Plan === */
  --bg-canvas-void: #0a100f;
  --bg-primary: #0f1716;
  --bg-surface: #131b1a;
  --bg-elevated: #192422;
  --bg-interactive: #202e2c;
  --bg-interactive-active: #273836;
  --bg-glass: rgba(19, 27, 26, 0.78);
  --bg-backdrop: rgba(7, 12, 11, 0.76);

  /* === Kenarlıklar === */
  --border-subtle: rgba(235, 247, 244, 0.08);
  --border-default: rgba(235, 247, 244, 0.14);
  --border-strong: rgba(235, 247, 244, 0.26);
  --border-accent: rgba(217, 249, 109, 0.55);

  /* === Ana Aksiyon (Neon Lime) === */
  --accent-primary: #d9f96d;
  --accent-hover: #e4fc8c;
  --accent-active: #c2e54b;
  --accent-tint: rgba(217, 249, 109, 0.14);
  --accent-glow: rgba(217, 249, 109, 0.28);
  --text-on-accent: #0c1312;

  /* === Takım A (Lila / Mor) === */
  --team-a: #a78bfa;
  --team-a-bright: #c4b5fd;
  --team-a-deep: #6d28d9;
  --team-a-tint: rgba(167, 139, 250, 0.14);
  --team-a-border: rgba(167, 139, 250, 0.42);

  /* === Takım B (Mercan / Turuncu) === */
  --team-b: #fb923c;
  --team-b-bright: #fdba74;
  --team-b-deep: #c2410c;
  --team-b-tint: rgba(251, 146, 60, 0.14);
  --team-b-border: rgba(251, 146, 60, 0.42);

  /* === İzleyici === */
  --spectator: #94a3b8;
  --spectator-bright: #cbd5e1;
  --spectator-tint: rgba(148, 163, 184, 0.12);
  --spectator-border: rgba(148, 163, 184, 0.30);

  /* === Metin === */
  --text-primary: #f3f7f6;
  --text-secondary: #a6b5b2;
  --text-muted: #748783;
  --text-disabled: #4c5c59;

  /* === Durum Renkleri === */
  --status-success: #34d399;
  --status-success-tint: rgba(52, 211, 153, 0.14);
  --status-success-border: rgba(52, 211, 153, 0.38);

  --status-warning: #fbbf24;
  --status-warning-tint: rgba(251, 191, 36, 0.15);
  --status-warning-border: rgba(251, 191, 36, 0.45);

  --status-danger: #f87171;
  --status-danger-tint: rgba(248, 113, 113, 0.15);
  --status-danger-border: rgba(248, 113, 113, 0.45);

  --status-info: #38bdf8;
  --status-info-tint: rgba(56, 189, 248, 0.14);
  --status-info-border: rgba(56, 189, 248, 0.38);

  /* === Saha Renkleri === */
  --pitch-turf-a: #162724;
  --pitch-turf-b: #1a2e2a;
  --pitch-wall: #243b36;
  --pitch-line: rgba(236, 247, 244, 0.34);
  --pitch-line-strong: rgba(236, 247, 244, 0.52);
  --pitch-post: #e2ecea;

  /* === Tipografi === */
  --font-display: 'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif;
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  /* === Boşluklar === */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;

  /* === Köşe Yarıçapları === */
  --radius-xs: 4px;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;
  --radius-full: 9999px;

  /* === Gölge & Bulanıklık === */
  --shadow-card: 0 8px 24px rgba(0, 0, 0, 0.32);
  --shadow-modal: 0 24px 64px rgba(0, 0, 0, 0.62);
  --shadow-hud: 0 8px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  --shadow-accent: 0 0 20px rgba(217, 249, 109, 0.22);
  --blur-glass: blur(12px);

  /* === Z-Index === */
  --z-canvas: 0;
  --z-hud: 20;
  --z-overlay: 30;
  --z-modal: 50;
  --z-toast: 70;

  /* === Hareket === */
  --duration-fast: 120ms;
  --duration-normal: 200ms;
  --duration-celebrate: 360ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-pop: cubic-bezier(0.16, 1, 0.3, 1);
}

/* Global Tabular Numbers yardımcı sınıfı */
.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Global Focus-Visible kuralı */
:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Marka ve Font Yükleme (`index.html`)
- **Sayfa Başlığı**: `<title>breakball</title>` (oda içindeyken opsiyonel `<title>Oda Adı · breakball</title>`).
- **Wordmark**: Tümü küçük harf **`breakball`** (`font-family: var(--font-display)`, `font-weight: 700`, `letter-spacing: -0.03em`, `--text-primary`), yanında `8px` `#d9f96d` neon lime dairesel top/vurgu ikonu.
- **Fontlar**: `Space Grotesk` (600, 700), `Inter` (400, 500, 600, 700) ve `JetBrains Mono` (500, 600) Google Fonts üzerinden `display=swap` ile yüklenebilir; çevrimdışı ortamda yerel sistem fontlarına zarifçe düşer.

---

## 2. React Bileşen Hiyerarşisi (`frontend/src/`)

```text
App
├── ToastProvider (sağ-alt / maç içi üst-orta bildirimler)
├── SoundProvider (Web Audio API sentezleyici + mute state in localStorage)
├── SocketProvider (bağlantı durumu, ping ölçümü, oda/maç olayları)
└── Router / ViewState
    ├── HomePage ("/")
    │   ├── TopHeader (`breakball` wordmark, Bağlantı Durumu, Ses Toggle)
    │   ├── IdentityActionCard
    │   │   ├── NicknameInput (localStorage + doğrulama)
    │   │   ├── CreateLobbyButton -> CreateLobbyModal
    │   │   └── JoinByCodeForm (6 hane / link ayıklayıcı)
    │   ├── OpenRoomsPanel
    │   │   ├── RoomFilterPills (Tümü / Bekliyor / Şifresiz)
    │   │   └── RoomList (RoomRow | Skeleton | EmptyState | ErrorState)
    │   └── ControlsFooterBar (Klavye + Fare görsel özet çubuğu)
    │
    ├── RoomPage ("/room/:code")
    │   ├── QuickNicknameModal (davet linkiyle gelip nicki olmayanlar için)
    │   ├── PasswordPromptModal (şifreli odaya giriş + hata/shake)
    │   ├── WaitingLobbyView (room.status === 'waiting')
    │   │   ├── LobbyHeader (Çık, Oda Adı, Kilit, Format, #KOD, Davet Linki Kopyala)
    │   │   ├── TeamColumnsGrid
    │   │   │   ├── TeamColumn (team="A", color="--team-a")
    │   │   │   │   └── PlayerRow (Host tacı, Host aksiyonları: A/B/İzleyici/Kick)
    │   │   │   ├── SpectatorColumn (team="spectator")
    │   │   │   └── TeamColumn (team="B", color="--team-b")
    │   │   ├── LobbyChatPanel (mesaj listesi + spam korumalı giriş)
    │   │   └── LobbySettingsFooter (Host için düzenlenebilir ayarlar + Maçı Başlat)
    │   │
    │   └── MatchView (room.status === 'playing' | 'finished')
    │       ├── ArenaCanvas (HTML5 2D Canvas, 60 FPS rAF + interpolation)
    │       ├── MatchScoreboardHUD (Üst orta skor, kronometre, Altın Gol rozeti)
    │       ├── MatchUtilityHUD (Sağ üst ping, ses, tam ekran, menü)
    │       ├── MatchChatOverlay (Sol alt, Enter/T ile açılır, pasifken pointer-events: none)
    │       ├── SpectatorBadge (yalnızca izleyiciye)
    │       ├── GoalCelebrationOverlay ("GOL!" banner + 3-2-1 geri sayım)
    │       ├── ReconnectBanner (bağlantı koparsa)
    │       ├── MatchEscapeModal (ESC menüsü: kontroller, ses, çık)
    │       └── PostMatchSummaryModal (kazanan, final skor, kadro, Tekrar Oyna / Çık)
    │
    └── Modals (Portal)
        ├── CreateLobbyModal
        └── PasswordPromptModal
```

---

## 3. HTML5 Canvas 2D Çizim Spesifikasyonu

### 3.1 Ölçekleme, DPR ve Kamera Çerçevesi
- **Retina / HiDPI Keskinliği**:
  ```ts
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewportWidth * dpr);
  canvas.height = Math.floor(viewportHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ```
- **Viewport Boşlukları (HUD Güvenli Alanı)**:
  - Üst güvenli boşluk (`padTop`): `84px` (skor tabelası ve sağ üst butonların sahayı örtmemesi için).
  - Alt güvenli boşluk (`padBottom`): `28px`.
  - Yatay güvenli boşluk (`padX`): `36px` (kale derinlikleri dahil).
- **Dünya → Ekran Ölçeği**:
  - Toplam çizim genişliği: `totalWorldW = pitchWidth + goalDepth * 2 + wallMargin * 2`
  - Toplam çizim yüksekliği: `totalWorldH = pitchHeight + wallMargin * 2`
  - `scale = Math.min((viewportW - padX * 2) / totalWorldW, (viewportH - padTop - padBottom) / totalWorldH)`
  - Saha ortalanır: `offsetX = (viewportW - totalWorldW * scale) / 2`, `offsetY = padTop + (viewportH - padTop - padBottom - totalWorldH * scale) / 2`.
- **Formatlara Göre Saha Sabitleri (`shared/FIELD_PRESETS` ile birebir)**:
  - `1v1` (Küçük): `960 × 540`, `goalWidth: 168`, `goalDepth: 48`, `cornerRadius: 56`, `postRadius: 9`, `centerCircleRadius: 72`, `penaltyArea: 130 × 270`
  - `2v2` (Orta): `1180 × 660`, `goalWidth: 196`, `goalDepth: 52`, `cornerRadius: 68`, `postRadius: 10`, `centerCircleRadius: 88`, `penaltyArea: 160 × 330`
  - `3v3` (Geniş): `1400 × 780`, `goalWidth: 224`, `goalDepth: 56`, `cornerRadius: 80`, `postRadius: 11`, `centerCircleRadius: 104`, `penaltyArea: 190 × 390`
- **Fizik Yarıçapları (`shared/PHYSICS`)**: `playerRadius = 20`, `ballRadius = 13`, `kickRange = 44`, `dashMaxCharges = 3`, `dashRechargeMs = 5000`, `dashDurationMs = 180`. Tüm çizimler doğrudan `room.field` ve `PHYSICS` üzerinden okunmalıdır.

### 3.2 Canvas Renk ve Stil Sabitleri (`arenaPalette.ts`)

```ts
export const ARENA_PALETTE = {
  voidBg: '#0a100f',
  wallBg: '#12201d',
  wallBorder: '#243b36',
  turfA: '#162724',
  turfB: '#1a2e2a',
  line: 'rgba(236, 247, 244, 0.34)',
  lineStrong: 'rgba(236, 247, 244, 0.54)',
  floodlightCenter: 'rgba(217, 249, 109, 0.06)',
  floodlightEdge: 'rgba(217, 249, 109, 0)',

  teamA: { fill: '#a78bfa', stroke: '#ddd6fe', deep: '#5b21b6', goalBg: 'rgba(167, 139, 250, 0.12)', goalNet: 'rgba(167, 139, 250, 0.24)' },
  teamB: { fill: '#fb923c', stroke: '#fed7aa', deep: '#9a3412', goalBg: 'rgba(251, 146, 60, 0.12)', goalNet: 'rgba(251, 146, 60, 0.24)' },

  localRing: '#d9f96d',
  kickRingActive: 'rgba(217, 249, 109, 0.85)',
  kickRingFill: 'rgba(217, 249, 109, 0.08)',
  kickShockwave: 'rgba(217, 249, 109, 0.70)',

  dashFull: '#d9f96d',
  dashRecharging: 'rgba(217, 249, 109, 0.45)',
  dashEmpty: 'rgba(236, 247, 244, 0.18)',
  dashTrackStroke: 'rgba(10, 16, 15, 0.75)',

  ballFill: '#f8fafc',
  ballStroke: '#1e293b',
  ballHighlight: 'rgba(255, 255, 255, 0.85)',
  shadow: 'rgba(0, 0, 0, 0.38)',
  goalpost: '#e2ecea',
  goalpostStroke: '#0f1716',
  nameText: '#f3f7f6',
  nameShadow: 'rgba(10, 16, 15, 0.85)',
} as const;
```

### 3.3 Kesin Çizim Sırası (Render Pipeline Z0 → Z11)

Her `requestAnimationFrame` karesinde şu sırayla çizilir:

| Katman | Eleman | Çizim Spesifikasyonu |
| :--- | :--- | :--- |
| **Z0** | Dış Stadyum & Vinyet | Tüm tuvali `voidBg` (`#0a100f`) doldur; merkezden kenarlara hafif koyulaşan radial vinyet ekle. |
| **Z1** | Dış Duvar / Güvenlik Alanı | Saha etrafında yuvarlatılmış dikdörtgen (`cornerRadius = 18 * scale`), dolgu `wallBg`, dış çizgi `2px` `wallBorder`. |
| **Z2** | Çim Zemini & Şeritler | Saha sınırları (`0..field.width`, `0..field.height`) `field.cornerRadius` ile yuvarlatılarak kırpılır (`clip()`); içine `10` eşit dikey şerit (`turfA` / `turfB` dönüşümlü) çizilir. |
| **Z3** | Projektör Ambiyansı | Sahanın 4 köşesinden içeriye doğru `radius = field.width * 0.42` boyutunda çok hafif `floodlightCenter → floodlightEdge` radial gradient. (Performans için statik offscreen canvas'ta önbelleklenebilir!) |
| **Z4** | Saha Çizgileri | `lineWidth = Math.max(1.5, 2 * scale)`: Yuvarlatılmış dış saha sınırı (`field.cornerRadius`, kale açıklıkları hariç), orta çizgi (`x = field.width / 2`), orta daire (`r = field.centerCircleRadius`), santra noktası (`r = 4 * scale`, `lineStrong`), sol ve sağ ceza alanları (`field.penaltyAreaWidth × field.penaltyAreaHeight`). |
| **Z5** | Yuvarlatılmış Kaleler | Sol kale (`x = -field.goalDepth..0`, Takım A) ve sağ kale (`x = field.width..field.width + field.goalDepth`, Takım B), `y = (field.height - field.goalWidth) / 2` merkezli. Dış iki köşesi yuvarlatılmış (`goalCornerR = field.goalDepth * 0.45`) kale içi kutu: arka plan `team.goalBg`, içinde `10 * scale` aralıklı ağ ızgarası (`team.goalNet`, `1px`), dış çerçeve `2.5 * scale` takım rengi. |
| **Z6** | Zemin Efektleri | - **Dash İzi (`player.isDashing`)**: Dash yapan oyuncunun son `4` konumunda azalan opaklıklı (`0.28 → 0.05`) hayalet çemberler (`180 ms` ömür).<br>- **Vuruş Şok Dalgası (`player.kickTriggered`)**: Şut gerçekleştiğinde oyuncu merkezinden `playerRadius * 1.1 → kickRange * 1.15` genişleyen ve `180 ms`'de sönen `kickShockwave` halkası.<br>- **Top İzi**: Top hızı yüksekse (`hypot(vx, vy) > 360`) son `5` pozisyonda küçülen beyaz yarı saydam iz (`alpha <= 0.22`). |
| **Z7** | Zemin Gölgeleri | Her oyuncu ve topun altında `(0, +3 * scale)` kaydırılmış, eliptik yumuşak gölge (`shadow`). |
| **Z8** | Vuruş Halkası (`player.kickActive`) | `player.kickActive === true` iken: Oyuncu merkezinde `r = PHYSICS.kickRange * scale` (`44 * scale`) yarıçaplı çember. Dolgu `kickRingFill`, kenarlık `2px` `kickRingActive`, hafif `shadowBlur = 8` (sadece aktifken). |
| **Z9** | Oyuncu Diskleri | `r = PHYSICS.playerRadius * scale` (`20 * scale`):<br>1. Ana daire: Takım rengi (`#a78bfa` / `#fb923c`), hafif üst-sol parlaklık radial gradienti.<br>2. İç kontur: `2 * scale` takım açık rengi (`stroke`).<br>3. Dış koyu sınır: `1.5 * scale` `#0c1312` (disklerin çimden keskin ayrılması için).<br>4. **Yerel Oyuncu Vurgusu**: Yalnızca kendi diskinde dışta `2px` `#d9f96d` ince halka (diğer oyunculardan anında ayırt edilir).<br>5. Yön göstergesi: `facingX / facingY` yönünde diskin iç kenarına yakın `3px` ufak açık nokta. |
| **Z10** | Top & Kale Direkleri | - **Top** (`r = PHYSICS.ballRadius * scale`, `13 * scale`): `ballFill` (`#f8fafc`) dolgu, üst-solda küçük parlama, `2 * scale` `ballStroke` dış çerçeve.<br>- **4 Kale Direği** (`r = field.postRadius * scale`, `9–11 * scale`): `goalpost` (`#e2ecea`) dolgu + `2px` koyu çerçeve. `bounce_post` ses olayında ilgili direkte `220 ms` beyaz/lime parıltı halkası. |
| **Z11** | Oyuncu Üstü İsim & Altı Dash Noktaları | - **İsim Etiketi**: Oyuncunun `playerR * scale + 10px` yukarısında ortalanmış, `600 11px Inter`, `nameShadow` dış konturlu (`strokeText` `3px`) + `nameText` (`fillText`).<br>- **3 Dash Şarj Noktası**: Oyuncunun `playerR * scale + 9px` altında, yatayda ortalanmış 3 daire (`dotR = Math.max(2.6, 3.2 * scale)`, merkezler arası mesafe `dotGap = dotR * 2.8`). |

### 3.4 Dash 3 Şarj Noktası Çizim Mantığı (`PlayerPhysicsState` ile birebir)
Her oyuncunun en fazla `3` dash şarjı vardır ve her şarj `5000 ms` (5 sn) içinde yenilenir; `MatchSnapshot` doğrudan `player.dashCharges` (`0..3`) ve `player.dashRechargeProgress` (`0..1`) alanlarını sağlar:
- `i = 0, 1, 2` noktaları için:
  - `i < player.dashCharges`: Tam dolu `dashFull` (`#d9f96d` yerel oyuncu için, `#f3f7f6` diğer oyuncular için) + ince `dashTrackStroke` çerçeve.
  - `i === player.dashCharges` ve `player.dashCharges < 3`: Alt katmanda `dashEmpty` daire + üstüne saat `12` yönünden başlayan dolum yayı (`arc(-Math.PI/2, -Math.PI/2 + player.dashRechargeProgress * Math.PI * 2)`) `dashRecharging` renginde. Böylece 5 saniyelik dolum akıcı ve okunaklı görünür.
  - `i > player.dashCharges`: Boş halka `dashEmpty` + ince koyu kenar.

### 3.5 İstemci Yumuşatma ve Performans Kuralları
- **Statik Saha Önbelleği**: Z1–Z5 (duvar, çim şeritleri, projektör, çizgiler, kale ağları) yalnızca pencere boyutu veya saha formatı (`1v1`/`2v2`/`3v3`) değiştiğinde bir `OffscreenCanvas` (veya gizli `<canvas>`) üzerine çizilip her karede tek `drawImage` ile kopyalanır. Bu sayede 60 FPS sabit kalır.
- **Snapshot Interpolation**: Sunucudan gelen 60 Hz (veya daha düşük ağ hızı) paketler arasındaki oyuncu/top konumları `lerp` ile yumuşatılır; gol sonrası santra ışınlanmasında (teleports / büyük mesafe sıçramasında) `lerp` atlanarak anında yeni konuma yerleştirilir (iz çizilmez).
- **Sağ Tık ve Orta Tık Koruma**: Maç ekranında `canvas` üzerinde `contextmenu` (`e.preventDefault()`) ve `mousedown` orta tık otomatik kaydırma (`e.button === 1 && e.preventDefault()`) engellenir.

---

## 4. Web Audio API Ses Tasarım Matrisi

Harici ses dosyası gerekmeden hafif `AudioContext` osilatör + gürültü sentezleyicisi (`SoundEngine.ts`):

| Olay (`GameSoundEventType`) | Sentez Tarifi | Süre | Varsayılan Gain |
| :--- | :--- | :--- | :--- |
| **`kick`** | Düşük üçgen/sinüs vuruş (`170 Hz → 55 Hz` pitch drop) + çok kısa band-pass gürültü darbesi | `90 ms` | `0.28` |
| **`bounce_wall` / `bounce_player`** | Yumuşak sinüs tık (`220 Hz → 120 Hz`), `event.intensity` ile orantılı ses şiddeti | `55 ms` | `0.08–0.18` |
| **`bounce_post`** | Metalik iki yüksek sinüs/kare ton (`680 Hz` + `1040 Hz`, hızlı sönüm) | `240 ms` | `0.24` |
| **`dash`** | Yüksek-geçiren filtrelenmiş beyaz gürültü (`800 Hz → 2400 Hz` sweep) | `130 ms` | `0.15` |
| **`whistle_start` / `whistle_end`** | İki yakın sinüs (`2680 Hz` + `2740 Hz` hafif tremolo), `whistle_end` için kısa-kısa-uzun üçlü düdük | `220 ms` / `650 ms` | `0.20` |
| **`countdown_tick`** | Kısa, temiz ahşap/elektronik bip (`880 Hz` sinüs) | `65 ms` | `0.16` |
| **`overtime_start`** | Dramatik düşük stadyum gong + kısa düdük vurgusu (`180 Hz` + `360 Hz`) | `420 ms` | `0.24` |
| **`goal`** | Yükselen majör akor arpeji (`C5 → E5 → G5 → C6` yumuşak triangle) + kısa stadyum gürültü kabarması | `550 ms` | `0.26` |

- **Tarayıcı Autoplay Kuralı**: `AudioContext` kullanıcının ilk tıklama/tuş etkileşiminde `resume()` edilir.
- **Susturma**: `localStorage` (`breakball_muted`) ile kalıcı tutulur; üst bar ve maç HUD'ındaki ses butonları aynı durumu paylaşır.

---

## 5. Frontend Uygulama ve Doğrulama Kontrol Listesi

Frontend geliştirmesi tamamlandığında aşağıdaki maddeler kontrol edilmelidir:

- [ ] **Renk & Kontrast**: `tokens.css` eksiksiz uygulandı; `#0f1716`/`#131b1a` yüzeyler, `#d9f96d` ana aksiyon, `#a78bfa` (Takım A) ve `#fb923c` (Takım B) renkleri tüm ekranlarda tutarlı.
- [ ] **Tipografi**: Skor, kronometre, ping ve oyuncu kapasiteleri (`2/4`) `tabular-nums` kullanıyor ve sayı değişirken yatay kayma yapmıyor.
- [ ] **Ana Ekran**: Nickname `localStorage` kalıcılığı, 2–16 karakter doğrulaması, Lobi Oluştur modalı, 6 haneli kodla katılma (link yapıştırınca kod ayıklama), canlı Açık Odalar listesi ve alt kontrol özeti çubuğu çalışıyor.
- [ ] **Davet Linki**: `/room/:code` doğrudan açıldığında nick yoksa hızlı nick adımı, oda şifreliyse şifre modalı açılıyor.
- [ ] **Şifre Hataları**: Yanlış şifre inline hata + yeniden deneme, oda dolu/kapandı durumları temiz mesajla ele alınıyor; şifre asla `localStorage` veya URL'e yazılmıyor.
- [ ] **Bekleme Lobisi**: Takım A / İzleyici / Takım B geçişleri, 6 haneli kod + tek tıkla davet linki kopyalama geri bildirimi, Host yetkileri (atama, ayar güncelleme, kick, Maçı Başlat kilidi) ve host devri bildirimi sorunsuz.
- [ ] **Canlı Maç Canvas & HUD**: DPR keskinliği, köşeleri yuvarlatılmış kaleler, projektör ambiyansı, oyuncu diski altında 3 dash noktası (5 sn kademeli dolum), basılı tutunca vuruş halkası, üst orta skor/kronometre/Altın Gol rozeti, sağ üst ping/ses/tam ekran, sol alt pasifken tık geçiren sohbet ve gol kutlama + geri sayım akıcı çalışıyor.
- [ ] **Girdi İzolasyonu**: Maç içi sohbet veya modal açıkken `WASD`/`Space`/`Shift`/`B` ve fare tıkları oyuna gönderilmiyor; `canvas` üzerinde sağ tık menüsü ve orta tık scroll engelleniyor.
- [ ] **Maç Sonu**: Kazanan vurgusu, final skor, **Tekrar Oyna** (lobiye dönüş) ve **Odadan Çık** eksiksiz çalışıyor.
- [ ] **Erişilebilirlik**: Tüm etkileşimli öğelerde `:focus-visible` halkası, modallarda ESC/focus trap, `prefers-reduced-motion` desteği mevcut.
