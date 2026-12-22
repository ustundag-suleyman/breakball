import type {
  CosmeticId,
  EmoteType,
  FieldConfig,
  FieldType,
  MatchDurationOption,
  MatchFormat,
  MatchSettings,
  ScoreLimitOption,
  TeamColorId,
  TeamColorPreset,
  TeamId,
} from './types.js';

export const APP_VERSION = 'v0.9.8';

export const DEFAULT_SERVER_PORT = 3001;

/** Authoritative server simulation tick rate (Hz) */
export const TICK_RATE = 60;
export const FIXED_DT = 1 / TICK_RATE;
export const FIXED_DT_MS = 1000 / TICK_RATE;

/** Server-to-client snapshot broadcast rate (Hz) */
export const SNAPSHOT_RATE = 30;
/** Authoritative 60Hz ticks per periodic network snapshot */
export const SNAPSHOT_INTERVAL_TICKS = Math.max(1, Math.round(TICK_RATE / SNAPSHOT_RATE));

export const MATCH_FORMATS: readonly MatchFormat[] = ['1v1', '2v2', '3v3'] as const;

export const FORMAT_TEAM_CAPACITY: Record<MatchFormat, number> = {
  '1v1': 1,
  '2v2': 2,
  '3v3': 3,
};

export const FORMAT_MAX_PLAYERS: Record<MatchFormat, number> = {
  '1v1': 2,
  '2v2': 4,
  '3v3': 6,
};

export const MAX_SPECTATORS_PER_ROOM = 8;

export const DURATION_OPTIONS: readonly MatchDurationOption[] = [120, 180, 300] as const;
export const SCORE_LIMIT_OPTIONS: readonly ScoreLimitOption[] = [3, 5, 0] as const;

export const DEFAULT_FIELD_TYPE: FieldType = 'classic';
export const FIELD_TYPES: readonly FieldType[] = [
  'classic',
  'light_grass',
  'futsal',
  'ice',
  'desert',
  'parquet',
] as const;

export const DEFAULT_MATCH_SETTINGS: MatchSettings = {
  format: '1v1',
  durationSeconds: 180,
  scoreLimit: 3,
  fieldType: DEFAULT_FIELD_TYPE,
  superPowersEnabled: true,
};

export const DEFAULT_COSMETIC_ID: CosmeticId = 'none';
export const COSMETIC_IDS: readonly CosmeticId[] = [
  'none',
  'bandana',
  'cap',
  'glasses',
  'crown',
  'angry_brows',
  'short_hair',
  'curly_hair',
] as const;

/** Duration of post-goal celebration before resetting for kickoff (seconds) */
export const GOAL_CELEBRATION_SECONDS = 1.5;

/** Kickoff countdown before play starts or resumes after a goal (seconds) */
export const KICKOFF_COUNTDOWN_SECONDS = 3;

/** Maximum seconds post-goal kickoff lock lasts before auto-unlocking */
export const KICKOFF_LOCK_TIMEOUT_SECONDS = 10;

/** Allowed in-match character emote types */
export const EMOTE_TYPES: readonly EmoteType[] = ['laugh', 'angry', 'surprised'] as const;

/** Duration an in-match character emote remains visible (ms) */
export const EMOTE_DURATION_MS = 3_000;

export const FIELD_PRESETS: Record<MatchFormat, FieldConfig> = {
  '1v1': {
    format: '1v1',
    width: 960,
    height: 540,
    goalWidth: 176.4,
    goalDepth: 50.4,
    cornerRadius: 56,
    postRadius: 9,
    centerCircleRadius: 72,
    penaltyAreaWidth: 130,
    penaltyAreaHeight: 270,
  },
  '2v2': {
    format: '2v2',
    width: 1180,
    height: 660,
    goalWidth: 205.8,
    goalDepth: 54.6,
    cornerRadius: 68,
    postRadius: 10,
    centerCircleRadius: 88,
    penaltyAreaWidth: 160,
    penaltyAreaHeight: 330,
  },
  '3v3': {
    format: '3v3',
    width: 1400,
    height: 780,
    goalWidth: 235.2,
    goalDepth: 58.8,
    cornerRadius: 80,
    postRadius: 11,
    centerCircleRadius: 104,
    penaltyAreaWidth: 190,
    penaltyAreaHeight: 390,
  },
};

export const PHYSICS = {
  playerRadius: 19.95,
  ballRadius: 11.73,
  playerMass: 2.2,
  ballMass: 1.0,

  /** Player movement acceleration (px/s^2) */
  playerAcceleration: 1256.85,
  /** Normal movement top speed (px/s) */
  playerMaxSpeed: 188.53,
  /** Slight speed factor while holding kick ring */
  kickHoldSpeedFactor: 0.9,
  /** Per-60Hz-tick velocity damping for players */
  playerDamping: 0.9,
  /** Per-60Hz-tick velocity damping for the ball */
  ballDamping: 0.986,
  /** Maximum ball speed clamp (px/s) */
  ballMaxSpeed: 744.8,

  /** Restitution (bounciness) coefficients */
  playerPlayerRestitution: 0.55,
  playerBallRestitution: 0.78,
  ballWallRestitution: 0.82,
  ballPostRestitution: 0.88,
  ballNetRestitution: 0.25,
  playerWallRestitution: 0.2,

  /** Kick (Shoot / Pass) parameters */
  /** Max center-to-center distance between player and ball for a kick to connect */
  kickRange: 45,
  /** Base shot speed applied along (ball - player) vector (px/s) */
  kickImpulse: 471.2,
  /** Fraction of player's own velocity added to the shot */
  kickPlayerVelocityFactor: 0.25,
  /** Cooldown between kicks (ms) */
  kickCooldownMs: 280,

  /** Dash (Atılma) parameters: 3 charges, 6s recharge per charge */
  dashMaxCharges: 3,
  dashRechargeMs: 6000,
  /** Instantaneous dash burst speed (px/s) */
  dashImpulse: 347.13,
  /** Active dash burst window (ms) */
  dashDurationMs: 180,
  /** Minimum delay between consecutive dash activations (ms) */
  dashCooldownMs: 260,
  /** Speed cap during active dash burst (px/s) */
  dashMaxSpeed: 406.98,

  /** Number of collision solver sub-iterations per 60Hz tick */
  collisionIterations: 2,

  /** PowerShot (Güçlü Şut) pickup & buff parameters */
  powerShotRadius: 11.73,
  powerShotDurationMs: 10_000,
  powerShotKickMultiplier: 1.25,
  powerShotFirstSpawnMinMs: 8_000,
  powerShotFirstSpawnMaxMs: 12_000,
  powerShotRespawnMinMs: 18_000,
  powerShotRespawnMaxMs: 24_000,

  /** SuperKeeper (Süper Kaleci) goal shield pickup & buff parameters */
  superKeeperRadius: 11.73,
  superKeeperDurationMs: 5_000,
  superKeeperRestitution: 0.88,
  superKeeperFirstSpawnMinMs: 12_000,
  superKeeperFirstSpawnMaxMs: 18_000,
  superKeeperRespawnMinMs: 22_000,
  superKeeperRespawnMaxMs: 30_000,

  /** SuperSpeed (Süper Hız) pickup & buff parameters */
  superSpeedRadius: 11.73,
  superSpeedDurationMs: 5_000,
  superSpeedMultiplier: 1.15,
  superSpeedFirstSpawnMinMs: 10_000,
  superSpeedFirstSpawnMaxMs: 15_000,
  superSpeedRespawnMinMs: 20_000,
  superSpeedRespawnMaxMs: 26_000,
} as const;

export interface FormatPhysicsProfile {
  speedMultiplier: number;
  playerAcceleration: number;
  playerMaxSpeed: number;
  dashImpulse: number;
  dashMaxSpeed: number;
  kickImpulse: number;
  ballMaxSpeed: number;
  powerShotDurationMs: number;
  superKeeperDurationMs: number;
  superSpeedDurationMs: number;
  superSpeedMultiplier: number;
}

export const FORMAT_PHYSICS_OVERRIDES: Record<
  MatchFormat,
  {
    speedMultiplier: number;
    powerShotDurationMs: number;
    superKeeperDurationMs: number;
    superSpeedDurationMs: number;
    superSpeedMultiplier: number;
  }
> = {
  '1v1': {
    speedMultiplier: 1,
    powerShotDurationMs: PHYSICS.powerShotDurationMs,
    superKeeperDurationMs: PHYSICS.superKeeperDurationMs,
    superSpeedDurationMs: PHYSICS.superSpeedDurationMs,
    superSpeedMultiplier: PHYSICS.superSpeedMultiplier,
  },
  '2v2': {
    speedMultiplier: 1.05,
    powerShotDurationMs: 12_000,
    superKeeperDurationMs: 6_000,
    superSpeedDurationMs: 7_000,
    superSpeedMultiplier: 1.2,
  },
  '3v3': {
    speedMultiplier: 1.1,
    powerShotDurationMs: 15_000,
    superKeeperDurationMs: 7_000,
    superSpeedDurationMs: 10_000,
    superSpeedMultiplier: 1.25,
  },
} as const;

export function getFormatPhysics(format: MatchFormat): FormatPhysicsProfile {
  const override = FORMAT_PHYSICS_OVERRIDES[format] ?? FORMAT_PHYSICS_OVERRIDES['1v1'];
  const m = override.speedMultiplier;
  return {
    speedMultiplier: m,
    playerAcceleration: PHYSICS.playerAcceleration * m,
    playerMaxSpeed: PHYSICS.playerMaxSpeed * m,
    dashImpulse: PHYSICS.dashImpulse * m,
    dashMaxSpeed: PHYSICS.dashMaxSpeed * m,
    kickImpulse: PHYSICS.kickImpulse * m,
    ballMaxSpeed: PHYSICS.ballMaxSpeed * m,
    powerShotDurationMs: override.powerShotDurationMs,
    superKeeperDurationMs: override.superKeeperDurationMs,
    superSpeedDurationMs: override.superSpeedDurationMs,
    superSpeedMultiplier: override.superSpeedMultiplier,
  };
}

export const VALIDATION = {
  nicknameMinLength: 2,
  nicknameMaxLength: 16,
  roomNameMinLength: 2,
  roomNameMaxLength: 32,
  teamNameMinLength: 2,
  teamNameMaxLength: 18,
  roomPasswordMaxLength: 32,
  roomCodeLength: 6,
  roomCodeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  chatMaxLength: 200,
  chatHistoryLimit: 50,
} as const;

export const RATE_LIMITS = {
  /** Input packet limit per second (supports 60Hz + network jitter) */
  inputMaxPerSecond: 95,
  inputBurst: 35,
  /** Chat anti-spam limits */
  chatMaxPerWindow: 5,
  chatWindowMs: 10_000,
  chatMinIntervalMs: 600,
  /** Room & lobby management action limits */
  actionMaxPerWindow: 25,
  actionWindowMs: 10_000,
  /** Minimum interval between accepted ping:report updates per client (ms) */
  pingReportMinIntervalMs: 1_000,
  /** In-match emote anti-spam limits */
  emoteMinIntervalMs: 500,
  emoteMaxPerWindow: 8,
  emoteWindowMs: 10_000,
} as const;

export const DEFAULT_TEAM_COLOR_IDS: Record<TeamId, TeamColorId> = {
  A: 'violet',
  B: 'orange',
};

export const DEFAULT_TEAM_NAMES: Record<TeamId, string> = {
  A: 'Takım A',
  B: 'Takım B',
};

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
  {
    id: 'galatasaray',
    name: 'Galatasaray',
    primary: '#C8102E',
    secondary: '#FDB912',
    bright: '#FDE047',
    deep: '#880A1F',
    goalBg: 'rgba(200, 16, 46, 0.14)',
    goalNet: 'rgba(253, 185, 18, 0.34)',
    tint: 'rgba(200, 16, 46, 0.14)',
    border: 'rgba(253, 185, 18, 0.50)',
  },
  {
    id: 'fenerbahce',
    name: 'Fenerbahçe',
    primary: '#153E90',
    secondary: '#FFD100',
    bright: '#FFE566',
    deep: '#0B2358',
    goalBg: 'rgba(21, 62, 144, 0.16)',
    goalNet: 'rgba(255, 209, 0, 0.34)',
    tint: 'rgba(21, 62, 144, 0.16)',
    border: 'rgba(255, 209, 0, 0.50)',
  },
  {
    id: 'besiktas',
    name: 'Beşiktaş',
    primary: '#14181F',
    secondary: '#F8FAFC',
    bright: '#FFFFFF',
    deep: '#090B0F',
    goalBg: 'rgba(248, 250, 252, 0.12)',
    goalNet: 'rgba(248, 250, 252, 0.32)',
    tint: 'rgba(248, 250, 252, 0.12)',
    border: 'rgba(248, 250, 252, 0.44)',
  },
] as const;

const TEAM_COLOR_PRESET_MAP: ReadonlyMap<string, TeamColorPreset> = new Map(
  TEAM_COLOR_PRESETS.map((preset) => [preset.id, preset])
);

export function getTeamColorPreset(colorId: TeamColorId): TeamColorPreset {
  return TEAM_COLOR_PRESET_MAP.get(colorId) ?? TEAM_COLOR_PRESETS[0];
}

export const TEAM_COLORS: Record<TeamId, { name: string; primary: string; glow: string }> = {
  A: {
    name: 'Takım A',
    primary: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.35)',
  },
  B: {
    name: 'Takım B',
    primary: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.35)',
  },
};

export function getFieldConfig(format: MatchFormat): FieldConfig {
  return FIELD_PRESETS[format];
}
