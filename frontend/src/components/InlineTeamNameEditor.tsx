import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { VALIDATION, validateTeamName } from '@breakball/shared';
import { CheckIcon, CloseIcon, EditIcon } from './Icons.tsx';

interface InlineTeamNameEditorProps {
  name: string;
  colorCssVar: string;
  canEdit: boolean;
  onSave: (nextName: string) => Promise<{ ok: boolean; error?: string }>;
}

export function InlineTeamNameEditor({
  name,
  colorCssVar,
  canEdit,
  onSave,
}: InlineTeamNameEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) {
      setDraft(name);
      setError(null);
    }
  }, [name, editing]);

  useEffect(() => {
    if (!canEdit && editing) {
      setEditing(false);
      setDraft(name);
      setError(null);
    }
  }, [canEdit, editing, name]);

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
    setDraft(name);
    setError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft(name);
    setError(null);
  };

  const commitEdit = async () => {
    if (saving) return;
    const check = validateTeamName(draft);
    if (!check.valid) {
      setError(check.error ?? 'Takım adı 2–18 karakter olmalıdır.');
      inputRef.current?.focus();
      return;
    }

    if (check.value === name) {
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
      setError(res.error ?? 'Takım adı güncellenemedi.');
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
      <div className="team-name-editor">
        <div className="team-name-editor-row">
          <input
            ref={inputRef}
            type="text"
            className={`team-name-input${error ? ' input-error' : ''}`}
            value={draft}
            maxLength={VALIDATION.teamNameMaxLength}
            disabled={saving}
            aria-label="Takım adı"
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
            aria-label="Takım adını kaydet"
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
    );
  }

  return (
    <div className="team-name-display">
      <h2
        className={`team-col-title team-name-text${canEdit ? ' editable' : ''}`}
        style={{ color: colorCssVar }}
        title={canEdit ? `${name} — Düzenlemek için tıkla` : name}
        onClick={canEdit ? startEdit : undefined}
      >
        {name}
      </h2>
      {canEdit && (
        <button
          type="button"
          className="team-edit-trigger"
          onClick={startEdit}
          aria-label={`${name} takım adını düzenle`}
          title="Takım adını düzenle"
        >
          <EditIcon size={13} />
        </button>
      )}
    </div>
  );
}
