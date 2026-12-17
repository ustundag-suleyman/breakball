import { useState, type FormEvent } from 'react';
import { VALIDATION, validateNickname } from '@breakball/shared';
import { Modal } from './Modal.tsx';
import { AlertIcon } from './Icons.tsx';

interface QuickNicknameModalProps {
  open: boolean;
  roomCode: string;
  roomName?: string;
  initialValue?: string;
  onCancel: () => void;
  onConfirm: (validNickname: string) => void;
}

export function QuickNicknameModal({
  open,
  roomCode,
  roomName,
  initialValue = '',
  onCancel,
  onConfirm,
}: QuickNicknameModalProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNickname(value);
    if (!check.valid) {
      setError(check.error ?? 'Kullanıcı adı 2–16 karakter olmalıdır.');
      return;
    }
    setError(null);
    onConfirm(check.value);
  };

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      title={`Odaya Katıl (#${roomCode})`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Ana Ekran
          </button>
          <button type="submit" form="quick-nickname-form" className="btn btn-primary">
            Devam Et
          </button>
        </>
      }
    >
      {roomName && (
        <div className="field-hint" style={{ color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>{roomName}</strong> odasına katılmak için
          kullanıcı adını belirle.
        </div>
      )}
      <form id="quick-nickname-form" onSubmit={handleSubmit} className="field">
        <label htmlFor="quick-nickname-input" className="field-label">
          Kullanıcı Adı
        </label>
        <input
          id="quick-nickname-input"
          data-autofocus="true"
          type="text"
          className={`input${error ? ' input-error' : ''}`}
          placeholder="Örn. Kaptan_99"
          maxLength={VALIDATION.nicknameMaxLength}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
        />
        {error ? (
          <div className="field-error" role="alert">
            <AlertIcon />
            <span>{error}</span>
          </div>
        ) : (
          <span className="field-hint">
            2–16 karakter; harf, rakam, boşluk, &quot;_&quot; ve &quot;-&quot; kullanılabilir.
          </span>
        )}
      </form>
    </Modal>
  );
}
