// Compile recorded lines into short on-demand sprites, keeping the WAVs
// and the Sound session files out of the published game.
import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.argv[2]||'../voice',overlay=process.argv[3];
const rows=JSON.parse(read(join(root,overlay||'sources.json')));
const rate=24000,db=overlay?JSON.parse(read('js/village/voice_index.js','utf8').split('KubachiSpeech=')[1].trim().slice(0,-1)):{hello:[],greetings:[]},facts=[];
// Overlay only the specified takes. Keep approved clips and entry points byte-identical.
if(overlay&&rows.some(r=>r.id==='cop'))throw Error('Protected police track');
const cmd=(args,input)=>{
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error',...args],{input,maxBuffer:20000000});
  if(r.status)throw Error(String(r.stderr));return r.stdout;
};
const key=t=>t.trim().replace(/[«»]/g,'').replace(/\s+/g,' ');
for(const {id,batch,wav,entries} of rows){
  if(!wav)throw Error('Missing '+batch);
  const table=db[id]??={};
  const mask=id==='mask'||id==='h5',pitch=batch.startsWith('benchTalk')?1:batch.startsWith('bench')?[.936,.905,.917,.887][Number(batch.at(-1))]:id==='mask'?1.09:id==='h5'?1.135:id==='h3'?.961:id==='h4'?.94:1;
  const path=join(root,wav);
  const wavdata=cmd(['-i',path,'-ac','1','-ar',String(rate),'-f','s16le','-']);
  const samples=new Int16Array(wavdata.buffer,wavdata.byteOffset,wavdata.length/2);
  // Place edits in the quietest 74 ms between consecutive takes.
  function cut(t){
    let best=Infinity,out;
    for(let s=t-.295;s<t+.295;s+=.005){
      let sum=0;
      const centre=Math.round(s*rate);
      for(let i=centre-888;i<centre+888;i+=4)sum+=samples[i]**2;
      const weight=sum/444+((t-s)*60)**2;
      if(weight<best){best=weight;out=centre}
    }
    if(best>260**2)console.log('Check join',batch,t,best.toFixed());
    return out;
  }
  const cuts=[0,...entries.slice(1).map((q,i)=>cut((entries[i].end+q.start)/2)),samples.length];
  let group=[],span=0;
  function flush(){
    if(!group.length)return;
    const input=Buffer.concat(group.map(q=>q.data));
    const fx='highpass=f=86,acompressor=threshold=0.19:ratio=2.8:attack=5:release=90:makeup=1.22,'+
      (mask?'equalizer=f=1150:t=q:w=1.2:g=3,vibrato=f=5.9:d=0.29,':!batch.startsWith('benchTalk')&&(id==='h3'||id==='h4'||batch.startsWith('bench'))?'vibrato=f=4.9:d=.19,tremolo=f=5:d=.13,':'')+
      (pitch!==1?'asetrate='+Math.round(rate*pitch)+',aresample=24000,':'')+
      'alimiter=limit=.89:latency=1';
    const audio=cmd(['-f','s16le','-ar','24000','-ac','1','-i','-','-af',fx,'-b:a','64k','-f','mp3','-'],input);
    if(audio.length<1000)throw Error('Empty audio '+batch);
    const file='v'+id+'-'+createHash('sha256').update(audio).digest('hex').slice(0,10);
    const dest='site/audio/'+file+'.mp3';
    if(!existsSync(dest))write(dest,audio);
    let offset=0;
    for(const {text,data} of group){
      const length=data.length/2/rate/pitch;
      // MP3 delay at 24 kHz with pipe output (no Xing header).
      table[key(text)]=[file,Math.round(offset*1000)+46,Math.floor(length*1000)];
      if(!overlay&&id.startsWith('h')&&text===rows.find(r=>r.id===id).entries[0].text)db.hello[+id[1]-1]=text;
      facts.push([batch,file,text]);offset+=length;
    }
    group=[];span=0;
  }
  for(const [i,q] of entries.entries()){
    // Keep the original timing boundaries on either side of rejected takes.
    if(q.skip)continue;
    if(batch.startsWith('town')&&(
      /^townh[1-5]$/.test(batch)&&(i===entries.length-1||i===entries.length-3)||
      ({townstop:[2,14],townblue:[1,4],towngold:[4],townradio0:[4,9],townradio1:[2,15],townfix0:[0,8,9]})[batch]?.includes(i)
    ))continue;
    if(batch==='bluea0'&&(i===1||i===3))continue;
    if(!batch.startsWith('take')&&rows.some(r=>r.id===id&&r.batch.startsWith('take')&&r.entries.some(v=>v.text===q.text)))continue;
    let start=cuts[i],end=cuts[i+1];
    if(batch.startsWith('bench')||batch.startsWith('town')){
      // Preserve a breath, but not the long studio gaps from two
      // consecutive takes when alternating between speakers.
      const audible=s=>{let sum=0;for(let n=0;n<480;n++)sum+=samples[s+n]**2;return sum>480*252*252};
      let a=start,b=end;
      while(a+480<b&&!audible(a))a+=480;
      while(b-480>a&&!audible(b-480))b-=480;
      start=Math.max(start,a-2280);end=Math.min(end,b+3000);
    }
    const duration=(end-start)/rate;
    if(span+duration>24)flush();
    const data=Buffer.from(wavdata.subarray(start*2,end*2));
    const pcm=new Int16Array(data.buffer,data.byteOffset,data.length/2);
    // Match short calls from different sessions while retaining the
    // dynamics within each line. Avoid amplifying the spaces between words.
    if(batch.startsWith('townk')||batch.startsWith('benchTalk')){
      let sum=0,n=0,high=1;
      for(const x of pcm)if(Math.abs(x)>320){sum+=x*x;n++;high=Math.max(high,Math.abs(x))}
      const gain=Math.min(3.2,25500/high,2680/Math.sqrt(sum/Math.max(n,1)));
      if(n)for(let j=0;j<pcm.length;j++)pcm[j]=Math.round(pcm[j]*gain);
    }
    let peak=0;
    for(let j=0;j<pcm.length;j++){
      peak=Math.max(peak,Math.abs(pcm[j]));
      if(j<240||j>pcm.length-240)pcm[j]*=Math.min(1,j/240,(pcm.length-1-j)/240);
    }
    if(peak<450)throw Error('Silent '+batch+' '+i);
    group.push({text:q.text,data});span+=duration;
  }
  flush();
}
if(!overlay)for(let i=0;i<9;i++)db.greetings[i]=rows.filter(q=>q.id==='r'+i&&!q.batch.includes('a')&&!q.batch.startsWith('town')).at(-1).entries.at(-1).text;
// A full rebuild must retain the approved edit points (including splices).
// The review manifest lives with the private sources. Overlay work is staged
// separately so a failed audition cannot change the runtime speech index.
const reviewed=join(root,'reviewed.json');
if(!overlay&&existsSync(reviewed)){
  const {changed,omit}=JSON.parse(read(reviewed));
  for(const [id,entries] of Object.entries(changed)){
    for(const cut of Object.values(entries)){
      for(const [file] of Array.isArray(cut[0])?cut:[cut]){
        if(!existsSync('site/audio/'+file+'.mp3'))throw Error('Missing reviewed clip '+file);
      }
    }
    Object.assign(db[id]??={},entries);
    for(const line of omit[id])delete db[id][line];
  }
}
write(overlay?join(root,'audition.js'):'js/village/voice_index.js','// Generated by tools/pack_speech.mjs\nwindow.KubachiSpeech='+JSON.stringify(db,null,0).replaceAll('],"','],\n"')+';\n');
console.log(facts.length,'lines',new Set(facts.map(q=>q[1])).size,'sprites');
