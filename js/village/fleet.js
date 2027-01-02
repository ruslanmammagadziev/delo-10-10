// Distances come from the chassis solver, never differences between saved positions.
window.KubachiFleet=function(h,p,save,toast){
  const records=h.motorLog||={};h.wear||={};
  // Only new damage changes. Keep the units of saved wear, bodywork,
  // structural stress and the odometer, including on borrowed vehicles.
  const resistance=5,scuffLimit=4.5;
  const endurance=9*resistance,metersPerPoint=450*endurance,impactUnits=5*endurance;
  let dirty=0,last=null;
  const fresh=()=>({m:0,service:0,stress:0,scars:[],log:[],hits:0,repairs:0});
  const data=i=>records[i]||=fresh();
  // One record per vehicle, even when the player owns the same model.
  function borrow(i){
    const r={...fresh(),model:i,wear:0};
    const log=h.loanLog||=[];
    log.unshift(r);log.length=Math.min(5,log.length);
    last=null;return r;
  }
  const current=()=>p.stolen?(p.loanDamage||=borrow(p.car)):data(p.car);
  const wear=(i,r)=>r.model!=null?r.wear:h.wear[i]||0;
  function setWear(i,r,value){
    if(r.model!=null)r.wear=Math.min(100,value);
    else h.wear[i]=Math.min(100,value);
  }
  const own=()=>!p.marketDemo&&p.car>=0&&!p.stolen&&!p.ride&&h.own.includes(p.car);
  function log(r,key,amount=0){
    r.log.unshift([Math.round(r.m),key,amount,h.day,h.hero||0,Date.now()]);
    r.log.length=Math.min(28,r.log.length);
    save();dirty=0;
  }
  function fail(i,r,kind){
    if(r.fault)return;
    r.seed=Math.floor(Math.random()*0x7fffffff);
    const front=kind==='front',rough=kind==='landing'||kind==='rear';
    const pool=i===11?['battery','fuse','coolant']:front?['coolant','belt','battery']:rough?['battery','fuse','belt']:['belt','fuse','coolant','battery'];
    r.fault=pool[r.seed%pool.length];
    log(r,'stop');
    toast('Двигатель заглох · открой капот');
  }
  // Retain the structural load even after small scuffs fall off the visual list.
  function crush(r,zone,force,u,scale=1){
    if(zone==='landing'||force<scuffLimit)return;
    const d=r.damage||={},axis={front:'fx',rear:'bx',left:'lx',right:'rx'}[zone];
    const load=Math.min(1,(force-3.8)/16)**1.26*scale;
    if(load>(d[zone]||0)*.68||d[axis]==null)d[axis]=Math.round(u*1000)/1000;
    d[zone]=Math.min(1,Math.round(((d[zone]||0)+load)*1000)/1000);
  }
  function damage(r){
    if(r&&!r.damage&&r.scars.length)for(const [zone,power,j] of r.scars.slice().reverse())crush(r,zone,power,j/1000);
    return r?.damage;
  }
  function hit(kind,power,x,z,at){
    if((!own()&&!p.stolen)||p.car<0||power<2.3)return;
    const i=p.car,r=current(),force=Math.min(30,power);
    damage(r);
    const zone=kind==='landing'?'landing':Math.abs(z)>Math.abs(x)?(z>0?'right':'left'):x<0?'rear':'front';
    const seed=Number.isFinite(at)?Math.min(.98,Math.max(.02,at)):.17+.66*Math.random();
    crush(r,zone,force,seed,1/resistance);
    p.impact={zone,power:force,speed:p.speed,stamp:performance.now()};
    r.scars.unshift([zone,Math.round(force/Math.sqrt(resistance)),Math.round(seed*1000)]);
    r.scars.length=Math.min(6,r.scars.length);
    r.hits++;
    // Glancing contacts can scratch paint without wearing out the engine.
    if(force>=scuffLimit){
      r.stress+=.4*(force-1)*(kind==='landing'?1.15:1)/endurance;
      // The persisted remainder is in fifths of a point. Use integer
      // units for the calculation so a reload cannot round off a hit.
      const units=Math.round((r.impactCarry||0)*endurance)+2*Math.round(force*.65);
      r.impactCarry=(units%impactUnits)/endurance;
      setWear(i,r,wear(i,r)+Math.floor(units/impactUnits));
    }
    log(r,zone,Math.round(force*3.6));
    if(r.stress>=44-1e-9||wear(i,r)>=100)fail(i,r,zone);
  }
  function step(meters){
    if(p.car<0||p.ride||(!own()&&!p.stolen)){last=null;return}
    const i=p.car,r=current();
    if(meters>0&&Number.isFinite(meters)){
      const before=r.m;r.m+=meters;dirty+=meters;
      const points=Math.floor((r.m-r.service)/metersPerPoint)-Math.floor((before-r.service)/metersPerPoint);
      if(last?.r!==r)last={r,from:before,row:null};
      if(r.m-last.from>=12){
        if(!last.row){
          last.row=[0,'trip',0,h.day,h.hero||0,Date.now()];
          r.log.unshift(last.row);r.log.length=Math.min(28,r.log.length);
        }
        last.row[0]=Math.round(r.m);last.row[2]=Math.round(r.m-last.from);
        if(r.log[0]!==last.row){
          const j=r.log.indexOf(last.row);
          if(j>0)r.log.splice(j,1);
          r.log.unshift(last.row);r.log.length=Math.min(28,r.log.length);
        }
      }
      if(points)setWear(i,r,wear(i,r)+points);
      if(Math.floor(r.m/1000)>Math.floor(before/1000))log(r,'mile');
      if(wear(i,r)>=100&&!r.fault)fail(i,r,'mileage');
      if(dirty>=100){save();dirty=0}
    }
  }
  function touchUp(i){
    const r=data(i);
    if(wear(i,r)||r.fault||(!r.scars.length&&!r.damage))return;
    r.scars=[];delete r.damage;
    log(r,'paint');
  }
  function service(i,full,r=data(i)){
    if(!full&&!r.fault)return;
    if(last?.r===r)last=null;
    const key=full?'body':r.fault;
    if(full){r.scars=[];delete r.damage}
    setWear(i,r,full?0:Math.min(75,wear(i,r)));
    r.service=r.m;r.stress=0;r.impactCarry=0;r.repairs++;delete r.fault;delete r.seed;
    log(r,key);
  }
  const fmt=m=>(m/1000).toFixed(3).replace('.',',')+' км';
  const titles={trip:'Поездка',paint:'Косметический ремонт',body:'Обслуживание и кузов',mile:'Пройден километр',front:'Удар спереди',rear:'Удар сзади',right:'Удар справа',left:'Удар слева',landing:'Жёсткое приземление',stop:'Отказ запуска',fuse:'Ремонт цепи питания',coolant:'Ремонт охлаждения',belt:'Ремонт привода',battery:'Ремонт аккумулятора'};
  function history(i){
    const r=data(i);
    // Servicing changes the service interval, never ownership history.
    const total=Object.values(records).reduce((n,c)=>n+Math.max(0,c.m-(c.initialMeters||0)),0);
    return '<div class="odo"><b>'+fmt(r.m)+'</b><small>Всего за рулём · '+fmt(total)+'</small></div>'+
      (r.initialMeters?'<p>При покупке · '+fmt(r.initialMeters)+'</p>':'')+
      '<p>Износ '+(h.wear[i]||0)+'% · Удары '+r.hits+' · Ремонты '+r.repairs+'</p>'+
      (r.log.map(([m,k,v,day,hero,stamp])=>'<div class="odoEvent"><span>'+titles[k]+(k==='trip'?' · '+Number(v)+' м':'')+'<small>'+new Date(stamp).toLocaleDateString('ru-RU')+' · День '+Number(day)+' · '+(window.KubachiHeroes?.[hero]?.name||'Кубачи')+'</small></span><b>'+fmt(m)+'</b></div>').join('')||'<p>Здесь появятся записи о поездках, ударах и ремонтах.</p>');
  }
  return {hit,data,history,service,touchUp,step,fmt,borrow,
    broken:()=>p.car>=0&&!p.ride&&(own()||!!p.stolen)&&!!current().fault,
    wear:()=>p.car<0||p.marketDemo?0:wear(p.car,current()),damage:i=>damage(i!=null?data(i):own()?data(p.car):p.stolen?p.loanDamage:null),scars:()=>own()?data(p.car).scars:p.stolen?p.loanDamage?.scars:null};
};
