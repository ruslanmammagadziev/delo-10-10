// Shared by the race steward, the driving simulation and the paddock.
export const RaceGarage=(()=>{
  const prices=[[0,2,4,6],[0,2,2,3],[0,2,2,3],[0,2,3,5]],budget=10,cool=6000,duration=4600,refill=14000;
  // A small bank of independent cells. Only timestamps from the race server
  // count. The sequence number protects against replay, it is not a capacity.
  function gauge(fuel,capacity,now){
    const at=fuel?.at??-Infinity,elapsed=now-at;
    const cells=(fuel?.cells||Array(Math.min(capacity,fuel?.used||0)).fill(at)).filter(t=>now<t+refill);
    const left=Math.max(0,capacity-cells.length);
    const wait=Math.max(0,cool-elapsed,left?0:(cells[0]??at)+refill-now);
    const active=elapsed>=0&&elapsed<duration;
    return {active,left,wait,cells,used:fuel?.used||0,
      fraction:active?1-elapsed/duration:wait?Math.max(0,1-wait/(left?cool:refill)):1};
  }
  function fire(fuel,capacity,now,shot){
    const g=gauge(fuel,capacity,now);
    if(!g.left||g.wait||shot!==g.used+1)return;
    return {used:shot,at:now,cells:[...g.cells,now]};
  }
  const presets=[[2,1,2,1],[3,2,0,1],[1,3,3,1],[1,0,3,3]];
  const stages=d=>d.series?.length||(d.mode==='Grand'?4:1);
  const cost=b=>b.reduce((n,v,i)=>n+prices[i][v],0);
  function valid(d,plan){
    return Array.isArray(plan)&&plan.length===stages(d)&&plan.every(b=>Array.isArray(b)&&b.length===4&&
      b.every(v=>Number.isInteger(v)&&v>=0&&v<=3)&&cost(b)<=budget);
  }
  const plan=(d,i=0)=>Array.from({length:stages(d)},()=>presets[i].slice());
  // Homologated race engines only. The road car, its geometry and mass
  // are left alone. Values: launch, midrange, top end, brakes, grip, rack.
  const profiles=[
    ['Резкий дрифт',3.95,3.32,2.59,8.45,1.025,1.04],
    ['Быстрая перекладка',4.13,3.53,2.33,8.35,1.02,1.18],
    ['Тяга после шпильки',3.90,3.85,2.34,8.40,1.01,1.05],
    ['Ход подвески на кочках',4.16,3.41,2.32,8.25,1.06,1],
    ['Обгон на прямой',3.65,3.46,2.80,8.55,1,1.01],
    ['Устойчивость при контакте',3.91,3.52,2.44,8.7,1.01,1],
    ['Меньше крена в дуге',3.85,3.63,2.49,8.5,1.035,1.01],
    ['Разгон на подъёме',4.04,3.44,2.33,8.35,1.055,1],
    ['Держит линию при толчке',3.92,3.52,2.40,8.9,1.02,1],
    ['Позднее торможение',3.82,3.56,2.51,9.65,1,1.03],
    ['Цепкая в повороте',3.95,3.46,2.48,8.6,1.075,1.08],
    ['Мгновенный старт · без полёта',4.80,3.15,2.30,8.4,1,1]
  ];
  // Width and length in mm, checked against the shipped meshes in
  // test_mixed_grid. The steward cannot load browser geometry at run time.
  const size=[[1620,4145],[1650,4122],[1680,4350],[1680,3740],[1840,4885],[1980,4950],
    [1895,4890],[1785,4025],[2075,5475],[1740,4740],[1873,4639],[2058,4580]];
  function setup([engine,gear,susp,nitro]=presets[0],model=2){
    const [,launch,mid,high,brakes,grip,rack]=profiles[model]||profiles[2];
    return {engine,gear,susp,nitro,model,launch,mid,high,brakes,rack,ratio:[1,.8,1.21,.94][gear],
      max:19+engine*.73+[0,-1.65,1.65,.35][gear],grip:grip*[1,1.065,1.165,1.13][susp]};
  }
  const top=(q,wake=0,boost=false,pass=false)=>Math.min(24.45,q.max+Math.max(Math.min(1,wake)*2+(boost?4.45:0),pass?4:0));
  function pull(q,v,boost=false){
    const band=Math.min(1,v/17),rpm=v/q.ratio;
    // The torque dip at the two upshifts narrows with a quick-shift box.
    const shift=Math.max(0,1-Math.min(Math.abs(rpm-7.8),Math.abs(rpm-14.2))/.85);
    const torque=[1,1.30-band*.22,.76+band*.32,1.135][q.gear];
    return (1+q.engine*(.099+.042*band))*torque*(1-shift*(q.gear===3?.045:.28))+(boost?1.15:0);
  }
  function chassis(m,q){
    if(!q)return m;
    const i=q.susp;
    const base={...m,launch:q.launch,mid:q.mid,high:q.high,brakes:q.brakes,
      slide:q.model===0?m.slide*1.2:m.slide,lean:q.model===6?m.lean*.72:m.lean,
      travel:q.model===3?m.travel*1.18:m.travel};
    return {...base,grip:q.grip,rack:15*q.rack*[1,1,1.24,1.15][i],
      lean:base.lean*[1,1.06,.58,.72][i],travel:base.travel*[1,1.5,.8,1.26][i],
      spring:m.spring*[1,.79,1.28,.92][i],damping:m.damping*[1,1.15,.96,1.29][i]};
  }
  return {profiles,size,prices,budget,cost,stages,valid,presets,setup,plan,top,pull,chassis,cool,duration,refill,gauge,fire};
})();