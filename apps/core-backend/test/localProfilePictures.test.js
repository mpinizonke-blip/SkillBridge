const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { imageSignatureValid, cloudinaryConfigured, saveLocalProfilePicture, deleteLocalProfilePicture, uploadFolder } = require('../src/localProfilePictures');

test('rejects spoofed content-type on image upload', () => {
  assert.equal(imageSignatureValid(Buffer.from('<html>'), 'image/png'), false);
});

test('accepts correct PNG signature', () => {
  const png = Buffer.from([137,80,78,71,13,10,26,10,0,0]);
  assert.equal(imageSignatureValid(png, 'image/png'), true);
});

test('requires all Cloudinary environment variables', () => {
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: 'cloud' }), false);
  assert.equal(cloudinaryConfigured({ CLOUDINARY_CLOUD_NAME: 'cloud', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' }), true);
});

test('local upload creates a file and can remove it', async () => {
  const fakePng = Buffer.from([137,80,78,71,13,10,26,10,0,0]);
  const url = await saveLocalProfilePicture(fakePng, 'image/png', 4001);
  const filename = url.split('/').pop();
  const path = require('node:path').join(uploadFolder, filename);
  assert.deepEqual(await fs.readFile(path), fakePng);
  await deleteLocalProfilePicture(url, 4001);
  await assert.rejects(fs.stat(path), { code: 'ENOENT' });
});
