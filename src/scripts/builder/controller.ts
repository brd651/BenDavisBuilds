import { createLabsProvider, safeText } from '../../lib/builder/labs';
type Entry = {slug:string;title:string;summary:string;url:string;kind:string;sample:boolean};
let active: AbortController | undefined;
let activeRoot: HTMLElement | null = null;
function initialize() {
  const root=document.querySelector<HTMLElement>('[data-builder]');
  if(root && activeRoot===root && active && !active.signal.aborted)return;
  active?.abort(); activeRoot=root; if(!root)return;
  const lifecycle=new AbortController();active=lifecycle;const {signal}=lifecycle;
  const config=JSON.parse(root.querySelector('[data-builder-config]')!.textContent!) as {entries:Entry[];labs:{baseUrl:string;feedUrl:string}};
  const provider=createLabsProvider(config.labs);
  const terminal=root.querySelector<HTMLElement>('.terminal')!, output=root.querySelector<HTMLElement>('[data-output]')!, input=root.querySelector<HTMLInputElement>('input')!, dialog=root.querySelector<HTMLDialogElement>('dialog')!;
  const status=root.querySelector<HTMLElement>('[data-command-status]')!;
  const commands=['help','neofetch','whoami','projects','open','writing','contact','labs','page','clear','home'];
  const history:string[]=[];let cursor=0,busy=false,docRequest:AbortController|undefined;
  const text=(value:string)=>{const p=document.createElement('p');p.textContent=safeText(value);output.append(p);};
  const link=(label:string,url:string)=>{const a=document.createElement('a');a.textContent=safeText(label);a.href=url;a.className='output-link';if(new URL(url,location.href).origin!==location.origin){a.target='_blank';a.rel='noopener noreferrer';}output.append(a);};
  const showEntries=(items:Entry[])=>{for(const item of items){const b=document.createElement('button');b.className='output-link';b.type='button';b.textContent=`${item.title}${item.sample?' [demonstration]':''} → open ${item.slug}`;b.addEventListener('click',()=>{void run(`open ${item.slug}`);},{signal});output.append(b);}if(!items.length)text('No published items in this collection.');};
  function profile(){text('BEN DAVIS\nI lead teams. I still build.\n\nSolutions engineering / architecture / cybersecurity / AI security\nExplore published projects and writing. Sample material is labeled.');link('About Ben','/about/');link('Building overview','/building/');}
  function normalView(){terminal.hidden=true;root!.querySelector<HTMLElement>('[data-page-content]')!.hidden=false;}
  if(new URLSearchParams(location.search).get('view')==='page') {normalView();const toggle=root.querySelector<HTMLAnchorElement>('[data-page-view]')!;toggle.href='/builder/';toggle.textContent='Open terminal';return;}
  terminal.hidden=false;root.querySelector<HTMLElement>('[data-page-content]')!.hidden=true;
  // Reconstruct a restricted document tree, never inject fetched HTML or execute it.
  function safeDocument(source:Element, target:Element, base:string) {
    const allowed=new Set(['P','DIV','SECTION','ARTICLE','HEADER','FOOTER','H1','H2','H3','H4','H5','H6','UL','OL','LI','STRONG','EM','B','I','BLOCKQUOTE','PRE','CODE','BR','HR','SPAN','A','TABLE','THEAD','TBODY','TR','TH','TD','FIGURE','FIGCAPTION','IMG','DETAILS','SUMMARY']);
    for(const child of source.childNodes){
      if(child.nodeType===Node.TEXT_NODE){target.append(document.createTextNode(child.textContent??''));continue;}
      if(!(child instanceof Element)||!allowed.has(child.tagName))continue;
      const el=document.createElement(child.tagName.toLowerCase());
      if(child.tagName==='A' || child.tagName==='IMG') {
        const attr=child.tagName==='A'?'href':'src', raw=child.getAttribute(attr);
        if(raw){const url=new URL(raw,new URL(base,location.origin));if(url.origin===location.origin&&['http:','https:'].includes(url.protocol))el.setAttribute(attr,url.href);}
        if(child.tagName==='IMG'){el.setAttribute('alt',child.getAttribute('alt')??'');for(const a of ['width','height'])if(/^\d+$/.test(child.getAttribute(a)??''))el.setAttribute(a,child.getAttribute(a)!);}
      }
      safeDocument(child,el,base);target.append(el);
    }
  }
  async function openDocument(entry:Entry){
    docRequest?.abort();docRequest=new AbortController();const request=docRequest;
    const body=root!.querySelector<HTMLElement>('[data-document-content]')!;body.replaceChildren();const heading=document.createElement('h2');heading.id='document-title';heading.textContent=entry.title;body.append(heading);
    const canonical=root!.querySelector<HTMLAnchorElement>('[data-document-link]')!;canonical.href=entry.url;canonical.textContent='Open as page ↗';
    dialog.showModal();const timer=setTimeout(()=>request.abort(),5000);
    try{const response=await fetch(entry.url,{signal:request.signal});if(!response.ok)throw new Error();const parsed=new DOMParser().parseFromString(await response.text(),'text/html');const article=parsed.querySelector('main article')??parsed.querySelector('main');if(!article)throw new Error();if(!request.signal.aborted)safeDocument(article,body,entry.url);}catch{if(dialog.open&&docRequest===request){const p=document.createElement('p');p.textContent='Document preview unavailable. Open as page to continue reading.';body.append(p);}}finally{clearTimeout(timer);}
  }
  async function labs(args:string[]){
    link('Open Labs ↗',config.labs.baseUrl);
    if(args[0]==='open'&&!args[1]){text('Use the Open Labs link above.');return;}
    if(!config.labs.feedUrl){text('Labs published data feed is not configured. No live connection or status is claimed.');return;}
    try{const result=await provider.load(signal);text(`Published projects · source updated ${result.data.updatedAt}${result.cached?' · cached (up to 60 seconds)':''}`);
      if(args[0]==='open'&&args[1]){const item=result.data.projects.find(p=>p.slug===args[1]);if(!item){text('No published project with that slug.');return;}text(`${item.title}\n${item.summary}`);link('Open in Labs ↗',item.url);return;}
      if(args[0]&&!['projects'].includes(args[0])){text('Available: labs, labs open, labs projects, labs open <slug>.');return;}
      for(const item of result.data.projects){text(`${item.slug} · ${item.title}\n${item.summary}`);link('Open in Labs ↗',item.url);}
      if(!result.data.projects.length)text('The published feed contains no project records.');
    }catch{if(!signal.aborted)text('Labs data is unavailable right now. This does not indicate that Labs is offline. The Open Labs link remains available.');}
  }
  async function run(raw:string){
    const value=raw.trim();if(!value||busy)return;busy=true;
    const echo=document.createElement('p');echo.className='command-echo';echo.textContent=`ben@builds › ${safeText(value)}`;output.append(echo);
    const [command,...args]=value.split(/\s+/);const name=command!.toLowerCase();
    try{
      switch(name){
        case 'help':text('help · neofetch · whoami · projects · writing\nopen <collection/slug> · contact · labs (or lab)\nlabs open · labs projects · labs open <slug>\npage · clear · home\n\nTab lists/completes commands. Arrow keys recall this session.\nOnly published content is available. No shell commands execute.');break;
        case 'neofetch':case 'whoami':profile();break;
        case 'projects':showEntries(config.entries.filter(e=>e.kind==='Projects'));link('All projects','/projects/');break;
        case 'writing':showEntries(config.entries.filter(e=>e.kind!=='Projects'));link('All writing','/writing/');break;
        case 'open':{const matches=config.entries.filter(e=>e.slug===args.join(' ')||e.slug.split('/').slice(1).join('/')===args.join(' '));if(matches.length===1)await openDocument(matches[0]!);else{text('Use an exact collection/slug from projects or writing.');showEntries(matches.length?matches:config.entries);}break;}
        case 'contact':link('Contact Ben','/contact/');break;
        case 'lab':case 'labs':await labs(args);break;
        case 'page':location.assign('/builder/?view=page');break;
        case 'home':location.assign('/');break;
        case 'clear':output.replaceChildren();break;
        default:{const suggestion=commands.filter(c=>c.startsWith(name.slice(0,2)));text(`Unknown command: ${name}. ${suggestion.length?`Try ${suggestion.join(' or ')}.`:'Type help for available commands.'}`);}
      }
    }catch{text('That request could not finish. Use View as page to continue.');}
    finally{busy=false;status.textContent=`${name} finished.`;root!.querySelector('.terminal-scroll')!.scrollTop=output.scrollHeight;}
  }
  root.querySelector('form')!.addEventListener('submit',event=>{event.preventDefault();if(busy)return;const value=input.value.trim();if(!value)return;history.push(value);cursor=history.length;input.value='';void run(value);},{signal});
  input.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(event.key==='ArrowUp'?-1:1)));input.value=history[cursor]??'';}
    if(event.key==='Tab'&&!event.shiftKey){const matches=[...commands,...config.entries.map(e=>`open ${e.slug}`),'labs projects','labs open'].filter(c=>c.startsWith(input.value));if(matches.length===1){event.preventDefault();input.value=matches[0]!+' ';}else if(matches.length>1){text(`Completions: ${matches.join(' · ')}`);}}
  },{signal});
  root.querySelectorAll<HTMLButtonElement>('[data-command]').forEach(button=>button.addEventListener('click',()=>{void run(button.dataset.command!);input.focus();},{signal}));
  root.querySelector('[data-close]')!.addEventListener('click',()=>dialog.close(),{signal});
  dialog.addEventListener('close',()=>{docRequest?.abort();input.focus();},{signal});
  root.querySelector('[data-maximize]')!.addEventListener('click',event=>{const expanded=dialog.classList.toggle('expanded');(event.currentTarget as HTMLElement).setAttribute('aria-pressed',String(expanded));},{signal});
  const arrive=()=>{delete root.dataset.entranceRevealed;root.classList.add('arriving');input.focus({preventScroll:true});};
  terminal.addEventListener('animationend',()=>root.classList.remove('arriving'),{signal});
  document.addEventListener('entrance:revealed',arrive,{signal,once:true});
  if(root.dataset.entranceRevealed==='true')arrive();
  output.replaceChildren();profile();text('Type help or choose a starter command.');
  signal.addEventListener('abort',()=>{provider.dispose();docRequest?.abort();if(dialog.open)dialog.close();},{once:true});
}
initialize();document.addEventListener('astro:page-load',initialize);document.addEventListener('astro:before-swap',()=>active?.abort());window.addEventListener('pagehide',()=>active?.abort());window.addEventListener('pageshow',event=>{if(event.persisted)initialize();});
