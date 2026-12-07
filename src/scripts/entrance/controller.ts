import { navigate } from 'astro:transitions/client';
import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { entranceSettings as settings } from './settings';
import type { createEntranceScene, EntranceKind } from './scene';

type SceneController = Awaited<ReturnType<typeof createEntranceScene>>;
let active: { destroy(): void } | undefined;

function initialize() {
  const element = document.querySelector<HTMLElement>('[data-entrance]');
  if(!element || element.dataset.initialized==='true') return;
  const root: HTMLElement = element;
  active?.destroy(); root.dataset.initialized='true';
  const host=root.querySelector<HTMLElement>('.entrance-canvas')!;
  const control=root.querySelector<HTMLButtonElement>('.entrance-motion')!;
  const status=root.querySelector<HTMLElement>('[data-entrance-status]')!;
  const abort=new AbortController(); const {signal}=abort;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let disabled=false;
  try { disabled=localStorage.getItem('built-signal-entrance-motion')==='off'; } catch { /* Static links do not depend on storage. */ }
  let scene:SceneController|undefined,frame=0,last=0,visible=true,destroyed=false;
  let state:'idle'|'preparing'|'animating'='idle';
  let target:EntranceKind|undefined,url='',animationStarted:number|undefined,timer=0;
  let overlay:HTMLElement|undefined;
  const enabled=()=>!disabled&&!reduced.matches;
  const mediaMotion=()=>{scene?.motion(enabled());control.textContent=enabled()?'Motion on':'Motion off';control.setAttribute('aria-pressed',String(enabled()));control.setAttribute('aria-label','Entrance motion');control.disabled=reduced.matches;control.title=reduced.matches?'Motion is off to respect your system preference':enabled()?'Turn entrance motion off':'Turn entrance motion on';root.querySelectorAll('[data-path]').forEach(link=>link.toggleAttribute('data-astro-reload',!scene||!enabled()));wake();};
  function finish() {
    const destination=document.querySelector<HTMLElement>('main');
    destroy();
    const builder=document.querySelector<HTMLElement>('[data-builder]');
    if(builder)builder.dataset.entranceRevealed='true';
    document.dispatchEvent(new CustomEvent('entrance:revealed'));
    // Focus once the destination can paint after the overlay/context is removed.
    requestAnimationFrame(()=>{if(destination?.isConnected&&!document.querySelector('[data-builder]'))destination.focus({preventScroll:true});});
  }
  function fallback() { const destination=url; destroy(); if(destination) location.assign(destination); }
  function tick(now:number) {
    frame=0;
    if(destroyed||!scene||(!visible&&state==='idle')||document.hidden)return;
    if(last && now-last < 1000/settings.desktopFps){frame=requestAnimationFrame(tick);return;}
    const delta=last?Math.min(.05,(now-last)/1000):1/60;last=now;
    if(state==='animating'&&target) {
      const duration=target==='leadership'?settings.leadershipDuration:settings.buildingDuration;
      // Anchor time to the first actual frame, not DOM swap or navigation.
      // Then retain real duration even when a software GPU presents slowly.
      animationStarted ??= now;
      const progress=Math.min(1,(now-animationStarted)/duration);
      root.dataset.transitionProgress=progress.toFixed(3);
      scene.transition(target,progress);
      // HTML exits before moving geometry; the real destination is already underneath.
      for(const el of root.querySelectorAll<HTMLElement>('.entrance-intro,.entrance-paths,.entrance-bottom')) el.style.opacity=String(1-Math.min(1,progress*3.4));
      scene.render(now/1000,delta);
      if(progress===1){finish();return;}
      frame=requestAnimationFrame(tick);return;
    }
    if(scene.render(now/1000,delta)) frame=requestAnimationFrame(tick);
  }
  function wake(){ if(!destroyed&&!frame&&visible&&!document.hidden){last=0;frame=requestAnimationFrame(tick);} }
  function destroy() {
    if(destroyed)return;destroyed=true;abort.abort();cancelAnimationFrame(frame);clearTimeout(timer);
    resize.disconnect();intersection.disconnect();scene?.dispose();control.hidden=true;root.removeAttribute('aria-busy');
    overlay?.remove();
    delete root.dataset.ready;delete root.dataset.initialized;
    root.querySelectorAll('[data-path]').forEach(link=>link.setAttribute('data-astro-reload',''));
    root.style.removeProperty('background');
    if(active?.destroy===destroy)active=undefined;
  }
  active={destroy};
  const resize=new ResizeObserver(()=>{scene?.resize();wake();});resize.observe(host);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;if(!visible&&state==='idle'){cancelAnimationFrame(frame);frame=0;}else wake();});intersection.observe(root);
  root.addEventListener('pointermove',event=>{
    if(!enabled()||state!=='idle'||event.pointerType==='touch')return;
    const rect=root.getBoundingClientRect();scene?.pointer(((event.clientX-rect.left)/rect.width-.5)*2,((event.clientY-rect.top)/rect.height-.5)*-2);wake();
  },{signal});
  root.addEventListener('pointerleave',()=>{scene?.pointer(0,0);if(!root.contains(document.activeElement))scene?.hover(0);wake();},{signal});
  for(const link of root.querySelectorAll<HTMLAnchorElement>('[data-path]')) {
    const kind=link.dataset.path as EntranceKind;
    const hover=()=>{if(state==='idle'&&enabled()){scene?.hover(kind==='leadership'?1:-1);wake();}};
    link.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')hover();},{signal});
    link.addEventListener('focus',hover,{signal});
    link.addEventListener('blur',()=>{scene?.hover(0);wake();},{signal});
    link.addEventListener('pointerleave',()=>{if(document.activeElement!==link){scene?.hover(0);wake();}},{signal});
    link.addEventListener('click',event=>{
      // Never intercept modifier/middle/new-tab/download semantics or an unready enhancement.
      if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target==='_blank'||link.hasAttribute('download'))return;
      if(state!=='idle'){event.preventDefault();return;}
      if(!scene||!enabled())return;
      event.preventDefault();state='preparing';root.dataset.phase=state;target=kind;url=link.href;
      status.textContent=`Opening ${kind==='leadership'?'Leadership':'Building'}.`;
      root.setAttribute('aria-busy','true');
      timer=window.setTimeout(fallback,settings.navigationTimeout);
      void navigate(url).catch(fallback);
    },{signal});
  }
  control.addEventListener('click',()=>{
    disabled=!disabled;
    try{localStorage.setItem('built-signal-entrance-motion',disabled?'off':'on');}catch{}
    mediaMotion();if(state!=='idle'&&!enabled())fallback();
  },{signal});
  reduced.addEventListener('change',()=>{mediaMotion();if(state!=='idle'&&!enabled())fallback();},{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else wake();},{signal});
  host.addEventListener('webglcontextlost',event=>{event.preventDefault();if(state!=='idle')fallback();else destroy();},{signal});
  document.addEventListener('astro:before-swap',raw=>{
    const event=raw as TransitionBeforeSwapEvent;
    if(state!=='preparing'||event.to.href!==url){destroy();return;}
    const original=event.swap;
    const rect=root.getBoundingClientRect();
    event.swap=()=>{
      try {
        // Preserve the one live canvas/controller across Astro's real document swap.
        // Only its visual surface survives; the destination owns the actual document.
        // Freeze the outgoing surface before Astro replaces stylesheets (Vite
        // injects style elements rather than link tags in development). Its GPU
        // canvas and HTML must remain visible independently of either document.
        for(const el of [root,...root.querySelectorAll<HTMLElement>('*')]) {
          const computed=getComputedStyle(el);
          const css=Array.from(computed,property=>`${property}:${computed.getPropertyValue(property)};`).join('');
          el.style.cssText=css;
          el.style.setProperty('transition','none','important');
          el.style.setProperty('animation','none','important');
        }
        root.remove();original();
        // Skipping intentionally rejects ready in current Chromium. Consume that
        // promise before skipping; finished still controls our GPU handoff.
        void event.viewTransition?.ready.catch(()=>{});
        event.viewTransition?.skipTransition();
        overlay=document.createElement('div');overlay.setAttribute('aria-hidden','true');overlay.inert=true;
        Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'1000',overflow:'hidden',pointerEvents:'none'});
        Object.assign(root.style,{width:`${rect.width}px`,height:`${rect.height}px`,minHeight:`${rect.height}px`,maxHeight:'none',background:'transparent'});
        root.querySelector<HTMLElement>('.entrance-static')!.style.setProperty('display','none','important');
        host.style.opacity='1';
        overlay.append(root);document.body.append(overlay);
        visible=true;
        scene?.resize();
        // skipTransition() is asynchronous: begin only after its screenshot layer
        // is gone. Rejected native transition promises still permit our effect.
        const begin=()=>{
          if(destroyed)return;
          clearTimeout(timer);
          timer=window.setTimeout(fallback,settings.navigationTimeout);
          state='animating';root.dataset.phase=state;animationStarted=undefined;last=0;wake();
        };
        if(event.viewTransition) void event.viewTransition.finished.then(begin,begin);
        else begin();
      } catch { fallback(); }
    };
  },{signal});
  window.addEventListener('pagehide',destroy,{signal});
  mediaMotion();
  // All HTML and images are already usable while this separate GPU chunk loads.
  void import('./scene').then(async({createEntranceScene})=>{
    if(destroyed)return;
    const result=await createEntranceScene(host,[root.dataset.leadershipImage!,root.dataset.buildingImage!]);
    if(destroyed){result.dispose();return;}
    scene=result;root.dataset.ready='true';root.dataset.phase='idle';control.hidden=false;mediaMotion();wake();
  }).catch(()=>{destroy();root.dataset.fallback='true';});
}
initialize();
document.addEventListener('astro:page-load',initialize);
window.addEventListener('pageshow',initialize);
