// Build context only: derives all packaged terminal copy from current site sources.
import{readFile,mkdir,writeFile}from'node:fs/promises';
import{commandRegistry}from'../../src/lib/builder/commands.ts';
import{builderCopy}from'../../src/lib/builder/content.ts';
const destination=process.argv[2];if(!destination)throw Error('Supply a private build-context directory');
const html=await readFile('dist/builder/index.html','utf8');const match=html.match(/<script[^>]*data-builder-config[^>]*>([\s\S]*?)<\/script>/);if(!match)throw Error('Build the current site first');const config=JSON.parse(match[1]);
const documents=Object.fromEntries(config.entries.map(e=>[e.slug,e.url]));documents.projects='/projects/';documents.writing=config.writingRoute;
const profile=['Ben Davis',builderCopy.tagline,'',...builderCopy.profile.map(([key,value])=>key.padEnd(12)+value),'',builderCopy.promptHint].join('\n');
const main=commandRegistry.filter(c=>c.group==='primary').map(c=>c.name.padEnd(12)+c.description).join('\n');
const supported=new Set('? help man commands about projects writing labs contact page home neofetch whoami uname uptime ls cd pwd cat echo date history clear reset boot visitor split focus close zoom window mkdir touch rm rmdir head tail wc true false cowsay fortune ping sudo open'.split(' '));
const manual=Object.fromEntries(commandRegistry.map(c=>[c.name,c.usage+'\n'+c.description+(supported.has(c.name)?'':'\nLocal utility: choose Use local terminal before running this command.')]));
const pack={version:1,help:main,extended:commandRegistry.map(c=>c.usage+'  '+c.description+(supported.has(c.name)?'':' [local only]')).join('\n'),manual,text:{about:builderCopy.about,whoami:builderCopy.whoami,neofetch:config.ascii+'\n'+profile,uname:'Built Signal / emulated portfolio environment',uptime:'Emulated shell. Use the local uptime command for browser workspace time.',ping:'No packets sent. This command is simulated.',sudo:'No privileges changed. No password required.',fortune:'Start with a clear question.',cowsay:'< Keep building. >'},documents,files:{'/home/visitor/about.txt':builderCopy.about,...Object.fromEntries(config.entries.map(e=>['/home/visitor/'+e.slug+'.txt',e.title+'\n'+e.summary+'\n'+e.url]))}};
await mkdir(destination,{recursive:true});await writeFile(destination+'/public.json',JSON.stringify(pack));await writeFile(destination+'/documents.json',JSON.stringify(documents));
