import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('Set DATABASE_URL to the database that should be backed up.');
  process.exit(1);
}

const outputDirectory = resolve(process.argv[2] ?? resolve(root, 'backups'));
mkdirSync(outputDirectory, { recursive: true });
const timestamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const backupFile = resolve(outputDirectory, `timvieclam-${timestamp}.dump`);

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status ?? 'unknown'}.`);
}

try {
  run('pg_dump', ['--format=custom', '--no-owner', '--file', backupFile], { ...process.env, PGDATABASE: databaseUrl });
  run('pg_restore', ['--list', backupFile]);
  console.log(`Backup created and catalog-verified: ${backupFile}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Backup failed.');
  process.exit(1);
}
