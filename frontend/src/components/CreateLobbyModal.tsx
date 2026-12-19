import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  DEFAULT_MATCH_SETTINGS,
  DURATION_OPTIONS,
  FIELD_TYPES,
  MATCH_FORMATS,
  SCORE_LIMIT_OPTIONS,
  VALIDATION,
  validateRoomName,
  validateRoomPassword,
  type FieldType,
  type MatchDurationOption,
  type MatchFormat,
  type ScoreLimitOption,
} from '@breakball/shared';
import { Modal } from './Modal.tsx';
import { SegmentedControl } from './SegmentedControl.tsx';
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon, ShieldIcon, ZapIcon } from './Icons.tsx';
import { FIELD_THEMES } from '../game/arenaPalette.ts';
import {
  formatDurationLabel,
  formatFieldHint,
  formatScoreLimitLabel,
} from '../utils/format.ts';

interface CreateLobbyModalProps {
  open: boolean;
  onClose: () => void;
  nickname: string;
  onSubmit: (payload: {
    name: string;
    format: MatchFormat;
    fieldType: FieldType;
    durationSeconds: MatchDurationOption;
    scoreLimit: ScoreLimitOption;
    powerShotEnabled: boolean;
    superKeeperEnabled: boolean;
    password?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const FORMAT_OPTIONS = MATCH_FORMATS.map((f) => ({ value: f, label: f }));
const DURATION_SEG_OPTIONS = DURATION_OPTIONS.map((d) => ({
  value: d,
  label: formatDurationLabel(d),
}));
const SCORE_SEG_OPTIONS = SCORE_LIMIT_OPTIONS.map((s) => ({
  value: s,
  label: s === 0 ? '∞' : `${s}`,
  title: formatScoreLimitLabel(s),
}));
const POWERUP_TOGGLE_OPTIONS = [
  { value: true, label: 'Aktif' },
  { value: false, label: 'Pasif' },
] as const;

const PARQUET_PREVIEW_ROWS: readonly (readonly { w: number; color: string }[])[] = [
  [
    { w: 34, color: '#d6aa6b' },
    { w: 38, color: '#c69553' },
    { w: 28, color: '#ddb375' },
  ],
  [
    { w: 22, color: '#ce9f5e' },
    { w: 42, color: '#d2a463' },
    { w: 36, color: '#c18f4d' },
  ],
  [
    { w: 40, color: '#c69553' },
    { w: 30, color: '#ddb375' },
    { w: 30, color: '#ce9f5e' },
  ],
  [
    { w: 26, color: '#d2a463' },
    { w: 40, color: '#c18f4d' },
    { w: 34, color: '#d6aa6b' },
  ],
  [
    { w: 36, color: '#ddb375' },
    { w: 34, color: '#ce9f5e' },
    { w: 30, color: '#c69553' },
  ],
];

export function CreateLobbyModal({ open, onClose, nickname, onSubmit }: CreateLobbyModalProps) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<MatchFormat>(DEFAULT_MATCH_SETTINGS.format);
  const [fieldType, setFieldType] = useState<FieldType>(DEFAULT_MATCH_SETTINGS.fieldType);
  const [durationSeconds, setDurationSeconds] = useState<MatchDurationOption>(
    DEFAULT_MATCH_SETTINGS.durationSeconds
  );
  const [scoreLimit, setScoreLimit] = useState<ScoreLimitOption>(
    DEFAULT_MATCH_SETTINGS.scoreLimit
  );
  const [powerShotEnabled, setPowerShotEnabled] = useState<boolean>(
    DEFAULT_MATCH_SETTINGS.powerShotEnabled
  );
  const [superKeeperEnabled, setSuperKeeperEnabled] = useState<boolean>(
    DEFAULT_MATCH_SETTINGS.superKeeperEnabled
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(nickname ? `${nickname} Odası`.slice(0, VALIDATION.roomNameMaxLength) : '');
      setFormat(DEFAULT_MATCH_SETTINGS.format);
      setFieldType(DEFAULT_MATCH_SETTINGS.fieldType);
      setDurationSeconds(DEFAULT_MATCH_SETTINGS.durationSeconds);
      setScoreLimit(DEFAULT_MATCH_SETTINGS.scoreLimit);
      setPowerShotEnabled(DEFAULT_MATCH_SETTINGS.powerShotEnabled);
      setSuperKeeperEnabled(DEFAULT_MATCH_SETTINGS.superKeeperEnabled);
      setPassword('');
      setShowPassword(false);
      setNameError(null);
      setPasswordError(null);
      setFormError(null);
      setSubmitting(false);
    }
  }, [open, nickname]);

  const handleFieldTypeKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (submitting) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFieldType(FIELD_TYPES[(idx + 1) % FIELD_TYPES.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFieldType(FIELD_TYPES[(idx - 1 + FIELD_TYPES.length) % FIELD_TYPES.length]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const nameCheck = validateRoomName(name);
    if (!nameCheck.valid) {
      setNameError(nameCheck.error ?? 'Oda adı en az 2 karakter olmalıdır.');
      return;
    }

    const passCheck = validateRoomPassword(password);
    if (!passCheck.valid) {
      setPasswordError(passCheck.error ?? 'Geçersiz şifre.');
      return;
    }

    setNameError(null);
    setPasswordError(null);
    setFormError(null);
    setSubmitting(true);

    const result = await onSubmit({
      name: nameCheck.value,
      format,
      fieldType,
      durationSeconds,
      scoreLimit,
      powerShotEnabled,
      superKeeperEnabled,
      password: passCheck.value ?? undefined,
    });

    if (!result.ok) {
      setSubmitting(false);
      setFormError(result.error ?? 'Oda oluşturulamadı. Lütfen tekrar dene.');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lobi Oluştur"
      size="md"
      disableClose={submitting}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            İptal
          </button>
          <button
            type="submit"
            form="create-lobby-form"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting && <span className="spinner" aria-hidden="true" />}
            {submitting ? 'Oluşturuluyor...' : 'Lobi Oluştur'}
          </button>
        </>
      }
    >
      <form id="create-lobby-form" onSubmit={handleSubmit} className="field" style={{ gap: 16 }}>
        <div className="field">
          <div className="field-label-row">
            <label htmlFor="create-room-name" className="field-label">
              Oda Adı *
            </label>
            <span className="field-optional tabular-nums">
              {name.trim().length}/{VALIDATION.roomNameMaxLength}
            </span>
          </div>
          <input
            id="create-room-name"
            data-autofocus="true"
            type="text"
            className={`input${nameError ? ' input-error' : ''}`}
            placeholder="Gece Stadyumu #1"
            maxLength={VALIDATION.roomNameMaxLength}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            onBlur={() => {
              const check = validateRoomName(name);
              setNameError(check.valid ? null : check.error ?? null);
            }}
            disabled={submitting}
          />
          {nameError && (
            <div className="field-error" role="alert">
              <AlertIcon />
              <span>{nameError}</span>
            </div>
          )}
        </div>

        <div className="field">
          <span className="field-label">Maç Formatı</span>
          <SegmentedControl
            ariaLabel="Maç Formatı"
            options={FORMAT_OPTIONS}
            value={format}
            onChange={setFormat}
            disabled={submitting}
          />
          <span className="field-hint">{formatFieldHint(format)}</span>
        </div>

        <div className="field">
          <span className="field-label">Saha Tipi (Görsel Tema)</span>
          <div
            className="field-type-grid"
            role="radiogroup"
            aria-label="Saha Tipi"
          >
            {FIELD_TYPES.map((ft, idx) => {
              const theme = FIELD_THEMES[ft];
              const selected = fieldType === ft;
              return (
                <button
                  key={ft}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  className="field-type-card"
                  onClick={() => setFieldType(ft)}
                  onKeyDown={(e) => handleFieldTypeKeyDown(e, idx)}
                >
                  <div className="field-type-preview" data-field={ft} aria-hidden="true">
                    {ft === 'parquet' ? (
                      <div className="field-type-preview-parquet">
                        {PARQUET_PREVIEW_ROWS.map((row, rowIdx) => (
                          <div key={rowIdx} className="field-type-preview-parquet-row">
                            {row.map((plank, pIdx) => (
                              <span
                                key={pIdx}
                                className="field-type-preview-parquet-plank"
                                style={{
                                  width: `${plank.w}%`,
                                  backgroundColor: plank.color,
                                }}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      [0, 1, 2, 3, 4].map((stripeIdx) => (
                        <span
                          key={stripeIdx}
                          className="field-type-preview-stripe"
                          style={{
                            backgroundColor:
                              stripeIdx % 2 === 0 ? theme.surfaceA : theme.surfaceB,
                          }}
                        />
                      ))
                    )}
                    <span
                      className="field-type-preview-midline"
                      style={{ backgroundColor: theme.line }}
                    />
                    <span
                      className="field-type-preview-circle"
                      style={{ borderColor: theme.lineStrong }}
                    />
                    {selected && (
                      <span className="field-type-check">
                        <CheckIcon size={11} />
                      </span>
                    )}
                  </div>
                  <div className="field-type-meta">
                    <span className="field-type-name">{theme.label}</span>
                    <span className="field-type-tagline">{theme.tagline}</span>
                  </div>
                </button>
              );
            })}
          </div>
          <span className="field-hint">Tüm sahalarda oyun fiziği standarttır.</span>
        </div>

        <div className="modal-two-col">
          <div className="field">
            <span className="field-label">Maç Süresi</span>
            <SegmentedControl
              ariaLabel="Maç Süresi"
              compact
              options={DURATION_SEG_OPTIONS}
              value={durationSeconds}
              onChange={setDurationSeconds}
              disabled={submitting}
            />
          </div>

          <div className="field">
            <span className="field-label">Gol Limiti</span>
            <SegmentedControl
              ariaLabel="Gol Limiti"
              compact
              options={SCORE_SEG_OPTIONS}
              value={scoreLimit}
              onChange={setScoreLimit}
              disabled={submitting}
            />
          </div>
        </div>

        <div className="field">
          <span className="field-label">Süper Güçler</span>
          <div className="modal-two-col">
            <div className="powerup-toggle-card">
              <span className="powerup-toggle-title is-powershot">
                <ZapIcon size={13} />
                Süper Şut
              </span>
              <SegmentedControl
                ariaLabel="Süper Şut"
                compact
                options={POWERUP_TOGGLE_OPTIONS}
                value={powerShotEnabled}
                onChange={setPowerShotEnabled}
                disabled={submitting}
              />
            </div>

            <div className="powerup-toggle-card">
              <span className="powerup-toggle-title is-superkeeper">
                <ShieldIcon size={13} />
                Süper Kalkan
              </span>
              <SegmentedControl
                ariaLabel="Süper Kalkan"
                compact
                options={POWERUP_TOGGLE_OPTIONS}
                value={superKeeperEnabled}
                onChange={setSuperKeeperEnabled}
                disabled={submitting}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="create-room-password" className="field-label">
              Oda Şifresi
            </label>
            <span className="field-optional">(İsteğe bağlı)</span>
          </div>
          <div className="input-wrap">
            <input
              id="create-room-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className={`input input-has-right${passwordError ? ' input-error' : ''}`}
              placeholder="Herkese açık için boş bırak"
              maxLength={VALIDATION.roomPasswordMaxLength}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              disabled={submitting}
            />
            <button
              type="button"
              className="input-right-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          {passwordError ? (
            <div className="field-error" role="alert">
              <AlertIcon />
              <span>{passwordError}</span>
            </div>
          ) : (
            <span className="field-hint">
              Boş bırakırsan oda herkese açık listelenir.
            </span>
          )}
        </div>

        {formError && (
          <div className="field-error" role="alert">
            <AlertIcon />
            <span>{formError}</span>
          </div>
        )}
      </form>
    </Modal>
  );
}
