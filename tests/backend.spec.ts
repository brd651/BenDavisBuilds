import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createHash} from 'node:crypto';

for(const theme of ['dark','light']) test(`Contact lazy browser proof and safe delivery states in ${theme}`,async({page})=>{
 await page.addInitScript(t=>localStorage.setItem('built-signal-theme',t),theme);
 let challenges=0;let submitted:any;let workerRequests=0;
 page.on('request',request=>{if(request.url().includes('contact-pow'))workerRequests++;});
 const salt='browser-contract?expires=2000000000&';const challenge=createHash('sha256').update(salt+'3').digest('hex');
 await page.route('**/api/contact/challenge',async route=>{challenges++;await route.fulfill({json:{algorithm:'SHA-256',challenge,salt,signature:'fixture',maxNumber:100}})});
 await page.route('**/api/contact',async route=>{submitted=JSON.parse(route.request().postData()!);await route.fulfill({json:{status:'sent'}})});
 await page.goto('/contact/');expect(challenges).toBe(0);expect(workerRequests).toBe(0);
 await page.getByLabel('About',{exact:true}).selectOption('mentorship');
 await page.getByLabel('Name',{exact:true}).fill('Browser test');await page.getByLabel('Email',{exact:true}).fill('fixture@example.test');await page.getByLabel('Message',{exact:true}).fill('A temporary browser verification fixture.');
 await page.getByRole('button',{name:'Verify and send'}).click();await expect(page.locator('#contact-status')).toContainText('Your message was sent');
 expect(challenges).toBe(1);expect(workerRequests).toBeGreaterThan(0);expect(submitted.submission_id).toMatch(/^[a-f0-9]{32}$/);
 const proof=JSON.parse(Buffer.from(submitted.altcha,'base64').toString());expect(proof.number).toBe(3);expect(createHash('sha256').update(proof.salt+proof.number).digest('hex')).toBe(proof.challenge);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()).violations).toEqual([]);
});

test('Contact disabled mail never presents a successful delivery',async({page})=>{
 await page.route('**/api/contact/challenge',async route=>route.fulfill({status:503,json:{error:'delivery_unavailable'}}));
 await page.goto('/contact/');await page.getByLabel('Name',{exact:true}).fill('Fixture');await page.getByLabel('Email',{exact:true}).fill('fixture@example.test');await page.getByLabel('Message',{exact:true}).fill('A temporary delivery failure fixture.');await page.getByRole('button',{name:'Verify and send'}).click();await expect(page.locator('#contact-status')).toContainText('Delivery is unavailable');await expect(page.getByRole('button',{name:'Verify and send'})).toBeEnabled();
});

for (const theme of ['dark','light']) test(`custom analytics removed while Contact and privacy remain in ${theme}`,async({page})=>{
 await page.addInitScript(t=>{
  localStorage.setItem('built-signal-theme',t);
  // Formerly opted-in browsers must not restart collection after the removal.
  localStorage.setItem('bdb-analytics-choice','returning');
  localStorage.setItem('bdb-visitor','22222222222222222222222222222222');
 },theme);
 const requests:string[]=[];
 page.on('request',request=>{if(request.url().includes('/api/telemetry'))requests.push(request.url());});
 await page.goto('/contact/');
 await expect(page.locator('#contact-form')).toBeVisible();
 await expect(page.locator('#analytics-preferences, #analytics-paths')).toHaveCount(0);
 const privacy=page.locator('#privacy-notice');await privacy.locator('summary').click();
 await expect(privacy).toContainText('Contact details are used to reply');
 await page.evaluate(()=>{dispatchEvent(new Event('pagehide'));document.dispatchEvent(new Event('visibilitychange'));});
 expect(requests).toEqual([]);
 expect(await page.evaluate(()=>sessionStorage.getItem('bdb-session'))).toBeNull();
 await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
});
