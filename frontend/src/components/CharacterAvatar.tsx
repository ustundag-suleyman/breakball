import { useId } from 'react';
import type { CosmeticId, TeamColorPreset } from '@breakball/shared';

interface CharacterAvatarProps {
  cosmetic: CosmeticId;
  colorPreset?: TeamColorPreset | null;
  size?: number;
  className?: string;
  title?: string;
}

const SPECTATOR_COLORS = {
  primary: '#64748b',
  bright: '#94a3b8',
  deep: '#334155',
};

/**
 * Crisp front-facing character mini avatar matching ArenaRenderer's v0.9.3 design:
 * team single/dual-color sphere + centered eyes + cute tiny smile + head cosmetic.
 */
export function CharacterAvatar({
  cosmetic,
  colorPreset,
  size = 28,
  className,
  title,
}: CharacterAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const primary = colorPreset?.primary ?? SPECTATOR_COLORS.primary;
  const secondary = colorPreset?.secondary;
  const bright = colorPreset?.bright ?? SPECTATOR_COLORS.bright;
  const deep = colorPreset?.deep ?? SPECTATOR_COLORS.deep;

  const gradId = `ca-grad-${uid}`;
  const sheenId = `ca-sheen-${uid}`;
  const clipId = `ca-clip-${uid}`;
  const r = 20;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-31 -34 62 62"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={clipId}>
          <circle cx="0" cy="0" r={r} />
        </clipPath>
        {secondary ? (
          <radialGradient id={sheenId} cx="34%" cy="34%" r="72%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
            <stop offset="52%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.32)" />
          </radialGradient>
        ) : (
          <radialGradient id={gradId} cx="34%" cy="34%" r="70%">
            <stop offset="0%" stopColor={bright} />
            <stop offset="56%" stopColor={primary} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
        )}
      </defs>

      {/* Character head disc */}
      {secondary ? (
        <g clipPath={`url(#${clipId})`}>
          <rect x={-r - 2} y={-r - 2} width={(r + 2) * 2} height={(r + 2) * 2} fill={primary} />
          <g transform="rotate(-45)">
            <rect x={-r - 2} y="0" width={(r + 2) * 2} height={r + 2} fill={secondary} />
          </g>
          <circle cx="0" cy="0" r={r} fill={`url(#${sheenId})`} />
        </g>
      ) : (
        <circle cx="0" cy="0" r={r} fill={`url(#${gradId})`} />
      )}

      {/* Inner bright rim + outer contour */}
      <circle
        cx="0"
        cy="0"
        r={r - 1.5}
        fill="none"
        stroke={bright}
        strokeOpacity={secondary ? 0.68 : 1}
        strokeWidth="1.7"
      />
      <circle cx="0" cy="0" r={r} fill="none" stroke="#0c120e" strokeWidth="1.8" />

      {/* Centered symmetric eyes */}
      <g>
        <circle cx="-5.4" cy="-1.0" r="4.3" fill="#ffffff" stroke="rgba(9,18,13,0.62)" strokeWidth="1.15" />
        <circle cx="5.4" cy="-1.0" r="4.3" fill="#ffffff" stroke="rgba(9,18,13,0.62)" strokeWidth="1.15" />
        <circle cx="-5.1" cy="-0.8" r="2.1" fill="#07100b" />
        <circle cx="5.7" cy="-0.8" r="2.1" fill="#07100b" />
        <circle cx="-5.8" cy="-1.5" r="0.72" fill="rgba(255,255,255,0.9)" />
        <circle cx="5.0" cy="-1.5" r="0.72" fill="rgba(255,255,255,0.9)" />
      </g>

      {/* Cute tiny smile with subtle light contrast halo */}
      <path
        d="M -2.7 6.8 Q 0 9.6 2.7 6.8"
        fill="none"
        stroke="rgba(255,255,255,0.48)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M -2.7 6.8 Q 0 9.6 2.7 6.8"
        fill="none"
        stroke="#09120d"
        strokeWidth="1.65"
        strokeLinecap="round"
      />

      {/* Head cosmetic */}
      {cosmetic === 'bandana' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <g clipPath={`url(#${clipId})`}>
            <path
              d="M -21.5 -12.8 Q 0 -9.6 21.5 -12.8 L 21.5 -7.6 Q 0 -4.4 -21.5 -7.6 Z"
              fill="#dc2626"
            />
            <path
              d="M -20.8 -10.0 Q 0 -7.2 20.8 -10.0"
              fill="none"
              stroke="rgba(255,255,255,0.52)"
              strokeWidth="1.3"
            />
            <path
              d="M -21.5 -12.8 Q 0 -9.6 21.5 -12.8 M -21.5 -7.6 Q 0 -4.4 21.5 -7.6"
              fill="none"
              stroke="#180c0c"
              strokeWidth="1.35"
            />
          </g>
          <path
            d="M 17.8 -8.8 Q 22.6 -12.0 26.2 -10.0 L 24.4 -7.4 Q 21.0 -9.0 17.8 -7.6 Z"
            fill="#ef4444"
            stroke="#180c0c"
            strokeWidth="1.35"
          />
          <path
            d="M 17.8 -8.4 Q 22.2 -6.0 24.6 -2.6 L 21.6 -2.6 Q 19.8 -5.6 17.2 -7.2 Z"
            fill="#b91c1c"
            stroke="#180c0c"
            strokeWidth="1.35"
          />
          <circle cx="17.8" cy="-8.4" r="2.8" fill="#ef4444" stroke="#180c0c" strokeWidth="1.35" />
        </g>
      )}

      {cosmetic === 'cap' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M -18.4 -7.6 C -17.6 -23.2, 17.6 -23.2, 18.4 -7.6 Q 0 -10.4 -18.4 -7.6 Z"
            fill="#1e293b"
          />
          <path
            d="M -8.8 -8.8 Q 0 -21.2 8.8 -8.8 Q 0 -10.4 -8.8 -8.8 Z"
            fill="#334155"
          />
          <path
            d="M -18.4 -7.6 C -17.6 -23.2, 17.6 -23.2, 18.4 -7.6 Q 0 -10.4 -18.4 -7.6 Z"
            fill="none"
            stroke="#090d14"
            strokeWidth="1.4"
          />
          <circle cx="0" cy="-21.0" r="2.0" fill="#e2e8f0" stroke="#090d14" strokeWidth="1.05" />
          <path
            d="M -17.2 -8.0 Q 2.4 -11.6 23.6 -8.0 Q 8.8 -4.6 -17.2 -7.2 Z"
            fill="#0f172a"
            stroke="#090d14"
            strokeWidth="1.4"
          />
          <path
            d="M -11.2 -8.2 Q 4.8 -10.0 20.4 -8.0"
            fill="none"
            stroke="rgba(226,232,240,0.55)"
            strokeWidth="1.0"
          />
        </g>
      )}

      {cosmetic === 'glasses' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M -10.6 -1.9 L -19.0 -2.5 M 10.6 -1.9 L 19.0 -2.5"
            stroke="#0f172a"
            strokeWidth="1.75"
          />
          <path
            d="M -1.2 -1.7 Q 0 -2.6 1.2 -1.7"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1.65"
          />
          {/* Left lens */}
          <rect
            x="-10.6"
            y="-4.4"
            width="9.6"
            height="6.8"
            rx="2.0"
            fill="#0b1220"
            stroke="rgba(226,232,240,0.85)"
            strokeWidth="2.1"
          />
          <rect
            x="-10.6"
            y="-4.4"
            width="9.6"
            height="6.8"
            rx="2.0"
            fill="none"
            stroke="#090d14"
            strokeWidth="1.05"
          />
          <line x1="-9.0" y1="1.6" x2="-6.0" y2="-3.6" stroke="rgba(255,255,255,0.56)" strokeWidth="1.5" />
          {/* Right lens */}
          <rect
            x="1.0"
            y="-4.4"
            width="9.6"
            height="6.8"
            rx="2.0"
            fill="#0b1220"
            stroke="rgba(226,232,240,0.85)"
            strokeWidth="2.1"
          />
          <rect
            x="1.0"
            y="-4.4"
            width="9.6"
            height="6.8"
            rx="2.0"
            fill="none"
            stroke="#090d14"
            strokeWidth="1.05"
          />
          <line x1="2.6" y1="1.6" x2="5.6" y2="-3.6" stroke="rgba(255,255,255,0.56)" strokeWidth="1.5" />
        </g>
      )}

      {cosmetic === 'crown' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M -9.5 -15.6 L -10.8 -24.1 L -4.5 -20.2 L 0 -26.0 L 4.5 -20.2 L 10.8 -24.1 L 9.5 -15.6 Z"
            fill="#facc15"
            stroke="#451a03"
            strokeWidth="1.4"
          />
          <rect x="-9.1" y="-18.4" width="18.2" height="2.6" fill="#eab308" />
          <path
            d="M -9.5 -15.6 L -10.8 -24.1 L -4.5 -20.2 L 0 -26.0 L 4.5 -20.2 L 10.8 -24.1 L 9.5 -15.6 Z"
            fill="none"
            stroke="#451a03"
            strokeWidth="1.4"
          />
          <circle cx="-10.8" cy="-24.1" r="1.35" fill="#fef08a" stroke="#451a03" strokeWidth="0.95" />
          <circle cx="0" cy="-26.0" r="1.35" fill="#fef08a" stroke="#451a03" strokeWidth="0.95" />
          <circle cx="10.8" cy="-24.1" r="1.35" fill="#fef08a" stroke="#451a03" strokeWidth="0.95" />
          <circle cx="-5.0" cy="-17.2" r="1.3" fill="#38bdf8" />
          <circle cx="0" cy="-17.4" r="1.5" fill="#ef4444" />
          <circle cx="5.0" cy="-17.2" r="1.3" fill="#34d399" />
        </g>
      )}

      {cosmetic === 'headphones' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M -20.6 -2.6 A 20.8 20.8 0 0 1 20.6 -2.6"
            fill="none"
            stroke="#090d14"
            strokeWidth="4.8"
          />
          <path
            d="M -20.6 -2.6 A 20.8 20.8 0 0 1 20.6 -2.6"
            fill="none"
            stroke="#334155"
            strokeWidth="3.1"
          />
          <path
            d="M -14.8 -15.4 A 21.1 21.1 0 0 1 14.8 -15.4"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
          <rect
            x="-23.8"
            y="-6.0"
            width="5.4"
            height="11.2"
            rx="2.5"
            fill="#1e293b"
            stroke="#090d14"
            strokeWidth="1.4"
          />
          <line x1="-22.3" y1="-3.1" x2="-22.3" y2="2.3" stroke="#38bdf8" strokeWidth="1.15" />
          <rect
            x="18.4"
            y="-6.0"
            width="5.4"
            height="11.2"
            rx="2.5"
            fill="#1e293b"
            stroke="#090d14"
            strokeWidth="1.4"
          />
          <line x1="22.3" y1="-3.1" x2="22.3" y2="2.3" stroke="#38bdf8" strokeWidth="1.15" />
        </g>
      )}
    </svg>
  );
}
