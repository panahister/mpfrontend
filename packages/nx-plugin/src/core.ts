import { mkdir, lstat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { diskReader } from './scaffold.js';
import { shellPackageName } from './shell.js';
import { FTG_PACKAGE } from './workspace.js';
import { templateFiles, workspaceFormatter, writeNew, type Formatter } from './templates.js';
export {createWorkspace,workspaceFiles,FTG_BUILD_APPROVAL,FTG_PACKAGE,type DesignSource,type WorkspaceOptions} from './workspace.js';
export {createShell,planShell,shellFiles,workspaceScope,SHELL_DIRECTORY,type ShellOptions} from './shell.js';
export {featureFiles,routeFiles,packageFiles,planFeature,planRoute,planPackage,createFeature,createRoute,createPackage,diskReader,
  type FeatureKind,type FeatureRequest,type RouteRequest,type PackageRequest,type PackageRuntime,type CreateOptions,type Plan,type WorkspaceReader} from './scaffold.js';
export {workspaceFormatter,type Formatter} from './templates.js';
export type ApplicationOptions={name:string;directory:string;dryRun?:boolean;formatter?:Formatter};
/** Names only: values are deployment configuration and never belong in the repository. */
const envExample='# Environment variables this app reads. Supply values from the deployment, never from this file.\nBFF_ORIGIN=\nBFF_SESSION_COOKIE=\nENABLE_API_DOCS=\n';
const shellName=/^(?:@[a-z0-9][a-z0-9._-]{0,99}\/)?[a-z0-9][a-z0-9._-]{0,99}$/;
/**
 * The application template: a home route, the app's navigation and the ftg wiring, over the workspace's shell
 * package (`shell`, its import name), which renders the document. Forms and tables come from `ftg generate`.
 */
export async function applicationFiles(name:string,shell:string):Promise<Record<string,string>>{
  if(!/^[a-z][a-z0-9-]{1,48}$/.test(name))throw new Error('INVALID_APP_NAME');
  if(!shellName.test(shell))throw new Error('INVALID_SHELL_PACKAGE');
  return {...await templateFiles('next',{__APP_NAME__:name,__SHELL__:shell,__FTG__:FTG_PACKAGE}),'.env.example':envExample};
}
export async function createApplication(options:ApplicationOptions){
  const directory=resolve(options.directory);
  try {await lstat(directory);throw new Error('DESTINATION_EXISTS');}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  // Apps live two levels under the workspace root (apps/<name>); the document comes from its shell package.
  const root=dirname(dirname(directory));
  const shell=await shellPackageName(diskReader(root));
  if(!shell)throw new Error('APP_PREREQUISITE_MISSING:packages/shell');
  const files=await applicationFiles(options.name,shell);
  let formatted=false;
  if(!options.dryRun){
    // Exclusive creation of the app directory refuses a competing creator; files are formatted by the
    // workspace formatter found above the new app, when there is one.
    await mkdir(directory,{recursive:false});
    formatted=await writeNew(directory,files,options.formatter??await workspaceFormatter(root));
  }
  return {ok:true,name:options.name,files:Object.keys(files).sort(),dryRun:options.dryRun===true,formatted};
}
