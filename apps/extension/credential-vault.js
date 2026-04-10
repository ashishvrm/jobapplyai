/**
 * Credential Vault — AES-256-GCM encryption with PBKDF2 key derivation.
 *
 * Security model:
 * - Passwords encrypted client-side using Web Crypto API (AES-256-GCM)
 * - Key derived from user's master password via PBKDF2 (100,000 iterations, SHA-256)
 * - Only ciphertext + IV stored in Supabase `credentials_vault` table
 * - Decryption happens ONLY in Chrome Extension, locally
 * - Server NEVER sees plaintext passwords
 */

const PBKDF2_ITERATIONS = 100000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;

/**
 * Derives an AES-256-GCM key from a master password using PBKDF2.
 * @param {string} masterPassword - The user's master password (never transmitted)
 * @param {Uint8Array} salt - Random salt (stored alongside ciphertext)
 * @returns {Promise<CryptoKey>}
 */
async function deriveKey(masterPassword, salt) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts plaintext using AES-256-GCM with a PBKDF2-derived key.
 * @param {string} plaintext - The credential to encrypt
 * @param {string} masterPassword - The user's master password
 * @returns {Promise<{ ciphertext: string, iv: string, salt: string }>}
 *   All values are base64-encoded for storage.
 */
export async function encrypt(plaintext, masterPassword) {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKey(masterPassword, salt);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv),
    salt: arrayBufferToBase64(salt),
  };
}

/**
 * Decrypts ciphertext using AES-256-GCM with a PBKDF2-derived key.
 * @param {string} ciphertextB64 - Base64-encoded ciphertext
 * @param {string} ivB64 - Base64-encoded IV
 * @param {string} saltB64 - Base64-encoded salt
 * @param {string} masterPassword - The user's master password
 * @returns {Promise<string>} The decrypted plaintext
 */
export async function decrypt(ciphertextB64, ivB64, saltB64, masterPassword) {
  const salt = base64ToUint8Array(saltB64);
  const iv = base64ToUint8Array(ivB64);
  const ciphertext = base64ToArrayBuffer(ciphertextB64);
  const key = await deriveKey(masterPassword, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

// --- Base64 helpers ---

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToArrayBuffer(b64) {
  return base64ToUint8Array(b64).buffer;
}
