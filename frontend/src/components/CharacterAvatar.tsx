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
 * Crisp front-facing character mini avatar matching ArenaRenderer's v0.9.6 design:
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
  const lensLeftClipId = `ca-gl-l-${uid}`;
  const lensRightClipId = `ca-gl-r-${uid}`;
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
        {cosmetic === 'glasses' && (
          <>
            <clipPath id={lensLeftClipId}>
              <path d="M -2.3 -3.6 L -12.3 -3.5 L -11.1 0.6 Q -10.5 2.7 -7.9 2.7 L -4.3 2.7 Q -2.3 2.7 -2.3 0.4 Z" />
            </clipPath>
            <clipPath id={lensRightClipId}>
              <path d="M 2.3 -3.6 L 12.3 -3.5 L 11.1 0.6 Q 10.5 2.7 7.9 2.7 L 4.3 2.7 Q 2.3 2.7 2.3 0.4 Z" />
            </clipPath>
          </>
        )}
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
          {/* Subtle outer contrast hairline for readability on dark jerseys */}
          <path
            d="M -1.2 -5.0 L -13.8 -4.8 Q -14.4 -4.6 -13.6 -2.0 L -12.2 1.0 Q -11.4 4.0 -8.2 4.0 L -4.0 4.0 Q -1.4 4.0 -1.2 0.8 Z"
            fill="none"
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="1.45"
          />
          <path
            d="M 1.2 -5.0 L 13.8 -4.8 Q 14.4 -4.6 13.6 -2.0 L 12.2 1.0 Q 11.4 4.0 8.2 4.0 L 4.0 4.0 Q 1.4 4.0 1.2 0.8 Z"
            fill="none"
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="1.45"
          />
          {/* Solid jet-black temple arms */}
          <path
            d="M -13.0 -3.9 L -19.2 -4.7 M 13.0 -3.9 L 19.2 -4.7"
            stroke="#06090f"
            strokeWidth="2.2"
          />
          {/* Thick jet-black keyhole nose bridge */}
          <path
            d="M -1.8 -4.9 L 1.8 -4.9 L 1.5 -2.3 Q 0 -3.3 -1.5 -2.3 Z"
            fill="#06090f"
          />
          {/* Left jet-black Wayfarer frame & obsidian lens */}
          <path
            d="M -1.2 -5.0 L -13.8 -4.8 Q -14.4 -4.6 -13.6 -2.0 L -12.2 1.0 Q -11.4 4.0 -8.2 4.0 L -4.0 4.0 Q -1.4 4.0 -1.2 0.8 Z"
            fill="#06090f"
          />
          <path
            d="M -2.3 -3.6 L -12.3 -3.5 L -11.1 0.6 Q -10.5 2.7 -7.9 2.7 L -4.3 2.7 Q -2.3 2.7 -2.3 0.4 Z"
            fill="#0b111b"
          />
          <g clipPath={`url(#${lensLeftClipId})`}>
            <line x1="-10.5" y1="3.1" x2="-6.9" y2="-4.0" stroke="rgba(255,255,255,0.42)" strokeWidth="1.5" />
            <line x1="-7.7" y1="3.1" x2="-4.5" y2="-4.0" stroke="rgba(255,255,255,0.18)" strokeWidth="0.75" />
          </g>
          {/* Right jet-black Wayfarer frame & obsidian lens */}
          <path
            d="M 1.2 -5.0 L 13.8 -4.8 Q 14.4 -4.6 13.6 -2.0 L 12.2 1.0 Q 11.4 4.0 8.2 4.0 L 4.0 4.0 Q 1.4 4.0 1.2 0.8 Z"
            fill="#06090f"
          />
          <path
            d="M 2.3 -3.6 L 12.3 -3.5 L 11.1 0.6 Q 10.5 2.7 7.9 2.7 L 4.3 2.7 Q 2.3 2.7 2.3 0.4 Z"
            fill="#0b111b"
          />
          <g clipPath={`url(#${lensRightClipId})`}>
            <line x1="4.1" y1="3.1" x2="7.7" y2="-4.0" stroke="rgba(255,255,255,0.42)" strokeWidth="1.5" />
            <line x1="6.9" y1="3.1" x2="10.1" y2="-4.0" stroke="rgba(255,255,255,0.18)" strokeWidth="0.75" />
          </g>
          {/* Sleek glossy top brow highlight & Wayfarer corner rivets */}
          <line x1="-2.2" y1="-4.5" x2="-12.6" y2="-4.35" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
          <line x1="2.2" y1="-4.5" x2="12.6" y2="-4.35" stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" />
          <circle cx="-12.6" cy="-3.5" r="0.68" fill="rgba(226,232,240,0.76)" />
          <circle cx="12.6" cy="-3.5" r="0.68" fill="rgba(226,232,240,0.76)" />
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

      {cosmetic === 'angry_brows' && (
        <g strokeLinejoin="miter" strokeMiterlimit="3">
          {/* Thin light contrast halo behind fill for crisp visibility on dark jerseys */}
          <path
            d="M -11.4 -8.8 L -12.2 -6.0 L -1.8 -2.8 L -1.4 -5.6 Z"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2.05"
          />
          <path
            d="M -11.4 -8.8 L -12.2 -6.0 L -1.8 -2.8 L -1.4 -5.6 Z"
            fill="#0b0f17"
          />
          <path
            d="M 11.4 -8.8 L 12.2 -6.0 L 1.8 -2.8 L 1.4 -5.6 Z"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2.05"
          />
          <path
            d="M 11.4 -8.8 L 12.2 -6.0 L 1.8 -2.8 L 1.4 -5.6 Z"
            fill="#0b0f17"
          />
        </g>
      )}

      {cosmetic === 'short_hair' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M -17.6 -8.8 C -18.4 -19.2, -6.8 -21.6, 1.6 -21.4 C 11.2 -21.0, 18.8 -16.8, 17.8 -8.8 Q 12.4 -11.6 5.2 -10.0 Q -1.6 -8.6 -7.6 -11.0 Q -13.6 -12.0 -17.6 -8.8 Z"
            fill="none"
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="2.35"
          />
          <path
            d="M -17.6 -8.8 C -18.4 -19.2, -6.8 -21.6, 1.6 -21.4 C 11.2 -21.0, 18.8 -16.8, 17.8 -8.8 Q 12.4 -11.6 5.2 -10.0 Q -1.6 -8.6 -7.6 -11.0 Q -13.6 -12.0 -17.6 -8.8 Z"
            fill="#2b1e17"
          />
          <path
            d="M -9.6 -16.4 Q -0.4 -19.0 8.8 -15.6 Q 1.2 -15.6 -6.8 -13.6 Z"
            fill="#4a3428"
          />
          <path
            d="M -3.6 -13.2 Q 3.6 -14.0 10.4 -12.0"
            fill="none"
            stroke="#4a3428"
            strokeWidth="1.35"
          />
          <path
            d="M -17.6 -8.8 C -18.4 -19.2, -6.8 -21.6, 1.6 -21.4 C 11.2 -21.0, 18.8 -16.8, 17.8 -8.8 Q 12.4 -11.6 5.2 -10.0 Q -1.6 -8.6 -7.6 -11.0 Q -13.6 -12.0 -17.6 -8.8 Z"
            fill="none"
            stroke="#140d09"
            strokeWidth="1.15"
          />
        </g>
      )}

      {cosmetic === 'curly_hair' && (
        <g strokeLinecap="round">
          {/* 1) Subtle light outer contrast halo */}
          <g fill="rgba(255,255,255,0.24)">
            <circle cx="-15.2" cy="-11.2" r="5.55" />
            <circle cx="-9.6" cy="-16.4" r="5.75" />
            <circle cx="-5.0" cy="-17.6" r="5.55" />
            <circle cx="0" cy="-18.2" r="5.95" />
            <circle cx="5.0" cy="-17.6" r="5.55" />
            <circle cx="9.6" cy="-16.4" r="5.75" />
            <circle cx="15.2" cy="-11.2" r="5.55" />
            <circle cx="-10.4" cy="-12.0" r="5.05" />
            <circle cx="-3.6" cy="-13.2" r="5.25" />
            <circle cx="3.6" cy="-13.2" r="5.25" />
            <circle cx="10.4" cy="-12.0" r="5.05" />
          </g>
          {/* 2) Crisp dark outer silhouette border */}
          <g fill="#120c09">
            <circle cx="-15.2" cy="-11.2" r="4.8" />
            <circle cx="-9.6" cy="-16.4" r="5.0" />
            <circle cx="-5.0" cy="-17.6" r="4.8" />
            <circle cx="0" cy="-18.2" r="5.2" />
            <circle cx="5.0" cy="-17.6" r="4.8" />
            <circle cx="9.6" cy="-16.4" r="5.0" />
            <circle cx="15.2" cy="-11.2" r="4.8" />
            <circle cx="-10.4" cy="-12.0" r="4.3" />
            <circle cx="-3.6" cy="-13.2" r="4.5" />
            <circle cx="3.6" cy="-13.2" r="4.5" />
            <circle cx="10.4" cy="-12.0" r="4.3" />
          </g>
          {/* 3) Deep warm espresso/charcoal curly fill */}
          <g fill="#231a16">
            <circle cx="-15.2" cy="-11.2" r="4.0" />
            <circle cx="-9.6" cy="-16.4" r="4.2" />
            <circle cx="-5.0" cy="-17.6" r="4.0" />
            <circle cx="0" cy="-18.2" r="4.4" />
            <circle cx="5.0" cy="-17.6" r="4.0" />
            <circle cx="9.6" cy="-16.4" r="4.2" />
            <circle cx="15.2" cy="-11.2" r="4.0" />
            <circle cx="-10.4" cy="-12.0" r="3.5" />
            <circle cx="-3.6" cy="-13.2" r="3.7" />
            <circle cx="3.6" cy="-13.2" r="3.7" />
            <circle cx="10.4" cy="-12.0" r="3.5" />
          </g>
          {/* 4) Subtle warm brown curl highlight arcs */}
          <g fill="none" stroke="#3f2e25" strokeWidth="1.3">
            <path d="M -11.87 -17.55 A 2.1 2.1 0 0 1 -8.52 -18.08" />
            <path d="M -2.05 -19.44 A 2.3 2.3 0 0 1 1.77 -19.87" />
            <path d="M 7.42 -17.73 A 2.1 2.1 0 0 1 10.90 -17.83" />
            <path d="M -11.98 -12.63 A 1.7 1.7 0 0 1 -9.32 -13.31" />
            <path d="M -5.37 -13.90 A 1.9 1.9 0 0 1 -2.26 -14.54" />
            <path d="M 1.91 -14.06 A 1.9 1.9 0 0 1 5.06 -14.41" />
            <path d="M 8.97 -12.91 A 1.7 1.7 0 0 1 11.71 -13.08" />
          </g>
        </g>
      )}
    </svg>
  );
}
