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
    adBoardBg: 'rgba(246, 248, 252, 0.95)',
    adBoardBorder: 'rgba(12, 26, 18, 0.72)',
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
    iceSheen: 'rgba(186, 230, 253, 0.05)',
    iceCreaseTint: 'rgba(56, 189, 248, 0.09)',
  },
};

export function getFieldTheme(fieldType?: FieldType): FieldTheme {
  return FIELD_THEMES[fieldType ?? DEFAULT_FIELD_TYPE] ?? FIELD_THEMES.classic;
}

export const ARENA_PALETTE = {
  localRing: '#34e073',
  localRingStroke: '#00B444',

  // Daha Belirgin Sıkı Space Vuruş Halkası (shadowBlur YOK)
  kickHaloLocal: 'rgba(52, 224, 115, 0.36)',
  kickRingLocal: 'rgba(110, 252, 160, 0.94)',
  kickInnerEdgeLocal: 'rgba(255, 255, 255, 0.72)',
  kickHaloOther: 'rgba(238, 247, 241, 0.28)',
  kickRingOther: 'rgba(248, 250, 252, 0.84)',
  kickShockwave: '#34e073',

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

  // SuperKeeper (Süper Kaleci) Turkuaz-Zümrüt Kalkan Renkleri (shadowBlur YOK)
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

  // Santra Bariyeri Renkleri (3 saha temasında yüksek kontrast, shadowBlur YOK)
  kickoffBarrierBacking: 'rgba(5, 10, 14, 0.44)',
  kickoffLockedFill: 'rgba(6, 12, 18, 0.28)',
  kickoffLockedStroke: 'rgba(248, 250, 252, 0.76)',

  // 2 İfadeli Göz Renkleri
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

  // Kale Arkası GOOOL Stadyum LED Panosu Renkleri (shadowBlur YOK)
  goalBannerBgTop: 'rgba(8, 13, 22, 0.95)',
  goalBannerBgBottom: 'rgba(13, 20, 32, 0.94)',
  goalBannerOuterStroke: 'rgba(4, 7, 12, 0.92)',
  goalBannerTextStroke: 'rgba(5, 9, 16, 0.92)',
  goalBannerGold: '#fde047',
  goalBannerGoldDeep: '#f59e0b',
} as const;
