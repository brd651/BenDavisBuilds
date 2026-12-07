// Build-time character portrait from the explicitly configured GitHub avatar.
// No network request, bitmap rendering or image layer is used by visitors.
import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';
const source=new URL('../src/assets/builder/github-avatar.png',import.meta.url);
export const portrait={crop:{left:111,top:20,width:240,height:350},columns:80,rows:66};
const ramp=' .:-=+*#%@';
// Subject silhouette in original image coordinates: suppress rack/screen noise,
// retaining the actual hair, ears, beard, neck and cropped shoulders.
const silhouette=[[140,99],[145,65],[163,40],[195,27],[232,28],[269,37],[297,55],[315,83],[320,126],[320,157],[325,169],[323,191],[314,209],[310,241],[298,273],[302,290],[351,312],[351,370],[111,370],[111,322],[147,297],[141,272],[136,239],[142,212],[145,176],[141,141]];
function inside(x,y){let yes=false;for(let i=0,j=silhouette.length-1;i<silhouette.length;j=i++){const[a,b]=silhouette[i],[c,d]=silhouette[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;}return yes;}
// fit:fill is deliberate: pixels are sampled for non-square character cells.
const {data,info}=await sharp(source.pathname).extract(portrait.crop).resize(portrait.columns,portrait.rows,{fit:'fill'}).grayscale().normalise({lower:1,upper:99}).raw().toBuffer({resolveWithObject:true});
if(info.channels!==1)throw new Error('Portrait converter requires one luminance channel.');
const lines=[],tones=[];
for(let y=0;y<info.height;y++){
 let line='',shades='';
 for(let x=0;x<info.width;x++){
  const px=portrait.crop.left+(x+.5)*portrait.crop.width/info.width,py=portrait.crop.top+(y+.5)*portrait.crop.height/info.height;
  const value=inside(px,py)?data[y*info.width+x]/255:0;
  const brightness=Math.pow(value,.7);
  line+=ramp[Math.min(ramp.length-1,Math.floor(brightness*ramp.length))];
  shades+=Math.min(11,Math.floor(brightness*12)).toString(12);
 }
 const trimmed=line.trimEnd();lines.push(trimmed);tones.push(shades.slice(0,trimmed.length));
}
await writeFile(new URL('../src/assets/builder/avatar.txt',import.meta.url),lines.join('\n')+'\n');
await writeFile(new URL('../src/assets/builder/avatar-tones.json',import.meta.url),JSON.stringify(tones)+'\n');
