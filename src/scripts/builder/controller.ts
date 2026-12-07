import {createBackend,type Backend} from './backend';
import {createBoot,bootCompleted,bootTimings,type BootController} from './boot';
import {createVisitorClient,connectionLines} from './visitor';
import {createLocalCommandProvider} from '../../lib/builder/provider';
import {workspaceChecks,permittedRoute,workspaceHandlers} from '../../lib/builder/policy';
import {builderCopy} from '../../lib/builder/content';
import {commandRegistry,parseCommand} from '../../lib/builder/commands';
import {createFileSystem,normalizePath,type PublishedRecord} from '../../lib/builder/filesystem';
import {createLabsProvider,safeText} from '../../lib/builder/labs';
import {PageBrowser} from './browser';
type Leaf={type:'leaf';id:number};
type Split={type:'split';axis:'h'|'v';ratio:number;first:Layout;second:Layout};
type Layout=Leaf|Split;
type Term={kind:'terminal';id:number;element:HTMLElement;output:HTMLElement;input:HTMLTextAreaElement;label:HTMLElement;cwd:string;history:string[];cursor:number;draft:string;stop?:()=>void;cleanup?:()=>void;boot?:BootController;interacted?:boolean;backend?:Backend};
type Browser={kind:'browser';id:number;element:HTMLElement;browser:PageBrowser};
type Pane=Term|Browser;
type WindowState={id:number;name:string;host:HTMLElement;layout:Layout;active:number;zoom?:number};
type Config={backendEnabled?:boolean;entries:PublishedRecord[];ascii:string;asciiTones?:string[];labs:{baseUrl:string;feedUrl:string};routes:string[];writingRoute:string};
let lifecycle:AbortController|undefined,activeRoot:HTMLElement|null=null;
function initialize(){
  const candidate=document.querySelector<HTMLElement>('[data-builder]');
  if(candidate===activeRoot&&lifecycle&&!lifecycle.signal.aborted)return;
  lifecycle?.abort();activeRoot=candidate;if(!candidate)return;const root=candidate;
  // Stable static ordinary view. Never initialize terminal for the old query URL.
  if(new URLSearchParams(location.search).get('view')==='page'){location.replace('/builder/page/');return;}
  const life=new AbortController();lifecycle=life;const {signal}=life;
  const config=JSON.parse(root.querySelector('[data-builder-config]')!.textContent!) as Config;
  const fs=createFileSystem(config.entries,config.labs.baseUrl),provider=createLabsProvider(config.labs);
  const routes=new Set(config.routes.filter(permittedRoute)),panes=new Map<number,Pane>(),windows:WindowState[]=[];
  const hosts=root.querySelector<HTMLElement>('[data-windows]')!,tabs=root.querySelector<HTMLElement>('[data-window-tabs]')!,status=root.querySelector<HTMLElement>('[data-workspace-status]')!;
  const localCommands=createLocalCommandProvider(),visitorClient=createVisitorClient(signal);
  const checks=workspaceChecks(fs,commandRegistry,config.routes,localCommands),startedAt=performance.now();
  root.style.setProperty('--builder-focus-duration',`${bootTimings.focus}ms`);
  const permittedCommands=new Set(commandRegistry.filter(c=>workspaceHandlers.has(c.name)||localCommands.handles(c.name)).map(c=>c.name));
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let paneId=0,windowId=0,current=0,prefixUntil=0;
  void visitorClient.load();
  const currentWindow=()=>windows[current]!;
  function paneIds(tree:Layout):number[]{return tree.type==='leaf'?[tree.id]:[...paneIds(tree.first),...paneIds(tree.second)];}
  function button(label:string,handler:()=>void,aria?:string){const b=document.createElement('button');b.type='button';b.textContent=label;if(aria)b.setAttribute('aria-label',aria);b.addEventListener('click',handler,{signal});return b;}
  function activeTerminal():Term|undefined {const w=currentWindow();const active=panes.get(w.active);if(active?.kind==='terminal')return active;return paneIds(w.layout).map(id=>panes.get(id)).find((p):p is Term=>p?.kind==='terminal');}
  function announce(text:string){status.textContent=text;}
  function sync(){
    const w=currentWindow();root.classList.toggle('zoomed',!!w.zoom);
    for(const win of windows){win.host.hidden=win!==w;for(const id of paneIds(win.layout)){const p=panes.get(id)!;p.element.classList.toggle('active',id===win.active);p.element.classList.toggle('zoom-target',id===win.zoom);}}
    tabs.replaceChildren();windows.forEach((win,index)=>{const tab=button(`${index+1}:${win.name}${index===current?'*':''}`,()=>switchWindow(index),`Window ${index+1}: ${win.name}`);tab.setAttribute('aria-current',String(index===current));tabs.append(tab);});
    const counter=button(`[${paneIds(w.layout).indexOf(w.active)+1}/${paneIds(w.layout).length}]`,()=>cyclePane(1),'Next pane');tabs.append(counter);
    const active=panes.get(w.active);root.querySelector<HTMLButtonElement>('[data-skip-boot]')!.hidden=!(active?.kind==='terminal'&&active.boot?.running);
  }
  function focusPane(id:number,moveFocus=true){
    const w=currentWindow();if(!paneIds(w.layout).includes(id))return;w.active=id;if(w.zoom)w.zoom=id;sync();
    const p=panes.get(id)!;if(moveFocus){if(p.kind==='terminal')p.input.focus({preventScroll:true});else p.browser.content.focus({preventScroll:true});}
  }
  function switchWindow(index:number){if(!windows.length)return;current=(index+windows.length)%windows.length;sync();focusPane(currentWindow().active);}
  function cyclePane(delta:number){const ids=paneIds(currentWindow().layout),index=ids.indexOf(currentWindow().active);focusPane(ids[(index+delta+ids.length)%ids.length]!);}
  function append(term:Term,node:Node,follow=true){term.output.append(node);while(term.output.childElementCount>400)term.output.firstElementChild?.remove();if(follow)term.element.scrollTop=term.element.scrollHeight;}
  function print(term:Term,text:string){const pre=document.createElement('pre');pre.textContent=safeText(text);append(term,pre);}
  function link(term:Term,label:string,url:string){const pre=document.createElement('pre'),a=document.createElement('a');a.textContent=safeText(label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';pre.append(a);append(term,pre);}
  function profile(term:Term,follow=true){
    const block=document.createElement('div');block.className='profile-block';
    const art=document.createElement('pre');art.className='avatar-ascii';art.setAttribute('aria-hidden','true');
    // Coalesce equal-tone runs; the portrait stays selectable ASCII text.
    const rows=config.ascii.replace(/\n$/, '').split('\n');
    for(const [y,row]of rows.entries()){
      const shades=config.asciiTones?.[y];
      if(!shades||shades.length!==row.length){art.append(document.createTextNode(row+'\n'));continue;}
      for(let start=0;start<row.length;){let end=start+1;while(end<row.length&&shades[end]===shades[start])end++;const run=document.createElement('span');run.textContent=row.slice(start,end);const tone=shades[start]!;if(/^[0-9ab]$/.test(tone))run.dataset.tone=tone;art.append(run);start=end;}
      art.append(document.createTextNode('\n'));
    }
    const accessible=document.createElement('span');accessible.className='sr-only';accessible.textContent='Character portrait derived from Ben Davis’s GitHub avatar.';
    const copy=document.createElement('div');copy.className='profile-copy';
    const name=document.createElement('strong');name.textContent=builderCopy.name;copy.append(name,document.createTextNode('\n'+builderCopy.tagline+'\n'));
    const line=document.createElement('span');line.className='profile-rule';line.textContent='────────────────────────────────';copy.append(line,document.createTextNode('\n'));
    for(const [key,value]of builderCopy.profile){const row=document.createElement('div');row.className='profile-field';const label=document.createElement('span');label.className='profile-key';label.textContent=key;const text=document.createElement('span');text.textContent=value;row.append(label,text);copy.append(row);}
    copy.append(document.createTextNode('\n'));
    const about=document.createElement('a');about.href='/about/';about.textContent='about';about.target='_blank';about.rel='noopener';const github=document.createElement('a');github.href='https://github.com/brd651';github.textContent='github';github.target='_blank';github.rel='noopener';copy.append(about,document.createTextNode('  /  '),github,document.createTextNode('\n\n'+builderCopy.promptHint));
    block.append(art,accessible,copy);append(term,block,follow);
  }
  function prompt(term:Term){term.label.replaceChildren();const name=document.createElement('span');name.className='prompt-name';name.textContent='visitor@bendavis';const path=document.createElement('span');path.className='prompt-path';path.textContent=term.cwd==='/'?'~':'~'+term.cwd;term.label.append(name,document.createTextNode(':'),path,document.createTextNode('$'));}
  function resizeInput(term:Term){term.input.style.height='0px';term.input.style.height=term.input.scrollHeight+'px';}
  function termPane(intro=false):Term{
    const id=++paneId,element=document.createElement('section');element.className='pane terminal-pane';element.dataset.paneId=String(id);element.setAttribute('aria-label',`Terminal pane ${id}`);
    const output=document.createElement('div');output.className='pane-output';output.setAttribute('role','log');output.setAttribute('aria-live','off');
    const form=document.createElement('form');form.className='inline-prompt';form.autocomplete='off';
    const label=document.createElement('label'),input=document.createElement('textarea');input.id=id===1?'builder-command':`builder-command-${id}`;label.htmlFor=input.id;input.rows=1;input.maxLength=2000;input.spellcheck=false;input.className='command-input';input.setAttribute('aria-label',`Command in pane ${id}`);input.setAttribute('autocapitalize','off');input.setAttribute('autocorrect','off');
    const term:Term={kind:'terminal',id,element,output,input,label,cwd:'/',history:[],cursor:0,draft:''};
    form.append(label,input);element.append(output,form);panes.set(id,term);prompt(term);
    const observer=new ResizeObserver(()=>resizeInput(term));observer.observe(element);term.cleanup=()=>observer.disconnect();signal.addEventListener('abort',term.cleanup,{once:true});
    if(intro)profile(term);
    input.addEventListener('paste',event=>{if(new TextEncoder().encode(event.clipboardData?.getData('text')??'').byteLength>8192){event.preventDefault();print(term,'Paste limit: 8 KiB.');}},{signal});
    element.addEventListener('focusin',()=>focusPane(id,false),{signal});
    element.addEventListener('pointerdown',event=>{focusPane(id,false);if(event.target===element||event.target===output)input.focus({preventScroll:true});},{signal});
    input.addEventListener('beforeinput',event=>{if(event.inputType.startsWith('insert')){term.interacted=true;term.boot?.skip();}},{signal});
    input.addEventListener('input',()=>resizeInput(term),{signal});
    form.addEventListener('submit',event=>{event.preventDefault();submit(term);},{signal});
    input.addEventListener('keydown',event=>{
      if((event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey)||event.key==='Escape'){if(event.key==='Escape'&&term.boot?.running)event.preventDefault();term.interacted=true;term.boot?.skip();}
      if(event.ctrlKey&&event.key.toLowerCase()==='b'){term.boot?.skip();event.preventDefault();prefixUntil=Date.now()+1500;return;}
      if(prefixUntil>Date.now()) {prefixUntil=0;const key=event.key;if(['%','"','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','c','n','p','z'].includes(key)){event.preventDefault();if(key==='%')split(term.id,'h');else if(key==='"')split(term.id,'v');else if(key==='c')newWindow();else if(key==='n')switchWindow(current+1);else if(key==='p')switchWindow(current-1);else if(key==='z')zoom();else cyclePane(key==='ArrowLeft'||key==='ArrowUp'?-1:1);return;}}
      if(event.ctrlKey&&event.key.toLowerCase()==='c'){if(input.selectionStart!==input.selectionEnd||window.getSelection()?.toString())return;event.preventDefault();term.boot?.skip();if(term.backend?.state==='connecting')term.backend.close();term.stop?.();term.stop=undefined;input.value='';resizeInput(term);print(term,'^C');return;}
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();submit(term);}
      if((event.key==='ArrowUp'||event.key==='ArrowDown')&&!input.value.includes('\n')){event.preventDefault();if(term.cursor===term.history.length)term.draft=input.value;term.cursor=Math.max(0,Math.min(term.history.length,term.cursor+(event.key==='ArrowUp'?-1:1)));input.value=term.history[term.cursor]??term.draft;resizeInput(term);}
      if(event.key==='Tab'&&!event.shiftKey)complete(term,event);
    },{signal});return term;
  }
  function complete(term:Term,event:KeyboardEvent){
    const raw=term.input.value,tokens=raw.trimStart().split(/\s+/);let options:string[]=[];
    if(tokens.length===1)options=['?',...commandRegistry.map(c=>c.name)].filter(c=>c.startsWith(raw));
    else {const command=tokens[0]!,tail=tokens.at(-1)??'';if(['help','man'].includes(command))options=commandRegistry.map(c=>c.name);else if(['open'].includes(command))options=['projects','writing',...config.entries.map(e=>e.slug),...config.entries.map(e=>e.slug.split('/').slice(1).join('/'))];else if(command==='browser')options=config.routes;else if(command==='labs'||command==='lab')options=['open','projects'];else if(['cd','ls','cat','tree'].includes(command)){const slash=tail.lastIndexOf('/'),prefix=slash<0?'':tail.slice(0,slash+1);const dir=normalizePath(prefix||'.',term.cwd);options=fs.children(dir).map(c=>prefix+c);}else if(command==='window')options=['new','next','previous'];else if(command==='split')options=['h','v'];else if(command==='theme')options=['dark','light','system'];options=options.filter(v=>v.startsWith(tail)).map(v=>raw.slice(0,raw.length-tail.length)+v);}
    const unique=[...new Set(options)];if(unique.length===1){event.preventDefault();term.input.value=unique[0]!+(unique[0]!.endsWith('/')?'':' ');resizeInput(term);}else if(unique.length>1){print(term,unique.slice(0,16).join('  '));}
  }
  function renderLayout(layout:Layout):HTMLElement{
    if(layout.type==='leaf')return panes.get(layout.id)!.element;
    const group=document.createElement('div');group.className=`split-layout axis-${layout.axis}`;
    const first=document.createElement('div'),second=document.createElement('div');first.className=second.className='layout-child';
    const divider=document.createElement('div');divider.className='pane-divider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-label',`Resize ${layout.axis==='h'?'left and right':'top and bottom'} panes`);divider.setAttribute('aria-orientation',layout.axis==='h'?'vertical':'horizontal');divider.setAttribute('aria-valuemin','20');divider.setAttribute('aria-valuemax','80');
    const apply=()=>{first.style.flex=`0 0 calc(${layout.ratio*100}% - 3.5px)`;second.style.flex='1 1 0';divider.setAttribute('aria-valuenow',String(Math.round(layout.ratio*100)));};apply();
    divider.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key)){event.preventDefault();layout.ratio=Math.max(.2,Math.min(.8,layout.ratio+(['ArrowLeft','ArrowUp'].includes(event.key)?-.05:.05)));apply();}},{signal});
    divider.addEventListener('pointerdown',event=>{event.preventDefault();divider.setPointerCapture(event.pointerId);},{signal});
    divider.addEventListener('pointermove',event=>{if(!divider.hasPointerCapture(event.pointerId))return;const bounds=group.getBoundingClientRect();layout.ratio=Math.max(.2,Math.min(.8,layout.axis==='h'?(event.clientX-bounds.left)/bounds.width:(event.clientY-bounds.top)/bounds.height));apply();},{signal});
    divider.addEventListener('pointerup',event=>{if(divider.hasPointerCapture(event.pointerId))divider.releasePointerCapture(event.pointerId);},{signal});
    first.append(renderLayout(layout.first));second.append(renderLayout(layout.second));group.append(first,divider,second);return group;
  }
  function redraw(){const w=currentWindow();w.host.replaceChildren(renderLayout(w.layout));sync();}
  function replaceLeaf(tree:Layout,id:number,replacement:Layout):Layout {if(tree.type==='leaf')return tree.id===id?replacement:tree;tree.first=replaceLeaf(tree.first,id,replacement);tree.second=replaceLeaf(tree.second,id,replacement);return tree;}
  function split(id:number,axis:'h'|'v',next?:Pane,ratio=.5){const w=currentWindow();if(paneIds(w.layout).length>=4){announce('Four panes per window.');if(panes.get(id)?.kind==='terminal')print(panes.get(id) as Term,'pane limit: four per window');return false;}const pane=next??termPane();w.layout=replaceLeaf(w.layout,id,{type:'split',axis,ratio,first:{type:'leaf',id},second:{type:'leaf',id:pane.id}});w.zoom=undefined;redraw();focusPane(pane.id);return true;}
  function removeLeaf(tree:Layout,id:number):Layout|undefined {if(tree.type==='leaf')return tree.id===id?undefined:tree;const a=removeLeaf(tree.first,id),b=removeLeaf(tree.second,id);if(!a)return b;if(!b)return a;return {...tree,first:a,second:b};}
  function closePane(id=currentWindow().active){const w=currentWindow();const pane=panes.get(id);if(!pane)return;if(pane.kind==='terminal'){pane.backend?.close();pane.boot?.dispose();pane.stop?.();pane.cleanup?.();}else pane.browser.dispose();pane.element.remove();panes.delete(id);const layout=removeLeaf(w.layout,id);w.layout=layout??{type:'leaf',id:termPane().id};w.active=paneIds(w.layout)[0]!;w.zoom=undefined;if(!paneIds(w.layout).some(id=>panes.get(id)?.kind==='browser'))w.name='terminal';redraw();focusPane(w.active);}
  function zoom(){const w=currentWindow();w.zoom=w.zoom?undefined:w.active;sync();}
  function newWindow(intro=false){if(windows.length>=4){const term=activeTerminal();if(term)print(term,'window limit: four per session');return;}const term=termPane(intro),host=document.createElement('div');host.className='workspace-window';const id=++windowId;windows.push({id,name:'terminal',host,active:term.id,layout:{type:'leaf',id:term.id}});hosts.append(host);current=windows.length-1;redraw();if(!intro)focusPane(term.id);}
  function browserRoute(raw:string){try{const url=new URL(raw,location.origin);return url.origin===location.origin&&routes.has(url.pathname)?url.pathname+url.search+url.hash:undefined;}catch{return undefined;}}
  async function openBrowser(term:Term,route:string){
    const valid=browserRoute(route);if(!valid){print(term,'browser: unsupported site route. Try /projects/ or /writing/.');return;}
    const w=currentWindow();const existing=paneIds(w.layout).map(id=>panes.get(id)).find((p):p is Browser=>p?.kind==='browser');
    if(existing){focusPane(existing.id);if(existing.browser.url!==valid)await existing.browser.navigate(valid);return;}
    if(paneIds(w.layout).length>=4){print(term,'pane limit: close a pane before opening a browser');return;}
    const id=++paneId,browser=new PageBrowser(routes,{focus:()=>focusPane(id,false),close:()=>closePane(id),zoom:()=>{focusPane(id,false);zoom();},changed:url=>{w.name=url.split('/')[1]||'terminal';sync();}},signal);
    const pane:Browser={kind:'browser',id,element:browser.element,browser};pane.element.dataset.paneId=String(id);panes.set(id,pane);split(term.id,'h',pane,.34);await browser.navigate(valid);
  }
  function mainHelp(term:Term,all=false){
    const list=document.createElement('div');list.className='help-list';const entries=all?commandRegistry:commandRegistry.filter(c=>c.group==='primary');
    for(const item of entries){list.append(button(item.name,()=>{void run(term,item.name);}),Object.assign(document.createElement('span'),{textContent:all?`[${item.group}] ${item.description}`:item.description}));}append(term,list);
    if(!all)print(term,'help --all   more commands\nhelp <name>  command details');
  }
  function submit(term:Term){if(term.backend?.state==='connecting')return;term.boot?.skip();const raw=term.input.value.trim();if(!raw)return;term.stop?.();term.stop=undefined;term.history.push(raw);if(term.history.length>200)term.history.shift();term.cursor=term.history.length;term.draft='';term.input.value='';resizeInput(term);
    const echo=document.createElement('pre');echo.className='command-echo';echo.textContent=`visitor@bendavis:${term.cwd==='/'?'~':'~'+term.cwd}$ ${raw}`;let remoteCandidate=false;try{const name=parseCommand(raw)[0]?.toLowerCase()??'';remoteCandidate=!!config.backendEnabled&&!permittedCommands.has(name==='?'?'help':name==='lab'?'labs':name);}catch{}if(!remoteCandidate)append(term,echo);void run(term,raw);
  }
  async function labs(term:Term,args:string[]){
    print(term,builderCopy.labs);link(term,'Open Labs ↗',config.labs.baseUrl);
    if(args[0]==='open'&&!args[1])return;
    if(!config.labs.feedUrl){print(term,'No published Labs data feed is configured.');return;}
    const abort=new AbortController();const cancel=()=>abort.abort();term.stop=cancel;
    try{const {data,cached}=await provider.load(abort.signal);if(abort.signal.aborted||!panes.has(term.id))return;print(term,`Published projects · updated ${data.updatedAt}${cached?' · cached (up to 60 seconds)':''}`);if(args[0]==='open'&&args[1]){const p=data.projects.find(p=>p.slug===args[1]);if(p){print(term,`${p.title}\n${p.summary}`);link(term,'Open in Labs ↗',p.url);}else print(term,'labs: no published item with that slug');}else if(!args[0]||args[0]==='projects'){for(const p of data.projects){print(term,`${p.slug}  ${p.title}\n${p.summary}`);link(term,'Open in Labs ↗',p.url);}if(!data.projects.length)print(term,'No project records published.');}else print(term,'labs: use labs projects or labs open <slug>');}catch{if(!abort.signal.aborted)print(term,'Labs data is unavailable right now. The Labs link remains available.');}finally{if(term.stop===cancel)term.stop=undefined;}
  }
  async function run(term:Term,raw:string){
    term.boot?.skip();term.stop?.();term.stop=undefined;
    let tokens:string[];try{tokens=parseCommand(raw);}catch{print(term,'syntax error: unclosed quote');return;}const name=tokens[0]?.toLowerCase()??'',args=tokens.slice(1),arg=args.join(' ');
    const canonical=name==='?'?'help':name==='lab'?'labs':name;
    if(!permittedCommands.has(canonical)){if(config.backendEnabled)await connectBackend(term,raw);else print(term,`${name}: command not found. Type ?`);return;}
    try {
    if(localCommands.handles(name)){
      const result=localCommands.execute(name,args,{cwd:term.cwd,history:term.history,filesystem:fs,elapsedMs:performance.now()-startedAt});
      if(result.cwd!==undefined){term.cwd=result.cwd;prompt(term);}if(result.text!==undefined)print(term,result.text);announce(`${name} finished`);return;
    }
    switch(name){
      case '?':case 'help':case 'commands':if(arg&&arg!=='--all'){const item=commandRegistry.find(c=>c.name===arg);print(term,item?`${item.usage}\n${item.description}`:`help: unknown command: ${arg}`);}else mainHelp(term,arg==='--all');break;
      case 'man':{const item=commandRegistry.find(c=>c.name===arg);print(term,item?`${item.usage}\n\n${item.description}${item.group==='pane/window'?'\nCtrl+B then %, ", arrows, c, n/p, z. Pane controls are also in the status line.':''}`:'usage: man <command>');break;}
      case 'about':print(term,builderCopy.about);break;
      case 'neofetch':profile(term);break;
      case 'projects':print(term,builderCopy.projects);await openBrowser(term,'/projects/');break;
      case 'writing':print(term,builderCopy.writing);await openBrowser(term,config.writingRoute);break;
      case 'contact':print(term,builderCopy.contact);await openBrowser(term,'/contact/');break;
      case 'browser':await openBrowser(term,arg);break;
      case 'open':{if(['projects','writing','contact'].includes(arg)){await openBrowser(term,`/${arg}/`);break;}const matches=config.entries.filter(e=>e.slug===arg||e.slug.split('/').slice(1).join('/')===arg);const chosen=config.entries.find(e=>e.slug===arg)??matches.find(e=>e.kind==='Projects')??(matches.length===1?matches[0]:undefined);if(chosen)await openBrowser(term,chosen.url);else print(term,'open: use a known collection/slug (ls ~/projects/ or ls ~/writing/)');break;}
      case 'labs':case 'lab':await labs(term,args);break;
      case 'page':{const pane=paneIds(currentWindow().layout).map(id=>panes.get(id)).find((p):p is Browser=>p?.kind==='browser');location.assign(pane?.browser.url??'/builder/page/');break;}
      case 'home':location.assign('/');break;
      case 'clear':term.output.replaceChildren();break;
      case 'reset':term.boot?.dispose();term.output.replaceChildren();term.history=[];term.cursor=0;term.draft='';term.cwd='/';term.input.value='';resizeInput(term);prompt(term);startBoot(term,true);return;
      case 'shell':if(arg==='local'){term.backend?.close();}else await connectBackend(term);break;
      case 'boot':startBoot(term,true);return;
      case 'visitor':await showVisitor(term);return;
      case 'split':split(term.id,args[0]==='v'?'v':'h');break;
      case 'focus':{const ids=paneIds(currentWindow().layout);if(args[0]==='previous')cyclePane(-1);else if(/^\d+$/.test(args[0]??'')){const id=ids[Number(args[0])-1];if(id)focusPane(id);else print(term,'focus: pane number not found');}else cyclePane(1);break;}
      case 'resize':{let found:Split|undefined;function walk(tree:Layout){if(tree.type==='split'){if(paneIds(tree).includes(term.id))found=tree;walk(tree.first);walk(tree.second);}}walk(currentWindow().layout);const n=Number(args[0]);if(found&&n>=20&&n<=80){found.ratio=n/100;redraw();focusPane(term.id);}else print(term,'usage: resize <20..80> (after a split)');break;}
      case 'close':closePane(term.id);break;
      case 'zoom':focusPane(term.id,false);zoom();break;
      case 'window':if(args[0]==='new')newWindow();else if(args[0]==='previous')switchWindow(current-1);else if(args[0]==='next'||!arg)switchWindow(current+1);else if(Number(arg)>=1&&Number(arg)<=windows.length)switchWindow(Number(arg)-1);else print(term,'usage: window new | next | previous | number');break;
      case 'theme':{const t=args[0];if(t&&['dark','light','system'].includes(t)){try{localStorage.setItem('built-signal-theme',t);}catch{}document.documentElement.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark'):t;print(term,`appearance: ${t}`);}else print(term,'usage: theme dark | light | system');break;}
      case 'matrix':{if(matchMedia('(prefers-reduced-motion:reduce)').matches){print(term,'0101  BUILD / LEARN / REPEAT  1010');break;}const pre=document.createElement('pre');pre.setAttribute('aria-hidden','true');append(term,pre);let count=0;const draw=()=>{pre.textContent=Array.from({length:5},()=>Array.from({length:Math.min(50,Math.floor(term.element.clientWidth/9))},()=>Math.random()>.5?'1':'0').join('')).join('\n');if(++count>=16)stop();};const timer=setInterval(draw,90);const stop=()=>{clearInterval(timer);if(term.stop===stop)term.stop=undefined;pre.remove();};term.stop=stop;draw();break;}
      default:if(config.backendEnabled)await connectBackend(term,raw);else print(term,`${name}: command not found. Type ?`);
    }}catch{if(panes.has(term.id))print(term,`${name}: request could not finish. Type ?`);}if(panes.has(term.id))announce(`${name} finished`);
  }
  root.querySelectorAll<HTMLElement>('[data-tool]').forEach(control=>control.addEventListener('click',()=>{const action=control.dataset.tool;const term=activeTerminal();term?.boot?.skip();if(action==='focus')cyclePane(1);else if(action==='zoom')zoom();else if(action==='close')closePane();else if(action==='window-new')newWindow();else if(action==='window-next')switchWindow(current+1);else if(action==='split-h'||action==='split-v')split(currentWindow().active,action==='split-h'?'h':'v');else if(action==='theme'){const t=document.documentElement.dataset.theme==='light'?'dark':'light';if(term)void run(term,`theme ${t}`);}else if(term){void run(term,'?');focusPane(term.id);}root.querySelector<HTMLDetailsElement>('details[open]')?.removeAttribute('open');},{signal}));
  const media=matchMedia('(prefers-color-scheme:light)');media.addEventListener('change',()=>{try{if(localStorage.getItem('built-signal-theme')==='system')document.documentElement.dataset.theme=media.matches?'light':'dark';}catch{}},{signal});
  async function connectBackend(term:Term,pending=''){
    if(!config.backendEnabled){print(term,'Emulated shell unavailable. Local commands remain ready.');return;}
    if(term.backend&&['connecting','connected'].includes(term.backend.state)){if(pending)term.input.value=pending;return;}
    term.boot?.skip();
    const host=document.createElement('div');host.className='remote-terminal';host.hidden=true;
    const controls=document.createElement('div');controls.className='backend-controls';
    const state=document.createElement('span');state.textContent='local';
    const notice=document.createElement('p');notice.className='backend-notice';notice.textContent='Interactive demo. Submitted commands are logged; please do not enter passwords or secrets.';
    controls.append(state,button('Use local terminal',()=>{term.backend?.close();term.input.focus({preventScroll:true});}));term.output.append(controls,notice,host);
    const localForm=term.input.closest('form')!;
    const actions=new Set(['projects','writing','contact','labs','page','home','open','split','focus','window','zoom','close','boot','visitor','clear','reset']);
    term.backend=createBackend({host,signal,
      handoff:()=>!term.input.value&&!signal.aborted&&!document.hidden&&currentWindow().active===term.id,
      state(value,ownedFocus){state.textContent=value;localForm.hidden=value==='connected';notice.hidden=!['connecting','connected'].includes(value);if(value==='connected'){term.element.scrollTop+=controls.getBoundingClientRect().top-term.element.getBoundingClientRect().top-12;}if(value==='closed'||value==='busy/unavailable'){host.hidden=true;if(ownedFocus&&!signal.aborted&&currentWindow().active===term.id)term.input.focus({preventScroll:true});}},
      restore(value){term.input.value=value+(term.input.value?'\n'+term.input.value:'');resizeInput(term);},
      async action(action){if(!actions.has(action.name)||action.args.length>2||action.args.some(a=>!/^[a-zA-Z0-9_/?-]{1,120}$/.test(a)))throw Error('Invalid application event');
        if(action.name==='labs'){
          if(action.args[0]==='open'&&!action.args[1])return config.labs.baseUrl;
          try{const result=await provider.load(AbortSignal.timeout(650));const header=[builderCopy.labs,config.labs.baseUrl,`Source updated: ${result.data.updatedAt}${result.cached?' (cached)':''}`];
            if(action.args[0]==='open'&&action.args[1]){const item=result.data.projects.find(p=>p.slug===action.args[1]);return item?[...header,item.title,item.summary,item.url].join('\n'):'No published Labs record with that slug.';}
            return [...header,...result.data.projects.map(p=>p.title+' / '+p.url)].join('\n');
          }catch{return [builderCopy.labs,config.labs.baseUrl,'Published Labs data unavailable. Open Labs remains available.'].join('\n');}
        }
        if(action.name==='visitor'){const data=await visitorClient.load(true);return connectionLines(data).join('\n');}
        if(action.name==='clear'){return '';}
        if(action.name==='reset'||action.name==='boot'){term.backend?.close();await run(term,action.name);return '';}
        if(action.name==='open'&&!['projects','writing',...config.entries.map(e=>e.slug)].includes(action.args[0]??''))throw Error('Unknown document');
        await run(term,[action.name,...action.args].join(' '));return '';
      },shortcut(command){void run(term,command);},
    });
    await term.backend.connect(pending);
  }
  function startBoot(term:Term,replay=false){
    term.boot?.dispose();
    if(!replay&&bootCompleted()){profile(term);return;}
    if(replay)void visitorClient.load(true);
    term.boot=createBoot({output:term.output,input:term.input,viewport:term.element,checks,visitor:visitorClient.snapshot,cancelVisitor:visitorClient.cancel,
      ready(follow){if(panes.get(term.id)!==term)return;profile(term,follow);announce('Builder ready.');},
      changed(state){term.element.dataset.bootState=state;if(windows.length&&currentWindow().active===term.id)root.dataset.bootState=state;if(state==='ready'||state==='skipped')root.classList.remove('arriving');if(windows.length)sync();},
      signal,reduced:reduced.matches});
    term.boot.start();if(term.interacted&&!replay)term.boot.skip();
  }
  async function showVisitor(term:Term){
    let cancelled=false;const cancel=()=>{cancelled=true;visitorClient.cancel();};term.stop=cancel;
    const data=await visitorClient.load(true);
    if(cancelled||signal.aborted||panes.get(term.id)!==term)return;
    // Explicit command output never scrolls away from a draft or moves focus.
    const pre=document.createElement('pre');pre.textContent=connectionLines(data).join('\n');term.output.append(pre);
    while(term.output.childElementCount>400)term.output.firstElementChild?.remove();
    if(term.stop===cancel)term.stop=undefined;announce('Connection information ready.');
  }
  root.querySelector('[data-skip-boot]')!.addEventListener('click',()=>{const term=activeTerminal();term?.boot?.skip();term?.input.focus({preventScroll:true});if(term)term.element.scrollTop=term.element.scrollHeight;},{signal});
  let initialStarted=false;
  function arrive(){
    if(initialStarted)return;initialStarted=true;delete root.dataset.entranceRevealed;
    if(!bootCompleted()&&!reduced.matches)root.classList.add('arriving');
    const term=activeTerminal();if(term){const focused=document.activeElement;if(!focused||focused===document.body||focused.id==='main'||focused===term.input)term.input.focus({preventScroll:true});startBoot(term);}
  }
  document.addEventListener('entrance:revealed',arrive,{signal,once:true});hosts.addEventListener('animationend',()=>root.classList.remove('arriving'),{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const pane of panes.values())if(pane.kind==='terminal'){pane.boot?.skip();pane.stop?.();}},{signal});
  reduced.addEventListener('change',()=>{if(reduced.matches){root.classList.remove('arriving');for(const pane of panes.values())if(pane.kind==='terminal')pane.boot?.skip();}},{signal});
  signal.addEventListener('abort',()=>{provider.dispose();for(const pane of panes.values()){if(pane.kind==='terminal'){pane.backend?.close();pane.boot?.dispose();pane.stop?.();}else pane.browser.dispose();}},{once:true});
  try{newWindow(false);hosts.hidden=false;root.querySelector<HTMLElement>('.session-bar')!.hidden=false;root.querySelector<HTMLElement>('.terminal-fallback')!.hidden=true;if(root.dataset.entranceRevealed==='true'||!document.querySelector('[data-entrance]'))arrive();}
  catch{life.abort();hosts.hidden=true;root.querySelector<HTMLElement>('.session-bar')!.hidden=true;root.querySelector<HTMLElement>('.terminal-fallback')!.hidden=false;}
}
initialize();document.addEventListener('astro:page-load',initialize);document.addEventListener('astro:before-swap',()=>lifecycle?.abort());window.addEventListener('pagehide',()=>lifecycle?.abort());window.addEventListener('pageshow',event=>{if(event.persisted)initialize();});
