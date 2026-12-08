import {resolve} from 'node:path';
import {templateFiles,workspaceFormatter,writeNew,type Formatter} from './templates.js';
import type {WorkspaceReader} from './scaffold.js';

/** Where the product shell lives in every workspace. */
export const SHELL_DIRECTORY='packages/shell';
const scopePattern=/^[a-z0-9][a-z0-9._-]{0,99}$/;

/** The npm scope of a workspace from the name in its root package.json: `@acme/web` → `acme`, `acme` → `acme`. */
export function workspaceScope(name:string):string{
  const scope=name.startsWith('@')?name.slice(1).split('/')[0]!:name;
  if(!scopePattern.test(scope))throw new Error('INVALID_PACKAGE_SCOPE');
  return scope;
}

/**
 * The files of the product shell, relative to the workspace root: the whole document every app renders, the client
 * providers, the preference controls, the product locale registry, the brand list and the product theme.
 */
export async function shellFiles(scope:string,workspaceName:string):Promise<Record<string,string>>{
  if(!scopePattern.test(scope))throw new Error('INVALID_PACKAGE_SCOPE');
  // The brand cookie is a cookie name: letters, digits and underscores.
  const cookie=workspaceName.replace(/[^a-z0-9]+/gi,'_').toLowerCase();
  const files=await templateFiles('shell',{__SCOPE__:scope,__WORKSPACE__:cookie});
  return Object.fromEntries(Object.entries(files).map(([path,content])=>[SHELL_DIRECTORY+'/'+path,content]));
}

/** The import name of the workspace's shell package, read from its package.json; undefined when there is none. */
export async function shellPackageName(reader:WorkspaceReader):Promise<string|undefined>{
  const manifest=JSON.parse(await reader.read(SHELL_DIRECTORY+'/package.json')??'null') as {name?:unknown}|null;
  return typeof manifest?.name==='string'?manifest.name:undefined;
}

export type ShellPlan=Readonly<{files:Record<string,string>;kept:string[]}>;
/** The shell of an existing workspace (one created before 2.0.0): refused when it already has one. */
export async function planShell(reader:WorkspaceReader):Promise<ShellPlan>{
  const manifest=JSON.parse(await reader.read('package.json')??'null') as {name?:unknown}|null;
  if(!manifest||typeof manifest.name!=='string')throw new Error('WORKSPACE_ROOT_REQUIRED');
  if(await reader.exists(SHELL_DIRECTORY))throw new Error('DESTINATION_EXISTS');
  return {files:await shellFiles(workspaceScope(manifest.name),manifest.name),kept:[]};
}

export type ShellOptions=Readonly<{dryRun?:boolean;root?:string;formatter?:Formatter}>;
export async function createShell(options:ShellOptions={}){
  const root=resolve(options.root??process.cwd());
  const {diskReader}=await import('./scaffold.js');
  const plan=await planShell(diskReader(root));
  let formatted=false;
  if(!options.dryRun)formatted=await writeNew(root,plan.files,options.formatter??await workspaceFormatter(root));
  return {ok:true,directory:SHELL_DIRECTORY,files:Object.keys(plan.files).sort(),dryRun:options.dryRun===true,formatted};
}
