import { useEffect, useRef, useState, type FormEvent } from 'react';
import { VALIDATION, type ErrorCode, type RoomSummary } from '@breakball/shared';
import { Modal } from './Modal.tsx';
import { AlertIcon, EyeIcon, EyeOffIcon, LockIcon } from './Icons.tsx';

interface PasswordPromptModalProps {
  open: boolean;
  room: RoomSummary | null;
  code: string;
  onClose: () => void;
  onSubmit: (password: string) => Promise<{ ok: boolean; errorCode?: ErrorCode; message?: string }>;
}

export function PasswordPromptModal({
  open,
  room,
  code,
  onClose,
  onSubmit,
}: PasswordPromptModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPassword('');
      setShowPassword(false);
      setError(null);
      setSubmitting(false);
      setCooldown(false);
    }
  }, [open, code]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || cooldown) return;

    if (!password.trim()) {
      setError('Lütfen oda şifresini gir.');
      setShakeTick((t) => t + 1);
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setSubmitting(true);

    const res = await onSubmit(password);
    if (!res.ok) {
      setSubmitting(false);
      if (res.errorCode === 'INVALID_PASSWORD') {
        setError('Şifre hatalı, lütfen tekrar dene.');
        setShakeTick((t) => t + 1);
        window.setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 20);
      } else if (res.errorCode === 'RATE_LIMITED') {
        setError('Çok fazla deneme yaptın. Birkaç saniye sonra tekrar dene.');
        setCooldown(true);
        window.setTimeout(() => setCooldown(false), 3000);
      } else {
        setError(res.message ?? 'Odaya katılınamadı.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      disableClose={submitting}
      title={
        <>
          <LockIcon size={18} style={{ color: 'var(--status-warning)' }} />
          <span>Şifreli Odaya Katıl</span>
        </>
      }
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
            form="password-prompt-form"
            className="btn btn-primary"
            disabled={submitting || cooldown}
          >
            {submitting && <span className="spinner" aria-hidden="true" />}
            {submitting ? 'Katılınıyor...' : 'Odaya Gir'}
          </button>
        </>
      }
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {room?.name ?? 'Özel Oda'}
          </div>
          <div className="room-code-mini" style={{ fontSize: 12 }}>
            #{code}
          </div>
        </div>
        {room && <span className="badge badge-format">{room.format}</span>}
      </div>

      <form id="password-prompt-form" onSubmit={handleSubmit} className="field">
        <label htmlFor="join-room-password" className="field-label">
          Oda Şifresi
        </label>
        <div key={shakeTick} className={`input-wrap${error && shakeTick > 0 ? ' shake' : ''}`}>
          <input
            ref={inputRef}
            id="join-room-password"
            data-autofocus="true"
            type={showPassword ? 'text' : 'password'}
            autoComplete="off"
            className={`input input-has-right${error ? ' input-error' : ''}`}
            placeholder="Şifreyi gir..."
            maxLength={VALIDATION.roomPasswordMaxLength}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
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
        {error && (
          <div className="field-error" role="alert">
            <AlertIcon />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Modal>
  );
}
