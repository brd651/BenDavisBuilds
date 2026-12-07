// Local build tool. Source is the avatar from the explicit GitHub social profile.
import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';
const file=new URL('../src/assets/builder/github-avatar.png',import.meta.url);
const chars=' .,:;irsXA253hMHGS#9B&@';
// A face-centered crop; 2:1 character-cell correction keeps the portrait natural.
const {data,info}=await sharp(file.pathname).extract({left:122,top:32,width:235,height:330}).resize(48,34,{fit:'fill'}).grayscale().normalise().gamma(1.15).raw().toBuffer({resolveWithObject:true});
const lines=[];
for(let y=0;y<info.height;y++) {let line='';for(let x=0;x<info.width;x++)line+=chars[Math.round((data[y*info.width+x]/255)*(chars.length-1))];lines.push(line.trimEnd());}
await writeFile(new URL('../src/assets/builder/avatar.txt',import.meta.url),lines.join('\n')+'\n');
