// Kubachi road mix. Speeds are metres per second. One shared context for
// the scene, the inspector and the cast. All sound assets load on demand.
window.EngineSound=(()=>{
  'use strict';
  // cylinders, idle, redline, shift speeds @ full load, drop, base texture rate,
  // intake level, body resonance, driveline noise, relative level
  const cars=[
    [4,860,5800,[8.1,14.5,21,27],.61,.89,.81,335,0,1],        // 2107
    [4,850,5900,[8.8,15.3,23,29],.63,.94,.55,435,.24,.87],    // 2114
    [4,820,6500,[9.6,16.8,24,30],.66,.73,.68,570,0,.89],      // Priora
    [4,900,5650,[6.7,12.2,18,25],.6,.84,.86,315,1,1],         // 21214
    [4,700,6600,[10,17,24,30,35,41,48],.7,.95,.42,420,0,.66],// A25A
    [8,660,5900,[9.1,15.7,22,29,36],.64,.88,1,240,.15,1.1],   // 1UR
    [6,700,6500,[9.8,16.5,23,29,35,41,47],.68,1,.58,370,0,.83],// 2GR
    [4,640,4100,[5.9,11.3,17.8],.58,.68,1.12,215,.53,1.09],   // 469
    [4,800,4300,[6.3,12.8,18.1,25],.61,.95,.96,255,.27,1.03], // 4216
    [6,690,6200,[10.3,17.2,25],.63,.84,.70,325,0,1.01],        // M103
    [6,800,7100,[10.7,18.2,25,32,39,46,53],.7,1,1.13,460,0,1.04],// 690T
    [0,0,16000,[],1,.92,0,0,0,.56]                             // electric
  ];
  // Reference crank speeds of the separate under-load microphone layers.
  // The electric reduction gear reference is in motor rpm.
  const underLoad=[
    // rpm, intake colour (Hz), trim
    [3990,1770,.68],[3900,2170,.87],[5760,2340,.89],[3240,1390,.98],
    [4200,1470,.63],[3270,920,.668],[4840,1360,.77],[3600,1330,.91],
    [3900,1630,.9],[4660,1480,.74],[6000,1570,.744],[13230,1190,.51]
  ];
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  const follow=(a,b,dt,tau)=>a+(b-a)*(1-Math.exp(-dt/tau));
  const prefs={motor:.72,street:.72,radio:.39};
  try{for(const [k,v] of Object.entries(JSON.parse(localStorage.kubachiMix||'{}')))
    if(Object.hasOwn(prefs,k)&&Number.isFinite(v))prefs[k]=clamp(v)}catch{}
  let ac,out,motor,street,radio,noise,own,input,env,voiceUntil=0,depth=1,hidden=document.hidden,muted=false;
  let nextCall=0,live=false,volumeTimer,report={traffic:[]};
  const assets=new Map(), passing=new Map(),waves=new Map();
  const now=()=>ac.currentTime;
  function set(a,v,t=.05){
    if(!a||!Number.isFinite(v)||a._aim===v)return;
    a._aim=v;a.setTargetAtTime(v,now(),t);
  }
  function gain(parent,v=0){
    const g=ac.createGain();g.gain.value=v;g.connect(parent);return g;
  }
  function low(parent,cut){
    const f=ac.createBiquadFilter();f.frequency.value=cut;f.Q.value=-2;f.connect(parent);return f;
  }
  function pan(parent){
    if(!ac.createStereoPanner)return gain(parent,1);
    const f=ac.createStereoPanner();f.connect(parent);return f;
  }
  function master(){if(ac)set(out.gain,muted||hidden?0:1,.014)}
  function context(){
    if(!ac){
      const C=window.AudioContext||window.webkitAudioContext;
      if(!C)return null;
      try{ac=new C()}catch{return null}
      out=gain(ac.destination,hidden||muted?0:1);
      motor=gain(out);street=gain(out);radio=gain(out);
    }
    if(!hidden&&ac.state!=='running')ac.resume?.().catch(()=>{});
    return ac;
  }
  function visibility(off){
    if(off)stopPreview();
    hidden=off;master();
    if(!ac)return;
    if(off)ac.suspend?.().catch(()=>{});
    else context();
  }
  for(const ev of ['pointerdown','keydown','touchend','click'])
    window.addEventListener(ev,()=>{if(!muted&&!hidden&&ac?.state!=='running')context()},{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>visibility(document.hidden));
  window.addEventListener('pagehide',()=>visibility(true));
  window.addEventListener('pageshow',()=>{if(ac)visibility(document.hidden)});
  function volume(k,v){
    if(!Object.hasOwn(prefs,k))return;
    if(Number.isFinite(v)){
      prefs[k]=clamp(v);clearTimeout(volumeTimer);
      volumeTimer=setTimeout(()=>{try{localStorage.kubachiMix=JSON.stringify(prefs)}catch{}},120);
    }
    return prefs[k];
  }
  function buffer(id){
    if(!ac||muted)return null;
    let b=assets.get(id);
    if(!b||b.retry<now()){
      b={};assets.set(id,b);
      const version=id.startsWith('horn')?'?v=diaphragm2':'';
      b.promise=fetch('audio/road/'+id+'.mp3'+version).then(r=>{
        if(!r.ok)throw Error('audio');return r.arrayBuffer();
      }).then(data=>ac.decodeAudioData(data)).then(v=>b.value=v).catch(()=>{b.retry=now()+15});
    }
    return b.value;
  }
  function source(buf,dest,loop=true,offset=0){
    const s=ac.createBufferSource();s.buffer=buf;s.loop=loop;s.connect(dest);s.start(now(),offset);return s;
  }
  function air(){
    if(noise)return noise;
    noise=ac.createBuffer(1,65536,24000);
    const a=noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    return noise;
  }
  // Build a 720-degree combustion cycle. The two exhaust banks of the V8
  // pulse in different groups. The 90-degree 690T has uneven firing intervals.
  function cycle(i){
    if(waves.has(i))return waves.get(i);
    const n=cars[i][0],real=new Float32Array(65),imag=new Float32Array(65);
    const weights=i===5?[1,.53,.53,1,.53,1,1,.53]:i===10?[1,.8,.94,.79,1,.85]:
      i===7?[1,.66,.91,.79]:i===8?[1,.81,.95,.72]:n===6?[1,.93,.97,.94,1,.95]:[1,.91,.96,.88];
    for(let h=1;h<real.length;h++){
      const roll=Math.exp(-h/(n*(i===10?4.3:2.85)))*(h===n?.72:1)/(1+h/n*.31);
      for(let j=0;j<n;j++){
        const phase=h*Math.PI*2*(i===10?[0,90,240,330,480,570][j]/720:j/n);
        real[h]+=weights[j]*Math.cos(phase)*roll;imag[h]+=weights[j]*Math.sin(phase)*roll;
      }
    }
    const w=ac.createPeriodicWave(real,imag);waves.set(i,w);return w;
  }
  // Disc, paired car, deep SUV and utility horns. Keep the two tones of
  // a paired horn in the same recording, including its mechanical release.
  const horns=[
    [0,.99],[0,1.045],[1,1.065],[0,.945],[1,.985],[2,.93],
    [2,1.03],[3,.94],[3,.89],[1,.94],[3,1.04],[1,1.035]
  ];
  const hornKey=i=>'horn'+horns[i][0];
  let inCabin=false;
  function horn(c,distance=0,balance=0){
    const i=c.car;
    if(hidden||muted||!horns[i]||distance>=50||!context())return;
    const key=hornKey(i),start=now(),buf=buffer(key);
    function play(data){
      if(!data||hidden||muted||now()-start>.7)return;
      const pos=pan(distance?street:motor);
      if(pos.pan)pos.pan.value=distance?clamp(balance,-.95,.95):0;
      const level=gain(pos,(inCabin?.395:.47)*(1-distance/50)/(1+distance*.066));
      const filter=low(level,Math.max(930,(inCabin?1740:3600)/(1+.035*distance)));
      const s=ac.createBufferSource();
      s.buffer=data;s.playbackRate.value=horns[i][1];
      s.connect(filter);
      s.onended=()=>{s.disconnect();filter.disconnect();level.disconnect();pos.disconnect()};
      s.start();
    }
    if(buf)play(buf);else assets.get(key)?.promise.then(play);
  }
  function voice(i,parent,isOwn){
    if(isOwn)buffer(hornKey(i));
    const pos=pan(parent),bus=gain(pos),filter=low(bus,2200);
    const sample=gain(i===1||i===5||i===7||i===11?low(filter,i===5?255:i===1?660:i===7?490:700):filter);
    const nodes=[],v={i,pos,bus,filter,sample,nodes,rpm:cars[i][1],load:0,speed:0,gear:0,hold:0,shift:0};
    // Slow temperature / load drift and fast cycle variation are independent.
    v.grain=v.flutter=v.timbre=v.spool=v.vent=v.pull=v.cruise=0;
    v.tone=low(filter,underLoad[i][1]);v.open=gain(v.tone);
    if(i!==11){
      v.body=gain(filter);v.pipe=low(v.body,cars[i][7]);v.pipe.Q.value=1.6;
      // Turbulence follows the individual cylinder pulses, giving the pipe
      // and the induction tract a grain that changes with load.
      v.breath=gain(filter);
      v.port=ac.createBiquadFilter();v.port.type='bandpass';v.port.Q.value=i===7||i===8?.86:1.37;v.port.connect(v.breath);
      const valve=gain(v.port,.40);
      nodes.push(source(air(),valve,true,Math.random()*2));
      const pulse=gain(valve.gain,[1.15,.75,.79,.9,.36,1.1,.39,1.3,.93,.64,1.74][i]);
      if(i===0){
        v.chain=gain(filter);const guide=ac.createBiquadFilter();
        guide.type='bandpass';guide.frequency.value=1820;guide.Q.value=1.75;guide.connect(v.chain);
        nodes.push(source(air(),guide,true,.6));
      }
      v.fire=ac.createOscillator();v.fire.connect(pulse);v.fire.setPeriodicWave(cycle(i));v.fire.connect(v.pipe);v.fire.start(now());nodes.push(v.fire);
    }
    if(isOwn&&cars[i][8]){
      v.gearAmp=gain(filter);v.box=ac.createOscillator();v.box.type='sine';v.box.connect(v.gearAmp);v.box.start(now());nodes.push(v.box);
    }
    if(i===10){
      v.boost=gain(filter);v.turbo=ac.createBiquadFilter();
      v.turbo.type='bandpass';v.turbo.Q.value=2.65;v.turbo.connect(v.boost);
      nodes.push(source(air(),v.turbo,true,1.7));
    }
    v.tires=gain(filter);v.grit=low(v.tires,720);nodes.push(source(air(),v.grit,true,Math.random()));
    if(isOwn){
      v.wind=gain(bus);v.flow=low(v.wind,380);nodes.push(source(air(),v.flow,true,1.25));
    }
    return v;
  }
  function retire(v){
    if(!v)return;
    set(v.bus.gain,0,.033);
    for(const n of v.nodes)n.stop(now()+.21);
    v.nodes[0].onended=()=>v.pos.disconnect();
  }
  // Intake, exhaust resonance, low end, induction and EV transducer.
  // Timbre changes do not change RPM, gearing or performance.
  const voices=[[1,1,1,1,1],[.81,.74,1.32,.86,.82],[1.19,1.23,1.09,1.16,1.12],[1.33,1.49,1,1.36,1.27]];
  function rev(v,speed,throttle,dt,doppler,actor,cabin,race=!!actor.raceSetup&&actor.duelling){
    const profile=window.KubachiTrim?.get(actor.kit,'pipe')||0;
    const [colouring,pipe,body,induction,ev]=voices[profile];
    v.profile=profile;v.race=!!race;
    const i=v.i,[n,idle,limit,box,drop,rate,intake,cut,gearWhine]=cars[i];
    const build=actor.duelling&&actor.raceSetup,ratios=build?box.map(n=>n*build.ratio):box;
    const free=actor.hover||actor.airY!=null&&!actor.supported||actor.onGround===false;
    const s=Math.abs(speed),a=now(),reverse=speed<-.15;
    v.load=follow(v.load,throttle,dt,throttle>v.load?.09:.22);
    // Pull falls off at the speed governor even with a pinned accelerator.
    // The road grade keeps an uphill pull distinct from a downhill coast.
    const grade=Math.sin(actor.roadPitch||0)*(reverse?-1:1);
    const inst=clamp((s-v.speed)/Math.max(dt,.008),-9,12);
    v.pull=follow(v.pull,inst,dt,.19);
    const demand=free||s<3?1:clamp(.246+s*.011+grade*.91+v.pull*.123,.19,1);
    const effort=Math.max(demand,1-clamp((s-3)/4));
    v.torque=follow(v.torque??0,v.load*effort,dt,v.load*effort>(v.torque||0)?.092:.39);
    const accel=v.torque;
    const stepNoise=(prior,tau)=>{
      const decay=Math.exp(-dt/tau);
      return prior*decay+(Math.random()-.5)*Math.sqrt(1-decay*decay);
    };
    v.grain=stepNoise(v.grain,.037);
    v.flutter=stepNoise(v.flutter,.26);
    v.timbre=stepNoise(v.timbre,1.18);
    v.shift=Math.max(0,v.shift-dt);v.hold=Math.max(0,v.hold-dt);
    if(!n){
      v.rpm=Math.min(limit,s*389+(actor.hover?2100:0));
    }else{
      // An unchanging road speed calls for a taller gear, even when the
      // pedal remains down. Hysteresis prevents hunting on the next incline.
      const level=clamp(1-Math.max(0,grade-.095)*12);
      const steady=!free&&s>9&&Math.abs(v.pull)<.45;
      v.cruise=follow(v.cruise,steady?level:0,dt,steady?.62:.16);
      let g=v.gear;
      if(reverse||s<1)g=0;
      else if(!free&&!v.hold){
        const point=.639+.361*accel-.107*v.cruise+(race?.102:profile>=2?.045:0)*(1-accel);
        if(g<ratios.length&&s>ratios[g]*point&&throttle>.09&&s>=v.speed-.05)g++;
        else if(g>0&&s<ratios[g-1]*point*.675)g--;
      }
      if(g!==v.gear){
        v.shift=build?.gear===3?.078:g>v.gear?.215:.12;v.hold=build?.gear===3?.25:.43;v.gear=g;
      }
      const edge=g?ratios[g-1]:0;
      const top=ratios[g]||edge*1.46;
      const r0=g?drop:0,ratio=s<edge?drop*s/edge:r0+(s-edge)/(top-edge)*(1-r0);
      const idleWobble=1+.024*v.flutter+.005*v.timbre;
      const target=free?limit*(.27+.65*accel):Math.max(idle*idleWobble+accel*720,
        limit*clamp(ratio,.01,.94)*(.86+.105*accel)+220*accel);
      // Lift the clutch at low speed. No free throttle blips on overrun.
      const coast=throttle<.055&&s<=v.speed&&s>.05&&!free;
      const rpm=coast?Math.min(Math.max(idle,v.rpm),idle+(target-idle)*clamp((s-1.1)/5.5)):target;
      v.rpm=follow(v.rpm,rpm,dt,coast?.15:v.shift?.083:target>v.rpm?.155:.205);
    }
    v.speed=s;
    const rough=[.025,.019,.014,.024,.01,.026,.012,.037,.034,.009,.025,0][i];
    const cycleDrift=1+rough*(v.grain*.9+v.flutter*.57+v.timbre*.33);
    const power=clamp(v.rpm/limit),pull=accel*(1-.85*Math.min(1,v.shift*7));
    const push=.47*power+.53*pull;
    const sport=(race?.17:0)+(profile===3?.125:profile===2?.08:0);
    // Carry some engine braking through the throttle lift, then let it decay.
    const lift=v.lift=Math.max((v.lift||0)*Math.exp(-dt/.185),clamp((accel-throttle)*2)*power);
    const bark=sport*(pull*.73+power*.42+lift);
    // A second recording comes in progressively as the throttle plate opens.
    // Neither wind nor tire sound is pitched with this track.
    if(!v.hot&&(v.wind||s>6)){
      const b=buffer('load'+i);
      if(b){v.hot=source(b,v.open,true,b.duration*Math.random());v.nodes.push(v.hot)}
    }
    const blendAt=i===0||i===5?.244:n?.33:.45;
    const x=clamp((power-blendAt)/((n?.75:.95)-blendAt));
    const high=v.hot?x*x*(3-2*x):0;
    const colour=1+.125*v.timbre+.055*v.flutter;
    if(v.hot){
      const [nominal,cutoff,trim]=underLoad[i];
      const factor=clamp(v.rpm/nominal,.5,1.58);
      set(v.hot.playbackRate,factor*doppler*(1+(cycleDrift-1)*.66),.047);
      set(v.tone.frequency,cutoff*colouring*(.54+.61*pull+bark)*colour*(cabin?.73:1),.119);
      const open=trim*high*(.172+.252*pull+.15*bark)*(n?1:ev)*(1+.088*v.flutter+.06*v.grain);
      set(v.open.gain,open,open>v.open.gain._aim?.128:.094);
    }
    if(!v.loop){
      const b=buffer('motor'+i);
      if(b){v.loop=source(b,v.sample,true,v.wind?0:b.duration*Math.random());v.nodes.push(v.loop)}
    }
    if(v.loop){
      const pitch=n?rate*clamp((v.rpm/1850)**(i===1?.45:.61),.61,2.12)*cycleDrift:(.43+s*.034+(actor.hover?.32:0))*ev;
      set(v.loop.playbackRate,pitch*doppler,.046);
      const texture=[.87,.43,1,.85,.93,.63,.85,.57,.78,.86,.83,1][i];
      set(v.sample.gain,n?texture*(.223+.23*push)*(1-high*(i===0?.79:.65)):clamp(s/5+(actor.hover?1:0))*(.123+.19*pull)*(1-high*.55),.067);
    }
    if(n){
      set(v.fire.frequency,v.rpm/120*doppler*cycleDrift,.018);
      const sport=actor.instrument?.switches&64;
      set(v.pipe.frequency,cut*pipe*(.68+power*.82+pull*.62+bark)*colour*(sport?1.13+.14*power:1));
      const muscle=[.85,1.17,.96,.88,1.13,.727,1,.91,.89,1,.89][i];
      const throat=[438,515,690,379,575,314,517,287,366,370,580][i];
      const rasp=[.77,.65,.6,.85,.51,.775,.49,1,.84,.65,.71][i];
      set(v.port.frequency,throat*colouring*(.73+.58*power+.29*pull+.56*bark)*cycleDrift*colour);
      const fill=i===10?1:.63+.37*clamp((power-.12)*2.3);
      set(v.breath.gain,(.058+.192*push+.082*pull+.11*bark)*induction*rasp*(v.wind?1:.92)*fill*(1-.29*high)*(1+.08*v.grain),.054);
      if(v.chain)set(v.chain.gain,.008+.017*power,.091);
      set(v.body.gain,(.05+.131*push+.061*bark)*body*muscle*intake*(sport?1.14:1)*(v.loop?1:1.45)*(v.wind?1:1.36)*(1-(cabin?.66:.53)*high),.048);
      if(v.turbo){
        // The bypass valve releases only as much pressure as has built up.
        const charge=clamp((power-.23)*1.72)*pull;
        const previous=v.spool;
        v.spool=follow(v.spool,charge,dt,charge>previous?.46:.102);
        v.vent=clamp(v.vent*Math.exp(-dt/.183)+Math.max(0,previous-v.spool));
        set(v.turbo.frequency,(792+v.spool*1820+1180*v.vent)*colour);
        set(v.boost.gain,.122*v.spool+.363*v.vent,.035);
      }
      if(v.box){
        set(v.box.frequency,120+s*(i===3?20:13));set(v.gearAmp.gain,gearWhine*.016*clamp(s/9));
      }
    }
    const gravel=(actor.drifting?1:actor.handbrake?.54:0)*(.9+.122*Math.cos(30*a)+.12*Math.sin(19.5*a));
    set(v.grit.frequency,550+clamp(s/20)*700+gravel*900);
    set(v.tires.gain,free?0:clamp(s/12)*(.118+gravel*.078)*(v.wind?(n?.75:1.18):.86));
    if(v.wind){
      set(v.flow.frequency,330+Math.min(26,s)*15);
      set(v.wind.gain,clamp(s/27)**1.4*(cabin?.075:.17)*(n?1:1.46)+(actor.hover?.12:0),.19);
    }
  }
  // An audition uses a separate voice. Never replace the actual driver or
  // leak its speed, gear or model into the trip while comparing profiles.
  let tester;
  function stopPreview(){
    if(!tester)return;
    clearInterval(tester.timer);retire(tester.sound);tester=null;
  }
  function preview(car,kit,race=false){
    stopPreview();
    if(!cars[car]||muted||hidden||!context())return false;
    const sound=voice(car,motor,true),pose={kit},start=now();
    let last=start;
    const pump=()=>{
      const t=now(),u=t-start;
      if(hidden||muted||u>3.4){stopPreview();return}
      const speed=Math.max(0,u<2.6?u*7.7:20-(u-2.6)*9);
      rev(sound,speed,u<2.6?1:0,clamp(t-last,.01,.09),1,pose,false,race);
      set(sound.filter.frequency,4900);
      set(sound.bus.gain,.84*cars[car][9]*clamp((3.4-u)*3),.05);
      last=t;
    };
    tester={sound,timer:setInterval(pump,33)};pump();return true;
  }
  function stop(){
    input=null;retire(own);own=null;
  }
  function streetMix(p,actors,dt,yaw,party,cabin,drive){
    const candidates=[],ids=new Set();
    let people=0,side=0;
    const u=Math.cos(yaw),w=Math.sin(yaw);
    for(const q of actors){
      if(q===p||q.stale||q.inside||q.ride||q.disabled||q.engineDead||q.parked||q.pid!=null&&p.ride===q.pid)continue;
      const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z,1);
      if(!(d<64))continue;
      const pan=clamp((z*u-x*w)/Math.hypot(d,2),-.94,.94);
      if(q.car<0){
        if(d<23&&!q.hit&&!q.police){const mass=1-d/23;people+=mass;side+=mass*pan}
        continue;
      }
      const id=q.pid??q.id;
      if(id==null||ids.has(id)||!cars[q.car])continue;
      ids.add(id);
      const speed=q.speed??q.travelSpeed??0;
      if(Math.abs(speed)<.18&&d>13)continue;
      candidates.push({q,id,d,pan,speed,score:d+(Math.abs(speed)<.2?21:0)-(passing.has(id)?6:0)});
    }
    const close=candidates.sort((a,b)=>a.score-b.score).slice(0,4);
    for(const [id,v] of passing)if(!close.some(o=>o.id===id&&o.q.car===v.i)){
      retire(v);passing.delete(id);
    }
    const traffic=[];
    for(const {q,id,d,pan:lr,speed} of close){
      let v=passing.get(id);
      if(!v){
        v=voice(q.car,street,false);passing.set(id,v);v.d=d;v.speed=Math.abs(speed);
        v.gear=cars[q.car][3].filter(x=>v.speed>x*.83).length;
      }
      const relative=clamp((v.d-d)/Math.max(dt,.01),-39,39);
      v.radial=follow(v.radial||0,relative,dt,.125);v.d=d;
      const shift=343/(343-v.radial);
      const rival=!!p.raceSetup&&p.duelling&&q.peer;
      rev(v,speed,clamp(Math.abs(speed)*(rival?.037:.026)+(Math.abs(speed)-v.speed)/Math.max(.1,dt*12),0,.86),dt,shift,q,false,rival);
      const level=(.34+.52*clamp(v.speed/8))*cars[q.car][9]*clamp((64-d)/37)/(1+(d/8)**1.42)
        *(rival?(cabin?.83:1.03):cabin?.52:drive?.76:1)*(q.instrument?.switches&64?1.27:1);
      set(v.pos.pan,lr,.044);set(v.filter.frequency,(cabin?1250:5900)/(1+d*.054));
      set(v.bus.gain,level,.062);
      traffic.push({id,car:q.car,profile:v.profile,race:v.race,pan:lr,gain:level,shift,distance:d});
    }
    const daylight=p.hour==null||p.hour>=6&&p.hour<20;
    const village=(daylight?.015:.006)*(drive?.56:1)*(cabin?.55:1);
    // In a crowd, directional walla blends in under the actual dialogue.
    const crowd=clamp(people/2.55)*.165*(drive?.63:1)*(cabin?.34:1);
    if(!env){
      const group=pan(street),quiet=low(group,1540);
      env={lane:gain(low(street,3150)),courtyard:gain(quiet),group};
    }
    if(!p.inside)for(const k of ['lane','courtyard']){
      const level=k==='lane'?village:crowd;
      if(level&&!env[k].loop){
        const b=buffer(k);
        if(b)env[k].loop=source(b,env[k],true,Math.random()*b.duration);
      }
      set(env[k].gain,level,.65);
    }
    set(env.group.pan,.57*side/Math.max(.01,people),.37);
    return {traffic,village,crowd};
  }
  let nextHoof=0;
  function hoof(x,z,yaw,bull,stamp){
    if(!ac||!live||muted||hidden||!street)return;
    const t=now();
    if(!stamp&&t<nextHoof)return;
    nextHoof=t+.074;
    const d=Math.hypot(x,z),ear=pan(street);
    set(ear.pan,(z*Math.cos(yaw)-x*Math.sin(yaw))/Math.hypot(d,2),.012);
    const volume=(stamp?.36:bull?.21:.16)*(own?.4:1)/(1+(d/7)**2);
    const env=gain(ear,.0001),wood=low(env,bull?410:530);
    wood.Q.value=4;
    wood.frequency.exponentialRampToValueAtTime(bull?81:112,t+.06);
    env.gain.linearRampToValueAtTime(volume,t+.003);
    env.gain.exponentialRampToValueAtTime(.0001,t+.14);
    const s=source(air(),wood,false,Math.random());
    s.stop(t+.16);s.onended=()=>ear.disconnect();
  }
  function moo(x,z,yaw,bull,id){
    if(!ac||!live||muted||hidden)return false;
    const sample=buffer('herd');if(!sample)return false;
    const panNode=pan(street),d=Math.hypot(x,z);
    const amp=gain(low(panNode,own?1150:2900),(.28/(1+(d/11)**2))*(own?.53:1));
    set(panNode.pan,(z*Math.cos(yaw)-x*Math.sin(yaw))/Math.hypot(d,2));
    const s=source(sample,amp,false);
    s.playbackRate.value=bull?.78:.92+.045*(id%5);
    s.onended=()=>panNode.disconnect();
    return true;
  }
  function birds(x,z,yaw){
    if(!ac||!live||muted||hidden||now()<nextCall||Math.hypot(x,z)>38)return;
    const b=buffer('eagle');if(!b)return;
    const panNode=pan(street),amp=gain(low(panNode,3690));
    const lr=(z*Math.cos(yaw)-x*Math.sin(yaw))/Math.hypot(x,z,15);
    set(panNode.pan,lr);
    const start=Math.floor(Math.random()*3),len=1+Math.floor(Math.random()*3);
    const marks=[.17,1.08,1.98,2.85,3.87,4.88],rate=.82+.14*Math.random();
    const s=source(b,amp,false,marks[start]),end=now()+(marks[start+len]-marks[start])/rate;
    s.playbackRate.value=rate;set(amp.gain,own?.043:.076);
    amp.gain.setTargetAtTime(0,end-.1,.022);s.stop(end);
    s.onended=()=>panNode.disconnect();nextCall=now()+49+Math.random()*75;
    report.birds=(report.birds||0)+1;
  }
  function duck(k,sec){
    if(!ac)return;
    depth=now()<voiceUntil?Math.min(depth,k):k;voiceUntil=Math.max(voiceUntil,now()+sec);
    mix(depth);
  }
  function mix(k,party=report.party||0,inside=report.inside){
    set(motor.gain,prefs.motor*k*(1-party*.48),k<1?.027:.24);
    set(street.gain,prefs.street*k*(inside?0:1-party*.63),k<1?.035:.23);
    set(radio.gain,prefs.radio*.91*k*(1-party)**3,k<1?.024:.16);
  }
  let roadSiren;
  function patrolMix(p,actors,yaw,cabin){
    let nearest,range=65;
    if(p.nightRound&&!p.inside)for(const v of actors){
      if(!v.courseBody||!v.patrol)continue;
      const d=Math.hypot(v.x-p.x,v.z-p.z);
      if(d<range){range=d;nearest=v}
    }
    if(!nearest){
      if(roadSiren){
        const {level,osc}=roadSiren;
        set(level.gain,0,.07);osc.stop(now()+.42);roadSiren=null;
      }
      return;
    }
    if(!ac.createOscillator)return;
    if(!roadSiren){
      const side=pan(street),level=gain(low(side,1540)),osc=ac.createOscillator();
      osc.type='triangle';osc.connect(level);osc.start();
      roadSiren={osc,level,side};
    }
    const {osc,level,side}=roadSiren;
    const lateral=(nearest.z-p.z)*Math.cos(yaw)-(nearest.x-p.x)*Math.sin(yaw);
    set(side.pan,clamp(lateral/Math.max(6,range),-.9,.9));
    set(level.gain,(cabin?.058:.092)*(1-range/65)**1.5,.085);
    set(osc.frequency,720+238*Math.sin(nearest.beacon),.028);
  }
  let shower,rumble=0;
  function weather(w){
    if(!w||!ac||hidden||muted)return;
    if(!shower&&w.rain>.01){
      const volume=gain(street),filter=low(volume,3700);
      shower={volume,filter,loop:source(air(),filter)};
    }
    if(shower){
      set(shower.filter.frequency,inCabin?850:2400+1600*w.rain,.21);
      set(shower.volume.gain,(inCabin?.026:.048)*w.rain,.26);
      if(w.rain===0&&shower.volume.gain.value<.00005){
        shower.loop.stop();shower.volume.disconnect();shower=null;
      }
    }
    if(w.thunder&&w.thunder!==rumble){
      rumble=w.thunder;
      if(!live)return;
      const t=now(),volume=gain(street),filter=low(volume,185),s=source(air(),filter,true);
      volume.gain.linearRampToValueAtTime(inCabin?.11:.19,t+.095);
      volume.gain.exponentialRampToValueAtTime(.035,t+.58);
      volume.gain.linearRampToValueAtTime(inCabin?.06:.092,t+.91);
      volume.gain.exponentialRampToValueAtTime(.0001,t+3.9);
      filter.frequency.exponentialRampToValueAtTime(70,t+3.6);
      s.stop(t+4);s.onended=()=>volume.disconnect();
    }
  }
  function scene(p,actors,dt,yaw=0,party=0,cabin=false){
    if(!ac||hidden||muted)return;
    live=!p.inside;inCabin=cabin;
    patrolMix(p,actors,yaw,cabin);
    const driver=p.ride?actors.find(q=>q.pid===p.ride):p;
    const car=driver?.car??-1;
    const use=!!cars[car]&&live&&!driver.engineDead&&!driver.disabled;
    if(own&&(!use||own.i!==car))stop();
    if(use){
      if(!own)own=voice(car,motor,true);
      const f=input||{};
      const speed=driver.speed??driver.travelSpeed??p.speed??0;
      const throttle=driver===p?(f.braking?0:f.throttle||0):driver.throttle??clamp(Math.abs(speed)*.044);
      rev(own,speed,clamp(throttle),dt,1,driver,cabin);
      set(own.bus.gain,cars[car][9]*(cabin?.78:.94)*(driver.instrument?.switches&64?1.24:1),.12);
      set(own.filter.frequency,cabin?1330:5200,.16);
    }
    input=null;
    const k=now()<voiceUntil?depth:1;
    mix(k,party,!live);
    report={...streetMix(p,live?actors:[],dt,yaw,party,cabin,use),
      car,profile:own?.profile,race:own?.race,rpm:Math.round(own?.rpm||0),gear:!own?'':car===11&&p.hover?'↑':p.speed<-.25?'R':car===11?'D':1+own.gear,
      load:own?.torque||0,duck:k,party,inside:!live,birds:report.birds||0,radio:radio.gain._aim};
  }
  function impact(kind,severity){
    if(!ac||hidden||muted)return;
    const level=clamp(severity/9,.22,1);
    const node=gain(motor,.24*level),body=low(node,440+level*800);
    const s=source(air(),body,false,Math.random());
    node.gain.exponentialRampToValueAtTime(.0001,now()+.42);
    body.frequency.exponentialRampToValueAtTime(86,now()+.21);
    s.stop(now()+.45);s.onended=()=>node.disconnect();
  }
  // A short low knock with a second, sliding metal layer on a door rub.
  // The normal damage sound already supplies the thump on a heavy crash.
  function rub(hit){
    if(!ac||hidden||muted)return;
    const t=now(),stereo=pan(motor);
    if(stereo.pan)stereo.pan.value=clamp(hit.side,-1,1)*.75;
    const weight=clamp(hit.speed/4,.25,1),tail=hit.scrape?.22+.11*clamp(hit.slide/6):.13;
    const env=gain(stereo,.0001),body=low(env,560+weight*320);
    env.gain.linearRampToValueAtTime(.16*weight,t+.007);
    env.gain.exponentialRampToValueAtTime(.0001,t+.145);
    body.frequency.exponentialRampToValueAtTime(97,t+.105);
    const s=source(air(),body,false,Math.random());
    if(hit.scrape){
      const metal=gain(stereo,.075*weight),band=low(metal,2400);
      band.type='bandpass';band.Q.value=2.6;
      band.frequency.exponentialRampToValueAtTime(680,t+tail);
      metal.gain.exponentialRampToValueAtTime(.0001,t+tail);
      s.connect(band);
    }
    s.stop(t+tail+.05);s.onended=()=>stereo.disconnect();
  }
  return {context,output:()=>out,radioBus:()=>radio,scene,weather,stop,moo,hoof,birds,duck,volume,impact,rub,horn,
    update(info){input=info},preload(i){if(cars[i]){buffer('motor'+i);buffer('load'+i);buffer(hornKey(i))}},
    preview,stopPreview,
    setMuted(v){if(v)stopPreview();const wake=muted&&!v;muted=!!v;master();if(wake)context()},
    get gear(){return muted||hidden?'':report.gear||''},debug:()=>({...report,muted})};
})();
