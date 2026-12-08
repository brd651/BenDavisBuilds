import {builderCopy} from './content.ts';
import {normalizePath, type createFileSystem} from './filesystem.ts';
export type CommandContext={cwd:string;history:readonly string[];filesystem:ReturnType<typeof createFileSystem>;elapsedMs:number};
export type CommandReply={text?:string;cwd?:string};
/** Small boundary for local simulations. No transport, shell, HTML or navigation. */
export interface CommandProvider {handles(name:string):boolean;execute(name:string,args:string[],context:CommandContext):CommandReply}
const names=new Set(['whoami','uname','uptime','pwd','ls','cd','cat','tree','echo','date','history','cowsay','fortune','ping','sudo']);
export function createLocalCommandProvider():CommandProvider {
 return {handles:name=>names.has(name),execute(name,args,ctx){
  const arg=args.join(' '),fs=ctx.filesystem,path=normalizePath(arg||'.',ctx.cwd);
  switch(name){
   case 'whoami':return {text:builderCopy.whoami};
   case 'uname':return {text:'Built Signal / browser-memory environment'};
   case 'uptime':{const seconds=Math.floor(Math.max(0,ctx.elapsedMs)/1000);return {text:`Browser workspace session: ${Math.floor(seconds/3600)}h ${Math.floor(seconds/60)%60}m ${seconds%60}s`};}
   case 'pwd':return {text:ctx.cwd==='/'?'~':'~'+ctx.cwd};
   case 'ls':return {text:fs.directories.has(path)?fs.children(path).join('  '):fs.files.has(path)?path.split('/').at(-1)!:`ls: ${arg}: no such path`};
   case 'cd':{const next=normalizePath(arg||'~',ctx.cwd);return fs.directories.has(next)?{cwd:next}:{text:`cd: ${arg}: not a directory`};}
   case 'cat':return {text:fs.files.get(path)??`cat: ${arg||'(missing path)'}: not a file`};
   case 'tree':return {text:fs.directories.has(path)?`${path==='/'?'~':'~'+path}\n${fs.tree(path)}`:`tree: ${arg}: not a directory`};
   case 'echo':return {text:arg};
   case 'date':return {text:new Date().toString()};
   case 'history':return {text:ctx.history.map((value,i)=>`${String(i+1).padStart(3)}  ${value}`).join('\n')};
   case 'ping':return {text:`${arg||'curiosity'}: curiosity received. No packets sent. See man ping.`};
   case 'sudo':return {text:'Permission to stay curious: granted. No privileges changed.'};
   case 'fortune':return {text:['Make the recovery path part of the work.','Start with a clear question.','Test the assumption before adding the process.'][Math.floor(Math.random()*3)]};
   case 'cowsay':{const words=(arg||'Keep building.').slice(0,70);return {text:` ${'_'.repeat(words.length+2)}\n< ${words} >\n ${'-'.repeat(words.length+2)}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||`};}
   default:throw new Error('Unregistered local command');
  }
 }};
}
