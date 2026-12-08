import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join, dirname, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {ESLint} from 'eslint';
import * as prettier from 'prettier';
import {workspaceConfig} from '@mpfrontend/workspace-config/eslint';
import formatter from '@mpfrontend/workspace-config/prettier';
import {applicationFiles, createApplication, createShell, shellFiles, workspaceFiles} from '../src/index.js';

// The cohort version is the one the root declares, so that moving the cohort moves no test.
const declared=(JSON.parse(await readFile(new URL('../../../package.json',import.meta.url),'utf8')) as {version:string}).version;

const shortName = 'ab', longName = 'a' + 'b'.repeat(48);
/** Files that the generated .prettierignore leaves to the tool that writes them. */
const toolOwned = (path: string) => path.startsWith('.mpfrontend/') || path === 'pnpm-workspace.yaml' || path.endsWith('next-env.d.ts');

async function unformatted(files: Record<string, string>): Promise<string[]> {
  const failures: string[] = [];
  for (const [path, content] of Object.entries(files)) {
    if (toolOwned(path)) continue;
    const info = await prettier.getFileInfo(path);
    if (!info.inferredParser) continue;
    if (!await prettier.check(content, {...formatter, filepath: path})) failures.push(path);
  }
  return failures;
}

test('init writes the quality profile, the check and a CI-neutral gate', () => {
  const files = workspaceFiles('consumer');
  const manifest = JSON.parse(files['package.json']!);
  assert.equal(manifest.scripts.check, 'prettier --check . && nx run-many -t lint typecheck test build ftg-validate catalog-check');
  assert.equal(manifest.scripts['format:check'], 'prettier --check .');
  // The module boundary rule reads the root tsconfig.base.json; without it, it prints a read error when it fires.
  assert.equal(JSON.parse(files['tsconfig.base.json']!).extends, '@mpfrontend/workspace-config/tsconfig/base.json');
  // Prettier, then every project's format target, which also writes the lint fixes (imports, blank lines).
  assert.equal(manifest.scripts.format, 'prettier --write . && nx run-many -t format');
  for (const dependency of ['@mpfrontend/workspace-config', 'eslint', 'prettier', 'tsx', 'nx', 'typescript']) {
    assert.ok(manifest.devDependencies[dependency], dependency + ' is pinned by init');
  }
  const nx = JSON.parse(files['nx.json']!);
  for (const target of ['build', 'typecheck', 'lint', 'test', 'format:check', 'catalog-check']) {
    assert.equal(nx.targetDefaults[target].cache, true, target + ' is cached');
    assert.deepEqual(nx.targetDefaults[target].inputs, ['default', 'sharedGlobals']);
  }
  assert.ok(nx.namedInputs.sharedGlobals.includes('{workspaceRoot}/eslint.config.mjs'));
  assert.match(files['eslint.config.mjs']!, /workspaceConfig\(\)/);
  assert.match(files['prettier.config.mjs']!, /@mpfrontend\/workspace-config\/prettier/);
  assert.match(files['.prettierignore']!, /contracts\/openapi\//);
  assert.match(files['.github/workflows/check.yml']!, /run: sh tools\/ci\/check\.sh/);
  assert.match(files['tools/ci/check.sh']!, /pnpm install --frozen-lockfile\npnpm check --skip-nx-cache\n$/);
  assert.match(files['AGENTS.md']!, /pnpm check/);
  assert.match(files['AGENTS.md']!, /create feature/);
  assert.match(files['CODEOWNERS']!, /^\/apps\/\s+@owner-placeholder\/apps$/m);
  assert.match(files['CODEOWNERS']!, /^\/packages\/\s+@owner-placeholder\/shared-packages$/m);
  assert.match(files['.agents/skills/README.md']!, /`mpfrontend-`\nprefix is reserved/);
  assert.equal(manifest.devDependencies['@mpfrontend/nx-plugin'], declared, 'the Nx generators are installed');
});

test('create app writes format, format:check, lint and test targets and extends the shared configuration', async () => {
  const files = await applicationFiles('sample', '@consumer/shell');
  const project = JSON.parse(files['project.json']!);
  assert.equal(project.targets.format.options.command, 'pnpm exec prettier --write apps/sample && pnpm exec eslint --fix apps/sample');
  assert.equal(project.targets['format:check'].options.command, 'pnpm exec prettier --check apps/sample');
  assert.equal(project.targets.lint.options.command, 'pnpm exec eslint apps/sample');
  // Apps test with Vitest and Testing Library in a DOM, as ftg's generated tests do.
  assert.equal(project.targets.test.options.command, 'pnpm exec vitest run');
  assert.equal(project.targets.test.options.cwd, 'apps/sample');
  assert.match(files['vitest.config.ts']!, /environment: 'jsdom'/);
  assert.equal(JSON.parse(files['package.json']!).devDependencies.vitest, '5.1.2');
  assert.deepEqual(project.tags, ['scope:sample', 'runtime:mixed', 'type:app']);
  assert.equal(JSON.parse(files['tsconfig.json']!).extends, '@mpfrontend/workspace-config/tsconfig/next.json');
  assert.match(files['eslint.config.mjs']!, /from '\.\.\/\.\.\/eslint\.config\.mjs'/);
  assert.ok(Object.keys(files).some(path => path.endsWith('.test.ts')), 'the template ships a test for its test target');
});

test('every file that init writes passes the shared formatter for the shortest and the longest names', async () => {
  for (const name of [shortName, longName]) {
    assert.deepEqual(await unformatted(workspaceFiles(name)), [], 'workspace ' + name);
    // init writes the shell too, before the workspace has its formatter installed.
    assert.deepEqual(await unformatted(await shellFiles(name, name)), [], 'shell ' + name);
  }
});

test('every file that create app writes through the workspace formatter is formatted for the shortest and the longest names', async () => {
  // The workspace lives under the repository's ignored dependency cache, so that Prettier resolves as in a consumer.
  const cache = fileURLToPath(new URL('../../../node_modules/.cache/', import.meta.url));
  await mkdir(cache, {recursive: true});
  const root = await mkdtemp(join(cache, 'mpfrontend-format-'));
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({name: 'acme', private: true}) + '\n');
    await writeFile(join(root, 'prettier.config.mjs'), 'export default ' + JSON.stringify(formatter) + ';\n');
    await mkdir(join(root, 'apps'));
    // Apps need the product shell; it is formatted by the same profile.
    await createShell({root});
    const shell: Record<string, string> = {};
    for (const entry of await readdir(join(root, 'packages/shell'), {recursive: true, withFileTypes: true})) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      shell[relative(root, path).split(sep).join('/')] = await readFile(path, 'utf8');
    }
    assert.deepEqual(await unformatted(shell), [], 'shell');
    for (const name of [shortName, longName]) {
      const directory = join(root, 'apps', name);
      const created = await createApplication({name, directory});
      assert.equal(created.formatted, true);
      const written: Record<string, string> = {};
      for (const entry of await readdir(directory, {recursive: true, withFileTypes: true})) {
        if (!entry.isFile()) continue;
        const path = join(entry.parentPath, entry.name);
        written[relative(directory, path)] = await readFile(path, 'utf8');
      }
      assert.deepEqual(await unformatted(written), [], 'app ' + name);
    }
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('the global style entry holds only imports', async () => {
  const css = (await applicationFiles('sample', '@consumer/shell'))['src/app/globals.css']!;
  assert.doesNotMatch(css, /\.mp-(shell|controls|status|alert)/);
  assert.match(css, /@import 'tailwindcss';/);
  assert.match(css, /@import '@mpfrontend\/ui\/tailwind\.css';/);
});

test('the generated application passes the shared lint rules', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mpfrontend-quality-'));
  try {
    const files = {...Object.fromEntries(Object.entries(await applicationFiles('sample', '@consumer/shell')).map(([path, content]) => ['apps/sample/' + path, content])),
      ...await shellFiles('consumer', 'consumer')};
    for (const [path, content] of Object.entries(files)) {
      const target = join(directory, path);
      await mkdir(dirname(target), {recursive: true});
      await writeFile(target, content);
    }
    // Module boundaries need the Nx project graph; the packed consumer check runs them in a real workspace.
    const eslint = new ESLint({cwd: directory, overrideConfigFile: true,
      overrideConfig: [...workspaceConfig(), {rules: {'@nx/enforce-module-boundaries': 'off'}}]});
    const results = await eslint.lintFiles(['apps', 'packages']);
    const problems = results.flatMap(result => result.messages.map(message =>
      result.filePath.slice(directory.length + 1) + ':' + message.line + ' ' + (message.ruleId ?? 'fatal') + ' ' + message.message));
    assert.deepEqual(problems, []);
    assert.ok(results.some(result => result.filePath.endsWith('globals.css')), 'CSS is linted');
    assert.ok(results.some(result => result.filePath.endsWith('layout.tsx')), 'TSX is linted');
    assert.ok(results.some(result => result.filePath.endsWith('product-document.tsx')), 'the shell is linted');
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});
