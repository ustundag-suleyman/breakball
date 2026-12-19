import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  MATCH_FORMATS,
  VALIDATION,
  validateNickname,
  type CosmeticId,
  type ErrorCode,
  type FieldType,
  type MatchDurationOption,
  type MatchFormat,
  type RoomSummary,
  type ScoreLimitOption,
} from '@breakball/shared';
import { useSocket } from '../context/SocketContext.tsx';
import { useSound } from '../context/SoundContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { CreateLobbyModal } from '../components/CreateLobbyModal.tsx';
import { PasswordPromptModal } from '../components/PasswordPromptModal.tsx';
import { ControlsFooterBar } from '../components/ControlsFooterBar.tsx';
import { BrandMark } from '../components/BrandMark.tsx';
import { SegmentedControl } from '../components/SegmentedControl.tsx';
import {
  AlertIcon,
  LockIcon,
  PitchEmptyIcon,
  PlusIcon,
  RefreshIcon,
  TargetIcon,
  VolumeOffIcon,
  VolumeOnIcon,
  ZapIcon,
} from '../components/Icons.tsx';
import { getFieldTheme } from '../game/arenaPalette.ts';
import { extractRoomCodeInput } from '../utils/format.ts';

type RoomFilter = 'all' | 'waiting' | 'open';

const QUICK_MATCH_FORMAT_OPTIONS = MATCH_FORMATS.map((f) => ({ value: f, label: f }));

interface HomePageProps {
  nickname: string;
  cosmetic: CosmeticId;
  onNicknameChange: (next: string) => void;
  onNavigateRoom: (code: string) => void;
}

export function HomePage({ nickname, cosmetic, onNicknameChange, onNavigateRoom }: HomePageProps) {
  const {
    connectionStatus,
    pingMs,
    rooms,
    roomsLoaded,
    reconnectNow,
    refreshRooms,
    checkRoom,
    createRoom,
    joinRoom,
    quickMatch,
    startTraining,
  } = useSocket();
  const { muted, toggleMute } = useSound();
  const { pushToast } = useToast();

  const [nickError, setNickError] = useState<string | null>(null);
  const [quickMatchFormat, setQuickMatchFormat] = useState<MatchFormat>('1v1');
  const [quickMatching, setQuickMatching] = useState(false);
  const [quickMatchNotice, setQuickMatchNotice] = useState<string | null>(null);
  const [startingTraining, setStartingTraining] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [joiningCode, setJoiningCode] = useState<string | null>(null);
  const [filter, setFilter] = useState<RoomFilter>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<{
    code: string;
    room: RoomSummary | null;
  } | null>(null);

  const nickInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.title = 'breakball';
  }, []);

  const nickValidation = useMemo(() => validateNickname(nickname), [nickname]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (filter === 'waiting' && r.status !== 'waiting') return false;
      if (filter === 'open' && r.hasPassword) return false;
      return true;
    });
  }, [rooms, filter]);

  const ensureValidNickname = (): string | null => {
    const check = validateNickname(nickname);
    if (!check.valid) {
      setNickError(check.error ?? 'Kullanıcı adı 2–16 karakter olmalıdır.');
      nickInputRef.current?.focus();
      return null;
    }
    setNickError(null);
    if (check.value !== nickname) {
      onNicknameChange(check.value);
    }
    return check.value;
  };

  const isBusyAction = quickMatching || startingTraining || joiningCode !== null;

  const handleQuickMatch = async () => {
    if (isBusyAction) return;
    const validNick = ensureValidNickname();
    if (!validNick) return;
    if (connectionStatus !== 'connected') {
      pushToast('Sunucuya bağlanılamadı. Bağlantı kurulduğunda tekrar dene.', 'danger');
      return;
    }

    setQuickMatchNotice(null);
    setQuickMatching(true);
    const res = await quickMatch({
      nickname: validNick,
      cosmetic,
      format: quickMatchFormat,
    });
    setQuickMatching(false);

    if (res.ok) {
      pushToast('Uygun odaya katıldın!', 'success');
      onNavigateRoom(res.data.room.code);
      return;
    }

    if (res.error.code === 'NO_AVAILABLE_ROOM') {
      const msg = res.error.message || `${quickMatchFormat} için uygun oda bulunamadı.`;
      setQuickMatchNotice(msg);
      pushToast(msg, 'warning');
      return;
    }

    pushToast(res.error.message, 'danger');
  };

  const handleStartTraining = async () => {
    if (isBusyAction) return;
    const validNick = ensureValidNickname();
    if (!validNick) return;
    if (connectionStatus !== 'connected') {
      pushToast('Sunucuya bağlanılamadı. Bağlantı kurulduğunda tekrar dene.', 'danger');
      return;
    }

    setQuickMatchNotice(null);
    setStartingTraining(true);
    const res = await startTraining({
      nickname: validNick,
      cosmetic,
      format: quickMatchFormat,
    });
    setStartingTraining(false);

    if (res.ok) {
      onNavigateRoom(res.data.room.code);
      return;
    }

    pushToast(res.error.message, 'danger');
  };

  const handleOpenCreateModal = () => {
    if (isBusyAction) return;
    setQuickMatchNotice(null);
    if (!ensureValidNickname()) return;
    if (connectionStatus !== 'connected') {
      pushToast('Sunucuya bağlanılamadı. Bağlantı kurulduğunda tekrar dene.', 'danger');
      return;
    }
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (payload: {
    name: string;
    format: MatchFormat;
    fieldType: FieldType;
    durationSeconds: MatchDurationOption;
    scoreLimit: ScoreLimitOption;
    powerShotEnabled: boolean;
    superKeeperEnabled: boolean;
    password?: string;
  }) => {
    const validNick = ensureValidNickname();
    if (!validNick) {
      return { ok: false, error: 'Geçerli bir kullanıcı adı gir.' };
    }
    const res = await createRoom({
      nickname: validNick,
      cosmetic,
      name: payload.name,
      format: payload.format,
      fieldType: payload.fieldType,
      durationSeconds: payload.durationSeconds,
      scoreLimit: payload.scoreLimit,
      powerShotEnabled: payload.powerShotEnabled,
      superKeeperEnabled: payload.superKeeperEnabled,
      password: payload.password,
    });
    if (res.ok) {
      setCreateOpen(false);
      onNavigateRoom(res.data.room.code);
      return { ok: true };
    }
    return { ok: false, error: res.error.message };
  };

  const attemptJoinRoom = async (code: string, knownSummary?: RoomSummary | null) => {
    if (isBusyAction) return;
    setQuickMatchNotice(null);
    const validNick = ensureValidNickname();
    if (!validNick) return;

    if (connectionStatus !== 'connected') {
      pushToast('Sunucuya bağlanılamadı. Yeniden deneniyor...', 'danger');
      return;
    }

    setJoiningCode(code);

    let summary = knownSummary ?? rooms.find((r) => r.code === code) ?? null;
    if (!summary) {
      const checkRes = await checkRoom(code);
      if (!checkRes.ok) {
        setJoiningCode(null);
        if (checkRes.error.code === 'ROOM_NOT_FOUND') {
          setCodeError('Bu kodla eşleşen aktif bir oda bulunamadı.');
          pushToast('Bu oda artık mevcut değil veya kapandı.', 'danger');
        } else {
          pushToast(checkRes.error.message, 'danger');
        }
        return;
      }
      summary = checkRes.data.room;
    }

    if (summary.hasPassword) {
      setJoiningCode(null);
      setPasswordTarget({ code: summary.code, room: summary });
      return;
    }

    const res = await joinRoom({
      nickname: validNick,
      cosmetic,
      code: summary.code,
    });
    setJoiningCode(null);

    if (res.ok) {
      onNavigateRoom(res.data.room.code);
      return;
    }

    if (res.error.code === 'INVALID_PASSWORD') {
      setPasswordTarget({ code: summary.code, room: summary });
    } else if (res.error.code === 'ROOM_NOT_FOUND') {
      pushToast('Bu oda artık mevcut değil veya kapandı.', 'danger');
      void refreshRooms();
    } else if (res.error.code === 'ROOM_FULL' || res.error.code === 'TEAM_FULL') {
      pushToast('Oda kapasitesi dolu. Yer açıldığında tekrar deneyebilirsin.', 'warning');
    } else {
      pushToast(res.error.message, 'danger');
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const extracted = extractRoomCodeInput(codeInput);
    if (extracted.length !== VALIDATION.roomCodeLength) {
      setCodeError(`Oda kodu ${VALIDATION.roomCodeLength} karakter olmalıdır.`);
      return;
    }
    setCodeError(null);
    await attemptJoinRoom(extracted);
  };

  const handlePasswordSubmit = async (
    password: string
  ): Promise<{ ok: boolean; errorCode?: ErrorCode; message?: string }> => {
    if (!passwordTarget) return { ok: false };
    const validNick = ensureValidNickname();
    if (!validNick) return { ok: false, message: 'Geçersiz kullanıcı adı.' };

    const res = await joinRoom({
      nickname: validNick,
      cosmetic,
      code: passwordTarget.code,
      password,
    });

    if (res.ok) {
      const targetCode = res.data.room.code;
      setPasswordTarget(null);
      onNavigateRoom(targetCode);
      return { ok: true };
    }

    if (res.error.code === 'ROOM_NOT_FOUND') {
      setPasswordTarget(null);
      pushToast('Bu oda artık mevcut değil veya kapandı.', 'danger');
      void refreshRooms();
      return { ok: false, errorCode: res.error.code, message: res.error.message };
    }

    return { ok: false, errorCode: res.error.code, message: res.error.message };
  };

  return (
    <div className="app-shell">
      <header className="top-header">
        <BrandMark onClick={() => {}} />

        <div className="top-header-right">
          {connectionStatus === 'connected' ? (
            <span className="badge badge-success tabular-nums" title="Sunucu bağlantısı aktif">
              <span className="status-dot" />
              Bağlı{pingMs !== null ? ` · ${pingMs} ms` : ''}
            </span>
          ) : connectionStatus === 'connecting' ? (
            <span className="badge badge-warning">
              <span className="status-dot" />
              Bağlanıyor...
            </span>
          ) : (
            <span className="badge badge-danger">
              <span className="status-dot" />
              Çevrimdışı
            </span>
          )}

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

      <main className="home-main">
        {/* Left Panel: Player Identity & Quick Actions */}
        <section className="panel identity-card" aria-label="Oyuncu kimliği ve hızlı aksiyonlar">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p className="section-eyebrow">Oyuncu Kimliği</p>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Hesap açmadan kullanıcı adını belirle ve sahaya çık.
            </div>
          </div>

          <div className="field">
            <div className="field-label-row">
              <label htmlFor="nickname-input" className="field-label">
                Kullanıcı Adı
              </label>
              <span className="field-optional tabular-nums">
                {nickname.trim().length}/{VALIDATION.nicknameMaxLength}
              </span>
            </div>
            <input
              ref={nickInputRef}
              id="nickname-input"
              type="text"
              className={`input${nickError ? ' input-error' : ''}`}
              placeholder="Kaptan_99"
              maxLength={VALIDATION.nicknameMaxLength}
              value={nickname}
              onChange={(e) => {
                onNicknameChange(e.target.value);
                if (nickError) setNickError(null);
              }}
              onBlur={() => {
                if (nickname.trim().length === 0) {
                  setNickError(null);
                  return;
                }
                const check = validateNickname(nickname);
                if (!check.valid) {
                  setNickError(check.error ?? 'Geçersiz kullanıcı adı.');
                } else {
                  setNickError(null);
                  if (check.value !== nickname) {
                    onNicknameChange(check.value);
                  }
                }
              }}
            />
            {nickError ? (
              <div className="field-error" role="alert">
                <AlertIcon />
                <span>{nickError}</span>
              </div>
            ) : nickValidation.valid ? (
              <span className="field-hint field-hint-success">
                2–16 karakter · tarayıcıya kaydedildi
              </span>
            ) : (
              <span className="field-hint">
                2–16 karakter; harf, rakam, boşluk, &quot;_&quot; ve &quot;-&quot;
              </span>
            )}
          </div>

          <div className="quick-match-box">
            <div className="quick-match-head">
              <span className="section-eyebrow">Hızlı Maç</span>
              <span className="quick-match-hint">Uygun açık odaya gir</span>
            </div>
            <SegmentedControl
              ariaLabel="Hızlı Maç Formatı"
              compact
              options={QUICK_MATCH_FORMAT_OPTIONS}
              value={quickMatchFormat}
              onChange={(nextFormat) => {
                setQuickMatchFormat(nextFormat);
                if (quickMatchNotice) setQuickMatchNotice(null);
              }}
              disabled={isBusyAction}
            />
            <button
              type="button"
              className="btn btn-primary btn-lg btn-full"
              disabled={isBusyAction}
              onClick={() => void handleQuickMatch()}
            >
              {quickMatching ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Eşleşiyor...
                </>
              ) : (
                <>
                  <ZapIcon size={16} />
                  Hızlı Maç
                </>
              )}
            </button>
            {quickMatchNotice && (
              <div className="quick-match-notice" role="status" aria-live="polite">
                <AlertIcon size={14} />
                <span>{quickMatchNotice}</span>
              </div>
            )}
          </div>

          <div className="home-secondary-actions">
            <button
              type="button"
              className="btn btn-secondary btn-full"
              disabled={isBusyAction}
              onClick={handleOpenCreateModal}
            >
              <PlusIcon size={16} />
              Lobi Oluştur
            </button>

            <button
              type="button"
              className="btn btn-training btn-full"
              disabled={isBusyAction}
              onClick={() => void handleStartTraining()}
            >
              {startingTraining ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Antrenman açılıyor...
                </>
              ) : (
                <>
                  <TargetIcon size={16} />
                  Tek Kişilik Antrenman
                </>
              )}
            </button>
          </div>

          <div className="divider-label">veya</div>

          <form onSubmit={handleJoinByCode} className="field">
            <label htmlFor="join-code-input" className="field-label">
              Oda Kodu ile Katıl
            </label>
            <div className="join-code-row">
              <input
                id="join-code-input"
                type="text"
                className={`input input-code${codeError ? ' input-error' : ''}`}
                placeholder="A7K9P2"
                value={codeInput}
                onChange={(e) => {
                  const extracted = extractRoomCodeInput(e.target.value);
                  setCodeInput(extracted);
                  if (codeError) setCodeError(null);
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text');
                  if (pasted.includes('/room/')) {
                    e.preventDefault();
                    setCodeInput(extractRoomCodeInput(pasted));
                    setCodeError(null);
                  }
                }}
                maxLength={64}
              />
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={isBusyAction}
              >
                {joiningCode && joiningCode === codeInput ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  'Katıl'
                )}
              </button>
            </div>
            {codeError ? (
              <div className="field-error" role="alert">
                <AlertIcon />
                <span>{codeError}</span>
              </div>
            ) : (
              <span className="field-hint">
                6 haneli kodu yaz veya davet linkini doğrudan yapıştır.
              </span>
            )}
          </form>
        </section>

        {/* Right Panel: Live Open Rooms */}
        <section className="panel rooms-panel" aria-label="Açık odalar listesi">
          <div className="panel-header" style={{ flexWrap: 'wrap' }}>
            <h2 className="panel-title">
              <span>Açık Odalar</span>
              <span className="badge badge-muted tabular-nums">{rooms.length}</span>
            </h2>

            <div className="filter-pills" role="tablist" aria-label="Oda filtresi">
              {(
                [
                  { id: 'all', label: 'Tümü' },
                  { id: 'waiting', label: 'Bekliyor' },
                  { id: 'open', label: 'Şifresiz' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={`filter-pill${filter === item.id ? ' active' : ''}`}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rooms-list-body">
            {connectionStatus === 'disconnected' && !roomsLoaded ? (
              <div className="empty-state">
                <div className="empty-state-icon" style={{ color: 'var(--status-danger)' }}>
                  <AlertIcon size={24} />
                </div>
                <h3>Sunucuya bağlanılamadı</h3>
                <p>Bağlantı otomatik olarak yeniden deneniyor. İstersen hemen tetikleyebilirsin.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={reconnectNow}>
                  <RefreshIcon />
                  Tekrar Dene
                </button>
              </div>
            ) : !roomsLoaded ? (
              <>
                <div className="skeleton-row" />
                <div className="skeleton-row" />
                <div className="skeleton-row" />
                <div className="skeleton-row" />
              </>
            ) : filteredRooms.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <PitchEmptyIcon />
                </div>
                <h3>
                  {rooms.length === 0 ? 'Şu an açık oda yok' : 'Bu filtreye uygun oda yok'}
                </h3>
                <p>
                  {rooms.length === 0
                    ? 'İlk lobiyi oluştur ve davet linkini arkadaşlarınla paylaş.'
                    : 'Diğer filtreleri kontrol edebilir veya yeni bir lobi kurabilirsin.'}
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleOpenCreateModal}
                >
                  <PlusIcon size={14} />
                  Lobi Oluştur
                </button>
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isSpectate =
                  room.status === 'playing' || room.playerCount >= room.maxPlayers;
                const isBusy = joiningCode === room.code;
                const fieldTheme = getFieldTheme(room.settings?.fieldType);
                const powerShotOn = room.settings?.powerShotEnabled ?? true;
                const superKeeperOn = room.settings?.superKeeperEnabled ?? true;
                const powerupOffLabel =
                  !powerShotOn && !superKeeperOn
                    ? 'Süper Güç Yok'
                    : !powerShotOn
                      ? 'Süper Şut Yok'
                      : !superKeeperOn
                        ? 'Süper Kalkan Yok'
                        : null;
                return (
                  <div key={room.code} className="room-row">
                    <div className="room-row-info">
                      <div className="room-row-title">
                        <span className="room-row-name">{room.name}</span>
                        {room.hasPassword && (
                          <span title="Şifreli oda" style={{ color: 'var(--status-warning)', display: 'inline-flex' }}>
                            <LockIcon size={14} />
                          </span>
                        )}
                      </div>
                      <div className="room-row-sub">
                        <span className="room-code-mini">#{room.code}</span>
                        <span>·</span>
                        <span>Host: {room.hostNickname || '—'}</span>
                        {room.spectatorCount > 0 && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">{room.spectatorCount} izleyici</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="room-row-meta">
                      {powerupOffLabel && (
                        <span
                          className="badge badge-muted badge-powerup-off"
                          title={
                            !powerShotOn && !superKeeperOn
                              ? 'Süper Şut ve Süper Kalkan pasif'
                              : `${powerupOffLabel} (pasif)`
                          }
                        >
                          {powerupOffLabel}
                        </span>
                      )}
                      <span
                        className="badge badge-field"
                        title={`Saha: ${fieldTheme.label}`}
                      >
                        <span
                          className="field-badge-dot"
                          style={{ backgroundColor: fieldTheme.badgeDot }}
                          aria-hidden="true"
                        />
                        {fieldTheme.shortLabel}
                      </span>
                      <span className="badge badge-format">{room.format}</span>
                      <span
                        className="room-capacity tabular-nums"
                        title="Aktif oyuncu / kapasite"
                      >
                        {room.playerCount}/{room.maxPlayers}
                      </span>
                      {room.status === 'waiting' ? (
                        <span className="badge badge-success">
                          <span className="status-dot" />
                          Bekliyor
                        </span>
                      ) : (
                        <span className="badge badge-warning">
                          <span className="status-dot" />
                          Oyunda
                        </span>
                      )}
                    </div>

                    <div>
                      <button
                        type="button"
                        className={`btn btn-sm ${isSpectate ? 'btn-secondary' : 'btn-primary'}`}
                        disabled={isBusyAction}
                        onClick={() => void attemptJoinRoom(room.code, room)}
                      >
                        {isBusy && <span className="spinner" aria-hidden="true" />}
                        {isSpectate ? 'İzle' : 'Katıl'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      <ControlsFooterBar />

      <CreateLobbyModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        nickname={nickname}
        onSubmit={handleCreateSubmit}
      />

      <PasswordPromptModal
        open={passwordTarget !== null}
        room={passwordTarget?.room ?? null}
        code={passwordTarget?.code ?? ''}
        onClose={() => setPasswordTarget(null)}
        onSubmit={handlePasswordSubmit}
      />
    </div>
  );
}
