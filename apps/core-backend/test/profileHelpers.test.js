const test = require('node:test');
const assert = require('node:assert/strict');
const { normaliseSkills, publicLocation } = require('../src/profileHelpers');

test('skills are deduplicated and sorted alphabetically', () => {
  assert.equal(normaliseSkills('SQL, React, java, sql, Python,  '), 'java, Python, React, SQL');
});

test('public location omits the private street address and postal code', () => {
  assert.equal(publicLocation({
    streetAddress: '12 Secret Street',
    suburb: 'Bellville', city: 'Cape Town', province: 'Western Cape', postalCode: '7530'
  }), 'Bellville, Cape Town, Western Cape');
});

test('public location supports partial addresses', () => {
  assert.equal(publicLocation({city: 'Cape Town'}), 'Cape Town');
});
