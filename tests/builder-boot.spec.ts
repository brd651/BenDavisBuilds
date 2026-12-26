import{test,expect,type Page}from'@playwright/test';
const input=(page:Page)=>page.locator('.workspace-window:not([hidden]) .terminal-pane.active .command-input');
async function run(page:Page,value:string){await input(page).fill(value);await input(page).press('Enter');}
async function ready(page:Page){await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','ready');}

test('complete boot reports real protocol, clears, and plays again on reload',async({page})=>{
 const now=Date.now();
 await page.clock.install({time:now});
 await page.clock.pauseAt(now+1000);
 await page.addInitScript(()=>sessionStorage.setItem('built-signal-builder-boot-complete','1'));
 let calls=0;page.on('request',r=>{if(r.url().endsWith('/api/visitor-context.json'))calls++;});
 await page.goto('/builder/');await expect(page.getByRole('button',{name:'Skip boot'})).toBeVisible();
 await page.clock.runFor(1000);
 const log=page.locator('.boot-output');
 const ok=log.locator('[data-status="ok"]').first(), scan=log.locator('[data-status="scan"]');
 await expect(ok).toHaveText('[ OK ]');await expect(scan).toHaveText('[SCAN]');
 const color=(element:Element)=>getComputedStyle(element).color;
 expect(await ok.evaluate(color)).not.toBe(await scan.evaluate(color));
 await page.clock.runFor(2200);
 await expect(log).toContainText('Public connection IP: unavailable');
 for(const message of ['Virtual filesystem initialized','Command registry loaded','Permitted command handlers ready','Browser-pane routes ready','HTTP (local development preview)']){
  await expect(log).toContainText(message);
 }
 await expect(log.locator('pre').filter({hasText:/^\[ OK \] Ready$/})).toBeVisible();
 await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','presenting');
 await page.clock.runFor(500);
 await ready(page);await expect(log).toHaveCount(0);
 await expect(page.locator('.avatar-ascii')).toHaveCount(1);expect(calls).toBe(0);
 await run(page,'visitor');await expect(page.locator('.pane-output')).toContainText('Public connection IP: unavailable');
 await run(page,'boot');await page.clock.runFor(3700);await ready(page);
 expect(calls).toBe(0);
 await page.reload();await expect(input(page)).toBeVisible();await expect(log).toContainText('Starting Builder environment');
 await page.clock.runFor(3700);await ready(page);await expect(log).toHaveCount(0);await expect(page.locator('.avatar-ascii')).toHaveCount(1);
});
test('typing skips immediately and old work cannot erase early input',async({page})=>{
 await page.goto('/builder/');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','presenting');await input(page).press('e');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','skipped');await expect(input(page)).toHaveValue('e');
 await input(page).pressSequentially('cho early');await input(page).press('Enter');await expect(page.locator('.pane-output')).toContainText('early');
 await expect(page.locator('.avatar-ascii')).toHaveCount(1);await expect(page.locator('.boot-output')).toHaveCount(0);await expect(input(page)).toBeFocused();
});
test('paste and Escape hand off without losing text',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.goto('/builder/');await page.evaluate(()=>navigator.clipboard.writeText('echo pasted'));await input(page).press('Control+v');await expect(input(page)).toHaveValue('echo pasted');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','skipped');await input(page).press('Enter');await expect(page.locator('.pane-output')).toContainText('pasted');
 await run(page,'boot');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','presenting');await input(page).press('Escape');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','skipped');
});
test('explicit button skip and blocked storage remain usable',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.getItem=function(){throw new Error('blocked');};Storage.prototype.setItem=function(){throw new Error('blocked');};});
 await page.goto('/builder/');await page.getByRole('button',{name:'Skip boot'}).click();await expect(input(page)).toBeFocused();await run(page,'whoami');await expect(page.locator('.pane-output')).toContainText('Ben Davis. Networking, security, and hands-on systems work.');
});
test('reduced motion keeps boot messages without the arrival animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/builder/');await expect(page.locator('.boot-output')).toContainText('Starting Builder environment');await expect(page.locator('.workspace')).not.toHaveClass(/arriving/);
 await page.getByRole('button',{name:'Skip boot'}).click();await expect(page.locator('.boot-output')).toHaveCount(0);
 await page.goto('/builder/page/');await expect(page.locator('.command-input')).toHaveCount(0);await expect(page.locator('.boot-output')).toHaveCount(0);await expect(page.locator('.site-header')).toBeVisible();
});
test('boot replay and reset affect only their own pane; primary help stays concise',async({page})=>{
 await page.goto('/builder/');await page.getByRole('button',{name:'Skip boot'}).click();await run(page,'echo original');await run(page,'split h');await run(page,'echo other pane');await run(page,'focus 1');await run(page,'boot');await input(page).press('Escape');await expect(page.locator('.terminal-pane')).toHaveCount(2);await expect(page.locator('.terminal-pane').nth(1)).toContainText('other pane');
 await run(page,'reset');await input(page).press('Escape');await expect(page.locator('.terminal-pane')).toHaveCount(2);await expect(page.locator('.terminal-pane').nth(0)).not.toContainText('original');await expect(page.locator('.terminal-pane').nth(1)).toContainText('other pane');
 await run(page,'?');await expect(page.locator('.help-list button')).toHaveText(['about','projects','writing','lab','contact','page','home']);await run(page,'uptime');await expect(page.locator('.terminal-pane.active')).toContainText('Browser workspace session:');
});
test('bounded lookup failure does not block boot and explicit visitor can retry',async({page})=>{
 // Only this fixture enables lookup. The deployed terminal has no visitor service.
 await page.route('**/builder/',async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace('data-visitor-context="disabled"','data-visitor-context="enabled"');
  await route.fulfill({response,body});
 });
 let calls=0;
 await page.route('**/api/visitor-context.json',async r=>{calls++;if(calls===1){await new Promise(resolve=>setTimeout(resolve,2000));try{await r.abort();}catch{}}else await r.fulfill({json:{ip:'203.0.113.10',city:'Fixture City',region:null,country:'Fixture country',approximate:true,status:'available'},headers:{'Cache-Control':'no-store'}});});
 await page.goto('/builder/');await expect(page.locator('.boot-output')).toContainText('IP: unavailable');await ready(page);await expect(page.locator('.boot-output')).toHaveCount(0);await run(page,'visitor');await expect(page.locator('.pane-output')).toContainText('Fixture City, Fixture country');expect(calls).toBe(2);
});
test('navigation cancels the current boot and Back starts a fresh sequence',async({page})=>{
 await page.goto('/builder/');await page.getByRole('link',{name:'View as page'}).click();await expect(page).toHaveURL('/builder/page/');await page.goBack();await expect(input(page)).toBeVisible();await expect(page.locator('.boot-output')).toContainText('Starting Builder environment');await run(page,'projects');await expect(page.locator('.browser-document').getByRole('heading',{name:'Projects',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Lab ↗',exact:true})).toBeVisible();
});

test('typing beneath the Matrix reveal skips pending boot and keeps the draft',async({page})=>{
 await page.goto('/');await expect(page.locator('[data-entrance]')).toHaveAttribute('data-ready','true');await page.locator('[data-path=building]').click();await expect(page).toHaveURL('/builder/');await input(page).fill('echo during arrival');await expect(page.locator('[data-entrance]')).toHaveCount(0);await expect(input(page)).toHaveValue('echo during arrival');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','skipped');await input(page).press('Enter');await expect(page.locator('.pane-output')).toContainText('during arrival');
});


test('manual scrolling during replay is not overridden by late boot lines or profile',async({page})=>{
 await page.goto('/builder/');await page.getByRole('button',{name:'Skip boot'}).click();
 await page.locator('.pane-output').evaluate(output=>{const pre=document.createElement('pre');pre.textContent=Array.from({length:80},(_,i)=>`previous output ${i}`).join('\n');output.append(pre);});
 await run(page,'boot');await expect(page.locator('.workspace')).toHaveAttribute('data-boot-state','presenting');
 const pane=page.locator('.terminal-pane.active');await pane.evaluate(element=>{element.dispatchEvent(new WheelEvent('wheel',{deltaY:-200}));element.scrollTop=0;});
 await ready(page);await expect(pane.locator('.boot-output')).toHaveCount(0);await expect(pane).toContainText('previous output 0');expect(await pane.evaluate(element=>element.scrollTop)).toBe(0);await expect(input(page)).toHaveValue('');
});
