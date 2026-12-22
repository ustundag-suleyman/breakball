import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AckResponse,
  ChatMessage,
  ClientToServerEvents,
  CosmeticId,
  CreateRoomPayload,
  EmoteType,
  FieldConfig,
  GoalRecord,
  JoinRoomPayload,
  MatchEndSummary,
  MatchPhase,
  MatchSnapshot,
  PlayerInput,
  PlayerRole,
  QuickMatchPayload,
  RematchVoteState,
  RoomState,
  RoomSummary,
  RoomTeams,
  ServerToClientEvents,
  StartTrainingPayload,
  TeamId,
  UpdateSettingsPayload,
  UpdateTeamPayload,
} from '@breakball/shared';
import { useSound } from './SoundContext.tsx';
import { useToast } from './ToastContext.tsx';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export interface MatchHudState {
  phase: MatchPhase;
  timeRemainingSec: number;
  overtimeElapsedSec: number;
  countdownSec: number;
  kickoffTeam: TeamId | null;
  kickoffLockSec: number;
  myPowerShotSec: number;
  mySuperKeeperSec: number;
  mySuperSpeedSec: number;
  scoreA: number;
  scoreB: number;
  lastGoal: GoalRecord | null;
  winner: TeamId | null;
}

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type SnapshotListener = (snapshot: MatchSnapshot) => void;

interface SocketContextValue {
  connectionStatus: ConnectionStatus;
  pingMs: number | null;
  onlineCount: number | null;
  playerId: string | null;
  rooms: RoomSummary[];
  roomsLoaded: boolean;
  currentRoom: RoomState | null;
  chatMessages: ChatMessage[];
  matchField: FieldConfig | null;
  matchHud: MatchHudState | null;
  matchEndSummary: MatchEndSummary | null;
  rematchState: RematchVoteState | null;
  kickedReason: string | null;
  clearKickedReason: () => void;
  latestSnapshotRef: MutableRefObject<MatchSnapshot | null>;
  subscribeSnapshot: (listener: SnapshotListener) => () => void;
  reconnectNow: () => void;
  setServerNickname: (nickname: string) => Promise<AckResponse<{ nickname: string }>>;
  setServerCosmetic: (cosmetic: CosmeticId) => Promise<AckResponse<{ cosmetic: CosmeticId }>>;
  refreshRooms: () => Promise<AckResponse<{ rooms: RoomSummary[] }>>;
  checkRoom: (code: string) => Promise<AckResponse<{ room: RoomSummary }>>;
  createRoom: (payload: CreateRoomPayload) => Promise<AckResponse<{ room: RoomState; playerId: string }>>;
  joinRoom: (
    payload: JoinRoomPayload
  ) => Promise<AckResponse<{ room: RoomState; playerId: string; snapshot?: MatchSnapshot }>>;
  quickMatch: (
    payload: QuickMatchPayload
  ) => Promise<AckResponse<{ room: RoomState; playerId: string; matchedExisting: boolean }>>;
  startTraining: (
    payload: StartTrainingPayload
  ) => Promise<AckResponse<{ room: RoomState; playerId: string }>>;
  leaveRoom: () => Promise<void>;
  switchRole: (role: PlayerRole) => Promise<AckResponse<{ ok: true }>>;
  updateSettings: (payload: UpdateSettingsPayload) => Promise<AckResponse<{ ok: true }>>;
  updateTeam: (payload: UpdateTeamPayload) => Promise<AckResponse<{ teams: RoomTeams }>>;
  assignRole: (targetPlayerId: string, role: PlayerRole) => Promise<AckResponse<{ ok: true }>>;
  kickPlayer: (targetPlayerId: string) => Promise<AckResponse<{ ok: true }>>;
  startMatch: () => Promise<AckResponse<{ ok: true }>>;
  startLobbyTraining: () => Promise<AckResponse<{ ok: true }>>;
  returnToLobby: () => Promise<AckResponse<{ ok: true }>>;
  voteRematch: () => Promise<AckResponse<{ rematch: RematchVoteState }>>;
  sendInput: (input: PlayerInput) => void;
  sendEmote: (emote: EmoteType) => void;
  sendChat: (text: string) => Promise<AckResponse<{ message: ChatMessage }>>;
}

function getBackendUrl(): string {
  const envUrl = import.meta.env.VITE_BACKEND_URL as string | undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:3001`;
  }
  return 'http://localhost:3001';
}

function snapshotToHud(snapshot: MatchSnapshot, myPlayerId: string | null): MatchHudState {
  let myPowerShotSec = 0;
  let mySuperSpeedSec = 0;
  let myTeam: TeamId | null = null;
  if (myPlayerId && snapshot.players) {
    for (let i = 0; i < snapshot.players.length; i++) {
      const p = snapshot.players[i];
      if (p.id === myPlayerId) {
        myTeam = p.team;
        myPowerShotSec = p.powerShotRemaining > 0 ? Math.ceil(p.powerShotRemaining) : 0;
        mySuperSpeedSec = p.superSpeedRemaining > 0 ? Math.ceil(p.superSpeedRemaining) : 0;
        break;
      }
    }
  }
  const superKeeperRem =
    myTeam && snapshot.superKeeperRemaining ? (snapshot.superKeeperRemaining[myTeam] ?? 0) : 0;
  const mySuperKeeperSec = superKeeperRem > 0 ? Math.ceil(superKeeperRem) : 0;
  const kickoffTeam = snapshot.kickoffTeam ?? null;
  const kickoffLockSec =
    kickoffTeam !== null && (snapshot.kickoffLockRemaining ?? 0) > 0
      ? Math.ceil(snapshot.kickoffLockRemaining)
      : 0;
  return {
    phase: snapshot.phase,
    timeRemainingSec: Math.max(0, Math.ceil(snapshot.timeRemaining)),
    overtimeElapsedSec: Math.max(0, Math.floor(snapshot.overtimeElapsed)),
    countdownSec: Math.max(0, Math.ceil(snapshot.countdownRemaining)),
    kickoffTeam,
    kickoffLockSec,
    myPowerShotSec,
    mySuperKeeperSec,
    mySuperSpeedSec,
    scoreA: snapshot.score.A,
    scoreB: snapshot.score.B,
    lastGoal: snapshot.lastGoal,
    winner: snapshot.winner,
  };
}

function isSameHud(a: MatchHudState | null, b: MatchHudState): boolean {
  if (!a) return false;
  return (
    a.phase === b.phase &&
    a.timeRemainingSec === b.timeRemainingSec &&
    a.overtimeElapsedSec === b.overtimeElapsedSec &&
    a.countdownSec === b.countdownSec &&
    a.kickoffTeam === b.kickoffTeam &&
    a.kickoffLockSec === b.kickoffLockSec &&
    a.myPowerShotSec === b.myPowerShotSec &&
    a.mySuperKeeperSec === b.mySuperKeeperSec &&
    a.mySuperSpeedSec === b.mySuperSpeedSec &&
    a.scoreA === b.scoreA &&
    a.scoreB === b.scoreB &&
    a.winner === b.winner &&
    a.lastGoal?.matchTimeSeconds === b.lastGoal?.matchTimeSeconds &&
    a.lastGoal?.scoringTeam === b.lastGoal?.scoringTeam &&
    a.lastGoal?.scorerId === b.lastGoal?.scorerId
  );
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { playEvent } = useSound();
  const { pushToast } = useToast();

  const socketRef = useRef<TypedSocket | null>(null);
  const latestSnapshotRef = useRef<MatchSnapshot | null>(null);
  const snapshotListenersRef = useRef<Set<SnapshotListener>>(new Set());
  const prevHostIdRef = useRef<string | null>(null);
  const currentRoomCodeRef = useRef<string | null>(null);
  const playerIdRef = useRef<string | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<RoomState | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [matchField, setMatchField] = useState<FieldConfig | null>(null);
  const [matchHud, setMatchHud] = useState<MatchHudState | null>(null);
  const [matchEndSummary, setMatchEndSummary] = useState<MatchEndSummary | null>(null);
  const [rematchState, setRematchState] = useState<RematchVoteState | null>(null);
  const [kickedReason, setKickedReason] = useState<string | null>(null);

  const applySnapshot = useCallback(
    (snapshot: MatchSnapshot, playAudio = true) => {
      latestSnapshotRef.current = snapshot;
      if (playAudio && snapshot.events && snapshot.events.length > 0) {
        for (const evt of snapshot.events) {
          playEvent(evt);
        }
      }
      for (const listener of snapshotListenersRef.current) {
        listener(snapshot);
      }
      const nextHud = snapshotToHud(snapshot, playerIdRef.current);
      setMatchHud((prev) => (isSameHud(prev, nextHud) ? prev : nextHud));
    },
    [playEvent]
  );

  const applyRoomState = useCallback(
    (room: RoomState, isInitialJoin = false) => {
      const prevHost = prevHostIdRef.current;
      const sameRoom = currentRoomCodeRef.current === room.code;
      const myId = playerIdRef.current;

      if (sameRoom && prevHost && prevHost !== room.hostId && myId && room.hostId === myId) {
        pushToast('Artık odanın hostu sensin', 'info');
      }

      prevHostIdRef.current = room.hostId;
      currentRoomCodeRef.current = room.code;

      setCurrentRoom(room);
      setMatchField(room.field);

      if (isInitialJoin) {
        setChatMessages(room.chatHistory ?? []);
      } else {
        setChatMessages((prev) => {
          if (prev.length === 0) return room.chatHistory ?? [];
          const existingIds = new Set(prev.map((m) => m.id));
          const merged = [...prev];
          for (const msg of room.chatHistory ?? []) {
            if (!existingIds.has(msg.id)) {
              merged.push(msg);
            }
          }
          return merged.slice(-50);
        });
      }

      if (room.status === 'waiting') {
        setMatchEndSummary(null);
        setRematchState(null);
        setMatchHud(null);
        latestSnapshotRef.current = null;
      }
    },
    [pushToast]
  );

  const clearRoomClientState = useCallback(() => {
    prevHostIdRef.current = null;
    currentRoomCodeRef.current = null;
    latestSnapshotRef.current = null;
    setCurrentRoom(null);
    setChatMessages([]);
    setMatchField(null);
    setMatchHud(null);
    setMatchEndSummary(null);
    setRematchState(null);
  }, []);

  useEffect(() => {
    const socket: TypedSocket = io(getBackendUrl(), {
      transports: ['websocket'],
      upgrade: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
      timeout: 8000,
    });
    socketRef.current = socket;

    const measurePing = () => {
      if (!socket.connected) return;
      const sentAt = performance.now();
      socket.emit('ping:measure', { clientTime: Date.now() }, (res) => {
        const rtt = Math.max(1, Math.round(performance.now() - sentAt));
        setPingMs(rtt);
        if (typeof res?.onlineCount === 'number') {
          setOnlineCount(res.onlineCount);
        }
        if (currentRoomCodeRef.current) {
          socket.emit('ping:report', { pingMs: rtt });
        }
      });
    };

    const handlePresenceUpdated = ({ onlineCount: nextOnlineCount }: { onlineCount: number }) => {
      setOnlineCount(nextOnlineCount);
    };

    socket.on('connect', () => {
      const id = socket.id ?? null;
      playerIdRef.current = id;
      setPlayerId(id);
      setConnectionStatus('connected');

      // After a full disconnect/reconnect, server removed the old socket from rooms
      if (currentRoomCodeRef.current) {
        clearRoomClientState();
      }

      measurePing();
      socket.emit('rooms:list', (res) => {
        if (res.ok) {
          setRooms(res.data.rooms);
          setRoomsLoaded(true);
        }
      });
    });

    socket.on('disconnect', () => {
      setConnectionStatus('disconnected');
      setOnlineCount(null);
    });

    socket.on('connect_error', () => {
      setConnectionStatus('disconnected');
    });

    socket.on('presence:updated', handlePresenceUpdated);

    socket.on('rooms:updated', (nextRooms) => {
      setRooms(nextRooms);
      setRoomsLoaded(true);
    });

    socket.on('room:state', (room) => {
      applyRoomState(room, false);
    });

    socket.on('room:kicked', ({ reason }) => {
      clearRoomClientState();
      setKickedReason(reason || 'Oda yöneticisi tarafından odadan çıkarıldınız.');
      pushToast(reason || 'Odadan çıkarıldınız.', 'danger');
    });

    socket.on('room:error', ({ message }) => {
      if (message) {
        pushToast(message, 'danger');
      }
    });

    socket.on('chat:message', (message) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message].slice(-50);
      });
    });

    socket.on('match:started', ({ field, snapshot }) => {
      setMatchField(field);
      setMatchEndSummary(null);
      setRematchState(null);
      applySnapshot(snapshot, true);
    });

    socket.on('match:snapshot', (snapshot) => {
      applySnapshot(snapshot, true);
    });

    socket.on('match:ended', (summary) => {
      setMatchEndSummary(summary);
    });

    socket.on('match:rematch_updated', (state) => {
      setRematchState(state);
    });

    const pingInterval = window.setInterval(measurePing, 3000);

    return () => {
      window.clearInterval(pingInterval);
      socket.off('presence:updated', handlePresenceUpdated);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [applyRoomState, applySnapshot, clearRoomClientState, pushToast]);

  const subscribeSnapshot = useCallback((listener: SnapshotListener) => {
    snapshotListenersRef.current.add(listener);
    return () => {
      snapshotListenersRef.current.delete(listener);
    };
  }, []);

  const reconnectNow = useCallback(() => {
    setConnectionStatus('connecting');
    socketRef.current?.connect();
  }, []);

  const emitWithAck = useCallback(
    <T,>(emitFn: (socket: TypedSocket, done: (res: AckResponse<T>) => void) => void): Promise<AckResponse<T>> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          resolve({
            ok: false,
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Sunucuya bağlı değilsiniz. Lütfen bağlantıyı kontrol edin.',
            },
          });
          return;
        }
        let settled = false;
        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve({
              ok: false,
              error: {
                code: 'INTERNAL_ERROR',
                message: 'Sunucu yanıt vermedi. Lütfen tekrar deneyin.',
              },
            });
          }
        }, 7000);

        emitFn(socket, (res) => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            resolve(res);
          }
        });
      });
    },
    []
  );

  const setServerNickname = useCallback(
    (nickname: string) =>
      emitWithAck<{ nickname: string }>((socket, done) => {
        socket.emit('player:set_nickname', { nickname }, done);
      }),
    [emitWithAck]
  );

  const setServerCosmetic = useCallback(
    (cosmetic: CosmeticId) =>
      emitWithAck<{ cosmetic: CosmeticId }>((socket, done) => {
        socket.emit('player:set_cosmetic', { cosmetic }, done);
      }),
    [emitWithAck]
  );

  const refreshRooms = useCallback(async () => {
    const res = await emitWithAck<{ rooms: RoomSummary[] }>((socket, done) => {
      socket.emit('rooms:list', done);
    });
    if (res.ok) {
      setRooms(res.data.rooms);
      setRoomsLoaded(true);
    }
    return res;
  }, [emitWithAck]);

  const checkRoom = useCallback(
    (code: string) =>
      emitWithAck<{ room: RoomSummary }>((socket, done) => {
        socket.emit('room:check', { code }, done);
      }),
    [emitWithAck]
  );

  const createRoom = useCallback(
    async (payload: CreateRoomPayload) => {
      const res = await emitWithAck<{ room: RoomState; playerId: string }>((socket, done) => {
        socket.emit('room:create', payload, done);
      });
      if (res.ok) {
        playerIdRef.current = res.data.playerId;
        setPlayerId(res.data.playerId);
        applyRoomState(res.data.room, true);
      }
      return res;
    },
    [applyRoomState, emitWithAck]
  );

  const joinRoom = useCallback(
    async (payload: JoinRoomPayload) => {
      const res = await emitWithAck<{
        room: RoomState;
        playerId: string;
        snapshot?: MatchSnapshot;
      }>((socket, done) => {
        socket.emit('room:join', payload, done);
      });
      if (res.ok) {
        playerIdRef.current = res.data.playerId;
        setPlayerId(res.data.playerId);
        applyRoomState(res.data.room, true);
        if (res.data.snapshot) {
          applySnapshot(res.data.snapshot, false);
        }
      }
      return res;
    },
    [applyRoomState, applySnapshot, emitWithAck]
  );

  const quickMatch = useCallback(
    async (payload: QuickMatchPayload) => {
      const res = await emitWithAck<{
        room: RoomState;
        playerId: string;
        matchedExisting: boolean;
      }>((socket, done) => {
        socket.emit('room:quick_match', payload, done);
      });
      if (res.ok) {
        playerIdRef.current = res.data.playerId;
        setPlayerId(res.data.playerId);
        applyRoomState(res.data.room, true);
      }
      return res;
    },
    [applyRoomState, emitWithAck]
  );

  const startTraining = useCallback(
    async (payload: StartTrainingPayload) => {
      const res = await emitWithAck<{ room: RoomState; playerId: string }>((socket, done) => {
        socket.emit('room:start_training', payload, done);
      });
      if (res.ok) {
        playerIdRef.current = res.data.playerId;
        setPlayerId(res.data.playerId);
        applyRoomState(res.data.room, true);
        setMatchField(null);
        setMatchEndSummary(null);
        setRematchState(null);
      }
      return res;
    },
    [applyRoomState, emitWithAck]
  );

  const leaveRoom = useCallback(async () => {
    const socket = socketRef.current;
    clearRoomClientState();
    if (socket && socket.connected) {
      await new Promise<void>((resolve) => {
        socket.emit('room:leave', () => resolve());
        window.setTimeout(resolve, 1000);
      });
    }
  }, [clearRoomClientState]);

  const switchRole = useCallback(
    (role: PlayerRole) =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('room:switch_role', { role }, done);
      }),
    [emitWithAck]
  );

  const updateSettings = useCallback(
    (payload: UpdateSettingsPayload) =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('room:update_settings', payload, done);
      }),
    [emitWithAck]
  );

  const updateTeam = useCallback(
    (payload: UpdateTeamPayload) =>
      emitWithAck<{ teams: RoomTeams }>((socket, done) => {
        socket.emit('room:update_team', payload, done);
      }),
    [emitWithAck]
  );

  const assignRole = useCallback(
    (targetPlayerId: string, role: PlayerRole) =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('room:assign_role', { targetPlayerId, role }, done);
      }),
    [emitWithAck]
  );

  const kickPlayer = useCallback(
    (targetPlayerId: string) =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('room:kick_player', { targetPlayerId }, done);
      }),
    [emitWithAck]
  );

  const startMatch = useCallback(
    () =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('match:start', done);
      }),
    [emitWithAck]
  );

  const startLobbyTraining = useCallback(
    () =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('match:start_training', done);
      }),
    [emitWithAck]
  );

  const returnToLobby = useCallback(
    () =>
      emitWithAck<{ ok: true }>((socket, done) => {
        socket.emit('match:return_to_lobby', done);
      }),
    [emitWithAck]
  );

  const voteRematch = useCallback(async () => {
    const res = await emitWithAck<{ rematch: RematchVoteState }>((socket, done) => {
      socket.emit('match:vote_rematch', done);
    });
    if (res.ok) {
      setRematchState(res.data.rematch);
    }
    return res;
  }, [emitWithAck]);

  const sendInput = useCallback((input: PlayerInput) => {
    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit('match:input', input);
    }
  }, []);

  const sendEmote = useCallback((emote: EmoteType) => {
    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit('match:emote', { emote });
    }
  }, []);

  const sendChat = useCallback(
    (text: string) =>
      emitWithAck<{ message: ChatMessage }>((socket, done) => {
        socket.emit('chat:send', { text }, done);
      }),
    [emitWithAck]
  );

  const clearKickedReason = useCallback(() => setKickedReason(null), []);

  const value = useMemo<SocketContextValue>(
    () => ({
      connectionStatus,
      pingMs,
      onlineCount,
      playerId,
      rooms,
      roomsLoaded,
      currentRoom,
      chatMessages,
      matchField,
      matchHud,
      matchEndSummary,
      rematchState,
      kickedReason,
      clearKickedReason,
      latestSnapshotRef,
      subscribeSnapshot,
      reconnectNow,
      setServerNickname,
      setServerCosmetic,
      refreshRooms,
      checkRoom,
      createRoom,
      joinRoom,
      quickMatch,
      startTraining,
      leaveRoom,
      switchRole,
      updateSettings,
      updateTeam,
      assignRole,
      kickPlayer,
      startMatch,
      startLobbyTraining,
      returnToLobby,
      voteRematch,
      sendInput,
      sendEmote,
      sendChat,
    }),
    [
      connectionStatus,
      pingMs,
      onlineCount,
      playerId,
      rooms,
      roomsLoaded,
      currentRoom,
      chatMessages,
      matchField,
      matchHud,
      matchEndSummary,
      rematchState,
      kickedReason,
      clearKickedReason,
      subscribeSnapshot,
      reconnectNow,
      setServerNickname,
      setServerCosmetic,
      refreshRooms,
      checkRoom,
      createRoom,
      joinRoom,
      quickMatch,
      startTraining,
      leaveRoom,
      switchRole,
      updateSettings,
      updateTeam,
      assignRole,
      kickPlayer,
      startMatch,
      startLobbyTraining,
      returnToLobby,
      voteRematch,
      sendInput,
      sendEmote,
      sendChat,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used inside SocketProvider');
  }
  return ctx;
}
