// Render cost belongs to the device. Never persist these preferences in a shared save.
window.KubachiMobile=function(env=window){
  const phone=!!env.matchMedia?.('(pointer: coarse)').matches||
    (env.navigator?.maxTouchPoints>0&&/Android|iPhone|iPad|iPod/.test(env.navigator?.userAgent||''));
  const read=k=>{try{return env.localStorage.getItem('kb.phone.'+k)}catch{return null}};
  const write=(k,v)=>{try{env.localStorage.setItem('kb.phone.'+k,v)}catch{}};
  const modes=['auto','eco','fast'];
  let mode=modes.includes(read('mode'))?read('mode'):'auto';
  let level=0,due=0,prior=0,period=0,since=0,n=0,late=0,steady=0;
  let shade=read('shadow');
  function clear(){
    due=prior=period=since=n=late=steady=0;
  }
  function rate(menu){
    if(!phone)return 0;
    if(menu)return 15;
    return mode==='fast'?60:mode==='eco'?24:30;
  }
  // Advance deadlines in display time, not in rounded multiples of 16 ms.
  // No bursts of catch-up work after a slow frame or returning to Telegram.
  function frame(t,menu){
    if(!phone)return true;
    const step=1000/rate(menu);
    if(period!==step||t-prior>500){clear();period=step}
    if(t+.75<due)return false;
    due=!due||t-due>step*.7?t+step:due+step;
    if(!menu&&prior&&mode==='auto'){
      if(!since)since=t;
      n++;if(t-prior>step*1.29)late++;
      if(t-since>=3000){
        if(late>n*.21){level=Math.min(2,level+1);steady=0}
        else if(late<n*.04){if(++steady>=5){level=Math.max(0,level-1);steady=0}}
        else steady=0;
        since=t;late=n=0;
      }
    }
    prior=t;return true;
  }
  function scale(w,h,dpr){
    const budget=!phone?2180000:mode==='eco'?355000:mode==='fast'?720000:[660000,495000,370000][level];
    const max=!phone?2:mode==='eco'?1.04:mode==='fast'?1.55:[1.42,1.21,1][level];
    return Math.min(max,dpr||1,Math.sqrt(budget/Math.max(1,w*h)));
  }
  return {phone,frame,scale,rate,clear,get mode(){return mode},
    get shadows(){return shade==null?!phone:shade==='1'},
    set shadows(v){shade=v?'1':'0';write('shadow',shade)},
    choose(next){if(!modes.includes(next))return;mode=next;level=0;clear();write('mode',mode)}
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