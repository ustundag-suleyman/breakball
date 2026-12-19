import {
  COSMETIC_IDS,
  DURATION_OPTIONS,
  EMOTE_TYPES,
  FIELD_TYPES,
  MATCH_FORMATS,
  SCORE_LIMIT_OPTIONS,
  TEAM_COLOR_PRESETS,
  VALIDATION,
} from './constants.js';
import type {
  CosmeticId,
  EmoteType,
  FieldType,
  MatchDurationOption,
  MatchFormat,
  MatchSettings,
  ScoreLimitOption,
  TeamColorId,
} from './types.js';

const TEAM_COLOR_ID_SET: ReadonlySet<string> = new Set(TEAM_COLOR_PRESETS.map((p) => p.id));

/** Matches control characters (C0, DEL, C1) and bidi override characters */
const UNSAFE_CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;

/** Strips <script>...</script> / <style>...</style> blocks completely */
const SCRIPT_STYLE_BLOCK_RE = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi;

/** Strips remaining HTML tags */
const HTML_TAG_RE = /<\/?[a-zA-Z][^>]*>/g;

/** Allowed nickname characters: Unicode letters (incl. Turkish), digits, underscore, hyphen, space */
const NICKNAME_ALLOWED_RE = /^[\p{L}\p{N}_\- ]+$/u;

export interface ValidationResult<T = string> {
  valid: boolean;
  value: T;
  error?: string;
}

/**
 * Strips dangerous HTML/script payloads and control characters while keeping normal punctuation.
 */
export function sanitizePlainText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(UNSAFE_CONTROL_CHARS_RE, '')
    .replace(SCRIPT_STYLE_BLOCK_RE, '')
    .replace(HTML_TAG_RE, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function validateNickname(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { valid: false, value: '', error: 'Kullanıcı adı metin olmalıdır.' };
  }

  const cleaned = raw.replace(UNSAFE_CONTROL_CHARS_RE, '').replace(/\s+/g, ' ').trim();

  if (cleaned.length < VALIDATION.nicknameMinLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Kullanıcı adı en az ${VALIDATION.nicknameMinLength} karakter olmalıdır.`,
    };
  }

  if (cleaned.length > VALIDATION.nicknameMaxLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Kullanıcı adı en fazla ${VALIDATION.nicknameMaxLength} karakter olabilir.`,
    };
  }

  if (!NICKNAME_ALLOWED_RE.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Kullanıcı adı yalnızca harf, rakam, boşluk, "_" ve "-" içerebilir.',
    };
  }

  return { valid: true, value: cleaned };
}

export function validateRoomName(raw: unknown): ValidationResult<string> {
  const cleaned = sanitizePlainText(raw);

  if (cleaned.length < VALIDATION.roomNameMinLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Oda adı en az ${VALIDATION.roomNameMinLength} karakter olmalıdır.`,
    };
  }

  if (cleaned.length > VALIDATION.roomNameMaxLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Oda adı en fazla ${VALIDATION.roomNameMaxLength} karakter olabilir.`,
    };
  }

  return { valid: true, value: cleaned };
}

export function validateTeamName(raw: unknown): ValidationResult<string> {
  const cleaned = sanitizePlainText(raw);

  if (cleaned.length < VALIDATION.teamNameMinLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Takım adı en az ${VALIDATION.teamNameMinLength} karakter olmalıdır.`,
    };
  }

  if (cleaned.length > VALIDATION.teamNameMaxLength) {
    return {
      valid: false,
      value: cleaned,
      error: `Takım adı en fazla ${VALIDATION.teamNameMaxLength} karakter olabilir.`,
    };
  }

  return { valid: true, value: cleaned };
}

export function isValidTeamColorId(value: unknown): value is TeamColorId {
  return typeof value === 'string' && TEAM_COLOR_ID_SET.has(value);
}

export function validateRoomPassword(raw: unknown): ValidationResult<string | null> {
  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { valid: false, value: null, error: 'Geçersiz oda şifresi.' };
  }
  const trimmed = raw.replace(UNSAFE_CONTROL_CHARS_RE, '').trim();
  if (trimmed.length === 0) {
    return { valid: true, value: null };
  }
  if (trimmed.length > VALIDATION.roomPasswordMaxLength) {
    return {
      valid: false,
      value: null,
      error: `Oda şifresi en fazla ${VALIDATION.roomPasswordMaxLength} karakter olabilir.`,
    };
  }
  return { valid: true, value: trimmed };
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validateChatMessage(raw: unknown): ValidationResult<string> {
  const cleaned = sanitizePlainText(raw);

  if (cleaned.length === 0) {
    return { valid: false, value: '', error: 'Mesaj boş olamaz.' };
  }

  if (cleaned.length > VALIDATION.chatMaxLength) {
    return {
      valid: false,
      value: cleaned.slice(0, VALIDATION.chatMaxLength),
      error: `Mesaj en fazla ${VALIDATION.chatMaxLength} karakter olabilir.`,
    };
  }

  return { valid: true, value: cleaned };
}

export function isValidMatchFormat(value: unknown): value is MatchFormat {
  return typeof value === 'string' && (MATCH_FORMATS as readonly string[]).includes(value);
}

export function isValidDurationOption(value: unknown): value is MatchDurationOption {
  return (
    typeof value === 'number' &&
    (DURATION_OPTIONS as readonly number[]).includes(value)
  );
}

export function isValidScoreLimitOption(value: unknown): value is ScoreLimitOption {
  return (
    typeof value === 'number' &&
    (SCORE_LIMIT_OPTIONS as readonly number[]).includes(value)
  );
}

export function isValidFieldType(value: unknown): value is FieldType {
  return typeof value === 'string' && (FIELD_TYPES as readonly string[]).includes(value);
}

export function isValidEmoteType(value: unknown): value is EmoteType {
  return typeof value === 'string' && (EMOTE_TYPES as readonly string[]).includes(value);
}

export function isValidCosmeticId(value: unknown): value is CosmeticId {
  return typeof value === 'string' && (COSMETIC_IDS as readonly string[]).includes(value);
}

export function validateMatchSettings(
  partial: Partial<MatchSettings>,
  fallback: MatchSettings
): ValidationResult<MatchSettings> {
  const format = partial.format !== undefined ? partial.format : fallback.format;
  const durationSeconds =
    partial.durationSeconds !== undefined
      ? partial.durationSeconds
      : fallback.durationSeconds;
  const scoreLimit =
    partial.scoreLimit !== undefined ? partial.scoreLimit : fallback.scoreLimit;
  const fieldType = partial.fieldType !== undefined ? partial.fieldType : fallback.fieldType;
  const powerShotEnabled =
    partial.powerShotEnabled !== undefined ? partial.powerShotEnabled : fallback.powerShotEnabled;
  const superKeeperEnabled =
    partial.superKeeperEnabled !== undefined
      ? partial.superKeeperEnabled
      : fallback.superKeeperEnabled;

  if (!isValidMatchFormat(format)) {
    return { valid: false, value: fallback, error: 'Geçersiz maç formatı.' };
  }
  if (!isValidDurationOption(durationSeconds)) {
    return { valid: false, value: fallback, error: 'Geçersiz maç süresi.' };
  }
  if (!isValidScoreLimitOption(scoreLimit)) {
    return { valid: false, value: fallback, error: 'Geçersiz gol limiti.' };
  }
  if (!isValidFieldType(fieldType)) {
    return { valid: false, value: fallback, error: 'Geçersiz saha tipi.' };
  }
  if (typeof powerShotEnabled !== 'boolean' || typeof superKeeperEnabled !== 'boolean') {
    return { valid: false, value: fallback, error: 'Geçersiz süper güç ayarı.' };
  }

  return {
    valid: true,
    value: {
      format,
      durationSeconds,
      scoreLimit,
      fieldType,
      powerShotEnabled,
      superKeeperEnabled,
    },
  };
}
