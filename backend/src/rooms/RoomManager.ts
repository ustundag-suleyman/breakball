import { randomBytes, randomUUID } from 'node:crypto';
import {
  DEFAULT_COSMETIC_ID,
  DEFAULT_FIELD_TYPE,
  DEFAULT_MATCH_SETTINGS,
  DEFAULT_TEAM_COLOR_IDS,
  DEFAULT_TEAM_NAMES,
  FIXED_DT,
  FIXED_DT_MS,
  FORMAT_MAX_PLAYERS,
  FORMAT_TEAM_CAPACITY,
  MAX_SPECTATORS_PER_ROOM,
  SNAPSHOT_INTERVAL_TICKS,
  VALIDATION,
  getFieldConfig,
  getTeamColorPreset,
  isValidCosmeticId,
  isValidEmoteType,
  isValidMatchFormat,
  isValidTeamColorId,
  normalizeRoomCode,
  validateChatMessage,
  validateMatchSettings,
  validateNickname,
  validateRoomName,
  validateRoomPassword,
  validateTeamName,
  type AckResponse,
  type ChatMessage,
  type CosmeticId,
  type CreateRoomPayload,
  type ErrorCode,
  type FieldConfig,
  type FieldType,
  type GameSoundEvent,
  type JoinRoomPayload,
  type MatchEndSummary,
  type MatchPhase,
  type MatchSettings,
  type MatchSnapshot,
  type PlayerInput,
  type PlayerLobbyState,
  type PlayerRole,
  type QuickMatchPayload,
  type RematchVoteState,
  type RoomState,
  type RoomStatus,
  type RoomSummary,
  type RoomTeams,
  type StartTrainingPayload,
  type TeamId,
  type UpdateSettingsPayload,
  type UpdateTeamPayload,
} from '@breakball/shared';
import { PhysicsEngine, type MatchParticipant } from '../physics/PhysicsEngine.js';
import {
  hashRoomPassword,
  verifyRoomPassword,
  type PasswordHash,
} from '../security/password.js';
import { ClientRateLimiter } from '../security/rateLimiter.js';

export interface MatchSnapshotEmitOptions {
  volatile?: boolean;
}

export interface RoomManagerHooks {
  onRoomsChanged?: (rooms: RoomSummary[]) => void;
  onRoomStateChanged?: (roomCode: string, state: RoomState) => void;
  onChatMessage?: (roomCode: string, message: ChatMessage) => void;
  onPlayerKicked?: (playerId: string, roomCode: string, reason: string) => void;
  onMatchStarted?: (
    roomCode: string,
    payload: { field: FieldConfig; settings: MatchSettings; snapshot: MatchSnapshot }
  ) => void;
  onMatchSnapshot?: (
    roomCode: string,
    snapshot: MatchSnapshot,
    options?: MatchSnapshotEmitOptions
  ) => void;
  onMatchEnded?: (roomCode: string, summary: MatchEndSummary) => void;
  onRematchUpdated?: (roomCode: string, state: RematchVoteState) => void;
}

function round1(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Produces a schema-identical network copy of a MatchSnapshot with quantized decimals
 * without mutating PhysicsEngine's internal full-precision state.
 */
export function compactSnapshotForNetwork(snapshot: MatchSnapshot): MatchSnapshot {
  return {
    tick: snapshot.tick,
    serverTime: snapshot.serverTime,
    phase: snapshot.phase,
    timeRemaining: round2(snapshot.timeRemaining),
    overtimeElapsed: round2(snapshot.overtimeElapsed),
    countdownRemaining: round2(snapshot.countdownRemaining),
    kickoffTeam: snapshot.kickoffTeam,
    kickoffLockRemaining: round2(snapshot.kickoffLockRemaining),
    powerShotPickup: snapshot.powerShotPickup
      ? {
          id: snapshot.powerShotPickup.id,
          x: round1(snapshot.powerShotPickup.x),
          y: round1(snapshot.powerShotPickup.y),
          radius: round2(snapshot.powerShotPickup.radius),
        }
      : null,
    superKeeperPickup: snapshot.superKeeperPickup
      ? {
          id: snapshot.superKeeperPickup.id,
          x: round1(snapshot.superKeeperPickup.x),
          y: round1(snapshot.superKeeperPickup.y),
          radius: round2(snapshot.superKeeperPickup.radius),
        }
      : null,
    superSpeedPickup: snapshot.superSpeedPickup
      ? {
          id: snapshot.superSpeedPickup.id,
          x: round1(snapshot.superSpeedPickup.x),
          y: round1(snapshot.superSpeedPickup.y),
          radius: round2(snapshot.superSpeedPickup.radius),
        }
      : null,
    superKeeperRemaining: {
      A: round2(snapshot.superKeeperRemaining.A),
      B: round2(snapshot.superKeeperRemaining.B),
    },
    score: {
      A: snapshot.score.A,
      B: snapshot.score.B,
    },
    lastGoal: snapshot.lastGoal ? { ...snapshot.lastGoal } : null,
    winner: snapshot.winner,
    ball: {
      x: round1(snapshot.ball.x),
      y: round1(snapshot.ball.y),
      vx: round1(snapshot.ball.vx),
      vy: round1(snapshot.ball.vy),
      lastTouchedBy: snapshot.ball.lastTouchedBy,
      lastTouchedTeam: snapshot.ball.lastTouchedTeam,
    },
    players: snapshot.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      team: p.team,
      cosmetic: p.cosmetic,
      x: round1(p.x),
      y: round1(p.y),
      vx: round1(p.vx),
      vy: round1(p.vy),
      facingX: round2(p.facingX),
      facingY: round2(p.facingY),
      kickActive: p.kickActive,
      kickTriggered: p.kickTriggered,
      dashCharges: p.dashCharges,
      dashRechargeProgress: round2(p.dashRechargeProgress),
      isDashing: p.isDashing,
      dashTriggered: p.dashTriggered,
      powerShotRemaining: round2(p.powerShotRemaining),
      superSpeedRemaining: round2(p.superSpeedRemaining),
      activeEmote: p.activeEmote,
      emoteRemaining: round2(p.emoteRemaining),
    })),
    events: snapshot.events.map((ev) => ({
      ...ev,
      ...(ev.x !== undefined ? { x: round1(ev.x) } : {}),
      ...(ev.y !== undefined ? { y: round1(ev.y) } : {}),
      ...(ev.intensity !== undefined ? { intensity: round2(ev.intensity) } : {}),
    })),
  };
}

export interface RoomManagerOptions {
  hooks?: RoomManagerHooks;
  /** Disable real wall-clock timers in deterministic unit tests */
  enableGameLoop?: boolean;
  /** Optional shared client rate limiter (defaults to internal instance) */
  rateLimiter?: ClientRateLimiter;
}

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  classic: 'Klasik Çim',
  light_grass: 'Açık Çim',
  futsal: 'Salon Futsal',
  ice: 'Buz Arenası',
  desert: 'Çöl Arenası',
  parquet: 'Parke Saha',
};

interface InternalRoom {
  code: string;
  name: string;
  passwordHash: PasswordHash | null;
  isTrainingRoom: boolean;
  activeMatchIsTraining: boolean;
  status: RoomStatus;
  hostId: string;
  settings: MatchSettings;
  teams: RoomTeams;
  players: Map<string, PlayerLobbyState>;
  chatHistory: ChatMessage[];
  createdAt: number;
  createdSeq: number;
  engine: PhysicsEngine | null;
  rematchVotes: Set<string>;
  loopTimer: ReturnType<typeof setInterval> | null;
  lastLoopTimestamp: number;
  accumulatorMs: number;
  ticksSinceBroadcast: number;
  lastBroadcastPhase: MatchPhase | null;
  lastBroadcastScore: { A: number; B: number } | null;
  lastBroadcastKickoffTeam: TeamId | null;
  lastBroadcastPowerShotPickupId: number | null;
  lastBroadcastSuperKeeperPickupId: number | null;
  lastBroadcastSuperSpeedPickupId: number | null;
  lastBroadcastSuperKeeperActive: { A: boolean; B: boolean } | null;
  lastBroadcastSuperSpeedActive: string | null;
  lastBroadcastEmotes: string | null;
  pendingEmoteBroadcast: boolean;
  pendingEvents: GameSoundEvent[];
  pendingKickTriggered: Set<string>;
  pendingDashTriggered: Set<string>;
}

function fail<T>(code: ErrorCode, message: string): AckResponse<T> {
  return { ok: false, error: { code, message } };
}

function ok<T>(data: T): AckResponse<T> {
  return { ok: true, data };
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly playerToRoom = new Map<string, string>();
  private readonly hooks: RoomManagerHooks;
  private readonly enableGameLoop: boolean;
  private readonly rateLimiter: ClientRateLimiter;
  private joinSequence = 0;
  private roomSequence = 0;

  constructor(options: RoomManagerOptions = {}) {
    this.hooks = options.hooks ?? {};
    this.enableGameLoop = options.enableGameLoop ?? true;
    this.rateLimiter = options.rateLimiter ?? new ClientRateLimiter();
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public listRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isTrainingRoom) continue;
      list.push(this.toRoomSummary(room));
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  public getRoomSummary(rawCode: string): RoomSummary | null {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    return room ? this.toRoomSummary(room) : null;
  }

  public getRoomState(rawCode: string): RoomState | null {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    return room ? this.toRoomState(room) : null;
  }

  public getPlayerRoomCode(playerId: string): string | null {
    return this.playerToRoom.get(playerId) ?? null;
  }

  public createRoom(
    playerId: string,
    nicknameInput: string,
    payload: CreateRoomPayload
  ): AckResponse<{ room: RoomState; playerId: string }> {
    const nickCheck = validateNickname(nicknameInput);
    if (!nickCheck.valid) {
      return fail('INVALID_NICKNAME', nickCheck.error ?? 'Geçersiz kullanıcı adı.');
    }

    const nameCheck = validateRoomName(payload.name);
    if (!nameCheck.valid) {
      return fail('INVALID_ROOM_NAME', nameCheck.error ?? 'Geçersiz oda adı.');
    }

    const passwordCheck = validateRoomPassword(payload.password);
    if (!passwordCheck.valid) {
      return fail('INVALID_PASSWORD', passwordCheck.error ?? 'Geçersiz oda şifresi.');
    }

    const settingsCheck = validateMatchSettings(
      {
        format: payload.format,
        durationSeconds: payload.durationSeconds,
        scoreLimit: payload.scoreLimit,
        fieldType: payload.fieldType,
        superPowersEnabled: payload.superPowersEnabled,
      },
      DEFAULT_MATCH_SETTINGS
    );
    if (!settingsCheck.valid) {
      return fail('INVALID_SETTINGS', settingsCheck.error ?? 'Geçersiz maç ayarları.');
    }

    // Leave any previous room cleanly before creating a new one
    if (this.playerToRoom.has(playerId)) {
      this.leaveRoom(playerId);
    }

    const code = this.generateUniqueRoomCode();
    const now = Date.now();
    const hostPlayer: PlayerLobbyState = {
      id: playerId,
      nickname: nickCheck.value,
      role: 'A',
      cosmetic: this.resolveCosmetic(payload.cosmetic),
      isHost: true,
      ping: 0,
      joinedAt: ++this.joinSequence,
    };

    const room: InternalRoom = {
      code,
      name: nameCheck.value,
      passwordHash: passwordCheck.value ? hashRoomPassword(passwordCheck.value) : null,
      isTrainingRoom: false,
      activeMatchIsTraining: false,
      status: 'waiting',
      hostId: playerId,
      settings: settingsCheck.value,
      teams: this.createDefaultTeams(),
      players: new Map([[playerId, hostPlayer]]),
      chatHistory: [],
      createdAt: now,
      createdSeq: ++this.roomSequence,
      engine: null,
      rematchVotes: new Set(),
      loopTimer: null,
      lastLoopTimestamp: 0,
      accumulatorMs: 0,
      ticksSinceBroadcast: 0,
      lastBroadcastPhase: null,
      lastBroadcastScore: null,
      lastBroadcastKickoffTeam: null,
      lastBroadcastPowerShotPickupId: null,
      lastBroadcastSuperKeeperPickupId: null,
      lastBroadcastSuperSpeedPickupId: null,
      lastBroadcastSuperKeeperActive: null,
      lastBroadcastSuperSpeedActive: null,
      lastBroadcastEmotes: null,
      pendingEmoteBroadcast: false,
      pendingEvents: [],
      pendingKickTriggered: new Set(),
      pendingDashTriggered: new Set(),
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(playerId, code);

    this.pushSystemMessage(room, `${hostPlayer.nickname} odayı oluşturdu.`);
    this.emitRoomsChanged();

    return ok({ room: this.toRoomState(room), playerId });
  }

  public joinRoom(
    playerId: string,
    nicknameInput: string,
    payload: JoinRoomPayload
  ): AckResponse<{ room: RoomState; playerId: string; snapshot?: MatchSnapshot }> {
    const nickCheck = validateNickname(nicknameInput);
    if (!nickCheck.valid) {
      return fail('INVALID_NICKNAME', nickCheck.error ?? 'Geçersiz kullanıcı adı.');
    }

    const code = normalizeRoomCode(payload.code);
    const room = this.rooms.get(code);
    if (!room) {
      return fail('ROOM_NOT_FOUND', 'Oda bulunamadı.');
    }

    // Idempotent re-join if already in the same room
    if (room.players.has(playerId)) {
      return ok({
        room: this.toRoomState(room),
        playerId,
        snapshot: room.engine ? compactSnapshotForNetwork(room.engine.getSnapshot()) : undefined,
      });
    }

    // Verify room password strictly on the server before mutating any state
    if (room.passwordHash) {
      const validPassword = verifyRoomPassword(payload.password, room.passwordHash);
      if (!validPassword) {
        return fail('INVALID_PASSWORD', 'Oda şifresi hatalı.');
      }
    }

    const assignedRole = this.pickJoinRole(room);
    if (!assignedRole) {
      return fail('ROOM_FULL', 'Oda kapasitesi dolu.');
    }

    // Leave any other room the player was previously in
    if (this.playerToRoom.has(playerId)) {
      this.leaveRoom(playerId);
    }

    const player: PlayerLobbyState = {
      id: playerId,
      nickname: nickCheck.value,
      role: assignedRole,
      cosmetic: this.resolveCosmetic(payload.cosmetic),
      isHost: false,
      ping: 0,
      joinedAt: ++this.joinSequence,
    };

    room.players.set(playerId, player);
    this.playerToRoom.set(playerId, code);

    this.pushSystemMessage(room, `${player.nickname} odaya katıldı.`);
    this.emitRoomStateChanged(room);
    this.emitRoomsChanged();

    return ok({
      room: this.toRoomState(room),
      playerId,
      snapshot: room.engine ? compactSnapshotForNetwork(room.engine.getSnapshot()) : undefined,
    });
  }

  public quickMatch(
    playerId: string,
    nicknameInput: string,
    payload: QuickMatchPayload
  ): AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }> {
    if (this.playerToRoom.has(playerId)) {
      return fail('ALREADY_IN_ROOM', 'Zaten bir odadasınız.');
    }

    const nickCheck = validateNickname(nicknameInput);
    if (!nickCheck.valid) {
      return fail('INVALID_NICKNAME', nickCheck.error ?? 'Geçersiz kullanıcı adı.');
    }

    const format = payload?.format;
    if (!isValidMatchFormat(format)) {
      return fail('INVALID_SETTINGS', 'Geçersiz maç formatı.');
    }

    const maxPlayers = FORMAT_MAX_PLAYERS[format];
    const candidates: Array<{ room: InternalRoom; activePlayerCount: number }> = [];

    for (const room of this.rooms.values()) {
      if (room.status !== 'waiting') continue;
      if (room.passwordHash !== null) continue;
      if (room.isTrainingRoom || room.activeMatchIsTraining) continue;
      if (room.settings.format !== format) continue;

      const activePlayerCount = this.countRole(room, 'A') + this.countRole(room, 'B');
      if (activePlayerCount >= maxPlayers) continue;

      candidates.push({ room, activePlayerCount });
    }

    if (candidates.length === 0) {
      return fail('NO_AVAILABLE_ROOM', `${format} için uygun oda bulunamadı.`);
    }

    candidates.sort((a, b) => {
      if (b.activePlayerCount !== a.activePlayerCount) {
        return b.activePlayerCount - a.activePlayerCount;
      }
      if (a.room.createdAt !== b.room.createdAt) {
        return a.room.createdAt - b.room.createdAt;
      }
      return a.room.createdSeq - b.room.createdSeq;
    });

    const targetRoom = candidates[0].room;
    const joined = this.joinRoom(playerId, nickCheck.value, {
      code: targetRoom.code,
      cosmetic: payload?.cosmetic,
    });
    if (!joined.ok) {
      return joined;
    }

    return ok({
      room: joined.data.room,
      playerId: joined.data.playerId,
      matchedExisting: true,
    });
  }

  public startTraining(
    playerId: string,
    nicknameInput: string,
    payload: Partial<StartTrainingPayload> = {}
  ): AckResponse<{ room: RoomState; playerId: string }> {
    const nickCheck = validateNickname(nicknameInput);
    if (!nickCheck.valid) {
      return fail('INVALID_NICKNAME', nickCheck.error ?? 'Geçersiz kullanıcı adı.');
    }

    const trainingFallback: MatchSettings = {
      format: '1v1',
      durationSeconds: 300,
      scoreLimit: 0,
      fieldType: DEFAULT_FIELD_TYPE,
      superPowersEnabled: DEFAULT_MATCH_SETTINGS.superPowersEnabled,
    };
    const settingsCheck = validateMatchSettings(
      {
        format: payload?.format,
        fieldType: payload?.fieldType,
        superPowersEnabled: payload?.superPowersEnabled,
      },
      trainingFallback
    );
    if (!settingsCheck.valid) {
      return fail('INVALID_SETTINGS', settingsCheck.error ?? 'Geçersiz maç ayarları.');
    }

    // Leave any previous room cleanly before creating a solo training lobby
    if (this.playerToRoom.has(playerId)) {
      this.leaveRoom(playerId);
    }

    const code = this.generateUniqueRoomCode();
    const now = Date.now();
    const hostPlayer: PlayerLobbyState = {
      id: playerId,
      nickname: nickCheck.value,
      role: 'A',
      cosmetic: this.resolveCosmetic(payload?.cosmetic),
      isHost: true,
      ping: 0,
      joinedAt: ++this.joinSequence,
    };

    const room: InternalRoom = {
      code,
      name: 'Antrenman',
      passwordHash: null,
      isTrainingRoom: true,
      activeMatchIsTraining: false,
      status: 'waiting',
      hostId: playerId,
      settings: settingsCheck.value,
      teams: this.createDefaultTeams(),
      players: new Map([[playerId, hostPlayer]]),
      chatHistory: [],
      createdAt: now,
      createdSeq: ++this.roomSequence,
      engine: null,
      rematchVotes: new Set(),
      loopTimer: null,
      lastLoopTimestamp: 0,
      accumulatorMs: 0,
      ticksSinceBroadcast: 0,
      lastBroadcastPhase: null,
      lastBroadcastScore: null,
      lastBroadcastKickoffTeam: null,
      lastBroadcastPowerShotPickupId: null,
      lastBroadcastSuperKeeperPickupId: null,
      lastBroadcastSuperSpeedPickupId: null,
      lastBroadcastSuperKeeperActive: null,
      lastBroadcastSuperSpeedActive: null,
      lastBroadcastEmotes: null,
      pendingEmoteBroadcast: false,
      pendingEvents: [],
      pendingKickTriggered: new Set(),
      pendingDashTriggered: new Set(),
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(playerId, code);

    this.pushSystemMessage(room, `${hostPlayer.nickname} antrenman lobisini oluşturdu.`);

    return ok({
      room: this.toRoomState(room),
      playerId,
    });
  }

  public leaveRoom(playerId: string): { left: boolean; roomCode: string | null; roomDeleted: boolean } {
    const code = this.playerToRoom.get(playerId);
    if (!code) {
      return { left: false, roomCode: null, roomDeleted: false };
    }

    this.playerToRoom.delete(playerId);
    const room = this.rooms.get(code);
    if (!room) {
      return { left: false, roomCode: code, roomDeleted: false };
    }

    const leavingPlayer = room.players.get(playerId);
    const wasFinishedBeforeRemoval =
      room.status === 'playing' && room.engine?.isFinished() === true;

    room.players.delete(playerId);
    room.rematchVotes.delete(playerId);

    if (room.engine) {
      room.engine.removePlayer(playerId);
    }

    // Auto-delete empty rooms immediately
    if (room.players.size === 0) {
      this.stopMatchLoop(room);
      this.rooms.delete(code);
      this.emitRoomsChanged();
      return { left: true, roomCode: code, roomDeleted: true };
    }

    if (leavingPlayer) {
      this.pushSystemMessage(room, `${leavingPlayer.nickname} odadan ayrıldı.`);
    }

    // Auto-transfer host to next earliest-joined participant if host left
    if (room.hostId === playerId) {
      const nextHost = this.findNextHost(room);
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.isHost = true;
        this.pushSystemMessage(room, `${nextHost.nickname} yeni oda yöneticisi oldu.`);
      }
    }

    if (wasFinishedBeforeRemoval) {
      const rematchStarted = this.handleRematchAfterRemoval(room);
      if (!rematchStarted) {
        this.emitRoomStateChanged(room);
        this.emitRoomsChanged();
      }
    } else {
      // If an active match now has an empty team, conclude via forfeit
      this.checkForfeitAfterRemoval(room);
      this.emitRoomStateChanged(room);
      this.emitRoomsChanged();
    }

    return { left: true, roomCode: code, roomDeleted: false };
  }

  public switchRole(playerId: string, role: PlayerRole): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken takım değiştirilemez.');
    }

    const player = room.players.get(playerId);
    if (!player) {
      return fail('PLAYER_NOT_FOUND', 'Oyuncu bulunamadı.');
    }

    return this.applyRoleChange(room, player, role);
  }

  public assignRole(
    hostId: string,
    targetPlayerId: string,
    role: PlayerRole
  ): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Bu işlem yalnızca oda yöneticisi tarafından yapılabilir.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken oyuncu takımı değiştirilemez.');
    }

    const target = room.players.get(targetPlayerId);
    if (!target) {
      return fail('PLAYER_NOT_FOUND', 'Hedef oyuncu odada bulunamadı.');
    }

    return this.applyRoleChange(room, target, role);
  }

  public updateSettings(
    hostId: string,
    payload: UpdateSettingsPayload
  ): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Ayarları yalnızca oda yöneticisi güncelleyebilir.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken ayarlar değiştirilemez.');
    }

    let nextName = room.name;
    if (payload.name !== undefined) {
      const nameCheck = validateRoomName(payload.name);
      if (!nameCheck.valid) {
        return fail('INVALID_ROOM_NAME', nameCheck.error ?? 'Geçersiz oda adı.');
      }
      nextName = nameCheck.value;
    }

    const prevFieldType = room.settings.fieldType;
    const prevSuperPowersEnabled = room.settings.superPowersEnabled;
    const settingsCheck = validateMatchSettings(
      {
        format: payload.format,
        durationSeconds: payload.durationSeconds,
        scoreLimit: payload.scoreLimit,
        fieldType: payload.fieldType,
        superPowersEnabled: payload.superPowersEnabled,
      },
      room.settings
    );
    if (!settingsCheck.valid) {
      return fail('INVALID_SETTINGS', settingsCheck.error ?? 'Geçersiz maç ayarları.');
    }

    room.name = nextName;
    room.settings = settingsCheck.value;

    // Enforce team capacity limits if format was reduced (e.g. 3v3 -> 1v1)
    this.enforceTeamCapacities(room);

    if (room.settings.fieldType !== prevFieldType) {
      this.pushSystemMessage(
        room,
        `Saha tipi ${FIELD_TYPE_LABELS[room.settings.fieldType]} olarak değiştirildi.`
      );
    }
    if (room.settings.superPowersEnabled !== prevSuperPowersEnabled) {
      this.pushSystemMessage(
        room,
        `Süper Güçler: ${room.settings.superPowersEnabled ? 'Aktif' : 'Pasif'}`
      );
    }

    this.emitRoomStateChanged(room);
    this.emitRoomsChanged();

    return ok({ ok: true });
  }

  public updateTeam(
    playerId: string,
    payload: UpdateTeamPayload
  ): AckResponse<{ teams: RoomTeams }> {
    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    const player = room.players.get(playerId);
    if (!player) {
      return fail('PLAYER_NOT_FOUND', 'Oyuncu bulunamadı.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken takım bilgileri değiştirilemez.');
    }

    const team = payload?.team;
    if (team !== 'A' && team !== 'B') {
      return fail('INVALID_SETTINGS', 'Geçersiz takım.');
    }

    const isHost = room.hostId === playerId;
    if (!isHost && player.role !== team) {
      return fail(
        'UNAUTHORIZED_TEAM_EDIT',
        'Yalnızca kendi takımınızı veya oda yöneticisi olarak takımları düzenleyebilirsiniz.'
      );
    }

    const currentTeam = room.teams[team];
    const otherTeam: TeamId = team === 'A' ? 'B' : 'A';

    let nextName = currentTeam.name;
    if (payload.name !== undefined) {
      const nameCheck = validateTeamName(payload.name);
      if (!nameCheck.valid) {
        return fail('INVALID_TEAM_NAME', nameCheck.error ?? 'Geçersiz takım adı.');
      }
      nextName = nameCheck.value;
    }

    let nextColorId = currentTeam.colorId;
    if (payload.colorId !== undefined) {
      if (!isValidTeamColorId(payload.colorId)) {
        return fail('INVALID_TEAM_COLOR', 'Geçersiz takım rengi.');
      }
      if (room.teams[otherTeam].colorId === payload.colorId) {
        return fail(
          'TEAM_COLOR_CONFLICT',
          'Bu renk diğer takım tarafından seçili. Lütfen farklı bir renk seçin.'
        );
      }
      nextColorId = payload.colorId;
    }

    const nameChanged = nextName !== currentTeam.name;
    const colorChanged = nextColorId !== currentTeam.colorId;

    if (nameChanged || colorChanged) {
      const previousName = currentTeam.name;
      currentTeam.name = nextName;
      currentTeam.colorId = nextColorId;

      const colorPreset = getTeamColorPreset(nextColorId);
      if (nameChanged && colorChanged) {
        this.pushSystemMessage(
          room,
          `${previousName} adı "${nextName}", rengi ${colorPreset.name} olarak güncellendi.`
        );
      } else if (nameChanged) {
        this.pushSystemMessage(room, `${previousName} adı "${nextName}" olarak güncellendi.`);
      } else {
        this.pushSystemMessage(room, `${nextName} rengi ${colorPreset.name} olarak değiştirildi.`);
      }

      this.emitRoomStateChanged(room);
    }

    return ok({ teams: this.cloneTeams(room.teams) });
  }

  public kickPlayer(hostId: string, targetPlayerId: string): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Oyuncu çıkarma yetkisi yalnızca oda yöneticisindedir.');
    }
    if (hostId === targetPlayerId) {
      return fail('CANNOT_KICK_SELF', 'Kendinizi odadan çıkaramazsınız.');
    }

    const target = room.players.get(targetPlayerId);
    if (!target) {
      return fail('PLAYER_NOT_FOUND', 'Hedef oyuncu odada bulunamadı.');
    }

    const wasFinishedBeforeRemoval =
      room.status === 'playing' && room.engine?.isFinished() === true;

    room.players.delete(targetPlayerId);
    room.rematchVotes.delete(targetPlayerId);
    this.playerToRoom.delete(targetPlayerId);

    if (room.engine) {
      room.engine.removePlayer(targetPlayerId);
    }

    const reason = 'Oda yöneticisi tarafından odadan çıkarıldınız.';
    this.pushSystemMessage(room, `${target.nickname} odadan çıkarıldı.`);
    this.hooks.onPlayerKicked?.(targetPlayerId, room.code, reason);

    if (wasFinishedBeforeRemoval) {
      const rematchStarted = this.handleRematchAfterRemoval(room);
      if (!rematchStarted) {
        this.emitRoomStateChanged(room);
        this.emitRoomsChanged();
      }
    } else {
      this.checkForfeitAfterRemoval(room);
      this.emitRoomStateChanged(room);
      this.emitRoomsChanged();
    }

    return ok({ ok: true });
  }

  public startMatch(hostId: string): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Maçı yalnızca oda yöneticisi başlatabilir.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç zaten devam ediyor.');
    }

    const teamA = this.getPlayersByRole(room, 'A');
    const teamB = this.getPlayersByRole(room, 'B');
    if (teamA.length === 0 || teamB.length === 0) {
      return fail('TEAMS_NOT_READY', 'Maçın başlaması için her iki takımda en az 1 oyuncu olmalıdır.');
    }

    this.launchMatch(room, { training: false });
    return ok({ ok: true });
  }

  public startTrainingMatch(hostId: string): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Antrenmanı yalnızca oda yöneticisi başlatabilir.');
    }
    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç zaten devam ediyor.');
    }

    const teamA = this.getPlayersByRole(room, 'A');
    const teamB = this.getPlayersByRole(room, 'B');
    if (teamA.length + teamB.length === 0) {
      return fail('TEAMS_NOT_READY', 'Antrenman için en az 1 oyuncu bir takımda olmalıdır.');
    }

    this.launchMatch(room, { training: true });
    return ok({ ok: true });
  }

  public voteRematch(playerId: string): AckResponse<{ rematch: RematchVoteState }> {
    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }

    const player = room.players.get(playerId);
    if (!player) {
      return fail('PLAYER_NOT_FOUND', 'Oyuncu bulunamadı.');
    }

    if (room.status !== 'playing' || !room.engine || !room.engine.isFinished()) {
      return fail(
        'REMATCH_NOT_AVAILABLE',
        'Rövanş oylaması yalnızca bitmiş bir maçtan sonra yapılabilir.'
      );
    }

    if (player.role !== 'A' && player.role !== 'B') {
      return fail('REMATCH_NOT_AVAILABLE', 'İzleyiciler rövanş oylamasına katılamaz.');
    }

    const countA = this.countRole(room, 'A');
    const countB = this.countRole(room, 'B');
    if (room.activeMatchIsTraining) {
      if (countA + countB === 0) {
        return fail('REMATCH_NOT_AVAILABLE', 'Rövanş için en az 1 oyuncu bir takımda olmalıdır.');
      }
    } else if (countA === 0 || countB === 0) {
      return fail(
        'REMATCH_NOT_AVAILABLE',
        'Rövanş için her iki takımda en az 1 oyuncu olmalıdır.'
      );
    }

    room.rematchVotes.add(playerId);
    const rematchState = this.buildRematchState(room);

    if (this.isRematchUnanimous(rematchState)) {
      const startingState: RematchVoteState = { ...rematchState, starting: true };
      this.hooks.onRematchUpdated?.(room.code, startingState);
      this.launchMatch(room, { training: room.activeMatchIsTraining });
      return ok({ rematch: startingState });
    }

    this.hooks.onRematchUpdated?.(room.code, rematchState);
    return ok({ rematch: rematchState });
  }

  public returnToLobby(hostId: string): AckResponse<{ ok: true }> {
    const room = this.getPlayerRoom(hostId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }
    if (room.hostId !== hostId) {
      return fail('NOT_HOST', 'Lobiye dönüşü yalnızca oda yöneticisi başlatabilir.');
    }
    if (room.status !== 'playing') {
      return fail('MATCH_NOT_ACTIVE', 'Aktif veya bitmiş bir maç bulunmuyor.');
    }

    this.stopMatchLoop(room);
    room.engine = null;
    room.status = 'waiting';
    room.activeMatchIsTraining = false;
    room.rematchVotes.clear();
    room.ticksSinceBroadcast = 0;
    room.lastBroadcastPhase = null;
    room.lastBroadcastScore = null;
    room.lastBroadcastKickoffTeam = null;
    room.lastBroadcastPowerShotPickupId = null;
    room.lastBroadcastSuperKeeperPickupId = null;
    room.lastBroadcastSuperSpeedPickupId = null;
    room.lastBroadcastSuperKeeperActive = null;
    room.lastBroadcastSuperSpeedActive = null;
    room.lastBroadcastEmotes = null;
    room.pendingEmoteBroadcast = false;
    room.pendingEvents.length = 0;
    room.pendingKickTriggered.clear();
    room.pendingDashTriggered.clear();

    this.pushSystemMessage(room, 'Maç sona erdi, lobiye dönüldü.');
    this.emitRoomStateChanged(room);
    this.emitRoomsChanged();

    return ok({ ok: true });
  }

  public handlePlayerInput(playerId: string, input: PlayerInput): void {
    const room = this.getPlayerRoom(playerId);
    if (!room || room.status !== 'playing' || !room.engine) return;
    room.engine.setPlayerInput(playerId, input);
  }

  public handleEmote(playerId: string, emote: unknown, nowMs = Date.now()): boolean {
    if (!isValidEmoteType(emote)) {
      return false;
    }

    const room = this.getPlayerRoom(playerId);
    if (!room || room.status !== 'playing' || !room.engine || room.engine.isFinished()) {
      return false;
    }

    const player = room.players.get(playerId);
    if (!player || (player.role !== 'A' && player.role !== 'B')) {
      return false;
    }

    if (!this.rateLimiter.allowEmote(playerId, nowMs)) {
      return false;
    }

    const triggered = room.engine.triggerPlayerEmote(playerId, emote);
    if (!triggered) {
      return false;
    }

    room.pendingEmoteBroadcast = true;
    return true;
  }

  public sendChatMessage(playerId: string, rawText: string): AckResponse<{ message: ChatMessage }> {
    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return fail('NOT_IN_ROOM', 'Sohbet için bir odada olmalısınız.');
    }

    const player = room.players.get(playerId);
    if (!player) {
      return fail('PLAYER_NOT_FOUND', 'Oyuncu bulunamadı.');
    }

    const msgCheck = validateChatMessage(rawText);
    if (!msgCheck.valid) {
      return fail('INVALID_MESSAGE', msgCheck.error ?? 'Geçersiz mesaj.');
    }

    const message: ChatMessage = {
      id: randomUUID(),
      senderId: player.id,
      senderNickname: player.nickname,
      senderRole: player.role,
      text: msgCheck.value,
      timestamp: Date.now(),
    };

    room.chatHistory.push(message);
    if (room.chatHistory.length > VALIDATION.chatHistoryLimit) {
      room.chatHistory.splice(0, room.chatHistory.length - VALIDATION.chatHistoryLimit);
    }

    this.hooks.onChatMessage?.(room.code, message);
    return ok({ message });
  }

  public updatePlayerNickname(
    playerId: string,
    nicknameInput: string
  ): AckResponse<{ nickname: string }> {
    const check = validateNickname(nicknameInput);
    if (!check.valid) {
      return fail('INVALID_NICKNAME', check.error ?? 'Geçersiz kullanıcı adı.');
    }

    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return ok({ nickname: check.value });
    }

    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken kullanıcı adı değiştirilemez.');
    }

    const player = room.players.get(playerId);
    if (!player) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }

    if (player.nickname === check.value) {
      return ok({ nickname: check.value });
    }

    const prevName = player.nickname;
    player.nickname = check.value;

    this.pushSystemMessage(room, `${prevName} adını ${check.value} olarak değiştirdi.`);
    this.emitRoomStateChanged(room);
    if (room.hostId === playerId) {
      this.emitRoomsChanged();
    }

    return ok({ nickname: check.value });
  }

  public updatePlayerCosmetic(
    playerId: string,
    rawCosmetic: unknown
  ): AckResponse<{ cosmetic: CosmeticId }> {
    if (!isValidCosmeticId(rawCosmetic)) {
      return fail('INVALID_COSMETIC', 'Geçersiz kozmetik seçimi.');
    }

    const room = this.getPlayerRoom(playerId);
    if (!room) {
      return ok({ cosmetic: rawCosmetic });
    }

    if (room.status !== 'waiting') {
      return fail('MATCH_IN_PROGRESS', 'Maç devam ederken kozmetik değiştirilemez.');
    }

    const player = room.players.get(playerId);
    if (!player) {
      return fail('NOT_IN_ROOM', 'Bir odada değilsiniz.');
    }

    if (player.cosmetic === rawCosmetic) {
      return ok({ cosmetic: rawCosmetic });
    }

    player.cosmetic = rawCosmetic;
    this.emitRoomStateChanged(room);

    return ok({ cosmetic: rawCosmetic });
  }

  public updatePlayerPing(playerId: string, pingMs: number): void {
    const room = this.getPlayerRoom(playerId);
    if (!room) return;
    const player = room.players.get(playerId);
    if (!player) return;

    const clamped = Number.isFinite(pingMs) ? Math.max(0, Math.min(9999, Math.round(pingMs))) : 0;
    if (player.ping !== clamped) {
      player.ping = clamped;
      this.emitRoomStateChanged(room);
    }
  }

  /**
   * Stops all active simulation loops (called during graceful server shutdown or test teardown).
   */
  public dispose(): void {
    for (const room of this.rooms.values()) {
      this.stopMatchLoop(room);
    }
    this.rooms.clear();
    this.playerToRoom.clear();
  }

  /**
   * Testing helper to step a room's engine directly when enableGameLoop is false.
   */
  public getRoomEngine(rawCode: string): PhysicsEngine | null {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    return room?.engine ?? null;
  }

  /**
   * Deterministic helper to advance a room's match simulation and snapshot broadcast pipeline
   * by N authoritative 60Hz ticks when enableGameLoop is false.
   */
  public stepRoomSimulation(rawCode: string, steps = 1, serverTime = Date.now()): void {
    const room = this.rooms.get(normalizeRoomCode(rawCode));
    if (!room) return;
    for (let i = 0; i < steps; i++) {
      const finished = this.stepMatchTick(room, serverTime + Math.round(i * FIXED_DT_MS));
      if (finished) {
        return;
      }
    }
  }

  private getPlayerRoom(playerId: string): InternalRoom | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private applyRoleChange(
    room: InternalRoom,
    player: PlayerLobbyState,
    role: PlayerRole
  ): AckResponse<{ ok: true }> {
    if (role !== 'A' && role !== 'B' && role !== 'spectator') {
      return fail('INVALID_SETTINGS', 'Geçersiz rol.');
    }

    if (player.role === role) {
      return ok({ ok: true });
    }

    if (role === 'A' || role === 'B') {
      const cap = FORMAT_TEAM_CAPACITY[room.settings.format];
      const currentCount = this.countRole(room, role);
      if (currentCount >= cap) {
        return fail('TEAM_FULL', `Takım ${role} kapasitesi dolu (${cap}/${cap}).`);
      }
    } else {
      const specCount = this.countRole(room, 'spectator');
      if (specCount >= MAX_SPECTATORS_PER_ROOM) {
        return fail('ROOM_FULL', 'İzleyici kapasitesi dolu.');
      }
    }

    player.role = role;
    this.emitRoomStateChanged(room);
    this.emitRoomsChanged();
    return ok({ ok: true });
  }

  private enforceTeamCapacities(room: InternalRoom): void {
    const cap = FORMAT_TEAM_CAPACITY[room.settings.format];
    for (const team of ['A', 'B'] as const) {
      const members = this.getPlayersByRole(room, team).sort((a, b) => {
        // Keep host on their team when possible; demote most recently joined first
        if (a.id === room.hostId) return -1;
        if (b.id === room.hostId) return 1;
        return a.joinedAt - b.joinedAt;
      });
      while (members.length > cap) {
        const demoted = members.pop();
        if (demoted) {
          demoted.role = 'spectator';
        }
      }
    }
  }

  private pickJoinRole(room: InternalRoom): PlayerRole | null {
    const specCount = this.countRole(room, 'spectator');

    if (room.status === 'playing') {
      return specCount < MAX_SPECTATORS_PER_ROOM ? 'spectator' : null;
    }

    const cap = FORMAT_TEAM_CAPACITY[room.settings.format];
    const countA = this.countRole(room, 'A');
    const countB = this.countRole(room, 'B');

    if (countA < cap && countA <= countB) {
      return 'A';
    }
    if (countB < cap) {
      return 'B';
    }
    if (specCount < MAX_SPECTATORS_PER_ROOM) {
      return 'spectator';
    }
    return null;
  }

  private countRole(room: InternalRoom, role: PlayerRole): number {
    let count = 0;
    for (const p of room.players.values()) {
      if (p.role === role) count++;
    }
    return count;
  }

  private getPlayersByRole(room: InternalRoom, role: PlayerRole): PlayerLobbyState[] {
    const result: PlayerLobbyState[] = [];
    for (const p of room.players.values()) {
      if (p.role === role) result.push(p);
    }
    return result;
  }

  private findNextHost(room: InternalRoom): PlayerLobbyState | null {
    let earliest: PlayerLobbyState | null = null;
    for (const player of room.players.values()) {
      if (!earliest || player.joinedAt < earliest.joinedAt) {
        earliest = player;
      }
    }
    return earliest;
  }

  private launchMatch(
    room: InternalRoom,
    options: { training?: boolean } = {}
  ): MatchSnapshot {
    const teamA = this.getPlayersByRole(room, 'A').sort((a, b) => a.joinedAt - b.joinedAt);
    const teamB = this.getPlayersByRole(room, 'B').sort((a, b) => a.joinedAt - b.joinedAt);

    const participants: MatchParticipant[] = [
      ...teamA.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        team: 'A' as const,
        cosmetic: p.cosmetic,
      })),
      ...teamB.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        team: 'B' as const,
        cosmetic: p.cosmetic,
      })),
    ];

    this.stopMatchLoop(room);
    room.status = 'playing';
    room.activeMatchIsTraining = Boolean(options.training);
    room.rematchVotes.clear();
    room.engine = new PhysicsEngine(room.settings, participants);

    const initialSnapshot = compactSnapshotForNetwork(room.engine.getSnapshot());
    room.ticksSinceBroadcast = 0;
    room.lastBroadcastPhase = initialSnapshot.phase;
    room.lastBroadcastScore = { ...initialSnapshot.score };
    room.lastBroadcastKickoffTeam = initialSnapshot.kickoffTeam;
    room.lastBroadcastPowerShotPickupId = initialSnapshot.powerShotPickup?.id ?? null;
    room.lastBroadcastSuperKeeperPickupId = initialSnapshot.superKeeperPickup?.id ?? null;
    room.lastBroadcastSuperSpeedPickupId = initialSnapshot.superSpeedPickup?.id ?? null;
    room.lastBroadcastSuperKeeperActive = {
      A: initialSnapshot.superKeeperRemaining.A > 0,
      B: initialSnapshot.superKeeperRemaining.B > 0,
    };
    room.lastBroadcastSuperSpeedActive = this.serializeSuperSpeedActive(initialSnapshot);
    room.lastBroadcastEmotes = this.serializeEmotes(initialSnapshot);
    room.pendingEmoteBroadcast = false;
    room.pendingEvents.length = 0;
    room.pendingKickTriggered.clear();
    room.pendingDashTriggered.clear();

    this.hooks.onMatchStarted?.(room.code, {
      field: room.engine.field,
      settings: { ...room.settings },
      snapshot: initialSnapshot,
    });

    if (this.enableGameLoop) {
      this.startMatchLoop(room);
    }

    this.emitRoomStateChanged(room);
    this.emitRoomsChanged();

    return initialSnapshot;
  }

  private buildRematchState(room: InternalRoom, starting = false): RematchVoteState {
    const eligiblePlayers = Array.from(room.players.values())
      .filter((p) => p.role === 'A' || p.role === 'B')
      .sort((a, b) => a.joinedAt - b.joinedAt);

    const eligiblePlayerIds = eligiblePlayers.map((p) => p.id);
    const votedPlayerIds = eligiblePlayerIds.filter((id) => room.rematchVotes.has(id));
    const hasRequiredPlayers = room.activeMatchIsTraining
      ? eligiblePlayers.length >= 1
      : eligiblePlayers.some((p) => p.role === 'A') &&
        eligiblePlayers.some((p) => p.role === 'B');
    const isMatchFinished = room.status === 'playing' && room.engine?.isFinished() === true;

    return {
      votedPlayerIds,
      eligiblePlayerIds,
      canRematch: isMatchFinished && hasRequiredPlayers,
      starting,
    };
  }

  private isRematchUnanimous(state: RematchVoteState): boolean {
    return (
      state.canRematch &&
      state.eligiblePlayerIds.length > 0 &&
      state.votedPlayerIds.length === state.eligiblePlayerIds.length
    );
  }

  private handleRematchAfterRemoval(room: InternalRoom): boolean {
    const state = this.buildRematchState(room);
    if (this.isRematchUnanimous(state)) {
      const startingState: RematchVoteState = { ...state, starting: true };
      this.hooks.onRematchUpdated?.(room.code, startingState);
      this.launchMatch(room, { training: room.activeMatchIsTraining });
      return true;
    }

    this.hooks.onRematchUpdated?.(room.code, state);
    return false;
  }

  private createDefaultTeams(): RoomTeams {
    return {
      A: {
        name: DEFAULT_TEAM_NAMES.A,
        colorId: DEFAULT_TEAM_COLOR_IDS.A,
      },
      B: {
        name: DEFAULT_TEAM_NAMES.B,
        colorId: DEFAULT_TEAM_COLOR_IDS.B,
      },
    };
  }

  private cloneTeams(teams: RoomTeams): RoomTeams {
    return {
      A: { ...teams.A },
      B: { ...teams.B },
    };
  }

  private checkForfeitAfterRemoval(room: InternalRoom): void {
    if (room.status !== 'playing' || !room.engine || room.engine.isFinished()) {
      return;
    }

    const countA = room.engine.getTeamCount('A');
    const countB = room.engine.getTeamCount('B');
    const shouldForfeit = room.activeMatchIsTraining
      ? countA + countB === 0
      : countA === 0 || countB === 0;
    if (shouldForfeit) {
      const winner: TeamId | null = countA > 0 ? 'A' : countB > 0 ? 'B' : null;
      const summary = room.engine.forceFinish(winner, 'forfeit');
      room.rematchVotes.clear();
      this.stopMatchLoop(room);
      const forfeitSnapshot = room.engine.getSnapshot();
      if (forfeitSnapshot.events.length > 0) {
        room.pendingEvents.push(...forfeitSnapshot.events);
      }
      const outbound = this.flushOutboundSnapshot(room, forfeitSnapshot);
      this.hooks.onMatchSnapshot?.(room.code, outbound, { volatile: false });
      this.hooks.onMatchEnded?.(room.code, summary);
      this.hooks.onRematchUpdated?.(room.code, this.buildRematchState(room));
    }
  }

  private serializeEmotes(snapshot: MatchSnapshot): string {
    return snapshot.players.map((p) => `${p.id}:${p.activeEmote ?? ''}`).join('|');
  }

  private serializeSuperSpeedActive(snapshot: MatchSnapshot): string {
    return snapshot.players.map((p) => `${p.id}:${p.superSpeedRemaining > 0 ? 1 : 0}`).join('|');
  }

  private flushOutboundSnapshot(room: InternalRoom, snapshot: MatchSnapshot): MatchSnapshot {
    const merged: MatchSnapshot = {
      ...snapshot,
      events: room.pendingEvents.slice(),
      players: snapshot.players.map((p) => ({
        ...p,
        kickTriggered: p.kickTriggered || room.pendingKickTriggered.has(p.id),
        dashTriggered: p.dashTriggered || room.pendingDashTriggered.has(p.id),
      })),
    };

    room.pendingEvents.length = 0;
    room.pendingKickTriggered.clear();
    room.pendingDashTriggered.clear();
    room.pendingEmoteBroadcast = false;
    room.ticksSinceBroadcast = 0;
    room.lastBroadcastPhase = snapshot.phase;
    room.lastBroadcastScore = { ...snapshot.score };
    room.lastBroadcastKickoffTeam = snapshot.kickoffTeam;
    room.lastBroadcastPowerShotPickupId = snapshot.powerShotPickup?.id ?? null;
    room.lastBroadcastSuperKeeperPickupId = snapshot.superKeeperPickup?.id ?? null;
    room.lastBroadcastSuperSpeedPickupId = snapshot.superSpeedPickup?.id ?? null;
    room.lastBroadcastSuperKeeperActive = {
      A: snapshot.superKeeperRemaining.A > 0,
      B: snapshot.superKeeperRemaining.B > 0,
    };
    room.lastBroadcastSuperSpeedActive = this.serializeSuperSpeedActive(snapshot);
    room.lastBroadcastEmotes = this.serializeEmotes(snapshot);

    return compactSnapshotForNetwork(merged);
  }

  private stepMatchTick(room: InternalRoom, serverTime: number): boolean {
    if (!room.engine || room.status !== 'playing') {
      this.stopMatchLoop(room);
      return true;
    }

    const snapshot = room.engine.step(FIXED_DT, serverTime);

    if (snapshot.events.length > 0) {
      room.pendingEvents.push(...snapshot.events);
    }
    for (const player of snapshot.players) {
      if (player.kickTriggered) {
        room.pendingKickTriggered.add(player.id);
      }
      if (player.dashTriggered) {
        room.pendingDashTriggered.add(player.id);
      }
    }

    const summary = room.engine.consumeEndSummaryIfFinished();
    if (summary) {
      room.rematchVotes.clear();
      const outbound = this.flushOutboundSnapshot(room, snapshot);
      this.stopMatchLoop(room);
      this.hooks.onMatchSnapshot?.(room.code, outbound, { volatile: false });
      this.hooks.onMatchEnded?.(room.code, summary);
      this.hooks.onRematchUpdated?.(room.code, this.buildRematchState(room));
      return true;
    }

    room.ticksSinceBroadcast += 1;

    const phaseChanged =
      room.lastBroadcastPhase !== null && snapshot.phase !== room.lastBroadcastPhase;
    const scoreChanged =
      room.lastBroadcastScore !== null &&
      (snapshot.score.A !== room.lastBroadcastScore.A ||
        snapshot.score.B !== room.lastBroadcastScore.B);
    const kickoffChanged = snapshot.kickoffTeam !== room.lastBroadcastKickoffTeam;
    const pickupChanged =
      (snapshot.powerShotPickup?.id ?? null) !== room.lastBroadcastPowerShotPickupId;
    const superKeeperPickupChanged =
      (snapshot.superKeeperPickup?.id ?? null) !== room.lastBroadcastSuperKeeperPickupId;
    const superSpeedPickupChanged =
      (snapshot.superSpeedPickup?.id ?? null) !== room.lastBroadcastSuperSpeedPickupId;
    const superKeeperActiveA = snapshot.superKeeperRemaining.A > 0;
    const superKeeperActiveB = snapshot.superKeeperRemaining.B > 0;
    const superKeeperStateChanged =
      room.lastBroadcastSuperKeeperActive !== null &&
      (superKeeperActiveA !== room.lastBroadcastSuperKeeperActive.A ||
        superKeeperActiveB !== room.lastBroadcastSuperKeeperActive.B);
    const superSpeedStateChanged =
      room.lastBroadcastSuperSpeedActive !== null &&
      this.serializeSuperSpeedActive(snapshot) !== room.lastBroadcastSuperSpeedActive;
    const emoteChanged =
      room.pendingEmoteBroadcast ||
      (room.lastBroadcastEmotes !== null &&
        this.serializeEmotes(snapshot) !== room.lastBroadcastEmotes);
    const hasCriticalEvents =
      room.pendingEvents.length > 0 ||
      room.pendingKickTriggered.size > 0 ||
      room.pendingDashTriggered.size > 0;

    if (
      hasCriticalEvents ||
      phaseChanged ||
      scoreChanged ||
      kickoffChanged ||
      pickupChanged ||
      superKeeperPickupChanged ||
      superSpeedPickupChanged ||
      superKeeperStateChanged ||
      superSpeedStateChanged ||
      emoteChanged
    ) {
      const outbound = this.flushOutboundSnapshot(room, snapshot);
      this.hooks.onMatchSnapshot?.(room.code, outbound, { volatile: false });
    } else if (room.ticksSinceBroadcast >= SNAPSHOT_INTERVAL_TICKS) {
      const outbound = this.flushOutboundSnapshot(room, snapshot);
      this.hooks.onMatchSnapshot?.(room.code, outbound, { volatile: true });
    }

    return false;
  }

  private startMatchLoop(room: InternalRoom): void {
    this.stopMatchLoop(room);
    room.lastLoopTimestamp = performance.now();
    room.accumulatorMs = 0;

    // 8ms interval + fixed 16.6667ms (60Hz) accumulator prevents timer jitter & drift
    room.loopTimer = setInterval(() => {
      if (!room.engine || room.status !== 'playing') {
        this.stopMatchLoop(room);
        return;
      }

      const now = performance.now();
      const deltaMs = Math.min(50, Math.max(0, now - room.lastLoopTimestamp));
      room.lastLoopTimestamp = now;
      room.accumulatorMs += deltaMs;

      while (room.accumulatorMs >= FIXED_DT_MS) {
        room.accumulatorMs -= FIXED_DT_MS;
        const finished = this.stepMatchTick(room, Date.now());
        if (finished) {
          return;
        }
      }
    }, 8);
  }

  private stopMatchLoop(room: InternalRoom): void {
    if (room.loopTimer !== null) {
      clearInterval(room.loopTimer);
      room.loopTimer = null;
    }
  }

  private pushSystemMessage(room: InternalRoom, text: string): void {
    const message: ChatMessage = {
      id: randomUUID(),
      senderId: null,
      senderNickname: 'Sistem',
      senderRole: 'system',
      text,
      timestamp: Date.now(),
    };
    room.chatHistory.push(message);
    if (room.chatHistory.length > VALIDATION.chatHistoryLimit) {
      room.chatHistory.splice(0, room.chatHistory.length - VALIDATION.chatHistoryLimit);
    }
    this.hooks.onChatMessage?.(room.code, message);
  }

  private generateUniqueRoomCode(): string {
    const alphabet = VALIDATION.roomCodeAlphabet;
    const len = VALIDATION.roomCodeLength;

    for (let attempt = 0; attempt < 50; attempt++) {
      const bytes = randomBytes(len);
      let code = '';
      for (let i = 0; i < len; i++) {
        code += alphabet[bytes[i] % alphabet.length];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }

    throw new Error('Failed to generate unique room code.');
  }

  private toRoomSummary(room: InternalRoom): RoomSummary {
    const host = room.players.get(room.hostId);
    const playerCount = this.countRole(room, 'A') + this.countRole(room, 'B');
    const spectatorCount = this.countRole(room, 'spectator');

    return {
      code: room.code,
      name: room.name,
      format: room.settings.format,
      hasPassword: room.passwordHash !== null,
      status: room.status,
      playerCount,
      maxPlayers: FORMAT_MAX_PLAYERS[room.settings.format],
      spectatorCount,
      hostNickname: host?.nickname ?? '',
      settings: { ...room.settings },
      createdAt: room.createdAt,
    };
  }

  private toRoomState(room: InternalRoom): RoomState {
    const players = Array.from(room.players.values())
      .map((p) => ({ ...p, isHost: p.id === room.hostId }))
      .sort((a, b) => a.joinedAt - b.joinedAt);

    return {
      code: room.code,
      name: room.name,
      hasPassword: room.passwordHash !== null,
      isTraining: room.isTrainingRoom || room.activeMatchIsTraining,
      status: room.status,
      hostId: room.hostId,
      settings: { ...room.settings },
      teams: this.cloneTeams(room.teams),
      field: getFieldConfig(room.settings.format),
      players,
      chatHistory: room.chatHistory.map((m) => ({ ...m })),
      createdAt: room.createdAt,
    };
  }

  private resolveCosmetic(rawCosmetic: unknown): CosmeticId {
    return isValidCosmeticId(rawCosmetic) ? rawCosmetic : DEFAULT_COSMETIC_ID;
  }

  private emitRoomStateChanged(room: InternalRoom): void {
    this.hooks.onRoomStateChanged?.(room.code, this.toRoomState(room));
  }

  private emitRoomsChanged(): void {
    this.hooks.onRoomsChanged?.(this.listRooms());
  }
}
