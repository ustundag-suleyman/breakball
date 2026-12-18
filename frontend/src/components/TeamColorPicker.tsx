import { useEffect, useRef, useState } from 'react';
import {
  TEAM_COLOR_PRESETS,
  getTeamColorPreset,
  type TeamColorId,
  type TeamColorPreset,
} from '@breakball/shared';
import { BanIcon, CheckIcon, ChevronDownIcon } from './Icons.tsx';

interface TeamColorPickerProps {
  selectedColorId: TeamColorId;
  lockedColorId: TeamColorId;
  canEdit: boolean;
  teamLabel: string;
  onSelectColor: (colorId: TeamColorId) => void;
}

function getSwatchBackground(preset: TeamColorPreset): string {
  if (preset.secondary) {
    return `linear-gradient(135deg, ${preset.primary} 50%, ${preset.secondary} 50%)`;
  }
  return preset.primary;
}

export function TeamColorPicker({
  selectedColorId,
  lockedColorId,
  canEdit,
  teamLabel,
  onSelectColor,
}: TeamColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [hoveredColorId, setHoveredColorId] = useState<TeamColorId | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const selectedPreset = getTeamColorPreset(selectedColorId);
  const activeLabelPreset = hoveredColorId
    ? getTeamColorPreset(hoveredColorId)
    : selectedPreset;

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selectedDotStyle = {
    background: getSwatchBackground(selectedPreset),
    boxShadow: selectedPreset.secondary
      ? 'inset 0 0 0 1.25px rgba(255, 255, 255, 0.38)'
      : `inset 0 0 0 1.5px ${selectedPreset.bright}`,
  };

  if (!canEdit) {
    return (
      <span
        className="color-picker-dot static"
        style={selectedDotStyle}
        title={`${teamLabel} rengi: ${selectedPreset.name}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <div ref={wrapRef} className="color-picker-wrap">
      <button
        type="button"
        className="color-picker-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${teamLabel} rengini seç (${selectedPreset.name})`}
        title={`Takım rengini değiştir (${selectedPreset.name})`}
        onClick={() => {
          setHoveredColorId(null);
          setOpen((prev) => !prev);
        }}
      >
        <span className="color-picker-dot" style={selectedDotStyle} aria-hidden="true" />
        <span>Renk</span>
        <ChevronDownIcon size={12} className="color-picker-chevron" />
      </button>

      {open && (
        <div
          className="color-popover"
          role="listbox"
          aria-label={`${teamLabel} renk paleti`}
        >
          <div className="color-popover-title">Takım Rengi</div>
          <div className="color-popover-grid">
            {TEAM_COLOR_PRESETS.map((preset) => {
              const isSelected = preset.id === selectedColorId;
              const isLocked = preset.id === lockedColorId && !isSelected;
              const isDual = Boolean(preset.secondary);
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={isLocked}
                  className={`color-swatch-option${isDual ? ' is-dual' : ''}${
                    isSelected ? ' selected' : ''
                  }${isLocked ? ' locked' : ''}`}
                  style={{ background: getSwatchBackground(preset) }}
                  title={isLocked ? `${preset.name} — Diğer takım tarafından seçili` : preset.name}
                  aria-label={
                    isLocked
                      ? `${preset.name} (diğer takım tarafından seçili)`
                      : preset.name
                  }
                  onMouseEnter={() => setHoveredColorId(preset.id)}
                  onMouseLeave={() => setHoveredColorId(null)}
                  onClick={() => {
                    if (isLocked) return;
                    setOpen(false);
                    if (!isSelected) {
                      onSelectColor(preset.id);
                    }
                  }}
                >
                  {isSelected ? (
                    <span className="color-swatch-icon-badge" aria-hidden="true">
                      <CheckIcon size={12} />
                    </span>
                  ) : isLocked ? (
                    <span className="color-swatch-icon-badge locked" aria-hidden="true">
                      <BanIcon size={11} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="color-popover-footer">
            <span>{activeLabelPreset.name}</span>
            {hoveredColorId === lockedColorId && hoveredColorId !== selectedColorId && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Kilitli</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
