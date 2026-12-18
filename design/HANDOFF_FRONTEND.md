# breakball — Frontend Geliştirici Teslimatı (Handoff) `v0.3`

Bu belge `breakball v0.3` için `frontend/` (ve hizalı `shared/` sabitleri) uygulamasında doğrudan kullanılabilecek `#00B444` CSS tokenlarını, **12 takım rengi** paletini, **3 saha teması** (`FIELD_THEMES`) spesifikasyonunu, güncellenmiş React bileşen/metin kurallarını, **2 gözlü +5% büyük karakter** ile **daha belirgin Space vuruş halkası** Canvas matematiğini ve **60–240 Hz yüksek FPS** akıcılık yönergelerini içerir.

> **Sözleşme Notu**: Fizik ölçüleri (`FIELD_PRESETS`, `PHYSICS`), `APP_VERSION = 'v0.3'`, `TEAM_COLOR_PRESETS` (12 renk), `FieldType = 'classic' | 'futsal' | 'ice'`, `quick_match` ve oda ayarları için tek doğruluk kaynağı `shared/` sözleşmesidir.

---

## 1. Doğrudan Kullanılabilir CSS Değişkenleri (`tokens.css` — `v0.3`)

```css
:root {
  /* === Yüzey & Arka Plan (#00B444 Zümrüt Gece Stadyumu) === */
  --bg-canvas-void: #050c08;
  --bg-primary: #09120d;
  --bg-surface: #0f1a14;
  --bg-elevated: #15231b;
  --bg-interactive: #1c2f24;
  --bg-interactive-active: #243b2e;
  --bg-glass: rgba(15, 26, 20, 0.82);
  --bg-backdrop: rgba(4, 10, 6, 0.78);

  /* === Kenarlıklar === */
  --border-subtle: rgba(230, 248, 237, 0.08);
  --border-default: rgba(230, 248, 237, 0.14);
  --border-strong: rgba(230, 248, 237, 0.26);
  --border-accent: rgba(0, 180, 68, 0.58);

  /* === Ana Marka & Aksiyon (#00B444) === */
  --accent-primary: #00B444;
  --accent-hover: #12c956;
  --accent-active: #009839;
  --accent-text: #34e073;
  --accent-tint: rgba(0, 180, 68, 0.16);
  --accent-glow: rgba(0, 180, 68, 0.32);
  --text-on-accent: #021007; /* #00B444 üzerinde 7.05:1 AAA — asla beyaz kullanma */

  /* === Dinamik Takım A Varsayılanı (violet / Lila — runtime güncellenir) === */
  --team-a: #a78bfa;
  --team-a-bright: #c4b5fd;
  --team-a-deep: #6d28d9;
  --team-a-tint: rgba(167, 139, 250, 0.14);
  --team-a-border: rgba(167, 139, 250, 0.44);

  /* === Dinamik Takım B Varsayılanı (orange / Mercan — runtime güncellenir) === */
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
  --text-primary: #eef7f1;
  --text-secondary: #a1b8aa;
  --text-muted: #7e9788;
  --text-disabled: #4a5e52;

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

  /* === Varsayılan Klasik Çim Tokenları (Canvas 3 saha için FIELD_THEMES kullanır) === */
  --pitch-turf-a: #102a1b;
  --pitch-turf-b: #143322;
  --pitch-wall: #0c1b13;
  --pitch-border-wall: #1e422e;
  --pitch-line: rgba(234, 250, 240, 0.36);
  --pitch-line-strong: rgba(234, 250, 240, 0.60);
  --pitch-floodlight: rgba(0, 180, 68, 0.09);
  --pitch-post: #e6f2ea;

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
  --shadow-hud: 0 8px 28px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(230, 248, 237, 0.06);
  --shadow-accent: 0 0 20px rgba(0, 180, 68, 0.28);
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
```

### 1.1 `BrandMark` Temizliği ve `v0.3` Rozeti
- `BrandBallIcon` ve kapsayıcı `.brand-mark` / `.brand-mark-compact` tamamen kaldırılır.
- `APP_VERSION = 'v0.3'` tek sabitten okunur.
- `BrandMark` yalnızca yalın tipografik `breakball` (+ `.brand-dot`) ve yanında `.brand-version-badge` (`v0.3`) render eder:
  ```tsx
  <span className={`brand-wordmark${compact ? ' brand-wordmark-compact' : ''}`}>
    breakball
    <span className="brand-dot" aria-hidden="true" />
  </span>
  <span className="brand-version-badge" aria-label={`Sürüm ${APP_VERSION}`}>
    {APP_VERSION}
  </span>
  ```

### 1.2 Yeni & Güncellenmiş CSS Sınıfları (`global.css` Özeti)

```css
/* Belirgin TeamColorPicker "Renk" kapsül butonu */
.color-picker-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px 0 6px;
  border-radius: var(--radius-full);
  background: var(--bg-interactive);
  border: 1px solid var(--border-default);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  transition: background var(--duration-fast) var(--ease-standard),
              border-color var(--duration-fast) var(--ease-standard),
              box-shadow var(--duration-fast) var(--ease-standard);
}
.color-picker-btn:hover {
  background: var(--bg-interactive-active);
  border-color: var(--border-strong);
}
.color-picker-btn[aria-expanded="true"] {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 2px rgba(0, 180, 68, 0.20);
}
.color-picker-dot {
  width: 14px;
  height: 14px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}
.color-picker-chevron {
  color: var(--text-secondary);
  transition: transform var(--duration-fast) var(--ease-standard);
}
.color-picker-btn[aria-expanded="true"] .color-picker-chevron {
  transform: rotate(180deg);
}

/* 4x3 (12 renk) Popover Izgarası & Yüksek Kontrastlı Onay İkonu */
.color-popover {
  width: 196px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  box-shadow: var(--shadow-popover);
  z-index: var(--z-popover);
}
.color-popover-grid {
  display: grid;
  grid-template-columns: repeat(4, 32px);
  gap: 10px;
}
.color-swatch-option.selected {
  color: var(--text-on-accent); /* #021007: tüm 12 renkte >= 6.52:1 kontrast */
  box-shadow: 0 0 0 2px var(--bg-elevated), 0 0 0 4px var(--text-primary);
}

/* Lobi Host Satır İçi Aksiyonları — "Takım Değiştir" ve "İzle" taşma koruması */
.host-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
}
.mini-action-btn {
  height: 24px;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: var(--radius-sm);
}

/* Ana Sayfa Hızlı Maç Bloğu */
.quick-match-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-accent);
  box-shadow: inset 0 1px 0 rgba(0, 180, 68, 0.14);
}

/* CreateLobbyModal 3 Saha Tipi Kart Izgarası */
.field-type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.field-type-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: var(--radius-md);
  background: var(--bg-primary);
  border: 1px solid var(--border-default);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--duration-fast) var(--ease-standard),
              background var(--duration-fast) var(--ease-standard);
}
.field-type-card[aria-checked="true"] {
  border: 1.5px solid var(--accent-primary);
  background: var(--accent-tint);
}
.field-type-preview {
  width: 100%;
  height: 48px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.10);
}

/* Yüksek-Hz (120/144/240 FPS) 3 Basamaklı Kaymasız FPS Kapsülü */
.perf-metric-fps {
  min-width: 72px; /* 240 FPS + durum noktası için sabit genişlik */
}
.perf-metric-ping {
  min-width: 56px;
}
@media (max-width: 767px) {
  .perf-metric-fps { min-width: 64px; }
  .perf-metric-ping { min-width: 48px; }
}
```

---

## 2. 12 Takım Rengi Paleti Sabiti (`TEAM_COLOR_PRESETS` — `v0.3`)

Hem UI hem Canvas bu tek kaynaktan beslenir (`shared/src/constants.ts`):

```ts
export type TeamColorId =
  | 'violet'
  | 'orange'
  | 'blue'
  | 'crimson'
  | 'gold'
  | 'cyan'
  | 'pink'
  | 'magenta'
  | 'white'
  | 'teal'
  | 'indigo'
  | 'amber';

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
  {
    id: 'white',
    name: 'Beyaz',
    primary: '#e2e8f0',
    bright: '#f8fafc',
    deep: '#64748b',
    goalBg: 'rgba(226, 232, 240, 0.13)',
    goalNet: 'rgba(248, 250, 252, 0.32)',
    tint: 'rgba(226, 232, 240, 0.14)',
    border: 'rgba(226, 232, 240, 0.46)',
  },
  {
    id: 'teal',
    name: 'Deniz Yeşili',
    primary: '#2dd4bf',
    bright: '#5eead4',
    deep: '#0f766e',
    goalBg: 'rgba(45, 212, 191, 0.13)',
    goalNet: 'rgba(94, 234, 212, 0.30)',
    tint: 'rgba(45, 212, 191, 0.14)',
    border: 'rgba(45, 212, 191, 0.44)',
  },
  {
    id: 'indigo',
    name: 'İndigo',
    primary: '#818cf8',
    bright: '#a5b4fc',
    deep: '#4338ca',
    goalBg: 'rgba(129, 140, 248, 0.13)',
    goalNet: 'rgba(165, 180, 252, 0.30)',
    tint: 'rgba(129, 140, 248, 0.14)',
    border: 'rgba(129, 140, 248, 0.44)',
  },
  {
    id: 'amber',
    name: 'Kehribar',
    primary: '#f59e0b',
    bright: '#fcd34d',
    deep: '#b45309',
    goalBg: 'rgba(245, 158, 11, 0.13)',
    goalNet: 'rgba(252, 211, 77, 0.30)',
    tint: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.44)',
  },
] as const;
```

---

## 3. 3 Farklı Saha Teması (`FIELD_THEMES` — `v0.3` YENİ)

```ts
export type FieldType = 'classic' | 'futsal' | 'ice';

export const DEFAULT_FIELD_TYPE: FieldType = 'classic';
export const FIELD_TYPES: readonly FieldType[] = ['classic', 'futsal', 'ice'] as const;

export interface FieldTheme {
  id: FieldType;
  label: string;        // Tam Türkçe ad (Modal, tooltip, lobi rozeti)
  shortLabel: string;   // Kompakt rozet ve segmented kontrol etiketi
  tagline: string;      // Modal mini-kart alt metni
  badgeDot: string;     // Rozet / önizleme vurgu noktası
  voidBg: string;
  vignetteCenter: string;
  vignetteEdge: string;
  wallBg: string;
  wallBorder: string;
  surfaceA: string;
  surfaceB: string;
  line: string;
  lineStrong: string;
  floodlightCenter: string;
  floodlightEdge: string;
  post: string;
  postStroke: string;
  ballStroke: string;
  /** Yalnızca 'futsal': parke tahta derz çizgisi */
  plankSeam?: string;
  /** Yalnızca 'ice': diyagonal buz parıltısı ve kale önü hafif buz tonu */
  iceSheen?: string;
  iceCreaseTint?: string;
}

export const FIELD_THEMES: Record<FieldType, FieldTheme> = {
  classic: {
    id: 'classic',
    label: 'Klasik Çim',
    shortLabel: 'Çim',
    tagline: 'Gece Çimi',
    badgeDot: '#00B444',
    voidBg: '#050c08',
    vignetteCenter: 'rgba(19, 51, 34, 0.26)',
    vignetteEdge: 'rgba(3, 9, 5, 0.64)',
    wallBg: '#0c1b13',
    wallBorder: '#1e422e',
    surfaceA: '#102a1b',
    surfaceB: '#143322',
    line: 'rgba(234, 250, 240, 0.36)',
    lineStrong: 'rgba(234, 250, 240, 0.60)',
    floodlightCenter: 'rgba(0, 180, 68, 0.09)',
    floodlightEdge: 'rgba(0, 180, 68, 0)',
    post: '#e6f2ea',
    postStroke: '#09120d',
    ballStroke: '#102016',
  },
  futsal: {
    id: 'futsal',
    label: 'Salon Futsal',
    shortLabel: 'Futsal',
    tagline: 'Kapalı Parke',
    badgeDot: '#b46936',
    voidBg: '#0c0907',
    vignetteCenter: 'rgba(54, 35, 22, 0.28)',
    vignetteEdge: 'rgba(8, 5, 4, 0.66)',
    wallBg: '#1c140e',
    wallBorder: '#3f2c1f',
    surfaceA: '#2b1e14',
    surfaceB: '#322318',
    line: 'rgba(255, 243, 224, 0.38)',
    lineStrong: 'rgba(255, 243, 224, 0.64)',
    floodlightCenter: 'rgba(251, 191, 36, 0.08)',
    floodlightEdge: 'rgba(251, 191, 36, 0)',
    post: '#f5ede0',
    postStroke: '#1a120c',
    ballStroke: '#1a120c',
    plankSeam: 'rgba(15, 9, 5, 0.22)',
  },
  ice: {
    id: 'ice',
    label: 'Buz Arenası',
    shortLabel: 'Buz',
    tagline: 'Koyu Buz',
    badgeDot: '#38bdf8',
    voidBg: '#050a12',
    vignetteCenter: 'rgba(20, 48, 76, 0.28)',
    vignetteEdge: 'rgba(3, 7, 14, 0.66)',
    wallBg: '#0c1726',
    wallBorder: '#213c5c',
    surfaceA: '#102338',
    surfaceB: '#152c45',
    line: 'rgba(219, 242, 255, 0.38)',
    lineStrong: 'rgba(224, 244, 255, 0.64)',
    floodlightCenter: 'rgba(56, 189, 248, 0.10)',
    floodlightEdge: 'rgba(56, 189, 248, 0)',
    post: '#e6f2fa',
    postStroke: '#08111c',
    ballStroke: '#0b1624',
    iceSheen: 'rgba(186, 230, 253, 0.05)',
    iceCreaseTint: 'rgba(56, 189, 248, 0.09)',
  },
};
```

### 3.1 Statik Önbellekte Saha Doku Çizimi (Sıfır Çalışma Zamanı Maliyeti)
Tüm saha yüzeyi tek seferde `pitchCacheCanvas` (`OffscreenCanvas`) üzerine çizilir; `pitchCacheKey` içine `${this.fieldType}` eklenir:
- **`classic`**: 10 dikey çim şeridi (`surfaceA` / `surfaceB`) + 4 köşe `#00B444` projektör ışığı.
- **`futsal`**: 10 dikey parke şeridi (`surfaceA` / `surfaceB`) + şeritler içinde şaşırtmalı ince yatay parke derzleri (`lineWidth = 1`, `plankSeam`, her şeritte `~55 * s` aralıklı, tek/çift sütunda yarım ofset) + sıcak salon tavan projektörleri.
- **`ice`**: 10 dikey koyu buz şeridi (`surfaceA` / `surfaceB`) + 3 geniş diyagonal buz yansıma bandı (`iceSheen`, `rotate(-24deg)` veya paralelkenar dolgu) + sol/sağ ceza alanı içinde çok hafif `iceCreaseTint` buz parlaklığı + 4 köşe soğuk mavi projektör.

---

## 4. React Bileşen Hiyerarşisi ve Etkileşim Kuralları (`v0.3`)

```text
App
├── ToastProvider
├── SoundProvider (Web Audio API: bounce_net + yumuşak ıslık dash)
├── SocketProvider (quickMatch, fieldType, 12 takım rengi, rövanş)
└── Router / ViewState
    ├── HomePage ("/")
    │   ├── TopHeader
    │   │   ├── BrandMark (yalın `breakball.` + `v0.3` rozeti, top ikonu YOK)
    │   │   └── ConnectionStatus + SoundToggle
    │   ├── IdentityActionCard
    │   │   ├── NicknameInput
    │   │   ├── QuickMatchBox (1v1/2v2/3v3 SegmentedControl + Primary `⚡ Hızlı Maç`)
    │   │   ├── CreateLobbyButton (Secondary `+ Lobi Oluştur`)
    │   │   └── JoinByCodeForm
    │   ├── OpenRoomsPanel (RoomFilterPills, RoomList + FieldTypeBadge [`Çim`/`Futsal`/`Buz`])
    │   ├── ControlsFooterBar
    │   └── CreateLobbyModal (Oda Adı, Format, FieldTypeSelector [3 mini kart], Süre, Gol, Şifre)
    │
    └── RoomPage ("/room/:code")
        ├── QuickNicknameModal / PasswordPromptModal
        ├── WaitingLobbyView
        │   ├── LobbyHeader (Çık, yalın kompakt BrandMark [v0.3], Oda Adı, #KOD, Davet)
        │   ├── TeamColumnsGrid
        │   │   ├── TeamColumn (A / B)
        │   │   │   ├── TeamHeaderBar (belirgin `[● Renk ▾]` TeamColorPicker + InlineTeamNameEditor)
        │   │   │   ├── PlayerRow[] (Host aksiyonları: `Takım Değiştir`, `İzle`, `✕` / İzleyicide `→ A`, `→ B`)
        │   │   │   └── TeamFootButton (`Bu Takımdasın` | `Takım Dolu` | `Takım Değiştir` | `Katıl · {name}`)
        │   │   └── SpectatorColumn
        │   ├── LobbyChatPanel
        │   └── LobbySettingsFooter (Host: Format, Süre, Gol, `Saha [Çim|Futsal|Buz]`; diğerleri: FieldTypeBadge)
        │
        └── MatchView
            ├── ArenaCanvas (fieldType, 2 gözlü r=21 oyuncu, belirgin Space halkası, 60-240 Hz rAF)
            ├── MatchScoreboardHUD
            ├── MatchUtilityHUD (PerfMetricsCapsule [min-width 72px `144 FPS | 24 ms`] + Kontroller)
            └── Overlay'ler + PostMatchSummaryModal
```

### 4.1 `WaitingLobbyView` Kesin Buton Metni Mantığı
```ts
// 1) Host satır içi aksiyonları (renderPlayerCard)
// player.role === 'A' -> rakibe geçiş: "Takım Değiştir" (hedef 'B'), izleyiciye alma: "İzle"
// player.role === 'B' -> rakibe geçiş: "Takım Değiştir" (hedef 'A'), izleyiciye alma: "İzle"
// player.role === 'spectator' -> "→ A" ve "→ B"

// 2) Takım sütunu alt butonu (team-col-foot, targetTeam: 'A' | 'B')
const isSameTeam = myPlayer?.role === targetTeam;
const isOppositeTeam = myPlayer?.role === (targetTeam === 'A' ? 'B' : 'A');
const isTeamFull = targetPlayers.length >= teamCapacity;

const buttonLabel = isSameTeam
  ? 'Bu Takımdasın'
  : isTeamFull
    ? 'Takım Dolu'
    : isOppositeTeam
      ? 'Takım Değiştir'
      : `Katıl · ${targetTeamName}`;
```

---

## 5. HTML5 Canvas 2D Çizim ve Yüksek-Hz Performans Spesifikasyonu (`v0.3`)

### 5.1 Fizik Sabitleri Güncellemesi (`shared/src/constants.ts`)
- `PHYSICS.playerRadius`: `20` → **`21`** (+%5)
- `PHYSICS.kickRange`: `44` → **`45`** (topa temas kenar payı `45 - (21 + 13) = 11px` korunur)
- Diğer tüm fizik sabitleri 3 saha tipinde de %100 aynı kalır.

### 5.2 Yüksek FPS (60 / 120 / 144 / 240 Hz) Akıcılık Kuralları
1. **Yapay FPS Tavanı Yok**: `ArenaCanvas` döngüsü tarayıcının yerel `window.requestAnimationFrame(frame)` hızında sınırsız çalışır (monitör/tarayıcı VSync hızına göre 60, 90, 120, 144 veya 240 FPS).
2. **Düşük Gecikmeli 2D Bağlam**:
   ```ts
   const ctx =
     canvas.getContext('2d', { alpha: false, desynchronized: true }) ??
     canvas.getContext('2d');
   ```
   *(Not: Z0 katmanı tüm tuvali `theme.voidBg` ile doldurduğu için `alpha: false` güvenlidir ve tarayıcı kompozitör maliyetini azaltır.)*
3. **Sürekli Sub-Frame İnterpolasyon**: Sunucu `60 Hz` simüle edip `30 Hz` snapshot yayınlarken, `ArenaRenderer` her rAF karesinde `performance.now()` ile iki snapshot arası pürüzsüz interpolasyon/kısa ekstrapolasyon yaparak 120/144/240 Hz ekranlarda titreşimsiz hareket üretir.
4. **Sıfır Hot-Loop Tahsisi**: Her karede `shadowBlur`, `createRadialGradient` veya yeni dizi/nesne tahsisinden kaçınılır; `ArenaPalette` ve sprite önbellekleri dışarıda tutulur.
5. **FPS Örneklemesi**: `ArenaCanvas` `500 ms` pencereyle gerçek çizilen kare sayısını `Math.round((frameCount * 1000) / elapsed)` olarak ölçer ve `MatchUtilityHUD` içindeki `.perf-metric-fps` (`min-width: 72px`, `tabular-nums`) alanına aktarır (`>= 55` yeşil, `40–54` sarı, `< 40` kırmızı).

### 5.3 Ortak Canvas Yardımcı Paleti (`arenaPalette.ts` — `v0.3`)
Saha renkleri `FIELD_THEMES[fieldType]` üzerinden okunur; saha bağımsız oyuncu/HUD/top sabitleri `ARENA_PALETTE` içinde tutulur:

```ts
export const ARENA_PALETTE = {
  localRing: '#34e073',
  localRingStroke: '#00B444',

  // v0.3 Daha Belirgin Sıkı Space Vuruş Halkası (shadowBlur YOK)
  kickHaloLocal: 'rgba(52, 224, 115, 0.36)',
  kickRingLocal: 'rgba(110, 252, 160, 0.94)',
  kickInnerEdgeLocal: 'rgba(255, 255, 255, 0.72)',
  kickHaloOther: 'rgba(238, 247, 241, 0.28)',
  kickRingOther: 'rgba(248, 250, 252, 0.84)',
  kickShockwave: '#34e073',

  // v0.3 2 İfadeli Göz Renkleri
  eyeSclera: '#ffffff',
  eyeStroke: 'rgba(9, 18, 13, 0.62)',
  eyePupil: '#07100b',
  eyeGlint: 'rgba(255, 255, 255, 0.90)',

  dashFullLocal: '#34e073',
  dashFullOther: '#eef7f1',
  dashRecharging: 'rgba(52, 224, 115, 0.48)',
  dashEmpty: 'rgba(230, 248, 237, 0.18)',
  dashTrackStroke: 'rgba(5, 12, 8, 0.80)',

  ballFill: '#f8fafc',
  ballHighlight: 'rgba(255, 255, 255, 0.88)',
  shadow: 'rgba(0, 0, 0, 0.38)',
  nameText: '#eef7f1',
  nameShadow: 'rgba(5, 12, 8, 0.90)',
} as const;
```

### 5.4 Z8 — Daha Belirgin Space Vuruş Halkası (240 FPS Dostu, `shadowBlur` YOK)

```ts
// playerRadius = 21. Karakter sınırına yakın, 3 sahada da yüksek kontrastlı:
const breathe = this.reducedMotion ? 0 : Math.sin(nowMs * 0.008) * 0.75 * s;
const outerR = (PHYSICS.playerRadius + 4.5) * s + breathe;
const mainR  = (PHYSICS.playerRadius + 3.0) * s + breathe * 0.65;
const innerR = (PHYSICS.playerRadius + 1.8) * s;

// Katman 1: Yumuşak belirgin dış hale
ctx.lineWidth = Math.max(4.5, 6.0 * s);
ctx.strokeStyle = isLocal ? ARENA_PALETTE.kickHaloLocal : ARENA_PALETTE.kickHaloOther;
ctx.beginPath(); ctx.arc(sx, sy, outerR, 0, Math.PI * 2); ctx.stroke();

// Katman 2: Güçlü parlak ana halka
ctx.lineWidth = Math.max(2.2, 2.8 * s);
ctx.strokeStyle = isLocal ? ARENA_PALETTE.kickRingLocal : ARENA_PALETTE.kickRingOther;
ctx.beginPath(); ctx.arc(sx, sy, mainR, 0, Math.PI * 2); ctx.stroke();

// Katman 3 (yalnızca yerel oyuncu): İnce beyaz iç kıvılcım kenarı
if (isLocal) {
  ctx.lineWidth = Math.max(1.0, 1.2 * s);
  ctx.strokeStyle = ARENA_PALETTE.kickInnerEdgeLocal;
  ctx.beginPath(); ctx.arc(sx, sy, innerR, 0, Math.PI * 2); ctx.stroke();
}
```
- **Z6 Vuruş Patlama Dalgası (`kickTriggered`)**: `165 ms`, `ease-out`, `r = (PHYSICS.playerRadius + 3.5) * s → (PHYSICS.playerRadius + 19) * s`, `alpha: 0.78 → 0`, `lineWidth: 3.0 → 1.0`, `strokeStyle: ARENA_PALETTE.kickShockwave`, **`shadowBlur` yok**.

### 5.5 Z9 — 2 Minik İfadeli Göz Çizimi (`drawPlayers` — Eski Tek Yön Noktası Kaldırıldı)

Oyuncu gövdesi (`r = 21 * s`) mevcut `playerSpriteA` / `playerSpriteB` önbelleğinden çizilir (`spriteCacheKey` değiştiğinde yeniden üretilir). Eski tek `facing dot` kaldırılır; yerine her oyuncu için bakış yönünü (`facingX`, `facingY`) takip eden **2 minik göz** çizilir:

```ts
// Birim bakış vektörü (fx, fy) ve dik eksen (-fy, fx)
const fLen = Math.hypot(p.facingX, p.facingY) || 1;
const fx = p.facingX / fLen;
const fy = p.facingY / fLen;
const perpX = -fy;
const perpY = fx;

const r = PHYSICS.playerRadius * s;          // 21 * s
const eyeForward = r * 0.34;                 // ~7.14 * s ileri
const eyeSpread  = r * 0.29;                 // ~6.09 * s sola/sağa (±40°)
const scleraR    = Math.max(2.6, r * 0.205); // ~4.30 * s beyaz göz akı
const isFocused  = p.kickActive || p.isDashing;
const pupilR     = Math.max(1.3, scleraR * (isFocused ? 0.54 : 0.50));
const pupilOff   = scleraR * (isFocused ? 0.36 : 0.28);
const glintR     = Math.max(0.7, pupilR * 0.34);

const eyeStrokeW = Math.max(0.9, 1.15 * s);

for (let side = -1; side <= 1; side += 2) {
  const ex = sx + fx * eyeForward + perpX * eyeSpread * side;
  const ey = sy + fy * eyeForward + perpY * eyeSpread * side;

  // 1) Beyaz sklera + ince koyu çerçeve (white/gold/cyan takımlarda net ayrım)
  ctx.beginPath();
  ctx.arc(ex, ey, scleraR, 0, Math.PI * 2);
  ctx.fillStyle = ARENA_PALETTE.eyeSclera;
  ctx.fill();
  ctx.lineWidth = eyeStrokeW;
  ctx.strokeStyle = ARENA_PALETTE.eyeStroke;
  ctx.stroke();

  // 2) Bakış yönüne ofsetli koyu gözbebeği
  const pxEye = ex + fx * pupilOff;
  const pyEye = ey + fy * pupilOff;
  ctx.beginPath();
  ctx.arc(pxEye, pyEye, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = ARENA_PALETTE.eyePupil;
  ctx.fill();

  // 3) Mikro canlılık parıltısı (küçük ekranlarda gereksiz mikro çizimi atla)
  if (s >= 0.75) {
    ctx.beginPath();
    ctx.arc(pxEye - pupilR * 0.32, pyEye - pupilR * 0.32, glintR, 0, Math.PI * 2);
    ctx.fillStyle = ARENA_PALETTE.eyeGlint;
    ctx.fill();
  }
}
```

- **Performans**: Oyuncu başına yalnızca 4–6 hafif `arc` çağrısı, sıfır `shadowBlur`, sıfır gradient → 240 FPS bütçesine etkisi ihmal edilebilir düzeydedir.
- **Esnek Kale Fileleri (Z5)**: v0.2'deki `N = 9` düğümlü yay-kütle file modeli 3 saha temasında da takım rengiyle birebir çalışmaya devam eder; kale direkleri `theme.post` / `theme.postStroke`, top dış çizgisi `theme.ballStroke` kullanır (`ballSprite` cache anahtarına `this.fieldType` eklenir).

---

## 6. Web Audio API Ses Tasarım Matrisi (`SoundEngine.ts`)

v0.2 ses matrisi aynen korunur: `kick`, `bounce_wall`/`bounce_player`, `bounce_post`, **`bounce_net`** (yumuşak kumaş/ip hışırtısı), **`dash`** (yumuşak ıslık + hafif hava), `whistle_start`/`whistle_end`, `countdown_tick`, `overtime_start`, `goal`.

---

## 7. Frontend & Shared `v0.3` Doğrulama Kontrol Listesi

- [ ] **Yeni `#00B444` Paleti & WCAG 2.1**: Eski sarı-yeşil vurgu paleti tamamen temizlendi; `#00B444` üzerinde yalnızca `--text-on-accent: #021007` (`7.05:1` AAA) kullanılıyor; tüm 12 swatch onay işareti `#021007`.
- [ ] **Yalın Logo & `v0.3`**: `BrandBallIcon` ve `.brand-mark` kaldırıldı; `breakball.` + `APP_VERSION` (`v0.3`) rozeti hem Ana Sayfa hem Lobi üst barında temiz görünüyor.
- [ ] **Lobi Metinleri**: Host satırlarında aktif oyuncular için **`Takım Değiştir`** + **`İzle`** (tam kelime, taşmasız wrap), izleyicilerde `→ A` / `→ B`; alt sütun butonunda karşı takımdaki kullanıcı için **`Takım Değiştir`**.
- [ ] **12 Takım Rengi & Belirgin `Renk` Butonu**: `white`, `teal`, `indigo`, `amber` eklendi (`4×3` popover); yetkili kullanıcıda etiketli `[ ● Renk ▾ ]` kapsül butonu, yetkisizde salt okunur nokta görünüyor; karşı takım rengi kilitli.
- [ ] **3 Saha Tipi (`classic` / `futsal` / `ice`)**: `CreateLobbyModal`'da 3 görsel mini-kart, `WaitingLobbyView`'de Host `Saha` seçici / diğerleri için rozet, `HomePage` açık odalarda `Çim` / `Futsal` / `Buz` rozeti, Canvas'ta 3 tema dokusu (fizik sabit) çalışıyor.
- [ ] **Ana Sayfa Hızlı Maç (`1v1` / `2v2` / `3v3`)**: Format seçici + `#00B444` `Hızlı Maç` butonu en dolu müsait açık odaya bağlanıyor, yoksa `classic` standart yeni oda açıp host olarak alıyor (`Eşleşiyor...`, geçersiz nick odağı, çevrimdışı uyarısı eksiksiz).
- [ ] **+%5 Karakter (`r=21`, `kickRange=45`), 2 Göz & Belirgin Space Halkası**: Eski tek yön noktası gitti; 2 minik göz bakış yönünü takip ediyor, Space basılıyken odaklanıyor; 3 katmanlı sıkı vuruş halkası 3 sahada da net ve `shadowBlur` olmadan çiziliyor.
- [ ] **Yüksek-Hz Akıcılık & FPS Kapsülü**: Sınırsız rAF + `desynchronized: true` bağlam ipucu + `.perf-metric-fps` `min-width: 72px` ile `60 / 120 / 144 / 240 FPS` değerleri kaymadan akıcı çalışıyor.
