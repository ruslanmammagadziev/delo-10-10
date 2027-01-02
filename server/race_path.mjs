// Check a single driver's movement between two server receipts. A delayed
// request can arrive almost together with its successor. Save at most 0.56 s
// of unused travel, never a fresh distance bonus for each packet or bend.
const {abs,hypot,min}=Math;
export function racePath(road,from,prev,pose,dt,{credit,bends,publicHeat=false,barrier}){
  const base=publicHeat?3:1.8;
  const spare=dt>0?credit??base:min(credit??base,base);
  let progress=spare+min(dt,6200)*.025,distance=spare+min(dt,6200)*.027+(publicHeat?0:.9);
  let [X,Z]=from,m=prev;
  // Intermediate positions describe the shape of the drive. Client times
  // only order these points, never increase the server's distance budget.
  if(!Array.isArray(bends)||bends.length>25)bends=[];
  let age=Infinity;
  for(let i=0;i<=bends.length;i++){
    let {x,z}=pose;
    if(i<bends.length){
      const row=bends[i];
      if(!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite))return;
      if(row[0]>=age||row[0]<100||row[0]>6200)return;
      [age,x,z]=row;
    }
    const next=road.project(x,z,m),delta=next.m-m,chord=hypot(x-X,z-Z);
    progress-=abs(delta);distance-=chord;
    if(next.gap>road.edge||next.m<(publicHeat?0:-12)||abs(delta)>48||progress<0||distance<0)return;
    // Nearby switchbacks may both be in bounds. Check each joining chord
    // against the connected part of the route, including night roadblocks.
    const stride=publicHeat?2:3;
    for(let k=stride;k<chord;k+=stride){
      const f=k/chord,expected=m+delta*f;
      const q=road.project(X+(x-X)*f,Z+(z-Z)*f,expected,publicHeat?18:25);
      if(q.gap>road.edge||abs(q.m-expected)>(publicHeat?7:8))return;
    }
    if(barrier&&delta>0&&barrier(m,[X,Z],next.m,[x,z]))return {blocked:true};
    m=next.m;X=x;Z=z;
  }
  return {m,credit:min(14,progress,distance)};
}
