import type { KeyboardEvent } from 'react';

export interface SegmentedOption<T extends string | number | boolean> {
  value: T;
  label: string;
  title?: string;
}

interface SegmentedControlProps<T extends string | number | boolean> {
  ariaLabel: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
  disabled?: boolean;
}

export function SegmentedControl<T extends string | number | boolean>({
  ariaLabel,
  options,
  value,
  onChange,
  compact = false,
  disabled = false,
}: SegmentedControlProps<T>) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = options[(idx + 1) % options.length];
      onChange(next.value);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = options[(idx - 1 + options.length) % options.length];
      onChange(prev.value);
    }
  };

  return (
    <div
      className={`segmented${compact ? ' segmented-compact' : ''}`}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            className={`segmented-btn${selected ? ' active' : ''}`}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
