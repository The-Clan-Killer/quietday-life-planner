export const LOCK_PBKDF2_ITERATIONS = 120_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const buffer = new ArrayBuffer(len);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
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

export async function derivePasswordHash(
  password: string,
  saltHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<string> {
  if (!isWebCryptoAvailable()) {
    throw new Error('Secure cryptography is unavailable in this browser.');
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
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function createLockCredential(password: string): Promise<{
  salt: string;
  hash: string;
  iterations: number;
}> {
  const salt = generateSaltHex(16);
  const iterations = LOCK_PBKDF2_ITERATIONS;
  const hash = await derivePasswordHash(password, salt, iterations);
  return { salt, hash, iterations };
}

export async function verifyLockPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string,
  iterations = LOCK_PBKDF2_ITERATIONS
): Promise<boolean> {
  if (!saltHex || !expectedHashHex) return false;
  try {
    const derived = await derivePasswordHash(password, saltHex, iterations);
    return constantTimeEqual(derived, expectedHashHex);
  } catch {
    return false;
  }
}
