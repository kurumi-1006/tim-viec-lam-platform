import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import test from 'node:test';
import { loadRootEnv } from '../scripts/root-env.mjs';

const testKey = 'TIMVIECLAM_ROOT_ENV_LOADER_TEST';

function withTemporaryWebDirectory(callback) {
  const temporaryRoot = resolve(
    mkdtempSync(join(tmpdir(), 'timvieclam-root-env-')),
  );
  const webDirectory = join(temporaryRoot, 'web');
  mkdirSync(webDirectory);

  try {
    callback({ temporaryRoot, webDirectory });
  } finally {
    const allowedRoot = `${resolve(tmpdir())}${sep}`;
    if (!temporaryRoot.startsWith(allowedRoot)) {
      throw new Error('Refusing to remove a path outside the temp directory.');
    }
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
}

function withRestoredEnvironment(callback) {
  const previousValue = process.env[testKey];
  delete process.env[testKey];
  try {
    callback();
  } finally {
    if (previousValue === undefined) delete process.env[testKey];
    else process.env[testKey] = previousValue;
  }
}

test('loads repository .env from the web package directory', () => {
  withRestoredEnvironment(() => {
    withTemporaryWebDirectory(({ temporaryRoot, webDirectory }) => {
      writeFileSync(join(temporaryRoot, '.env'), `${testKey}=loaded\n`);

      assert.equal(loadRootEnv(webDirectory), true);
      assert.equal(process.env[testKey], 'loaded');
    });
  });
});

test('keeps explicitly supplied process environment values', () => {
  const previousValue = process.env[testKey];
  process.env[testKey] = 'runtime-value';
  try {
    withTemporaryWebDirectory(({ temporaryRoot, webDirectory }) => {
      writeFileSync(join(temporaryRoot, '.env'), `${testKey}=file-value\n`);

      assert.equal(loadRootEnv(webDirectory), true);
      assert.equal(process.env[testKey], 'runtime-value');
    });
  } finally {
    if (previousValue === undefined) delete process.env[testKey];
    else process.env[testKey] = previousValue;
  }
});

test('leaves NODE_ENV selection to the Next.js command', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  delete process.env.NODE_ENV;
  try {
    withTemporaryWebDirectory(({ temporaryRoot, webDirectory }) => {
      writeFileSync(
        join(temporaryRoot, '.env'),
        `NODE_ENV=test\n${testKey}=loaded\n`,
      );

      assert.equal(loadRootEnv(webDirectory), true);
      assert.equal(process.env.NODE_ENV, undefined);
      assert.equal(process.env[testKey], 'loaded');
    });
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test('allows the web package to start when no root .env exists', () => {
  withTemporaryWebDirectory(({ webDirectory }) => {
    assert.equal(loadRootEnv(webDirectory), false);
  });
});
