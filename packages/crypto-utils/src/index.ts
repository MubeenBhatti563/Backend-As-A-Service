import * as crypto from 'crypto';

/**
 * Generates a cryptographically secure random token in hex format.
 * Defaults to 32 bytes (64 hex characters).
 */
export function generateCryptoToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Computes a SHA-256 hash of a raw string token in hex format.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generates a cryptographically secure random password in hex format.
 * Defaults to 24 bytes (48 hex characters).
 */
export function generateSecurePassword(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

function deriveAes256Key(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypts a plaintext string using AES-256-GCM with a key derived from `secret`.
 * Returns `<ivHex>:<authTagHex>:<cipherHex>`.
 */
export function encryptSecret(plaintext: string, secret: string): string {
  const key = deriveAes256Key(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts a payload produced by `encryptSecret`.
 */
export function decryptSecret(payload: string, secret: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format');
  }
  const [ivHex, tagHex, cipherHex] = parts;
  const key = deriveAes256Key(secret);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
