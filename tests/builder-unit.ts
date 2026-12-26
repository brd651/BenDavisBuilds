import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateFeed,publicUrl,safeText,createLabsProvider} from '../src/lib/builder/labs.ts';
import {labsConfig} from '../src/lib/builder/config.ts';
const base=labsConfig.baseUrl;
test('published feed validates and strips terminal controls',()=>{
 const value=validateFeed({version:1,updatedAt:'2026-12-07T00:00:00Z',projects:[{slug:'demo',title:'Test\x1b title',summary:'Published',url:'/projects/demo/'}]},base);
 assert.equal(value.projects[0]!.title,'Test title');assert.equal(value.projects[0]!.url,base+'projects/demo/');
 assert.throws(()=>publicUrl('javascript:alert(1)',base));assert.throws(()=>publicUrl('https://unapproved.example/',base));
 assert.throws(()=>validateFeed({version:2,projects:[]},base));assert.equal(safeText('\x1b\x00abc'),'abc');
});
test('provider unconfigured state is explicit',async()=>{await assert.rejects(createLabsProvider({baseUrl:base,feedUrl:''}).load(),/not configured/);});
test('provider caches a validated response and handles failure',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({version:1,updatedAt:'2026-12-07',projects:[]}));};
 try{const provider=createLabsProvider({baseUrl:base,feedUrl:base+'published.json'});assert.equal((await provider.load()).cached,false);assert.equal((await provider.load()).cached,true);assert.equal(calls,1);provider.dispose();globalThis.fetch=async()=>new Response('',{status:503});await assert.rejects(provider.load());}finally{globalThis.fetch=original;}
});

import {createFileSystem,normalizePath} from '../src/lib/builder/filesystem.ts';
import {commandRegistry,parseCommand} from '../src/lib/builder/commands.ts';
test('local filesystem paths and directory views agree',()=>{
 const fs=createFileSystem([{slug:'projects/demo',title:'Example',summary:'Demo',url:'/projects/demo/',kind:'Projects',sample:true,text:'Actual published text'}],base);
 assert.equal(normalizePath('../about.txt','/projects'),'/about.txt');assert.equal(normalizePath('~/projects'),'/'+'projects');assert.equal(normalizePath('../../../'),'/');
 assert.deepEqual(fs.children('/projects'),['demo.md']);assert.match(fs.files.get('/projects/demo.md')!,/demonstration content/);assert.match(fs.tree('/'),/projects\/\n  demo.md/);
});
test('main help registry and parser keep extended vocabulary discoverable',()=>{
 assert.deepEqual(commandRegistry.filter(c=>c.group==='primary').map(c=>c.name),['about','projects','writing','lab','contact','page','home']);assert.deepEqual(parseCommand('echo "hello world"'),['echo','hello world']);assert.throws(()=>parseCommand('echo "oops'));
});

import {serializeForHtml} from '../src/lib/builder/serialize.ts';
test('raw JSON cannot close its containing script element',()=>{
 const value={text:'</script><script>alert(1)</script>'};
 const encoded=serializeForHtml(value);assert.equal(encoded.includes('<'),false);assert.deepEqual(JSON.parse(encoded),value);
});

import {createLocalCommandProvider} from '../src/lib/builder/provider.ts';
import {workspaceChecks,permittedRoute} from '../src/lib/builder/policy.ts';
import {validateVisitor,createVisitorClient} from '../src/scripts/builder/visitor.ts';
test('workspace checks reflect actual local initialization and deny unsafe routes',()=>{
 const fs=createFileSystem([],base),provider=createLocalCommandProvider();
 assert.deepEqual(workspaceChecks(fs,commandRegistry,['/projects/','/writing/'],provider),{filesystem:true,registry:true,handlers:true,routes:true});
 for(const route of ['/builder/','//external.example/','/api/visitor-context','/projects/../builder/','https://external.example/'])assert.equal(permittedRoute(route),false);
 const registry=[...commandRegistry,{name:'unknownhandler',group:'utility' as const,description:'bad',usage:'bad'}];assert.equal(workspaceChecks(fs,registry,['/projects/'],provider).handlers,false);
});
test('local provider has coherent filesystem state and honest uptime/network output',()=>{
 const fs=createFileSystem([],base),p=createLocalCommandProvider(),ctx={cwd:'/',history:['pwd'],filesystem:fs,elapsedMs:65_000};
 assert.equal(p.execute('cd',['projects'],ctx).cwd,'/projects');assert.equal(p.execute('pwd',[],{...ctx,cwd:'/projects'}).text,'~/projects');assert.match(p.execute('cat',['~/about.txt'],ctx).text!,/My background is in networking/);
 assert.equal(p.execute('uptime',[],ctx).text,'Browser workspace session: 0h 1m 5s');assert.match(p.execute('ping',['example.invalid'],ctx).text!,/No packets sent/);assert.throws(()=>p.execute('exec',['anything'],ctx));
});
test('visitor context validates nullable fields, address families and text safety',()=>{
 const data={ip:'8.8.8.8',city:'Town\x1b\n',region:null,country:'Example',approximate:true,status:'available'};
 assert.equal(validateVisitor(data).city,'Town');assert.equal(validateVisitor({...data,ip:'2606:4700:4700::1111'}).ip,'2606:4700:4700::1111');
 assert.throws(()=>validateVisitor({...data,ip:'8.8.8.8\n[ OK ]'}));assert.throws(()=>validateVisitor({...data,city:'x'.repeat(97)}));assert.throws(()=>validateVisitor({...data,extra:'private'}));assert.throws(()=>validateVisitor({...data,ip:null}));
});
test('visitor client is no-store, shares one initial request and ignores cancelled late results',async()=>{
 const original=globalThis.fetch;let count=0,resolve!:(response:Response)=>void;
 globalThis.fetch=async(_url,options)=>{count++;assert.equal(options?.cache,'no-store');return new Promise<Response>(r=>{resolve=r;});};
 try{
  const parent=new AbortController(),client=createVisitorClient(parent.signal,true),pending=client.load();const sameRequest=client.load();assert.equal(count,1);parent.abort();resolve(new Response(JSON.stringify({ip:'8.8.8.8',city:null,region:null,country:null,approximate:true,status:'partial'}),{headers:{'Cache-Control':'no-store'}}));await Promise.all([pending,sameRequest]);assert.equal(client.snapshot().ip,null);
 }finally{globalThis.fetch=original;}
});
