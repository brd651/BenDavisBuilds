export type BrowserActions={focus():void;close():void;zoom():void;changed(url:string):void};
const tags=new Set('article section header footer main nav aside div span p h1 h2 h3 h4 h5 h6 a ul ol li dl dt dd pre code strong em b i small blockquote br hr figure figcaption img picture source table caption thead tbody tr th td details summary time svg g path rect circle ellipse line polyline polygon title desc text'.split(' '));
/** Trusted site output still passes through a restrictive DOM boundary. No scripts or frames. */
function copyPage(source:Element,target:Element,base:URL){
  for(const node of source.childNodes){
    if(node.nodeType===Node.TEXT_NODE){target.append(document.createTextNode(node.textContent??''));continue;}
    if(!(node instanceof Element))continue;
    const tag=node.localName;
    if(tag==='form') {const a=document.createElement('a');a.href=base.href;a.textContent='Open Contact as a page to send a message →';a.target='_blank';a.rel='noopener noreferrer';target.append(a);continue;}
    if(!tags.has(tag))continue;
    const el=node.namespaceURI==='http://www.w3.org/2000/svg'?document.createElementNS(node.namespaceURI,tag):document.createElement(tag);
    for(const attr of node.attributes){
      const key=attr.name,value=attr.value;
      if(['class','id','role','lang','dir','alt','width','height','datetime','open','scope','colspan','rowspan'].includes(key)||key.startsWith('aria-')||key.startsWith('data-astro-cid-'))el.setAttribute(key,value);
      if(key==='href'||key==='src') {try{const u=new URL(value,base);if(u.origin===location.origin&&['http:','https:'].includes(u.protocol))el.setAttribute(key,u.href);else if(key==='href'&&u.protocol==='https:'){el.setAttribute('href',u.href);el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');}}catch{}}
      if(key==='srcset'){const candidates=value.split(',').map(item=>item.trim().split(/\s+/));if(candidates.every(([url,descriptor])=>{try{return new URL(url!,base).origin===location.origin&&(!descriptor||/^\d+(w|x)$/.test(descriptor));}catch{return false;}}))el.setAttribute(key,value);}
      if(node.namespaceURI==='http://www.w3.org/2000/svg'&&['viewBox','d','fill','stroke','stroke-width','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','points','transform'].includes(key)&&!/[<>]|url\s*\(|javascript:/i.test(value))el.setAttribute(key,value);
    }
    copyPage(node,el,base);target.append(el);
  }
}
export class PageBrowser {
  readonly element=document.createElement('section');
  readonly content=document.createElement('div');
  readonly shadow=this.content.attachShadow({mode:'open'});
  readonly back=document.createElement('button');readonly forward=document.createElement('button');
  readonly address=document.createElement('span');readonly canonical=document.createElement('a');
  private history:{url:string;scroll:number}[]=[];private index=-1;private request?:AbortController;
  private disposed=false;
  get url(){return this.history[this.index]?.url??'/projects/';}
  constructor(private routes:Set<string>,private actions:BrowserActions,signal:AbortSignal){
    this.element.className='pane browser-pane';this.element.setAttribute('aria-label','Website browser pane');
    const controls=document.createElement('nav');controls.className='browser-controls';controls.setAttribute('aria-label','Browser pane controls');
    const button=(label:string,run:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',run,{signal});return b;};
    this.back=button('←',()=>{void this.go(-1);});this.back.setAttribute('aria-label','Browser Back');
    this.forward=button('→',()=>{void this.go(1);});this.forward.setAttribute('aria-label','Browser Forward');
    this.address.className='browser-location';this.address.setAttribute('aria-label','Browser location');
    this.canonical.textContent='Open as page ↗';this.canonical.target='_blank';this.canonical.rel='noopener noreferrer';
    const reload=button('↻',()=>{void this.render();});reload.setAttribute('aria-label','Reload document');
    const zoom=button('⤢',actions.zoom);zoom.setAttribute('aria-label','Zoom or restore browser pane');
    const focus=button('Focus',actions.focus);focus.setAttribute('aria-label','Focus browser pane');
    const close=button('×',actions.close);close.setAttribute('aria-label','Close browser pane');
    controls.append(this.back,this.forward,reload,this.address,focus,zoom,this.canonical,close);
    this.content.className='browser-document';this.content.tabIndex=0;this.content.setAttribute('aria-label','Page content');
    this.element.append(controls,this.content);this.element.addEventListener('focusin',actions.focus,{signal});
    this.element.addEventListener('pointerdown',actions.focus,{signal});
    this.shadow.addEventListener('click',event=>{
      const mouse=event as MouseEvent;if(mouse.button!==0||mouse.ctrlKey||mouse.metaKey||mouse.shiftKey||mouse.altKey)return;
      const anchor=(event.target as Element)?.closest('a');if(!anchor?.href)return;
      const u=new URL(anchor.href);if(anchor.target==='_blank')return;
      if(u.origin===location.origin&&this.routes.has(u.pathname)){
        event.preventDefault();if(u.pathname===new URL(this.url,location.origin).pathname&&u.hash)this.shadow.getElementById(decodeURIComponent(u.hash.slice(1)))?.scrollIntoView();else void this.navigate(u.pathname+u.search+u.hash);
      }else{anchor.target='_blank';anchor.rel='noopener noreferrer';}
    },{signal});
    signal.addEventListener('abort',()=>this.dispose(),{once:true});
  }
  supports(route:string){try{const u=new URL(route,location.origin);return u.origin===location.origin&&this.routes.has(u.pathname)&&!u.username&&!u.password;}catch{return false;}}
  async navigate(route:string){
    if(!this.supports(route))return false;
    if(this.index>=0)this.history[this.index]!.scroll=this.content.scrollTop;
    this.history=this.history.slice(0,this.index+1);this.history.push({url:route,scroll:0});this.index++;
    await this.render();return true;
  }
  private async go(delta:number){const next=this.index+delta;if(next<0||next>=this.history.length)return;this.history[this.index]!.scroll=this.content.scrollTop;this.index=next;await this.render();}
  private async render(){
    this.request?.abort();const request=new AbortController();this.request=request;
    const route=this.url;this.address.textContent=route;this.address.title=route;this.canonical.href=route;
    this.back.disabled=this.index<=0;this.forward.disabled=this.index>=this.history.length-1;
    this.actions.changed(route);const loading=document.createElement('p');loading.textContent='Loading…';this.shadow.replaceChildren(loading);
    const timeout=setTimeout(()=>request.abort(),5000);
    try {
      const response=await fetch(route,{signal:request.signal,redirect:'error'});if(!response.ok)throw new Error();
      const html=await response.text();if(html.length>2_000_000)throw new Error();
      const doc=new DOMParser().parseFromString(html,'text/html');const main=doc.querySelector('main');if(!main)throw new Error();
      if(this.disposed||request.signal.aborted)return;
      const fragment=document.createDocumentFragment();
      for(const sheet of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]')){const url=new URL(sheet.getAttribute('href')!,location.origin);if(url.origin===location.origin&&url.pathname.startsWith('/_astro/')){const link=document.createElement('link');link.rel='stylesheet';link.href=url.href;fragment.append(link);}}
      const style=document.createElement('style');style.textContent=':host{display:block;background:var(--bs-page);color:var(--bs-text);font-size:16px}*{box-sizing:border-box}main{width:calc(100% - 2rem)!important;max-width:1100px;margin:0 auto!important;padding:1.5rem 0!important}img,svg{max-width:100%;height:auto}pre{overflow:auto}a:focus-visible,summary:focus-visible{outline:2px solid var(--bs-focus);outline-offset:3px}main h1{font-size:clamp(2rem,4vw,3.8rem)}[hidden]{display:none!important}';fragment.append(style);
      const page=document.createElement('main');for(const a of main.attributes)if(a.name==='class'||a.name.startsWith('data-astro-cid-'))page.setAttribute(a.name,a.value);
      copyPage(main,page,new URL(route,location.origin));fragment.append(page);this.shadow.replaceChildren(fragment);this.content.scrollTop=this.history[this.index]!.scroll;
      const hash=new URL(route,location.origin).hash;if(hash)this.shadow.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    }catch{if(!this.disposed&&this.request===request){const p=document.createElement('p');p.textContent='This document could not be opened here. ';const a=document.createElement('a');a.textContent='Open as page ↗';a.href=route;a.target='_blank';a.rel='noopener noreferrer';p.append(a);this.shadow.replaceChildren(p);}}
    finally{clearTimeout(timeout);}
  }
  dispose(){this.disposed=true;this.request?.abort();}
}
