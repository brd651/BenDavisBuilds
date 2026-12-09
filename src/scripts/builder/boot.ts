import {connectionLines,type VisitorContext} from './visitor';
export const bootTimings={focus:280,filesystem:510,scan:930,scanMiddle:1380,policies:1810,connection:2300,loading:2730,ready:3100,complete:3510};
const storageKey='built-signal-builder-boot-complete';
let memoryComplete=false;
export function bootCompleted(){try{return sessionStorage.getItem(storageKey)==='1'||memoryComplete;}catch{return memoryComplete;}}
function markComplete(){memoryComplete=true;try{sessionStorage.setItem(storageKey,'1');}catch{}}
export type BootState='idle'|'presenting'|'ready'|'skipped'|'disposed';
export type BootChecks={filesystem:boolean;registry:boolean;handlers:boolean;routes:boolean};
export function createBoot(options:{output:HTMLElement;input:HTMLTextAreaElement;viewport:HTMLElement;checks:BootChecks;visitor:()=>VisitorContext;cancelVisitor():void;ready(follow:boolean):void;changed(state:BootState):void;signal:AbortSignal;reduced:boolean}){
 let state:BootState='idle';const timers=new Set<ReturnType<typeof setTimeout>>();
 const block=document.createElement('div');block.className='boot-output';block.setAttribute('aria-label','Builder bootstrap');
 let follow=options.viewport.scrollHeight-options.viewport.scrollTop-options.viewport.clientHeight<16;
 const stopFollowing=()=>{follow=false;};
 const scrollKey=(event:KeyboardEvent)=>{if(['PageUp','PageDown'].includes(event.key)||(['Home','End'].includes(event.key)&&event.target!==options.input))stopFollowing();};
 const canFollow=()=>follow&&!document.hidden&&document.activeElement===options.input&&!window.getSelection()?.toString();
 function formatLine(pre:HTMLElement,text:string){
  const prefix=/^\[\s*([A-Z]+)\s*\]/.exec(text);
  if(!prefix){pre.textContent=text;return;}
  const badge=document.createElement('span');
  badge.className='boot-badge';
  badge.dataset.status=prefix[1]!.toLowerCase();
  badge.textContent=prefix[0];
  pre.replaceChildren(badge,document.createTextNode(text.slice(prefix[0].length)));
 }
 function line(text:string){
  const pre=document.createElement('pre');
  formatLine(pre,text);
  block.append(pre);
  if(canFollow())options.viewport.scrollTop=options.viewport.scrollHeight;
  return pre;
 }
 let scanner:HTMLElement|undefined;
 function clean(){for(const timer of timers)clearTimeout(timer);timers.clear();scanner?.classList.remove('boot-scanning');options.input.removeEventListener('keydown',keydown);options.input.removeEventListener('beforeinput',beforeinput);options.viewport.removeEventListener('wheel',stopFollowing);options.viewport.removeEventListener('touchstart',stopFollowing);options.viewport.removeEventListener('keydown',scrollKey);options.signal.removeEventListener('abort',dispose);}
 function transition(next:BootState){state=next;options.changed(state);}
 function finish(skipped=false){if(state!=='presenting')return;const followProfile=canFollow();clean();options.cancelVisitor();markComplete();block.remove();transition(skipped?'skipped':'ready');options.ready(followProfile);}
 function skip(){finish(true);}
 function keydown(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();skip();}else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey)skip();}
 function beforeinput(event:InputEvent){if(event.inputType.startsWith('insert'))skip();}
 function at(ms:number,callback:()=>void){const timer=setTimeout(()=>{timers.delete(timer);if(state==='presenting')callback();},ms);timers.add(timer);}
 function policyLines(){line(options.checks.handlers?'[ OK ] Permitted command handlers ready':'[INFO] Some command handlers are unavailable');line(options.checks.routes?'[ OK ] Browser-pane routes ready':'[INFO] Browser-pane routes unavailable');}
 function localLines(){line(options.checks.filesystem?'[ OK ] Virtual filesystem initialized':'[INFO] Virtual filesystem unavailable');line(options.checks.registry?'[ OK ] Command registry loaded':'[INFO] Command registry unavailable');}
 function connection(){line(`[INFO] Connection: ${location.protocol==='https:'?'HTTPS':location.protocol==='http:'?(['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'HTTP (local development preview)':'HTTP'):location.protocol}`);for(const text of connectionLines(options.visitor()))line(text);}
 function dispose(){const presenting=state==='presenting';clean();if(presenting){options.cancelVisitor();markComplete();}block.remove();transition('disposed');}
 options.signal.addEventListener('abort',dispose,{once:true});
 return {
  get state(){return state;},get running(){return state==='presenting';},
  skip,
  dispose,
  start(){
   if(state!=='idle'||options.signal.aborted)return;transition('presenting');options.output.append(block);
   options.input.addEventListener('keydown',keydown);options.input.addEventListener('beforeinput',beforeinput);
   options.viewport.addEventListener('wheel',stopFollowing,{passive:true});options.viewport.addEventListener('touchstart',stopFollowing,{passive:true});options.viewport.addEventListener('keydown',scrollKey);
   line('Ben Davis Builds / session bootstrap');
   if(options.reduced||document.hidden){finish();return;}
   line('[BOOT] Starting Builder environment...');
   at(bootTimings.filesystem,localLines);
   at(bootTimings.scan,()=>{scanner=line('[SCAN] Checking workspace command and navigation policies...  [==       ]');scanner.classList.add('boot-scanning');});
   at(bootTimings.scanMiddle,()=>{if(scanner)formatLine(scanner,'[SCAN] Checking workspace command and navigation policies...  [=====    ]');});
   at(bootTimings.policies,()=>{if(scanner){formatLine(scanner,'[SCAN] Workspace policy checks complete');scanner.classList.remove('boot-scanning');}policyLines();});
   at(bootTimings.connection,connection);
   at(bootTimings.loading,()=>line('[LOAD] Starting terminal workspace...'));
   at(bootTimings.ready,()=>line('[ OK ] Ready'));
   at(bootTimings.complete,()=>finish());
  },
 };
}
export type BootController=ReturnType<typeof createBoot>;
