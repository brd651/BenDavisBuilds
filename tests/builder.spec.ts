import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const command=(page:Page)=>page.locator('.workspace-window:not([hidden]) .terminal-pane.active .command-input');
async function run(page:Page,value:string){const input=command(page);await input.fill(value);await input.press('Enter');}
test('immersive profile, concise menu, local commands and cancellation',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/builder/');
 await expect(page.locator('.site-header')).toHaveCount(0);await expect(page.getByRole('button',{name:'Run',exact:true})).toHaveCount(0);
 await expect(page.locator('.avatar-ascii')).toBeVisible();expect(await page.locator('.avatar-ascii').innerText()).toContain('#');
 await run(page,'?');await expect(page.locator('.help-list button')).toHaveText(['about','projects','writing','labs','contact','page','home']);
 await run(page,'cd projects');await run(page,'pwd');await expect(page.locator('.pane-output')).toContainText('~/projects');
 await run(page,'ls');await expect(page.locator('.pane-output')).toContainText('sample.md');await run(page,'cat sample.md');await expect(page.locator('.pane-output')).toContainText('demonstration content');
 await run(page,'cd ..');await run(page,'cat about.txt');await expect(page.locator('.pane-output')).toContainText('My background is in networking');
 await run(page,'ping example.invalid');await expect(page.locator('.pane-output')).toContainText('No packets sent');
 await run(page,'matrix');await command(page).press('Control+c');await expect(page.locator('.pane-output')).toContainText('^C');await expect(command(page)).toBeFocused();
 await run(page,'labs');await expect(page.locator('.pane-output')).toContainText('No published Labs data feed');
 await command(page).press('ArrowUp');await expect(command(page)).toHaveValue('labs');await command(page).fill('cow');await command(page).press('Tab');await expect(command(page)).toHaveValue('cowsay ');
 await command(page).fill('copy this command');await command(page).selectText();await command(page).press('Control+c');await expect(command(page)).toHaveValue('copy this command');
 await run(page,'nonsense');await expect(page.locator('.pane-output')).toContainText('command not found. Type ?');expect(errors).toEqual([]);
});
test('splits, focus, windows, resizing and zoom preserve state',async({page})=>{
 await page.goto('/builder/');await run(page,'echo first-pane');await run(page,'cd projects');await command(page).fill('draft kept');
 await command(page).press('Control+b');await command(page).press('%');await expect(page.locator('.terminal-pane')).toHaveCount(2);
 await run(page,'echo second-pane');await run(page,'focus 1');await expect(command(page)).toHaveValue('draft kept');
 const separator=page.locator('.workspace-window > .split-layout > .layout-child:last-child').getByRole('separator');await separator.focus();await separator.press('ArrowRight');await expect(separator).toHaveAttribute('aria-valuenow','55');
 const box=await separator.boundingBox();await page.mouse.move(box!.x+3,box!.y+40);await page.mouse.down();await page.mouse.move(box!.x+90,box!.y+40);await page.mouse.up();expect(Number(await separator.getAttribute('aria-valuenow'))).toBeGreaterThan(55);
 await command(page).fill('');await run(page,'zoom');await expect(page.locator('.workspace')).toHaveClass(/zoomed/);await run(page,'zoom');await expect(page.locator('.workspace')).not.toHaveClass(/zoomed/);
 await run(page,'window new');await expect(page.locator('.workspace-window:not([hidden]) .terminal-pane')).toHaveCount(1);await run(page,'echo new-window');await run(page,'window previous');await expect(page.locator('.workspace-window:not([hidden]) .terminal-pane.active .pane-output')).toContainText('first-pane');await run(page,'pwd');await expect(page.locator('.workspace-window:not([hidden]) .terminal-pane.active .pane-output')).toContainText('~/projects');
 await run(page,'focus 2');await expect(page.locator('.workspace-window:not([hidden]) .terminal-pane.active .pane-output')).toContainText('second-pane');
});
test('real page browser, links, back, canonical page, reuse and close',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/builder/');await run(page,'echo preserved');await run(page,'projects');
 const browser=page.locator('.browser-pane');await expect(browser).toBeVisible();await expect(browser.locator('.browser-document').getByRole('heading',{name:'Projects',exact:true})).toBeVisible();await expect(page).toHaveURL('/builder/');
 await browser.getByRole('link',{name:'An experiment in making things clear'}).click();await expect(browser.locator('.browser-location')).toHaveText('/projects/sample/');await expect(browser.locator('.browser-document').getByRole('heading',{name:'An experiment in making things clear'})).toBeVisible();
 await browser.getByRole('button',{name:'Browser Back',exact:true}).click();await expect(browser.locator('.browser-location')).toHaveText('/projects/');await expect(browser.getByRole('button',{name:'Browser Back',exact:true})).toBeDisabled();
 await expect(browser.getByRole('link',{name:'Open as page'})).toHaveAttribute('href','/projects/');
 await page.locator('.workspace-window:not([hidden]) .terminal-pane .command-input').focus();await run(page,'window new');await run(page,'window previous');await expect(browser.locator('.browser-location')).toHaveText('/projects/');
 await page.locator('.workspace-window:not([hidden]) .terminal-pane .command-input').focus();
 await page.locator('.workspace-window:not([hidden]) .terminal-pane .command-input').focus();await run(page,'projects');await expect(page.locator('.browser-pane')).toHaveCount(1);
 await browser.getByRole('button',{name:'Close browser pane'}).click();await expect(page.locator('.browser-pane')).toHaveCount(0);await expect(page.locator('.workspace-window:not([hidden]) .pane-output')).toContainText('preserved');await expect(command(page)).toBeFocused();expect(errors).toEqual([]);
});
test('simulated Ubuntu and security monitors share the workspace and respect motion preferences',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/builder/');
 const system=page.locator('[data-monitor="system"]'),agent=page.locator('[data-monitor="security"]');
 await expect(system.getByRole('heading',{name:'htop'})).toBeVisible();
 await expect(system).toContainText('Simulated Ubuntu');
 await expect(agent).toContainText('sample checksums');
 const [top,bottom,right]=await Promise.all([system.boundingBox(),agent.boundingBox(),command(page).boundingBox()]);
 expect(top!.x).toBeLessThan(right!.x);expect(top!.y).toBeLessThan(bottom!.y);
 await expect(system.getByRole('button',{name:'Resume htop updates'})).toBeVisible();
 const cpu=system.getByRole('meter',{name:'CPU 0'});
 const before=await cpu.getAttribute('value');
 await system.getByRole('button',{name:'Resume htop updates'}).click();
 await expect(cpu).not.toHaveAttribute('value',before!,{timeout:3500});
 await system.getByRole('button',{name:'Pause htop updates'}).click();
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Next pane',exact:true}).click();
 await expect(agent).toBeVisible();
 await expect(system).toBeHidden();
 await page.getByRole('button',{name:'Next pane',exact:true}).click();
 await expect(command(page)).toBeVisible();
});
for(const theme of ['dark','light'])for(const width of [390,768,1440,3840])test(`${theme} ${width}: terminal layout and accessibility`,async({page})=>{
 await page.setViewportSize({width,height:width===3840?2160:900});await page.addInitScript(t=>localStorage.setItem('built-signal-theme',t),theme);await page.goto('/builder/');await expect(command(page)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});
test('ordinary view, compatibility query, reduced motion and no-JS fallback',async({page,browser})=>{
 await page.goto('/builder/page/');await expect(page.locator('.site-header')).toBeVisible();await expect(page.locator('.command-input')).toHaveCount(0);
 await page.goto('/builder/?view=page');await expect(page).toHaveURL('/builder/page/');
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/builder/');await run(page,'matrix');await expect(page.locator('.pane-output')).toContainText('BUILD / LEARN / REPEAT');
 const context=await browser.newContext({javaScriptEnabled:false});const staticPage=await context.newPage();await staticPage.goto('/builder/');await expect(staticPage.getByRole('link',{name:'View as page'})).toBeVisible();await staticPage.getByRole('link',{name:'View as page'}).click();await expect(staticPage.locator('.site-header')).toBeVisible();await context.close();
});
