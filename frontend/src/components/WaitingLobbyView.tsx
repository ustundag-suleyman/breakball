import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  DEFAULT_COSMETIC_ID,
  DEFAULT_FIELD_TYPE,
  DEFAULT_TEAM_COLOR_IDS,
  DEFAULT_TEAM_NAMES,
  DURATION_OPTIONS,
  FIELD_TYPES,
  FORMAT_TEAM_CAPACITY,
  MATCH_FORMATS,
  SCORE_LIMIT_OPTIONS,
  VALIDATION,
  getTeamColorPreset,
  type ChatMessage,
  type CosmeticId,
  type FieldType,
  type MatchDurationOption,
  type MatchFormat,
  type PlayerLobbyState,
  type PlayerRole,
  type RoomState,
  type ScoreLimitOption,
  type TeamColorId,
  type TeamId,
} from '@breakball/shared';
import { useSocket } from '../context/SocketContext.tsx';
import { useSound } from '../context/SoundContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { SegmentedControl } from './SegmentedControl.tsx';
import { BrandMark } from './BrandMark.tsx';
import { TeamColorPicker } from './TeamColorPicker.tsx';
import { InlineTeamNameEditor } from './InlineTeamNameEditor.tsx';
import { InlineNicknameEditor } from './InlineNicknameEditor.tsx';
import { CharacterAvatar } from './CharacterAvatar.tsx';
import { CosmeticPickerBar } from './CosmeticPickerBar.tsx';
import { FIELD_THEMES, getFieldTheme } from '../game/arenaPalette.ts';
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  CrownIcon,
  LinkIcon,
  LockIcon,
  PlayIcon,
  SendIcon,
  ShieldIcon,
  TargetIcon,
  VolumeOffIcon,
  VolumeOnIcon,
  ZapIcon,
} from './Icons.tsx';
import {
  buildInviteUrl,
  copyToClipboard,
  formatDurationLabel,
  formatScoreLimitLabel,
} from '../utils/format.ts';

interface WaitingLobbyViewProps {
  room: RoomState;
  playerId: string;
  cosmetic: CosmeticId;
  chatMessages: ChatMessage[];
  onNicknameChange: (next: string) => void;
  onCosmeticChange: (next: CosmeticId) => void;
  onLeave: () => void;
}

const FORMAT_OPTIONS = MATCH_FORMATS.map((f) => ({ value: f, label: f }));
const DURATION_SEG_OPTIONS = DURATION_OPTIONS.map((d) => ({
  value: d,
  label: formatDurationLabel(d),
}));
const SCORE_SEG_OPTIONS = SCORE_LIMIT_OPTIONS.map((s) => ({
  value: s,
  label: s === 0 ? '∞' : `${s}`,
}));
const FIELD_SEG_OPTIONS = FIELD_TYPES.map((ft) => ({
  value: ft,
  label: FIELD_THEMES[ft].shortLabel,
  title: FIELD_THEMES[ft].label,
}));
const POWERUP_SEG_OPTIONS = [
  { value: true, label: 'Aktif' },
  { value: false, label: 'Pasif' },
] as const;

export function WaitingLobbyView({
  room,
  playerId,
  cosmetic,
  chatMessages,
  onNicknameChange,
  onCosmeticChange,
  onLeave,
}: WaitingLobbyViewProps) {
  const {
    setServerNickname,
    setServerCosmetic,
    switchRole,
    updateSettings,
    updateTeam,
    assignRole,
    kickPlayer,
    startMatch,
    startLobbyTraining,
    sendChat,
  } = useSocket();
  const { muted, toggleMute } = useSound();
  const { pushToast } = useToast();

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [kickConfirmId, setKickConfirmId] = useState<string | null>(null);
  const [startingMode, setStartingMode] = useState<'match' | 'training' | null>(null);
  const [savingCosmetic, setSavingCosmetic] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const isHost = room.hostId === playerId;
  const teamCapacity = FORMAT_TEAM_CAPACITY[room.settings.format];

  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === playerId) ?? null,
    [room.players, playerId]
  );

  const teamA = useMemo(() => room.players.filter((p) => p.role === 'A'), [room.players]);
  const teamB = useMemo(() => room.players.filter((p) => p.role === 'B'), [room.players]);
  const spectators = useMemo(
    () => room.players.filter((p) => p.role === 'spectator'),
    [room.players]
  );

  const teamAName = room.teams?.A?.name ?? DEFAULT_TEAM_NAMES.A;
  const teamBName = room.teams?.B?.name ?? DEFAULT_TEAM_NAMES.B;
  const teamAColorId = room.teams?.A?.colorId ?? DEFAULT_TEAM_COLOR_IDS.A;
  const teamBColorId = room.teams?.B?.colorId ?? DEFAULT_TEAM_COLOR_IDS.B;
  const teamAColorPreset = useMemo(() => getTeamColorPreset(teamAColorId), [teamAColorId]);
  const teamBColorPreset = useMemo(() => getTeamColorPreset(teamBColorId), [teamBColorId]);

  const myCosmetic = myPlayer?.cosmetic ?? cosmetic;
  const myColorPreset =
    myPlayer?.role === 'A'
      ? teamAColorPreset
      : myPlayer?.role === 'B'
        ? teamBColorPreset
        : null;

  const canEditTeamA = room.status === 'waiting' && (isHost || myPlayer?.role === 'A');
  const canEditTeamB = room.status === 'waiting' && (isHost || myPlayer?.role === 'B');

  const canStart = teamA.length >= 1 && teamB.length >= 1;
  const canStartTraining = teamA.length + teamB.length >= 1;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length]);

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(buildInviteUrl(room.code));
    if (ok) {
      setCopiedLink(true);
      pushToast('Davet linki panoya kopyalandı', 'success');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      pushToast('Link kopyalanamadı. Adres çubuğundan paylaşabilirsin.', 'warning');
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(room.code);
    if (ok) {
      setCopiedCode(true);
      pushToast(`Oda kodu (#${room.code}) kopyalandı`, 'success');
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleSwitchRole = async (role: PlayerRole) => {
    const res = await switchRole(role);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleAssignRole = async (targetPlayerId: string, role: PlayerRole) => {
    const res = await assignRole(targetPlayerId, role);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleConfirmKick = async (targetPlayerId: string) => {
    setKickConfirmId(null);
    const res = await kickPlayer(targetPlayerId);
    if (!res.ok) {
      pushToast(res.error.message, 'danger');
    }
  };

  const handleSettingChange = async (partial: {
    format?: MatchFormat;
    durationSeconds?: MatchDurationOption;
    scoreLimit?: ScoreLimitOption;
    fieldType?: FieldType;
    powerShotEnabled?: boolean;
    superKeeperEnabled?: boolean;
  }) => {
    const res = await updateSettings(partial);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleSelectCosmetic = async (nextCosmetic: CosmeticId) => {
    if (room.status !== 'waiting' || savingCosmetic) return;
    if (nextCosmetic === myCosmetic) return;
    setSavingCosmetic(true);
    const res = await setServerCosmetic(nextCosmetic);
    setSavingCosmetic(false);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
      return;
    }
    onCosmeticChange(res.data.cosmetic);
  };

  const handleUpdateTeamColor = async (team: TeamId, colorId: TeamColorId) => {
    const res = await updateTeam({ team, colorId });
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleUpdateTeamName = async (
    team: TeamId,
    name: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await updateTeam({ team, name });
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
      return { ok: false, error: res.error.message };
    }
    return { ok: true };
  };

  const handleUpdateNickname = async (
    nextNickname: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await setServerNickname(nextNickname);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
      return { ok: false, error: res.error.message };
    }
    onNicknameChange(res.data.nickname);
    pushToast('Kullanıcı adın güncellendi', 'success');
    return { ok: true };
  };

  const handleStartMatch = async () => {
    if (!canStart || startingMode !== null) return;
    setStartingMode('match');
    const res = await startMatch();
    setStartingMode(null);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleStartTraining = async () => {
    if (!canStartTraining || startingMode !== null) return;
    setStartingMode('training');
    const res = await startLobbyTraining();
    setStartingMode(null);
    if (!res.ok) {
      pushToast(res.error.message, 'warning');
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    const res = await sendChat(trimmed);
    if (!res.ok) {
      if (res.error.code === 'RATE_LIMITED') {
        setChatError('Çok hızlı mesaj gönderiyorsun, biraz bekle.');
      } else {
        setChatError(res.error.message);
      }
      window.setTimeout(() => setChatError(null), 2200);
    } else {
      setChatError(null);
    }
  };

  const renderPlayerCard = (player: PlayerLobbyState) => {
    const isSelf = player.id === playerId;
    const dotClass =
      player.role === 'A'
        ? 'team-dot-a'
        : player.role === 'B'
          ? 'team-dot-b'
          : 'team-dot-s';
    const rowColorPreset =
      player.role === 'A'
        ? teamAColorPreset
        : player.role === 'B'
          ? teamBColorPreset
          : null;
    const playerAvatar = (
      <CharacterAvatar
        cosmetic={player.cosmetic ?? DEFAULT_COSMETIC_ID}
        colorPreset={rowColorPreset}
        size={28}
        className="player-mini-avatar"
      />
    );
    const confirmingKick = kickConfirmId === player.id;

    return (
      <div key={player.id} className={`player-row${isSelf ? ' is-self' : ''}`}>
        {isSelf ? (
          <InlineNicknameEditor
            nickname={player.nickname}
            dotClass={dotClass}
            avatar={playerAvatar}
            isHost={player.isHost}
            ping={player.ping}
            canEdit={room.status === 'waiting'}
            onSave={handleUpdateNickname}
          />
        ) : (
          <div className="player-row-top">
            <div className="player-ident">
              {playerAvatar}
              <span className="player-nick">{player.nickname}</span>
              {player.isHost && (
                <span className="host-badge" title="Oda Yöneticisi">
                  <CrownIcon size={11} />
                  Host
                </span>
              )}
            </div>
            {player.ping > 0 && (
              <span className="player-ping-mini tabular-nums">{player.ping} ms</span>
            )}
          </div>
        )}

        {isHost && (
          <>
            {confirmingKick ? (
              <div className="kick-confirm-bar">
                <span>{player.nickname} atılsın mı?</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="mini-action-btn danger"
                    onClick={() => void handleConfirmKick(player.id)}
                  >
                    At
                  </button>
                  <button
                    type="button"
                    className="mini-action-btn"
                    onClick={() => setKickConfirmId(null)}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            ) : (
              <div className="host-actions">
                {player.role === 'A' && (
                  <button
                    type="button"
                    className="mini-action-btn"
                    disabled={teamB.length >= teamCapacity}
                    onClick={() => void handleAssignRole(player.id, 'B')}
                    title={`${teamBName} takımına geçir`}
                  >
                    Takım Değiştir
                  </button>
                )}
                {player.role === 'B' && (
                  <button
                    type="button"
                    className="mini-action-btn"
                    disabled={teamA.length >= teamCapacity}
                    onClick={() => void handleAssignRole(player.id, 'A')}
                    title={`${teamAName} takımına geçir`}
                  >
                    Takım Değiştir
                  </button>
                )}
                {player.role === 'spectator' && (
                  <>
                    <button
                      type="button"
                      className="mini-action-btn"
                      disabled={teamA.length >= teamCapacity}
                      onClick={() => void handleAssignRole(player.id, 'A')}
                      title={`${teamAName} takımına ata`}
                    >
                      → A
                    </button>
                    <button
                      type="button"
                      className="mini-action-btn"
                      disabled={teamB.length >= teamCapacity}
                      onClick={() => void handleAssignRole(player.id, 'B')}
                      title={`${teamBName} takımına ata`}
                    >
                      → B
                    </button>
                  </>
                )}
                {player.role !== 'spectator' && (
                  <button
                    type="button"
                    className="mini-action-btn"
                    onClick={() => void handleAssignRole(player.id, 'spectator')}
                    title="İzleyiciye al"
                  >
                    İzle
                  </button>
                )}
                {!isSelf && (
                  <button
                    type="button"
                    className="mini-action-btn danger"
                    onClick={() => setKickConfirmId(player.id)}
                    aria-label={`${player.nickname} oyuncusunu odadan çıkar`}
                    title="Odadan çıkar"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const emptySlotsA = Math.max(0, teamCapacity - teamA.length);
  const emptySlotsB = Math.max(0, teamCapacity - teamB.length);
  const currentFieldType = room.settings.fieldType ?? DEFAULT_FIELD_TYPE;
  const currentFieldTheme = getFieldTheme(currentFieldType);

  const teamAFootLabel =
    myPlayer?.role === 'A'
      ? 'Bu Takımdasın'
      : teamA.length >= teamCapacity
        ? 'Takım Dolu'
        : myPlayer?.role === 'B'
          ? 'Takım Değiştir'
          : `Katıl · ${teamAName}`;

  const teamAFootTitle =
    myPlayer?.role === 'A'
      ? `Bu takımdasın · ${teamAName}`
      : teamA.length >= teamCapacity
        ? `Takım Dolu · ${teamAName}`
        : myPlayer?.role === 'B'
          ? `${teamAName} takımına geç`
          : `Katıl · ${teamAName}`;

  const teamBFootLabel =
    myPlayer?.role === 'B'
      ? 'Bu Takımdasın'
      : teamB.length >= teamCapacity
        ? 'Takım Dolu'
        : myPlayer?.role === 'A'
          ? 'Takım Değiştir'
          : `Katıl · ${teamBName}`;

  const teamBFootTitle =
    myPlayer?.role === 'B'
      ? `Bu takımdasın · ${teamBName}`
      : teamB.length >= teamCapacity
        ? `Takım Dolu · ${teamBName}`
        : myPlayer?.role === 'A'
          ? `${teamBName} takımına geç`
          : `Katıl · ${teamBName}`;

  return (
    <div className="app-shell">
      <header className="lobby-header">
        <div className="lobby-header-left">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLeave}>
            <ArrowLeftIcon size={15} />
            Çık
          </button>

          <BrandMark compact />

          <span className="header-vdivider" aria-hidden="true" />

          <h1 className="lobby-room-title">
            <span>{room.name}</span>
            {room.hasPassword && (
              <span title="Şifreli oda" style={{ color: 'var(--status-warning)', display: 'inline-flex' }}>
                <LockIcon size={15} />
              </span>
            )}
          </h1>

          <span className="badge badge-format">{room.settings.format}</span>
          {room.isTraining && <span className="badge badge-training">Antrenman</span>}
        </div>

        <div className="lobby-header-right">
          <button
            type="button"
            className="code-chip"
            onClick={() => void handleCopyCode()}
            title="Oda kodunu kopyala"
          >
            <span>#{room.code}</span>
            {copiedCode ? (
              <CheckIcon style={{ color: 'var(--status-success)' }} />
            ) : (
              <CopyIcon style={{ color: 'var(--text-secondary)' }} />
            )}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${copiedLink ? 'btn-success' : 'btn-secondary'}`}
            onClick={() => void handleCopyInvite()}
          >
            {copiedLink ? <CheckIcon size={14} /> : <LinkIcon size={14} />}
            {copiedLink ? 'Kopyalandı ✓' : 'Davet Linkini Kopyala'}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            title={muted ? 'Sesi aç' : 'Sesi kapat'}
          >
            {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
          </button>
        </div>
      </header>

      <main className="lobby-content">
        <div className="lobby-main-col">
          <CosmeticPickerBar
            value={myCosmetic}
            colorPreset={myColorPreset}
            disabled={room.status !== 'waiting' || savingCosmetic}
            onSelect={(next) => void handleSelectCosmetic(next)}
          />

          <section className="teams-grid" aria-label="Takımlar ve izleyiciler">
          {/* Team A */}
          <div className="team-col">
            <div className="team-col-bar team-a" />
            <div className="team-col-head">
              <div className="team-head-left">
                <TeamColorPicker
                  selectedColorId={teamAColorId}
                  lockedColorId={teamBColorId}
                  canEdit={canEditTeamA}
                  teamLabel={teamAName}
                  onSelectColor={(colorId) => void handleUpdateTeamColor('A', colorId)}
                />
                <InlineTeamNameEditor
                  name={teamAName}
                  colorCssVar="var(--team-a-bright)"
                  canEdit={canEditTeamA}
                  onSave={(nextName) => handleUpdateTeamName('A', nextName)}
                />
              </div>
              <span className="badge badge-muted tabular-nums">
                {teamA.length}/{teamCapacity}
              </span>
            </div>

            <div className="team-col-body">
              {teamA.map(renderPlayerCard)}
              {Array.from({ length: emptySlotsA }).map((_, i) => (
                <div key={`empty-a-${i}`} className="empty-slot">
                  Boş Slot
                </div>
              ))}
            </div>

            <div className="team-col-foot">
              <button
                type="button"
                className="btn btn-team-a btn-sm btn-full"
                disabled={myPlayer?.role === 'A' || teamA.length >= teamCapacity}
                onClick={() => void handleSwitchRole('A')}
                title={teamAFootTitle}
              >
                <span className="btn-ellipsis">{teamAFootLabel}</span>
              </button>
            </div>
          </div>

          {/* Spectators */}
          <div className="team-col spectator-col">
            <div className="team-col-bar spectator" />
            <div className="team-col-head">
              <h2 className="team-col-title" style={{ color: 'var(--spectator-bright)' }}>
                <span className="team-dot team-dot-s" />
                İzleyiciler
              </h2>
              <span className="badge badge-muted tabular-nums">{spectators.length}</span>
            </div>

            <div className="team-col-body">
              {spectators.length === 0 ? (
                <div className="empty-slot">İzleyici yok</div>
              ) : (
                spectators.map(renderPlayerCard)
              )}
            </div>

            <div className="team-col-foot">
              <button
                type="button"
                className="btn btn-spectator btn-sm btn-full"
                disabled={myPlayer?.role === 'spectator'}
                onClick={() => void handleSwitchRole('spectator')}
              >
                {myPlayer?.role === 'spectator' ? 'İzleyicisin' : 'İzleyici Ol'}
              </button>
            </div>
          </div>

          {/* Team B */}
          <div className="team-col">
            <div className="team-col-bar team-b" />
            <div className="team-col-head">
              <div className="team-head-left">
                <TeamColorPicker
                  selectedColorId={teamBColorId}
                  lockedColorId={teamAColorId}
                  canEdit={canEditTeamB}
                  teamLabel={teamBName}
                  onSelectColor={(colorId) => void handleUpdateTeamColor('B', colorId)}
                />
                <InlineTeamNameEditor
                  name={teamBName}
                  colorCssVar="var(--team-b-bright)"
                  canEdit={canEditTeamB}
                  onSave={(nextName) => handleUpdateTeamName('B', nextName)}
                />
              </div>
              <span className="badge badge-muted tabular-nums">
                {teamB.length}/{teamCapacity}
              </span>
            </div>

            <div className="team-col-body">
              {teamB.map(renderPlayerCard)}
              {Array.from({ length: emptySlotsB }).map((_, i) => (
                <div key={`empty-b-${i}`} className="empty-slot">
                  Boş Slot
                </div>
              ))}
            </div>

            <div className="team-col-foot">
              <button
                type="button"
                className="btn btn-team-b btn-sm btn-full"
                disabled={myPlayer?.role === 'B' || teamB.length >= teamCapacity}
                onClick={() => void handleSwitchRole('B')}
                title={teamBFootTitle}
              >
                <span className="btn-ellipsis">{teamBFootLabel}</span>
              </button>
            </div>
          </div>
        </section>
        </div>

        {/* Lobby Chat Sidebar */}
        <aside className="lobby-chat" aria-label="Lobi sohbeti">
          <div className="panel-header" style={{ padding: '12px 16px' }}>
            <h2 className="panel-title" style={{ fontSize: 14 }}>
              Sohbet
            </h2>
          </div>

          <div className="chat-messages">
            {chatMessages.length === 0 ? (
              <div className="chat-msg chat-msg-system">
                Sohbete hoş geldin. Takımını seç ve maça hazırlan.
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`chat-msg${msg.senderRole === 'system' ? ' chat-msg-system' : ''}`}
                >
                  {msg.senderRole === 'system' ? (
                    <span>{msg.text}</span>
                  ) : (
                    <>
                      <span className={`chat-msg-sender role-${msg.senderRole}`}>
                        {msg.senderNickname}:
                      </span>
                      <span>{msg.text}</span>
                    </>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          <form className="chat-input-area" onSubmit={handleSendChat}>
            {chatError && (
              <div className="field-error" role="alert" style={{ fontSize: 12 }}>
                <AlertIcon size={13} />
                <span>{chatError}</span>
              </div>
            )}
            <div className="chat-input-row">
              <input
                type="text"
                className="input"
                placeholder="Mesaj yaz..."
                maxLength={VALIDATION.chatMaxLength}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                aria-label="Lobi sohbet mesajı"
              />
              <button
                type="submit"
                className="icon-btn"
                style={{ width: 38, height: 38 }}
                disabled={!chatText.trim()}
                aria-label="Gönder"
              >
                <SendIcon />
              </button>
            </div>
          </form>
        </aside>
      </main>

      <footer className="lobby-footer">
        <div className="lobby-settings-group">
          {isHost ? (
            <>
              <div className="lobby-setting-item">
                <span className="lobby-setting-label">Format</span>
                <SegmentedControl
                  ariaLabel="Maç Formatı"
                  compact
                  options={FORMAT_OPTIONS}
                  value={room.settings.format}
                  onChange={(format) => void handleSettingChange({ format })}
                />
              </div>

              <div className="lobby-setting-item">
                <span className="lobby-setting-label">Süre</span>
                <SegmentedControl
                  ariaLabel="Maç Süresi"
                  compact
                  options={DURATION_SEG_OPTIONS}
                  value={room.settings.durationSeconds}
                  onChange={(durationSeconds) => void handleSettingChange({ durationSeconds })}
                />
              </div>

              <div className="lobby-setting-item">
                <span className="lobby-setting-label">Gol</span>
                <SegmentedControl
                  ariaLabel="Gol Limiti"
                  compact
                  options={SCORE_SEG_OPTIONS}
                  value={room.settings.scoreLimit}
                  onChange={(scoreLimit) => void handleSettingChange({ scoreLimit })}
                />
              </div>

              <div className="lobby-setting-item lobby-setting-item-field">
                <span className="lobby-setting-label">Saha</span>
                <SegmentedControl
                  ariaLabel="Saha Tipi"
                  compact
                  options={FIELD_SEG_OPTIONS}
                  value={currentFieldType}
                  onChange={(fieldType) => void handleSettingChange({ fieldType })}
                />
              </div>

              <div className="lobby-setting-item lobby-setting-item-powerup">
                <span className="lobby-setting-label lobby-setting-label-icon">
                  <ZapIcon size={12} />
                  Süper Şut
                </span>
                <SegmentedControl
                  ariaLabel="Süper Şut"
                  compact
                  options={POWERUP_SEG_OPTIONS}
                  value={room.settings.powerShotEnabled ?? true}
                  onChange={(powerShotEnabled) =>
                    void handleSettingChange({ powerShotEnabled })
                  }
                />
              </div>

              <div className="lobby-setting-item lobby-setting-item-powerup">
                <span className="lobby-setting-label lobby-setting-label-icon">
                  <ShieldIcon size={12} />
                  Süper Kalkan
                </span>
                <SegmentedControl
                  ariaLabel="Süper Kalkan"
                  compact
                  options={POWERUP_SEG_OPTIONS}
                  value={room.settings.superKeeperEnabled ?? true}
                  onChange={(superKeeperEnabled) =>
                    void handleSettingChange({ superKeeperEnabled })
                  }
                />
              </div>
            </>
          ) : (
            <>
              <span className="badge badge-format">{room.settings.format}</span>
              <span className="badge badge-muted">
                Süre: {formatDurationLabel(room.settings.durationSeconds)}
              </span>
              <span className="badge badge-muted">
                Hedef: {formatScoreLimitLabel(room.settings.scoreLimit)}
              </span>
              <span
                className="badge badge-field"
                title={`Saha: ${currentFieldTheme.label}`}
              >
                <span
                  className="field-badge-dot"
                  style={{ backgroundColor: currentFieldTheme.badgeDot }}
                  aria-hidden="true"
                />
                Saha: {currentFieldTheme.label}
              </span>
              <span
                className={`badge ${
                  (room.settings.powerShotEnabled ?? true) ? 'badge-warning' : 'badge-muted'
                }`}
              >
                <ZapIcon size={11} />
                Süper Şut: {(room.settings.powerShotEnabled ?? true) ? 'Aktif' : 'Pasif'}
              </span>
              <span
                className={`badge ${
                  (room.settings.superKeeperEnabled ?? true) ? 'badge-success' : 'badge-muted'
                }`}
              >
                <ShieldIcon size={11} />
                Süper Kalkan: {(room.settings.superKeeperEnabled ?? true) ? 'Aktif' : 'Pasif'}
              </span>
            </>
          )}
        </div>

        <div className="lobby-start-group">
          {isHost ? (
            <>
              {!canStart && (
                <span className="lobby-start-hint">
                  {canStartTraining
                    ? 'Maç için iki takımda da oyuncu gerekir veya tek başına Antrenman başlatabilirsin'
                    : 'Maç için iki takımda da oyuncu, antrenman için en az 1 aktif oyuncu gerekli'}
                </span>
              )}
              {canStartTraining && (
                <button
                  type="button"
                  className="btn btn-training btn-lg"
                  disabled={startingMode !== null}
                  onClick={() => void handleStartTraining()}
                  title="Mevcut oyuncularla antrenman başlat"
                >
                  {startingMode === 'training' ? (
                    <span className="spinner" aria-hidden="true" />
                  ) : (
                    <TargetIcon size={15} />
                  )}
                  {startingMode === 'training' ? 'Başlatılıyor...' : 'Antrenman Başlat'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={!canStart || startingMode !== null}
                onClick={() => void handleStartMatch()}
                title={!canStart ? 'Her iki takımda en az 1 oyuncu gerekli' : 'Maçı başlat'}
              >
                {startingMode === 'match' ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <PlayIcon size={15} />
                )}
                {startingMode === 'match' ? 'Başlatılıyor...' : 'Maçı Başlat'}
              </button>
            </>
          ) : (
            <span className="lobby-start-hint">
              Host&apos;un maçı başlatması bekleniyor...
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
