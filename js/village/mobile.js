// Render cost belongs to the device. Never persist these preferences in a shared save.
window.KubachiMobile=function(env=window){
  const phone=!!env.matchMedia?.('(pointer: coarse)').matches||
    (env.navigator?.maxTouchPoints>0&&/Android|iPhone|iPad|iPod/.test(env.navigator?.userAgent||''));
  const read=k=>{try{return env.localStorage.getItem('kb.phone.'+k)}catch{return null}};
  const write=(k,v)=>{try{env.localStorage.setItem('kb.phone.'+k,v)}catch{}};
  const limits={auto:[30,60],eco:[24,30],balanced:[30,60],fast:[60,90],max:[60,120]};
  const valid=m=>Object.hasOwn(limits,m);
  let mode=valid(read('mode'))?read('mode'):'auto';
  let level=0,due=0,prior=0,period=0,since=0,n=0,late=0,steady=0,idleSince=0;
  let shade=read('shadow');
  function clear(){due=prior=period=since=n=late=steady=idleSince=0}
  function rate(menu){
    if(menu)return phone?15:30;
    return limits[mode][phone?0:1];
  }
  // Schedule against real display time, including 24 on 60 and 90 on 120 Hz.
  // Quiet periods never feed the adaptive resolution controller.
  function frame(t,menu,idle=false,night=false){
    if(!idle||menu)idleSince=0;
    else if(!idleSince)idleSince=t;
    const rest=phone&&idleSince&&t-idleSince>5000;
    const step=1000/(rest?(night?15:20):rate(menu));
    if(period!==step||t-prior>500){
      due=prior=since=n=late=steady=0;period=step;
    }
    if(t+.75<due)return false;
    due=!due||t-due>=step?t+step:due+step;
    if(!menu&&!rest&&prior&&mode==='auto'){
      if(!since)since=t;
      n++;if(t-prior>step*1.29)late++;
      if(t-since>=3000){
        // Average cadence distinguishes a 30 fps game on a 75 Hz display
        // from sustained overload even when refresh intervals alternate.
        const ratio=(t-since)/Math.max(1,(n-1)*step);
        if(late>n*.21&&ratio>1.10){level=Math.min(2,level+1);steady=0}
        else if(ratio<1.045){if(++steady>=5){level=Math.max(0,level-1);steady=0}}
        else steady=0;
        since=t;late=n=0;
      }
    }
    prior=t;return true;
  }
  function scale(w,h,dpr){
    const tier=mode==='auto'?level:0;
    const budget=phone?(mode==='eco'?355000:mode==='max'?1000000:mode==='fast'?720000:[660000,495000,370000][tier]):
      (mode==='eco'?1100000:mode==='max'?4150000:mode==='fast'?1650000:[2180000,1680000,1260000][tier]);
    const max=!phone?2:mode==='eco'?1.04:mode==='max'?2:mode==='fast'?1.55:[1.42,1.21,1][tier];
    return Math.min(max,dpr||1,Math.sqrt(budget/Math.max(1,w*h)));
  }
  return {phone,frame,scale,rate,clear,get mode(){return mode},
    get shadows(){return shade==null?!phone:shade==='1'},
    set shadows(v){shade=v?'1':'0';write('shadow',shade)},
    choose(next){if(!valid(next))return;mode=next;level=0;clear();write('mode',mode)}
  };
};

// Patchy grasses and small shrubs only. Keep all trees and every logical root
// for contacts. Scale out at the edge so a turn never reveals an empty patch.
window.KubachiGroundCover=function(mesh,ox,oz){
  const src=mesh.instanceMatrix.array.slice(),dst=mesh.instanceMatrix.array;
  const total=mesh.count;
  let oldX=Infinity,oldZ=Infinity;
  return (x,z)=>{
    if((x-oldX)**2+(z-oldZ)**2<16)return;
    oldX=x;oldZ=z;
    let count=0;
    for(let i=0;i<total*16;i+=16){
      const d=(src[i+12]+ox-x)**2+(src[i+14]+oz-z)**2;
      if(d>104*104)continue;
      const k=count++*16;
      for(let j=0;j<16;j++)dst[k+j]=src[i+j];
      if(d>62*62){
        const a=(104-Math.sqrt(d))/42;
        for(let j=0;j<12;j++)dst[k+j]*=a*a*(3-2*a);
      }
    }
    if(count)mesh.instanceMatrix.needsUpdate=true;
    mesh.count=count;
  };
};
// Local, bounded aggregate samples. No account, location or network payloads.
window.KubachiPerformance=function(device){
  const log=[];
  let panel,previous=0,worst=0,lastFreeze=0,frames=0,elapsed=0,draw=0,physics=0,work=0,
    parts=0,requests=0,rtt=0,errors=0,online=0,cars=0,others=0,waiting=0,tiles=0;
  const now=()=>performance.now(),round=Math.round;
  function show(){
    const s=log.at(-1);
    if(!panel||!s)return;
    const label=s.fps+' FPS';
    if(panel.textContent!==label)panel.textContent=label;
  }
  return {
    get visible(){return !!panel},
    get latest(){return log.at(-1)},
    toggle(){
      if(panel){panel.remove();panel=null;return}
      panel=document.createElement('span');panel.id='kb-meter';panel.textContent='— FPS';
      document.body.appendChild(panel);show();
    },
    reset(){previous=0},
    network(ms,ok){if(ok){requests++;rtt+=ms}else errors++},
    tile(ms){work=Math.max(work,ms);parts++},
    simulate(ms){physics+=ms},
    scene(ms,count,actors,size,queue){
      draw+=ms;online=count;tiles=size;waiting=queue;
      if(elapsed<430&&frames)return;
      cars=others=0;
      for(const a of actors)if(a.car>=0)cars++;else if(!a.ride)others++;
    },
    end(t){
      const dt=t-previous;
      if(previous&&dt>0){
        frames++;elapsed+=dt;worst=Math.max(worst,dt);
        if(dt>=100)lastFreeze=round(dt);
      }
      previous=t;
      if(elapsed<500)return;
      log.push({fps:round(frames*1000/elapsed),ms:round(elapsed/frames),peak:round(worst),stall:lastFreeze,
        physics:round(physics/frames),render:round(draw/frames),tileMax:round(work),parts,tiles,pending:waiting,
        cars,people:others,online,rtt:requests?round(rtt/requests):null,errors,t:round(t)});
      while(log.length>60||log[0].t<t-30000)log.shift();
      frames=elapsed=worst=draw=physics=work=parts=requests=rtt=errors=0;show();
    },
    report(){
      const rows=log.filter(s=>s.t>=now()-30000);
      if(!rows.length)return false;
      const text=JSON.stringify({version:1,phone:device.phone,profile:device.mode,rows},null,2);
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
      a.download='kubachi-fps.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return true;
    }
  };
};
