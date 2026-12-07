export type PublishedRecord={slug:string;title:string;summary:string;url:string;kind:string;sample:boolean;text:string};
export const profileText='Ben Davis\nI lead teams. I still build.\n\nTechnical leadership, solutions engineering, architecture, cybersecurity, and AI security.\nDevelop people. Strengthen teams. Scale what works.\nDesign solutions. Build and test. Share what I learn.';
export function normalizePath(path:string,cwd='/'):string {
  const value=path==='~'?'/':path.startsWith('~/')?path.slice(1):path;
  const segments=(value.startsWith('/')?value:`${cwd}/${value}`).split('/');const result:string[]=[];
  for(const item of segments){if(item==='..')result.pop();else if(item&&item!=='.')result.push(item);}
  return '/'+result.join('/');
}
export function createFileSystem(entries:PublishedRecord[],labsUrl:string){
  const files=new Map<string,string>([['/about.txt',profileText],['/labs/readme.txt',`Labs\n${labsUrl}\nUse labs for the available published-data commands.`]]);
  const directories=new Set(['/','/projects','/writing','/labs']);
  for(const entry of entries){const path='/'+entry.slug+'.md';files.set(path,`${entry.title}${entry.sample?' [demonstration content]':''}\n${entry.url}\n\n${entry.text}`);const segments=path.split('/');segments.pop();while(segments.length>1){directories.add(segments.join('/'));segments.pop();}}
  function children(path:string){const prefix=path==='/'?'/':path+'/';return [...directories,...files.keys()].filter(p=>p!==path&&p.startsWith(prefix)&&!p.slice(prefix.length).includes('/')).map(p=>p.slice(prefix.length)+(directories.has(p)?'/':'')).sort();}
  function tree(path:string,depth=0):string {if(depth>6)return '';return children(path).map(name=>`${'  '.repeat(depth)}${name}${name.endsWith('/')?'\n'+tree(normalizePath(name,path),depth+1):''}`).join('\n');}
  return {files,directories,children,tree};
}
