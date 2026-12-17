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
