import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  DEFAULT_TEAM_COLOR_IDS,
  getTeamColorPreset,
  validateNickname,
  type CosmeticId,
  type ErrorCode,
  type RoomSummary,
} from '@breakball/shared';
import { useSocket } from '../context/SocketContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { WaitingLobbyView } from '../components/WaitingLobbyView.tsx';
import { MatchView } from '../components/MatchView.tsx';
import { QuickNicknameModal } from '../components/QuickNicknameModal.tsx';
import { PasswordPromptModal } from '../components/PasswordPromptModal.tsx';
import { BrandMark } from '../components/BrandMark.tsx';
import { AlertIcon, ArrowLeftIcon } from '../components/Icons.tsx';

interface RoomPageProps {
  code: string;
  nickname: string;
  cosmetic: CosmeticId;
  onNicknameChange: (next: string) => void;
  onCosmeticChange: (next: CosmeticId) => void;
  onNavigateHome: () => void;
}

type InviteFlowState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'need_nickname'; room: RoomSummary | null }
  | { kind: 'need_password'; room: RoomSummary | null }
  | { kind: 'joining' }
  | { kind: 'error'; message: string };

export function RoomPage({
  code,
  nickname,
  cosmetic,
  onNicknameChange,
  onCosmeticChange,
  onNavigateHome,
}: RoomPageProps) {
  const {
    connectionStatus,
    playerId,
    currentRoom,
    chatMessages,
    matchField,
    matchHud,
    matchEndSummary,
    kickedReason,
    clearKickedReason,
    checkRoom,
    joinRoom,
    leaveRoom,
  } = useSocket();
  const { pushToast } = useToast();

  const [flow, setFlow] = useState<InviteFlowState>({ kind: 'idle' });

  const isInThisRoom = currentRoom !== null && currentRoom.code === code;

  const teamAColorId = currentRoom?.teams?.A?.colorId ?? DEFAULT_TEAM_COLOR_IDS.A;
  const teamBColorId = currentRoom?.teams?.B?.colorId ?? DEFAULT_TEAM_COLOR_IDS.B;

  const teamThemeVars = useMemo(() => {
    const presetA = getTeamColorPreset(teamAColorId);
    const presetB = getTeamColorPreset(teamBColorId);
    return {
      '--team-a': presetA.primary,
      '--team-a-secondary': presetA.secondary ?? presetA.primary,
      '--team-a-bright': presetA.bright,
      '--team-a-deep': presetA.deep,
      '--team-a-tint': presetA.tint,
      '--team-a-border': presetA.border,
      '--team-b': presetB.primary,
      '--team-b-secondary': presetB.secondary ?? presetB.primary,
      '--team-b-bright': presetB.bright,
      '--team-b-deep': presetB.deep,
      '--team-b-tint': presetB.tint,
      '--team-b-border': presetB.border,
    } as Record<string, string>;
  }, [teamAColorId, teamBColorId]);

  // Also sync team CSS custom properties on :root while in room so portaled Modals inherit them
  useEffect(() => {
    if (!isInThisRoom || typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    for (const [key, val] of Object.entries(teamThemeVars)) {
      rootStyle.setProperty(key, val);
    }
    return () => {
      for (const key of Object.keys(teamThemeVars)) {
        rootStyle.removeProperty(key);
      }
    };
  }, [isInThisRoom, teamThemeVars]);

  // Update document title while inside room
  useEffect(() => {
    if (isInThisRoom && currentRoom) {
      document.title = `${currentRoom.name} · breakball`;
    } else {
      document.title = `Oda #${code} · breakball`;
    }
    return () => {
      document.title = 'breakball';
    };
  }, [isInThisRoom, currentRoom, code]);

  // Redirect home immediately if kicked by host
  useEffect(() => {
    if (kickedReason) {
      clearKickedReason();
      onNavigateHome();
    }
  }, [kickedReason, clearKickedReason, onNavigateHome]);

  const performJoin = useCallback(
    async (validNick: string, roomSummary: RoomSummary | null, password?: string) => {
      setFlow({ kind: 'joining' });
      const res = await joinRoom({
        nickname: validNick,
        cosmetic,
        code,
        password,
      });

      if (res.ok) {
        setFlow({ kind: 'idle' });
        return { ok: true as const };
      }

      if (res.error.code === 'INVALID_PASSWORD') {
        setFlow({ kind: 'need_password', room: roomSummary });
        return {
          ok: false as const,
          errorCode: res.error.code,
          message: res.error.message,
        };
      }

      if (res.error.code === 'ROOM_NOT_FOUND') {
        setFlow({
          kind: 'error',
          message: 'Bu oda artık mevcut değil veya kapandı.',
        });
        return { ok: false as const, errorCode: res.error.code, message: res.error.message };
      }

      if (res.error.code === 'ROOM_FULL' || res.error.code === 'TEAM_FULL') {
        setFlow({
          kind: 'error',
          message: 'Oda kapasitesi dolu. Yer açıldığında tekrar deneyebilirsin.',
        });
        return { ok: false as const, errorCode: res.error.code, message: res.error.message };
      }

      setFlow({ kind: 'error', message: res.error.message });
      return { ok: false as const, errorCode: res.error.code, message: res.error.message };
    },
    [code, cosmetic, joinRoom]
  );

  // Direct /room/:code invite entry flow
  useEffect(() => {
    if (isInThisRoom) {
      setFlow({ kind: 'idle' });
      return;
    }
    if (connectionStatus !== 'connected') {
      return;
    }

    let cancelled = false;
    const run = async () => {
      setFlow({ kind: 'checking' });
      const checkRes = await checkRoom(code);
      if (cancelled) return;

      if (!checkRes.ok) {
        setFlow({
          kind: 'error',
          message:
            checkRes.error.code === 'ROOM_NOT_FOUND'
              ? 'Bu oda artık mevcut değil veya kapandı.'
              : checkRes.error.message,
        });
        return;
      }

      const summary = checkRes.data.room;
      const nickCheck = validateNickname(nickname);
      if (!nickCheck.valid) {
        setFlow({ kind: 'need_nickname', room: summary });
        return;
      }

      if (summary.hasPassword) {
        setFlow({ kind: 'need_password', room: summary });
        return;
      }

      await performJoin(nickCheck.value, summary);
    };

    void run();
    return () => {
      cancelled = true;
    };
    // Only re-run when code, room membership, or connection status changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, isInThisRoom, connectionStatus]);

  const handleLeave = useCallback(async () => {
    await leaveRoom();
    onNavigateHome();
  }, [leaveRoom, onNavigateHome]);

  const handleNicknameConfirmed = async (validNick: string) => {
    onNicknameChange(validNick);
    const summary = flow.kind === 'need_nickname' ? flow.room : null;
    if (summary?.hasPassword) {
      setFlow({ kind: 'need_password', room: summary });
      return;
    }
    await performJoin(validNick, summary);
  };

  const handlePasswordSubmit = async (
    password: string
  ): Promise<{ ok: boolean; errorCode?: ErrorCode; message?: string }> => {
    const nickCheck = validateNickname(nickname);
    if (!nickCheck.valid) {
      return { ok: false, message: 'Geçersiz kullanıcı adı.' };
    }
    const res = await joinRoom({
      nickname: nickCheck.value,
      cosmetic,
      code,
      password,
    });

    if (res.ok) {
      setFlow({ kind: 'idle' });
      return { ok: true };
    }

    if (res.error.code === 'ROOM_NOT_FOUND') {
      setFlow({ kind: 'error', message: 'Bu oda artık mevcut değil veya kapandı.' });
      pushToast('Bu oda artık mevcut değil veya kapandı.', 'danger');
    }

    return { ok: false, errorCode: res.error.code, message: res.error.message };
  };

  if (isInThisRoom && currentRoom && playerId) {
    return (
      <div className="room-theme-root" style={teamThemeVars as CSSProperties}>
        {currentRoom.status === 'playing' || matchEndSummary !== null ? (
          <MatchView
            room={currentRoom}
            playerId={playerId}
            field={matchField ?? currentRoom.field}
            hud={matchHud}
            endSummary={matchEndSummary}
            chatMessages={chatMessages}
            onLeaveRoom={() => void handleLeave()}
          />
        ) : (
          <WaitingLobbyView
            room={currentRoom}
            playerId={playerId}
            cosmetic={cosmetic}
            chatMessages={chatMessages}
            onNicknameChange={onNicknameChange}
            onCosmeticChange={onCosmeticChange}
            onLeave={() => void handleLeave()}
          />
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="top-header">
        <BrandMark onClick={onNavigateHome} />
        <button type="button" className="btn btn-ghost btn-sm" onClick={onNavigateHome}>
          <ArrowLeftIcon size={15} />
          Ana Ekran
        </button>
      </header>

      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div
          className="panel"
          style={{
            width: '100%',
            maxWidth: 420,
            padding: 28,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          {flow.kind === 'error' ? (
            <>
              <div className="empty-state-icon" style={{ color: 'var(--status-danger)' }}>
                <AlertIcon size={24} />
              </div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20 }}>
                Odaya Katılınamadı
              </h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
                {flow.message}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 6 }}
                onClick={onNavigateHome}
              >
                Ana Ekrana Dön
              </button>
            </>
          ) : (
            <>
              <span className="spinner" style={{ width: 28, height: 28, color: 'var(--accent-primary)' }} />
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 19 }}>
                {connectionStatus !== 'connected'
                  ? 'Sunucuya bağlanılıyor...'
                  : flow.kind === 'joining'
                    ? `Odaya katılınıyor (#${code})...`
                    : `Oda kontrol ediliyor (#${code})...`}
              </h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>
                Bağlantı kurulduğunda doğrudan bekleme lobisine yönlendirileceksin.
              </p>
            </>
          )}
        </div>
      </main>

      <QuickNicknameModal
        open={flow.kind === 'need_nickname'}
        roomCode={code}
        roomName={flow.kind === 'need_nickname' ? flow.room?.name : undefined}
        initialValue={nickname}
        onCancel={onNavigateHome}
        onConfirm={(validNick) => void handleNicknameConfirmed(validNick)}
      />

      <PasswordPromptModal
        open={flow.kind === 'need_password'}
        room={flow.kind === 'need_password' ? flow.room : null}
        code={code}
        onClose={onNavigateHome}
        onSubmit={handlePasswordSubmit}
      />
    </div>
  );
}
