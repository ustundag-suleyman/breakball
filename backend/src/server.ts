import { createServer, type Server as HttpServer } from 'node:http';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  APP_VERSION,
  DEFAULT_COSMETIC_ID,
  DEFAULT_SERVER_PORT,
  isValidCosmeticId,
  validateNickname,
  type ClientToServerEvents,
  type InterServerEvents,
  type ServerToClientEvents,
  type SocketData,
} from '@breakball/shared';
import { RoomManager } from './rooms/RoomManager.js';
import { ClientRateLimiter } from './security/rateLimiter.js';

export interface BreakballServerOptions {
  port?: number;
  corsOrigin?: string | string[] | boolean;
  enableGameLoop?: boolean;
}

export interface BreakballServerInstance {
  app: Express;
  httpServer: HttpServer;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  roomManager: RoomManager;
  rateLimiter: ClientRateLimiter;
  start: (port?: number) => Promise<number>;
  close: () => Promise<void>;
}

const LOBBY_BROADCAST_ROOM = 'lobby:browser';

function socketRoomKey(code: string): string {
  return `room:${code}`;
}

export function createBreakballServer(
  options: BreakballServerOptions = {}
): BreakballServerInstance {
  const app = express();
  const corsOrigin = options.corsOrigin ?? true;

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '32kb' }));

  const httpServer = createServer(app);
  const io = new SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
    perMessageDeflate: false,
    httpCompression: false,
    pingInterval: 10_000,
    pingTimeout: 15_000,
  });

  const rateLimiter = new ClientRateLimiter();

  const getOnlineCount = (excludeSocketId?: string): number => {
    const sockets = io.sockets.sockets;
    if (excludeSocketId && sockets.has(excludeSocketId)) {
      return Math.max(0, sockets.size - 1);
    }
    return sockets.size;
  };

  const broadcastPresence = (excludeSocketId?: string): void => {
    io.emit('presence:updated', { onlineCount: getOnlineCount(excludeSocketId) });
  };

  const roomManager = new RoomManager({
    enableGameLoop: options.enableGameLoop ?? true,
    rateLimiter,
    hooks: {
      onRoomsChanged: (rooms) => {
        io.to(LOBBY_BROADCAST_ROOM).emit('rooms:updated', rooms);
      },
      onRoomStateChanged: (roomCode, state) => {
        io.to(socketRoomKey(roomCode)).emit('room:state', state);
      },
      onChatMessage: (roomCode, message) => {
        io.to(socketRoomKey(roomCode)).emit('chat:message', message);
      },
      onPlayerKicked: (playerId, roomCode, reason) => {
        const targetSocket = io.sockets.sockets.get(playerId);
        if (targetSocket) {
          targetSocket.leave(socketRoomKey(roomCode));
          targetSocket.join(LOBBY_BROADCAST_ROOM);
          targetSocket.data.roomCode = null;
          targetSocket.emit('room:kicked', { reason });
        }
      },
      onMatchStarted: (roomCode, payload) => {
        io.to(socketRoomKey(roomCode)).emit('match:started', payload);
      },
      onMatchSnapshot: (roomCode, snapshot, options) => {
        if (options?.volatile) {
          io.to(socketRoomKey(roomCode)).volatile.emit('match:snapshot', snapshot);
        } else {
          io.to(socketRoomKey(roomCode)).emit('match:snapshot', snapshot);
        }
      },
      onMatchEnded: (roomCode, summary) => {
        io.to(socketRoomKey(roomCode)).emit('match:ended', summary);
      },
      onRematchUpdated: (roomCode, state) => {
        io.to(socketRoomKey(roomCode)).emit('match:rematch_updated', state);
      },
    },
  });

  // REST Endpoints
  app.get('/health', (_req, res) => {
    res.json({
      service: 'breakball',
      version: APP_VERSION,
      status: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      roomsCount: roomManager.getRoomCount(),
      connectedClients: io.engine.clientsCount,
      timestamp: Date.now(),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      service: 'breakball',
      rooms: roomManager.listRooms(),
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const summary = roomManager.getRoomSummary(req.params.code);
    if (!summary) {
      res.status(404).json({
        error: {
          code: 'ROOM_NOT_FOUND',
          message: 'Oda bulunamadı.',
        },
      });
      return;
    }
    res.json({ room: summary });
  });

  // Socket.IO connection lifecycle
  io.on(
    'connection',
    (socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) => {
      socket.data.playerId = socket.id;
      socket.data.nickname = null;
      socket.data.cosmetic = DEFAULT_COSMETIC_ID;
      socket.data.roomCode = null;
      socket.join(LOBBY_BROADCAST_ROOM);

      // Push initial open rooms list immediately on connect
      socket.emit('rooms:updated', roomManager.listRooms());
      broadcastPresence();

      socket.on('player:set_nickname', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        const result = roomManager.updatePlayerNickname(socket.id, payload?.nickname ?? '');
        if (result.ok) {
          socket.data.nickname = result.data.nickname;
        }
        ack?.(result);
      });

      socket.on('player:set_cosmetic', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        if (!isValidCosmeticId(payload?.cosmetic)) {
          ack?.({
            ok: false,
            error: { code: 'INVALID_COSMETIC', message: 'Geçersiz kozmetik seçimi.' },
          });
          return;
        }

        const result = roomManager.updatePlayerCosmetic(socket.id, payload.cosmetic);
        if (result.ok) {
          socket.data.cosmetic = result.data.cosmetic;
        }
        ack?.(result);
      });

      socket.on('rooms:list', (ack) => {
        if (typeof ack === 'function') {
          ack({ ok: true, data: { rooms: roomManager.listRooms() } });
        }
      });

      socket.on('room:check', (payload, ack) => {
        if (typeof ack !== 'function') return;
        const summary = roomManager.getRoomSummary(payload?.code ?? '');
        if (!summary) {
          ack({ ok: false, error: { code: 'ROOM_NOT_FOUND', message: 'Oda bulunamadı.' } });
          return;
        }
        ack({ ok: true, data: { room: summary } });
      });

      socket.on('room:create', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        const nicknameToUse = payload?.nickname ?? socket.data.nickname ?? '';
        const cosmeticToUse = payload?.cosmetic ?? socket.data.cosmetic;
        const prevRoomCode = socket.data.roomCode;
        const result = roomManager.createRoom(socket.id, nicknameToUse, {
          ...payload,
          cosmetic: cosmeticToUse,
        });

        if (!result.ok) {
          ack?.(result);
          return;
        }

        if (prevRoomCode && prevRoomCode !== result.data.room.code) {
          socket.leave(socketRoomKey(prevRoomCode));
        }

        const nickCheck = validateNickname(nicknameToUse);
        if (nickCheck.valid) socket.data.nickname = nickCheck.value;
        if (isValidCosmeticId(cosmeticToUse)) socket.data.cosmetic = cosmeticToUse;

        socket.leave(LOBBY_BROADCAST_ROOM);
        socket.join(socketRoomKey(result.data.room.code));
        socket.data.roomCode = result.data.room.code;

        ack?.(result);
      });

      socket.on('room:join', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        const nicknameToUse = payload?.nickname ?? socket.data.nickname ?? '';
        const cosmeticToUse = payload?.cosmetic ?? socket.data.cosmetic;
        const prevRoomCode = socket.data.roomCode;
        const result = roomManager.joinRoom(socket.id, nicknameToUse, {
          ...payload,
          cosmetic: cosmeticToUse,
        });

        if (!result.ok) {
          ack?.(result);
          return;
        }

        if (prevRoomCode && prevRoomCode !== result.data.room.code) {
          socket.leave(socketRoomKey(prevRoomCode));
        }

        const nickCheck = validateNickname(nicknameToUse);
        if (nickCheck.valid) socket.data.nickname = nickCheck.value;
        if (isValidCosmeticId(cosmeticToUse)) socket.data.cosmetic = cosmeticToUse;

        socket.leave(LOBBY_BROADCAST_ROOM);
        socket.join(socketRoomKey(result.data.room.code));
        socket.data.roomCode = result.data.room.code;

        ack?.(result);
      });

      socket.on('room:quick_match', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        const nicknameToUse = payload?.nickname ?? socket.data.nickname ?? '';
        const cosmeticToUse = payload?.cosmetic ?? socket.data.cosmetic;
        const result = roomManager.quickMatch(socket.id, nicknameToUse, {
          ...payload,
          cosmetic: cosmeticToUse,
        });

        if (!result.ok) {
          ack?.(result);
          return;
        }

        const nickCheck = validateNickname(nicknameToUse);
        if (nickCheck.valid) socket.data.nickname = nickCheck.value;
        if (isValidCosmeticId(cosmeticToUse)) socket.data.cosmetic = cosmeticToUse;

        socket.leave(LOBBY_BROADCAST_ROOM);
        socket.join(socketRoomKey(result.data.room.code));
        socket.data.roomCode = result.data.room.code;

        socket.emit('room:state', result.data.room);
        ack?.(result);
      });

      socket.on('room:start_training', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz. Lütfen bekleyin.' },
          });
          return;
        }

        const nicknameToUse = payload?.nickname ?? socket.data.nickname ?? '';
        const cosmeticToUse = payload?.cosmetic ?? socket.data.cosmetic;
        const prevRoomCode = socket.data.roomCode;
        const result = roomManager.startTraining(socket.id, nicknameToUse, {
          ...(payload ?? {}),
          cosmetic: cosmeticToUse,
        });

        if (!result.ok) {
          ack?.(result);
          return;
        }

        if (prevRoomCode && prevRoomCode !== result.data.room.code) {
          socket.leave(socketRoomKey(prevRoomCode));
        }

        const nickCheck = validateNickname(nicknameToUse);
        if (nickCheck.valid) socket.data.nickname = nickCheck.value;
        if (isValidCosmeticId(cosmeticToUse)) socket.data.cosmetic = cosmeticToUse;

        socket.leave(LOBBY_BROADCAST_ROOM);
        socket.join(socketRoomKey(result.data.room.code));
        socket.data.roomCode = result.data.room.code;

        ack?.(result);
      });

      socket.on('room:leave', (ack) => {
        const currentCode = socket.data.roomCode;
        roomManager.leaveRoom(socket.id);
        if (currentCode) {
          socket.leave(socketRoomKey(currentCode));
        }
        socket.data.roomCode = null;
        socket.join(LOBBY_BROADCAST_ROOM);
        socket.emit('rooms:updated', roomManager.listRooms());
        ack?.({ ok: true, data: { ok: true } });
      });

      socket.on('room:switch_role', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.switchRole(socket.id, payload?.role);
        ack?.(result);
      });

      socket.on('room:update_settings', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.updateSettings(socket.id, payload ?? {});
        ack?.(result);
      });

      socket.on('room:update_team', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.updateTeam(socket.id, payload);
        ack?.(result);
      });

      socket.on('room:assign_role', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.assignRole(socket.id, payload?.targetPlayerId, payload?.role);
        ack?.(result);
      });

      socket.on('room:kick_player', (payload, ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.kickPlayer(socket.id, payload?.targetPlayerId);
        ack?.(result);
      });

      socket.on('match:start', (ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.startMatch(socket.id);
        ack?.(result);
      });

      socket.on('match:start_training', (ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.startTrainingMatch(socket.id);
        ack?.(result);
      });

      socket.on('match:return_to_lobby', (ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.returnToLobby(socket.id);
        ack?.(result);
      });

      socket.on('match:vote_rematch', (ack) => {
        if (!rateLimiter.allowAction(socket.id)) {
          ack?.({
            ok: false,
            error: { code: 'RATE_LIMITED', message: 'Çok fazla istek gönderdiniz.' },
          });
          return;
        }
        const result = roomManager.voteRematch(socket.id);
        ack?.(result);
      });

      socket.on('match:input', (input) => {
        if (!input || typeof input !== 'object') return;
        if (!rateLimiter.allowInput(socket.id)) return;
        roomManager.handlePlayerInput(socket.id, input);
      });

      socket.on('match:emote', (payload) => {
        if (!payload || typeof payload !== 'object') return;
        roomManager.handleEmote(socket.id, payload.emote);
      });

      socket.on('chat:send', (payload, ack) => {
        if (!rateLimiter.allowChat(socket.id)) {
          ack?.({
            ok: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'Çok hızlı mesaj gönderiyorsunuz. Lütfen biraz bekleyin.',
            },
          });
          return;
        }
        const result = roomManager.sendChatMessage(socket.id, payload?.text ?? '');
        ack?.(result);
      });

      socket.on('ping:measure', (payload, ack) => {
        if (typeof ack === 'function') {
          ack({
            clientTime: typeof payload?.clientTime === 'number' ? payload.clientTime : Date.now(),
            serverTime: Date.now(),
            onlineCount: getOnlineCount(),
          });
        }
      });

      socket.on('ping:report', (payload) => {
        if (typeof payload?.pingMs !== 'number' || !Number.isFinite(payload.pingMs)) {
          return;
        }
        if (!socket.data.roomCode) {
          return;
        }
        if (!rateLimiter.allowPingReport(socket.id)) {
          return;
        }
        roomManager.updatePlayerPing(socket.id, payload.pingMs);
      });

      socket.on('disconnect', () => {
        roomManager.leaveRoom(socket.id);
        rateLimiter.removeClient(socket.id);
        broadcastPresence(socket.id);
      });
    }
  );

  return {
    app,
    httpServer,
    io,
    roomManager,
    rateLimiter,
    start: (port = options.port ?? DEFAULT_SERVER_PORT) =>
      new Promise<number>((resolve, reject) => {
        httpServer.once('error', reject);
        httpServer.listen(port, () => {
          httpServer.off('error', reject);
          const addr = httpServer.address();
          const boundPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve(boundPort);
        });
      }),
    close: async () => {
      roomManager.dispose();
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      if (httpServer.listening) {
        await new Promise<void>((resolve) => {
          httpServer.close(() => resolve());
        });
      }
    },
  };
}
