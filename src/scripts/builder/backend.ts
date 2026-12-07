import type {Terminal} from '@xterm/xterm';
export type BackendState='local'|'connecting'|'connected'|'busy/unavailable'|'closed';
export type AppAction={name:string;args:string[]};
const bytes=(s:string)=>new TextEncoder().encode(s).byteLength;
export function createBackend(options:{host:HTMLElement;signal:AbortSignal;handoff():boolean;state(state:BackendState,ownedFocus?:boolean):void;action(action:AppAction):Promise<string>;shortcut(command:string):void;restore(pending:string):void}){
 let state:BackendState='local',socket:WebSocket|undefined,terminal:Terminal|undefined,observer:ResizeObserver|undefined,resizeTimer:ReturnType<typeof setTimeout>|undefined,timer:ReturnType<typeof setTimeout>|undefined,pending='',closed=false,output=0,prefix=false;
 const localLife=new AbortController();const {signal}=localLife;
 function set(next:BackendState,ownedFocus=false){state=next;options.state(next,ownedFocus);}
 function send(value:unknown){if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<16384)socket.send(JSON.stringify(value));else close();}
 function close(){if(closed)return;const ownedFocus=options.host.contains(document.activeElement)&&!options.signal.aborted&&!document.hidden;closed=true;clearTimeout(timer);clearTimeout(resizeTimer);observer?.disconnect();socket?.close();localLife.abort();if(terminal){const lines:string[]=[];const buffer=terminal.buffer.active;for(let i=0;i<buffer.length;i++)lines.push(buffer.getLine(i)?.translateToString(true)??'');const pre=document.createElement('pre');pre.textContent=lines.join('\n');options.host.before(pre);}terminal?.dispose();options.host.replaceChildren();options.signal.removeEventListener('abort',close);if(pending)options.restore(pending);pending='';set(state==='connecting'?'busy/unavailable':'closed',ownedFocus);}
 options.signal.addEventListener('abort',close,{once:true});
 function sendInput(data:string){if(bytes(data)>8192){close();return;}const chars=Array.from(data);for(let i=0;i<chars.length;i+=1000)send({type:'input',data:chars.slice(i,i+1000).join('')});}
 async function connect(command=''){
  if(state!=='local'||closed)return;if(bytes(command)>4096){options.restore(command);set('busy/unavailable');return;}
  pending=command;set('connecting');
  try{
   const response=await fetch('/api/terminal/ticket.json',{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(2000)])});
   if(!response.ok)throw Error('unavailable');const auth:unknown=await response.json();if(!auth||typeof auth!=='object'||!('ticket'in auth)||typeof auth.ticket!=='string'||!/^[A-Za-z0-9_-]{32}$/.test(auth.ticket))throw Error('invalid ticket');
   const [{Terminal},{FitAddon}]=await Promise.all([import('@xterm/xterm'),import('@xterm/addon-fit')]);if(closed)return;
   terminal=new Terminal({cursorBlink:false,convertEol:true,scrollback:1200,fontFamily:"ui-monospace, SFMono-Regular, Consolas, monospace",fontSize:14,screenReaderMode:true,allowProposedApi:false,allowTransparency:false,windowOptions:{},theme:{background:getComputedStyle(document.body).backgroundColor,foreground:getComputedStyle(options.host).getPropertyValue('--term-paper').trim(),cursor:getComputedStyle(options.host).getPropertyValue('--term-paper').trim()}});
   // No link/clipboard/download/window addons. Consume sensitive OSC commands.
   for(const id of [0,1,2,4,8,9,10,11,12,52,104,110,111,112,133,633,1337])terminal.parser.registerOscHandler(id,()=>true);
   const fit=new FitAddon();terminal.loadAddon(fit);terminal.open(options.host);options.host.hidden=true;
   terminal.attachCustomKeyEventHandler(event=>{
    if(event.ctrlKey&&event.key.toLowerCase()==='b'&&event.type==='keydown'){prefix=true;return false;}
    if(prefix&&event.type==='keydown'){prefix=false;const commands:Record<string,string>={'%':'split h','"':'split v',c:'window new',n:'window next',p:'window previous',z:'zoom',ArrowLeft:'focus previous',ArrowUp:'focus previous',ArrowRight:'focus next',ArrowDown:'focus next'};if(commands[event.key]){options.shortcut(commands[event.key]!);return false;}}
    return true;
   });
   terminal.textarea?.addEventListener('paste',event=>{if(bytes(event.clipboardData?.getData('text')??'')>8192){event.preventDefault();event.stopImmediatePropagation();}},{capture:true,signal});
   terminal.onData(data=>{if(state==='connected'){sendInput(data);}});
   socket=new WebSocket(new URL('/api/terminal/ws',location.href.replace(/^http/,'ws')));
   timer=setTimeout(close,5000);socket.addEventListener('open',()=>send({type:'auth',ticket:auth.ticket}),{signal});
   socket.addEventListener('message',event=>{
    if(typeof event.data!=='string'||event.data.length>20000){close();return;}
    try{const m=JSON.parse(event.data) as Record<string,unknown>;
     if(m.type==='output'&&typeof m.data==='string'){const data=Uint8Array.from(atob(m.data),c=>c.charCodeAt(0));output+=data.length;if(output>1048576){close();return;}terminal?.write(data);}
     else if(m.type==='ready'&&m.version===1&&state==='connecting'){
      if(!options.handoff()){close();return;}clearTimeout(timer);options.host.hidden=false;const pane=options.host.closest<HTMLElement>('.terminal-pane')!;options.host.style.height=`${Math.max(180,pane.clientHeight-140)}px`;set('connected');fit.fit();terminal?.focus();
      const resize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(state!=='connected')return;options.host.style.height=`${Math.max(180,pane.clientHeight-140)}px`;fit.fit();send({type:'resize',cols:Math.max(20,Math.min(240,terminal!.cols)),rows:Math.max(5,Math.min(100,terminal!.rows))});},150);};
      observer=new ResizeObserver(resize);observer.observe(pane);resize();const first=pending;pending='';if(first)sendInput(first+'\r');
     }else if(m.type==='action'&&state==='connected'&&typeof m.name==='string'&&Array.isArray(m.args)&&m.args.every(s=>typeof s==='string'&&bytes(s)<=120)&&typeof m.seq==='number'&&Number.isInteger(m.seq)){
      if(m.name==='clear')terminal?.clear();void options.action({name:m.name,args:m.args as string[]}).then(text=>{if(!closed)send({type:'ack',seq:m.seq,data:Array.from(text).slice(0,2000).join('')});}).catch(()=>close());
     }else close();
    }catch{close();}
   },{signal});socket.addEventListener('close',close,{signal});socket.addEventListener('error',close,{signal});
  }catch{if(!closed)close();}
 }
 return{get state(){return state;},connect,close};
}
export type Backend=ReturnType<typeof createBackend>;
