// Lossless transform. Adjacent points and triangle indices often differ by one.
// Group bytes of matching significance together before DEFLATE.
import {gunzipSync,gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
export const districts=['circle','road','square','tower','shop0','shop1','shop2'];
export function pack(key){
  const data=gunzipSync(readFileSync('site/circle/'+key+'.k12'));
  const out=Buffer.from(data);
  let p=0;
  for(;;){
    const n=data.readUInt32LE(p+4),t=data.readUInt32LE(p+8);p+=16;
    if(!n)break;
    for(let i=n-1;i>0;i--){
      const pos=p+i*12;
      for(let j=0;j<6;j+=2)data.writeUInt16LE((data.readUInt16LE(pos+j)-data.readUInt16LE(pos+j-12))&65535,pos+j);
    }
    for(let j=0;j<12;j++)for(let i=0;i<n;i++)out[p+j*n+i]=data[p+12*i+j];
    p+=n*12;
    const width=n>65535?4:2;let prev=0;
    for(let i=0;i<t;i++){
      const ix=data.readUIntLE(p+i*width,width);
      const delta=ix-prev;prev=ix;
      for(let j=0;j<width;j++)out[p+j*t+i]=delta>>>(j*8);
    }
    p+=t*width;
  }
  const compressed=gzipSync(out,{level:6,memLevel:9});
  writeFileSync('site/circle/'+key+'.kz',compressed);
  return compressed.length;
}
