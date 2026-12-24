export const LOCK_PBKDF2_ITERATIONS = 600_000;
export const LOCK_MIN_ITERATIONS = 10_000;
export const LOCK_MAX_ITERATIONS = 2_000_000;
export const LOCK_SALT_MIN_HEX_LEN = 16;
export const LOCK_SALT_MAX_HEX_LEN = 128;
export const LOCK_HASH_HEX_LEN = 64;
export const LOCK_IV_HEX_LEN = 24;
export const MIN_NEW_LOCK_PASSWORD_LENGTH = 8;
export const MAX_LOCK_PASSWORD_LENGTH = 256;
export const MAX_LOCK_HINT_LENGTH = 80;

const HEX_PATTERN = /^[0-9a-f]+$/i;

export function isValidHex(value: unknown, minLen = 2, maxLen = 256): value is string {
  if (typeof value !== 'string') return false;
  const clean = value.trim();
  if (clean.length < minLen || clean.length > maxLen || clean.length % 2 !== 0) {
    return false;
  }
  return HEX_PATTERN.test(clean);
}

export function normalizeLockIterations(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const rounded = Math.trunc(raw);
  if (rounded < LOCK_MIN_ITERATIONS || rounded > LOCK_MAX_ITERATIONS) return null;
  return rounded;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  if (!isValidHex(clean, 2, 256)) {
    throw new Error('Malformed hexadecimal value.');
  }
  const len = clean.length / 2;
  const buffer = new ArrayBuffer(len);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.crypto) &&
    Boolean(window.crypto.subtle) &&
    typeof window.crypto.getRandomValues === 'function'
  );
}

export function generateSaltHex(byteLength = 16): string {
  const buf = new Uint8Array(byteLength);
  window.crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

/**
 * Single PBKDF2-SHA256 pass deriving 512 bits:
 * - First 256 bits: password verification hash (matches legacy 256-bit hashes)
 * - Second 256 bits: non-extractable AES-GCM-256 key for encrypting local storage at rest
 */
export async function deriveLockMaterial(
  password: string,
  saltHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<{ hash: string; encryptionKey: CryptoKey }> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Secure cryptography is unavailable in this browser.');
  }
  if (password.length > MAX_LOCK_PASSWORD_LENGTH) {
    throw new Error('Password exceeds maximum allowed length.');
  }
  const safeIterations = normalizeLockIterations(iterations);
  if (safeIterations === null) {
    throw new Error('Invalid password derivation parameters.');
  }
  if (!isValidHex(saltHex, LOCK_SALT_MIN_HEX_LEN, LOCK_SALT_MAX_HEX_LEN)) {
    throw new Error('Invalid password salt.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: safeIterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    512
  );
  const allBytes = new Uint8Array(bits);
  const verifierBytes = allBytes.slice(0, 32);
  const aesKeyBytes = allBytes.slice(32, 64);

  const encryptionKey = await window.crypto.subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return {
    hash: bytesToHex(verifierBytes),
    encryptionKey,
  };
}

export async function derivePasswordHash(
  password: string,
  saltHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<string> {
  const { hash } = await deriveLockMaterial(password, saltHex, iterations);
  return hash;
}

export async function createLockCredential(password: string): Promise<{
  salt: string;
  hash: string;
  iterations: number;
  encryptionKey: CryptoKey;
}> {
  const salt = generateSaltHex(16);
  const iterations = LOCK_PBKDF2_ITERATIONS;
  const { hash, encryptionKey } = await deriveLockMaterial(password, salt, iterations);
  return { salt, hash, iterations, encryptionKey };
}

export async function verifyAndDeriveLockKey(
  password: string,
  saltHex: string,
  expectedHashHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<{ ok: boolean; encryptionKey: CryptoKey | null }> {
  if (
    !password ||
    password.length > MAX_LOCK_PASSWORD_LENGTH ||
    !isValidHex(saltHex, LOCK_SALT_MIN_HEX_LEN, LOCK_SALT_MAX_HEX_LEN) ||
    !isValidHex(expectedHashHex, LOCK_HASH_HEX_LEN, LOCK_HASH_HEX_LEN)
  ) {
    return { ok: false, encryptionKey: null };
  }
  const safeIterations = normalizeLockIterations(iterations);
  if (safeIterations === null) return { ok: false, encryptionKey: null };
  try {
    const { hash, encryptionKey } = await deriveLockMaterial(password, saltHex, safeIterations);
    const ok = constantTimeEqual(hash.toLowerCase(), expectedHashHex.trim().toLowerCase());
    return { ok, encryptionKey: ok ? encryptionKey : null };
  } catch {
    return { ok: false, encryptionKey: null };
  }
}

export async function verifyLockPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<boolean> {
  const res = await verifyAndDeriveLockKey(password, saltHex, expectedHashHex, iterations);
  return res.ok;
}

export async function encryptBytesPayload(
  plainBuffer: ArrayBuffer,
  key: CryptoKey
): Promise<{ iv: string; cipherBytes: ArrayBuffer }> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Secure cryptography is unavailable in this browser.');
  }
  const ivBuffer = new ArrayBuffer(12);
  const ivBytes = new Uint8Array(ivBuffer);
  window.crypto.getRandomValues(ivBytes);
  const cipherBytes = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    plainBuffer
  );
  return { iv: bytesToHex(ivBytes), cipherBytes };
}

export async function decryptBytesPayload(
  ivHex: string,
  cipherBytes: ArrayBuffer,
  key: CryptoKey
): Promise<ArrayBuffer> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Secure cryptography is unavailable in this browser.');
  }
  if (!isValidHex(ivHex, LOCK_IV_HEX_LEN, LOCK_IV_HEX_LEN)) {
    throw new Error('Invalid encryption vector.');
  }
  const ivBytes = hexToBytes(ivHex);
  return window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    cipherBytes
  );
}

export async function encryptJsonPayload(
  data: unknown,
  key: CryptoKey
): Promise<{ iv: string; ciphertext: string }> {
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const plainBuf = encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength);
  const { iv, cipherBytes } = await encryptBytesPayload(plainBuf, key);
  return {
    iv,
    ciphertext: bytesToBase64(new Uint8Array(cipherBytes)),
  };
}

export async function decryptJsonPayload<T>(
  ivHex: string,
  ciphertextBase64: string,
  key: CryptoKey
): Promise<T> {
  const cipherBytes = base64ToBytes(ciphertextBase64);
  const cipherBuf = cipherBytes.buffer.slice(
    cipherBytes.byteOffset,
    cipherBytes.byteOffset + cipherBytes.byteLength
  );
  const plainBuf = await decryptBytesPayload(ivHex, cipherBuf, key);
  const jsonText = new TextDecoder().decode(plainBuf);
  return JSON.parse(jsonText) as T;
}
