import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateFeed,publicUrl,safeText,createLabsProvider} from '../src/lib/builder/labs.ts';
const base='https://labs.bendavisbuilds.com/';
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
 assert.deepEqual(commandRegistry.filter(c=>c.group==='primary').map(c=>c.name),['about','projects','writing','labs','contact','page','home']);assert.deepEqual(parseCommand('echo "hello world"'),['echo','hello world']);assert.throws(()=>parseCommand('echo "oops'));
});

import {serializeForHtml} from '../src/lib/builder/serialize.ts';
test('raw JSON cannot close its containing script element',()=>{
 const value={text:'</script><script>alert(1)</script>'};
 const encoded=serializeForHtml(value);assert.equal(encoded.includes('<'),false);assert.deepEqual(JSON.parse(encoded),value);
});
