const test = require('node:test');
const assert = require('node:assert/strict');
const { sequelizeArguments } = require('../src/dbConfig');
const { JOB_STATUSES } = require('../src/constants');

test('a newly provisioned hosted database can use DATABASE_URL', () => {
  const [url, options] = sequelizeArguments({ DATABASE_URL: 'postgres://localhost/example', DB_SSL: 'true' });
  assert.equal(url, 'postgres://localhost/example');
  assert.equal(options.dialect, 'postgres');
  assert.equal(options.dialectOptions.ssl.rejectUnauthorized, true);
});

test('local database credentials work without DATABASE_URL', () => {
  const [db, user, password, options] = sequelizeArguments({
    DB_NAME: 'skillbridge', DB_USER: 'skillbridge', DB_PASSWORD: 'localdev', DB_PORT: '5432'
  });
  assert.deepEqual([db, user, password, options.host, options.port],
    ['skillbridge', 'skillbridge', 'localdev', 'localhost', 5432]);
});

test('database credentials are required', () => {
  assert.throws(() => sequelizeArguments({}), /DATABASE_URL or DB_PASSWORD/);
});

test('jobs support CLOSED alongside moderation statuses', () => {
  assert.deepEqual(JOB_STATUSES, ['PENDING', 'APPROVED', 'REJECTED', 'CLOSED']);
});
