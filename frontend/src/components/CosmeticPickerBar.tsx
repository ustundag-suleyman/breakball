import type { KeyboardEvent } from 'react';
import type { CosmeticId, TeamColorPreset } from '@breakball/shared';
import { COSMETIC_OPTIONS, getCosmeticLabel } from '../game/cosmetics.ts';
import { CharacterAvatar } from './CharacterAvatar.tsx';

interface CosmeticPickerBarProps {
  value: CosmeticId;
  colorPreset?: TeamColorPreset | null;
  disabled?: boolean;
  onSelect: (cosmetic: CosmeticId) => void;
}

export function CosmeticPickerBar({
  value,
  colorPreset,
  disabled = false,
  onSelect,
}: CosmeticPickerBarProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSelect(COSMETIC_OPTIONS[(idx + 1) % COSMETIC_OPTIONS.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSelect(
        COSMETIC_OPTIONS[(idx - 1 + COSMETIC_OPTIONS.length) % COSMETIC_OPTIONS.length].id
      );
    }
  };

  return (
    <section className="cosmetic-bar" aria-label="Karakter aksesuarı seçici">
      <div className="cosmetic-preview-box">
        <div className="cosmetic-preview-stage" aria-hidden="true">
          <CharacterAvatar cosmetic={value} colorPreset={colorPreset} size={42} />
        </div>
        <div className="cosmetic-preview-meta">
          <span className="section-eyebrow cosmetic-preview-eyebrow">Karakter Aksesuarı</span>
          <span className="cosmetic-preview-active">{getCosmeticLabel(value)}</span>
        </div>
      </div>

      <div
        className="cosmetic-options-grid"
        role="radiogroup"
        aria-label="Baş aksesuarı seçenekleri"
      >
        {COSMETIC_OPTIONS.map((opt, idx) => {
          const selected = opt.id === value;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              className={`cosmetic-option-btn${selected ? ' active' : ''}`}
              onClick={() => onSelect(opt.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              title={opt.label}
            >
              <CharacterAvatar
                cosmetic={opt.id}
                colorPreset={colorPreset}
                size={26}
                className="cosmetic-option-avatar"
              />
              <span className="cosmetic-option-label">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
