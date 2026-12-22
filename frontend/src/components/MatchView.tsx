import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  DEFAULT_FIELD_TYPE,
  DEFAULT_TEAM_COLOR_IDS,
  DEFAULT_TEAM_NAMES,
  PHYSICS,
  VALIDATION,
  getFormatPhysics,
  getTeamColorPreset,
  type ChatMessage,
  type EmoteType,
  type FieldConfig,
  type MatchEndSummary,
  type RoomState,
} from '@breakball/shared';
import { useSocket, type MatchHudState } from '../context/SocketContext.tsx';
import { useSound } from '../context/SoundContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ArenaCanvas } from './ArenaCanvas.tsx';
import { Modal } from './Modal.tsx';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  ExitFullscreenIcon,
  EyeIcon,
  FullscreenIcon,
  MenuIcon,
  RefreshIcon,
  ShieldIcon,
  SpeedIcon,
  StarIcon,
  TargetIcon,
  VolumeOffIcon,
  VolumeOnIcon,
  ZapIcon,
} from './Icons.tsx';
import {
  formatClock,
  formatElapsedClock,
  formatScoreLimitLabel,
  getFpsTier,
  getPingTier,
} from '../utils/format.ts';

interface MatchViewProps {
  room: RoomState;
  playerId: string;
  field: FieldConfig;
  hud: MatchHudState | null;
  endSummary: MatchEndSummary | null;
  chatMessages: ChatMessage[];
  onLeaveRoom: () => void;
}

export function MatchView({
  room,
  playerId,
  field,
  hud,
  endSummary,
  chatMessages,
  onLeaveRoom,
}: MatchViewProps) {
  const {
    connectionStatus,
    pingMs,
    rematchState,
    sendEmote,
    sendChat,
    returnToLobby,
    voteRematch,
  } = useSocket();
  const { muted, toggleMute } = useSound();
  const { pushToast, setInMatchPosition } = useToast();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const lastEmoteSentAtRef = useRef(0);

  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [returningToLobby, setReturningToLobby] = useState(false);
  const [votingRematch, setVotingRematch] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === playerId) ?? null,
    [room.players, playerId]
  );
  const isHost = room.hostId === playerId;
  const isSpectator = myPlayer?.role === 'spectator';

  const teamAName = room.teams?.A?.name ?? DEFAULT_TEAM_NAMES.A;
  const teamBName = room.teams?.B?.name ?? DEFAULT_TEAM_NAMES.B;
  const teamAColor = useMemo(
    () => getTeamColorPreset(room.teams?.A?.colorId ?? DEFAULT_TEAM_COLOR_IDS.A),
    [room.teams?.A?.colorId]
  );
  const teamBColor = useMemo(
    () => getTeamColorPreset(room.teams?.B?.colorId ?? DEFAULT_TEAM_COLOR_IDS.B),
    [room.teams?.B?.colorId]
  );

  // Position toasts below scoreboard while in match
  useEffect(() => {
    setInMatchPosition(true);
    return () => setInMatchPosition(false);
  }, [setInMatchPosition]);

  // Periodically tick once per second so passive chat messages fade cleanly after 7s
  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      pushToast('Tam ekran modu bu tarayıcıda açılamadı.', 'warning');
    }
  }, [pushToast]);

  const matchPhase = hud?.phase ?? 'countdown';

  // Match HUD keyboard shortcuts (M, F, Enter/T for chat, 1-3 for emotes, Escape for menu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (chatOpen) {
          e.preventDefault();
          setChatOpen(false);
          setChatText('');
          chatInputRef.current?.blur();
          return;
        }
        if (endSummary) return;
        e.preventDefault();
        setMenuOpen((prev) => !prev);
        return;
      }

      if (inInput || chatOpen || menuOpen || endSummary) return;

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!isSpectator && matchPhase !== 'finished') {
          let emote: EmoteType | null = null;
          if (e.code === 'Digit1' || e.key === '1') {
            emote = 'laugh';
          } else if (e.code === 'Digit2' || e.key === '2') {
            emote = 'angry';
          } else if (e.code === 'Digit3' || e.key === '3') {
            emote = 'surprised';
          }
          if (emote) {
            e.preventDefault();
            if (!e.repeat) {
              const now = performance.now();
              if (now - lastEmoteSentAtRef.current >= 450) {
                lastEmoteSentAtRef.current = now;
                sendEmote(emote);
              }
            }
            return;
          }
        }
      }

      if (e.key === 'Enter' || e.code === 'KeyT') {
        e.preventDefault();
        setChatOpen(true);
        window.setTimeout(() => chatInputRef.current?.focus(), 10);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatOpen, menuOpen, endSummary, isSpectator, matchPhase, sendEmote, toggleMute, toggleFullscreen]);

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    setChatText('');
    setChatOpen(false);
    chatInputRef.current?.blur();

    if (!trimmed) return;
    const res = await sendChat(trimmed);
    if (!res.ok) {
      setChatError(
        res.error.code === 'RATE_LIMITED'
          ? 'Çok hızlı mesaj gönderiyorsun, biraz bekle.'
          : res.error.message
      );
      pushToast(
        res.error.code === 'RATE_LIMITED'
          ? 'Çok hızlı mesaj gönderiyorsun, biraz bekle.'
          : res.error.message,
        'warning'
      );
      window.setTimeout(() => setChatError(null), 2200);
    }
  };

  const handleReturnToLobby = async () => {
    if (returningToLobby) return;
    setReturningToLobby(true);
    const res = await returnToLobby();
    setReturningToLobby(false);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    } else {
      setMenuOpen(false);
    }
  };

  const handleVoteRematch = async () => {
    if (votingRematch) return;
    setVotingRematch(true);
    const res = await voteRematch();
    setVotingRematch(false);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const recentMessages = useMemo(() => chatMessages.slice(-5), [chatMessages]);

  const teamARoster = useMemo(() => room.players.filter((p) => p.role === 'A'), [room.players]);
  const teamBRoster = useMemo(() => room.players.filter((p) => p.role === 'B'), [room.players]);

  // Sorted player stats (MVP pinned to top if present, then goals desc, assists desc)
  const sortedStats = useMemo(() => {
    if (!endSummary?.playerStats) return [];
    const mvpId = endSummary.mvpPlayerId;
    return [...endSummary.playerStats].sort((a, b) => {
      const aMvp = mvpId !== null && (a.isMvp || a.playerId === mvpId) ? 1 : 0;
      const bMvp = mvpId !== null && (b.isMvp || b.playerId === mvpId) ? 1 : 0;
      if (aMvp !== bMvp) return bMvp - aMvp;
      if (a.goals !== b.goals) return b.goals - a.goals;
      if (a.assists !== b.assists) return b.assists - a.assists;
      if (a.team !== b.team) return a.team === 'A' ? -1 : 1;
      return a.nickname.localeCompare(b.nickname, 'tr');
    });
  }, [endSummary]);

  // Derived quick rematch voting state
  const rematchInfo = useMemo(() => {
    const activeIds = room.players
      .filter((p) => p.role === 'A' || p.role === 'B')
      .map((p) => p.id);
    const eligibleIds = rematchState?.eligiblePlayerIds ?? activeIds;
    const votedIds = rematchState?.votedPlayerIds ?? [];
    const votedCount = votedIds.length;
    const totalEligible = eligibleIds.length;
    const hasVoted = votedIds.includes(playerId);
    const isEligible = !isSpectator && eligibleIds.includes(playerId);
    const canRematch =
      rematchState !== null
        ? rematchState.canRematch
        : room.isTraining
          ? teamARoster.length + teamBRoster.length >= 1
          : teamARoster.length >= 1 && teamBRoster.length >= 1;
    const starting = rematchState?.starting ?? false;
    const progressPct =
      totalEligible > 0 ? Math.min(100, Math.round((votedCount / totalEligible) * 100)) : 0;

    return {
      votedCount,
      totalEligible,
      hasVoted,
      isEligible,
      canRematch,
      starting,
      progressPct,
    };
  }, [rematchState, room.players, room.isTraining, playerId, isSpectator, teamARoster.length, teamBRoster.length]);

  const scoreA = hud?.scoreA ?? 0;
  const scoreB = hud?.scoreB ?? 0;
  const phase = hud?.phase ?? 'countdown';
  const isOvertime = phase === 'overtime';
  const isWarningClock = !isOvertime && (hud?.timeRemainingSec ?? 180) <= 10;

  const kickoffTeam = hud?.kickoffTeam ?? null;
  const kickoffLockSec = hud?.kickoffLockSec ?? 0;
  const showKickoffBadge =
    !endSummary &&
    kickoffTeam !== null &&
    (phase === 'countdown' || phase === 'playing' || phase === 'overtime');
  const kickoffTeamName =
    kickoffTeam === 'A' ? teamAName : kickoffTeam === 'B' ? teamBName : '';
  const kickoffSubtext = isSpectator
    ? 'Santra bekleniyor'
    : myPlayer?.role === kickoffTeam
      ? 'Topa dokunarak başlat'
      : 'Rakip santrası bekleniyor';

  const formatPhysics = getFormatPhysics(field.format);

  const myPowerShotSec = hud?.myPowerShotSec ?? 0;
  const maxPowerShotSec = Math.max(1, Math.round(formatPhysics.powerShotDurationMs / 1000));
  const powerShotProgressPct = Math.min(100, Math.max(0, (myPowerShotSec / maxPowerShotSec) * 100));
  const showPowerShotHud = !endSummary && myPowerShotSec > 0;

  const mySuperKeeperSec = hud?.mySuperKeeperSec ?? 0;
  const maxSuperKeeperSec = Math.max(1, Math.round(formatPhysics.superKeeperDurationMs / 1000));
  const superKeeperProgressPct = Math.min(
    100,
    Math.max(0, (mySuperKeeperSec / maxSuperKeeperSec) * 100)
  );
  const showSuperKeeperHud = !endSummary && mySuperKeeperSec > 0;

  const mySuperSpeedSec = hud?.mySuperSpeedSec ?? 0;
  const maxSuperSpeedSec = Math.max(1, Math.round(formatPhysics.superSpeedDurationMs / 1000));
  const superSpeedProgressPct = Math.min(
    100,
    Math.max(0, (mySuperSpeedSec / maxSuperSpeedSec) * 100)
  );
  const showSuperSpeedHud = !endSummary && mySuperSpeedSec > 0;

  const showPowerupHudStack = showPowerShotHud || showSuperKeeperHud || showSuperSpeedHud;

  const fpsTier = fps !== null ? getFpsTier(fps) : 'good';
  const pingTier = pingMs !== null ? getPingTier(pingMs) : 'good';
  const inputSuspended = chatOpen || menuOpen || endSummary !== null;

  const winnerHeading = endSummary
    ? endSummary.winner === 'A'
      ? `${teamAName.toLocaleUpperCase('tr-TR')} KAZANDI`
      : endSummary.winner === 'B'
        ? `${teamBName.toLocaleUpperCase('tr-TR')} KAZANDI`
        : 'MAÇ BERABERE BİTTİ'
    : '';

  return (
    <div ref={containerRef} className="match-screen">
      <ArenaCanvas
        field={field}
        fieldType={room.settings.fieldType ?? DEFAULT_FIELD_TYPE}
        playerId={playerId}
        teamAColor={teamAColor}
        teamBColor={teamBColor}
        canControl={!isSpectator}
        inputSuspended={inputSuspended}
        onFpsSample={setFps}
      />

      {/* Top-Center Floating Glass Scoreboard */}
      <div className="scoreboard-hud" aria-label="Skor tabelası">
        <div className="scoreboard-capsule">
          <div className="score-side">
            <span className="score-bar score-bar-a" aria-hidden="true" />
            <span className="score-team-label" title={teamAName}>
              {teamAName}
            </span>
            <span className="score-value tabular-nums">{scoreA}</span>
          </div>

          <div className="score-center">
            <span
              className={`match-clock tabular-nums${isOvertime || isWarningClock ? ' clock-warning' : ''}`}
            >
              {isOvertime
                ? `+${formatElapsedClock(hud?.overtimeElapsedSec ?? 0)}`
                : formatClock(hud?.timeRemainingSec ?? room.settings.durationSeconds)}
            </span>
            <span className="match-target-label">
              Hedef: {formatScoreLimitLabel(room.settings.scoreLimit)}
            </span>
          </div>

          <div className="score-side">
            <span className="score-value tabular-nums">{scoreB}</span>
            <span className="score-team-label" title={teamBName}>
              {teamBName}
            </span>
            <span className="score-bar score-bar-b" aria-hidden="true" />
          </div>
        </div>

        {room.isTraining && (
          <div className="training-hud-badge" role="status">
            <TargetIcon size={12} />
            <span>ANTRENMAN</span>
          </div>
        )}

        {isOvertime && (
          <div className="golden-goal-badge" role="status">
            ★ ALTIN GOL — İLK GOL KAZANIR
          </div>
        )}

        {showKickoffBadge && kickoffTeam && (
          <div
            className={`kickoff-hud-badge team-${kickoffTeam}`}
            role="status"
            aria-live="polite"
          >
            <span className="kickoff-hud-dot" aria-hidden="true" />
            <span className="kickoff-hud-title">
              SANTRA:{' '}
              <span className="kickoff-hud-team-name" title={kickoffTeamName}>
                {kickoffTeamName}
              </span>
            </span>
            <span className="kickoff-hud-sep" aria-hidden="true">
              ·
            </span>
            <span className="kickoff-hud-sub">{kickoffSubtext}</span>
            {kickoffLockSec > 0 && (
              <>
                <span className="kickoff-hud-sep" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`kickoff-hud-timer tabular-nums${kickoffLockSec <= 3 ? ' is-urgent' : ''}`}
                  aria-label={`Santra kilidi kalan süre ${kickoffLockSec} saniye`}
                >
                  {kickoffLockSec} sn
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Top-Right Utility Controls (Combined FPS + Ping Capsule & Action Buttons) */}
      <div className="match-utility-hud">
        <div className="perf-capsule tabular-nums" aria-label="Performans göstergesi">
          <span
            className={`perf-metric perf-metric-fps ping-${fpsTier}`}
            title="Anlık kare hızı (FPS)"
          >
            <span className="status-dot" />
            <span>{fps !== null ? `${fps} FPS` : '— FPS'}</span>
          </span>
          <span className="perf-divider" aria-hidden="true" />
          <span
            className={`perf-metric perf-metric-ping ping-${pingTier}`}
            title="Anlık gecikme (ping)"
          >
            <span className="status-dot" />
            <span>{pingMs !== null ? `${pingMs} ms` : '— ms'}</span>
          </span>
        </div>

        <button
          type="button"
          className="icon-btn icon-btn-glass"
          onClick={toggleMute}
          aria-label={muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'}
          title={muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'}
        >
          {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
        </button>

        <button
          type="button"
          className="icon-btn icon-btn-glass"
          onClick={() => void toggleFullscreen()}
          aria-label={isFullscreen ? 'Tam ekrandan çık (F)' : 'Tam ekran (F)'}
          title={isFullscreen ? 'Tam ekrandan çık (F)' : 'Tam ekran (F)'}
        >
          {isFullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
        </button>

        <button
          type="button"
          className="icon-btn icon-btn-glass"
          onClick={() => setMenuOpen(true)}
          aria-label="Maç menüsü (Esc)"
          title="Menü (Esc)"
        >
          <MenuIcon />
        </button>
      </div>

      {/* Reconnect Banner */}
      {connectionStatus !== 'connected' && (
        <div className="reconnect-banner" role="alert">
          <AlertIcon />
          <span>Bağlantı koptu, yeniden bağlanılıyor...</span>
        </div>
      )}

      {/* Goal Celebration & Kickoff Countdown Overlay */}
      {!endSummary && phase === 'goal_scored' && hud?.lastGoal && (
        <div className="goal-overlay" aria-live="polite">
          <div className={`goal-banner team-${hud.lastGoal.scoringTeam}`}>
            <h2 className={`goal-title team-${hud.lastGoal.scoringTeam}`}>
              {hud.lastGoal.isOwnGoal ? 'KENDİ KALESİNE!' : 'GOL!'}
            </h2>
            <div className="goal-sub">
              {hud.lastGoal.scorerNickname ? `${hud.lastGoal.scorerNickname} · ` : ''}
              {hud.lastGoal.scoringTeam === 'A' ? teamAName : teamBName}
            </div>
            {!hud.lastGoal.isOwnGoal && hud.lastGoal.assisterNickname && (
              <div className="goal-assist-line">Asist: {hud.lastGoal.assisterNickname}</div>
            )}
            <div className="goal-score-line tabular-nums">
              {scoreA} — {scoreB}
            </div>
          </div>
        </div>
      )}

      {!endSummary && phase === 'countdown' && (hud?.countdownSec ?? 0) > 0 && (
        <div className="goal-overlay" aria-live="polite">
          <div key={hud?.countdownSec} className="countdown-number tabular-nums">
            {hud?.countdownSec}
          </div>
        </div>
      )}

      {/* Bottom-Left In-Match Chat Overlay */}
      <div className={`match-chat-overlay${chatOpen ? ' open' : ''}`}>
        {recentMessages.length > 0 && (
          <div className="match-chat-list">
            {recentMessages.map((msg) => {
              const isOld = !chatOpen && nowTick - msg.timestamp > 7000;
              return (
                <div key={msg.id} className={`match-chat-item${isOld ? ' faded' : ''}`}>
                  {msg.senderRole === 'system' ? (
                    <span className="chat-msg-system">{msg.text}</span>
                  ) : (
                    <>
                      <span className={`chat-msg-sender role-${msg.senderRole}`}>
                        {msg.senderNickname}:
                      </span>
                      <span>{msg.text}</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {chatOpen ? (
          <form onSubmit={handleSendChat} className="field" style={{ gap: 4 }}>
            <input
              ref={chatInputRef}
              type="text"
              className="input"
              style={{ height: 36, fontSize: 13 }}
              placeholder="Sohbet mesajı yaz... (Enter gönder, Esc iptal)"
              maxLength={VALIDATION.chatMaxLength}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onBlur={() => {
                if (!chatText.trim()) {
                  setChatOpen(false);
                }
              }}
            />
            {chatError && (
              <span className="field-error" style={{ fontSize: 11.5 }}>
                {chatError}
              </span>
            )}
          </form>
        ) : (
          <div className="match-chat-hint">
            {isSpectator
              ? 'Sohbet için Enter veya T tuşuna bas'
              : 'Enter/T: Sohbet · 1-3: Emoji'}
          </div>
        )}
      </div>

      {/* Active Power-Up Countdown HUD Stack (Süper Şut, Süper Kalkan & Süper Hız) */}
      {showPowerupHudStack && (
        <div className="powerup-hud-stack" aria-label="Aktif güçlendirmeler">
          {showPowerShotHud && (
            <div
              className={`powershot-hud-badge${myPowerShotSec <= 3 ? ' is-ending' : ''}`}
              role="status"
              aria-live="polite"
              aria-label={`Süper Şut aktif, kalan süre ${myPowerShotSec} saniye`}
            >
              <div className="powershot-hud-top">
                <ZapIcon size={14} className="powershot-hud-icon" />
                <span className="powershot-hud-label">SÜPER ŞUT</span>
                <span className="powershot-hud-sep" aria-hidden="true">
                  ·
                </span>
                <span className="powershot-hud-timer tabular-nums">{myPowerShotSec} sn</span>
              </div>
              <div className="powershot-hud-track" aria-hidden="true">
                <div
                  className="powershot-hud-fill"
                  style={{ width: `${powerShotProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {showSuperKeeperHud && (
            <div
              className={`superkeeper-hud-badge${mySuperKeeperSec <= 2 ? ' is-ending' : ''}`}
              role="status"
              aria-live="polite"
              aria-label={`Süper Kalkan aktif, kalan süre ${mySuperKeeperSec} saniye`}
            >
              <div className="superkeeper-hud-top">
                <ShieldIcon size={14} className="superkeeper-hud-icon" />
                <span className="superkeeper-hud-label">SÜPER KALKAN</span>
                <span className="superkeeper-hud-sep" aria-hidden="true">
                  ·
                </span>
                <span className="superkeeper-hud-timer tabular-nums">{mySuperKeeperSec} sn</span>
              </div>
              <div className="superkeeper-hud-track" aria-hidden="true">
                <div
                  className="superkeeper-hud-fill"
                  style={{ width: `${superKeeperProgressPct}%` }}
                />
              </div>
            </div>
          )}

          {showSuperSpeedHud && (
            <div
              className={`superspeed-hud-badge${mySuperSpeedSec <= 2 ? ' is-ending' : ''}`}
              role="status"
              aria-live="polite"
              aria-label={`Süper Hız aktif, kalan süre ${mySuperSpeedSec} saniye`}
            >
              <div className="superspeed-hud-top">
                <SpeedIcon size={14} className="superspeed-hud-icon" />
                <span className="superspeed-hud-label">SÜPER HIZ</span>
                <span className="superspeed-hud-sep" aria-hidden="true">
                  ·
                </span>
                <span className="superspeed-hud-timer tabular-nums">{mySuperSpeedSec} sn</span>
              </div>
              <div className="superspeed-hud-track" aria-hidden="true">
                <div
                  className="superspeed-hud-fill"
                  style={{ width: `${superSpeedProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Spectator Mode Badge */}
      {isSpectator && (
        <div className="spectator-hud-badge">
          <EyeIcon size={14} />
          <span>İzleyici Modu</span>
        </div>
      )}

      {/* Mobile Hint Badge (< 768px) */}
      <div className="mobile-match-hint">
        En iyi deneyim için klavye ve fare ile masaüstü tarayıcı önerilir
      </div>

      {/* ESC / Menu Modal */}
      <Modal
        open={menuOpen && !endSummary}
        onClose={() => setMenuOpen(false)}
        size="sm"
        title="Maç Menüsü"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setMenuOpen(false)}>
            Maça Dön
          </button>
        }
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-subtle)',
            fontSize: 13,
          }}
        >
          <div className="section-eyebrow">Kontroller</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Hareket</span>
            <span>
              <kbd className="kbd">WASD</kbd> / <kbd className="kbd">↑↓←→</kbd>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Vuruş (Basılı Tut)</span>
            <span>
              <kbd className="kbd">Space</kbd> / <kbd className="kbd">Sol Tık</kbd>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              Atılma ({PHYSICS.dashMaxCharges} şarj · {Math.round(PHYSICS.dashRechargeMs / 1000)} sn)
            </span>
            <span>
              <kbd className="kbd">Shift</kbd> / <kbd className="kbd">B</kbd> /{' '}
              <kbd className="kbd">Sağ Tık</kbd>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Atılma + Vuruş</span>
            <kbd className="kbd">Orta Tık</kbd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Emoji (Gül / Kız / Şaşır)</span>
            <span>
              <kbd className="kbd">1</kbd> / <kbd className="kbd">2</kbd> /{' '}
              <kbd className="kbd">3</kbd>
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" className="btn btn-secondary btn-full" onClick={toggleMute}>
            {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
            {muted ? 'Ses Kapalı — Aç' : 'Ses Açık — Kapat'}
          </button>

          {isHost ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                disabled={returningToLobby}
                onClick={() => void handleReturnToLobby()}
              >
                {returningToLobby ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <ArrowLeftIcon size={16} />
                )}
                {room.isTraining ? 'Lobiye Dön (Antrenmanı Bitir)' : 'Lobiye Dön (Maçı Bitir)'}
              </button>

              <button
                type="button"
                className="btn btn-danger btn-full"
                onClick={() => {
                  setMenuOpen(false);
                  onLeaveRoom();
                }}
              >
                Ana Lobiye Dön (Odadan Çık)
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                className="btn btn-danger btn-full"
                onClick={() => {
                  setMenuOpen(false);
                  onLeaveRoom();
                }}
              >
                <ArrowLeftIcon size={16} />
                Lobiye Dön
              </button>
              <span className="field-hint" style={{ textAlign: 'center' }}>
                Maçtan çıkıp ana lobiye dönersin.
              </span>
            </div>
          )}
        </div>
      </Modal>

      {/* Post-Match Summary Modal (Gol / Asist / MVP & Quick Rematch) */}
      <Modal
        open={endSummary !== null}
        size="lg"
        disableClose
        ariaLabel="Maç sonu özeti"
        topAccent={
          endSummary && (
            <div
              className={`summary-top-accent ${
                endSummary.winner ? `team-${endSummary.winner}` : 'draw'
              }`}
            />
          )
        }
        footer={
          <div className="summary-footer-actions">
            {isHost ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={returningToLobby || rematchInfo.starting}
                onClick={() => void handleReturnToLobby()}
              >
                {returningToLobby ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <ArrowLeftIcon size={15} />
                )}
                Lobiye Dön
              </button>
            ) : (
              <span className="field-hint">
                Host isterse lobiye döndürebilir
              </span>
            )}

            <button type="button" className="btn btn-ghost-danger" onClick={onLeaveRoom}>
              Odadan Çık
            </button>
          </div>
        }
      >
        {endSummary && (
          <>
            <div className="summary-hero">
              {room.isTraining && (
                <span className="badge badge-training">
                  <TargetIcon size={12} />
                  Antrenman
                </span>
              )}
              {endSummary.wasOvertime && (
                <span className="badge badge-warning">★ ALTIN GOLLE ZAFER ★</span>
              )}
              {endSummary.reason === 'forfeit' && (
                <span className="badge badge-info">Rakip takımdan oyuncu ayrıldı</span>
              )}

              <h2
                className={`summary-winner${endSummary.winner ? ` team-${endSummary.winner}` : ''}`}
              >
                {winnerHeading}
              </h2>

              <div className="summary-score-row">
                <span className="summary-team-chip" title={teamAName}>
                  <span className="team-dot team-dot-a" aria-hidden="true" />
                  <span className="summary-team-chip-name">{teamAName}</span>
                </span>

                <div className="summary-score-digits tabular-nums">
                  <span className="summary-score-a">{endSummary.score.A}</span>
                  <span className="summary-score-dash">—</span>
                  <span className="summary-score-b">{endSummary.score.B}</span>
                </div>

                <span className="summary-team-chip" title={teamBName}>
                  <span className="summary-team-chip-name">{teamBName}</span>
                  <span className="team-dot team-dot-b" aria-hidden="true" />
                </span>
              </div>

              <div className="field-hint tabular-nums">
                Maç Süresi: {formatElapsedClock(endSummary.durationPlayedSeconds)}
              </div>
            </div>

            {/* Player Match Statistics: Goals / Assists / MVP */}
            <div className="stats-section">
              <div className="section-eyebrow">Maç İstatistikleri</div>
              <div className="stats-table-wrap">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th>Oyuncu</th>
                      <th className="col-team">Takım</th>
                      <th className="col-num">Gol</th>
                      <th className="col-num">Asist</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStats.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          Oyuncu istatistiği bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      sortedStats.map((stat) => {
                        const isMvpRow =
                          endSummary.mvpPlayerId !== null &&
                          (stat.isMvp || stat.playerId === endSummary.mvpPlayerId);
                        const statTeamName = stat.team === 'A' ? teamAName : teamBName;
                        const isSelf = stat.playerId === playerId;
                        return (
                          <tr key={stat.playerId} className={isMvpRow ? 'is-mvp' : undefined}>
                            <td>
                              <div className="stats-player-cell">
                                <span
                                  className={`team-dot ${
                                    stat.team === 'A' ? 'team-dot-a' : 'team-dot-b'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="stats-player-name" title={stat.nickname}>
                                  {stat.nickname}
                                </span>
                                {isSelf && <span className="player-self-tag">(Sen)</span>}
                                {isMvpRow && (
                                  <span className="mvp-badge" title="Maçın En Değerli Oyuncusu">
                                    <StarIcon size={10} />
                                    MVP
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="col-team">
                              <div className="stats-team-cell" title={statTeamName}>
                                {statTeamName}
                              </div>
                            </td>
                            <td className="col-num">
                              <span
                                className={`stats-num tabular-nums${
                                  stat.goals === 0 ? ' is-zero' : ''
                                }`}
                              >
                                {stat.goals}
                              </span>
                            </td>
                            <td className="col-num">
                              <span
                                className={`stats-num tabular-nums${
                                  stat.assists === 0 ? ' is-zero' : ''
                                }`}
                              >
                                {stat.assists}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* One-Click Quick Rematch Voting */}
            <div className="rematch-box">
              {rematchInfo.isEligible ? (
                <button
                  type="button"
                  className={`btn btn-lg btn-full tabular-nums ${
                    rematchInfo.starting || rematchInfo.hasVoted
                      ? 'btn-primary-voted'
                      : 'btn-primary'
                  }`}
                  disabled={
                    rematchInfo.starting ||
                    rematchInfo.hasVoted ||
                    !rematchInfo.canRematch ||
                    votingRematch
                  }
                  onClick={() => void handleVoteRematch()}
                >
                  {rematchInfo.starting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Rövanş başlıyor...
                    </>
                  ) : votingRematch ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Onaylanıyor...
                    </>
                  ) : rematchInfo.hasVoted ? (
                    <>
                      <CheckIcon size={16} />
                      Rövanş İstendi ({rematchInfo.votedCount}/{rematchInfo.totalEligible})
                    </>
                  ) : (
                    <>
                      <RefreshIcon size={16} />
                      Hızlı Rövanş ({rematchInfo.votedCount}/{rematchInfo.totalEligible})
                    </>
                  )}
                </button>
              ) : (
                <div className="rematch-spectator-pill tabular-nums">
                  {rematchInfo.starting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      <span>Rövanş başlıyor...</span>
                    </>
                  ) : (
                    <span>
                      Hızlı Rövanş Oylaması: {rematchInfo.votedCount}/{rematchInfo.totalEligible}
                    </span>
                  )}
                </div>
              )}

              {rematchInfo.canRematch && rematchInfo.totalEligible > 0 && (
                <div className="rematch-progress-track" aria-hidden="true">
                  <div
                    className="rematch-progress-fill"
                    style={{ width: `${rematchInfo.starting ? 100 : rematchInfo.progressPct}%` }}
                  />
                </div>
              )}

              <div className="rematch-hint">
                {rematchInfo.starting
                  ? 'Aynı takımlar ve ayarlarla yeni maç anında başlıyor...'
                  : !rematchInfo.canRematch
                    ? room.isTraining
                      ? 'Yeniden başlatmak için en az 1 aktif oyuncu gerekli'
                      : 'Rövanş için her iki takımda en az 1 oyuncu gerekli'
                    : rematchInfo.hasVoted
                      ? 'Diğer oyuncuların onayı bekleniyor...'
                      : room.isTraining
                        ? 'Tek tıkla antrenmanı aynı ayarlarla yeniden başlatabilirsin'
                        : 'Tüm aktif oyuncular onayladığında maç anında yeniden başlar'}
              </div>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
