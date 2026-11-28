import crypto from 'node:crypto';

const RAW_KEY = process.env.ENCRYPTION_KEY || 'equipcare-aes256-encryption-key-32b!';
const AES_KEY = crypto.createHash('sha256').update(RAW_KEY).digest();
const TOKEN_SECRET = process.env.PASSPORT_TOKEN_SECRET || 'equipcare-passport-expirable-secret';

/**
 * Encrypts sensitive string data at rest using AES-256-GCM (REQ-26).
 */
export function encryptSensitive(plainText) {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitive(payload) {
  if (!payload || !payload.includes(':')) return payload || '';
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

/**
 * Generates an expirable raw token and stores only its SHA-256 HMAC hash (REQ-35).
 */
export function createExpirableShareToken(ttlHours = 48) {
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashShareToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
  return { rawToken, tokenHash, expiresAt };
}

export function hashShareToken(rawToken) {
  return crypto.createHmac('sha256', TOKEN_SECRET).update(String(rawToken)).digest('hex');
}
