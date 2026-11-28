const test = require('node:test');
const assert = require('node:assert/strict');
const { missingApplicationProfileFields } = require('../src/profileCompleteness');
const { validateExperience, totalExperienceYears } = require('../src/workExperience');
const { proofKey, validProof, writeProof, readProof, deleteProof } = require('../src/privateIdentityProof');

const profile = {
  name: 'A Seeker', city: 'Cape Town', educationLevel: 'Diploma',
  skills: 'Excel, SQL', bio: 'Building skills through projects', availability: 'Available'
};

test('job application requires a meaningful saved profile', () => {
  assert.deepEqual(missingApplicationProfileFields({}), [
    'Full name', 'Location', 'Highest qualification', 'At least one skill', 'About me', 'Availability'
  ]);
  assert.deepEqual(missingApplicationProfileFields(profile), []);
});

test('identity proof and nationality are not required to apply', () => {
  assert.deepEqual(missingApplicationProfileFields({ ...profile, nationality: '' }), []);
});

test('experience validates chronology and current employment', () => {
  const today = new Date('2026-11-28T00:00:00Z');
  const base = { company: 'Acme', jobTitle: 'Developer', startDate: '2025-01-01', endDate: '2025-12-31' };
  assert.equal(validateExperience(base, today).value.company, 'Acme');
  assert.match(validateExperience({ ...base, endDate: '2024-01-01' }, today).error, /end date/);
  assert.equal(validateExperience({ ...base, isCurrent: true }, today).value.endDate, null);
  assert.match(validateExperience({ ...base, startDate: '2025-02-30' }, today).error, /start date/);
});

test('overlapping roles are not counted twice', () => {
  const jobs = [
    { startDate: '2024-01-01', endDate: '2024-12-31' },
    { startDate: '2024-06-01', endDate: '2025-06-30' }
  ];
  assert.equal(totalExperienceYears(jobs, new Date('2026-11-28')), 1);
});

test('private proof validates signature and encrypts at rest', async () => {
  const key = proofKey({ IDENTITY_DOCUMENT_KEY: Buffer.alloc(32, 7).toString('base64') });
  const pdf = Buffer.from('%PDF-1.4\nminimal fake test');
  assert.equal(validProof(pdf, 'application/pdf'), true);
  assert.equal(validProof(Buffer.from('fake'), 'application/pdf'), false);
  const id = await writeProof(pdf, key);
  try {
    const recovered = await readProof(id, key);
    assert.deepEqual(recovered, pdf);
    await assert.rejects(readProof(id, Buffer.alloc(32, 1)));
  } finally {
    await deleteProof(id);
  }
});
