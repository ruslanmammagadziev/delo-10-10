// Shared by the race steward, the driving simulation and the paddock.
export const RaceGarage=(()=>{
  const prices=[[0,2,4,6],[0,2,2,3],[0,2,2,3],[0,2,3,5]],budget=10,cool=6000,duration=2600;
  const presets=[[2,1,2,1],[3,2,0,1],[1,3,3,1],[1,0,3,3]];
  const stages=d=>d.series?.length||(d.mode==='Grand'?5:1);
  const cost=b=>b.reduce((n,v,i)=>n+prices[i][v],0);
  function valid(d,plan){
    return Array.isArray(plan)&&plan.length===stages(d)&&plan.every(b=>Array.isArray(b)&&b.length===4&&
      b.every(v=>Number.isInteger(v)&&v>=0&&v<=3)&&cost(b)<=budget);
  }
  const plan=(d,i=0)=>Array.from({length:stages(d)},()=>presets[i].slice());
  function setup([engine,gear,susp,nitro]=presets[0]){
    return {engine,gear,susp,nitro,ratio:[1,.8,1.21,.94][gear],
      max:19+engine*.73+[0,-1.65,1.65,.35][gear],grip:[1,1.065,1.165,1.13][susp]};
  }
  const top=(q,wake=0,boost=false)=>Math.min(24.45,q.max+Math.min(1,wake)*2+(boost?4.45:0));
  function pull(q,v,boost=false){
    const band=Math.min(1,v/17),rpm=v/q.ratio;
    // The torque dip at the two upshifts narrows with a quick-shift box.
    const shift=Math.max(0,1-Math.min(Math.abs(rpm-7.8),Math.abs(rpm-14.2))/.85);
    const torque=[1,1.30-band*.22,.76+band*.32,1.135][q.gear];
    return (1+q.engine*(.099+.042*band))*torque*(1-shift*(q.gear===3?.045:.28))+(boost?1.15:0);
  }
  function chassis(m,q){
    if(!q?.susp)return m;
    const i=q.susp;
    return {...m,grip:m.grip*q.grip,rack:m.rack*[1,1,1.24,1.15][i],
      lean:m.lean*[1,1.06,.58,.72][i],travel:m.travel*[1,1.5,.8,1.26][i],
      spring:m.spring*[1,.79,1.28,.92][i],damping:m.damping*[1,1.15,.96,1.29][i]};
  }
  return {prices,budget,cost,stages,valid,presets,setup,plan,top,pull,chassis,cool,duration};
})();