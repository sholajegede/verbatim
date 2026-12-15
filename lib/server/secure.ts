import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

let fallbackSecret: Buffer | undefined;

/** The key that signs sign-in cookies. Taken from SESSION_SECRET, or ADMIN_PASSWORD when that is all there is. */
function sessionKey(): Buffer {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (secret) return createHash('sha256').update(`verbatim-session:${secret}`).digest();
  fallbackSecret ??= randomBytes(32);
  return fallbackSecret;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function checkPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = scryptSync(password, Buffer.from(salt, 'base64'), expected.length);
  return timingSafeEqual(actual, expected);
}

export function sameText(a: string, b: string): boolean {
  const x = createHash('sha256').update(a).digest();
  const y = createHash('sha256').update(b).digest();
  return timingSafeEqual(x, y);
}

export interface Token {
  role: 'admin' | 'clerk' | 'owner';
  id: string;
  exp: number;
}

export function signToken(token: Token): string {
  const body = Buffer.from(JSON.stringify(token)).toString('base64url');
  const mac = createHmac('sha256', sessionKey()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function readToken(value: string | undefined): Token | null {
  if (!value) return null;
  const [body, mac] = value.split('.');
  if (!body || !mac) return null;
  const expected = createHmac('sha256', sessionKey()).update(body).digest('base64url');
  if (!sameText(mac, expected)) return null;
  try {
    const token = JSON.parse(Buffer.from(body, 'base64url').toString()) as Token;
    return token.exp > Date.now() ? token : null;
  } catch {
    return null;
  }
}

/** RECORD_KEY turns on encryption of every stored record. Any long random string works. */
function recordKey(): Buffer | null {
  const key = process.env.RECORD_KEY;
  return key ? createHash('sha256').update(`verbatim-record:${key}`).digest() : null;
}

export function encryptionOn(): boolean {
  return recordKey() !== null;
}

/** AES-256-GCM. Returns the text unchanged when RECORD_KEY is not set. */
export function seal(text: string): { body: string; encrypted: boolean } {
  const key = recordKey();
  if (!key) return { body: text, encrypted: false };
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return { body: `v1:${Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')}`, encrypted: true };
}

export function open(body: string, encrypted: boolean): string {
  if (!encrypted) return body;
  const key = recordKey();
  if (!key) throw new Error('This record is encrypted and RECORD_KEY is not set.');
  const raw = Buffer.from(body.slice(3), 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}

export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
