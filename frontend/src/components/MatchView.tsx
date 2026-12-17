import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  VALIDATION,
  type ChatMessage,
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
  ExitFullscreenIcon,
  EyeIcon,
  FullscreenIcon,
  MenuIcon,
  RefreshIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './Icons.tsx';
import {
  formatClock,
  formatElapsedClock,
  formatScoreLimitLabel,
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
  const { connectionStatus, pingMs, sendChat, returnToLobby } = useSocket();
  const { muted, toggleMute } = useSound();
  const { pushToast, setInMatchPosition } = useToast();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [returningToLobby, setReturningToLobby] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === playerId) ?? null,
    [room.players, playerId]
  );
  const isHost = room.hostId === playerId;
  const isSpectator = myPlayer?.role === 'spectator';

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
        await (containerRef.current ?? document.documentElement).requestFullscreen();
      }
    } catch {
      pushToast('Tam ekran modu bu tarayıcıda açılamadı.', 'warning');
    }
  }, [pushToast]);

  // Match HUD keyboard shortcuts (M, F, Enter/T for chat, Escape for menu)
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

      if (inInput || menuOpen || endSummary) return;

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
  }, [chatOpen, menuOpen, endSummary, toggleMute, toggleFullscreen]);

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

  const recentMessages = useMemo(() => chatMessages.slice(-5), [chatMessages]);

  // Goal counts per player for Post-Match Summary
  const goalCountsByPlayer = useMemo(() => {
    const map = new Map<string, number>();
    if (!endSummary) return map;
    for (const g of endSummary.goals) {
      if (g.scorerId && !g.isOwnGoal) {
        map.set(g.scorerId, (map.get(g.scorerId) ?? 0) + 1);
      }
    }
    return map;
  }, [endSummary]);

  const teamARoster = useMemo(() => room.players.filter((p) => p.role === 'A'), [room.players]);
  const teamBRoster = useMemo(() => room.players.filter((p) => p.role === 'B'), [room.players]);

  const scoreA = hud?.scoreA ?? 0;
  const scoreB = hud?.scoreB ?? 0;
  const phase = hud?.phase ?? 'countdown';
  const isOvertime = phase === 'overtime';
  const isWarningClock = !isOvertime && (hud?.timeRemainingSec ?? 180) <= 10;

  const pingTier = pingMs !== null ? getPingTier(pingMs) : 'good';
  const inputSuspended = chatOpen || menuOpen || endSummary !== null;

  return (
    <div ref={containerRef} className="match-screen">
      <ArenaCanvas
        field={field}
        playerId={playerId}
        canControl={!isSpectator}
        inputSuspended={inputSuspended}
      />

      {/* Top-Center Floating Glass Scoreboard */}
      <div className="scoreboard-hud" aria-label="Skor tabelası">
        <div className="scoreboard-capsule">
          <div className="score-side">
            <span className="score-bar score-bar-a" aria-hidden="true" />
            <span className="score-team-label">TAKIM A</span>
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
            <span className="score-team-label">TAKIM B</span>
            <span className="score-bar score-bar-b" aria-hidden="true" />
          </div>
        </div>

        {isOvertime && (
          <div className="golden-goal-badge" role="status">
            ★ ALTIN GOL — İLK GOL KAZANIR
          </div>
        )}
      </div>

      {/* Top-Right Utility Controls */}
      <div className="match-utility-hud">
        <div
          className={`ping-pill ping-${pingTier} tabular-nums`}
          title="Anlık gecikme (ping)"
        >
          <span className="status-dot" />
          <span>{pingMs !== null ? `${pingMs} ms` : '— ms'}</span>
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
              {hud.lastGoal.scorerNickname
                ? `${hud.lastGoal.scorerNickname} · `
                : ''}
              {hud.lastGoal.scoringTeam === 'A' ? 'Takım A' : 'Takım B'}
            </div>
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
          <div className="match-chat-hint">Sohbet için Enter veya T tuşuna bas</div>
        )}
      </div>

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
            <span style={{ color: 'var(--text-secondary)' }}>Atılma (3 şarj · 5 sn)</span>
            <span>
              <kbd className="kbd">Shift</kbd> / <kbd className="kbd">B</kbd> /{' '}
              <kbd className="kbd">Sağ Tık</kbd>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Atılma + Vuruş</span>
            <kbd className="kbd">Orta Tık</kbd>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" className="btn btn-secondary btn-full" onClick={toggleMute}>
            {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
            {muted ? 'Ses Kapalı — Aç' : 'Ses Açık — Kapat'}
          </button>

          {isHost && (
            <button
              type="button"
              className="btn btn-secondary btn-full"
              disabled={returningToLobby}
              onClick={() => void handleReturnToLobby()}
            >
              {returningToLobby && <span className="spinner" aria-hidden="true" />}
              Lobiye Dön (Maçı Bitir)
            </button>
          )}

          <button type="button" className="btn btn-danger btn-full" onClick={onLeaveRoom}>
            Odadan Çık
          </button>
        </div>
      </Modal>

      {/* Post-Match Summary Modal */}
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
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={onLeaveRoom}>
              Odadan Çık
            </button>

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={returningToLobby}
                onClick={() => void handleReturnToLobby()}
              >
                {returningToLobby ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <RefreshIcon size={16} />
                )}
                Tekrar Oyna
              </button>
            ) : (
              <span className="field-hint">
                Host&apos;un yeni maçı başlatması bekleniyor...
              </span>
            )}
          </div>
        }
      >
        {endSummary && (
          <>
            <div className="summary-hero">
              {endSummary.wasOvertime && (
                <span className="badge badge-warning">★ ALTIN GOLLE ZAFER ★</span>
              )}
              {endSummary.reason === 'forfeit' && (
                <span className="badge badge-info">Rakip takımdan oyuncu ayrıldı</span>
              )}

              <h2
                className={`summary-winner${endSummary.winner ? ` team-${endSummary.winner}` : ''}`}
              >
                {endSummary.winner === 'A'
                  ? 'TAKIM A KAZANDI'
                  : endSummary.winner === 'B'
                    ? 'TAKIM B KAZANDI'
                    : 'MAÇ BERABERE BİTTİ'}
              </h2>

              <div className="summary-score-row tabular-nums">
                <span className="summary-score-a">{endSummary.score.A}</span>
                <span className="summary-score-dash">—</span>
                <span className="summary-score-b">{endSummary.score.B}</span>
              </div>

              <div className="field-hint tabular-nums">
                Maç Süresi: {formatElapsedClock(endSummary.durationPlayedSeconds)}
              </div>
            </div>

            <div className="summary-rosters">
              <div className="summary-team-box team-A">
                <div className="summary-team-head" style={{ color: 'var(--team-a-bright)' }}>
                  Takım A (Lila)
                </div>
                {teamARoster.length === 0 ? (
                  <div className="field-hint">Oyuncu yok</div>
                ) : (
                  teamARoster.map((p) => {
                    const goals = goalCountsByPlayer.get(p.id) ?? 0;
                    return (
                      <div key={p.id} className="summary-player-row">
                        <span>{p.nickname}</span>
                        {goals > 0 && (
                          <span className="badge badge-muted tabular-nums">⚽ {goals}</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="summary-team-box team-B">
                <div className="summary-team-head" style={{ color: 'var(--team-b-bright)' }}>
                  Takım B (Mercan)
                </div>
                {teamBRoster.length === 0 ? (
                  <div className="field-hint">Oyuncu yok</div>
                ) : (
                  teamBRoster.map((p) => {
                    const goals = goalCountsByPlayer.get(p.id) ?? 0;
                    return (
                      <div key={p.id} className="summary-player-row">
                        <span>{p.nickname}</span>
                        {goals > 0 && (
                          <span className="badge badge-muted tabular-nums">⚽ {goals}</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
