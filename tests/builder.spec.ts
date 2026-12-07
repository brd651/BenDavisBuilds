import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('terminal commands, history, document and page view',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/builder/');const input=page.getByRole('textbox',{name:'Command'});
  await expect(input).toBeVisible();await input.fill('writing');await input.press('Enter');
  const entry=page.locator('.output-link').filter({hasText:'open writing/'}).first();await entry.click();
  await expect(page.getByRole('dialog')).toBeVisible();await expect(page.locator('[data-document-content] p').first()).toBeVisible();
  await expect(page.getByRole('link',{name:'Open as page'})).toHaveAttribute('href',/\/writing\//);
  await page.getByRole('button',{name:'Close document'}).click();await expect(input).toBeFocused();
  await input.fill('labs projects');await input.press('Enter');await expect(page.locator('[data-output]')).toContainText('feed is not configured');
  await input.press('ArrowUp');await expect(input).toHaveValue('labs projects');
  await input.fill('cont');await input.press('Tab');await expect(input).toHaveValue('contact ');
  await input.fill('nonsense');await input.press('Enter');await expect(page.locator('[data-output]')).toContainText('Unknown command');
  await page.getByRole('link',{name:'View as page'}).click();await expect(page.locator('[data-page-content]')).toBeVisible();
  await page.reload();await expect(page.locator('.terminal')).toBeHidden();await expect(page.getByRole('link',{name:'Open terminal'})).toBeVisible();
  await page.getByRole('link',{name:'Open terminal'}).click();await expect(input).toBeVisible();
  expect(errors).toEqual([]);
});
for(const theme of ['dark','light'])for(const width of [390,768,1440,3840])test(`${theme} ${width} accessible workspace`,async({page})=>{
  await page.setViewportSize({width,height:width===3840?2160:900});await page.addInitScript(t=>localStorage.setItem('built-signal-theme',t),theme);
  await page.goto('/builder/');await expect(page.locator('.terminal')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const result=await new AxeBuilder({page}).analyze();expect(result.violations).toEqual([]);
});
test('no JavaScript retains published content and Labs link',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();await page.goto('/builder/');
  await expect(page.locator('[data-page-content]')).toBeVisible();await expect(page.getByRole('link',{name:'Open Labs'}).first()).toHaveAttribute('href','https://labs.bendavisbuilds.com/');await context.close();
});
