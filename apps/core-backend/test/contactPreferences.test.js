const test = require('node:test');
const assert = require('node:assert/strict');
const { normalisePhone, requirePhoneNumber, normaliseLinkedInUrl, parseJobAlertChoice } = require('../src/contactPreferences');

test('blank phone is optional', () => assert.equal(normalisePhone('').value, ''));
test('local and international phone formats supported', () => {
  assert.equal(normalisePhone('082 123 4567').value, '082 123 4567');
  assert.equal(normalisePhone('+27 82 123 4567').value, '+27 82 123 4567');
});
test('invalid telephone data rejected', () => {
  assert.ok(normalisePhone('12').error);
  assert.ok(normalisePhone('abc1234567').error);
  assert.ok(normalisePhone('1234567890123456').error);
  assert.ok(normalisePhone(123456789).error);
});
test('notifications default off and require explicit boolean', () => {
  assert.equal(parseJobAlertChoice(undefined, 'SEEKER').value, false);
  assert.equal(parseJobAlertChoice(false, 'SEEKER').value, false);
  assert.equal(parseJobAlertChoice(true, 'SEEKER').value, true);
  assert.ok(parseJobAlertChoice('true', 'SEEKER').error);
});
test('employer cannot subscribe to seeker job alerts', () => {
  assert.ok(parseJobAlertChoice(true, 'EMPLOYER').error);
});

test('phone is mandatory for registration and profile contact updates', () => {
  assert.match(requirePhoneNumber('').error, /required/);
  assert.match(requirePhoneNumber(undefined).error, /required/);
  assert.equal(requirePhoneNumber('082 123 4567').value, '082 123 4567');
});

test('LinkedIn validation allows only HTTPS personal profiles', () => {
  assert.equal(normaliseLinkedInUrl('').value, '');
  assert.equal(normaliseLinkedInUrl('https://www.linkedin.com/in/example').value,
    'https://www.linkedin.com/in/example');
  for (const url of [
    'http://linkedin.com/in/example', 'https://linkedin.com.evil.net/in/any',
    'javascript:alert(1)', 'https://www.linkedin.com/evil',
    'https://user:pass@linkedin.com/in/example'
  ]) assert.ok(normaliseLinkedInUrl(url).error, url);
});
