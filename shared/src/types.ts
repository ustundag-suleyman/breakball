export type TeamId = 'A' | 'B';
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
  | 'amber'
  | 'galatasaray'
  | 'fenerbahce'
  | 'besiktas';

export interface TeamColorPreset {
  id: TeamColorId;
  name: string;
  primary: string;
  secondary?: string;
  bright: string;
  deep: string;
  goalBg: string;
  goalNet: string;
  tint: string;
  border: string;
}

export interface TeamConfig {
  name: string;
  colorId: TeamColorId;
}

export type RoomTeams = Record<TeamId, TeamConfig>;

export type PlayerRole = TeamId | 'spectator';
export type CosmeticId =
  | 'none'
  | 'bandana'
  | 'cap'
  | 'glasses'
  | 'crown'
  | 'angry_brows'
  | 'short_hair'
  | 'curly_hair';
export type EmoteType = 'laugh' | 'angry' | 'surprised';
export type MatchFormat = '1v1' | '2v2' | '3v3';
export type FieldType = 'classic' | 'light_grass' | 'futsal' | 'ice' | 'desert' | 'parquet';
export type MatchDurationOption = 120 | 180 | 300;
export type ScoreLimitOption = 0 | 3 | 5;
export type RoomStatus = 'waiting' | 'playing';
export type MatchPhase =
  | 'waiting'
  | 'countdown'
  | 'playing'
  | 'goal_scored'
  | 'overtime'
  | 'finished';

export interface Vec2 {
  x: number;
  y: number;
}

export interface FieldConfig {
  format: MatchFormat;
  /** Playable pitch width in world pixels (x: 0..width) */
  width: number;
  /** Playable pitch height in world pixels (y: 0..height) */
  height: number;
  /** Vertical opening size of each goal centered at height / 2 */
  goalWidth: number;
  /** Goal pocket depth extending outside x = 0 and x = width */
  goalDepth: number;
  /** Rounded inner corner radius */
  cornerRadius: number;
  /** Solid goalpost circle radius */
  postRadius: number;
  /** Center kickoff circle radius (visual reference) */
  centerCircleRadius: number;
  /** Penalty box width (visual reference) */
  penaltyAreaWidth: number;
  /** Penalty box height (visual reference) */
  penaltyAreaHeight: number;
}

export interface MatchSettings {
  format: MatchFormat;
  durationSeconds: MatchDurationOption;
  /** 0 means unlimited (Limitsiz) */
  scoreLimit: ScoreLimitOption;
  fieldType: FieldType;
  superPowersEnabled: boolean;
}

export interface PlayerInput {
  /** Monotonically increasing client sequence number */
  seq: number;
  /** Horizontal movement axis in [-1, 1] */
  moveX: number;
  /** Vertical movement axis in [-1, 1] */
  moveY: number;
  /** Kick / shoot / pass held (Space or Mouse Left) */
  kick: boolean;
  /** Dash triggered (Shift, B, or Mouse Right; rising-edge triggered on server) */
  dash: boolean;
  /** Combined dash + kick action (Mouse Middle) */
  combo?: boolean;
}

export interface PlayerLobbyState {
  id: string;
  nickname: string;
  role: PlayerRole;
  cosmetic: CosmeticId;
  isHost: boolean;
  ping: number;
  joinedAt: number;
}

export interface PlayerPhysicsState {
  id: string;
  nickname: string;
  team: TeamId;
  cosmetic: CosmeticId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  /** True while holding kick (renders kick halo ring around player) */
  kickActive: boolean;
  /** True on the tick the player struck the ball */
  kickTriggered: boolean;
  /** Remaining dash charges (0..3) */
  dashCharges: number;
  /** Recharge progress towards next charge in [0, 1] */
  dashRechargeProgress: number;
  /** True while player is in active dash burst window */
  isDashing: boolean;
  /** True on the tick the player triggered a dash */
  dashTriggered: boolean;
  /** Remaining PowerShot buff duration in seconds (0 when inactive) */
  powerShotRemaining: number;
  /** Remaining SuperSpeed buff duration in seconds (0 when inactive) */
  superSpeedRemaining: number;
  /** Active in-match character emote, or null when none */
  activeEmote: EmoteType | null;
  /** Remaining emote duration in seconds (0..3, 0 when inactive) */
  emoteRemaining: number;
}

export interface PowerShotPickupState {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface SuperKeeperPickupState {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface SuperSpeedPickupState {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastTouchedBy: string | null;
  lastTouchedTeam: TeamId | null;
}

export type GameSoundEventType =
  | 'kick'
  | 'powershot_kick'
  | 'powershot_pickup'
  | 'superkeeper_pickup'
  | 'superkeeper_block'
  | 'superspeed_pickup'
  | 'dash'
  | 'bounce_wall'
  | 'bounce_post'
  | 'bounce_net'
  | 'bounce_player'
  | 'goal'
  | 'whistle_start'
  | 'whistle_end'
  | 'countdown_tick'
  | 'overtime_start';

export interface GameSoundEvent {
  type: GameSoundEventType;
  /** Optional world coordinates for spatial/visual effects */
  x?: number;
  y?: number;
  /** Optional normalized intensity 0..1 */
  intensity?: number;
  /** Optional team associated with the event (e.g. goal) */
  team?: TeamId;
}

export interface GoalRecord {
  scoringTeam: TeamId;
  scorerId: string | null;
  scorerNickname: string | null;
  assisterId: string | null;
  assisterNickname: string | null;
  isOwnGoal: boolean;
  matchTimeSeconds: number;
  isOvertime: boolean;
}

export interface MatchSnapshot {
  tick: number;
  serverTime: number;
  phase: MatchPhase;
  /** Remaining regulation time in seconds */
  timeRemaining: number;
  /** Elapsed overtime seconds during Golden Goal */
  overtimeElapsed: number;
  /** Remaining kickoff/post-goal countdown seconds */
  countdownRemaining: number;
  /** Post-goal kickoff lock: team allowed to take kickoff, or null during open play */
  kickoffTeam: TeamId | null;
  /** Remaining seconds until post-goal kickoff lock auto-expires (0..10, 0 when unlocked) */
  kickoffLockRemaining: number;
  /** Active PowerShot pickup on the pitch, or null when none is spawned */
  powerShotPickup: PowerShotPickupState | null;
  /** Active SuperKeeper pickup on the pitch, or null when none is spawned */
  superKeeperPickup: SuperKeeperPickupState | null;
  /** Active SuperSpeed pickup on the pitch, or null when none is spawned */
  superSpeedPickup: SuperSpeedPickupState | null;
  /** Remaining SuperKeeper goal shield duration in seconds per team (0 when inactive) */
  superKeeperRemaining: {
    A: number;
    B: number;
  };
  score: {
    A: number;
    B: number;
  };
  lastGoal: GoalRecord | null;
  winner: TeamId | null;
  ball: BallState;
  players: PlayerPhysicsState[];
  events: GameSoundEvent[];
}

export interface ChatMessage {
  id: string;
  senderId: string | null;
  senderNickname: string;
  senderRole: PlayerRole | 'system';
  text: string;
  timestamp: number;
}

/** Public summary for lobby browser and /room/:code preview (NEVER contains password) */
export interface RoomSummary {
  code: string;
  name: string;
  format: MatchFormat;
  hasPassword: boolean;
  status: RoomStatus;
  /** Active players on Team A + Team B */
  playerCount: number;
  /** Format player capacity (2, 4, or 6) */
  maxPlayers: number;
  spectatorCount: number;
  hostNickname: string;
  settings: MatchSettings;
  createdAt: number;
}

/** Full room state sent to joined room members (NEVER contains password) */
export interface RoomState {
  code: string;
  name: string;
  hasPassword: boolean;
  isTraining: boolean;
  status: RoomStatus;
  hostId: string;
  settings: MatchSettings;
  teams: RoomTeams;
  field: FieldConfig;
  players: PlayerLobbyState[];
  chatHistory: ChatMessage[];
  createdAt: number;
}

export interface PlayerMatchStats {
  playerId: string;
  nickname: string;
  team: TeamId;
  goals: number;
  assists: number;
  ownGoals: number;
  isMvp: boolean;
}

export interface RematchVoteState {
  votedPlayerIds: string[];
  eligiblePlayerIds: string[];
  canRematch: boolean;
  starting: boolean;
}

export type MatchEndReason =
  | 'score_limit'
  | 'time_up'
  | 'golden_goal'
  | 'forfeit'
  | 'host_ended';

export interface MatchEndSummary {
  winner: TeamId | null;
  score: {
    A: number;
    B: number;
  };
  wasOvertime: boolean;
  durationPlayedSeconds: number;
  goals: GoalRecord[];
  reason: MatchEndReason;
  playerStats: PlayerMatchStats[];
  mvpPlayerId: string | null;
}

export type ErrorCode =
  | 'INVALID_NICKNAME'
  | 'INVALID_COSMETIC'
  | 'INVALID_ROOM_NAME'
  | 'INVALID_TEAM_NAME'
  | 'INVALID_TEAM_COLOR'
  | 'TEAM_COLOR_CONFLICT'
  | 'UNAUTHORIZED_TEAM_EDIT'
  | 'REMATCH_NOT_AVAILABLE'
  | 'INVALID_PASSWORD'
  | 'INVALID_SETTINGS'
  | 'INVALID_MESSAGE'
  | 'ROOM_NOT_FOUND'
  | 'NO_AVAILABLE_ROOM'
  | 'ROOM_FULL'
  | 'TEAM_FULL'
  | 'ALREADY_IN_ROOM'
  | 'NOT_IN_ROOM'
  | 'NOT_HOST'
  | 'MATCH_IN_PROGRESS'
  | 'MATCH_NOT_ACTIVE'
  | 'TEAMS_NOT_READY'
  | 'PLAYER_NOT_FOUND'
  | 'CANNOT_KICK_SELF'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface AckSuccess<T = Record<string, unknown>> {
  ok: true;
  data: T;
}

export interface AckError {
  ok: false;
  error: {
    code: ErrorCode;
    message: string;
  };
}

export type AckResponse<T = Record<string, unknown>> = AckSuccess<T> | AckError;
export type AckCallback<T = Record<string, unknown>> = (response: AckResponse<T>) => void;
