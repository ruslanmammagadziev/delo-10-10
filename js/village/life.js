// Local life uses stable addresses. Only the paths near the player need
// simulation objects; itineraries elsewhere can be sampled at any time.
window.KubachiLife=function(ui){
  const {world,p,trip,h,pedestrians,spots,save,toast}=ui;
  const {sin,cos,hypot,min,max,abs,floor,atan2,PI}=Math;
  const sites=window.KubachiLanes;
  const mix=i=>{i=Math.imul(i^(i>>>16),0x45d9f3b);i=Math.imul(i^(i>>>16),0x45d9f3b);return (i^(i>>>16))>>>0};
  const first=['Зайнаб Мадина Рукият Зухра Патимат Хадижат Айшат Халисат Марьям Асият Саида Аминат Жаннат Калимат Умукусум Наида Зарема Меседу Патина Мумина'.split(' '),
    'Абдулла Расул Шамиль Магомед Арсен Ибрагим Исмаил Мурад Рамазан Касум Али Камиль Халид Омар Малик Рашид Иса Абакар Давуд Муса Гасан Махач'.split(' ')];
  const acts=['чай','гравировка','абрикосы','выпечка','ковёр','вода','фотография','саженцы','ремонт','вышивка','рисование','разговор'];
  const shift=['Утро','День','Вечер','Поздний вечер'];
  const memory=h.neighbours??={ties:{},book:[]};
  const near=(x,z)=>hypot(x-p.x,z-p.z);
  const bucket=(x,z)=>floor(x/48)*5000+floor(z/48);
  const blocks=new Map(),living=new Set(),cache=new Map();
  const special=[2,3,6,7,10,6,1,11,11,6,5,1,2,4,9,8,0,8,6,7,7];
  const pools=[[3,5,2,7,0,9,8,4],[1,2,8,9,4,10,7,3,5,6],[0,3,9,11,2,6,10],[11,0,9,10,11]];
  function clock(){
    if(trip.state?.started){
      const s=max(0,(trip.now()-trip.state.started)/1000);
      const t=s+270;
      return {day:1+floor(t/2227.5),hour:7.5+(t%2227.5)/135,time:s};
    }
    return {day:h.day,hour:h.hour,time:(h.day-1)*2227.5+(h.hour-7.5)*135};
  }
  function identity(id){
    const site=id>>1,side=id&1,n=mix(id+661),seed=mix(site+909);
    const sex=((seed%5<2?1:0)+side)%2,old=n%7===0;
    const hero=old?(sex?4:3):0;
    const look=hero?sex?4:1:(sex?[2,4,5]:[0,1,3])[floor(n/97)%3];
    const name=first[sex][floor(n/53)%first[sex].length];
    return {id,site,name,look,hero,profile:floor(n/31)%6,age:old?62+n%18:20+n%38,
      role:side,pace:.84+(n%49)*.01,temper:n%4,seed:n};
  }
  for(let i=0;i<sites.length;i++){
    const [x,z]=sites[i],key=bucket(x,z);
    if(!blocks.has(key))blocks.set(key,[]);
    blocks.get(key).push(i);
  }
  function activity(i,c=clock()){
    const [x,z,,district]=sites[i],key=mix(144+i);
    const period=c.hour<10+(key%70)/100?0:c.hour<16.2+(key%130)/100?1:c.hour<21+(key%90)/100?2:3;
    let job;
    const at=spots[district],distance=at?hypot(x-at[0],z-at[1]):999;
    if(window.KubachiLaneFields?.has(i)||district===20||distance>155&&i%3===0)job=period>=2?[11,6][(i+c.day)%2]:[6,7,5][(i+period+c.day)%3];
    else if(distance<36&&period===1)job=special[district];
    else if(distance<36&&period===0)job=[0,3,10,7,10,6,8,5,11,6,5,8,2,4,9,8,0,8,6,6][district];
    else if(distance<36&&period===2)job=[0,0,6,0,6,0,11,11,11,0,11,9,3,0,0,11,0,11,6,11][district];
    else job=pools[period][(key+3*c.day)%pools[period].length];
    return {job,period,label:acts[job],when:shift[period]};
  }
  const person=(id)=>cache.get(id)??(cache.set(id,identity(id)),cache.get(id));
  let current=[],locals=[],desks=[],nextScan=-1,oldX=Infinity,oldZ=Infinity;
  const book=window.KubachiLaneStories({...ui,sites,person,activity,clock,memory,near,mix});
  const art=window.KubachiLaneArt?.(ui.T,world);
  function clear(){
    for(const id of living)pedestrians.forget(id);
    living.clear();locals=[];current=[];desks=[];art?.clear();nextScan=-1;book.focus(null);
  }
  function dayPath(i){
    const [x,z,a,,bx,bz,cx,cz]=sites[i],u=cos(a),v=sin(a),X=x+1.65*u,Z=z+1.65*v;
    if(!world.ready(x,z)||!world.ready(X,Z))return;
    const q={x,z,a,car:-1,inside:0};
    const safe=(x,z)=>{
      const floor=world.ground(x,z);
      if(floor==null||!world.pass(q,x,z))return false;
      const step=world.walkFloor?.(x,z,floor+.34);
      return !(step>floor+.24)&&(!world.footPass||world.footPass(q,x,z,floor));
    };
    if(!safe(x,z)||!safe(X,Z))return;
    if(world.walkCeiling?.(x,z,world.ground(x,z))<world.ground(x,z)+12)return;
    function leg(s,t){
      const l=hypot(s-X,t-Z);
      let len=0;
      let last=world.ground(X,Z);
      for(let j=.21;j<l+.2;j+=.21){
        const d=min(l,j);
        const a=X+(s-X)*d/l,b=Z+(t-Z)*d/l,y=world.ground(a,b);
        if(!safe(a,b)||abs(y-last)>.217)break;
        len=d;last=y;
      }
      return [len,(s-X)/l,(t-Z)/l];
    }
    return {i,x,z,a,X,Z,b:leg(bx,bz),c:leg(cx,cz)};
  }
  function scan(c){
    const close=[],past=new Map(current.map(r=>[r.i,r]));
    for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
      for(const i of blocks.get(bucket(p.x+48*x,p.z+48*z))||[]){
        const d=near(...sites[i]);
        if(d<(past.has(i)?59:53))close.push([i,d-(past.has(i)?4:0)-(book.wanted(i)?12:0)]);
      }
    }
    close.sort((a,b)=>a[1]-b[1]);current=[];
    for(const [i] of close){
      const row=past.get(i)||dayPath(i);
      if(row)current.push(row);
      if(current.length>=5)break;
    }
    nextScan=c.time+.43;oldX=p.x;oldZ=p.z;
  }
  // The visitor goes to two different addresses, waits to collect an
  // order, returns to talk, then heads home. Stops are part of the clock.
  function sample(row,c,who,period){
    const {X,Z,b}=row,second=row.c,pace=who.pace;
    const [l,u,v]=b,[r,U,V]=second;
    const A=l/pace,B=r/pace,wait=5+who.seed%10,visit=11+period*3;
    const length=2*A+2*B+2*visit+wait*2;
    let t=(c.time+who.seed%85)%length;
    for(const [dur,start,speed,x,z] of [[A,0,pace,u,v],[wait,l,0,u,v],[A,l,-pace,u,v],[visit,0,0,0,0],
      [B,0,pace,U,V],[wait,r,0,U,V],[B,r,-pace,U,V],[visit,0,0,0,0]]){
      if(t>=dur){t-=dur;continue}
      const d=start+speed*t,dir=speed<0?-1:1;
      return {x:X+x*d,z:Z+z*d,a:speed?atan2(z*dir,x*dir):!start?row.a+PI:atan2(-z,-x),
        speed:abs(speed),visiting:!start&&!speed,returning:speed<0};
    }
    return {x:X,z:Z,a:row.a+PI,speed:0};
  }
  function step(dt,cars){
    if(p.inside||p.duelling||p.climb||p.hover||!world.ready(p.x,p.z)){clear();return []}
    const c=clock();
    if(nextScan<0||c.time>nextScan||c.time<nextScan-1||near(oldX,oldZ)>6)scan(c);
    const seen=new Set(),list=[],scenes=[];
    let best=Infinity,focus;
    const yaw=ui.view?.()??p.a??0;
    const append=(row,who,pose,state)=>{
      const {id,name,look,profile,hero}=who,pid='local:'+id;
      const d=near(pose.x,pose.z);
      if(d>58||d>48&&!living.has(pid))return;
      const knitter=look===0||hero===3?1+floor(who.seed/59)%4:0;
      const q={pid,name,look,profile,hero,knitter,car:-1,inside:0,...pose};
      const obj=pedestrians.resident(q,cars,dt);
      const actual=near(obj.x,obj.z);
      obj.localId=id;obj.lane=row.i;obj.stage=state;obj.clock=c.time;
      obj.busy=!obj.hit&&!obj.heard&&!obj.bump&&hypot(obj.x-pose.x,obj.z-pose.z)<.19;
      obj.activity=who.role?pose.visiting?11:pose.returning?2:state.job===6?6:11:state.job;
      obj.greet=book.response(row.i);obj.chatting=false;
      const low=obj.activity===5||obj.activity===7;
      const cycle=.5+.5*sin((c.time+id*3.67)*2.2);
      // The portrait rig anchors the feet and drapes the skirt after bending.
      obj.drawing=obj.busy&&!obj.greet&&!who.role&&![6,11].includes(obj.activity)?
        {bend:low?.52+.168*cycle:.135+.04*cycle,crouch:low?.125+.038*cycle:0,reach:low?.95:.37}:null;
      obj.laneArt=art;
      obj.range=actual;
      if(obj.busy&&!who.role&&obj.greet)obj.a=atan2(p.z-obj.z,p.x-obj.x);
      if(obj.busy&&who.role&&pose.visiting)obj.a=row.a+PI;
      const facing=((obj.x-p.x)*cos(yaw)+(obj.z-p.z)*sin(yaw))/max(.001,actual);
      const score=actual-1.35*facing-(book.wanted(row.i)?3.2:0);
      if(!obj.hit&&actual<3.15&&score<best&&Math.abs((world.ground(obj.x,obj.z)??0)-(p.footY??world.ground(p.x,p.z)??0))<1.55){
        const good=[.25,.5,.75].every(k=>world.pass({car:-1,a:p.a,inside:0,x:p.x,z:p.z},p.x+(obj.x-p.x)*k,p.z+(obj.z-p.z)*k));
        if(good){best=score;focus=obj}
      }
      seen.add(pid);list.push(obj);
    };
    desks=[];
    for(const row of current){
      const i=row.i,far=near(row.x,row.z);
      // Don't swap the table and its contents under the player's hands.
      if(!row.schedule||far>25)row.schedule=activity(i,c);
      const task=row.schedule;
      const job=book.work(i,task.job),state={...task,job,label:acts[job]};
      const late=task.period===3;
      if(late&&i%3===0&&!book.wanted(i)&&current.length>1&&row!==current[0]&&!living.has('local:'+2*i))continue;
      const hosted=ui.kin?.()?.hostAt(i);
      if(!hosted)append(row,person(2*i),{x:row.x,z:row.z,a:row.a,speed:0},state);
      if((hosted||!late||job===11||living.has('local:'+(2*i+1)))&&far<45){
        const who=person(2*i+1);
        const pose=hosted||job===11?{x:row.X,z:row.Z,a:row.a+PI,visiting:true,speed:0}:sample(row,c,who,0);
        append(row,who,pose,state);
        if(pose.visiting&&list.at(-2)?.localId===2*i){
          const owner=list.at(-2);
          owner.chatting=true;owner.drawing=null;
        }
      }
      if(far<43){
        const props={...row,job,day:c.day,night:c.hour>18.4,t:c.time};
        scenes.push(props);
        if(job!==6&&job!==11)desks.push(props);
      }
    }
    list.sort((a,b)=>a.range-b.range);
    // Keep the detailed hand rigs for face-to-face conversations. A fast
    // pass in a car shouldn't assemble and tear down several portraits.
    const driving=p.car>=0||p.ride,velocity=driving?abs(p.speed||0):0;
    let detailed=0;
    for(const u of list){
      if(u===focus&&ui.talking?.()){u.chatting=true;u.drawing=null}
      const was=u.portrait;
      const radius=velocity>10?0:velocity>5?5:driving?7:10;
      const cap=velocity>5?1:u.range<6?3:2;
      u.portrait=!!u.hit||!!u.bump||u.range<radius+(was&&radius?2.5:0)&&detailed<cap;
      if(u.portrait)detailed++;
    }
    for(const id of living)if(!seen.has(id))pedestrians.forget(id);
    living.clear();for(const id of seen)living.add(id);
    locals=list;art?.update(scenes);
    book.focus(focus);
    return list;
  }
  // The driver already chose the active yards and character detail.
  // Reuse the same batched figures, wardrobe, workbenches and gestures,
  // without stepping a second pedestrian simulation on the passenger.
  function mirror(actors,delay){
    const scenes=[],c=clock();
    for(const q of actors){
      if(q.localId==null)continue;
      const id=q.localId,i=floor(id/2),site=sites[i];
      if(!site)continue;
      const [x,z,a]=site;
      if(near(x,z)>65)continue;
      const who=person(id);
      q.lane=i;q.clock=c.time-delay;q.laneArt=art;
      q.knitter=q.look===0||q.hero===3?1+floor(who.seed/59)%4:0;
      const low=q.activity===5||q.activity===7;
      const cycle=.5+.5*sin((q.clock+id*3.67)*2.2);
      q.drawing=q.busy&&!q.greet&&!who.role&&![6,11].includes(q.activity)?
        {bend:low?.52+.168*cycle:.135+.04*cycle,crouch:low?.125+.038*cycle:0,reach:low?.95:.37}:null;
      if(near(x,z)<43&&!scenes.some(r=>r.i===i))scenes.push({i,x,z,a,job:q.job});
    }
    desks=scenes.filter(r=>r.job!==6&&r.job!==11);
    art?.update(scenes);
  }
  function blocked(q,x,z,r,y){
    if(q.inside||q.car>=0&&q.hover)return false;
    for(const row of desks){
      const u=cos(row.a),v=sin(row.a),dx=x-row.x,dz=z-row.z;
      if(abs(dx)>r+2||abs(dz)>r+2)continue;
      const floor=world.ground(row.x,row.z);
      if(y>floor+.85||y<floor-1.45)continue;
      if(abs(dx*u+dz*v-.63)<.30+r&&abs(dz*u-dx*v)<.79+r)return true;
    }
    return false;
  }
  return {sites,person,activity,clock,step,clear,mirror,blocked,...book,get art(){return art},get actors(){return locals},
    hit(npc,force){book.offend(npc,force);h.rep-=force>=3.45?2:1;save();ui.voice?.neighbour(npc,'Эй, куда же ты?',{pid:npc.pid,recording:['home',2]})}};
};
