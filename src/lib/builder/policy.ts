import type {createFileSystem} from './filesystem.ts';
import type {commandRegistry} from './commands.ts';
import type {CommandProvider} from './provider.ts';
export const workspaceHandlers=new Set(['help','commands','man','about','neofetch','projects','writing','contact','browser','open','labs','page','home','clear','reset','split','focus','resize','close','zoom','window','theme','matrix','boot','visitor','shell']);
export function permittedRoute(route:string):boolean {
 return /^\/(?:[a-z0-9-]+\/)*$/.test(route)&&!route.startsWith('/builder')&&!route.startsWith('/api/')&&route!=='/';
}
export function workspaceChecks(fs:ReturnType<typeof createFileSystem>,registry:typeof commandRegistry,routes:readonly string[],provider:CommandProvider){
 const names=registry.map(c=>c.name);
 return {
  filesystem:fs.files.has('/about.txt')&&['/','/projects','/writing','/labs'].every(path=>fs.directories.has(path)),
  registry:names.length>0&&new Set(names).size===names.length&&names.every(n=>/^[a-z]+$/.test(n)),
  handlers:names.every(n=>workspaceHandlers.has(n)||provider.handles(n)),
  routes:routes.length>0&&routes.every(permittedRoute),
 };
}
