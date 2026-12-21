import { describe, expect, it } from 'vitest';
import {
  APP_VERSION,
  COSMETIC_IDS,
  DEFAULT_COSMETIC_ID,
  DEFAULT_MATCH_SETTINGS,
  EMOTE_TYPES,
  FIELD_TYPES,
  RATE_LIMITS,
  TEAM_COLOR_PRESETS,
  isValidCosmeticId,
  isValidEmoteType,
  isValidFieldType,
  isValidTeamColorId,
  sanitizePlainText,
  validateMatchSettings,
  validateNickname,
  validateRoomName,
  validateTeamName,
} from '@breakball/shared';
import { hashRoomPassword, verifyRoomPassword } from '../security/password.js';
import { ClientRateLimiter } from '../security/rateLimiter.js';

describe('Security utilities (password hashing, XSS sanitization, rate limiting)', () => {
  it('hashes room passwords with random salts and verifies in constant time', () => {
    const h1 = hashRoomPassword('TopSecret99');
    const h2 = hashRoomPassword('TopSecret99');

    expect(h1.salt).not.toBe(h2.salt);
    expect(h1.derivedKeyHex).not.toBe(h2.derivedKeyHex);
    expect(verifyRoomPassword('TopSecret99', h1)).toBe(true);
    expect(verifyRoomPassword('TopSecret99', h2)).toBe(true);
    expect(verifyRoomPassword('WrongPass', h1)).toBe(false);
    expect(verifyRoomPassword('', h1)).toBe(false);
    expect(verifyRoomPassword(undefined, h1)).toBe(false);
  });

  it('sanitizes XSS payloads and control characters from text inputs', () => {
    expect(sanitizePlainText('<script>alert(1)</script>Merhaba')).toBe('Merhaba');
    expect(sanitizePlainText('<b>Selam</b>\u0000\u202E dünya')).toBe('Selam dünya');
    expect(validateNickname('Çağrı-99').valid).toBe(true);
    expect(validateNickname('A').valid).toBe(false);
    expect(validateNickname('ÇokUzunBirKullaniciAdi12345').valid).toBe(false);
    expect(validateNickname('hack<script>').valid).toBe(false);
    expect(validateRoomName('<b>Arena</b> 2026').value).toBe('Arena 2026');
    expect(validateTeamName('<b>Şimşekler</b>').value).toBe('Şimşekler');
    expect(validateTeamName('A').valid).toBe(false);
    expect(validateTeamName('1234567890123456789').valid).toBe(false);
    expect(validateTeamName('<script>alert(1)</script>').valid).toBe(false);
    expect(APP_VERSION).toBe('v0.9.8');
    expect(TEAM_COLOR_PRESETS).toHaveLength(15);
    for (const preset of TEAM_COLOR_PRESETS) {
      expect(isValidTeamColorId(preset.id)).toBe(true);
    }
    expect(isValidTeamColorId('white')).toBe(true);
    expect(isValidTeamColorId('teal')).toBe(true);
    expect(isValidTeamColorId('indigo')).toBe(true);
    expect(isValidTeamColorId('amber')).toBe(true);
    expect(isValidTeamColorId('galatasaray')).toBe(true);
    expect(isValidTeamColorId('fenerbahce')).toBe(true);
    expect(isValidTeamColorId('besiktas')).toBe(true);
    expect(isValidTeamColorId('green')).toBe(false);
    expect(isValidTeamColorId(null)).toBe(false);

    expect(FIELD_TYPES).toHaveLength(6);
    expect(FIELD_TYPES[0]).toBe('classic');
    expect(FIELD_TYPES[1]).toBe('light_grass');
    expect(FIELD_TYPES).toEqual(['classic', 'light_grass', 'futsal', 'ice', 'desert', 'parquet']);
    for (const fieldType of FIELD_TYPES) {
      expect(isValidFieldType(fieldType)).toBe(true);
    }
    expect(isValidFieldType('light_grass')).toBe(true);
    expect(isValidFieldType('desert')).toBe(true);
    expect(isValidFieldType('parquet')).toBe(true);
    expect(isValidFieldType('grass')).toBe(false);
    expect(isValidFieldType(undefined)).toBe(false);

    for (const emote of EMOTE_TYPES) {
      expect(isValidEmoteType(emote)).toBe(true);
    }
    expect(isValidEmoteType('cry')).toBe(false);
    expect(isValidEmoteType(null)).toBe(false);
    expect(isValidEmoteType(123)).toBe(false);

    expect(DEFAULT_COSMETIC_ID).toBe('none');
    expect(COSMETIC_IDS).toEqual([
      'none',
      'bandana',
      'cap',
      'glasses',
      'crown',
      'angry_brows',
      'short_hair',
      'curly_hair',
    ]);
    for (const cosmetic of COSMETIC_IDS) {
      expect(isValidCosmeticId(cosmetic)).toBe(true);
    }
    expect(isValidCosmeticId('angry_brows')).toBe(true);
    expect(isValidCosmeticId('short_hair')).toBe(true);
    expect(isValidCosmeticId('curly_hair')).toBe(true);
    expect(isValidCosmeticId('headphones')).toBe(false);
    expect(isValidCosmeticId('hat')).toBe(false);
    expect(isValidCosmeticId(null)).toBe(false);
    expect(isValidCosmeticId(42)).toBe(false);

    expect(DEFAULT_MATCH_SETTINGS.format).toBe('1v1');
    expect(DEFAULT_MATCH_SETTINGS.superPowersEnabled).toBe(true);
    const validPowersOff = validateMatchSettings(
      { superPowersEnabled: false },
      DEFAULT_MATCH_SETTINGS
    );
    expect(validPowersOff.valid).toBe(true);
    expect(validPowersOff.value.superPowersEnabled).toBe(false);

    const invalidSuperPowersStr = validateMatchSettings(
      { superPowersEnabled: 'yes' as unknown as boolean },
      DEFAULT_MATCH_SETTINGS
    );
    expect(invalidSuperPowersStr.valid).toBe(false);
    expect(invalidSuperPowersStr.error).toBe('Geçersiz süper güç ayarı.');

    const invalidSuperPowersNum = validateMatchSettings(
      { superPowersEnabled: 1 as unknown as boolean },
      DEFAULT_MATCH_SETTINGS
    );
    expect(invalidSuperPowersNum.valid).toBe(false);
    expect(invalidSuperPowersNum.error).toBe('Geçersiz süper güç ayarı.');
  });

  it('enforces chat spam interval and sliding window limits', () => {
    const limiter = new ClientRateLimiter();
    let t = 10_000;

    // First message allowed, immediate duplicate within 600ms blocked
    expect(limiter.allowChat('s1', t)).toBe(true);
    expect(limiter.allowChat('s1', t + 100)).toBe(false);

    // Remaining messages up to chatMaxPerWindow (5) spaced >600ms allowed
    for (let i = 1; i < RATE_LIMITS.chatMaxPerWindow; i++) {
      t += RATE_LIMITS.chatMinIntervalMs + 50;
      expect(limiter.allowChat('s1', t)).toBe(true);
    }

    // 6th message within 10s window blocked
    t += RATE_LIMITS.chatMinIntervalMs + 50;
    expect(limiter.allowChat('s1', t)).toBe(false);

    // After window passes, allowed again
    expect(limiter.allowChat('s1', 10_000 + RATE_LIMITS.chatWindowMs + 100)).toBe(true);
  });

  it('enforces high-frequency input packet rate limit without dropping normal 60Hz streams', () => {
    const limiter = new ClientRateLimiter();
    let t = 1_000;

    // Steady 60Hz stream (every ~16.67ms) for 2 seconds (120 packets) must all pass
    let allowed60Hz = 0;
    for (let i = 0; i < 120; i++) {
      if (limiter.allowInput('s1', t)) allowed60Hz++;
      t += 16.67;
    }
    expect(allowed60Hz).toBe(120);

    // Sudden burst of 200 packets at the exact same millisecond must be throttled
    let allowedBurst = 0;
    for (let i = 0; i < 200; i++) {
      if (limiter.allowInput('s2', 5_000)) allowedBurst++;
    }
    expect(allowedBurst).toBe(RATE_LIMITS.inputBurst);
  });

  it('throttles ping:report updates to at most once per configured interval', () => {
    const limiter = new ClientRateLimiter();
    const start = 10_000;

    expect(limiter.allowPingReport('s1', start)).toBe(true);
    expect(limiter.allowPingReport('s1', start + 1)).toBe(false);
    expect(limiter.allowPingReport('s1', start + RATE_LIMITS.pingReportMinIntervalMs - 1)).toBe(false);
    expect(limiter.allowPingReport('s1', start + RATE_LIMITS.pingReportMinIntervalMs)).toBe(true);

    // Other clients are tracked independently
    expect(limiter.allowPingReport('s2', start + 50)).toBe(true);

    // Cleanup resets client state
    limiter.removeClient('s1');
    expect(limiter.allowPingReport('s1', start + RATE_LIMITS.pingReportMinIntervalMs + 10)).toBe(true);
  });

  it('enforces emote anti-spam minimum interval and sliding window limits', () => {
    const limiter = new ClientRateLimiter();
    let t = 20_000;

    // First emote allowed, duplicate within emoteMinIntervalMs (500ms) blocked
    expect(limiter.allowEmote('e1', t)).toBe(true);
    expect(limiter.allowEmote('e1', t + 100)).toBe(false);
    expect(limiter.allowEmote('e1', t + RATE_LIMITS.emoteMinIntervalMs - 1)).toBe(false);

    // Remaining emotes up to emoteMaxPerWindow (8) spaced >= 500ms allowed
    for (let i = 1; i < RATE_LIMITS.emoteMaxPerWindow; i++) {
      t += RATE_LIMITS.emoteMinIntervalMs + 20;
      expect(limiter.allowEmote('e1', t)).toBe(true);
    }

    // 9th emote inside 10s window blocked
    t += RATE_LIMITS.emoteMinIntervalMs + 20;
    expect(limiter.allowEmote('e1', t)).toBe(false);

    // Independent client is unaffected
    expect(limiter.allowEmote('e2', t)).toBe(true);

    // Allowed again once sliding window elapses
    expect(limiter.allowEmote('e1', 20_000 + RATE_LIMITS.emoteWindowMs + 100)).toBe(true);

    // removeClient resets emote window state
    limiter.removeClient('e1');
    expect(limiter.allowEmote('e1', 20_000 + RATE_LIMITS.emoteWindowMs + 110)).toBe(true);
  });
});
