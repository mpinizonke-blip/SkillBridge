'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const uploadFolder = path.join(__dirname, '..', 'uploads', 'profile-pictures');
const imageTypes = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

function imageSignatureValid(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimeType === 'image/jpeg') {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  }
  if (mimeType === 'image/webp') {
    return buffer.length > 12 && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
  }
  return false;
}

function cloudinaryConfigured(env) {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

async function saveLocalProfilePicture(buffer, mimeType, port) {
  if (!imageSignatureValid(buffer, mimeType)) {
    throw new Error('Image contents do not match JPG, PNG or WebP format');
  }
  await fs.mkdir(uploadFolder, { recursive: true });
  const filename = randomUUID() + imageTypes[mimeType];
  await fs.writeFile(path.join(uploadFolder, filename), buffer, { flag: 'wx' });
  return `http://localhost:${port}/uploads/profile-pictures/${filename}`;
}

async function deleteLocalProfilePicture(url, port) {
  const prefix = `http://localhost:${port}/uploads/profile-pictures/`;
  if (typeof url !== 'string' || !url.startsWith(prefix)) return;
  const filename = url.substring(prefix.length);
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(filename)) return;
  await fs.rm(path.join(uploadFolder, filename), { force: true });
}

module.exports = {
  uploadFolder,
  imageSignatureValid,
  cloudinaryConfigured,
  saveLocalProfilePicture,
  deleteLocalProfilePicture
};
