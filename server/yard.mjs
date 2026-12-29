import fruit from '../js/village/fruit.js';
import {randomInt} from 'node:crypto';

// A homestead belongs to the organizer across trips. Only the transient part
// uses room pids. No participant can debit somebody's private character.
const prices={porch:90,well:120,garden:150,loft:240,terrace:190,lodge:300};
const works={porch:'Крыльцо',well:'Колодец',garden:'Вторая грядка',loft:'Мансарда',terrace:'Терраса',lodge:'Гостевой дом'};
const needs={loft:'porch',lodge:'loft',garden:'well'};
const cost=[170,120,70],product=['milk','wool','eggs'],animal=['Корову','Овцу','Курицу'];
const rate={greens:30,tomato:50,milk:60,wool:90,eggs:35};
const dishes=[{greens:1},{tomato:1,eggs:1},{milk:1,greens:1}],food=['Чай с мятой','Чуду с зеленью','Хинкал с айраном'];
export async function yardSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_yards(
    owner text PRIMARY KEY, rev integer NOT NULL, doc jsonb NOT NULL)`;
}
function fresh(){
  return {cash:760,works:{},beds:[null,null],pets:[null,null,null],bin:{greens:2,tomato:1,milk:1,wool:0,eggs:2},
    log:[],meals:0,cups:0,jobs:0,orders:0,harvest:0};
}
const moves=(b,tile)=>{
  const [a,bp]=tile;
  return !b.length?[true,false]:[b[0][0],b.at(-1)[1]].map(p=>a===p||bp===p);
};
const any=g=>g.hands[g.turn].some(q=>moves(g.board,q).some(Boolean));
function deal(g){
  const deck=[];
  for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)deck.push([a,b]);
  for(let i=27;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]]}
  g.board=[];g.hands={};g.pass=0;g.turn=g.ids[0];
  for(const id of g.ids)g.hands[id]=deck.splice(0,g.ids.length===2?7:5);
  g.deck=deck;
}
// Filter the private hands and the witness's memory on the server.
function view(y,me,rev,now,host,error){
  const {session,project,beds,pets,...state}=y;
  // Use persistent account IDs for contribution checks, never transmit them.
  state.beds=beds.map(v=>v&&({name:v.name,crop:v.crop,at:v.at,ready:v.ready}));
  state.pets=pets.map(v=>v&&({name:v.name,by:v.by,bond:v.bond,at:v.at,stroke:v.stroke,ready:v.ready,drink:v.drink,shorn:v.shorn,milk:v.milk,milkAt:v.milkAt,help:!!v.help}));
  const {room,game,...sessionState}=session;
  const result={...state,...sessionState,rev,host,now,error,project:project&&{key:project.key,step:project.step,author:project.author,design:project.design}};
  if(game){
    const {hands,deck,clue,...g}=game;
    if(hands){
      g.hand=hands[me]||[];g.stock=deck.length;
      g.sizes=Object.fromEntries(g.ids.map(id=>[id,hands[id].length]));
      if(me===g.turn&&g.phase==='play')g.canPlay=any(game);
    }
    if(g.kind==='silver'&&g.phase==='play'&&g.ids[g.step%2]===me)g.clue=clue;
    if(g.votes&&g.phase==='play')g.votes=g.votes[me]!=null?{[me]:g.votes[me]}:{};
    result.game=g;
  }
  return result;
}
function action(y,who,cmd,arg,players,now,host,uid){
  const s=y.session,g=s.game,me=who.pid,nick=who.heroName||who.name;
  const live=id=>players.find(p=>p.pid===id&&now-p.at<18000);
  const i=Number.isInteger(arg?.i)?arg.i:-1;
  const note=(line)=>{y.log.unshift({name:nick,line,at:now});y.log.length=Math.min(12,y.log.length)};
  const pay=n=>{if(y.cash<n)return false;y.cash-=n;return true};
  const enough=recipe=>Object.entries(recipe).every(([k,n])=>y.bin[k]>=n);
  const use=recipe=>{for(const [k,n] of Object.entries(recipe))y.bin[k]-=n};
  const fail='Уже изменилось. Проверь двор',poor='В кассе мало серебра. Продай продукты';
  const playing=g&&g.phase!=='done';
  if(cmd==='fill'){
    if(!live(me)||!who.wellLid||!fruit.beside(who,[-.501,1.78],1.12)||
       !Number.isFinite(arg?.start)||now-arg.start<3850||now-arg.start>22000||
       !(who.drawAt===arg.start||who.bucketFull))return 'Подойди к колодцу и набери воды';
    s.pails??={};s.filled??={};
    if(s.filled[me]>=arg.start||s.pails[me]>=fruit.capacity)return 'Ведро уже наполнено';
    s.pails[me]=fruit.capacity;s.filled[me]=arg.start;
    note('Колодец · полное ведро');return;
  }
  if(cmd==='fruit'){
    if(!live(me))return 'Подожди, пока восстановится связь';
    const error=fruit.apply(y,who,arg,now);
    if(error)return error;
    note(y.grove.line);return;
  }
  if(cmd==='orchard'){
    const key=['runner','samovar','garland'][i];
    if(!key||typeof arg.on!=='boolean')return fail;
    const items=y.orchard??={};
    if(!!items[key]===arg.on)return fail;
    const price=Object.hasOwn(items,key)?0:[60,120,90][i];
    if(!pay(price))return poor;
    items[key]=arg.on;
    note('Сад · '+['Дорожка на стол','Самовар','Гирлянда'][i]+(arg.on?' · поставлено':' · убрано')+(price?' −'+price:''));
    return;
  }
  if(cmd==='roomSwitch'){
    // Explicit positions are safe to retry after a competing yard edit.
    // 0..6 follow the floor plan, 7 is the kitchen end of the living room.
    const {key,on}=arg||{};
    if(!live(me)||who.inside!==21)return 'Зайди в дом и попробуй ещё раз';
    if(i<0||i>7||!['dark','closed'].includes(key)||typeof on!=='boolean'||
       key==='closed'&&(i===0||i===1))return fail;
    const settings=y.roomSettings??={};
    (settings[i]??={})[key]=on;
    return;
  }
  if(cmd==='furnish'){
    const titles=['Герань','Ковёр','Фонари','Гирлянда','Чеканный кувшин','Сундук','Картина','Верстак'];
    const value=arg?.value;
    if(i<0||i>=titles.length||![0,1,2,3].includes(value))return fail;
    y.decor??={};
    const owned=Object.hasOwn(y.decor,i);
    if(!owned&&!value||y.decor[i]===value)return fail;
    const price=owned?0:[60,100,140,180,220,260,310,390][i];
    if(!pay(price))return poor;
    y.decor[i]=value;
    note(titles[i]+' · '+['убрано','охра','бирюза','гранат'][value]+(price?' −'+price:''));
    return;
  }
  if(cmd==='build'){
    const k=arg?.key;
    if(!Object.hasOwn(prices,k)||y.project||y.works[k])return fail;
    if(needs[k]&&!y.works[needs[k]])return 'Сначала закончи «'+works[needs[k]]+'»';
    if(!pay(prices[k]))return poor;
    y.project={key:k,step:1,author:nick,design:arg.blue?1:0,first:uid};
    note(works[k]+' · материалы −'+prices[k]);return;
  }
  if(cmd==='work'){
    const v=y.project;
    if(!v||i!==v.step)return fail;
    if(uid!==v.first)v.team=true;
    if(++v.step===2){note(works[v.key]+' · каркас готов');return}
    y.works[v.key]=1+v.design;
    const bonus=v.team?40:0;
    y.cash+=bonus;note(works[v.key]+' · готово'+(bonus?' вместе +40':''));
    delete y.project;return;
  }
  if(cmd==='rent'){
    if(!y.works.lodge||y.rentUntil>now)return fail;
    if(!enough({eggs:1,greens:1}))return 'Для завтрака нужны яйцо и зелень';
    use({eggs:1,greens:1});y.rentUntil=now+90000;y.cash+=210;y.orders++;
    note('Гости из Дербента · +210 за ночь');return;
  }
  if(cmd==='plant'||cmd==='water'||cmd==='pick'){
    if(i!==0&&!(i===1&&y.works.garden))return fail;
    let b=y.beds[i];
    if(cmd==='plant'&&!b){
      y.beds[i]={crop:arg.red?'tomato':'greens',name:nick,by:uid};
      note(arg.red?'Помидоры посажены':'Зелень посеяна');return;
    }
    if(cmd==='water'&&b&&!b.at){
      b.at=now;b.ready=now+(b.crop==='greens'?16000:28000)*(y.works.well ? .5 : 1);
      if(uid!==b.by)b.help=true;
      note('Грядка '+(i+1)+' полита');return;
    }
    if(cmd==='pick'&&b?.ready<=now){
      const units=b.help||b.by!==uid?4:3;
      y.bin[b.crop]+=units;y.harvest+=units;y.beds[i]=null;
      note((b.crop==='tomato'?'Томаты':'Зелень')+' · +'+units);return;
    }
    return fail;
  }
  if(cmd==='sell'){
    const k=Object.keys(rate)[i];
    if(!k||!y.bin[k])return fail;
    y.bin[k]--;y.cash+=rate[k];note('На базаре · +'+rate[k]);return;
  }
  if(['pet','feed','stroke','drink','milk','collect'].includes(cmd)){
    if(i<0||i>2)return fail;
    const a=y.pets[i];
    if(cmd==='pet'&&!a){
      const n=typeof arg.name==='string'?arg.name.trim():'';
      if(!/^[\p{L}][\p{L} -]{0,13}$/u.test(n))return 'Имя от 1 до 14 букв';
      if(!pay(cost[i]))return poor;
      y.pets[i]={name:n,by:nick,bond:0};note(animal[i]+' зовут '+n+' · −'+cost[i]);return;
    }
    if(!a)return fail;
    if(!live(me)||!fruit.beside(who,fruit.animals[i],2.7))
      return 'Подойди к животному во дворе';
    const record=(op,n=0)=>{
      const other=(s.chore||[]).filter(c=>c.by!==me&&c.i!==i&&now-c.at<3000);
      s.chore=[{op,i,by:me,at:now,n},...other].slice(0,4);
    };
    if(cmd==='feed'&&!a.at){
      a.at=now;a.ready=now+[24000,30000,14000][i];a.care=uid;
      record(cmd);note(a.name+' у кормушки');return;
    }
    if(!a.at)return fail;
    if(cmd==='stroke'&&!a.stroke){
      a.stroke=now;a.ready=Math.max(now,a.ready-7000);a.bond++;a.help||=a.care!==uid;
      record(cmd);note(a.name+(i===2?' радостно кудахчет':' тянется к руке'));return;
    }
    if(cmd==='drink'&&!a.drink){
      if(!fruit.useWater(s,me))return 'Сначала набери воды из колодца';
      a.drink=now;a.ready=Math.max(now,a.ready-6000);a.help||=a.care!==uid;
      record(cmd);note(a.name+' пьёт из поилки');return;
    }
    const milking=cmd==='milk'&&i===0;
    if((milking||cmd==='collect'&&i!==0)&&a.ready<=now){
      if(milking){
        // A stroke names the level it starts from: delayed taps must not
        // advance a partner's next stroke, even across a reconnect.
        if(arg.level!==(a.milk||0)||now-a.milkAt<1900)return 'Дождись следующего движения';
        a.milk=arg.level+1;a.milkAt=now;a.help||=a.care!==uid;
        record(cmd,a.milk);
        if(a.milk<3){note(a.name+' · дойка '+a.milk+'/3');return}
      }else record(cmd);
      const n=1+(a.help||a.care!==uid?1:0)+(a.bond>0&&a.bond%3===0&&a.stroke?1:0);
      y.bin[product[i]]+=n;
      y.pets[i]={name:a.name,by:a.by,bond:a.bond};
      if(i===1)y.pets[i].shorn=now;
      note(a.name+' · '+['молоко','шерсть','яйца'][i]+' +'+n);return;
    }
    return fail;
  }
  if(cmd==='cook'){
    if(s.table||!dishes[i])return fail;
    if(!enough(dishes[i]))return 'Нужны продукты из кладовой';
    use(dishes[i]);s.table={dish:i,host:me,cook:nick,at:now};note(food[i]+' на столе');return;
  }
  if(cmd==='toast'||cmd==='reply'||cmd==='clear'){
    const t=s.table;
    if(!t)return fail;
    if(cmd==='clear'){
      if(!host&&t.host!==me&&live(t.host))return 'Убрать со стола может тот, кто накрыл';
      delete s.table;note('Стол убран');return;
    }
    if(i<0||i>2)return fail;
    if(cmd==='toast'&&t.toast==null){
      t.toast=i;t.by=me;t.author=nick;t.raised=now;note('Первый тост');return;
    }
    if(cmd==='reply'&&t.toast!=null&&t.reply==null){
      if(me===t.by)return 'Ответить должен другой гость';
      t.reply=i;t.guest=nick;t.cheers=now;
      const tip=[55,110,145][t.dish]+(y.works.terrace?30:0);
      y.meals++;y.cash+=tip;t.tip=tip;note('Общий стол · гости оставили '+tip);return;
    }
    return fail;
  }
  if(cmd==='start'){
    const kind=arg?.kind;
    if(playing||!['bones','silver'].includes(kind))return fail;
    s.game={kind,phase:'lobby',ids:[me],names:{[me]:nick},at:now};
    note(kind==='bones'?'Приглашение в домино':'Собирает команду за серебром');return;
  }
  if(!playing)return fail;
  const inGame=g.ids.includes(me),first=me===g.ids[0];
  if(cmd==='join'&&g.phase==='lobby'&&!inGame&&g.ids.length<(g.kind==='silver'?2:4)){
    g.ids.push(me);g.names[me]=nick;return;
  }
  if(cmd==='leave'&&(inGame||host||!live(g.ids[0]))){
    if(g.phase==='lobby'&&!first&&inGame){g.ids.splice(g.ids.indexOf(me),1);delete g.names[me];return}
    g.phase='done';g.result='Встреча прервана · касса не изменилась';return;
  }
  if(cmd==='begin'&&first&&g.phase==='lobby'&&g.ids.length>=2){
    if(!g.ids.every(live))return 'Дождись подключения всех игроков';
    g.phase='play';g.at=now;
    if(g.kind==='bones')deal(g);
    else Object.assign(g,{step:0,clue:randomInt(3),errors:0,path:[]});
    return;
  }
  if(g.phase!=='play'||!inGame)return fail;
  const next=()=>{g.turn=g.ids[(g.ids.indexOf(me)+1)%g.ids.length];g.at=now};
  if(g.kind==='bones'){
    if(me!==g.turn)return 'Ход другого игрока';
    const hand=g.hands[me],board=g.board;
    if(cmd==='draw'&&!any(g)&&g.deck.length){
      hand.push(g.deck.pop());g.last=nick+' берёт с базара';g.at=now;return;
    }
    if(cmd==='pass'&&!any(g)&&!g.deck.length){
      g.last=nick+' пропускает ход';g.pass++;
    }else if(cmd==='tile'&&hand[i]){
      const right=arg.right?1:0,tile=hand[i];
      if(!moves(board,tile)[right])return 'С этой стороны кость не подходит';
      hand.splice(i,1);
      if(board.length&&tile[1-right]!==board.at(right?-1:0)[right])tile.reverse();
      if(right)board.push(tile);else board.unshift(tile);
      g.pass=0;g.last=nick+' · '+tile.join(' : ')+(right?' справа':' слева');
    }else return 'Если есть подходящая кость, разыграй её';
    if(!hand.length||g.pass===g.ids.length){
      g.phase='done';
      const points=g.ids.map(id=>g.hands[id].reduce((n,[a,b])=>n+a+b,0));
      const best=Math.min(...points),top=!hand.length?[me]:g.ids.filter((_,j)=>points[j]===best);
      const result=top.length>1?'Ничья':'Победа · '+g.names[top[0]];
      g.result=(hand.length?'Рыба. ':'')+result;
      g.totals=Object.fromEntries(g.ids.map((id,j)=>[id,points[j]]));y.cups++;
      note('Домино · '+g.result);
    }else next();
    return;
  }
  // The witness and the person opening the next cache swap responsibilities.
  const witness=g.ids[g.step%2],runner=g.ids[1-g.step%2];
  if(g.step<3){
    const [x,z]=[[-9,13],[-445,-924],[101,92]][g.step];
    if(Math.hypot(who.x-x,who.z-z)>24||who.inside||who.car>=0||!live(me))return 'Сначала подойди к месту на улице';
    if(cmd==='signal'&&me===witness&&g.signal==null&&i>=0&&i<=2){
      g.signal=i;return;
    }
    if(cmd==='cache'&&me===runner&&g.signal!=null&&i>=0&&i<=2){
      if(i!==g.clue){
        g.errors++;delete g.signal;
        if(g.errors>=3){g.phase='done';g.result='Сторож унёс сундук. Три промаха, серебро осталось под замком';note(g.result)}
        return;
      }
      g.path.push(i);g.step++;g.clue=randomInt(3);delete g.signal;return;
    }
  }else if(cmd==='decide'&&[0,1].includes(i)){
    g.votes||={};
    if(g.votes[me]!=null)return fail;
    g.votes[me]=i;
    if(Object.keys(g.votes).length===2){
      const end=g.votes[witness]===g.votes[runner]?i:2;
      const bonus=[310,440,360][end]-55*g.errors;
      g.phase='done';g.ending=end;g.bonus=bonus;
      g.result=['Семья вернула поднос. Мастер подарил вам клеймо.','Подмену раскрыли на базаре. Купец вернул задаток.','Спор рассудила бабушка. Поднос вернули, копию оставили вам.'][end]+' +'+bonus+' ✦';
      y.jobs++;y.cash+=bonus;y.relic=end+1;note('Серебро найдено · +'+bonus);
    }
    return;
  }
  return fail;
}

export async function yard(sql,id,q,check){
  const {room,cmd,rev}=q;
  check(typeof room==='string'&&/^[A-Za-z0-9_-]{24}$/.test(room));
  const [r]=await sql`SELECT t.owner,t.players, y.doc,coalesce(y.rev,0) AS rev
    FROM kb_trips t LEFT JOIN kb_yards y ON y.owner=t.owner
    WHERE t.room=${room} AND t.players ? ${id} AND t.expires>now()`;
  check(r,409,'closed');
  if(q.hostSeat)check(q.hostSeat===r.players[r.owner].pid,409,'changed');
  const me=r.players[id],host=r.players[r.owner],now=Date.now(),y=r.doc||fresh();
  if(y.session?.room!==room)y.session={room};
  const show=(error)=>view(y,me.pid,r.rev,now,host.heroName||host.name,error);
  if(!cmd)return show();
  if(!Number.isInteger(rev)||rev!==r.rev)return {...show('Друг успел первым · двор обновлён'),conflict:true};
  const next=structuredClone(y);
  const err=action(next,me,cmd,q.arg,Object.values(r.players),now,r.owner===id,id);
  if(err)return show(err);
  // Lock the active room before accepting any spending. Old invites and
  // another tap on an earlier revision cannot transact on the household.
  const [ok]=await sql`WITH allowed AS (
    SELECT owner FROM kb_trips WHERE room=${room} AND owner=${r.owner} AND expires>now() AND players ? ${id} FOR UPDATE
  ), stored AS (
    INSERT INTO kb_yards(owner,rev,doc) SELECT owner,${rev+1},${JSON.stringify(next)}::jsonb FROM allowed
    ON CONFLICT(owner) DO UPDATE SET rev=excluded.rev,doc=excluded.doc
      WHERE kb_yards.rev=${rev} RETURNING owner,rev
  ) UPDATE kb_trips t SET players=jsonb_set(t.players,ARRAY[t.owner,'yardRev'],to_jsonb(stored.rev))
    FROM stored WHERE t.owner=stored.owner AND t.room=${room} RETURNING stored.rev`;
  if(!ok)return {...await yard(sql,id,{room},check),error:'Двор изменился · проверь результат',conflict:true};
  return view(next,me.pid,ok.rev,now,host.heroName||host.name);
}
