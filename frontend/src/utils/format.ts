import { normalizeRoomCode, VALIDATION, type MatchDurationOption, type MatchFormat, type ScoreLimitOption } from '@breakball/shared';

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatElapsedClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationLabel(seconds: MatchDurationOption): string {
  return `${Math.round(seconds / 60)} dk`;
}

export function formatScoreLimitLabel(limit: ScoreLimitOption): string {
  return limit === 0 ? 'Limitsiz' : `${limit} Gol`;
}

export function formatFieldHint(format: MatchFormat): string {
  switch (format) {
    case '1v1':
      return 'Takım başına 1 oyuncu · Küçük boyutlu saha';
    case '2v2':
      return 'Takım başına 2 oyuncu · Orta boyutlu saha';
    case '3v3':
      return 'Takım başına 3 oyuncu · Geniş boyutlu saha';
  }
}

/**
 * Extracts a 6-character room code from either raw code input or a pasted /room/:code invite URL.
 */
export function extractRoomCodeInput(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/room\/([A-Za-z0-9]+)/i);
  if (urlMatch && urlMatch[1]) {
    return normalizeRoomCode(urlMatch[1]).slice(0, VALIDATION.roomCodeLength);
  }
  return normalizeRoomCode(trimmed).slice(0, VALIDATION.roomCodeLength);
}

export function getPingTier(pingMs: number): 'good' | 'med' | 'bad' {
  if (pingMs < 60) return 'good';
  if (pingMs <= 120) return 'med';
  return 'bad';
}

export function getFpsTier(fps: number): 'good' | 'med' | 'bad' {
  if (fps >= 55) return 'good';
  if (fps >= 40) return 'med';
  return 'bad';
}

export function buildInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `/room/${code}`;
  return `${window.location.origin}/room/${code}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
