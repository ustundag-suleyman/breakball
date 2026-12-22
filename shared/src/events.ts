import type {
  AckCallback,
  ChatMessage,
  CosmeticId,
  EmoteType,
  ErrorCode,
  FieldConfig,
  FieldType,
  MatchDurationOption,
  MatchEndSummary,
  MatchFormat,
  MatchSettings,
  MatchSnapshot,
  PlayerInput,
  PlayerRole,
  RematchVoteState,
  RoomState,
  RoomSummary,
  RoomTeams,
  ScoreLimitOption,
  TeamColorId,
  TeamId,
} from './types.js';

export interface CreateRoomPayload {
  nickname?: string;
  cosmetic?: CosmeticId;
  name: string;
  format: MatchFormat;
  password?: string;
  durationSeconds?: MatchDurationOption;
  scoreLimit?: ScoreLimitOption;
  fieldType?: FieldType;
  superPowersEnabled?: boolean;
}

export interface JoinRoomPayload {
  nickname?: string;
  cosmetic?: CosmeticId;
  code: string;
  password?: string;
}

export interface QuickMatchPayload {
  nickname?: string;
  cosmetic?: CosmeticId;
  format: MatchFormat;
}

export interface StartTrainingPayload {
  nickname: string;
  cosmetic?: CosmeticId;
  format?: MatchFormat;
  fieldType?: FieldType;
  superPowersEnabled?: boolean;
}

export interface UpdateSettingsPayload {
  name?: string;
  format?: MatchFormat;
  durationSeconds?: MatchDurationOption;
  scoreLimit?: ScoreLimitOption;
  fieldType?: FieldType;
  superPowersEnabled?: boolean;
}

export interface UpdateTeamPayload {
  team: TeamId;
  name?: string;
  colorId?: TeamColorId;
}

export interface ClientToServerEvents {
  /** Set or update the client's validated nickname */
  'player:set_nickname': (
    payload: { nickname: string },
    ack?: AckCallback<{ nickname: string }>
  ) => void;

  /** Set or update the client's validated head cosmetic */
  'player:set_cosmetic': (
    payload: { cosmetic: CosmeticId },
    ack?: AckCallback<{ cosmetic: CosmeticId }>
  ) => void;

  /** Fetch current list of active rooms */
  'rooms:list': (ack: AckCallback<{ rooms: RoomSummary[] }>) => void;

  /** Inspect room metadata by code (e.g. for /room/:code invite links before joining) */
  'room:check': (
    payload: { code: string },
    ack: AckCallback<{ room: RoomSummary }>
  ) => void;

  /** Create a new room and join as Host on Team A */
  'room:create': (
    payload: CreateRoomPayload,
    ack: AckCallback<{ room: RoomState; playerId: string }>
  ) => void;

  /** Join an existing room by 6-character code (with optional password) */
  'room:join': (
    payload: JoinRoomPayload,
    ack: AckCallback<{ room: RoomState; playerId: string; snapshot?: MatchSnapshot }>
  ) => void;

  /** Atomically match into the fullest open waiting room for the requested format, or return NO_AVAILABLE_ROOM */
  'room:quick_match': (
    payload: QuickMatchPayload,
    ack: AckCallback<{ room: RoomState; playerId: string; matchedExisting: boolean }>
  ) => void;

  /** Create a private solo training room in waiting lobby state */
  'room:start_training': (
    payload: StartTrainingPayload,
    ack: AckCallback<{ room: RoomState; playerId: string }>
  ) => void;

  /** Leave the current room */
  'room:leave': (ack?: AckCallback<{ ok: true }>) => void;

  /** Switch own role between Team A, Team B, or spectator (while waiting) */
  'room:switch_role': (
    payload: { role: PlayerRole },
    ack?: AckCallback<{ ok: true }>
  ) => void;

  /** Host-only: update room name, format, duration, or score limit (while waiting) */
  'room:update_settings': (
    payload: UpdateSettingsPayload,
    ack?: AckCallback<{ ok: true }>
  ) => void;

  /** Update team name and/or color preset (host edits both teams; player edits own team while waiting) */
  'room:update_team': (
    payload: UpdateTeamPayload,
    ack?: AckCallback<{ teams: RoomTeams }>
  ) => void;

  /** Host-only: assign another player to Team A, Team B, or spectator (while waiting) */
  'room:assign_role': (
    payload: { targetPlayerId: string; role: PlayerRole },
    ack?: AckCallback<{ ok: true }>
  ) => void;

  /** Host-only: kick a player from the room */
  'room:kick_player': (
    payload: { targetPlayerId: string },
    ack?: AckCallback<{ ok: true }>
  ) => void;

  /** Host-only: start match when both teams have at least 1 player */
  'match:start': (ack?: AckCallback<{ ok: true }>) => void;

  /** Host-only: start a training match from lobby when at least 1 player is on any team */
  'match:start_training': (ack?: AckCallback<{ ok: true }>) => void;

  /** Host-only: return room from finished/active match back to waiting lobby */
  'match:return_to_lobby': (ack?: AckCallback<{ ok: true }>) => void;

  /** Active team players vote for an instant rematch after match ends */
  'match:vote_rematch': (ack?: AckCallback<{ rematch: RematchVoteState }>) => void;

  /** High-frequency client input packet (60Hz) */
  'match:input': (input: PlayerInput) => void;

  /** Trigger an in-match character emote (active team players only) */
  'match:emote': (payload: { emote: EmoteType }) => void;

  /** Send a chat message to current room (lobby or in-match) */
  'chat:send': (
    payload: { text: string },
    ack?: AckCallback<{ message: ChatMessage }>
  ) => void;

  /** RTT ping measurement echo (also returns current online player count) */
  'ping:measure': (
    payload: { clientTime: number },
    ack: (res: { clientTime: number; serverTime: number; onlineCount?: number }) => void
  ) => void;

  /** Report client-calculated RTT ping (ms) so lobby/HUD displays live ping */
  'ping:report': (payload: { pingMs: number }) => void;
}

export interface ServerToClientEvents {
  /** Broadcast to all connected clients when total online player count changes */
  'presence:updated': (payload: { onlineCount: number }) => void;

  /** Broadcast to lobby browsers when the open room list changes */
  'rooms:updated': (rooms: RoomSummary[]) => void;

  /** Broadcast to room members when lobby state changes (players, roles, host, settings) */
  'room:state': (room: RoomState) => void;

  /** Sent to a player kicked by the room host */
  'room:kicked': (payload: { reason: string }) => void;

  /** General error notification */
  'room:error': (payload: { code: ErrorCode; message: string }) => void;

  /** Broadcast to room members when a match starts */
  'match:started': (payload: {
    field: FieldConfig;
    settings: MatchSettings;
    snapshot: MatchSnapshot;
  }) => void;

  /** 60Hz authoritative game state snapshot */
  'match:snapshot': (snapshot: MatchSnapshot) => void;

  /** Broadcast to room members when a match finishes */
  'match:ended': (summary: MatchEndSummary) => void;

  /** Broadcast to room members when post-match rematch vote state changes */
  'match:rematch_updated': (state: RematchVoteState) => void;

  /** Broadcast to room members on new player or system chat message */
  'chat:message': (message: ChatMessage) => void;
}

export interface InterServerEvents {
  // Reserved for horizontal scaling adapters if needed later
}

export interface SocketData {
  playerId: string;
  nickname: string | null;
  cosmetic: CosmeticId;
  roomCode: string | null;
}
