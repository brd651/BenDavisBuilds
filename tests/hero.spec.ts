import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Static CI preview has no Go API. Exercise the honest unavailable contract,
// while the Go httptest suite separately checks actual address extraction.
test.beforeEach(async({page})=>{await page.route('**/api/visitor-context.json',route=>route.fulfill({json:{ip:null,city:null,region:null,country:null,approximate:true,status:'unavailable'},headers:{'Cache-Control':'no-store'}}));});

async function ready(page: import('@playwright/test').Page) {
  await page.goto('/');
  await expect(page.locator('[data-entrance]')).toHaveAttribute('data-ready','true');
}
for(const path of ['leadership','building']) test(`GPU ${path} selection, real destination, return and cleanup`,async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await ready(page);await page.locator(`[data-path=${path}]`).hover();
  await page.locator(`[data-path=${path}]`).click();
  await expect(page).toHaveURL(path==='building'?'/builder/':`/${path}/`);
  await expect(page.locator('[data-entrance]')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator(path==='building'?'#builder-command':'main')).toBeFocused();
  if(path==='building'){await page.locator('#builder-command').fill('theme light');await page.locator('#builder-command').press('Enter');}
  else {await page.getByLabel('Appearance',{exact:true}).click();await page.getByRole('button',{name:'Light',exact:true}).click();}
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.goBack();
  await expect(page.locator('[data-entrance]')).toHaveAttribute('data-ready','true');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.locator(`[data-path=${path}]`).focus();await page.keyboard.press('Enter');
  await expect(page).toHaveURL(path==='building'?'/builder/':`/${path}/`);await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('mobile single tap selects, no hover prerequisite',async({page})=>{
  await page.setViewportSize({width:390,height:844});await ready(page);
  await page.locator('[data-path=building]').click();await expect(page).toHaveURL('/builder/');
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('reduced motion and stored motion preference stay usable',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await ready(page);
  await expect(page.getByRole('button',{name:'Entrance motion'})).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('[data-path=leadership]')).toHaveAttribute('data-astro-reload','');
  await page.locator('[data-path=leadership]').click();await expect(page).toHaveURL('/leadership/');await expect(page.locator('canvas')).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'no-preference'});await ready(page);
  await page.getByRole('button',{name:'Entrance motion'}).click();await page.reload();
  await expect(page.getByRole('button',{name:'Entrance motion'})).toHaveAttribute('aria-pressed','false');
});

test('static entrance and real links survive JavaScript or WebGL failure',async({browser,page})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const staticPage=await context.newPage();await staticPage.goto('/');
  await expect(staticPage.locator('h1')).toHaveText('I lead teams. I still build.');
  await staticPage.locator('[data-path=leadership]').click();await expect(staticPage).toHaveURL('/leadership/');await context.close();
  await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this: HTMLCanvasElement,type: string,...args: unknown[]){if(type.startsWith('webgl'))return null;return Reflect.apply(original,this,[type,...args]);} as typeof original;});
  await page.goto('/');await expect(page.locator('[data-entrance]')).toHaveAttribute('data-fallback','true');
  await page.locator('[data-path=building]').click();await expect(page).toHaveURL('/builder/');
});

for(const theme of ['dark','light']) test(`entrance semantics, bounded mobile/4K layout, ${theme}`,async({page})=>{
  await page.addInitScript(t=>localStorage.setItem('built-signal-theme',t),theme);
  for(const [width,height] of [[390,844],[768,1024],[1440,900],[3840,2160]]) {
    await page.setViewportSize({width,height});await page.goto('/');
    await expect(page.locator('.site-header')).toHaveCount(0);
    await expect(page.locator('.entrance-paths a')).toHaveCount(2);
    const box=await page.locator('[data-entrance]').boundingBox();expect(box!.x).toBe(0);expect(box!.width).toBe(width);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const intro=await page.locator('.entrance-intro').boundingBox();const links=await page.locator('[data-path=leadership]').boundingBox();expect(intro!.y+intro!.height).toBeLessThan(links!.y+20);
  }
  await page.setViewportSize({width:390,height:844});await page.goto('/');
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()).violations).toEqual([]);
});

test('modified click opens a real new tab without starting the entrance transition',async({page,context})=>{
  await ready(page);
  const opened=context.waitForEvent('page');
  await page.locator('[data-path=leadership]').click({modifiers:['Control']});
  const tab=await opened;await tab.waitForLoadState();
  expect(new URL(tab.url()).pathname).toBe('/leadership/');
  await expect(page.locator('[data-entrance]')).toHaveAttribute('data-phase','idle');
  expect(new URL(page.url()).pathname).toBe('/');await tab.close();
});

test('repeated selection cannot launch competing transitions',async({page})=>{
  await ready(page);
  await page.locator('[data-path=leadership]').evaluate(link=>{
    (link as HTMLAnchorElement).click();
    (document.querySelector('[data-path=building]') as HTMLAnchorElement).click();
  });
  await expect(page).toHaveURL('/leadership/');await expect(page.locator('[data-entrance]')).toHaveCount(0);
});

test('stalled enhanced preparation releases to ordinary navigation',async({page})=>{
  await ready(page);
  await page.route('**/leadership/',async route=>{
    if(route.request().resourceType()==='fetch') {await new Promise(resolve=>setTimeout(resolve,7000));await route.abort();}
    else await route.continue();
  });
  await page.locator('[data-path=leadership]').click();
  await expect(page).toHaveURL('/leadership/',{timeout:10000});await expect(page.locator('[data-entrance]')).toHaveCount(0);
});

for(const path of ['leadership','building']) test(`delayed first painted frame still presents the ${path} effect`,async({page})=>{
  await page.addInitScript(()=>{
    const nativeFrame=window.requestAnimationFrame.bind(window);let delayed=false;
    window.requestAnimationFrame=callback=>nativeFrame(time=>{
      if(!delayed&&document.querySelector('[data-phase="animating"]')) {
        delayed=true;setTimeout(()=>callback(performance.now()),1500);
      } else callback(time);
    });
  });
  await ready(page);await page.locator(`[data-path=${path}]`).click();
  await page.waitForFunction(()=>document.querySelector<HTMLElement>('[data-entrance]')?.dataset.transitionProgress!==undefined);
  const effect=page.locator('[data-entrance]');
  expect(Number(await effect.getAttribute('data-transition-progress'))).toBeLessThan(.2);
  await expect(effect.locator('.entrance-canvas')).toHaveCSS('opacity','1');
  await expect(effect.locator('.entrance-static')).toBeHidden();
  await expect(page).toHaveURL(path==='building'?'/builder/':`/${path}/`);await expect(effect).toHaveCount(0);
});

test('Leadership peel leaves no scarlet seam through the revealed page',async({page})=>{
  await page.setViewportSize({width:1440,height:900});await ready(page);
  await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+500));
  await page.locator('[data-path=leadership]').evaluate(link=>(link as HTMLAnchorElement).click());
  await page.waitForSelector('[data-phase="animating"]');
  await page.clock.runFor(740);
  const strip=await page.screenshot({clip:{x:717,y:0,width:7,height:900}});
  const longestRedLine=await page.evaluate(async encoded=>{
    const bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
    const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const canvas=new OffscreenCanvas(image.width,image.height);
    const context=canvas.getContext('2d')!;context.drawImage(image,0,0);
    const {data,width,height}=context.getImageData(0,0,image.width,image.height);image.close();
    let longest=0;
    for(let x=0;x<width;x++) {
      let run=0;
      for(let y=0;y<height;y++) {
        const index=(y*width+x)*4,r=data[index]!,g=data[index+1]!,b=data[index+2]!;
        run=r>70&&g<r*.65&&b<r*.75?run+1:0;longest=Math.max(longest,run);
      }
    }
    return longest;
  },strip.toString('base64'));
  expect(longestRedLine).toBeLessThan(24);
  await page.clock.runFor(600);
  await expect(page.locator('[data-entrance],canvas')).toHaveCount(0);
});
