import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_MATCH_SETTINGS,
  DURATION_OPTIONS,
  MATCH_FORMATS,
  SCORE_LIMIT_OPTIONS,
  VALIDATION,
  validateRoomName,
  validateRoomPassword,
  type MatchDurationOption,
  type MatchFormat,
  type ScoreLimitOption,
} from '@breakball/shared';
import { Modal } from './Modal.tsx';
import { SegmentedControl } from './SegmentedControl.tsx';
import { AlertIcon, EyeIcon, EyeOffIcon } from './Icons.tsx';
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
    durationSeconds: MatchDurationOption;
    scoreLimit: ScoreLimitOption;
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
  label: formatScoreLimitLabel(s),
}));

export function CreateLobbyModal({ open, onClose, nickname, onSubmit }: CreateLobbyModalProps) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<MatchFormat>(DEFAULT_MATCH_SETTINGS.format);
  const [durationSeconds, setDurationSeconds] = useState<MatchDurationOption>(
    DEFAULT_MATCH_SETTINGS.durationSeconds
  );
  const [scoreLimit, setScoreLimit] = useState<ScoreLimitOption>(
    DEFAULT_MATCH_SETTINGS.scoreLimit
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
      setDurationSeconds(DEFAULT_MATCH_SETTINGS.durationSeconds);
      setScoreLimit(DEFAULT_MATCH_SETTINGS.scoreLimit);
      setPassword('');
      setShowPassword(false);
      setNameError(null);
      setPasswordError(null);
      setFormError(null);
      setSubmitting(false);
    }
  }, [open, nickname]);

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
      durationSeconds,
      scoreLimit,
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
          <span className="field-label">Maç Süresi</span>
          <SegmentedControl
            ariaLabel="Maç Süresi"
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
            options={SCORE_SEG_OPTIONS}
            value={scoreLimit}
            onChange={setScoreLimit}
            disabled={submitting}
          />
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
