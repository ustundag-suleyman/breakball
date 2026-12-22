import { DEFAULT_FIELD_TYPE, type FieldType } from '@breakball/shared';

export interface FieldTheme {
  id: FieldType;
  label: string;
  shortLabel: string;
  tagline: string;
  badgeDot: string;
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
  /** Kale arkası stadyum LED reklam panosu çerçevesi */
  adBoardBg: string;
  adBoardBorder: string;
  /** Yalnızca 'futsal': parke tahta derz çizgisi */
  plankSeam?: string;
  /** Yalnızca 'ice': kale önü hafif buz tonu */
  iceCreaseTint?: string;
  /** Açık/sıcak zeminler ('light_grass', 'desert', 'parquet') için ek kontrast & doku alanları */
  isLightSurface?: boolean;
  lineBacking?: string;
  desertRipple?: string;
  desertRippleHighlight?: string;
  parquetPlanks?: readonly string[];
  parquetGrain?: string;
  parquetSeam?: string;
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
    adBoardBg: 'rgba(246, 248, 252, 0.95)',
    adBoardBorder: 'rgba(12, 26, 18, 0.72)',
  },
  light_grass: {
    id: 'light_grass',
    label: 'Açık Çim',
    shortLabel: 'Açık Çim',
    tagline: 'Gündüz Çimi',
    badgeDot: '#5cc852',
    voidBg: '#112113',
    vignetteCenter: 'rgba(72, 148, 68, 0.24)',
    vignetteEdge: 'rgba(9, 20, 11, 0.64)',
    wallBg: '#274c28',
    wallBorder: '#4c8649',
    surfaceA: '#4d9f48',
    surfaceB: '#44913f',
    line: 'rgba(255, 255, 255, 0.84)',
    lineStrong: 'rgba(255, 255, 255, 0.96)',
    lineBacking: 'rgba(16, 44, 18, 0.32)',
    floodlightCenter: 'rgba(255, 252, 224, 0.14)',
    floodlightEdge: 'rgba(255, 252, 224, 0)',
    post: '#ffffff',
    postStroke: '#102412',
    ballStroke: '#0e2010',
    adBoardBg: 'rgba(248, 252, 248, 0.96)',
    adBoardBorder: 'rgba(18, 44, 20, 0.84)',
    isLightSurface: true,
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
    adBoardBg: 'rgba(247, 246, 244, 0.95)',
    adBoardBorder: 'rgba(26, 18, 12, 0.74)',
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
    adBoardBg: 'rgba(244, 248, 253, 0.95)',
    adBoardBorder: 'rgba(11, 22, 36, 0.74)',
    iceCreaseTint: 'rgba(56, 189, 248, 0.09)',
  },
  desert: {
    id: 'desert',
    label: 'Çöl Arenası',
    shortLabel: 'Çöl',
    tagline: 'Sıcak Kum',
    badgeDot: '#d4944c',
    voidBg: '#1b140e',
    vignetteCenter: 'rgba(130, 84, 40, 0.24)',
    vignetteEdge: 'rgba(16, 10, 6, 0.64)',
    wallBg: '#4c3420',
    wallBorder: '#845e3c',
    surfaceA: '#c29057',
    surfaceB: '#b4824a',
    line: 'rgba(255, 250, 240, 0.76)',
    lineStrong: 'rgba(255, 253, 248, 0.94)',
    lineBacking: 'rgba(54, 32, 12, 0.30)',
    floodlightCenter: 'rgba(255, 224, 162, 0.14)',
    floodlightEdge: 'rgba(255, 224, 162, 0)',
    post: '#fff8ee',
    postStroke: '#241509',
    ballStroke: '#1c1108',
    adBoardBg: 'rgba(250, 246, 239, 0.96)',
    adBoardBorder: 'rgba(48, 30, 14, 0.84)',
    isLightSurface: true,
    desertRipple: 'rgba(108, 66, 26, 0.15)',
    desertRippleHighlight: 'rgba(255, 240, 206, 0.14)',
  },
  parquet: {
    id: 'parquet',
    label: 'Parke Saha',
    shortLabel: 'Parke',
    tagline: 'Açık Ahşap',
    badgeDot: '#e0ad60',
    voidBg: '#1a140f',
    vignetteCenter: 'rgba(142, 102, 54, 0.24)',
    vignetteEdge: 'rgba(15, 11, 7, 0.64)',
    wallBg: '#45311e',
    wallBorder: '#7c5a38',
    surfaceA: '#d2a567',
    surfaceB: '#c59657',
    line: 'rgba(255, 253, 248, 0.80)',
    lineStrong: 'rgba(255, 255, 255, 0.96)',
    lineBacking: 'rgba(56, 35, 14, 0.32)',
    floodlightCenter: 'rgba(255, 246, 224, 0.15)',
    floodlightEdge: 'rgba(255, 246, 224, 0)',
    post: '#ffffff',
    postStroke: '#211409',
    ballStroke: '#191007',
    adBoardBg: 'rgba(250, 248, 245, 0.96)',
    adBoardBorder: 'rgba(46, 30, 15, 0.84)',
    isLightSurface: true,
    parquetPlanks: ['#d6aa6b', '#ce9f5e', '#c69553', '#ddb375', '#c18f4d', '#d2a463'],
    parquetGrain: 'rgba(92, 54, 20, 0.075)',
    parquetSeam: 'rgba(78, 47, 19, 0.30)',
  },
};

export function getFieldTheme(fieldType?: FieldType): FieldTheme {
  return FIELD_THEMES[fieldType ?? DEFAULT_FIELD_TYPE] ?? FIELD_THEMES.classic;
}

export const ARENA_PALETTE = {
  localRing: '#34e073',
  localRingLightSurface: '#9bffbe',
  localRingLightBacking: 'rgba(9, 24, 12, 0.88)',
  localRingStroke: '#00B444',

  // Daha Belirgin Sıkı Space Vuruş Halkası (shadowBlur YOK)
  kickHaloLocal: 'rgba(52, 224, 115, 0.36)',
  kickHaloLocalLight: 'rgba(10, 28, 14, 0.44)',
  kickRingLocal: 'rgba(110, 252, 160, 0.94)',
  kickRingLocalLight: 'rgba(155, 255, 190, 0.98)',
  kickInnerEdgeLocal: 'rgba(255, 255, 255, 0.72)',
  kickInnerEdgeLocalLight: 'rgba(255, 255, 255, 0.92)',
  kickHaloOther: 'rgba(238, 247, 241, 0.28)',
  kickHaloOtherLight: 'rgba(24, 15, 8, 0.34)',
  kickRingOther: 'rgba(248, 250, 252, 0.84)',
  kickRingOtherLight: 'rgba(255, 255, 255, 0.96)',
  kickShockwave: '#34e073',
  kickShockwaveLight: '#d8ffe6',
  kickShockwaveLightBacking: 'rgba(10, 28, 14, 0.48)',

  // PowerShot (Güçlü Şut) Altın-Kehribar Efekt Renkleri (shadowBlur YOK)
  powerShotPrimary: '#f59e0b',
  powerShotBright: '#fde047',
  powerShotCore: '#fef08a',
  powerShotHalo: 'rgba(245, 158, 11, 0.26)',
  powerShotTrack: 'rgba(251, 191, 36, 0.18)',
  powerShotKickHalo: 'rgba(251, 191, 36, 0.42)',
  powerShotKickRing: 'rgba(254, 240, 138, 0.96)',
  powerShotBoltFill: '#ffffff',
  powerShotBoltStroke: '#451a03',

  // SuperKeeper (Süper Kalkan) Turkuaz-Zümrüt Kalkan Renkleri (shadowBlur YOK)
  superKeeperPrimary: '#10b981',
  superKeeperCyan: '#22d3ee',
  superKeeperBright: '#6ee7b7',
  superKeeperCore: '#ecfeff',
  superKeeperDeep: '#047857',
  superKeeperShieldFill: '#ffffff',
  superKeeperShieldStroke: '#064e3b',
  superKeeperBadgeBg: 'rgba(6, 26, 24, 0.88)',
  superKeeperBadgeBorder: 'rgba(45, 212, 191, 0.78)',
  superKeeperBadgeText: '#d1fae5',

  // SuperSpeed (Süper Hız) Elektrik Magenta / Parlak Pembe Renkleri (shadowBlur YOK)
  superSpeedPrimary: '#ec4899',
  superSpeedBright: '#f472b6',
  superSpeedCore: '#fdf2f8',
  superSpeedDeep: '#9d174d',
  superSpeedHalo: 'rgba(236, 72, 153, 0.28)',
  superSpeedTrack: 'rgba(244, 114, 182, 0.20)',
  superSpeedStreak: 'rgba(249, 168, 212, 0.86)',
  superSpeedArrowFill: '#ffffff',
  superSpeedArrowStroke: '#831843',

  // Santra Bariyeri Renkleri (6 saha temasında yüksek kontrast, shadowBlur YOK)
  kickoffBarrierBacking: 'rgba(5, 10, 14, 0.44)',
  kickoffLockedFill: 'rgba(6, 12, 18, 0.28)',
  kickoffLockedStroke: 'rgba(248, 250, 252, 0.76)',

  // 2 İfadeli Göz Renkleri
  eyeSclera: '#ffffff',
  eyeStroke: 'rgba(9, 18, 13, 0.62)',
  eyePupil: '#07100b',
  eyeGlint: 'rgba(255, 255, 255, 0.90)',

  dashFullLocal: '#34e073',
  dashFullLocalLight: '#82ffae',
  dashFullOther: '#eef7f1',
  dashRecharging: 'rgba(52, 224, 115, 0.48)',
  dashRechargingLight: 'rgba(130, 255, 174, 0.78)',
  dashEmpty: 'rgba(230, 248, 237, 0.18)',
  dashEmptyLight: 'rgba(14, 24, 16, 0.50)',
  dashTrackStroke: 'rgba(5, 12, 8, 0.80)',
  dashTrackStrokeLight: 'rgba(10, 20, 12, 0.95)',

  ballFill: '#f8fafc',
  ballHighlight: 'rgba(255, 255, 255, 0.88)',
  shadow: 'rgba(0, 0, 0, 0.38)',
  shadowLightSurface: 'rgba(24, 14, 6, 0.44)',
  nameText: '#eef7f1',
  nameTextLightSurface: '#ffffff',
  nameShadow: 'rgba(5, 12, 8, 0.90)',
  nameShadowLightSurface: 'rgba(16, 10, 4, 0.96)',

  // Gol Kutlama Işık ve Konfeti Renkleri (shadowBlur YOK)
  goalBannerGold: '#fde047',
  goalBannerGoldDeep: '#f59e0b',
} as const;
