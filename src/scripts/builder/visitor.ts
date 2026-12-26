export type VisitorContext={ip:string|null;city:string|null;region:string|null;country:string|null;approximate:true;status:'available'|'partial'|'unavailable'};
export const unavailableVisitor=():VisitorContext=>({ip:null,city:null,region:null,country:null,approximate:true,status:'unavailable'});
function validIP(value:string){
 if(value.length>45||/[\s%/\\?#@]/.test(value))return false;
 if(value.includes(':')){try{return new URL(`http://[${value}]/`).hostname.startsWith('[');}catch{return false;}}
 const parts=value.split('.');return parts.length===4&&parts.every(p=>/^(0|[1-9][0-9]{0,2})$/.test(p)&&Number(p)<=255);
}
export function validateVisitor(value:unknown):VisitorContext {
 if(!value||typeof value!=='object')throw new Error('Invalid visitor context');const v=value as Record<string,unknown>;
 if(Object.keys(v).sort().join(',')!=='approximate,city,country,ip,region,status'||v.approximate!==true||!['available','partial','unavailable'].includes(String(v.status)))throw new Error('Invalid visitor fields');
 if(v.ip!==null&&(typeof v.ip!=='string'||!validIP(v.ip)))throw new Error('Invalid IP');
 const field=(key:string)=>{const text=v[key];if(text===null)return null;if(typeof text!=='string'||text.length>96)throw new Error('Invalid network location');return text.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g,'').trim()||null;};
 const result={ip:v.ip as string|null,city:field('city'),region:field('region'),country:field('country'),approximate:true as const,status:v.status as VisitorContext['status']};
 if(!result.ip&&(result.status!=='unavailable'||result.city||result.region||result.country))throw new Error('Inconsistent visitor data');
 if(result.status==='unavailable'&&result.ip)throw new Error('Inconsistent availability');
 return result;
}
export function connectionLines(context:VisitorContext){return [`[NET ] Public connection IP: ${context.ip??'unavailable'}`,`[GEO ] Approximate network location: ${[context.city,context.region,context.country].filter(Boolean).join(', ')||'unavailable'}`];}
export function createVisitorClient(parent:AbortSignal,enabled:boolean){
 let value=unavailableVisitor(),resolved=false,active:AbortController|undefined,pending:Promise<VisitorContext>|undefined;
 function cancel(){active?.abort();}
 parent.addEventListener('abort',cancel,{once:true});
 return {
  snapshot:()=>value,
  cancel,
  async load(retry=false):Promise<VisitorContext>{
   if(!enabled||parent.aborted)return unavailableVisitor();
   if(pending){if(retry&&active?.signal.aborted){await pending;return this.load(true);}return pending;}if(resolved&&!retry)return value;
   const controller=new AbortController();active=controller;
   const timer=setTimeout(()=>controller.abort(),1500);
   pending=(async()=>{try{
    const response=await fetch('/api/visitor-context.json',{signal:controller.signal,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{Accept:'application/json'}});
    if(!response.ok||!/(?:^|,)\s*no-store\b/i.test(response.headers.get('Cache-Control')??''))throw new Error('Unusable visitor response');
    const text=await response.text();if(text.length>4096)throw new Error('Visitor response too large');
    const result=validateVisitor(JSON.parse(text));if(!controller.signal.aborted&&!parent.aborted)value=result;
   }catch{if(!parent.aborted)value=unavailableVisitor();}
   finally{clearTimeout(timer);resolved=true;pending=undefined;if(active===controller)active=undefined;}
   return value;})();return pending;
  },
 };
}
