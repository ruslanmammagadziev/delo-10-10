import {readFileSync as read} from 'node:fs';
import {compileFunction} from 'node:vm';
global.window=global;global.addEventListener=()=>{};
const source=n=>read('js/village/'+n+'.js','utf8').replaceAll('\r','');
for(const n of ['voice_index','street_voices','voices','turns','missions','memory','courier','mystery','road_lines'])compileFunction(source(n))();
const section=(file,from,to)=>compileFunction('return '+source(file).split(from)[1].split(to)[0])();
const pitches=section('crew','const pitches=',';\n');
const events=section('family','const events=',';\n');
const memory=KubachiMemory({town:{trust:[0,0,0]},silver:0});
const stories=[...memory.editions,...events.map(([title,text,a,b])=>({title,text}))];
const roles={Амин:'amin',Хранительница:'keeper',Пальтар:'mask',Тренер:'coach',Фотограф:'photo'};
const out={},say=(id,text)=>{if(!text||typeof text!=='string')throw Error(id+' '+text);const k=roles[id]|| (typeof id==='number'?'r'+id:id);(out[k]??=new Set()).add(text.trim())};
global.record=(id,lines)=>{for(const [who,text] of lines)say(who?id:'hero',text)};
compileFunction(source('encounters').replace('function scene(id,title,lines,extra={}){','function scene(id,title,lines,extra={}){return record(id,lines);'))();
const q={},jobs=KubachiCourier.jobs,missions=KubachiMissions,f=KubachiEncounters({q,jobs,missions});
const R=KubachiRoadLines;
for(const [,t] of R.choices)say('hero',t);
for(let k=0;k<8;k++){
  f.chapter(k);
  if(k<7){q.asked=0;f.progress(k);q.asked=1;f.progress(k)}
}
for(const i of [0,1])for(const j of [0,1])f.ending(i,j);
for(const foot of [false,true])for(let i=0;i<(foot?11:4);i++){
  f.depart(i,foot);f.arrival(i,foot);f.handoff(i,foot);
}
for(const kind of ['story','box','forge','case0','case1',...Array.from({length:11},(_,i)=>'race'+i),...jobs.map((_,i)=>'job'+i),...KubachiTurns.family.map((_,i)=>'family'+i),...stories.map((_,i)=>'council'+i)]){
 const i=Number(kind.replace(/^\D+/,''));
 const desc=kind.startsWith('family')?KubachiTurns.family[i][1]:kind.startsWith('council')?stories[i].text:kind.startsWith('race')?missions.courses[i].brief:kind.startsWith('job')?jobs[i].line:pitches[kind];
 for(const phase of Array.from({length:kind==='story'?9:3},(_,i)=>i))for(const status of ['live','done'])for(const choice of [0,1]){
  f.team({kind,phase,status,members:[0,1],choice,address:choice},0,null,choice,kind,desc,stories);
 }
}
for(const e of memory.editions){say(e.i,e.text);for(const a of e.options)say(e.i,a[3])}
for(const t of ['Поднеси к свету. Видишь, как сходится узор?','А как всё было по-твоему?','Что здесь случилось?','Поехали. Ящик довезу лично.','Заказ от Расула. Всё на месте?','Я уже выхожу!','Всё, стою.','А предупреждением обойдёмся?'])say('hero',t);
say(3,'Вот теперь пара. Обе забираю!');
say(0,'К школе до четырёх! И не съешь по дороге.');say(0,'К отелю до шести. Только как я теперь детям в глаза посмотрю?');
say(3,'Дети ждали у окна. Физрук уже бежит за последним абрикосом!');say(4,'На десерт успели. Что я слышу про обещание школьникам?');
for(const i of [3,4])say(i,'Ох, к обеду не успели. Ладно, сварим компот.');
for(const i of [0,1,2,3,4,5,6,7,8])say(i,'А вот и чай!');
const greetings=['Поможешь выбрать абрикосы? Только самые сладкие!','Показывай, что у тебя за узор.','Не двигайся! Отличный кадр.','Иди сюда, я тебе кое-что покажу.','Заходи, пока самовар горячий!','Тебе кофе как обычно?','Ну что, пойдём к нашим?','Заходи, родная душа!','Давай до башни наперегонки!'];
greetings.forEach((t,i)=>say(i,t));
say('keeper','Лови ключ!');
for(const t of ['Сыграем? Только маску мою не трогай!','Эй, куда пошли? Танцевать кто будет?','Поймай сначала, потом поговорим!'])say('mask',t);
const heroes=['Ну что, посмотрим, как там наши?','Погнали! Кто за мной?','Так, детки, дорогу бабушке!','Давно я по этим улицам не гулял.','Ну всё, прячьте свои тапочки! Я на свадьбу!'];

for(const t of R.opening) t.forEach((line,i)=>say(i===1?'gold':'blue',line));
for(const t of R.endings) t.forEach((line,i)=>say(i?'gold':'blue',line));
say('blue',R.owner);
say('blue','Эй, полегче! Тут люди вообще-то!');say('blue','Да ты на бампер посмотри!');
for(const gag of section('journey','const gags=',';\n'))for(const i of [0,3,4])say('mask',gag[i]);
for(const t of ["Эй, на танец выходят пешком!","Папаху повезёшь? Только сдавай назад!","Попробуй повторить!","Кто последний до башни, тот моет посуду!"])say('mask',t);
for(const t of ["Говорят, даже свадебные подарки теперь продают!","На свадьбе даже музыканты забыли играть. Все смотрели на пару!","На двоих один чайник заварили, а соседка уже столы для свадьбы считает.","В старом сундуке вроде нашли клад.","На площади спорят, кто видел всё первым."])say('r7',t);
const perm=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
for(const order of perm)for(const marks of perm)for(const k of [0,1]){
  const plot=KubachiMystery.story(k,{order,marks});
  plot.clues.forEach((line,n)=>say((k?[5,2]:[1,0])[n],line));
  say(k?2:1,plot.explain);
}
for(const [,lead,a,b] of section('coffee','const tales=',';\n')){
  for(const t of [lead,a[1],b[1]])say(5,t);
}
for(const line of ['Повернись, руки за спину.','Давай спокойно, без рывков.','Машина вернётся хозяину. На этот раз без штрафа.','На этот раз обойдёмся предупреждением.',...['За угон','За опасную езду','За погоню и опасную езду'].map(t=>t+' выпишем штраф.')])say('cop',line);
heroes.forEach((t,i)=>{say('h'+(i+1),t);for(const line of out.hero)say('h'+(i+1),line)});
delete out.hero;
const voice=KubachiVoices({hero:1},{quiet:true});
let count=0,missing=[];
const files=new Map();
for(const [id,lines] of Object.entries(out))for(const line of lines){
  const q=voice.find(id,line);
  if(!q)missing.push(id+' '+line);
  else for(const [file,start,duration] of q){
    if(!files.has(file))files.set(file,read('site/audio/'+file+'.mp3').length);
    if(!(start>=0&&duration>300&&files.get(file)/8>=start+duration-2))throw Error('Invalid clip '+file+' '+line);
  }
  count++;
}
if(missing.length)throw Error(missing.length+' missing lines\n'+missing.join('\n'));
let shown=false;
voice.speak(0,greetings[0],{fallback:()=>shown=true});
if(!shown)throw Error('No captions when muted');
console.log(count,'dialogue variants,',files.size,'voice files OK');
