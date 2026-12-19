import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { VALIDATION, validateNickname } from '@breakball/shared';
import { CheckIcon, CloseIcon, CrownIcon, EditIcon } from './Icons.tsx';

interface InlineNicknameEditorProps {
  nickname: string;
  dotClass: string;
  avatar?: ReactNode;
  isHost: boolean;
  ping: number;
  canEdit: boolean;
  onSave: (nextNickname: string) => Promise<{ ok: boolean; error?: string }>;
}

export function InlineNicknameEditor({
  nickname,
  dotClass,
  avatar,
  isHost,
  ping,
  canEdit,
  onSave,
}: InlineNicknameEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(nickname);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) {
      setDraft(nickname);
      setError(null);
    }
  }, [nickname, editing]);

  useEffect(() => {
    if (!canEdit && editing) {
      setEditing(false);
      setDraft(nickname);
      setError(null);
    }
  }, [canEdit, editing, nickname]);

  useEffect(() => {
    if (editing) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [editing]);

  const startEdit = () => {
    if (!canEdit) return;
    setDraft(nickname);
    setError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft(nickname);
    setError(null);
  };

  const commitEdit = async () => {
    if (saving) return;
    const check = validateNickname(draft);
    if (!check.valid) {
      setError(check.error ?? 'Kullanıcı adı 2–16 karakter olmalıdır.');
      inputRef.current?.focus();
      return;
    }

    if (check.value === nickname) {
      setEditing(false);
      setError(null);
      return;
    }

    setSaving(true);
    const res = await onSave(check.value);
    setSaving(false);

    if (res.ok) {
      setEditing(false);
      setError(null);
    } else {
      setError(res.error ?? 'Kullanıcı adı güncellenemedi.');
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  if (editing) {
    return (
      <div className="player-row-top">
        <div className="player-ident">
          {avatar ?? <span className={`team-dot ${dotClass}`} aria-hidden="true" />}
          <div className="player-nick-editor">
            <div className="player-nick-editor-row">
              <input
                ref={inputRef}
                type="text"
                className={`player-nick-input${error ? ' input-error' : ''}`}
                value={draft}
                maxLength={VALIDATION.nicknameMaxLength}
                disabled={saving}
                aria-label="Kullanıcı adı"
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={handleKeyDown}
              />
              <button
                type="button"
                className="team-name-action-btn save"
                disabled={saving}
                onClick={() => void commitEdit()}
                aria-label="Kullanıcı adını kaydet"
                title="Kaydet (Enter)"
              >
                <CheckIcon size={13} />
              </button>
              <button
                type="button"
                className="team-name-action-btn"
                disabled={saving}
                onClick={cancelEdit}
                aria-label="İptal"
                title="İptal (Esc)"
              >
                <CloseIcon size={13} />
              </button>
            </div>
            {error && (
              <span className="team-name-error" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="player-row-top">
      <div className="player-ident">
        {avatar ?? <span className={`team-dot ${dotClass}`} aria-hidden="true" />}
        <span
          className={`player-nick${canEdit ? ' editable' : ''}`}
          title={canEdit ? `${nickname} — Düzenlemek için tıkla` : nickname}
          onClick={canEdit ? startEdit : undefined}
        >
          {nickname}
        </span>
        <span className="player-self-tag">(Sen)</span>
        {canEdit && (
          <button
            type="button"
            className="player-edit-trigger"
            onClick={startEdit}
            aria-label="Kullanıcı adını düzenle"
            title="Kullanıcı adını düzenle"
          >
            <EditIcon size={12} />
          </button>
        )}
        {isHost && (
          <span className="host-badge" title="Oda Yöneticisi">
            <CrownIcon size={11} />
            Host
          </span>
        )}
      </div>
      {ping > 0 && <span className="player-ping-mini tabular-nums">{ping} ms</span>}
    </div>
  );
}
