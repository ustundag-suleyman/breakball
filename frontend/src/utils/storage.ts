export const STORAGE_KEYS = {
  nickname: 'breakball_nickname',
  muted: 'breakball_muted',
} as const;

export function loadStoredNickname(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.nickname) ?? '';
  } catch {
    return '';
  }
}

export function saveStoredNickname(nickname: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.nickname, nickname);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadStoredMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.muted) === 'true';
  } catch {
    return false;
  }
}

export function saveStoredMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.muted, muted ? 'true' : 'false');
  } catch {
    // Ignore storage restrictions
  }
}
