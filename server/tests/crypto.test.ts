import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'equipe-ia-crypto-'));

const { decryptSecret, encryptSecret, maskKey } = await import('../src/crypto');

test('chiffrement/dechiffrement AES-256-GCM', () => {
  const encrypted = encryptSecret('cle-secrete-123');
  assert.notEqual(encrypted, 'cle-secrete-123');
  assert.equal(decryptSecret(encrypted), 'cle-secrete-123');
});

test('deux chiffrements du meme texte different (IV aleatoire)', () => {
  assert.notEqual(encryptSecret('meme-texte'), encryptSecret('meme-texte'));
});

test('detecte une altération du ciphertext', () => {
  const encrypted = encryptSecret('secret');
  const raw = Buffer.from(encrypted, 'base64url');
  raw[raw.length - 1] ^= 0xff;
  assert.throws(() => decryptSecret(raw.toString('base64url')));
});

test('maskKey n expose que les 4 derniers caracteres', () => {
  assert.equal(maskKey('sk-1234567890abcd'), '••••abcd');
  assert.equal(maskKey('abc'), '••••');
});
