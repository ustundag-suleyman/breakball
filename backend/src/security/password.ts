import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export interface PasswordHash {
  salt: string;
  derivedKeyHex: string;
}

const KEY_LENGTH = 32;

/**
 * Hashes a room password with a per-room random salt using scrypt.
 * Plaintext passwords are never stored in memory or serialized to clients.
 */
export function hashRoomPassword(password: string): PasswordHash {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, KEY_LENGTH, { N: 1024, r: 8, p: 1 });
  return {
    salt,
    derivedKeyHex: derivedKey.toString('hex'),
  };
}

/**
 * Constant-time password verification against a stored room password hash.
 */
export function verifyRoomPassword(candidate: string | undefined, stored: PasswordHash): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0) {
    return false;
  }
  const candidateKey = scryptSync(candidate, stored.salt, KEY_LENGTH, { N: 1024, r: 8, p: 1 });
  const storedKey = Buffer.from(stored.derivedKeyHex, 'hex');
  if (candidateKey.length !== storedKey.length) {
    return false;
  }
  return timingSafeEqual(candidateKey, storedKey);
}
