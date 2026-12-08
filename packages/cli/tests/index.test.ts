import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { COMMANDS, InputError } from '../src/index.js';

const require = createRequire(import.meta.url);
const cli = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', pathToFileURL(require.resolve('tsx')).href, fileURLToPath(new URL('../src/cli.ts', import.meta.url)), ...args], { encoding: 'utf8' });

test('executable CLI reports the package version rather than a stale hard-coded cohort', async () => {
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const result = cli('--version');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), metadata.version);
});

test('the package is the mpfrontend binary only: ftg belongs to the FTG-CLI package', async () => {
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(metadata.name, '@mpfrontend/cli');
  assert.deepEqual(metadata.bin, { mpfrontend: './dist/cli.js' });
  assert.deepEqual(COMMANDS, ['init', 'create', 'design', 'skills', 'catalog']);
});

test('the retired generator commands are unknown, and the usage points at ftg', () => {
  for (const command of ['generate', 'check']) {
    const result = cli(command, '--config', 'ftg.config.json');
    assert.equal(result.status, 2);
    assert.match(result.stdout, /ftg generate form\|table/);
    assert.doesNotMatch(result.stdout, /--config/);
  }
});

test('create feature no longer takes a resource; lists and forms come from ftg', () => {
  const result = cli('create', 'feature', '--app', 'apps/customer', '--name', 'orders', '--resource', 'orders');
  assert.equal(result.status, 2);
  assert.match(result.stderr, /UNKNOWN_CREATE_OPTION/);
});

test('a refusal keeps its exit code', () => {
  assert.equal(new InputError('X').exitCode, 2);
  assert.equal(new InputError('X', 4).exitCode, 4);
});
