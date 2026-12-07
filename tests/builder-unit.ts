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
