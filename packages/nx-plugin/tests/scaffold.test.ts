import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {join, posix, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ESLint} from 'eslint';
import * as prettier from 'prettier';
import {createTreeWithEmptyWorkspace} from '@nx/devkit/testing';
import {workspaceConfig} from '@mpfrontend/workspace-config/eslint';
import formatter from '@mpfrontend/workspace-config/prettier';
import {applicationFiles, createApplication, createFeature, createPackage, createRoute, createShell, shellFiles} from '../src/index.js';
import featureGenerator from '../src/feature-generator.js';
import routeGenerator from '../src/route-generator.js';
import packageGenerator from '../src/package-generator.js';
import applicationGenerator from '../src/generator.js';

// Temporary workspaces live under the repository's ignored dependency cache, so that the workspace
// formatter (Prettier) resolves as it does in a consumer workspace.
const cache = fileURLToPath(new URL('../../../node_modules/.cache/', import.meta.url));

async function workspace(): Promise<string> {
  await mkdir(cache, {recursive: true});
  const root = await mkdtemp(join(cache, 'mpfrontend-scaffold-'));
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({name: 'acme', private: true}) + '\n');
    await writeFile(join(root, 'prettier.config.mjs'), 'export default ' + JSON.stringify(formatter) + ';\n');
    await mkdir(join(root, 'apps'));
    await createShell({root});
    await createApplication({name: 'web', directory: join(root, 'apps/web')});
    return root;
  } catch (error) {
    await rm(root, {recursive: true, force: true});
    throw error;
  }
}
async function files(root: string, directory = ''): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(join(root, directory), {withFileTypes: true})) {
    const path = directory ? directory + '/' + entry.name : entry.name;
    if (entry.isDirectory()) result.push(...await files(root, path));
    else result.push(path);
  }
  return result.sort();
}

test('the application template is a home route over the shell, wired for ftg, with no example features', async () => {
  const app = await applicationFiles('web', '@acme/shell');
  // English only, and the app's own catalog is its only catalog set: the document's catalogs are the shell's.
  const catalogs = Object.keys(app).filter(path => /\/messages\/[^/]+\.ts$/.test(path)).sort();
  assert.deepEqual(catalogs, ['src/i18n/messages/en.ts']);
  assert.ok(!Object.keys(app).some(path => path.startsWith('src/features/') || path.startsWith('src/entities/')), 'no example feature');
  assert.match(app['src/config/app.ts']!, /from '@acme\/shell\/config'/);
  assert.match(app['src/app/layout.tsx']!, /access=\{visitorAccess\(\)\}/);
  assert.match(app['src/app/layout.tsx']!, /<FtgRoot locale=\{preferences\.locale\}>/);
  assert.doesNotMatch(app['src/config/access.ts']!, /capabilities: \{ *[a-z'"]/, 'the visitor snapshot grants nothing');
  // The relay of the ftg calls answers every method a form or table sends.
  const relay = app['src/app/api/core/[...path]/route.ts']!;
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) assert.match(relay, new RegExp('export async function ' + method + '\\('));
  // Views render; logic sits in utils and hooks (feedback 3): the navigation is built outside the layout.
  assert.match(app['src/config/navigation.ts']!, /export function appNavigation/);
  assert.match(app['src/ftg/permissions.ts']!, /reader\.can\(key\)/);
});

test('a generated app sends security headers, links the API documentation only where it answers, and reports errors', async () => {
  const app = await applicationFiles('web', '@acme/shell');
  const config = app['next.config.mjs']!;
  for (const header of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy'])
    assert.ok(config.includes(header), header);
  assert.match(config, /frame-ancestors 'none'/);
  assert.match(app['src/config/navigation.ts']!, /apiDocs \? \[\{ href: '\/api\/docs'/);
  assert.match(app['src/app/layout.tsx']!, /apiDocs: apiDocsEnabled\(\)/);
  for (const route of ['src/app/api/docs/route.ts', 'src/app/api/docs/assets/[file]/route.ts', 'src/app/api/openapi/route.ts'])
    assert.match(app[route]!, /if \(!apiDocsEnabled\(\)\) return new Response\(null, \{ status: 404 \}\)/, route);
  assert.match(app['src/ftg/permissions.ts']!, /'ready' : 'error'/);
  assert.match(app['src/ftg/request.ts']!, /AbortSignal\.timeout/);
  assert.match(app['src/app/global-error.tsx']!, /console\.error\(error\)/);
});

test('create app writes the repository files of the layout standard without values', async () => {
  const app = await applicationFiles('web', '@acme/shell');
  assert.equal(app['.env.example'], '# Environment variables this app reads. Supply values from the deployment, never from this file.\nBFF_ORIGIN=\nBFF_SESSION_COOKIE=\nENABLE_API_DOCS=\n');
  for (const line of app['.env.example']!.split('\n')) assert.ok(line === '' || line.startsWith('#') || line.endsWith('='), line);
  assert.ok(app['docs/overview.md']?.includes('ProductDocument'));
  assert.ok(app['docs/overview.md']?.includes('## Code in a component'));
  // The folders of the layout standard that start empty are documented with their rule, never generated.
  for (const location of ['src/ui/', 'src/hooks/', 'src/utils/', 'src/tests/', 'public/', 'docs/business-rules.md', 'docs/adr/', 'infra/']) {
    assert.ok(app['docs/overview.md']?.includes('`' + location + '`'), location);
    assert.ok(!Object.keys(app).some(path => path.startsWith(location)), location + ' is not generated');
  }
  assert.ok(app['docs/api-contracts.md']?.includes('ftg generate form|table'));
});

test('a screen feature has the five folders and an entry; dry-run writes nothing; an existing feature is refused', async () => {
  const root = await workspace();
  try {
    const before = await files(root);
    const preview = await createFeature({app: 'apps/web', name: 'order-review', root, dryRun: true});
    assert.deepEqual(await files(root), before);
    assert.equal(preview.kind, 'screen');
    const created = await createFeature({app: 'apps/web', name: 'order-review', root});
    assert.deepEqual(created.files, preview.files);
    assert.equal(created.formatted, true);
    const feature = created.files.map(path => posix.relative('apps/web/src/features/order-review', path));
    for (const folder of ['ui', 'model', 'hooks', 'api', 'utils']) assert.ok(feature.some(path => path.startsWith(folder + '/')), folder);
    assert.ok(feature.includes('index.ts'));
    // A catalog per app locale: the template's app has English only.
    assert.deepEqual(feature.filter(path => path.startsWith('model/messages/')), ['model/messages/en.ts']);
    assert.ok(feature.includes('model/messages.ts'));
    assert.deepEqual(created.untranslated, []);
    assert.match(await readFile(join(root, 'apps/web/src/features/order-review/model/messages/en.ts'), 'utf8'), /title: 'Order review'/);
    for (const path of created.files) {
      const content = await readFile(join(root, path), 'utf8');
      if ((await prettier.getFileInfo(path)).inferredParser) assert.ok(await prettier.check(content, {...formatter, filepath: path}), path);
    }
    await assert.rejects(createFeature({app: 'apps/web', name: 'order-review', root}), /DESTINATION_EXISTS/);
    await assert.rejects(createFeature({app: 'apps/web', name: 'Order', root}), /INVALID_FEATURE_NAME/);
    await assert.rejects(createFeature({app: '../web', name: 'other', root}), /INVALID_APP_DIRECTORY/);
    await assert.rejects(createFeature({app: 'apps/none', name: 'other', root}), /APP_NOT_FOUND/);
    const manifestPath = join(root, 'apps/web/package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    delete manifest.dependencies['@mpfrontend/app-layout'];
    await writeFile(manifestPath, JSON.stringify(manifest));
    await assert.rejects(createFeature({app: 'apps/web', name: 'other', root}), /APP_PREREQUISITE_MISSING:@mpfrontend\/app-layout/);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});
// A test fixture, never a built-in locale: a private-use pseudo-locale tag, written right to left.
const RTL = 'qps-plocm';
/** Since 2.0.0 the product registry is the shell's; an app re-exports it. */
async function registry(root: string, locales: string, defaultLocale: string) {
  const path = join(root, 'packages/shell/src/config/app.ts');
  const source = await readFile(path, 'utf8');
  const next = source.replace(/createLocaleRegistry\(\{[\s\S]*?\n\}\);/, 'createLocaleRegistry({\n  locales: ' + locales + ',\n  defaultLocale: ' + JSON.stringify(defaultLocale).replaceAll('"', "'") + ',\n});');
  assert.notEqual(next, source);
  await writeFile(path, next);
}

test('a feature follows the product registry: a product locale next to English, or as the only locale', async () => {
  const root = await workspace();
  try {
    await registry(root, "{ en: { direction: 'ltr' }, '" + RTL + "': { direction: 'rtl' } }", 'en');
    const added = await createFeature({app: 'apps/web', name: 'order-review', root});
    assert.deepEqual(added.untranslated, ['apps/web/src/features/order-review/model/messages/' + RTL + '.ts']);
    const messages = await readFile(join(root, 'apps/web/src/features/order-review/model/messages.ts'), 'utf8');
    assert.match(messages, /import qps_plocm from '@\/features\/order-review\/model\/messages\/qps-plocm';/);
    assert.match(messages, /translations: \{ 'qps-plocm': qps_plocm \},/);
    assert.match(await readFile(join(root, 'apps/web/src/features/order-review/model/messages/' + RTL + '.ts'), 'utf8'), /satisfies Translation<typeof base>/);
    // A product whose only locale is its own: that locale's catalog is the base, and no English file exists.
    await registry(root, "{ '" + RTL + "': { direction: 'rtl' } }", RTL);
    const only = await createFeature({app: 'apps/web', name: 'review', root});
    assert.deepEqual(only.files.filter(path => path.includes('/model/messages')), ['apps/web/src/features/review/model/messages.ts', 'apps/web/src/features/review/model/messages/' + RTL + '.ts']);
    assert.deepEqual(only.untranslated, []);
    const base = await readFile(join(root, 'apps/web/src/features/review/model/messages.ts'), 'utf8');
    assert.match(base, /import base from '@\/features\/review\/model\/messages\/qps-plocm';/);
    assert.match(base, /defaultLocale: 'qps-plocm',/);
    assert.match(base, /translations: \{\},/);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('an app needs the shell, and an existing workspace gets one with create shell', async () => {
  await mkdir(cache, {recursive: true});
  const root = await mkdtemp(join(cache, 'mpfrontend-shell-'));
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({name: '@acme/product', private: true}) + '\n');
    await mkdir(join(root, 'apps'));
    await assert.rejects(createApplication({name: 'web', directory: join(root, 'apps/web')}), /APP_PREREQUISITE_MISSING:packages\/shell/);
    const preview = await createShell({root, dryRun: true});
    assert.deepEqual(await files(root), ['package.json']);
    const created = await createShell({root});
    assert.deepEqual(created.files, preview.files);
    assert.equal(JSON.parse(await readFile(join(root, 'packages/shell/package.json'), 'utf8')).name, '@acme/shell');
    await assert.rejects(createShell({root}), /DESTINATION_EXISTS/);
    await createApplication({name: 'web', directory: join(root, 'apps/web')});
    assert.equal(JSON.parse(await readFile(join(root, 'apps/web/package.json'), 'utf8')).dependencies['@acme/shell'], 'workspace:*');
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('a route renders one feature screen through its public entry, and refuses unknown or occupied targets', async () => {
  const root = await workspace();
  try {
    await createFeature({app: 'apps/web', name: 'archive', root});
    const detail = await createRoute({app: 'apps/web', path: 'archive/[position]', feature: 'archive', root});
    const page = await readFile(join(root, detail.files[0]!), 'utf8');
    // Routes import a feature by absolute path, never by a relative one.
    assert.match(page, /from '@\/features\/archive';/);
    assert.match(page, /type Params = Promise<\{ position: string \}>;/);
    assert.match(page, /basePath="\/archive"/);
    await createRoute({app: 'apps/web', path: 'archive', feature: 'archive', root});
    await assert.rejects(createRoute({app: 'apps/web', path: 'archive', feature: 'archive', root}), /DESTINATION_EXISTS/);
    await assert.rejects(createRoute({app: 'apps/web', path: 'other', feature: 'missing', root}), /UNKNOWN_FEATURE/);
    await assert.rejects(createRoute({app: 'apps/web', path: 'other', feature: 'archive', screen: 'NoScreen', root}), /UNKNOWN_FEATURE_SCREEN/);
    for (const path of ['../x', 'api/x', 'Upper', 'a//b', '[a]/[a]']) {
      await assert.rejects(createRoute({app: 'apps/web', path, feature: 'archive', root}), /INVALID_ROUTE_PATH/, path);
    }
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('a shared package carries the boundary tags, a public entry and the quality targets', async () => {
  const root = await workspace();
  try {
    const created = await createPackage({name: 'formatting', runtime: 'universal', root});
    const manifest = JSON.parse(await readFile(join(root, 'packages/formatting/package.json'), 'utf8'));
    assert.equal(manifest.name, '@acme/formatting');
    assert.deepEqual(manifest.exports['.'], {types: './dist/index.d.ts', import: './dist/index.js'});
    const project = JSON.parse(await readFile(join(root, 'packages/formatting/project.json'), 'utf8'));
    assert.deepEqual(project.tags, ['type:package', 'scope:shared', 'runtime:universal']);
    for (const target of ['build', 'typecheck', 'format', 'format:check', 'lint', 'test']) assert.ok(project.targets[target], target);
    assert.ok(created.files.includes('packages/formatting/src/index.ts'));
    await assert.rejects(createPackage({name: 'formatting', root}), /DESTINATION_EXISTS/);
    await assert.rejects(createPackage({name: 'other', directory: 'apps/other', root}), /INVALID_PACKAGE_DIRECTORY/);
    await assert.rejects(createPackage({name: 'other', runtime: 'edge' as never, root}), /INVALID_PACKAGE_RUNTIME/);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('generated features, routes and packages pass the shared lint rules', async () => {
  const root = await workspace();
  try {
    await createFeature({app: 'apps/web', name: 'order-review', root});
    await createRoute({app: 'apps/web', path: 'order-review', feature: 'order-review', root});
    await createPackage({name: 'formatting', root});
    const eslint = new ESLint({cwd: root, overrideConfigFile: true,
      overrideConfig: [...workspaceConfig(), {rules: {'@nx/enforce-module-boundaries': 'off'}}]});
    const results = await eslint.lintFiles(['apps', 'packages']);
    const problems = results.flatMap(result => result.messages.map(message =>
      relative(root, result.filePath) + ':' + message.line + ' ' + (message.ruleId ?? 'fatal') + ' ' + message.message));
    assert.deepEqual(problems, []);
    assert.ok(results.length > 40);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
});

test('the Nx generators write the same files and refuse an existing destination', async () => {
  const tree = createTreeWithEmptyWorkspace();
  tree.write('package.json', JSON.stringify({name: 'acme', private: true}));
  tree.write('.prettierrc', JSON.stringify(formatter));
  // The empty test workspace also configures another formatter; a consumer workspace configures Prettier only.
  for (const name of tree.children('')) if (/^\.?oxfmt/.test(name)) tree.delete(name);
  for (const [path, content] of Object.entries(await shellFiles('acme', 'acme'))) tree.write(path, content);
  for (const [path, content] of Object.entries(await applicationFiles('web', '@acme/shell'))) tree.write('apps/web/' + path, content);
  await featureGenerator(tree, {app: 'apps/web', name: 'order-review'});
  assert.ok(tree.exists('apps/web/src/features/order-review/index.ts'));
  assert.ok(tree.exists('apps/web/src/features/order-review/hooks/use-order-review.ts'));
  await assert.rejects(featureGenerator(tree, {app: 'apps/web', name: 'order-review'}), /DESTINATION_EXISTS/);
  await routeGenerator(tree, {app: 'apps/web', path: 'order-review', feature: 'order-review'});
  const page = tree.read('apps/web/src/app/order-review/page.tsx', 'utf-8')!;
  assert.match(page, /OrderReviewScreen/);
  assert.ok(await prettier.check(page, {...formatter, filepath: 'page.tsx'}), 'formatted by the workspace formatter');
  await assert.rejects(routeGenerator(tree, {app: 'apps/web', path: 'order-review', feature: 'order-review'}), /DESTINATION_EXISTS/);
  await packageGenerator(tree, {name: 'formatting'});
  assert.equal(JSON.parse(tree.read('packages/formatting/package.json', 'utf-8')!).name, '@acme/formatting');
  await assert.rejects(packageGenerator(tree, {name: 'formatting'}), /DESTINATION_EXISTS/);
  await applicationGenerator(tree, {name: 'admin', directory: 'apps/admin'});
  assert.ok(tree.exists('apps/admin/src/app/layout.tsx'));
  assert.match(tree.read('apps/admin/src/app/layout.tsx', 'utf-8')!, /from '@acme\/shell'/);
  await assert.rejects(applicationGenerator(tree, {name: 'admin', directory: 'apps/admin'}), /DESTINATION_EXISTS/);
});
