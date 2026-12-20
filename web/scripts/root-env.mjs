import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));

export function loadRootEnv(webDirectory = resolve(scriptDirectory, '..')) {
  const envFile = resolve(webDirectory, '..', '.env');
  if (!existsSync(envFile)) return false;

  const hadNodeEnv = Object.hasOwn(process.env, 'NODE_ENV');
  process.loadEnvFile(envFile);
  if (!hadNodeEnv) delete process.env.NODE_ENV;
  return true;
}
