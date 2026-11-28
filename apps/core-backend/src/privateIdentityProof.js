'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomBytes, randomUUID, createCipheriv, createDecipheriv } = require('node:crypto');

// Stored outside any public static route. On Render's ephemeral filesystem, do not
// use this mechanism in production; integrate durable private object storage first.
const folder = path.join(__dirname, '..', 'uploads', 'identity-private');

function proofKey(env = process.env) {
  const key = Buffer.from(env.IDENTITY_DOCUMENT_KEY || '', 'base64');
  if (key.length !== 32 || Buffer.from(key).toString('base64') !== env.IDENTITY_DOCUMENT_KEY) {
    throw new Error('Set IDENTITY_DOCUMENT_KEY to a base64-encoded 32-byte random key');
  }
  return key;
}

function validProof(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimeType === 'application/pdf') return buffer.length > 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (mimeType === 'image/jpeg') return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return false;
}

function locationFor(id) {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw new Error('Invalid document identifier');
  return path.join(folder, id + '.bin');
}

async function writeProof(buffer, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const id = randomUUID();
  const payload = Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  await fs.writeFile(locationFor(id), payload, { flag: 'wx', mode: 0o600 });
  return id;
}

async function readProof(id, key) {
  const payload = await fs.readFile(locationFor(id));
  if (payload.length < 29) throw new Error('Corrupt proof file');
  const decipher = createDecipheriv('aes-256-gcm', key, payload.subarray(0, 12));
  decipher.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]);
}

async function deleteProof(id) {
  if (!id) return;
  await fs.rm(locationFor(id), { force: true });
}

module.exports = { proofKey, validProof, writeProof, readProof, deleteProof };
