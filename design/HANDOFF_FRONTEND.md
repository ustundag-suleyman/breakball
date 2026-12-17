# breakball — Frontend Geliştirici Teslimatı (Handoff) `v0.2`

Bu belge `breakball v0.2` için `frontend/` uygulamasında (React + TypeScript + Vite + HTML5 Canvas 2D + Web Audio API) doğrudan kullanılabilecek CSS tokenlarını, 8 takım rengi paleti sabitlerini, bileşen hiyerarşisini, 60+ FPS dostu Canvas çizim spesifikasyonunu (esnek kale fileleri ve yenilenmiş vuruş halkası dahil) ve güncellenmiş ses sentez matrisini içerir.

> **Sözleşme Notu**: Fizik ölçüleri (`FIELD_PRESETS`, `PHYSICS`), `APP_VERSION`, `TEAM_COLOR_PRESETS`, gol/asist/MVP ve hızlı rövanş olayları için tek doğruluk kaynağı `shared/` sözleşmesidir. Aşağıdaki spesifikasyon `shared/` tipleriyle doğrudan hizalanacak şekilde hazırlanmıştır.

---

## 1. Doğrudan Kullanılabilir CSS Değişkenleri (`tokens.css`)

```css
:root {
  /* === Yüzey & Arka Plan (Yeşil Gece Stadyumu) === */
  --bg-canvas-void: #070d07;
  --bg-primary: #0c130b;
  --bg-surface: #121b10;
  --bg-elevated: #182416;
  --bg-interactive: #20301d;
  --bg-interactive-active: #283b24;
  --bg-glass: rgba(18, 27, 16, 0.80);
  --bg-backdrop: rgba(6, 11, 5, 0.78);

  /* === Kenarlıklar === */
  --border-subtle: rgba(232, 247, 228, 0.08);
  --border-default: rgba(232, 247, 228, 0.14);
  --border-strong: rgba(232, 247, 228, 0.26);
  --border-accent: rgba(89, 179, 0, 0.62);

  /* === Ana Marka & Aksiyon (#59B300) === */
  --accent-primary: #59B300;
  --accent-hover: #69cc07;
  --accent-active: #4b9600;
  --accent-text: #7ce01b;
  --accent-tint: rgba(89, 179, 0, 0.16);
  --accent-glow: rgba(89, 179, 0, 0.32);
  --text-on-accent: #081105; /* #59B300 üzerinde 7.20:1 AAA — asla beyaz kullanma */

  /* === Dinamik Takım A Varsayılanı (violet / Lila — lobi seçiminde runtime güncellenir) === */
  --team-a: #a78bfa;
  --team-a-bright: #c4b5fd;
  --team-a-deep: #6d28d9;
  --team-a-tint: rgba(167, 139, 250, 0.14);
  --team-a-border: rgba(167, 139, 250, 0.44);

  /* === Dinamik Takım B Varsayılanı (orange / Mercan — lobi seçiminde runtime güncellenir) === */
  --team-b: #fb923c;
  --team-b-bright: #fdba74;
  --team-b-deep: #c2410c;
  --team-b-tint: rgba(251, 146, 60, 0.14);
  --team-b-border: rgba(251, 146, 60, 0.44);

  /* === İzleyici === */
  --spectator: #94a3b8;
  --spectator-bright: #cbd5e1;
  --spectator-tint: rgba(148, 163, 184, 0.12);
  --spectator-border: rgba(148, 163, 184, 0.30);

  /* === Metin === */
  --text-primary: #f2f7f0;
  --text-secondary: #a5b6a1;
  --text-muted: #7d9179;
  --text-disabled: #4e5e4b;

  /* === Anlamsal Durum Renkleri === */
  --status-success: #4ade80;
  --status-success-tint: rgba(74, 222, 128, 0.14);
  --status-success-border: rgba(74, 222, 128, 0.38);

  --status-warning: #fbbf24;
  --status-warning-tint: rgba(251, 191, 36, 0.14);
  --status-warning-border: rgba(251, 191, 36, 0.45);

  --status-danger: #f87171;
  --status-danger-tint: rgba(248, 113, 113, 0.15);
  --status-danger-border: rgba(248, 113, 113, 0.45);

  --status-info: #38bdf8;
  --status-info-tint: rgba(56, 189, 248, 0.14);
  --status-info-border: rgba(56, 189, 248, 0.38);

  /* === Saha Renkleri (#59B300 Uyumlu Gece Çimi) === */
  --pitch-turf-a: #152814;
  --pitch-turf-b: #1a3118;
  --pitch-wall: #101d0f;
  --pitch-border-wall: #264223;
  --pitch-line: rgba(238, 249, 235, 0.34);
  --pitch-line-strong: rgba(238, 249, 235, 0.56);
  --pitch-floodlight: rgba(89, 179, 0, 0.08);
  --pitch-post: #e4eee2;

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
  --shadow-card: 0 8px 24px rgba(0, 0, 0, 0.34);
  --shadow-popover: 0 14px 36px rgba(0, 0, 0, 0.54);
  --shadow-modal: 0 24px 64px rgba(0, 0, 0, 0.64);
  --shadow-hud: 0 8px 28px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(232, 247, 228, 0.06);
  --shadow-accent: 0 0 20px rgba(89, 179, 0, 0.28);
  --blur-glass: blur(12px);

  /* === Z-Index === */
  --z-canvas: 0;
  --z-hud: 20;
  --z-overlay: 30;
  --z-popover: 40;
  --z-modal: 50;
  --z-toast: 70;

  /* === Hareket === */
  --duration-fast: 120ms;
  --duration-normal: 200ms;
  --duration-celebrate: 360ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-pop: cubic-bezier(0.16, 1, 0.3, 1);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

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

### 1.1 Versiyon Sabiti ve Marka Rozeti (`BrandMark`)
- `APP_VERSION = 'v0.2'` tek sabitten okunur (gelecek sürümlerde yalnızca bu sabit güncellenir).
- Hem `HomePage` üst çubuğunda hem `WaitingLobbyView` üst çubuğunda `breakball` logosunun hemen yanında gösterilir:
  ```css
  .brand-version-badge {
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 0 7px;
    border-radius: var(--radius-full);
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
    background: var(--accent-tint);
    color: var(--accent-text);
    border: 1px solid var(--border-accent);
    user-select: none;
  }
  ```

---

## 2. 8 Takım Rengi Paleti Sabiti (`TEAM_COLOR_PRESETS`)

Hem UI (Lobi, Skor Tabelası, Gol Bannerı, Maç Sonu) hem Canvas (Oyuncu Diskleri, Esnek Kale Fileleri) bu tek kaynaktan beslenir:

```ts
export type TeamColorId =
  | 'violet'
  | 'orange'
  | 'blue'
  | 'crimson'
  | 'gold'
  | 'cyan'
  | 'pink'
  | 'magenta';

export interface TeamColorPreset {
  id: TeamColorId;
  name: string;
  primary: string;
  bright: string;
  deep: string;
  goalBg: string;
  goalNet: string;
  tint: string;
  border: string;
}

export const DEFAULT_TEAM_COLOR_IDS = {
  A: 'violet' as TeamColorId,
  B: 'orange' as TeamColorId,
} as const;

export const TEAM_COLOR_PRESETS: readonly TeamColorPreset[] = [
  {
    id: 'violet',
    name: 'Lila',
    primary: '#a78bfa',
    bright: '#c4b5fd',
    deep: '#6d28d9',
    goalBg: 'rgba(167, 139, 250, 0.13)',
    goalNet: 'rgba(196, 181, 253, 0.30)',
    tint: 'rgba(167, 139, 250, 0.14)',
    border: 'rgba(167, 139, 250, 0.44)',
  },
  {
    id: 'orange',
    name: 'Mercan',
    primary: '#fb923c',
    bright: '#fdba74',
    deep: '#c2410c',
    goalBg: 'rgba(251, 146, 60, 0.13)',
    goalNet: 'rgba(253, 186, 116, 0.30)',
    tint: 'rgba(251, 146, 60, 0.14)',
    border: 'rgba(251, 146, 60, 0.44)',
  },
  {
    id: 'blue',
    name: 'Mavi',
    primary: '#60a5fa',
    bright: '#93c5fd',
    deep: '#1d4ed8',
    goalBg: 'rgba(96, 165, 250, 0.13)',
    goalNet: 'rgba(147, 197, 253, 0.30)',
    tint: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.44)',
  },
  {
    id: 'crimson',
    name: 'Kırmızı',
    primary: '#fb6472',
    bright: '#fda4af',
    deep: '#be123c',
    goalBg: 'rgba(251, 100, 114, 0.13)',
    goalNet: 'rgba(253, 164, 175, 0.30)',
    tint: 'rgba(251, 100, 114, 0.14)',
    border: 'rgba(251, 100, 114, 0.44)',
  },
  {
    id: 'gold',
    name: 'Altın',
    primary: '#facc15',
    bright: '#fde047',
    deep: '#a16207',
    goalBg: 'rgba(250, 204, 21, 0.13)',
    goalNet: 'rgba(253, 224, 71, 0.30)',
    tint: 'rgba(250, 204, 21, 0.14)',
    border: 'rgba(250, 204, 21, 0.44)',
  },
  {
    id: 'cyan',
    name: 'Turkuaz',
    primary: '#22d3ee',
    bright: '#67e8f9',
    deep: '#0e7490',
    goalBg: 'rgba(34, 211, 238, 0.13)',
    goalNet: 'rgba(103, 232, 249, 0.30)',
    tint: 'rgba(34, 211, 238, 0.14)',
    border: 'rgba(34, 211, 238, 0.44)',
  },
  {
    id: 'pink',
    name: 'Pembe',
    primary: '#f472b6',
    bright: '#f9a8d4',
    deep: '#be185d',
    goalBg: 'rgba(244, 114, 182, 0.13)',
    goalNet: 'rgba(249, 168, 212, 0.30)',
    tint: 'rgba(244, 114, 182, 0.14)',
    border: 'rgba(244, 114, 182, 0.44)',
  },
  {
    id: 'magenta',
    name: 'Orkide',
    primary: '#e879f9',
    bright: '#f5d0fe',
    deep: '#a21caf',
    goalBg: 'rgba(232, 121, 249, 0.13)',
    goalNet: 'rgba(245, 208, 254, 0.30)',
    tint: 'rgba(232, 121, 249, 0.14)',
    border: 'rgba(232, 121, 249, 0.44)',
  },
] as const;
```

- **CSS Değişken Senkronizasyonu**: Oda state'inde `teams.A.colorId` veya `teams.B.colorId` değiştiğinde `RoomPage` kök kapsayıcısında inline CSS custom properties (`--team-a`, `--team-a-bright`, `--team-a-deep`, `--team-a-tint`, `--team-a-border` ve `--team-b-*`) güncellenir; böylece lobi, sohbet, skor tabelası, gol overlay'i ve maç sonu tek noktadan reaktif kalır.

---

## 3. React Bileşen Hiyerarşisi (`frontend/src/`, `v0.2`)

```text
App
├── ToastProvider
├── SoundProvider (Web Audio API: yeni bounce_net + yumuşak ıslık dash)
├── SocketProvider (bağlantı, ping, oda/takım özelleştirme, rövanş oylaması)
└── Router / ViewState
    ├── HomePage ("/")
    │   ├── TopHeader
    │   │   ├── BrandMark (`breakball` + `v0.2` rozeti)
    │   │   └── ConnectionStatus + SoundToggle
    │   ├── IdentityActionCard (NicknameInput, CreateLobbyButton, JoinByCodeForm)
    │   ├── OpenRoomsPanel (RoomFilterPills, RoomList)
    │   └── ControlsFooterBar
    │
    └── RoomPage ("/room/:code")  [dinamik --team-a-* / --team-b-* CSS değişkenleri]
        ├── QuickNicknameModal
        ├── PasswordPromptModal
        ├── WaitingLobbyView (room.status === 'waiting')
        │   ├── LobbyHeader (Çık, kompakt BrandMark [v0.2], Oda Adı, #KOD, Davet Kopyala)
        │   ├── TeamColumnsGrid
        │   │   ├── TeamColumn (team="A")
        │   │   │   ├── TeamHeaderBar
        │   │   │   │   ├── TeamColorPicker (4×2 swatch popover, rakip rengi kilitli)
        │   │   │   │   └── InlineTeamNameEditor (2–18 kr, kalem ikonu, Enter/Esc)
        │   │   │   └── PlayerRow[] + JoinTeamButton ("Katıl · {teamName}")
        │   │   ├── SpectatorColumn
        │   │   └── TeamColumn (team="B")
        │   ├── LobbyChatPanel
        │   └── LobbySettingsFooter (Host ayarları + Maçı Başlat)
        │
        └── MatchView (room.status === 'playing' | 'finished')
            ├── ArenaCanvas (HTML5 2D Canvas, 60+ FPS, FPS ölçümü callback'i)
            ├── MatchScoreboardHUD (özel takım adları & renkleri, kronometre, Altın Gol)
            ├── MatchUtilityHUD
            │   ├── PerfMetricsCapsule (`60 FPS | 24 ms`, renk eşikli, tabular-nums)
            │   └── SoundToggle, FullscreenToggle, EscapeMenuButton
            ├── MatchChatOverlay
            ├── SpectatorBadge
            ├── GoalCelebrationOverlay (takım rengi + özel takım adı + golcü/asistçi)
            ├── ReconnectBanner
            ├── MatchEscapeModal
            └── PostMatchSummaryModal
                ├── WinnerHeader (özel takım rengi + adı + Altın Gol rozeti)
                ├── PlayerStatsTable (Oyuncu + ★ MVP rozeti, Takım, Gol, Asist)
                └── PostMatchActions
                    ├── QuickRematchButton (`Hızlı Rövanş (x/y)` / `✓ Rövanş İstendi`)
                    ├── ReturnToLobbyButton (yalnızca Host)
                    └── LeaveRoomButton
```

### 3.1 Maç İçi FPS Sayacı Ölçüm Kuralı (`MatchUtilityHUD`)
- `ArenaCanvas` `requestAnimationFrame` döngüsü içinde her kare `frameCount++` sayar; her `500 ms`'de bir `Math.round((frameCount * 1000) / elapsedMs)` hesaplayıp `onFpsSample(fps)` callback'iyle `MatchView` state'ine iletir (saniyede yalnızca 2 React güncellemesi — sıfır render yükü!).
- Renk sınıfları:
  - `fps >= 55` → `var(--status-success)` (`#4ade80`)
  - `fps >= 40 && fps < 55` → `var(--status-warning)` (`#fbbf24`)
  - `fps < 40` → `var(--status-danger)` (`#f87171`)
- Ping eşikleri aynı kapsülün sağ bölmesinde korunur: `< 60 ms` `#4ade80`, `60–120 ms` `#fbbf24`, `> 120 ms` `#f87171`.

---

## 4. HTML5 Canvas 2D Çizim Spesifikasyonu (`v0.2`)

### 4.1 Ölçekleme ve Sabitler
- DPR (`Math.min(window.devicePixelRatio || 1, 2)`), `PAD_TOP = 84`, `PAD_BOTTOM = 28`, `PAD_X = 36`, `WALL_MARGIN = 22` ve `shared/FIELD_PRESETS` / `shared/PHYSICS` ölçüleri değişmeden korunur.
- `ArenaRenderer` yeni `setTeamColors(teamA: TeamColorPreset, teamB: TeamColorPreset)` metodunu destekler (renk değişiminde statik saha önbelleği temizlenir).

### 4.2 Güncellenmiş Canvas Paleti (`arenaPalette.ts`)

```ts
export const ARENA_PALETTE = {
  voidBg: '#070d07',
  wallBg: '#101d0f',
  wallBorder: '#264223',
  turfA: '#152814',
  turfB: '#1a3118',
  line: 'rgba(238, 249, 235, 0.34)',
  lineStrong: 'rgba(238, 249, 235, 0.56)',
  floodlightCenter: 'rgba(89, 179, 0, 0.08)',
  floodlightEdge: 'rgba(89, 179, 0, 0)',

  localRing: '#7ce01b',
  localRingStroke: '#59B300',

  // Yenilenmiş sıkı & yumuşak vuruş halkası (shadowBlur YOK)
  kickHaloLocal: 'rgba(124, 224, 27, 0.22)',
  kickRingLocal: 'rgba(158, 240, 64, 0.78)',
  kickHaloOther: 'rgba(242, 247, 240, 0.18)',
  kickRingOther: 'rgba(242, 247, 240, 0.62)',
  kickShockwave: 'rgba(124, 224, 27, 0.58)',

  dashFullLocal: '#7ce01b',
  dashFullOther: '#f2f7f0',
  dashRecharging: 'rgba(124, 224, 27, 0.45)',
  dashEmpty: 'rgba(238, 249, 235, 0.18)',
  dashTrackStroke: 'rgba(7, 13, 7, 0.78)',

  ballFill: '#f8fafc',
  ballStroke: '#182416',
  ballHighlight: 'rgba(255, 255, 255, 0.85)',
  shadow: 'rgba(0, 0, 0, 0.38)',
  goalpost: '#e4eee2',
  goalpostStroke: '#0c130b',
  nameText: '#f2f7f0',
  nameShadow: 'rgba(7, 13, 7, 0.88)',
} as const;
```

### 4.3 Çizim Sırası (Render Pipeline Z0 → Z11 — `v0.2` Değişiklikleri)

- **Statik Önbellek (Z0 → Z4)**: Dış stadyum vinyeti (`#070d07`), dış duvar (`#101d0f` / `#264223`), 10 dikey çim şeridi (`#152814` / `#1a3118`), 4 köşe `#59B300` projektör ışığı (`rgba(89, 179, 0, 0.08)`), saha çizgileri ve kale çizgileri tek `OffscreenCanvas` önbelleğinde tutulur.
- **Z5 — Esnek Kale Fileleri (Dinamik, Takım Renkli — `v0.2` YENİ)**:
  - Kaleler artık statik önbellekten ayrılıp her karede (veya düşük maliyetle doğrudan) çizilir; böylece top fileye çarptığında fiziksel olarak esneyen ve dalgalanan ağ görünümü elde edilir.
  - **1D Yay-Kütle Modeli (60+ FPS Dostu)**:
    - Her kale (`left` = Takım A rengi, `right` = Takım B rengi) arka duvar boyunca `N = 9` düğüm (`nodes[0..8]`, `y` eşit aralıklı `goalTop..goalBottom`, uç düğümler `0` ve `8` sabit direklere bağlı `displacement = 0`) tutar.
    - Her düğüm: `{ disp: number, vel: number }`.
    - Fizik adımı (her kare, `dt` max `0.033 s`):
      - Yay geri çağırımı: `acc = -180 * disp - 11 * vel + 65 * (leftNeighbor + rightNeighbor - 2 * disp)` (komşu bağlaşımı ile gerçekçi dalga yayılımı).
      - Maksimum esneme sınırı: `clamp(disp, -4, 13)` dünya pikseli (`direction = side === 'left' ? -1 : +1` dışa doğru).
      - Uyku optimizasyonu: Toplam enerji `< 0.01` ise simülasyon adımı atlanır.
    - **İtki Tetikleme**:
      - `bounce_net` veya `goal` olayı geldiğinde (veya top kale cebi arka/yan sınırına yaklaştığında), temas yüksekliği `relY = (event.y - goalTop) / goalWidth` üzerinden en yakın düğümlere Gauss dağılımlı hız verilir:
        `node.vel += (140 + 200 * intensity) * Math.exp(-Math.pow((i / (N-1) - relY) / 0.28, 2))`
      - Ayrıca `flashAlpha` (`0.28` bonus opaklık, `420 ms`'de `0`'a sönümlenir) tetiklenir.
    - **Çizim**:
      - Dış kale çerçevesi (arka duvar) sabit düz çizgi yerine düğümlerin `(backX + dir * disp * scale, nodeY)` konumlarından geçen yumuşak polyline / `quadraticCurveTo` eğrisiyle çizilir.
      - İç file ızgarası (`10 * scale` aralıklı yatay ve dikey ipler): Yatay ipler kale çizgisinde sabit (`x = goalLine`), arka duvara yaklaştıkça `t * dir * disp(y)` oranında doğrusal esner; dikey ipler arka duvara yakınlık oranında `disp(y)` kadar eğrilir.
      - Renkler: Arka dolgu `team.goalBg`, file çizgileri `team.goalNet` (temasta parlaklık artışı), dış çerçeve `2.5 * scale` `team.primary`.
      - **`prefers-reduced-motion: reduce`**: Düğüm yer değiştirmesi (`disp`) devre dışı bırakılır, yalnızca `flashAlpha` hafif renk vurgusu çalışır.
- **Z6 — Zemin Efektleri (`v0.2` Güncellemesi)**:
  - **Dash İzi**: Oyuncunun takım renginde (`team.primary`) son 4 hayalet çember (`180 ms`).
  - **Zarif Vuruş Dalgası (`player.kickTriggered`)**: Eski büyük `kickRange * 1.15` dalgası kaldırıldı. Yerine `r = (PHYSICS.playerRadius + 3) * scale` → `(PHYSICS.playerRadius + 16) * scale` aralığında `150 ms` içinde `ease-out` ile genişleyip sönen (`alpha: 0.55 → 0`, `lineWidth: 2.2 → 0.8`), **`shadowBlur` kullanmayan** tek temiz halka çizilir.
  - **Top İzi**: Yüksek hızda (`> 360`) son 5 yarı saydam beyaz nokta.
- **Z7 — Zemin Gölgeleri**: Oyuncu ve top altında yumuşak eliptik gölge.
- **Z8 — Yenilenmiş Space (Vuruş) Halkası (`player.kickActive` — `v0.2` YENİ)**:
  - **Performans Kuralı**: `ctx.shadowBlur` **KESİNLİKLE KULLANILMAZ** (`0`).
  - **Geometri**: Eski dev `PHYSICS.kickRange` (`44 * scale`) dairesi yerine karakterin kendi dış sınırına sıkıca oturan (`playerRadius + 2..4px` bandı) 2 katmanlı yarı saydam halka çizilir:
    1. **Yumuşak Dış Halo**: `r = (PHYSICS.playerRadius + 3.5) * scale`, `lineWidth = Math.max(3, 4.5 * scale)`, `strokeStyle = isLocal ? ARENA_PALETTE.kickHaloLocal : ARENA_PALETTE.kickHaloOther` (veya rakip için takım `bright` %20 opaklık).
    2. **İnce Ana Vuruş Halkası**: `r = (PHYSICS.playerRadius + 2.5) * scale`, `lineWidth = Math.max(1.5, 2 * scale)`, `strokeStyle = isLocal ? ARENA_PALETTE.kickRingLocal : ARENA_PALETTE.kickRingOther`.
    - Dolgu (`fill`) yapılmaz; saha çizgileri ve çim net kalır.
    - Opsiyonel mikro nefes: `reducedMotion` kapalıysa `±0.5 * scale` çok hafif sinüs salınımı (`6 rad/s`) ile "vuruşa hazır" hissi verir.
- **Z9 — Oyuncu Diskleri**:
  - Ana gövde seçili takım rengi (`team.primary` → `team.deep` hafif radial derinlik), iç kontur `2 * scale` `team.bright`, dış sınır `1.5 * scale` `#0c130b`.
  - **Yerel Oyuncu Kimlik Vurgusu**: `kickActive` kapalıyken dışta ince `1.8 * scale` `#7ce01b` (düşük profilli) halka; `kickActive` açıldığında Z8 vuruş halkası doğrudan bu kenarı sararak görsel karmaşa yaratmadan netleşir.
- **Z10 — Top & Kale Direkleri**: Beyaz top (`#f8fafc`, `#182416` kontur) + 4 metalik direk (`#e4eee2`).
- **Z11 — İsim Etiketi & 3 Dash Şarj Noktası**:
  - Üstte `nameText` (`#f2f7f0`) + `nameShadow`.
  - Altta 3 dash noktası: Yerel oyuncuda dolu şarj `#7ce01b`, yenilenen `rgba(124, 224, 27, 0.45)`, boş `rgba(238, 249, 235, 0.18)`.

---

## 5. Web Audio API Ses Tasarım Matrisi (`SoundEngine.ts` — `v0.2`)

| Olay (`GameSoundEventType`) | Sentez Tarifi (`v0.2`) | Süre | Varsayılan Gain |
| :--- | :--- | :--- | :--- |
| **`kick`** | Düşük üçgen/sinüs vuruş (`170 Hz → 55 Hz` pitch drop) + kısa band-pass darbe | `90 ms` | `0.28` |
| **`bounce_wall` / `bounce_player`** | Yumuşak sinüs tık (`220 Hz → 120 Hz`), `event.intensity` ile ölçekli | `55 ms` | `0.08–0.18` |
| **`bounce_post`** | Metalik iki yüksek sinüs/kare ton (`680 Hz` + `1040 Hz`, hızlı sönüm) | `240 ms` | `0.24` |
| **`bounce_net`** *(v0.2 YENİ)* | **Yumuşak kumaş/ip hışırtısı**: Band-pass filtrelenmiş yumuşak gürültü (`520 Hz → 260 Hz`, `Q = 1.6`, attack `10 ms`, exponential decay) + çok yumuşak boğuk sinüs gövde (`110 Hz → 65 Hz`), `event.intensity` ile ölçekli. Sert duvar tıkından net biçimde ayrışır. | `120–140 ms` | `0.10–0.20` |
| **`dash`** *(v0.2 GÜNCELLENDİ)* | **Yumuşak ıslık / akıcı hava sesi** (sert beyaz gürültü kaldırıldı):<br>1. **Islık katmanı**: Temiz sinüs (veya çok yumuşak üçgen) kavisli frekans süpürmesi (`480 Hz → 860 Hz` `45 ms`, ardından `860 Hz → 620 Hz` `115 ms`; `18 ms` yumuşak attack, `gain: 0.09`).<br>2. **Hafif hava katmanı**: Dar band-pass gürültü (`1200 Hz → 1900 Hz`, `Q = 3.0`, `gain: 0.05`). | `160 ms` | `0.12` (toplam) |
| **`whistle_start` / `whistle_end`** | İki yakın sinüs (`2680 Hz` + `2740 Hz` hafif tremolo), bitişte üçlü düdük | `220 ms` / `650 ms` | `0.20` |
| **`countdown_tick`** | Kısa temiz sinüs bip (`880 Hz`) | `65 ms` | `0.16` |
| **`overtime_start`** | Stadyum gong + kısa düdük (`180 Hz` + `360 Hz`) | `420 ms` | `0.24` |
| **`goal`** | Yükselen majör arpej (`C5 → E5 → G5 → C6`) + kısa stadyum kabarması (file sesiyle uyumlu) | `550 ms` | `0.26` |

- **Autoplay & Susturma**: `AudioContext` ilk kullanıcı etkileşiminde `resume()` edilir; susturma `localStorage` (`breakball_muted`) ile kalıcıdır.

---

## 6. Frontend `v0.2` Uygulama ve Doğrulama Kontrol Listesi

- [ ] **Yeni `#59B300` Paleti & Kontrast**: `tokens.css` ve `arenaPalette.ts` yeşil-koyu-stadyum yüzeyleriyle güncellendi; `#59B300` buton/segmentlerde her zaman `#081105` metin (`7.20:1`) kullanılıyor.
- [ ] **Versiyon Rozeti (`v0.2`)**: Hem Ana Sayfa hem Lobi üst çubuğunda `breakball` logosunun hemen yanında tek sabit `APP_VERSION` üzerinden gösteriliyor.
- [ ] **8 Takım Rengi Seçici**: Lobi takım başlıklarında 4×2 swatch popover çalışıyor; varsayılanlar Takım A = `violet`, Takım B = `orange`; karşı takımın seçtiği renk kilitli/pasif; seçim lobi + HUD + Canvas + maç sonunda anında senkron.
- [ ] **Inline Takım Adı Düzenleme**: Takım A ve B başlıklarında `2–18` karakter satır içi düzenleme (`Enter`/`Esc`, kalem ikonu) çalışıyor; özel isimler skor tabelası, gol kutlaması, Katıl butonu ve maç sonu tablosunda taşmadan (`ellipsis`) tutarlı görünüyor.
- [ ] **Canlı FPS + Ping Kapsülü**: Maç HUD sağ üstte `[ ● 60 FPS | ● 24 ms ]` kompakt kapsül `tabular-nums` ile titremeden güncelleniyor (`>=55` yeşil, `40–54` sarı, `<40` kırmızı); 500 ms örnekleme ile ekstra render yükü oluşturmuyor.
- [ ] **Yenilenmiş Space Vuruş Halkası**: Karakter sınırının hemen dışında (`playerRadius + 2.5..3.5px`), yumuşak yarı saydam ve **`shadowBlur` olmadan** 60+ FPS çiziliyor; şut dalgası kompakt ve akıcı.
- [ ] **Esnek Kale Fileleri & Yeni Sesler**: Top kale filesine değdiğinde takım rengindeki ağ düğümleri esneyip dalgalanıyor (`prefers-reduced-motion` uyumlu), `bounce_net` kumaş/ip hışırtısı ve güncellenmiş yumuşak ıslık `dash` sesi temiz çalıyor.
- [ ] **Maç Sonu Gol / Asist / MVP & Hızlı Rövanş**: Maç sonu kartında oyuncu bazlı Gol / Asist / MVP tablosu (altın `★ MVP` vurgusu + takım rengi göstergesi), tek tıkla **Hızlı Rövanş** oylama butonu (`Hızlı Rövanş (x/y)` → `✓ Rövanş İstendi` → herkes onaylayınca anında yeni maç), Host için **Lobiye Dön** ve **Odadan Çık** eksiksiz çalışıyor.
