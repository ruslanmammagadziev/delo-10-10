// The same floor plan drives the geometry, the feet, the camera and both kinds of online play.
// Origin is the centre of the restaurant, the glazed facade looks south (+z).
window.KubachiHotel=(()=>{
  const {min,max,abs,PI,hypot,sin,cos}=Math;
  const tables=[[-14,6.65],[-9.5,6.65],[-5,6.65],[-.5,6.65],[4,6.65],[8.5,6.65],[13,6.65],
    [-12,-.2,1],[-5,-.4,1],[4.5,-.4,1],[11,-.4,1],[-16.1,-5.7],[15.9,3.18]];
  const chairs=[];
  for(const [x,z,r] of tables)for(const d of [-1,1]){
    chairs.push([x+d*(r?1.38:1.26),z,d<0?0:PI]);
    if(r)chairs.push([x,z+d*1.38,-d*PI/2]);
  }
  for(const z of [2.3,6.24])for(const side of [-1,1])chairs.push([-15.86,z+.6*side,PI]);
  const plants=[[-18,8.7],[-18,-2.8],[-14,-8.7],[-4.7,-8.5],[7.3,-4.32],[17.7,8.72],[17.5,-2]];
  const cols=[-11.8,-2.75,6.25,15.2],lounges=[-15,-11.8,-8.6,-5.4,-2.2,1,4.2,7.4,10.6,13.8];
  const baths=[[-14,'Хамам'],[-5,'Сауна']];
  const pool=(x,z)=>abs(x+1.5)<12.5&&abs(z-1.6)<3.9;
  const stairs=(x,z)=>z< -5.38&&z> -8.55&&x>8&&x<16;
  const height=q=>stairs(q.ix,q.iz)?-.16*Math.min(25,1+Math.floor((q.ix-8)/.32)):q.lower?-4:0;
  const swimming=q=>q.inside===8&&q.lower&&pool(q.ix,q.iz);
  const wet=q=>q.inside===8&&q.lower&&!stairs(q.ix,q.iz)&&q.ix<15.95;
  const furniture=[[],[]];
  const add=(level,x,z,w,d)=>furniture[level].push([x,z,w*.5,d*.5]);
  for(const [x,z,r] of tables)add(0,x,z,r?1.83:1.65,r?1.83:1.16);
  for(const [x,z] of chairs)add(0,x,z,.59,.56);
  for(const [x,z] of plants)add(0,x,z,.65,.65);
  for(const x of cols){add(0,x,4.25,.48,.54);add(1,x,-2.94,.5,.5)}
  add(0,-9.6,-7.4,6.2,1.42);add(0,4.4,-8.61,4.1,1);add(0,-18.28,4.28,1.44,7.83);
  for(const z of [2.3,6.24])add(0,-16.97,z,1,2.55);
  add(0,17.92,1.23,1.8,4.5);add(0,-17.3,-8.53,3.1,1.4);
  for(const x of lounges)add(1,x,7.69,.84,1.99);
  for(const [x] of baths){
    add(1,x-4.5,-7,.16,5.6);add(1,x,-8.69,8.8,1.37);
    for(const d of [-1,1])add(1,x+d*2.83,-4.54,3.34,.18);
  }
  add(1,-17,-6.42,.85,.85);add(1,-11,-6.42,.85,.85);add(1,-1.64,-6.2,1.2,1);
  add(1,-.5,-7,.16,5.6);add(1,3.33,-8.76,6.7,1);
  function pass(x,z,lower,r=.26){
    if(abs(x)>19-r||abs(z)>9.65-r)return false;
    // Rail, closed end and stair landing. Both landings share the same shaft.
    if(x>8-r&&z> -8.68-r&&z< -5.25+r){
      if(z<=-8.55+r||z>=-5.38-r)return lower&&x>16+r;
      if(!lower&&x>=16.03||lower&&x<8)return false;
    }
    if(lower&&x<=8&&x>7.72-r&&z< -5.22+r)return false;
    if(!lower&&x>8-r&&z< -8.55)return false;
    for(const [u,v,w,d] of furniture[+!!lower])if(abs(x-u)<w+r&&abs(z-v)<d+r)return false;
    return true;
  }
  function move(p,dx,dz){
    if(p.sitting)return false;
    let ok=false;
    for(const [a,b] of [[dx,0],[0,dz]]){
      if(!a&&!b)continue;
      const x=p.ix+a,z=p.iz+b;
      if(!pass(x,z,p.lower))continue;
      if(stairs(p.ix,p.iz)||stairs(x,z)){
        if(z< -5.38&&z> -8.55)p.lower=x>=12;
      }
      p.ix=x;p.iz=z;ok=true;
    }
    return ok;
  }
  const menu=[['Хинкал','Говядина, бульон и чесночный соус'],['Чуду','Тонкие лепёшки с зеленью и творогом'],['Курзе','С мясом и сметаной'],['Ботишал','С картофелем и тянущимся сыром'],['Горный чай','Чабрец и абрикосовое варенье']];
  function service({p,cam,b,sheet,list,toast,trip,live,close,reset,walk}){
    let prev=null,meal=0;
    function clear(){
      prev=null;meal=0;p.sitting=p.lower=false;p.dish=p.sip=0;
    }
    function enter(){
      clear();p.ix=0;p.iz=-7.55;p.a=cam.yaw=PI/2;cam.pitch=.018;
      toast('Ресторан · лестница к бассейну слева');
    }
    const distance=([x,z])=>hypot(p.ix-x,p.iz-z);
    const near=()=>chairs.map((c,i)=>[i,distance(c)]).filter(([i,d])=>d<2.1&&
      ![...live.people,...(trip.state?.peers||[])].some(u=>u.inside===8&&u.sitting&&!u.lower&&hypot(u.ix-chairs[i][0],u.iz-chairs[i][1])<.56))
      .sort((a,b)=>a[1]-b[1])[0]?.[0];
    function prompt(){
      if(p.sitting)return p.lower?['ht:up','Встать']:['ht:menu',p.dish?'Ещё блюдо':'Меню'];
      if(stairs(p.ix,p.iz))return ['ht:guide','Лестница'];
      if(p.lower){
        if(p.iz< -4.55&&p.ix< -.5)return ['ht:bath',p.ix< -9.5?'Хамам':'Сауна'];
        if(swimming(p))return ['ht:edge','К бортику'];
        if(p.iz>5.5&&p.ix<15.5)return ['ht:rest','Шезлонг'];
        if(p.ix<12&&p.ix> -15&&p.iz> -4.4&&p.iz<6)return ['ht:swim','В воду'];
        return ['ht:guide','Спа'];
      }
      if(p.iz< -6.4&&abs(p.ix)<2.35)return ['outside','На улицу'];
      if(near()!=null)return ['ht:sit','Сесть'];
      return ['ht:guide','Отель'];
    }
    function stand(){
      if(prev)Object.assign(p,prev);
      prev=null;p.sitting=false;p.dish=p.sip=0;meal=0;cam.yaw=p.a;
    }
    function seat(x,z,a){
      prev={ix:p.ix,iz:p.iz,a:p.a};p.ix=x;p.iz=z;p.a=a;p.sitting=true;
      cam.yaw=a+(p.lower?(z<0?(x< -9.5?2.18:-2.18):0):1.16);cam.pitch=0;
    }
    function act(key){
      if(p.inside!==8)return;
      if(key==='guide')return sheet(p.lower?'Спа · −1':'Отель «Кубачи»',list(
        b('ht:table','Ресторан · выбрать столик'),b('ht:landing',p.lower?'К лестнице наверх':'К лестнице в спа'),
        ...(p.lower?[b('ht:steam','Хамам'),b('ht:sauna','Сауна'),b('ht:pool','К бассейну')]:[]),
        b('outside','Выйти из отеля')),'hotel','Кубачи  /  '+(p.lower?'Бассейн и парные':'Ресторан'));
      if(key==='menu'&&p.sitting&&!p.lower)return sheet('Дагестанская кухня',list(...menu.map(([n,d],i)=>b('ht:order'+i,n+'<b>'+d+'</b>')),b('ht:up','Встать')),'hotel','Ресторан  /  Угощение отеля');
      close();reset();walk.reset();
      if(p.sitting&&['landing','pool','steam','sauna'].includes(key))stand();
      if(key==='up')stand();
      else if(key==='sit'||key==='table'){
        if(key==='table'){stand();p.lower=false;p.ix=-3.55;p.iz=5.6}
        const i=near();if(i==null)return toast('Выбери свободный стул рядом');
        seat(...chairs[i]);
      }else if(/^order[0-4]$/.test(key)&&p.sitting&&!p.lower){
        p.dish=+key.slice(-1)+1;meal=performance.now();toast(menu[p.dish-1][0]+' · приятного аппетита!');
      }else if(key==='landing'){
        p.ix=p.lower?17.42:6.42;p.iz=-6.93;cam.yaw=p.a=p.lower?PI:0;
      }else if(p.lower){
        if(key==='steam'||key==='sauna'){p.ix=key==='steam'?-14:-5;p.iz=-5.85;cam.yaw=p.a=-PI/2}
        if(key==='pool'){p.ix=12.4;p.iz=1;cam.yaw=p.a=PI}
        if(key==='bath'&&p.iz< -4.55&&p.ix< -.5){seat(p.ix< -9.5?-15.15:-3.74,-8.18,PI/2);toast(p.ix< -9.5?'Хамам · тёплый пар':'Сауна · сухое тепло')}
        if(key==='rest'){seat(lounges.reduce((a,b)=>abs(a-p.ix)<abs(b-p.ix)?a:b),7.6,PI/2)}
        if(key==='swim'){p.ix=min(10,max(-13,p.ix));p.iz=min(4.5,max(-1.3,p.iz));cam.yaw=p.a=PI/2}
        if(key==='edge'){const edges=[[-14.64,p.iz,0],[11.63,p.iz,PI],[p.ix,-3.5,PI/2],[p.ix,5.99,-PI/2]];
          const [x,z,a]=edges.filter(([x,z])=>pass(x,z,true)).sort((a,b)=>distance(a)-distance(b))[0];
          p.ix=x;p.iz=z;p.a=cam.yaw=a}
      }
      trip.send();live.wake();
    }
    function tick(t){
      if(!meal||!p.sitting||p.inside!==8)return;
      const u=(t-meal)*.001;
      p.sip=u>8?0:Math.pow(max(0,sin(u*2.38)),2);
    }
    return {act,enter,clear,tick,prompt};
  }
  return {tables,chairs,plants,cols,lounges,baths,pass,move,stairs,height,swimming,wet,service};
})();
