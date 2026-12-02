import { test } from 'node:test';import assert from 'node:assert/strict';import {applicationFiles} from '../src/index.js';
import * as generator from '../src/index.js';
import {mkdtemp,readFile,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
// The cohort version is the one the root declares, so that moving the cohort moves no test.
const declared=(JSON.parse(await readFile(new URL('../../../package.json',import.meta.url),'utf8')) as {version:string}).version;
test('workspace creation is a real deterministic command with dry-run and existing-destination refusal',async()=>{
  assert.equal(typeof generator.createWorkspace,'function','workspace initialization must not rely on a handwritten test setup');
  const temporary=await mkdtemp(join(tmpdir(),'mpfrontend-workspace-'));
  const directory=join(temporary,'consumer');
  try{
    const preview=await generator.createWorkspace({name:'consumer',directory,dryRun:true});
    assert.ok(preview.files.includes('nx.json'));
    await assert.rejects(lstat(directory),{code:'ENOENT'});
    const result=await generator.createWorkspace({name:'consumer',directory});
    assert.deepEqual(result.files,preview.files);
    const manifest=JSON.parse(await readFile(join(directory,'package.json'),'utf8'));
    assert.equal(manifest.packageManager,'pnpm@11.25.0');assert.equal(manifest.devDependencies.nx,'23.2.1');
    assert.equal(manifest.devDependencies['@mpfrontend/cli'],declared);
    assert.equal(manifest.devDependencies['@mpfrontend/ftg-cli'],undefined);
    // Every workspace has its product shell, and pnpm may build the ftg git dependency.
    assert.ok(result.files.includes('packages/shell/src/document/product-document.tsx'));
    assert.equal(JSON.parse(await readFile(join(directory,'packages/shell/package.json'),'utf8')).name,'@consumer/shell');
    assert.ok((await readFile(join(directory,'pnpm-workspace.yaml'),'utf8')).includes('"'+generator.FTG_BUILD_APPROVAL+'": true'));
    const workspace=JSON.parse(await readFile(join(directory,'.mpfrontend/workspace.json'),'utf8'));
    assert.equal(workspace.cliVersion,declared);assert.equal(workspace.designSource,'none');
    assert.deepEqual(JSON.parse(await readFile(join(directory,'.mpfrontend/design-source.json'),'utf8')),{
      schemaVersion:1,generator:'MPFrontendDesignSource',cliVersion:declared,source:'none',status:'disabled',binding:null,bindingHash:null,sourceIdentity:null,release:null
    });
    assert.ok((await readFile(join(directory,'README.md'),'utf8')).includes('eighteen finite workflows'));
    assert.ok((await readFile(join(directory,'pnpm-workspace.yaml'),'utf8')).includes('apps/*'));
    // The scope is bound to the public npm registry: no other registry can serve an @mpfrontend package.
    assert.equal(await readFile(join(directory,'.npmrc'),'utf8'),'@mpfrontend:registry=https://registry.npmjs.org/\nsave-exact=true\n');
    const before=await readFile(join(directory,'README.md'),'utf8');
    await assert.rejects(generator.createWorkspace({name:'consumer',directory}),/DESTINATION_EXISTS/);
    assert.equal(await readFile(join(directory,'README.md'),'utf8'),before);
    await assert.rejects(generator.createWorkspace({name:'../bad',directory:join(temporary,'bad')}),/INVALID_WORKSPACE_NAME/);
  }finally{await rm(temporary,{recursive:true,force:true});}
});
test('workspace design-source selection is explicit and pending modes do not invent bindings',async()=>{
  const files=generator.workspaceFiles('consumer','existing'),config=JSON.parse(files['.mpfrontend/design-source.json']!);
  assert.equal(config.source,'existing');assert.equal(config.status,'pending');assert.equal(config.binding,null);assert.equal(config.bindingHash,null);assert.equal(config.release,null);
  assert.ok(files['README.md']?.includes('consumer-owned DLS'));
  assert.throws(()=>generator.workspaceFiles('consumer','mpfrontend' as never),/INVALID_DESIGN_SOURCE/);
  assert.throws(()=>generator.workspaceFiles('consumer','invalid' as never),/INVALID_DESIGN_SOURCE/);
});
test('neutral generator emits independent application structure',async()=>{
  const files=await applicationFiles('sample','@consumer/shell');
  assert.ok(files['src/app/page.tsx']);assert.ok(files['src/app/global-error.tsx']);assert.ok(files['ftg.config.ts']);assert.ok(files['src/ftg/ftg.ui.ts']);
  // No catalog example, no components page and no generated reads: forms and tables come from ftg.
  assert.equal(Object.keys(files).filter(path=>/catalog|components|generated|providers\.tsx|features\/preferences/.test(path)).length,0);
  const text=JSON.stringify(files);
  for(const placeholder of ['__APP_NAME__','__SHELL__','__FTG__'])assert.ok(!text.includes(placeholder),placeholder);
  assert.equal(JSON.parse(files['package.json']!).dependencies.ftg,generator.FTG_PACKAGE);
  assert.equal(JSON.parse(files['package.json']!).dependencies['@consumer/shell'],'workspace:*');
});

test('an app renders the shell document: the layout chooses navigation, global-error reuses the document',async()=>{
  const files=await applicationFiles('sample','@consumer/shell');
  const layout=files['src/app/layout.tsx']!;
  assert.match(layout,/<ProductDocument/);assert.doesNotMatch(layout,/<html|<body/);
  assert.match(files['src/app/global-error.tsx']!,/<ProductDocument/);
  assert.doesNotMatch(files['src/app/globals.css']!,/[{}]/,'the global entry only imports');
  assert.match(files['src/theme/theme.css']!,/@import '@consumer\/shell\/theme\.css'/);
  assert.doesNotMatch(files['src/theme/theme.css']!,/--mp-/);
  assert.match(files['src/config/app.ts']!,/from '@consumer\/shell\/config'/);
  assert.doesNotMatch(files['src/config/app.ts']!,/from '\./,'the catalog check loads the app config on its own');
});

test('an app is wired for ftg with the MP Frontend kit and never for shadcn',async()=>{
  const files=await applicationFiles('sample','@consumer/shell');
  assert.match(files['ftg.config.ts']!,/kit: 'custom', importPath: '@mpfrontend\/ui\/ftg'/);
  assert.match(files['src/ftg/ftg.ui.ts']!,/from "@mpfrontend\/ui\/ftg"/);
  assert.match(files['src/ftg/ftg.ui.ts']!,/TableRow/);
  assert.ok(files['src/ftg/labels/en.json'],'ftg labels live apart from the message catalogs');
  assert.ok(!Object.keys(files).some(path=>/(^|\/)messages\/[^/]+\.json$/.test(path)),'no JSON in a messages folder');
  const project=JSON.parse(files['project.json']!);
  assert.equal(project.targets['ftg-validate'].options.command,'pnpm exec ftg validate --json');assert.equal(project.targets['ftg-validate'].options.cwd,'apps/sample');
  assert.equal(project.targets['ftg-generate'],undefined);assert.equal(project.targets['generated-check'],undefined);
});

test('the shell package is written for a workspace scope and refuses a bad one',async()=>{
  const files=await generator.shellFiles('consumer','consumer');
  assert.equal(JSON.parse(files['packages/shell/package.json']!).name,'@consumer/shell');
  assert.match(files['packages/shell/src/config/app.ts']!,/brandCookie = 'consumer_brand'/);
  assert.doesNotMatch(files['packages/shell/src/config/app.ts']!,/from '\./,'the config entry imports packages only');
  assert.ok(files['packages/shell/src/theme/theme.css']!.includes('--mp-shell-gutter'));
  assert.equal(generator.workspaceScope('@acme/web'),'acme');
  await assert.rejects(generator.shellFiles('../x','x'),/INVALID_PACKAGE_SCOPE/);
});

test('unsafe app names fail before emission',async()=>{await assert.rejects(applicationFiles('../evil','@consumer/shell'),/INVALID/);await assert.rejects(applicationFiles('sample','../shell'),/INVALID_SHELL_PACKAGE/);});
test('generated application does not depend on a project in the original workspace',async()=>{
  const files=await applicationFiles('sample','@consumer/shell');
  const project=JSON.parse(files['project.json']!);
  assert.deepEqual(project.implicitDependencies ?? [],[]);
  assert.ok(files['next.config.mjs']?.includes("new URL('../..', import.meta.url)"));
  assert.equal(project.targets.build.options.cwd,'apps/sample');
  assert.equal(project.targets.build.options.command,'pnpm exec next build . --webpack');
});
test('Swagger assets are prepared outside webpack and served as UTF-8',async()=>{
  const files=await applicationFiles('sample','@consumer/shell');
  const project=JSON.parse(files['project.json']!) as {targets:Record<string,{dependsOn?:string[];options?:{command:string}}>};
  assert.ok(project.targets.build?.dependsOn?.includes('runtime-assets'));
  assert.ok(project.targets.build?.dependsOn?.includes('^build'),'dependent workspace libraries must build before a generated app');
  assert.equal(project.targets['runtime-assets']?.options?.command,'node apps/sample/prepare-runtime.mjs');
  assert.ok(files['prepare-runtime.mjs']?.includes("require.resolve('swagger-ui-dist/' + file)"));
  const route=files['src/app/api/docs/assets/[file]/route.ts']!;
  assert.ok(!route.includes('createRequire'));
  assert.ok(route.includes('apps/sample/runtime-assets/swagger'));
  assert.ok(route.includes('application/javascript; charset=utf-8'));
  assert.ok(files['src/app/api/docs/route.ts']?.includes('<meta charset="utf-8">'));
  assert.equal(JSON.parse(files['package.json']!).dependencies['swagger-ui-dist'],'5.29.5');
});
