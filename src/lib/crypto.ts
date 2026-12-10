import { apiClient } from './api-client';

let cachedCryptoKey: CryptoKey | null = null;
let keyFetchPromise: Promise<CryptoKey> | null = null;

/**
 * Converts a PEM-encoded SubjectPublicKeyInfo string to a Web Crypto CryptoKey
 */
function pemToSpki(pem: string): ArrayBuffer {
  const b64Lines = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  const byteStr = window.atob(b64Lines);
  const bytes = new Uint8Array(byteStr.length);
  for (let i = 0; i < byteStr.length; i++) {
    bytes[i] = byteStr.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Fetches and caches the server's RSA public key for encryption
 */
export async function getAuthPublicKey(): Promise<CryptoKey> {
  if (cachedCryptoKey) {
    return cachedCryptoKey;
  }

  if (keyFetchPromise) {
    return keyFetchPromise;
  }

  keyFetchPromise = (async () => {
    try {
      const response: any = await apiClient.get('/api/auth/public-key/');
      const pem = response?.public_key || response?.data?.public_key;
      if (!pem) {
        throw new Error('Public key missing from server response.');
      }

      const spkiBuffer = pemToSpki(pem);
      const key = await window.crypto.subtle.importKey(
        'spki',
        spkiBuffer,
        {
          name: 'RSA-OAEP',
          hash: 'SHA-256',
        },
        false,
        ['encrypt']
      );

      cachedCryptoKey = key;
      return key;
    } catch (err) {
      cachedCryptoKey = null;
      throw err;
    } finally {
      keyFetchPromise = null;
    }
  })();

  return keyFetchPromise;
}

/**
 * Encrypts a plaintext password using RSA-OAEP with SHA-256 and returns a Base64 string.
 * This ensures credentials are never transmitted or exposed in DevTools in plaintext.
 */
export async function encryptPassword(plaintext: string): Promise<string> {
  if (!plaintext) return '';

  try {
    const key = await getAuthPublicKey();
    const encoder = new TextEncoder();
    const encodedData = encoder.encode(plaintext);

    const encryptedBuffer = await window.crypto.subtle.encrypt(
      {
        name: 'RSA-OAEP',
      },
      key,
      encodedData
    );

    // Convert ArrayBuffer to Base64
    const bytes = new Uint8Array(encryptedBuffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  } catch (err) {
    console.warn('Client-side RSA encryption unavailable, falling back:', err);
    // Return empty string or handle gracefully
    throw err;
  }
}
