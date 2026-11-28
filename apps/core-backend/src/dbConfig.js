'use strict';

function sequelizeArguments(env) {
  const options = {
    dialect: 'postgres',
    logging: false
  };

  if (env.DB_SSL === 'true') {
    options.dialectOptions = {
      ssl: { require: true, rejectUnauthorized: true }
    };
  }

  if (env.DATABASE_URL) {
    return [env.DATABASE_URL, options];
  }

  if (!env.DB_PASSWORD) {
    throw new Error('Set DATABASE_URL or DB_PASSWORD in .env');
  }

  return [
    env.DB_NAME || 'skillbridge_sa',
    env.DB_USER || 'postgres',
    env.DB_PASSWORD,
    {
      ...options,
      host: env.DB_HOST || 'localhost',
      port: Number(env.DB_PORT || 5432)
    }
  ];
}

module.exports = { sequelizeArguments };
