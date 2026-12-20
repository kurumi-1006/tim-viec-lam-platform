import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

const dotenvFiles = [];
for (const file of ['../.env', '../.env.example']) {
  try {
    dotenvFiles.push(readFileSync(new URL(file, import.meta.url), 'utf8'));
  } catch {
    // Continue to the checked-in local defaults when no .env exists.
  }
}
const dotenvValue = (key) =>
  dotenvFiles
    .map((dotenv) =>
      dotenv
        .split(/\r?\n/)
        .map((line) =>
          line.match(new RegExp(`^\\s*${key}\\s*=\\s*(.+?)\\s*$`))?.[1],
        )
        .find(Boolean),
    )
    .find(Boolean);

const testUrl = process.env.TEST_DATABASE_URL ?? dotenvValue('TEST_DATABASE_URL');
if (!testUrl) {
  console.error('Set TEST_DATABASE_URL to a dedicated PostgreSQL test database.');
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(testUrl);
} catch {
  console.error('TEST_DATABASE_URL must be a valid PostgreSQL URL.');
  process.exit(1);
}
const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, '')).split('?')[0];
if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
  console.error('TEST_DATABASE_URL must use PostgreSQL.');
  process.exit(1);
}
if (!databaseName.endsWith('_test')) {
  console.error(`Refusing to run integration tests against database "${databaseName}"; the name must end in _test.`);
  process.exit(1);
}

const devUrl = process.env.DATABASE_URL ?? dotenvValue('DATABASE_URL');
if (devUrl) {
  try {
    const dev = new URL(devUrl);
    const sameTarget =
      dev.hostname === parsed.hostname &&
      dev.port === parsed.port &&
      dev.pathname === parsed.pathname;
    if (sameTarget) {
      console.error('Refusing to run integration tests against DATABASE_URL.');
      process.exit(1);
    }
  } catch {
    console.error('DATABASE_URL is invalid; refusing to run integration tests.');
    process.exit(1);
  }
}

const testRedisUrl = process.env.TEST_REDIS_URL ?? dotenvValue('TEST_REDIS_URL');
if (!testRedisUrl) {
  console.error('Set TEST_REDIS_URL to a dedicated local Redis test service.');
  process.exit(1);
}

let parsedTestRedis;
try {
  parsedTestRedis = new URL(testRedisUrl);
} catch {
  console.error('TEST_REDIS_URL must be a valid Redis URL.');
  process.exit(1);
}
if (
  parsedTestRedis.protocol !== 'redis:' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(parsedTestRedis.hostname)
) {
  console.error('TEST_REDIS_URL must point to a local Redis test service.');
  process.exit(1);
}

const devRedisUrl = process.env.REDIS_URL ?? dotenvValue('REDIS_URL');
if (devRedisUrl) {
  try {
    const parsedDevRedis = new URL(devRedisUrl);
    if (
      parsedDevRedis.hostname === parsedTestRedis.hostname &&
      parsedDevRedis.port === parsedTestRedis.port
    ) {
      console.error('Refusing to run integration tests against the development Redis service.');
      process.exit(1);
    }
  } catch {
    console.error('REDIS_URL is invalid; refusing to run integration tests.');
    process.exit(1);
  }
}

const env = {
  ...process.env,
  DATABASE_URL: testUrl,
  TEST_DATABASE_URL: testUrl,
  REDIS_URL: testRedisUrl,
};
for (const [entryPoint, ...args] of [
  ['../node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  [
    '../node_modules/jest/bin/jest.js',
    '--config',
    'test/jest-integration.json',
    '--runInBand',
  ],
]) {
  const cliPath = fileURLToPath(new URL(entryPoint, import.meta.url));
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    env,
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
