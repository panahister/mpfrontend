// Install real packed packages into a fresh, independent Nx workspace. Never import platform source.
import {mkdtemp, readFile, writeFile, mkdir, cp, lstat, rm, readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename,isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createServer as createNetServer} from 'node:net';
import {createServer as createHttpServer,request as httpRequest} from 'node:http';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {parse,stringify} from 'yaml';
import {verifyDesignConsumer} from './design-consumer.mjs';
import {independentToolchain} from './toolchain.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
// Advisory upload is an explicit opt-in; offline validation must never imply it ran.
const onlineAudit=process.argv.includes('--online-audit');
// ftg (FTG-CLI) comes from its git release, as a generated app pins it, unless a packed archive of it is named:
// --ftg-archive=<path> installs that archive through the workspace overrides, as an offline install does.
const ftgOption=process.argv.slice(2).find(arg=>arg.startsWith('--ftg-archive='));
const ftgArchive=ftgOption?resolve(ftgOption.slice('--ftg-archive='.length)):undefined;
assert.ok(process.argv.slice(2).every(arg=>arg==='--online-audit'||arg===ftgOption),'UNKNOWN_CONSUMER_OPTION');
if(ftgArchive)assert.ok(isAbsolute(ftgArchive)&&ftgArchive.endsWith('.tgz'),'FTG_ARCHIVE_MUST_BE_A_TGZ');
const temporary=await mkdtemp(join(tmpdir(),'mpfrontend-packed-consumer-'));
// A nested pnpm/Nx invocation must not borrow executables from the source checkout's PATH: no node_modules/.bin
// entry is kept, and the pinned Node and pnpm are reached by their explicit paths, wherever they live.
const independentPath=(await independentToolchain(join(temporary,'toolchain'))).path;
const workspace=join(temporary,'consumer');
const bootstrap=join(temporary,'bootstrap');
await mkdir(bootstrap);
await cp(join(root,'artifacts/packages'),join(bootstrap,'artifacts/packages'),{recursive:true});
const inventory=JSON.parse(await readFile(join(bootstrap,'artifacts/packages/inventory.json'),'utf8'));
const sourceManifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const overrides=Object.fromEntries(inventory.packages.map(p=>[p.name,'file:artifacts/packages/'+p.file]));
await writeFile(join(bootstrap,'package.json'),JSON.stringify({name:'independent-cli-bootstrap',
  private:true,type:'module',packageManager:sourceManifest.packageManager,engines:sourceManifest.engines,
  dependencies:{'@mpfrontend/cli':overrides['@mpfrontend/cli'],nx:sourceManifest.devDependencies.nx}},null,2));
// Preserve the source install policy, including narrowly pinned exceptions, rather than bypass it.
const policy=parse(await readFile(join(root,'pnpm-workspace.yaml'),'utf8'));
await writeFile(join(bootstrap,'pnpm-workspace.yaml'),stringify({...policy,packages:[],
  overrides:{...policy.overrides,...overrides}}));
// Runs a nested command. With capture, both of its streams are collected (and stderr is still shown as it arrives);
// `run` resolves with the standard output, `runBoth` with both streams, so that an assertion about what a command
// printed can look at the stream the message really came on.
async function runBoth(command,args,{expectedCode=0,cwd=workspace,capture=false}={}){
  return await new Promise((resolve,reject)=>{
    let stdout='',stderr='';
    const child=spawn(command,args,{cwd,stdio:['ignore',capture?'pipe':'inherit',capture?'pipe':'inherit'],env:{...process.env,PATH:independentPath,
      NX_DAEMON:'false',NX_ISOLATE_PLUGINS:'false',NEXT_TELEMETRY_DISABLED:'1',
      pnpm_config_verify_deps_before_run:'false'}});
    const tooLarge=()=>{child.kill();reject(new Error('CONSUMER_CAPTURE_TOO_LARGE'));};
    if(capture){
      child.stdout.on('data',chunk=>{stdout+=chunk;if(stdout.length>1048576)tooLarge();});
      child.stderr.on('data',chunk=>{stderr+=chunk;process.stderr.write(chunk);if(stderr.length>1048576)tooLarge();});
    }
    child.on('error',reject);child.on('close',code=>code===expectedCode?resolve({stdout,stderr}):reject(new Error('CONSUMER_COMMAND_FAILED:'+command+':'+code)));
  });
}
const run=async(command,args,options)=>(await runBoth(command,args,options)).stdout;
console.log(JSON.stringify({stage:'independent-consumer',workspace,ftg:ftgArchive?'archive':'git-release'}));
// Resolve public third-party dependencies once; every MP Frontend package is still forced to a local archive.
await run('pnpm',['install','--no-frozen-lockfile'],{cwd:bootstrap});
const reportedVersion=(await run('pnpm',['exec','mpfrontend','--version'],{cwd:bootstrap,capture:true})).trim();
assert.equal(reportedVersion,inventory.packages.find(p=>p.name==='@mpfrontend/cli').version);
const existingWorkspace=join(temporary,'existing-mode');
await run('pnpm',['exec','mpfrontend','init','--name','existing-consumer','--directory',existingWorkspace,'--design-source','existing','--json'],{cwd:bootstrap});
const existingConfig=JSON.parse(await readFile(join(existingWorkspace,'.mpfrontend/design-source.json'),'utf8'));
assert.equal(existingConfig.source,'existing');assert.equal(existingConfig.status,'pending');assert.equal(existingConfig.binding,null);assert.equal(existingConfig.bindingHash,null);assert.equal(existingConfig.release,null);
const publicModeWorkspace=join(temporary,'public-template-mode');
await run('pnpm',['exec','mpfrontend','init','--name','public-template-consumer','--directory',publicModeWorkspace,'--design-source','mpfrontend','--json'],{cwd:bootstrap,expectedCode:2});
await assert.rejects(lstat(publicModeWorkspace),{code:'ENOENT'});
await run('pnpm',['exec','mpfrontend','init','--name','independent-consumer','--directory',workspace,'--design-source','none','--dry-run','--json'],{cwd:bootstrap});
await assert.rejects(lstat(workspace),{code:'ENOENT'});
await run('pnpm',['exec','mpfrontend','init','--name','independent-consumer','--directory',workspace,'--design-source','none','--json'],{cwd:bootstrap});
assert.deepEqual(JSON.parse(await readFile(join(workspace,'.mpfrontend/design-source.json'),'utf8')),{
  schemaVersion:1,generator:'MPFrontendDesignSource',cliVersion:reportedVersion,source:'none',status:'disabled',binding:null,bindingHash:null,sourceIdentity:null,release:null
});
// Every workspace has its product shell: the document, the providers, the locales, the brands and the theme.
assert.equal(JSON.parse(await readFile(join(workspace,'packages/shell/package.json'),'utf8')).name,'@independent-consumer/shell');
const initialManifest=await readFile(join(workspace,'package.json'),'utf8');
await run('pnpm',['exec','mpfrontend','init','--name','independent-consumer','--directory',workspace,'--design-source','none','--json'],{cwd:bootstrap,expectedCode:2});
assert.equal(await readFile(join(workspace,'package.json'),'utf8'),initialManifest);
await cp(join(bootstrap,'artifacts/packages'),join(workspace,'artifacts/packages'),{recursive:true});
const consumerPolicy=parse(await readFile(join(workspace,'pnpm-workspace.yaml'),'utf8'));
// The generated policy lets pnpm build ftg's git release by its exact commit. An archive is already built: its
// build is declined by the key pnpm uses for it.
let ftgOverride={};
if(ftgArchive){
  await mkdir(join(workspace,'artifacts/ftg'),{recursive:true});
  await cp(ftgArchive,join(workspace,'artifacts/ftg',basename(ftgArchive)));
  ftgOverride={ftg:'file:artifacts/ftg/'+basename(ftgArchive)};
  consumerPolicy.allowBuilds={...consumerPolicy.allowBuilds,['ftg@file:artifacts/ftg/'+basename(ftgArchive)]:false};
}
assert.ok(Object.keys(consumerPolicy.allowBuilds).some(key=>key.startsWith('ftg@git+https://github.com/sina-developer/FTG-CLI.git#')),'FTG_BUILD_APPROVAL_MISSING');
await writeFile(join(workspace,'pnpm-workspace.yaml'),stringify({...consumerPolicy,
  overrides:{...consumerPolicy.overrides,...overrides,...ftgOverride}}));
const securityManifest=JSON.parse(await readFile(join(workspace,'package.json'),'utf8'));
securityManifest.devDependencies['@mpfrontend/security-bff']=overrides['@mpfrontend/security-bff'];
securityManifest.devDependencies['@mpfrontend/realtime-core']=overrides['@mpfrontend/realtime-core'];
securityManifest.devDependencies.tsx=sourceManifest.devDependencies.tsx;
await writeFile(join(workspace,'package.json'),JSON.stringify(securityManifest,null,2));
// A synthetic contract written the way ftg reads it: a paged list with a search, a create and an edit with their
// validation, a record read and a delete. ftg generates the forms and tables of the app from it.
const contractDirectory=join(workspace,'contracts/openapi/presentation/sample');
await mkdir(contractDirectory,{recursive:true});
const json=schema=>({'application/json':{schema}});
const ref=name=>({$ref:'#/components/schemas/'+name});
const contractFixture={openapi:'3.1.0',info:{title:'Synthetic ftg acceptance fixture',version:'1.0.0'},tags:[{name:'Order'}],paths:{
  '/orders':{
    get:{operationId:'listOrders',tags:['Order'],parameters:[{name:'page',in:'query',schema:{type:'integer',minimum:0}},
      {name:'size',in:'query',schema:{type:'integer',minimum:1,maximum:100}},{name:'search',in:'query',schema:{type:'string',maxLength:100}}],
      responses:{'200':{description:'OK',content:json(ref('OrderPage'))}}},
    post:{operationId:'createOrder',tags:['Order'],requestBody:{required:true,content:json(ref('OrderInput'))},
      responses:{'201':{description:'Created',content:json(ref('Order'))},'422':{description:'Validation failed',content:json(ref('ValidationError'))}}}},
  '/orders/{id}':{parameters:[{name:'id',in:'path',required:true,schema:{type:'string',format:'uuid'}}],
    get:{operationId:'getOrder',tags:['Order'],responses:{'200':{description:'OK',content:json(ref('Order'))}}},
    put:{operationId:'updateOrder',tags:['Order'],requestBody:{required:true,content:json(ref('OrderInput'))},responses:{'200':{description:'OK',content:json(ref('Order'))}}},
    delete:{operationId:'deleteOrder',tags:['Order'],responses:{'204':{description:'Deleted'}}}}},
components:{schemas:{
  Order:{type:'object',required:['id','name','quantity','approved'],properties:{id:{type:'string',format:'uuid',readOnly:true},
    name:{type:'string',title:'Name'},quantity:{type:'integer',title:'Quantity'},approved:{type:'boolean',title:'Approved'}}},
  OrderInput:{type:'object',additionalProperties:false,required:['name','quantity','approved'],properties:{
    name:{type:'string',title:'Name',minLength:2,maxLength:100},quantity:{type:'integer',title:'Quantity',minimum:1},approved:{type:'boolean',title:'Approved'}}},
  OrderPage:{type:'object',required:['items','total'],properties:{items:{type:'array',items:ref('Order')},total:{type:'integer'}}},
  ValidationError:{type:'object',required:['errors'],properties:{message:{type:'string'},errors:{type:'array',items:{type:'object',required:['field','message'],
    properties:{field:{type:'string'},message:{type:'string'},code:{type:'string'}}}}}}}}};
await writeFile(join(contractDirectory,'openapi.json'),JSON.stringify(contractFixture));
await run('pnpm',['install','--no-frozen-lockfile']);
const catalog=JSON.parse(await run('pnpm',['exec','mpfrontend','skills','list','--json'],{capture:true}));
assert.equal(catalog.skills.length,18);assert.equal(catalog.skills.filter(s=>s.available).length,18);
assert.ok(catalog.skills.find(s=>s.name==='mpfrontend-configure-i18n').available);
const skillDryRunBefore=await readFile(join(workspace,'package.json'),'utf8');
const instructions=await Promise.all(['AGENTS.md','CLAUDE.md'].map(name=>readFile(join(workspace,name),'utf8')));
await run('pnpm',['exec','mpfrontend','skills','install','--for','both','--profile','base','--dry-run','--json']);
assert.equal(await readFile(join(workspace,'package.json'),'utf8'),skillDryRunBefore);
await run('pnpm',['exec','mpfrontend','skills','install','--for','both','--profile','base','--json']);
assert.equal(JSON.parse(await run('pnpm',['exec','mpfrontend','skills','check','--json'],{capture:true})).checked,28);
assert.deepEqual(await Promise.all(['AGENTS.md','CLAUDE.md'].map(name=>readFile(join(workspace,name),'utf8'))),instructions);
await run('pnpm',['exec','mpfrontend','skills','update','--dry-run','--json']);
const skillPath=join(workspace,'.agents/skills/mpfrontend-scaffold-app/SKILL.md');
const skill=await readFile(skillPath,'utf8');await writeFile(skillPath,skill+'\nConsumer-authored edit.\n');
await run('pnpm',['exec','mpfrontend','skills','check','--json'],{expectedCode:3});
await run('pnpm',['exec','mpfrontend','skills','update','--json'],{expectedCode:4});
assert.equal(await readFile(skillPath,'utf8'),skill+'\nConsumer-authored edit.\n');await writeFile(skillPath,skill);
await run('pnpm',['exec','mpfrontend','skills','check','--json']);
await run('pnpm',['exec','mpfrontend','skills','update','--for','both','--profile','design','--json']);
assert.equal(JSON.parse(await run('pnpm',['exec','mpfrontend','skills','check','--json'],{capture:true})).checked,36);
assert.ok((await readFile(join(workspace,'.claude/skills/mpfrontend-review-design-drift/SKILL.md'),'utf8')).includes('read-only'));
await verifyDesignConsumer({workspace,run});
await run('pnpm',['exec','mpfrontend','create','app','--name','sample','--directory','apps/sample']);
async function filesUnder(directory){
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=join(directory,entry.name);
    if(entry.isDirectory())result.push(...await filesUnder(path));else result.push(path);
  }
  return result;
}
const shellSource=join(workspace,'packages/shell/src'),sampleSource=join(workspace,'apps/sample/src');
const catalogFiles=async()=>[...await filesUnder(shellSource),...await filesUnder(sampleSource)].filter(path=>basename(dirname(path))==='messages'&&/\.ts$/.test(path));
// The templates ship English only: one English catalog per set (the app's and the shell's), and the product registry,
// which is the shell's, has English alone.
const templateCatalogs=await catalogFiles();
assert.ok(templateCatalogs.length>=3&&templateCatalogs.every(path=>basename(path)==='en.ts'),'TEMPLATE_NOT_ENGLISH_ONLY');
const shellConfigPath=join(shellSource,'config/app.ts');
assert.match(await readFile(shellConfigPath,'utf8'),/locales: \{ en: \{ direction: 'ltr' \} \},\n  defaultLocale: 'en',/);
assert.match(await readFile(join(sampleSource,'config/app.ts'),'utf8'),/from '@independent-consumer\/shell\/config'/);
// The feature, route and package generators on the fresh workspace: a screen feature and its route, and a shared
// package. Forms and tables are not theirs: ftg writes them below.
const created=[];
for(const args of [['feature','--app','apps/sample','--name','order-review'],['route','--app','apps/sample','--path','order-review','--feature','order-review'],
  ['package','--name','shared-format','--runtime','universal']]){
  const preview=JSON.parse(await run('pnpm',['exec','mpfrontend','create',...args,'--dry-run','--json'],{capture:true}));
  for(const path of preview.files)await assert.rejects(lstat(join(workspace,path)),{code:'ENOENT'});
  const result=JSON.parse(await run('pnpm',['exec','mpfrontend','create',...args,'--json'],{capture:true}));
  assert.deepEqual(result.files,preview.files);assert.equal(result.formatted,true);created.push(...result.files);
  await run('pnpm',['exec','mpfrontend','create',...args,'--json'],{expectedCode:2});
}
// A list feature over a generated read is ftg's now: the retired option is refused.
await run('pnpm',['exec','mpfrontend','create','feature','--app','apps/sample','--name','archive','--resource','orders','--json'],{expectedCode:2});
assert.ok((await catalogFiles()).every(path=>basename(path)==='en.ts'),'GENERATED_CATALOG_NOT_ENGLISH');
// The Nx generators are the same generators; a dry run writes nothing.
await run('pnpm',['exec','nx','g','@mpfrontend/nx-plugin:package','--name','nx-probe','--dry-run','--no-interactive']);
await assert.rejects(lstat(join(workspace,'packages/nx-probe')),{code:'ENOENT'});
// Generated output is already in the workspace formatter's layout, before any consumer edit: the shell that init
// wrote as well as what the generators wrote.
await run('pnpm',['exec','prettier','--check','apps/sample','packages/shell','packages/shared-format','CODEOWNERS','.agents/skills/README.md','--ignore-unknown']);
assert.ok((await readFile(join(workspace,'apps/sample/.env.example'),'utf8')).split('\n').every(line=>line===''||line.startsWith('#')||line.endsWith('=')));
console.log(JSON.stringify({stage:'scaffolding-generators',ok:true,createdFiles:created.length}));
// Forms and tables from the contract, written by the installed ftg in the app: a table with its toolbar search, a
// create form and an edit form, each in its own feature, the model in its entity, each with its generated test.
const sampleApp=join(workspace,'apps/sample'),spec='../../contracts/openapi/presentation/sample/openapi.json';
// The app's dependencies, ftg among them, are installed as after any create app.
await run('pnpm',['install','--no-frozen-lockfile']);
const ftg=async(args,options={})=>run('pnpm',['exec','ftg',...args,'--json'],{cwd:sampleApp,capture:true,...options});
assert.equal(JSON.parse(await ftg(['generate','table','--from',spec,'--operation','listOrders','--features','search+view+pagination+refresh'])).ok,true);
assert.equal(JSON.parse(await ftg(['generate','form','--from',spec,'--operation','createOrder,updateOrder'])).ok,true);
const exported=async feature=>/export \{ (\w+) \} from ["']@\/features\/[\w-]+\/ui\//.exec(await readFile(join(sampleSource,'features',feature,'index.ts'),'utf8'))?.[1];
const [tableComponent,createComponent]=[await exported('list-orders'),await exported('create-order')];
assert.equal(tableComponent,'ListOrdersTable');assert.equal(createComponent,'CreateOrderForm');
// The app's lint lets code outside an entity import only its index.ts, and so do the generated forms and tables.
for(const file of ['features/list-orders/model/list-orders.table.ts','features/create-order/model/create-order.form.ts'])
  assert.match(await readFile(join(sampleSource,file),'utf8'),/from ["']@\/entities\/order["']/,file);
// Every import ftg writes between the app's files is absolute (the app's ftg.config.ts sets importStyle: "alias").
for(const file of (await filesUnder(join(sampleSource,'features'))).filter(path=>/\.tsx?$/.test(path)))
  assert.doesNotMatch(await readFile(file,'utf8'),/from ["']\.{1,2}\//,file);
assert.equal(JSON.parse(await ftg(['validate'])).ok,true);
const doctor=JSON.parse(await ftg(['doctor']));
assert.equal(doctor.summary?.fail??0,0,'FTG_DOCTOR_FAILED');
console.log(JSON.stringify({stage:'ftg-forms-and-tables',ok:true,table:tableComponent,forms:[createComponent,await exported('update-order')]}));
// Real consumer extension: no pre-existing dist; only the generated ^build edge may create it in time.
const projectPath=join(workspace,'apps/sample/project.json');
const generatedProject=JSON.parse(await readFile(projectPath,'utf8'));
assert.deepEqual(generatedProject.implicitDependencies??[],[]);
assert.ok(generatedProject.targets.build.dependsOn.includes('^build'));
generatedProject.implicitDependencies=['fixture-foundation'];
await writeFile(projectPath,JSON.stringify(generatedProject,null,2));
const foundation=join(workspace,'packages/foundation');await mkdir(join(foundation,'src'),{recursive:true});
await writeFile(join(foundation,'package.json'),JSON.stringify({name:'@independent/foundation',version:'0.0.0',private:true,type:'module',exports:{'.':{types:'./dist/index.d.ts',import:'./dist/index.js'}}}));
// A consumer package carries the boundary tags of the quality profile; an app may depend only on type:package.
await writeFile(join(foundation,'project.json'),JSON.stringify({name:'fixture-foundation',projectType:'library',tags:['type:package','scope:shared','runtime:universal'],targets:{build:{executor:'nx:run-commands',outputs:['{projectRoot}/dist'],options:{command:'node packages/foundation/build.mjs'}}}}));
await writeFile(join(foundation,'src/index.js'),'export const fixtureFoundation="Consumer-owned foundation";\n');
await writeFile(join(foundation,'build.mjs'),'import {mkdir,readFile,writeFile} from "node:fs/promises";const root=new URL("./",import.meta.url);await mkdir(new URL("dist/",root),{recursive:true});await writeFile(new URL("dist/index.js",root),await readFile(new URL("src/index.js",root)));await writeFile(new URL("dist/index.d.ts",root),"export declare const fixtureFoundation:string;\\n");');
await assert.rejects(lstat(join(foundation,'dist')),{code:'ENOENT'});
const fixtureManifestPath=join(workspace,'apps/sample/package.json');
const fixtureManifest=JSON.parse(await readFile(fixtureManifestPath,'utf8'));
fixtureManifest.dependencies['@independent/foundation']='workspace:*';
await writeFile(fixtureManifestPath,JSON.stringify(fixtureManifest,null,2));
// The routes a consumer writes for the generated table and form: real client bundles of the packed engines and kit.
const ordersRoute=join(sampleSource,'app/orders');await mkdir(join(ordersRoute,'new'),{recursive:true});
await writeFile(join(ordersRoute,'page.tsx'),"import { Suspense } from 'react';\nimport { fixtureFoundation } from '@independent/foundation';\n\nimport { "+tableComponent+" } from '@/features/list-orders';\n\n// The table keeps its page, search and size in the URL, so it renders under a Suspense boundary.\nexport default function Orders() {\n  return (\n    <div data-foundation={fixtureFoundation}>\n      <Suspense>\n        <"+tableComponent+" />\n      </Suspense>\n    </div>\n  );\n}\n");
await writeFile(join(ordersRoute,'new/page.tsx'),"import { "+createComponent+" } from '@/features/create-order';\n\nexport default function NewOrder() {\n  return <"+createComponent+" />;\n}\n");
// Synthetic access probes: a server component reads a fixed snapshot through the server-only loader and gives a
// client provider the part it needs; a client page imports the server entry, which its browser bundle must refuse.
const accessProbe=join(workspace,'apps/sample/src/app/access-check');await mkdir(accessProbe);
await writeFile(join(accessProbe,'page.tsx'),`import { headers } from 'next/headers';
import { clientSnapshot, createAccessLoader } from '@mpfrontend/access-react/server';

import { AccessCheck } from '@/app/access-check/access-check';

const keys = { capabilities: ['probe.granted', 'probe.denied'], fields: [] };
// A fixed snapshot stands in for the consumer's own endpoint behind the BFF.
const read = createAccessLoader({
  load: async () => ({ contextRef: 'probe', revision: 'r1', expiresAt: Date.now() + 60000, capabilities: { 'probe.granted': true, 'probe.denied': false }, fields: {} }),
  contextRef: () => 'probe',
  keys,
  timeoutMs: 1000,
});
export default async function AccessCheckPage() {
  return <AccessCheck snapshot={clientSnapshot(await read(await headers()), keys)} />;
}
`);
await writeFile(join(accessProbe,'access-check.tsx'),`'use client';
import { AccessGuard, AccessLink, AccessProvider } from '@mpfrontend/access-react';
export function AccessCheck({ snapshot }: { snapshot: unknown }) {
  return <AccessProvider snapshot={snapshot}><AccessGuard capability="probe.granted"><output data-probe="granted-action" /></AccessGuard><AccessGuard capability="probe.denied"><output data-probe="denied-action" /></AccessGuard><AccessLink capability="probe.denied" href="/denied-link-target" /><AccessLink capability="probe.granted" href="/granted-link-target" /></AccessProvider>;
}
`);
const browserProbe=join(workspace,'apps/sample/src/app/access-browser-probe');await mkdir(browserProbe);
await writeFile(join(browserProbe,'page.tsx'),`'use client';
import { createAccessLoader } from '@mpfrontend/access-react/server';
export default function AccessBrowserProbe() {
  return <output data-probe={typeof createAccessLoader} />;
}
`);
// Authored files survive: the app's navigation, which create app wrote once, and the API overrides of a generated
// form, which ftg writes once and never again.
const navigationPath=join(sampleSource,'config/navigation.ts');
const authoredNavigation=(await readFile(navigationPath,'utf8'))+'\n// Consumer-authored preservation sentinel.\n';
await writeFile(navigationPath,authoredNavigation);
const overridePath=join(sampleSource,'features/create-order/api/create-order.api.ts');
const authored=(await readFile(overridePath,'utf8'))+'\n// Consumer-authored preservation sentinel.\n';
await writeFile(overridePath,authored);
await run('pnpm',['exec','mpfrontend','create','app','--name','sample','--directory','apps/sample'],{expectedCode:2});
assert.equal(await readFile(navigationPath,'utf8'),authoredNavigation);
// The English messages of the templates, for the detector of English text on served pages.
const messagesOf=source=>[...source.matchAll(/(:\s*)'((?:\\.|[^'\\])*)'/g)].map(match=>match[2]);
const templateEnglish=(await Promise.all((await catalogFiles()).map(path=>readFile(path,'utf8')))).flatMap(messagesOf);
// Resolve newly scaffolded public third-party dependencies once, then prove the exact
// resulting lockfile can be installed without registry access. MP Frontend packages
// remain forced to the locally packed archives by the workspace overrides.
await run('pnpm',['install','--no-frozen-lockfile']);
await run('pnpm',['install','--offline','--frozen-lockfile']);
// Execute the real outage assertions against the installed export, never the checkout implementation.
const securityProofDirectory=join(workspace,'verification');await mkdir(securityProofDirectory);
let securityProof=await readFile(join(root,'packages/security-bff/tests/refresh-outage.test.ts'),'utf8');
for(const [source,target]of [["'../src/index.js'","'@mpfrontend/security-bff'"],["'../src/session-store.js'","'@mpfrontend/security-bff/session-store'"]]){
  assert.ok(securityProof.includes(source));securityProof=securityProof.replace(source,target);
}
assert.ok(!securityProof.includes('../src/'));
await writeFile(join(securityProofDirectory,'refresh-outage.test.ts'),securityProof);
await run(process.execPath,['--import','tsx','--test','verification/refresh-outage.test.ts']);
let realtimeProof=await readFile(join(root,'packages/realtime-core/tests/browser-recovery.test.ts'),'utf8');
for(const [source,target]of [["'../src/react.ts'","'../node_modules/@mpfrontend/realtime-core/dist/react.js'"],
  ["'../src/core.ts'","'../node_modules/@mpfrontend/realtime-core/dist/core.js'"],
  ["'../src/react.js'","'@mpfrontend/realtime-core/react'"]]){
  assert.ok(realtimeProof.includes(source));realtimeProof=realtimeProof.replace(source,target);
}
assert.ok(!realtimeProof.includes('../src/'));
await writeFile(join(securityProofDirectory,'browser-recovery.test.ts'),realtimeProof);
await run(process.execPath,['--import','tsx','--test','verification/browser-recovery.test.ts']);
const {reconnectDelay}=await import(join(workspace,'node_modules/@mpfrontend/realtime-core/dist/internal.js'));
const earliestTenthAdmission=Array.from({length:9},(_,attempt)=>reconnectDelay(attempt,()=>0)).reduce((sum,value)=>sum+value,0);
assert.equal(earliestTenthAdmission,60750);
if(onlineAudit)await run('pnpm',['audit','--audit-level=moderate']);
else console.log(JSON.stringify({stage:'dependency-audit',status:'not-run',reason:'EXPLICIT_METADATA_UPLOAD_AUTHORIZATION_REQUIRED'}));
// The consumer formats its own edits (ftg writes its files in its own style), then runs the gate that init wrote:
// the format check, then lint, typecheck, test (ftg's generated tests among them), build, ftg-validate and
// catalog-check of every project, uncached. The design fixture is a hash-bound export, so the consumer lists it in
// its formatter ignore file as the generated file asks.
await writeFile(join(workspace,'.prettierignore'),(await readFile(join(workspace,'.prettierignore'),'utf8'))+'design-fixture/\n');
await run('pnpm',['run','format']);
await run('pnpm',['check','--skip-nx-cache']);
// The app's design-verify target: this workspace's design source is attached, so it revalidates the binding.
const designVerify=await run('pnpm',['exec','nx','run','sample:design-verify','--skip-nx-cache'],{capture:true});
const designStatus=JSON.parse(designVerify.split('\n').find(line=>line.startsWith('{"ok"'))??'{}');
assert.equal(designStatus.ok,true);assert.equal(designStatus.source,'existing');assert.equal(designStatus.status,'attached');
console.log(JSON.stringify({stage:'design-verify-target',ok:true,source:designStatus.source,status:designStatus.status}));
// The app build compiles Tailwind v4 over the published UI and layout output: the structural class p-6 of Card and
// the shell's content width are rules of the built CSS, and the product theme follows the neutral tokens.
async function cssFiles(directory){
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=join(directory,entry.name);
    if(entry.isDirectory())result.push(...await cssFiles(path));else if(entry.name.endsWith('.css'))result.push(path);
  }
  return result;
}
const builtCss=(await Promise.all((await cssFiles(join(workspace,'apps/sample/.next/static'))).map(path=>readFile(path,'utf8')))).join('\n');
assert.match(builtCss,/\.p-6\{padding:/,'TAILWIND_STRUCTURAL_CLASS_NOT_COMPILED');
assert.match(builtCss,/max-width:var\(--mp-shell-content-max\)/,'SHELL_STRUCTURAL_CLASS_NOT_COMPILED');
const fallback=builtCss.indexOf('--mp-surface-canvas:'),theme=builtCss.search(/:root\[data-brand=["']?neutral["']?\]\{--mp-shell-content-max:75rem/);
assert.ok(fallback>=0&&theme>fallback,'THEME_FILE_NOT_AFTER_TOKEN_FALLBACK');
// The base element rules come from the UI package's base layer, not from the app's global entry.
assert.match(builtCss,/:focus-visible\{outline:2px solid var\(--mp-focus-ring\)/,'BASE_LAYER_NOT_COMPILED');
// The colour classes ftg's own markup uses (shadcn role names) compile to MP tokens, so the parts ftg draws itself
// (helper and error text, pop-up lists, chips) follow the brand and the mode.
// Tailwind may merge selectors (`.text-muted-foreground,.text-muted-foreground\/40{…}`).
assert.match(builtCss,/\.text-muted-foreground(?:,[^{}]*)?\{color:var\(--mp-foreground-secondary\)/,'FTG_COLOUR_ROLE_NOT_COMPILED:muted-foreground');
assert.match(builtCss,/\.text-destructive(?:,[^{}]*)?\{color:var\(--mp-status-error\)/,'FTG_COLOUR_ROLE_NOT_COMPILED:destructive');
assert.match(builtCss,/\.bg-popover(?:,[^{}]*)?\{background-color:var\(--mp-surface-panel\)/,'FTG_COLOUR_ROLE_NOT_COMPILED:popover');
console.log(JSON.stringify({stage:'built-css',ok:true,structuralClass:'p-6',shellClass:'max-w-[var(--mp-shell-content-max)]',themeAfterFallback:true,baseLayer:true}));
// Each built app is served on a free loopback port; its BFF origin is a closed local port unless a check names one.
async function served(directory,check,env={}){
  const port=await new Promise((resolve,reject)=>{const probe=createNetServer();probe.once('error',reject);probe.listen(0,'127.0.0.1',()=>{const value=probe.address().port;probe.close(()=>resolve(value));});});
  const server=spawn(join(directory,'node_modules/.bin/next'),['start','.','-p',String(port),'-H','127.0.0.1'],{cwd:directory,detached:true,stdio:'ignore',
    env:{...process.env,PATH:independentPath,NEXT_TELEMETRY_DISABLED:'1',BFF_ORIGIN:'http://127.0.0.1:9',...env}});
  try{
    await check(async preference=>{
      for(let attempt=0;attempt<120;attempt++){
        try{const response=await fetch('http://127.0.0.1:'+port+'/',{headers:preference?{cookie:'mp_preferences='+preference}:{}});if(response.ok)return await response.text();}catch{}
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      throw new Error('APP_DID_NOT_START');
    },'http://127.0.0.1:'+port);
  }finally{try{process.kill(-server.pid,'SIGTERM');}catch{}}
}
const escapeExpression=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// The template's English messages that a page shows as text, as an attribute value or in a serialized string.
const englishShown=(html,texts)=>texts.filter(text=>!text.includes('{')&&new RegExp('[>"]'+escapeExpression(text)+'[<"\\\\]').test(html));
let detectedOnEnglish=0;
// The English-only product: the first paint takes language, direction and theme from the shared preference cookie;
// the fixture locale is not a built-in locale, and an unknown or crafted value is the default. The document is the
// shell's.
const RTL='qps-plocm',MARK='[rtl] ';
await served(sampleApp,async(page,appOrigin)=>{
  const fixture=await page('lang='+RTL+'&theme=dark');
  // The first paint of the access probe holds the granted action and link only.
  const access=await (await fetch(appOrigin+'/access-check')).text();
  assert.match(access,/data-probe="granted-action"/);assert.match(access,/href="\/granted-link-target"/);
  assert.doesNotMatch(access,/data-probe="denied-action"|denied-link-target/,'ACCESS_DENIED_ENTRY_IN_FIRST_PAINT');
  assert.match(fixture,/<html lang="en" dir="ltr" data-brand="neutral" data-mode="dark"/);
  assert.match(fixture,/focus:start-4/);
  assert.doesNotMatch(fixture,/\b(?:ml|mr|pl|pr|left|right)-\d/);
  assert.match(await page('lang=xx'),/<html lang="en" dir="ltr"/);
  const crafted=await page('lang=%3Cprobe%3E&theme=%3Cprobe%3E');
  assert.match(crafted,/<html lang="en" dir="ltr" data-brand="neutral" data-mode="system"/);
  assert.ok(!crafted.includes('<probe>')&&!crafted.includes('%3Cprobe%3E'),'an invalid preference is never echoed');
  const english=await page();
  assert.match(english,/<html lang="en" dir="ltr"/);
  // The detector of English text finds the templates' messages on the English app.
  detectedOnEnglish=englishShown(english,templateEnglish).length;
  assert.ok(detectedOnEnglish>=10,'ENGLISH_DETECTOR_FOUND:'+detectedOnEnglish);
  // The routes of the generated table and form render through the packed engines, kit and shell providers.
  for(const route of ['/orders','/orders/new']){const response=await fetch(appOrigin+route);assert.equal(response.status,200,route);}
  assert.match(await (await fetch(appOrigin+'/orders')).text(),/data-foundation="Consumer-owned foundation"/);
  // Every response carries the app's security headers, and a production build without ENABLE_API_DOCS neither
  // serves the API documentation nor links to it.
  const home=await fetch(appOrigin+'/');
  assert.match(home.headers.get('content-security-policy')??'',/default-src 'self'.*frame-ancestors 'none'/,'SECURITY_HEADERS_MISSING:csp');
  assert.doesNotMatch(home.headers.get('content-security-policy')??'',/unsafe-eval/,'PRODUCTION_CSP_ALLOWS_EVAL');
  assert.equal(home.headers.get('x-content-type-options'),'nosniff','SECURITY_HEADERS_MISSING:nosniff');
  assert.equal(home.headers.get('x-frame-options'),'DENY','SECURITY_HEADERS_MISSING:frame');
  assert.equal((await fetch(appOrigin+'/api/docs')).status,404,'API_DOCS_SERVED_IN_PRODUCTION');
  assert.doesNotMatch(english,/href="\/api\/docs"/,'API_DOCS_LINK_IN_PRODUCTION');
});
// The browser bundle: the client probe's code is there, the server-only loader is not, and the client page that
// imports the server entry received the refusal module instead.
const staticCode=(await filesUnder(join(workspace,'apps/sample/.next/static'))).filter(path=>path.endsWith('.js'));
const browserCode=(await Promise.all(staticCode.map(path=>readFile(path,'utf8')))).join('\n');
assert.ok(browserCode.includes('denied-action'),'the scan reads the client code');
assert.ok(!browserCode.includes('ACCESS_LOAD_TIMEOUT_REQUIRED'),'SERVER_ACCESS_LOADER_IN_BROWSER_BUNDLE');
assert.ok(browserCode.includes('ACCESS_SERVER_ENTRY_IN_BROWSER'),'the browser condition resolves the server entry to its refusal');
console.log(JSON.stringify({stage:'access-bindings',ok:true,firstPaint:'granted-only',serverLoaderInBrowserBundle:false,browserConditionRefusal:true}));
console.log(JSON.stringify({stage:'served-english',ok:true,default:'en',fixtureLocale:'not-built-in',firstPaintTheme:'dark',unknown:'default-en',invalidPreference:'ignored-not-echoed',englishMessagesDetected:detectedOnEnglish,generatedRoutes:['/orders','/orders/new'],securityHeaders:true,apiDocsInProduction:'off-and-unlinked'}));
// The relays of the built app. The ftg forms and tables call /api/core/..., which reaches the BFF under /<app>/ with
// only the session cookie and the headers the BFF checks. A file of several megabytes goes through /api/transfer/...
// to a fake BFF and back, as streams in both directions.
const transferSize=8*1024*1024,transferFile=Buffer.alloc(transferSize);
for(let index=0;index<transferSize;index++)transferFile[index]=index%256;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const within=(promise,ms,code)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(code)),ms);})]).finally(()=>clearTimeout(timer));};
const bffReceived=[],coreCalls=[];let bffSeen={},reportArrival,clientHasBytes;
const arrival=new Promise(resolve=>{reportArrival=resolve;}),clientHolds=new Promise(resolve=>{clientHasBytes=resolve;});
const fakeBff=createHttpServer(async(req,res)=>{
  try{
    // The API of the forms and tables: each call is recorded with the headers and body the BFF received.
    if(req.url.startsWith('/sample/orders')){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      coreCalls.push({method:req.method,url:req.url,headers:req.headers,body:Buffer.concat(chunks).toString()});
      res.writeHead(req.method==='POST'?201:200,{'content-type':'application/json','set-cookie':'tracker=1','x-internal':'not passed'});
      res.end(req.method==='POST'?JSON.stringify({id:'b50c40a4-fb7b-4ea1-926f-fc9e3df50d25',...JSON.parse(Buffer.concat(chunks).toString())})
        :JSON.stringify({items:[{id:'b50c40a4-fb7b-4ea1-926f-fc9e3df50d25',name:'Packed row',quantity:2,approved:true}],total:1}));
      return;
    }
    if(!req.url.startsWith('/sample/transfer/')){res.writeHead(404,{'content-type':'application/json'});res.end('{}');return;}
    if(req.method==='GET'){
      res.writeHead(200,{'content-type':'application/octet-stream','content-length':String(transferSize),'x-internal':'not passed','set-cookie':'tracker=1'});
      // The rest is sent only once the browser side holds the first bytes: nothing may wait for the whole answer.
      res.write(transferFile.subarray(0,65536));await clientHolds;res.end(transferFile.subarray(65536));return;
    }
    bffSeen=req.headers;
    for await(const chunk of req){bffReceived.push(chunk);reportArrival();}
    res.writeHead(201,{'content-type':'application/json','set-cookie':'tracker=1'});res.end('{"stored":true}');
  }catch{res.destroy();}
});
await new Promise(resolve=>fakeBff.listen(0,'127.0.0.1',resolve));
try{
  await served(sampleApp,async(page,appOrigin)=>{
    await page();
    const headers={cookie:'theme=dark; app_session=opaque',origin:appOrigin,'x-csrf-token':'token',authorization:'Bearer not-forwarded'};
    const listed=await fetch(appOrigin+'/api/core/orders?page=0&size=10&search=blue',{headers:{...headers,accept:'application/json'}});
    assert.equal(listed.status,200);assert.equal((await listed.json()).items[0].name,'Packed row');
    assert.equal(listed.headers.get('x-internal'),null);assert.deepEqual(listed.headers.getSetCookie(),[]);
    const read=coreCalls.at(-1);
    assert.equal(read.method,'GET');assert.equal(read.url,'/sample/orders?page=0&size=10&search=blue');
    assert.equal(read.headers.cookie,'app_session=opaque');assert.equal(read.headers.authorization,undefined);
    const body=JSON.stringify({name:'Packed order',quantity:3,approved:false});
    const createdOrder=await fetch(appOrigin+'/api/core/orders',{method:'POST',headers:{...headers,'content-type':'application/json'},body});
    assert.equal(createdOrder.status,201);assert.equal((await createdOrder.json()).name,'Packed order');
    const write=coreCalls.at(-1);
    assert.equal(write.method,'POST');assert.equal(write.body,body);assert.equal(write.headers['x-csrf-token'],'token');
    assert.equal(write.headers.cookie,'app_session=opaque');assert.equal(write.headers.authorization,undefined);
    // A path that tries to leave the app's base path does not reach the BFF outside it.
    const escaped=await fetch(appOrigin+'/api/core/..%2F..%2Fadmin',{headers});
    assert.notEqual(escaped.status,200);assert.ok(coreCalls.every(call=>call.url.startsWith('/sample/orders')));
    console.log(JSON.stringify({stage:'served-core-relay',ok:true,read:'declared-query-passed',write:'json-body-passed',forwardedCookie:'session-only'}));
    const uploaded=await within(new Promise((resolve,reject)=>{
      const client=httpRequest(appOrigin+'/api/transfer/files/report',{method:'PUT',headers:{cookie:'theme=dark; app_session=opaque',origin:appOrigin,
        'x-csrf-token':'token','content-type':'application/octet-stream','content-length':String(transferSize),authorization:'Bearer not-forwarded'}});
      client.on('response',res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));});
      client.on('error',reject);
      (async()=>{
        for(let offset=0;offset<transferSize;offset+=65536){
          // After 1 MiB the client waits until the BFF has bytes: an app that held the whole body would stall here.
          if(offset===1024*1024)await within(arrival,30000,'TRANSFER_UPLOAD_NOT_STREAMED');
          if(!client.write(transferFile.subarray(offset,offset+65536)))await new Promise(resolve=>client.once('drain',resolve));
        }
        client.end();
      })().catch(reject);
    }),60000,'TRANSFER_UPLOAD_DID_NOT_FINISH');
    assert.equal(uploaded.status,201);assert.equal(uploaded.body,'{"stored":true}');
    assert.equal(sha(Buffer.concat(bffReceived)),sha(transferFile));
    assert.equal(bffSeen.cookie,'app_session=opaque');assert.equal(bffSeen['x-csrf-token'],'token');assert.equal(bffSeen.authorization,undefined);
    assert.equal(uploaded.headers['set-cookie'],undefined);
    const downloaded=await fetch(appOrigin+'/api/transfer/files/report',{headers:{cookie:'app_session=opaque'}});
    assert.equal(downloaded.status,200);assert.equal(downloaded.headers.get('x-internal'),null);assert.deepEqual(downloaded.headers.getSetCookie(),[]);
    const reader=downloaded.body.getReader(),chunks=[];
    await within((async()=>{for(;;){const {done,value}=await reader.read();if(done)return;chunks.push(value);clientHasBytes();}})(),60000,'TRANSFER_DOWNLOAD_NOT_STREAMED');
    assert.equal(sha(Buffer.concat(chunks)),sha(transferFile));
  },{BFF_ORIGIN:'http://127.0.0.1:'+fakeBff.address().port,BFF_SESSION_COOKIE:'app_session'});
}finally{fakeBff.closeAllConnections();await new Promise(resolve=>fakeBff.close(resolve));}
console.log(JSON.stringify({stage:'served-transfer-relay',ok:true,uploadBytes:transferSize,downloadBytes:transferSize,streamedBothWays:true,forwardedCookie:'session-only'}));
// A build must not rewrite a formatted file (for example a framework editing the app tsconfig).
await run('pnpm',['run','format:check']);
// Negative controls of the profile: an app importing another app, a deep import into a feature, literal and joined
// text, a raw colour, hand-written CSS, a rule in an app theme, a physical side, and a view that decides too much fail.
await run('pnpm',['exec','mpfrontend','create','app','--name','other','--directory','apps/other']);
const decisions=Array.from({length:9},(_,index)=>'  if (value === '+index+') return '+index+';').join('\n');
const probes={'apps/sample/src/boundary-probe.ts':"import { appId } from '../../other/src/config/app';\nexport const probe = appId;\n",
  'apps/sample/src/app/entry-probe/page.tsx':"export { OrderReviewView as default } from '../../features/order-review/ui/order-review-view';\n",
  'apps/sample/src/text-probe.tsx':'export const Probe = () => <p>Literal text</p>;\n',
  'apps/sample/src/join-probe.tsx':"declare const t: (key: string) => string;\nexport const Probe = ({ n }: { n: number }) => <p>{t('page')} {n}</p>;\n",
  'apps/sample/src/colour-probe.tsx':'export const Probe = () => <p className="bg-[#123456]" />;\n',
  'apps/sample/src/physical-probe.tsx':'export const Probe = () => <p className="ml-2" style={{ paddingRight: 4 }} />;\n',
  'apps/sample/src/probe.css':'.probe {\n  display: flex;\n}\n',
  'apps/sample/src/theme/token-probe.css':":root[data-brand='neutral'] {\n  --mp-shell-gutter: 1rem;\n}\n",
  'apps/sample/src/features/order-review/ui/decide-probe.tsx':'export function decide(value: number) {\n'+decisions+'\n  return -1;\n}\n',
  'apps/sample/src/physical-probe.css':'.physical-probe {\n  margin-left: 1rem;\n}\n',
  'apps/sample/src/features/order-review/utils/relative-probe.ts':"import { messages } from '../model/messages';\n\nexport const probe = messages;\n",
  'apps/sample/src/features/order-review/utils/group-probe.ts':"import { useState } from 'react';\nimport { messages } from '@/features/order-review/model/messages';\n\nexport const probe = [useState, messages];\n",
  'apps/sample/src/features/order-review/utils/spacing-probe.ts':"export function spaced(value: number) {\n  const doubled = value * 2;\n  return doubled;\n}\n"};
for(const [path,content]of Object.entries(probes)){await mkdir(dirname(join(workspace,path)),{recursive:true});await writeFile(join(workspace,path),content);}
const lintRun=await runBoth('pnpm',['exec','nx','run','sample:lint','--skip-nx-cache'],{expectedCode:1,capture:true});
// ESLint prints its findings on standard output and a failure to read a configuration file on standard error: both are read.
const lintFailure=lintRun.stdout+'\n'+lintRun.stderr;
const lintRules=['@nx/enforce-module-boundaries','mpfrontend/no-raw-color','mpfrontend/no-handwritten-css','mpfrontend/public-entry','mpfrontend/no-literal-text','mpfrontend/logical-properties','complexity',
  'mpfrontend/absolute-imports','mpfrontend/import-groups','@stylistic/padding-line-between-statements'];
for(const rule of lintRules)assert.ok(lintFailure.includes(rule),'LINT_NEGATIVE_CONTROL_MISSING:'+rule);
// The findings ESLint printed under one file: its report is the path, then one indented line per finding.
function findingsUnder(report,suffix){
  const lines=report.replace(/\u001b\[[0-9;]*m/g,'').split('\n'),start=lines.findIndex(line=>line.trimEnd().endsWith(suffix));
  if(start<0)return '';
  const end=lines.findIndex((line,index)=>index>start&&line.trim()==='');
  return lines.slice(start+1,end<0?undefined:end).join('\n');
}
// A physical side in a stylesheet is refused by this rule, as one in a class name is: the finding for that very value,
// under the file that holds it (physical-probe.tsx has an inline style that the rule refuses too, so the rule name alone proves nothing).
const physicalFinding=(file,value)=>findingsUnder(lintFailure,file).split('\n').some(line=>line.includes("Physical '"+value+"'")&&line.includes('mpfrontend/logical-properties'));
assert.ok(physicalFinding('apps/sample/src/physical-probe.css','margin-left'),'LINT_NEGATIVE_CONTROL_MISSING:logical-properties-in-stylesheet');
assert.ok(physicalFinding('apps/sample/src/physical-probe.tsx','ml-2'),'LINT_NEGATIVE_CONTROL_MISSING:logical-properties-in-class-name');
// A token value in the app's theme is refused there, where the product theme of the shell would accept it.
assert.ok(findingsUnder(lintFailure,'apps/sample/src/theme/token-probe.css').includes('mpfrontend/no-handwritten-css'),'LINT_NEGATIVE_CONTROL_MISSING:app-theme-token');
assert.ok(findingsUnder(lintFailure,'apps/sample/src/features/order-review/ui/decide-probe.tsx').includes('complexity'),'LINT_NEGATIVE_CONTROL_MISSING:view-complexity');
// A relative import, imports without the blank line between their groups, and a return without a blank line before it.
assert.ok(findingsUnder(lintFailure,'apps/sample/src/features/order-review/utils/relative-probe.ts').includes('mpfrontend/absolute-imports'),'LINT_NEGATIVE_CONTROL_MISSING:relative-import');
assert.ok(findingsUnder(lintFailure,'apps/sample/src/features/order-review/utils/group-probe.ts').includes('mpfrontend/import-groups'),'LINT_NEGATIVE_CONTROL_MISSING:import-groups');
assert.ok(findingsUnder(lintFailure,'apps/sample/src/features/order-review/utils/spacing-probe.ts').includes('@stylistic/padding-line-between-statements'),'LINT_NEGATIVE_CONTROL_MISSING:blank-line-before-return');
for(const [stream,text] of [['stdout',lintRun.stdout],['stderr',lintRun.stderr]])assert.ok(!text.includes('Error reading "tsconfig.base.json"'),'the boundary rule finds the root TypeScript configuration ('+stream+')');
console.log(JSON.stringify({stage:'lint-negative-controls',ok:true,observedFailures:lintRules}));
for(const path of Object.keys(probes))await rm(join(workspace,path));
await rm(join(workspace,'apps/sample/src/app/entry-probe'),{recursive:true});
await run('pnpm',['exec','nx','run','sample:lint','--skip-nx-cache']);
// The tag constraint itself, not only the relative-path rule: an app depends only on packages. Code of another app
// in a library tagged type:app, imported by its package name, is refused by that constraint, and accepted once the
// constraint lets type:app depend on any tag.
const otherAppCode=join(workspace,'packages/other-app-code');
await mkdir(join(otherAppCode,'src'),{recursive:true});
await writeFile(join(otherAppCode,'package.json'),JSON.stringify({name:'@independent/other-app-code',version:'0.0.0',private:true,type:'module',exports:{'.':'./src/index.ts'}}));
await writeFile(join(otherAppCode,'project.json'),JSON.stringify({name:'other-app-code',projectType:'library',tags:['type:app','scope:other','runtime:universal']}));
await writeFile(join(otherAppCode,'src/index.ts'),"export const otherAppCode = 'other';\n");
const crossAppProbe=join(workspace,'apps/sample/src/cross-app-probe.ts');
await writeFile(crossAppProbe,"import { otherAppCode } from '@independent/other-app-code';\n\nexport const probe = otherAppCode;\n");
const tagRun=await runBoth('pnpm',['exec','nx','run','sample:lint','--skip-nx-cache'],{expectedCode:1,capture:true});
const tagFailure=tagRun.stdout+'\n'+tagRun.stderr;
assert.ok(tagFailure.includes('A project tagged with "type:app" can only depend on libs tagged with "type:package"'),'TAG_CONSTRAINT_NOT_EXERCISED');
assert.ok(!tagFailure.includes('Projects cannot be imported by a relative or absolute path'),'the refusal comes from the tag constraint');
const rootLint=join(workspace,'eslint.config.mjs'),rootLintSource=await readFile(rootLint,'utf8');
await writeFile(rootLint,"import { workspaceConfig, defaultDepConstraints } from '@mpfrontend/workspace-config/eslint';\n\nexport default [\n  ...workspaceConfig({\n    depConstraints: defaultDepConstraints.map((constraint) =>\n      constraint.sourceTag === 'type:app' ? { sourceTag: 'type:app', onlyDependOnLibsWithTags: ['*'] } : constraint,\n    ),\n  }),\n];\n");
await run('pnpm',['exec','nx','run','sample:lint','--skip-nx-cache']);
await writeFile(rootLint,rootLintSource);await rm(crossAppProbe);await rm(otherAppCode,{recursive:true});
await run('pnpm',['exec','nx','run','sample:lint','--skip-nx-cache']);
console.log(JSON.stringify({stage:'boundary-tag-constraint',ok:true,refusedWithConstraint:'type:app may depend only on type:package',acceptedWithoutConstraint:true}));
// Negative controls of the catalog check, on the shell, which holds the product registry: a key that no code uses, a
// key that code asks for and the base lacks, a registered locale without a catalog and a catalog without a key of the
// base each fail it. The fixture locale is registered for the control only, and the shell is then restored.
const catalogPath=join(shellSource,'document/model/messages/en.ts'),catalogSource=await readFile(catalogPath,'utf8');
const shellConfig=await readFile(shellConfigPath,'utf8');
const incompleteCatalog=join(shellSource,'document/model/messages/'+RTL+'.ts');
await writeFile(catalogPath,catalogSource.replace("skipToContent: 'Skip to content',","skipToContent: 'Skip to content',\n  neverUsed: 'Never used',"));
const withFixture=shellConfig.replace("locales: { en: { direction: 'ltr' } },","locales: { en: { direction: 'ltr' }, '"+RTL+"': { direction: 'rtl' } },");
assert.notEqual(withFixture,shellConfig);await writeFile(shellConfigPath,withFixture);
await writeFile(incompleteCatalog,"export default { skipToContent: '"+MARK+"Skip to content' };\n");
const undefinedKeyProbe=join(shellSource,'document/undefined-key-probe.ts');
await writeFile(undefinedKeyProbe,"import { messages } from '#src/document/model/messages';\n\nconst t = messages.translator('en') as unknown as (key: string) => string;\nexport const probe = t('neverDefined');\n");
const catalogFailure=await run('pnpm',['exec','mpfrontend','catalog','check','--app','packages/shell','--json'],{expectedCode:3,capture:true});
const catalogCodes=['UNUSED_KEY','UNDEFINED_KEY','MISSING_KEY','MISSING_LOCALE'];
for(const code of catalogCodes)assert.ok(catalogFailure.includes('"'+code+'"'),'CATALOG_NEGATIVE_CONTROL_MISSING:'+code);
await writeFile(catalogPath,catalogSource);await writeFile(shellConfigPath,shellConfig);await rm(incompleteCatalog);await rm(undefinedKeyProbe);
assert.equal(JSON.parse(await run('pnpm',['exec','mpfrontend','catalog','check','--app','packages/shell','--json'],{capture:true})).ok,true);
console.log(JSON.stringify({stage:'catalog-negative-control',ok:true,observedFailures:catalogCodes}));
// ftg refuses drift: a generated file edited by hand fails ftg validate, the next generation writes it again and
// leaves the authored overrides as they are.
// The overrides as the consumer has them now (the formatter restyled them; the sentinel is still there).
const overridesNow=await readFile(overridePath,'utf8');
assert.ok(overridesNow.includes('Consumer-authored preservation sentinel'),'OVERRIDES_LOST');
const generatedModel=join(sampleSource,'entities/order/model/order.model.gen.ts'),model=await readFile(generatedModel,'utf8');
await writeFile(generatedModel,model+'\n// Hand edit of a generated file.\n');
await ftg(['validate'],{expectedCode:1});
// The formatter restyled ftg's editable files, which ftg therefore treats as edited: a script says what to do with
// them, here keep them, and the generated file is written again.
await ftg(['generate','form','--from',spec,'--operation','createOrder'],{expectedCode:2});
await ftg(['generate','form','--from',spec,'--operation','createOrder','--on-conflict','keep']);
assert.equal(JSON.parse(await ftg(['validate'])).ok,true);
assert.ok(!(await readFile(generatedModel,'utf8')).includes('Hand edit'),'FTG_DRIFT_NOT_REPAIRED');
assert.equal(await readFile(overridePath,'utf8'),overridesNow);
console.log(JSON.stringify({stage:'ftg-drift',ok:true,handEditRefused:true,regenerated:true,overridesKept:true}));
// The product's only locale is its own, written right to left. The fixture is a private-use pseudo-locale tag whose
// text is English, marked, so that any framework fallback would show unmarked English. The product changes its own
// files only: the registry of its shell, its catalogs and the default locale of each catalog set; every app follows.
const productRegistry=shellConfig.replace(/createLocaleRegistry\(\{[\s\S]*?\n\}\);/,"createLocaleRegistry({\n  locales: { '"+RTL+"': { direction: 'rtl' } },\n  defaultLocale: '"+RTL+"',\n});");
assert.notEqual(productRegistry,shellConfig);await writeFile(shellConfigPath,productRegistry);
const replacedEnglish=[];
for(const catalogFile of await catalogFiles()){
  assert.equal(basename(catalogFile),'en.ts');
  const source=await readFile(catalogFile,'utf8');
  const marked=source.replace(/(:\s*)'((?:\\.|[^'\\])*)'/g,(_,separator,text)=>{replacedEnglish.push(text);return separator+"'"+MARK+text+"'";});
  assert.notEqual(marked,source);
  await writeFile(join(dirname(catalogFile),RTL+'.ts'),marked);await rm(catalogFile);
}
let catalogSets=0;
for(const file of [...await filesUnder(shellSource),...await filesUnder(sampleSource)].filter(path=>/\.tsx?$/.test(path))){
  const source=await readFile(file,'utf8');
  const base=/from '([^']*\/messages)\/en';/.exec(source);
  if(!base)continue;
  const adopted=source.replace(base[0],"from '"+base[1]+"/"+RTL+"';").replace("defaultLocale: 'en',","defaultLocale: '"+RTL+"',");
  assert.ok(!adopted.includes("'en'"),file);await writeFile(file,adopted);catalogSets++;
}
// The shell's document and preference catalogs, the app's catalog and the screen feature's.
assert.equal(catalogSets,4);
// The feature generator follows the product's registry, read through the app's re-export: its catalog is the base,
// and no English file exists.
const productFeature=JSON.parse(await run('pnpm',['exec','mpfrontend','create','feature','--app','apps/sample','--name','review','--json'],{capture:true}));
assert.deepEqual(productFeature.files.filter(path=>path.includes('/model/messages')),['apps/sample/src/features/review/model/messages.ts','apps/sample/src/features/review/model/messages/'+RTL+'.ts']);
assert.deepEqual(productFeature.untranslated,[]);
await run('pnpm',['exec','nx','run','sample:build','--skip-nx-cache']);
for(const unit of ['packages/shell','apps/sample'])
  assert.equal(JSON.parse(await run('pnpm',['exec','mpfrontend','catalog','check','--app',unit,'--json'],{capture:true})).ok,true,unit);
// Served: the locale is the default and the only locale, the document is right to left on the first visit, the layout
// is logical, and no English text replaces a message that the product supplied.
await served(sampleApp,async page=>{
  const first=await page();
  assert.match(first,new RegExp('<html lang="'+RTL+'" dir="rtl" data-brand="neutral" data-mode="system"'));
  for(const text of ['Skip to content','Main navigation','Home','Welcome','Independent MP Frontend consumer'])assert.ok(first.includes(MARK+text),'PRODUCT_TEXT_MISSING:'+text);
  assert.match(first,/focus:start-4/);
  assert.doesNotMatch(first,/\b(?:ml|mr|pl|pr|left|right)-\d/);
  assert.deepEqual(englishShown(first,replacedEnglish),[],'ENGLISH_FALLBACK_SHOWN');
  assert.match(await page('lang=en&theme=dark'),new RegExp('<html lang="'+RTL+'" dir="rtl" data-brand="neutral" data-mode="dark"'));
});
console.log(JSON.stringify({stage:'served-product-locale',ok:true,locale:RTL,direction:'rtl',catalogSets,markedMessages:replacedEnglish.length,englishFallbackShown:0}));
const project=JSON.parse(await readFile(join(workspace,'apps/sample/project.json'),'utf8'));
assert.deepEqual(project.implicitDependencies,['fixture-foundation']);
assert.equal((await import(join(foundation,'dist/index.js'))).fixtureFoundation,'Consumer-owned foundation');
const appManifest=await readFile(join(workspace,'apps/sample/package.json'),'utf8');
assert.ok(!appManifest.includes(root));
assert.ok((await readFile(join(workspace,'apps/sample/runtime-assets/swagger/swagger-ui-bundle.js'),'utf8')).length>1000);
// No file that a generator wrote imports an entry that is outside the compatibility guarantee.
async function generatedFiles(directory){
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    // `verification` holds the check's own proofs of the installed packages, which are not written by a generator.
    if(['node_modules','.nx','.next','dist','.pnpm-store','.cache','runtime-assets','verification'].includes(entry.name))continue;
    const path=join(directory,entry.name);
    if(entry.isDirectory())result.push(...await generatedFiles(path));else result.push(path);
  }
  return result;
}
for(const path of await generatedFiles(workspace))
  if(/@mpfrontend\/[a-z0-9-]+\/internal\b/.test(await readFile(path,'utf8')))throw new Error('GENERATED_CODE_IMPORTS_INTERNAL:'+path.slice(workspace.length));
console.log(JSON.stringify({ok:true,profile:'fresh-independent-packed-consumer',workspace,reportedVersion,ftg:ftgArchive?'archive':'git-release',
  dependencyAudit:onlineAudit?'passed':'not-run',
  checks:['actual-executable-cohort-version','no-internal-import-in-generated-files','two-mode-init/public-template-refusal','init-dry-run/destination-refusal','init-writes-shell','eighteen-workflow-dual-agent-install','design-source-attach/status','seven-packed-design-lifecycle-commands/synthetic-review/refusal','skills-drift/collision-refusal','existing-destination-refusal','authored-preservation','frozen-install',
    ...(onlineAudit?['dependency-audit']:[]),'packed-security-refresh-outage/12-tests','packed-browser-recovery/5-tests','packed-realtime-admission-floor/60750ms','nx-build/clean-dependent-library-order','typecheck','workspace-check/format-lint-typecheck-test-build-ftg-validate-catalog','ftg-generate-table-and-forms/entity-entry-imports/validate/doctor','ftg-drift/hand-edit-refused/overrides-kept','lint-negative/app-import-raw-colour-handwritten-css-app-theme-token-feature-entry-literal-text-physical-side-view-complexity','feature-route-package-generators/dry-run/refusal/formatted','retired-resource-option-refused','built-css/tailwind-structural-classes/theme-after-fallback/base-layer','served-english-default/fixture-locale-not-built-in/unknown-locale-default','served-generated-routes','product-only-rtl-locale/shell-registry/no-english-fallback/generator-follows-registry','served-core-relay/session-cookie-only/json-body','served-transfer-relay/8MiB-both-ways/streamed','access-first-paint/granted-only/server-loader-not-in-browser-bundle','catalog-check/negative-control','prepared-swagger-assets']}));
// The check removes its own temporary area when it passes; a failure stops before this line and leaves it, at the
// path printed first, for diagnosis. No other file is deleted.
await rm(temporary,{recursive:true,force:true});
