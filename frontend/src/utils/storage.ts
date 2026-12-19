import { DEFAULT_COSMETIC_ID, isValidCosmeticId, type CosmeticId } from '@breakball/shared';

export const STORAGE_KEYS = {
  nickname: 'breakball_nickname',
  muted: 'breakball_muted',
  cosmetic: 'breakball_cosmetic',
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

export function loadStoredCosmetic(): CosmeticId {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.cosmetic);
    return isValidCosmeticId(raw) ? raw : DEFAULT_COSMETIC_ID;
  } catch {
    return DEFAULT_COSMETIC_ID;
  }
}

export function saveStoredCosmetic(cosmetic: CosmeticId): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.cosmetic, cosmetic);
  } catch {
    // Ignore storage restrictions
  }
}
