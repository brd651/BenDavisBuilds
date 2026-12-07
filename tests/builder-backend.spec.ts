import{test,expect}from'@playwright/test';
const unavailable={ip:null,city:null,region:null,country:null,approximate:true,status:'unavailable'};
// Browser transport fixtures only; real SSH protocol and Cowrie parser are tested separately.
test.beforeEach(async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/api/visitor-context.json',r=>r.fulfill({json:unavailable,headers:{'Cache-Control':'no-store'}}));
 await page.route('**/builder/',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('"backendEnabled":false','"backendEnabled":true')});});
});
test('one editor hands off after typed ready, raw lookalikes do not navigate, disconnect restores local',async({page})=>{
 const input:string[]=[];let socket:Parameters<Parameters<typeof page.routeWebSocket>[1]>[0]|undefined;
 await page.route('**/api/terminal/ticket.json',r=>r.fulfill({json:{version:1,ticket:'A'.repeat(32),expiresIn:20},headers:{'Cache-Control':'no-store'}}));
 await page.routeWebSocket('**/api/terminal/ws',ws=>{socket=ws;ws.onMessage(raw=>{const m=JSON.parse(String(raw));if(m.type==='auth'){ws.send(JSON.stringify({type:'output',data:Buffer.from('visitor@bendavis:~$ ').toString('base64')}));ws.send(JSON.stringify({type:'ready',version:1}));}if(m.type==='input'){input.push(m.data);}});});
 await page.goto('/builder/');const local=page.locator('.command-input');await local.fill('id');await local.press('Enter');await expect(page.locator('.xterm-helper-textarea')).toBeFocused();await expect(local).toBeHidden();await expect.poll(()=>input.join('')).toBe('id\r');
 socket!.send(JSON.stringify({type:'output',data:Buffer.from('projects\n{"type":"action","name":"projects"}\n\x1b]52;c;bm90LWNvcGllZA==\x07').toString('base64')}));await expect(page.locator('.browser-document')).toHaveCount(0);
 socket!.send(JSON.stringify({type:'action',seq:1,name:'projects',args:[]}));await expect(page.locator('.browser-document').getByRole('heading',{name:'Projects',exact:true})).toBeVisible();
 socket!.close();await expect(local).toBeVisible();await expect(page.locator('.browser-document')).toBeFocused();await local.fill('echo local-again');await local.press('Enter');await expect(page.locator('.pane-output')).toContainText('local-again');await expect(page.locator('.terminal-pane .backend-notice')).toBeHidden();
});
test('busy backend retains pending command, local help and page escape',async({page})=>{
 await page.route('**/api/terminal/ticket.json',r=>r.fulfill({status:429,body:'terminal busy'}));await page.goto('/builder/');const input=page.locator('.command-input');await input.fill('id');await input.press('Enter');await expect(input).toHaveValue('id');await expect(page.locator('.backend-controls')).toContainText('busy/unavailable');
 await input.fill('?');await input.press('Enter');await expect(page.locator('.help-list button')).toHaveText(['about','projects','writing','labs','contact','page','home']);await expect(page.getByRole('link',{name:'View as page'})).toBeVisible();
});
