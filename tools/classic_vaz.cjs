// Early 21074 and short-wheelbase 21214. Side stations follow figures 51
// and 53 of the respective owners' manuals, in metres. X points forwards.
// Reuse the seated driver, dash and door trim. Rebuild all visible bodywork.
const {abs,max,min,sqrt,cos,sin,PI,exp,hypot,round}=Math;
const ends=[-1,1],path=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
module.exports=(model,spec)=>{
  const suv=model===3;
  const [L,W,H,B,,,O,r,tyre]=spec.slice(1,10).map(x=>x/1000);
  const axles=[L/2-O-B,L/2-O];
  const base=suv?1.055:.913,waist=suv?.927:.82;
  const paint=suv?0x616e46:0x9f3034;
  const roofF=suv?.262:.571,roofR=suv?-1.296:-.885;
  const sill=suv?.354:.268,archR=suv?.413:.354;
  const front=suv?1.712:1.977,back=suv?-1.747:-2.003;
  const cowl=suv?.818:1.009,deck=suv?back:-1.265;
  const glassTop=suv?1.531:1.341;
  const roofW=suv?.701:.657;
  const panelW=suv?.824:.797;
  function retain(x,y,z,k){
    if(k===3)return abs(z)<.13;
    if(k!==6&&k!==7)return false;
    if(abs(z)>.13&&y>base+.15&&x>0)return false;
    if(suv&&x<roofR+.04&&y>base+.227)return false;
    if(abs(z)>.531&&y>base+.022)return false;
    return x>back+.094&&x<cowl+.13;
  }
  function cabin(x,y,z){
    if(abs(z)<.13&&y>base+.146)return [x,y,z];
    const high=min(1,max(0,(y-base+.244)/.214))*min(1,max(0,(base+.351-y)/.237));
    return [x,y-high*(suv?.088:.083),z*.97];
  }
  function build({T,add,grid,edge,shape,bar,oval,mix,ease,black,ice,metal,carbon,glyphs}){
    const trim=0x18191c,seal=0x0c1014,frame=0x353638,dull=0x898f96;
    const silver=0xd0d5d6,white=0xe6e4d9,orange=0xe5720d,red=0xab0f15;
    const box=(x,y,z,l,h,w,c,k=1)=>add(new T.BoxGeometry(l,h,w).translate(x,y,z),c,k);
    const span=(m,q,Q,y,Y,c,k,d,r=0,b=seal,bk=1,bow=.001)=>shape(m,[[q,y,Y],[Q,y,Y]],c,k,d,r,b,bk,bow);
    const sheet=(a,b,fn,c=paint,k=0)=>grid(a,b,fn,c,k);
    const tube=(fn,n,r,c,k=1)=>edge(path(n,fn),r,c,k,6);
    const ink=(m,a,b,h,H,d=.003,w=.003,c=seal,k=1)=>bar(m,a,b,h,H,w,c,k,d);
    const line=(m,pts,d,r,c,k=1)=>edge(pts.map(([z,y])=>m(z,y,d)),r,c,k,6);
    const ridge=(x,y)=>hypot(min(...axles.map(a=>abs(a-x))),max(0,y-r-.015));
    const width=(x,y)=>{
      const flare=ease(archR+.065,archR+.008,ridge(x,y));
      const end=ease(suv?1.32:1.42,suv?1.85:2.01,abs(x));
      const h=y-.006*x;
      return panelW+.011*flare-.028*end-.028*ease(sill+.167,sill,h)
        -.004*exp(-((h-sill-.1)**2)*2900)+.008*ease(waist-.05,waist-.009,h)
        -.012*ease(waist,waist+.021,h)-.019*ease(waist,base,h);
    };
    const side=s=>(x,y,d=0)=>[x,y,s*(width(x,y)+d)];
    const hoodY=(x,z)=>{
      const t=min(1,max(0,(x-cowl)/(front-cowl))),u=abs(z);
      const lift=suv?.045:.035;
      const rise=ease(.02,.53,t)*(suv?.008:.024)*ease(suv?.56:.412,suv?.49:.333,u);
      return base+lift-(suv?.102:.136)*(.47*t+.53*t*t)+rise
        -(suv?.024:.017)*(u/panelW)**2-.035*ease(.68,panelW,u);
    };
    const trunkY=(x,z)=>{
      const t=ease(deck,back,x),q=abs(z);
      return base+.042-.087*t-.019*q*q-.035*ease(.653,.79,q)-.006*ease(.55,.665,q);
    };
    const edgeY=x=>x>=cowl?mix(base+(suv?0:.011),hoodY(x,width(x,base))-(suv?0:.013),ease(cowl,cowl+.16,x)):
      x<=deck&&!suv?mix(base,trunkY(x,width(x,base)),ease(deck,deck-.077,x)):base+(suv?0:.011*ease(cowl-.23,cowl,x));
    const bow=(s,y)=>s>0?(suv?front-.034*ease(.66,.383,y):front-.072*ease(.78,.345,y)):
      back+(suv?.017:.054)*ease(.834,sill,y);
    const endMap=s=>(z,y,d=0)=>[bow(s,y)+s*(d-.021*(z/.78)**2),y,z];
    const f=endMap(1),b=endMap(-1);
    const wheelHalf=x=>min(...axles.map(a=>abs(x-a)));
    const floor=x=>{
      const near=wheelHalf(x);
      if(near<=archR)return r+.017+sqrt(max(0,archR**2-near*near));
      return sill+(suv?.058:.028)*ease(suv?1.53:1.74,suv?1.675:1.963,abs(x));
    };
    const fillet=suv?.081:.075;
    const join=s=>s>0?front-fillet-.048:suv?back+.054:back+fillet+.043;
    // Section rings follow the fender cut-outs. Use a quarter ellipse to turn
    // each corner and continue the press line without a box-shaped end cap.
    const yCuts=[sill,sill+.052,sill+.089,sill+.101,sill+.126,sill+.18,waist-.09,waist-.056,
      waist-.011,waist,waist+.012,waist+.023,base-.036,base+.09];
    // The 21214 bonnet folds over the front shoulders. Its shut line runs
    // above the side repeater, continues over the return, then drops inboard.
    const shut=x=>min(edgeY(x),.954+.103*ease(.972,cowl,x));
    const station=(s,y,a)=>{
      const x=join(s),w=width(x,y),z=w-fillet;
      const edge=endMap(s)(z,y)[0];
      return [x+(edge-x)*cos(a),y,z+fillet*sin(a)];
    };
    const running=(s,u,h)=>{
      const x=join(s),y=min(edgeY(x),max(floor(x),h));
      const t=abs(2*u-1),sign=Math.sign(u-.5);
      if(t<.8)return endMap(s)(sign*(width(x,y)-fillet)*t/.8,y);
      const p=station(s,y,(t-.8)*PI*2.5);
      return [p[0],y,sign*p[2]];
    };
    const hatchSide=.858;
    const crown=(s,x,z)=>s===1?hoodY(x,z):suv?base+.022-.032*(z/.816)**2:trunkY(x,z);
    for(const s of ends){
      const top=suv&&s===1?shut(join(s)):edgeY(join(s));
      const rows=[...yCuts.filter(y=>y>floor(join(s))&&y<top),top];
      rows.unshift(floor(join(s)));
      sheet(80,rows.length-1,(u,v)=>running(s,u,rows[round(v*(rows.length-1))]));
      // Roll the upper edge inboard, leaving a separate hinged panel.
      const lip=(u,v)=>{
        const [x,y,z]=running(s,u,1.6);
        const X=join(s);
        return [mix(x,X,1-cos(v*PI/2)),mix(y,crown(s,X,z),sin(v*PI/2)),z];
      };
      sheet(80,6,lip,paint,suv&&s>0?30:0);
      if(suv&&s>0){
        sheet(80,2,(u,v)=>running(s,u,mix(top,edgeY(join(s)),v)),paint,30);
      }
      if(s<0&&suv){
        for(const t of ends){
          // Continue the hatch shut line over the rounded fourth corner.
          const w=width(join(-1),base),z=t*hatchSide*w;
          const u=.5+.4*z/(w-fillet);
          edge([b(t*.615,.916,.007),b(t*.634,.983,.006),b(z,1.046,.005),
            ...path(9,v=>lip(u,v).map((x,i)=>x+[-.004,.003,0][i]))],.0042,seal);
        }
        continue;
      }
      if(!suv&&s<0){
        // Follow the radiused tail pressing up to the boot lid.
        for(const t of ends){
          const u=.5+.4*t*.676/(width(join(s),top)-fillet);
          edge([b(t*.676,.747,.004),...path(8,v=>lip(u,v).map((q,i)=>q+[-.003,.003,0][i]))],.0035,seal);
        }
      }
      const a=s>0?cowl:deck,l=join(s),cap=s>0?.638:.688;
      const panel=(u,v)=>{
        const x=mix(a,l,u),z=v*cap;
        return [x,crown(s,x,z),z];
      };
      sheet(30,36,(u,v)=>panel(u,2*v-1),paint,s>0?30:0);
      for(const t of ends){
        const wing=(u,v)=>{
          const x=mix(a,l,u),z=mix(cap,width(x,edgeY(x)),v);
          const isWing=s===1&&!suv;
          const rolled=isWing?mix(crown(s,x,cap),edgeY(x),1-sqrt(max(0,1-v*v))):mix(crown(s,x,z),edgeY(x),v**5);
          const taper=ease(0,.093,abs(l-x))*ease(0,.071,abs(x-a));
          return [x,mix(crown(s,x,z),rolled,taper),z*t];
        };
        const wingPart=suv&&s>0?30:0;
        sheet(32,9,wing,paint,wingPart);
        // Close the small vertical return at the ends of the pressed wing.
        sheet(32,1,(u,v)=>{
          const [x,y,z]=wing(u,1);
          return [x,mix(y,edgeY(x)-.005,v),z-t*.001*v];
        },paint,wingPart);
        if(!suv)tube(u=>panel(u,t),30,.0037,seal);
        else{
          const section=u=>{const x=mix(cowl,l,u);return side(t)(x,shut(x),.002)};
          sheet(36,3,(u,v)=>{
            const x=mix(a,l,u);return side(t)(x,mix(shut(x),edgeY(x),v));
          },paint,30);
          edge([...path(36,section),...path(10,v=>{
            const [x,y,z]=station(1,shut(l),(1-v)*PI/2);return [x+.001,y,(z+.002)*t];
          }),f(.704*t,.954,.006)],.0035,seal,36);
        }
      }
      tube(v=>panel(0,v*2-1),42,.0038,0x252222);
      if(!suv)tube(v=>panel(1,v*2-1),42,.0028,seal);
    }
    // Both the factory hood intake and the ribs turn around the forward hinge.
    const bonnet=(x,z,h=0)=>[x,hoodY(x,z)+h,z];
    for(const t of ends){
      const inset=suv?.014:.039;
      for(let j=0;j<(suv?10:15);j++){
        const z=t*(inset+j*(suv?.013:.015));
        const l=suv?.111:.137;
        tube(u=>bonnet(cowl+.081+l*u,z,.002),5,.0045,seal,36);
        tube(u=>bonnet(cowl+.087+(l-.012)*u,z+.005,.003),5,.0017,paint,30);
      }
    }
    const wellPath=[join(-1),cowl,...axles.flatMap(a=>[a-archR-.001,...path(40,t=>a-archR*cos(PI*t)),a+archR+.001]),join(1)].sort((a,b)=>a-b);
    for(const s of ends){
      const m=side(s);
      const limit=x=>suv&&x>=cowl?shut(x):edgeY(x);
      for(let j=1;j<wellPath.length;j++){
        const a=wellPath[j-1],l=wellPath[j],res=max(1,Math.ceil((l-a)/.038));
        const row=(x,y)=>m(x,min(limit(x),max(floor(x),y)));
        for(let k=1;k<yCuts.length;k++){
          const y=yCuts[k-1],Y=yCuts[k];
          if(Y<=min(floor(a),floor(l))||y>=max(edgeY(a),edgeY(l)))continue;
          sheet(res,1,(u,v)=>row(mix(a,l,u),mix(y,Y,v)));
        }
      }
      for(const a of axles){
        const arch=(t,h,d)=>m(a-h*cos(PI*t),r+.017+h*sin(PI*t),d);
        const roll=[[archR,-.22],[archR,-.006],[archR+.004,.005],[archR+.012,.006],[archR+.036,.004],[archR+.052,-.002]];
        sheet(40,roll.length-1,(u,v)=>arch(u,...roll[round(v*(roll.length-1))]));
        sheet(40,1,(u,v)=>[a-archR*cos(PI*u),mix(sill-.068,r+.023+archR*sin(PI*u),v),s*.507],seal,1);
        sheet(40,1,(u,v)=>arch(u,archR-.001,-.03-.283*v),black,1);
        tube(t=>arch(t,archR,-.002),44,.004,carbon);
        for(const sign of ends){
          const x=a+sign*archR;
          sheet(4,2,(u,v)=>m(x+u*.053*sign,mix(sill,r+.02,v),.005*(1-u)));
          sheet(2,1,(u,v)=>m(x,mix(sill-.022,r+.019,v),-.27*u),seal,1);
        }
        if(suv||a<0){
          const x=a-archR-.01;
          const flap=(q,h,d=0)=>[x+.146*(h-.25)-d,h,s*q];
          const lo=suv?.122:.149,hi=suv?.411:.293,mid=suv?.696:.666;
          span(flap,mid-.119,mid+.119,lo,hi,0x1a1b1d,1,.009,.005,carbon);
          for(let j=-3;j<=3;j++)ink(flap,mid+j*.028,mid+j*.028,lo+.018,hi-.022,.013,.003,frame);
        }
      }
      tube(u=>m(mix(axles[0]+archR,axles[1]-archR,u),sill+.02,.001),28,.014,suv?carbon:paint,suv?1:0);
    }
    box(0,sill+.026,0,L-.61,.063,1.06,0x1d1c1b);
    box(0,sill-.027,0,B-.374,.071,.63,0x171717);
    for(const s of ends){
      add(new T.SphereGeometry(1,16,8).scale(.276,.074,.564).translate(s*(L*.5-.433),sill+.012,0),0x232021);
      edge([[-1.37,sill-.008,s*.482],[0,sill-.027,s*.482],[1.21,sill,s*.482]],.041,carbon);
    }
    for(const x of axles){
      box(x,r-.013,0,.101,.093,1.326,carbon);
      if(suv)add(new T.SphereGeometry(.117,14,9).scale(1.37,.9,1).translate(x,r,0),carbon);
    }

    // Windscreen and backlight. The Niva hatch carries the entire backlight.
    const roof=(x,q)=>{
      const t=(x-roofR)/(roofF-roofR);
      return [x,H-.022*(2*t-1)**4-.033*q**6,roofW*q*(1+.013*sin(PI*t))];
    };
    const pillarW=y=>mix(panelW-.021,roofW,(y-base)/(H-.055));
    const pane=s=>(x,y,d=0)=>[x,y,s*(pillarW(y)+d)];
    const glass=0x203543;
    sheet(27,28,(u,v)=>roof(mix(roofR,roofF,u),2*v-1));
    sheet(10,8,(u,v)=>roof(mix(roofR,roofF,u),1.97*v-.985).map((a,i)=>i===1?a-.028:a),frame,1);
    for(const s of ends){
      const X=s>0?cowl:suv?join(-1):deck,top=s>0?roofF:roofR;
      const foot=(q)=>{
        const z=width(X,base)*q;
        return [X,crown(s,X,z),z];
      };
      const screen=(q,t,d=0)=>{
        const p=foot(q),a=roof(top,q);
        const swell=.043*sin(PI*t)*(1-.7*q*q);
        return [mix(p[0],a[0],t)+s*(swell+d),mix(p[1],a[1],t)+.015*sin(t*PI)+.7*d,mix(p[2],a[2],t)];
      };
      const low=s>0?.045:suv?.23:.047,high=suv&&s<0?.857:.916;
      const cut=t=>{
        const q=(t-low)/(high-low),radius=suv?.125:.091;
        return (suv&&s<0?.826:.92)-.057*(1-sqrt(1-min(1,max(0,1-min(q,1-q)/radius))**2));
      };
      const patch=(u,v)=>screen((2*u-1)*cut(mix(low,high,v)),mix(low,high,v));
      sheet(30,20,patch,glass,5);
      for(const t of ends){
        sheet(4,20,(u,v)=>{
          const y=mix(low,high,v);
          return screen(t*mix(cut(y),1,u),y);
        });
        const y=t>0?high:low;
        sheet(34,4,(u,v)=>screen(2*u-1,mix(y,t>0?1:0,v)));
      }
      // Start on the straight lower run. The tube has open ends, so let
      // them overlap here instead of leaving a gap at a curved corner.
      const loop=suv?[...path(30,u=>patch(u,0)),...path(20,v=>patch(1,v)),...path(30,u=>patch(1-u,1)),...path(20,v=>patch(0,1-v))]:
        [...path(16,u=>patch(.49+.51*u,0)),...path(20,v=>patch(1,v)),...path(30,u=>patch(1-u,1)),
          ...path(20,v=>patch(0,1-v)),...path(16,u=>patch(.51*u,0))];
      edge(loop.map(([x,y,z])=>[x+s*.004,y+.003,z]),.016,seal,1,7);
      if(!suv)edge(loop.map(([x,y,z])=>[x+s*.016,y+.014,z]),.0035,silver,2);
      sheet(26,3,(u,v)=>screen(1.94*u-.97,.921+.075*v,-.012),frame,1);
      if(s>0){
        for(const t of ends){
          const point=(u,h=.078,d=.021)=>screen(t*.407+u,h,d);
          edge([point(.116,.005,.011),point(-.046,.153),point(-.18,.193)],.0085,carbon);
          tube(u=>point(mix(-.411,.198,u),.224-.115*u),13,.012,0x222327);
          tube(u=>point(.125,.004,.014+.008*u),4,.016,dull,2);
        }
      }else{
        for(let i=0;i<10;i++)tube(u=>screen((suv?.798:.886)*(2*u-1),mix(low,high,.1+.086*i),-.006),16,.0012,0x69473a);
        if(suv){
          const wp=(z,v)=>screen(z,v,.023);
          edge([wp(0,.124),wp(.32,.387),wp(.43,.48)],.012,carbon);
          tube(u=>wp(.101+.508*u,.244+.42*u),15,.012,seal);
          tube(v=>screen(0,.17,.02+.014*v),5,.026,trim);
          tube(v=>screen(-.238,.14,.01+.013*v),4,.008,black);
          for(const t of ends){
            tube(v=>screen(mix(hatchSide,.905,ease(0,.41,v))*t,v,.004),26,.004,seal);
            tube(u=>screen(t*(.49+.13*u),.949,-.002),5,.005,paint,0);
          }
        }
      }
    }
    // Side windows are individual through-openings. Each row runs from the
    // screen post up to the next pressed pillar. Small quarter panes have seals.
    const sideLo=base+.023,sideHi=glassTop;
    const sillRear=suv?-.464:-.046,postTop=suv?-.487:-.064;
    const curve=(t,d)=>1-sqrt(max(0,1-max(0,1-t/d)**2));
    const boundaries=t=>{
      const rad=curve(t,.089),end=curve(1-t,.1);
      const a=mix(suv?.593:.868,suv?.165:.521,t)-.037*rad-.05*end;
      const c=mix(suv?-1.36:-.968,suv?-1.166:-.674,t)+.075*curve(t,.196)+.071*curve(1-t,.183);
      const post=mix(sillRear,postTop,t);
      return [a,post+.036+.021*(rad+end),post-.036-.021*(rad+end),c];
    };
    const sideHeight=(t,x)=>mix(sideLo,sideHi,t)-(suv?.025:.003)*ease(-.45,-1.33,x);
    const windowPt=(s,i,t)=>{
      const x=boundaries(t)[i];
      return pane(s)(x,sideHeight(t,x));
    };
    for(const s of ends){
      const m=side(s),g=pane(s);
      // Painted frame wraps the seal even at the curved corners of the Niva.
      const point=(i,t)=>windowPt(s,i,t);
      const between=(p,q,u)=>p.map((a,i)=>mix(a,q[i],u));
      const band=(i,u,t)=>between(point(i,t),point(i+1,t),u);
      for(let i=0;i<3;i++){
        sheet(suv?12:8,28,(u,t)=>band(i,u,t),i===1?paint:glass,i===1?0:5);
        for(const v of [0,1])sheet(18,3,(u,t)=>{
          const p=band(i,u,v);
          return between(p,v?roof(p[0],s):m(p[0],edgeY(p[0])-.006),t);
        });
        if(i===1)continue;
        const loop=[...path(28,t=>point(i,t)),...path(7,u=>band(i,u,1)),...path(28,t=>point(i+1,1-t)),...path(7,u=>band(i,1-u,0))];
        edge(loop,suv?.014:.012,seal);
        if(!suv||i===2)edge(loop.map(([x,y,z])=>[x,y,z+.011*s]),.0031,metal,2);
      }
      for(const i of [0,3]){
        const a=i===0?cowl:suv?join(-1):deck,h=i===0?roofF:roofR;
        const foot=[a,crown(i===0?1:-1,a,width(a,base)),width(a,base)*s],tip=roof(h,s);
        const inside=t=>{
          const q=between(foot,tip,t);
          return [q[0]+(i===0?.0129:-.0129)*sin(t*PI),q[1]+.015*sin(t*PI),q[2]];
        };
        const post=(u,v)=>between(inside(v),point(i,v),u);
        sheet(7,28,post);
        if(suv&&i===3){
          for(let j=0;j<3;j++){
            const slot=(u,v,d)=>post(u,v).map((x,k)=>k===2?x+s*d:x);
            const t=.279+j*.175;
            sheet(2,5,(u,v)=>slot(.453+.108*u,t+.124*v,.003),black,1);
            tube(v=>slot(.448,t+.124*v,.003),5,.0025,frame);
          }
        }
        sheet(5,3,(u,v)=>between(between(inside(0),point(i,0),u),between(m(a,edgeY(a)-.007),m(point(i,0)[0],base-.006),u),v));
        sheet(6,4,(u,v)=>between(between(inside(1),point(i,1),u),roof(mix(h,point(i,1)[0],u),s),v));
        sheet(5,18,(u,t)=>between(inside(.061+.842*t),point(i,.061+.842*t),.08+.89*u).map((x,j)=>x-[i===0?.023:-.023,.02,.055*s][j]),frame,1);
      }
      tube(t=>roof(mix(roofR+.019,roofF-.017,t),s*.997),27,.009,seal);
      tube(t=>roof(mix(roofR+.018,roofF-.016,t),s).map((x,i)=>i===2?x+.004*s:x),27,.005,suv?frame:silver,suv?1:2);
      const seam=path(23,t=>g(mix(sillRear,postTop,t),mix(base,glassTop+.013,t),.003));
      edge(seam,.0045,seal);
      if(!suv){
        ink(g,-.667,-.657,sideLo,sideHi-.011,.005,.011);
        ink(g,-.667,-.657,sideLo,sideHi-.011,.016,.0035,metal,2);
        ink(g,.859,-1.009,sideLo-.008,sideLo-.009,.012,.008,metal,2);
      }
      const vent=(q,h,d)=>g(q-(h-base)*(suv?-.342:-.755),h,d);
      if(!suv){
        span(vent,-1.168,-1.003,.954,1.036,seal,1,.011,.004,metal,2);
        for(let j=0;j<4;j++)ink(vent,-1.164,-1.007,.965+j*.018,.965+j*.018,.017,.004,frame);
      }
      const doorFront=suv?.555:.884;
      const door=(pts)=>{
        const route=[];
        for(let j=1;j<pts.length;j++){
          const [a,h]=pts[j-1],[x,y]=pts[j],n=Math.ceil(hypot(x-a,y-h)/.02);
          for(let k=0;k<n;k++)route.push(m(mix(a,x,k/n),mix(h,y,k/n),.004));
        }
        edge([...route,m(...pts.at(-1),.004)],.0032,seal);
      };
      const y=sill+.065;
      door([[doorFront,base],[doorFront+.018,waist],[doorFront+.016,y+.084],[doorFront-.012,y+.012],
        [doorFront-.092,y],[.137,y],[sillRear+(suv?.178:0),y],[sillRear+.017,y+.122],[sillRear,waist],[sillRear,base]]);
      if(!suv){
        door([[sillRear,y],[-.55,y],[-.602,.366],[-.696,.542],[-.776,.63],[-.906,.678],[-.962,.71],[-.979,.787],[-.982,base]]);
        for(const [l,x] of [[-.657,1.032],[-1.875,-1.398]]){
          tube(u=>m(mix(l,x,u),.411,.002),36,.0035,0x4b2122);
          tube(u=>m(mix(l,x,u),.406,.003),36,.003,0xc65050,0);
        }
        tube(u=>m(mix(-.564,1.013,u),.307,.004),20,.011,carbon);
        tube(u=>m(mix(-.564,1.013,u),.304,.014),20,.0044,dull,2);
      }
      for(const x of suv?[-.344]:[.09,-.814]){
        const h=suv?.996:.841;
        span(m,x-.085,x+.085,h-.031,h+.03,seal,1,.012,.005,suv?frame:dull,suv?1:2);
        span(m,x-.076,x+.076,h-.005,h+.022,suv?metal:frame,suv?2:1,.023,.003,seal);
        if(suv)oval(m,x+.003,h-.039,.021,.021,.007,carbon,1);
      }
      if(!suv)oval(m,.022,.743,.015,.015,.005,silver,2,.004);
      const lamp=suv?1.55:1.801,signal=suv?.906:.706;
      span(m,lamp-.046,lamp+.046,signal-.019,signal+.019,orange,9,.012,.004,seal);
      if(s>0){
        const x=suv?-.726:-1.606;
        span(m,x-.071,x+.071,suv?.75:.642,suv?.879:.773,paint,0,.005,.003);
      }
      // Door-mounted rectangular mirrors. The centre is used by the live camera.
      const mount=suv?.513:.762,z=suv?.919:.891,h=sideLo+(suv?.078:.034);
      shape(g,[[mount-.08,sideLo-.013,sideLo+.022],[mount+.013,sideLo-.013,sideLo+.118],[mount+.099,sideLo-.013,sideLo+.014]],trim,1,.019,.005);
      edge([g(mount,sideLo+.014),[mount,h-.033,s*(z-.073)],[mount,h,s*z]],suv?.032:.021,carbon);
      const mir=(q,y,d)=>[mount-.17*(q-z)-d,y,s*q];
      const framePts=[[-.095,-.029,.035],[-.082,-.056,.063],[.072,-.056,.064],[.091,-.045,.053],[.093,-.025,.028]];
      const profile=k=>framePts.map(([a,b,c])=>[z+k*a,h+k*b*(suv?1.1:.79),h+k*c*(suv?1.1:.79)]);
      shape(mir,profile(1),carbon,1,.034,.008,trim);
      shape(mir,profile(.86),0x828d95,3,.045,.004,seal);
      shape((q,y,d)=>mir(q,y,-d),profile(1),suv?trim:0x272727,1,.043,.004,carbon,1,.018);
    }

    // Brightwork, glass optics and split lenses. Materials 8 and 9 retain the
    // game's headlight, reverse light, brake and indicator signals.
    function text(m,word,q,h,size,step,d,col=ice,k=2){
      const font={...glyphs,2:'01 10 30 41 42 04 06 46',1:'11 20 26',7:'00 40 16',4:'30 04 44|30 36'};
      [...word].forEach((ch,i)=>{
        if(!font[ch])return;
        for(const stroke of font[ch].split('|')){
          const points=stroke.split(' ').map(([x,y])=>m(q+(i-(word.length-1)*.5)*step+(x-2)*size/6,h+(3-y)*size/6,d));
          edge(points,size*.065,col,k);
        }
      });
    }
    function badge(m,h,d,scale){
      const pt=(x,y)=>m(x*scale,h+y*scale,d+.006);
      edge([pt(.022,.019),pt(-.011,.007),pt(-.017,-.001),pt(.021,-.004),pt(.012,-.012),pt(-.019,-.013),pt(-.025,-.006)],.003,silver,2);
      edge([pt(.011,.017),pt(.011,0),pt(-.005,.001)],.0025,ice,2);
    }
    const beamH=.712,center=.588;
    if(suv){
      span(f,-.747,.747,.583,.851,seal,1,.023,.012,black);
      const fold=q=>.9+.054*ease(.448,.474,abs(q));
      sheet(76,2,(u,v)=>{
        const z=(u-.5)*1.414;return f(z,mix(fold(z),.956,v),.003);
      },paint,30);
      tube(u=>{const z=(u-.5)*1.417;return f(z,fold(z),.007)},102,.0041,seal,36);
      for(let j=-10;j<=10;j++)ink(f,j*.045,j*.045,.59,.843,.028,j%5===0?.005:.0026,carbon);
      for(let j=0;j<8;j++)ink(f,-.469,.469,.6+.034*j,.6+.034*j,.04,.007,0x29292a);
      span(f,-.054,.054,.607,.832,frame,1,.045,.004,trim);
      oval(f,0,.721,.066,.028,.054,black,1);
      oval(f,0,.721,.066,.028,.061,silver,2,.005);
      badge(f,.721,.059,1.1);
      // Horn behind the slats.
      oval(f,-.32,.758,.044,.044,.03,dull,2,.007);
      oval(f,-.32,.758,.03,.03,.031,carbon,1);
      edge(path(34,u=>b(.626*(u*2-1),.619,.008)),.005,seal);
      span(b,-.318,.318,.868,.936,trim,1,.053,.007,frame);
      text(b,'LADA',-.072,.901,.029,.03,.059);
      oval(b,.016,.901,.026,.011,.059,metal,2,.002);
      text(b,'4X4',.101,.901,.031,.034,.059);
      for(const s of ends)ink(b,s*.161,s*.292,.901,.901,.059,.002,dull,2);
      span(b,-.067,.067,.665,.698,carbon,1,.021,.004);
    }else{
      span(f,-.326,.326,.541,.819,black,1,.021,.012,metal,2);
      for(let j=-9;j<=9;j++)ink(f,j*.032,j*.032,.55,.812,.022,.0027,0x1a1b1e,1);
      for(let j=0;j<7;j++){
        const y=.554+j*.042;
        ink(f,-.318,.318,y,y,.041,.008,0x7c8083,2);
        ink(f,-.318,.318,y+.006,y+.006,.05,.005,ice,2);
      }
      span(f,-.328,.328,.814,.837,silver,2,.049,.005,metal,2);
      span(f,-.026,.026,.632,.736,seal,1,.057,.0045,silver,2);
      const crest=[[.01,.713],[-.012,.685],[.009,.677],[.013,.663],[.003,.65],[-.014,.654]];
      line(f,crest,.064,.0031,ice,2);
      ink(f,.006,.006,.706,.681,.064,.0027,metal,2);
      span(b,-.766,.766,.532,.767,0x221e20,1,.007,.006,trim);
      ink(b,-.759,.759,.774,.774,.01,.005,black);
      span(b,.337,.651,.796,.831,seal,1,.012,.0028,metal,2);
      text(b,'LADA',.421,.813,.021,.032,.019);
      span(b,.5,.65,.797,.83,silver,2,.016);
      text(b,'2107',.576,.813,.021,.03,.023,black,1);
      oval(b,0,.816,.018,.018,.012,silver,2);
      oval(b,0,.816,.009,.009,.02,black,1);
    }
    for(const s of ends){
      const mirror=m=>(q,h,d)=>m(q*s,h,d),m=mirror(f),tail=mirror(b);
      if(suv){
        const z=center,h=beamH;
        span(m,.468,.734,.594,.838,carbon,1,.036,.007,trim);
        oval(m,z,h,.116,.116,.044,seal,1);
        oval(m,z,h,.107,.107,.049,dull,2,.006);
        // Segmented reflector behind a ribbed glass lens. The off-axis
        // shoulders catch daylight while the central bulb follows the beam.
        const dome=(a,r,d)=>m(z+r*cos(a),h+r*sin(a),d+.018*(1-(r/.104)**2));
        const lens=[[0,.025,white,9],[.025,.05,0xc7ced1,8],[.05,.08,0xa6b3b8,8],[.08,.095,0xe6e9e7,8],[.095,.104,0x676968,8]];
        for(const [a,c,color,k] of lens)for(const t of ends){
          const rgb=(t>0&&a===.05)?0x677079:(t<0&&a===.05)?0xeef0eb:color;
          sheet(18,2,(u,v)=>dome(t*u*PI,mix(a,c,v),.055),rgb,k);
        }
        for(let j=-9;j<=9;j++){
          const q=j*.01,H=sqrt(.095**2-q*q);
          tube(v=>m(z+q,h+(2*v-1)*H,.061+.015*sin(PI*v)*(H/.095)**2),6,.00145,j%3===0?0xa1a8ae:0xd5d7d5,8);
        }
        oval(m,z,h,.016,.011,.077,0xe8e7db,9);
        span(m,.472,.718,.871,.957,trim,1,.012,.005,black);
        span(m,.48,.561,.88,.948,0xdce1df,8,.022,.003,dull,8);
        span(m,.567,.712,.88,.948,orange,9,.022,.003,0xbd5608,8);
        ink(m,.58,.7,.94,.94,.025,.0028,0xffc16b,8);
        ink(m,.49,.556,.94,.94,.029,.003,ice,8);
        // The hatch shuts between the lamps. The lower edge tapers in below them.
        const lamp=(q,y,d)=>tail(q+.028*ease(.583,.894,y),y,d);
        span(lamp,.586,.766,.561,.878,seal,1,.016,.008);
        for(const [q,Q,y,Y,c,k] of [
          [.596,.756,.788,.868,red,9],[.596,.67,.572,.781,0x8d0c19,9],
          [.676,.756,.658,.781,orange,9],[.676,.756,.572,.652,0xc7cbcd,8]
        ])span(lamp,q,Q,y,Y,c,k,.029,.002,0x482226,4,.006);
        ink(tail,.571,.615,.576,.917,.007,.004);
        ink(lamp,.602,.75,.861,.861,.031,.003,0xf46047,8);
        ink(lamp,.681,.753,.777,.777,.033,.002,0xffba5a,8);

        oval(tail,.475,.39,.018,.019,.012,silver,2);
      }else{
        span(m,.335,.75,.559,.788,seal,1,.018,.007);
        span(m,.345,.65,.58,.764,dull,8,.022,.004,frame);
        for(const [lo,hi,c,k] of [[.584,.605,0x747d80,8],[.606,.643,0xc6c7c2,8],[.643,.721,0xd6dad3,9],[.722,.741,0xb6b7b8,8],[.741,.76,0x696d73,8]]){
          sheet(20,2,(u,v)=>m(mix(.351,.646,u),mix(lo,hi,v),.028+.003*sin(u*PI)),c,k);
        }
        // A single rectangular parabolic reflector behind the prismatic lens.
        const bowl=[[.364,.651,.701],[.388,.618,.73],[.46,.602,.741],
          [.541,.609,.741],[.604,.631,.724],[.625,.65,.698]];
        shape(m,bowl,0xb3b9b9,8,.032,.004,0x90979b,8,.005);
        oval(m,.49,.671,.065,.047,.038,white,9);
        ink(m,.435,.544,.664,.664,.046,.011,dull,8);
        for(let j=0;j<26;j++){
          const q=.357+j*.01127;
          ink(m,q,q,.592,.75,.045,.002,j%3?0xb2b5b4:0xe1e4da,8);
        }
        span(m,.654,.741,.584,.763,0xe17818,9,.025,.003,0x953909,8,.006);
        for(let j=0;j<7;j++)ink(m,.661,.735,.599+.024*j,.599+.024*j,.031,.00145,0xbb631a,8);
        ink(m,.337,.752,.567,.567,.026,.004,dull,2);
        ink(m,.333,.738,.783,.783,.023,.004,frame);
        span(tail,.322,.748,.546,.745,seal,1,.014,.008,black);
        for(const [q,Q,y,Y,c,k] of [
          [.332,.738,.652,.735,red,9],[.332,.513,.557,.644,0xc6c8c7,8],[.52,.738,.557,.644,orange,9]
        ])span(tail,q,Q,y,Y,c,k,.029,.003,0x552627,4,.004);
        for(let j=0;j<5;j++)ink(tail,.34,.73,.66+j*.016,.66+j*.016,.033,.0015,0x840916,4);
        ink(tail,.342,.728,.731,.731,.032,.0026,0xf36a53,8);
        ink(tail,.337,.512,.638,.638,.033,.002,0xe0e4db,8);
        ink(tail,.522,.729,.639,.639,.033,.0024,0xffc36e,8);
        for(const q of [.411,.646])ink(tail,q,q,.655,.731,.034,.003,0x912019,4);
      }
    }
    // Separate pressed bumpers with wrapped end caps, mounting brackets,
    // stainless inserts and a central registration plate saddle.
    for(const s of ends){
      const y=suv?(s>0?.515:.466):(s>0?.436:.421);
      const l=L/2,w=W/2-.012;
      const m=(q,h,d)=>[s*(l+d-.022*(q/w)**4),h,q];
      const barH=suv?.051:.063;
      const body=suv?0x75777b:0x29282b;
      const rail=(t,a,d)=>m((w-.054)*(2*t-1),y+a,d);
      const profile=[[-barH+.01,-.121],[-barH,-.023],[-barH+.007,-.003],[-barH+.016,0],
        [barH-.017,0],[barH-.004,-.004],[barH,-.016],[barH,-.107],[barH-.011,-.12],[-barH+.01,-.121]];
      for(let j=1;j<profile.length;j++){
        const chrome=j===5||j===6||j===7;
        const c=j===7?suv?0x818788:0x777b7e:j===5?dull:ice;
        sheet(32,1,(u,v)=>rail(u,...profile[j-1+v]),chrome?c:body,chrome?2:1);
      }
      tube(u=>rail(u,barH-.011,-.001),25,.0036,silver,2);
      tube(u=>rail(u,barH-.003,-.008),25,.0028,ice,2);
      for(const t of ends){
        const outer=w+.001,rad=.081;
        const curve=(u,h,d=0)=>{
          const x=min(1,u*2)*PI*.5;
          return [s*(l-.017-rad+(rad+d)*cos(x)-.275*max(0,u-.5)),y+h,
            t*(outer-rad+(rad+d)*sin(x))];
        };
        const capPath=[[-barH,-.071],[-barH-.004,-.009],[-barH,.002],[-barH+.01,.006],
          [barH-.011,.006],[barH,.003],[barH+.004,-.012],[barH+.002,-.07],[-barH,-.071]];
        sheet(16,8,(u,v)=>curve(u,...capPath[round(v*8)]),0x292a2c,1);
        for(const u of [0,1])sheet(1,1,(v,a)=>curve(u,mix(-barH,barH,v),mix(-.071,.005,a)),carbon,1);
        tube(u=>curve(u,.019,.007),12,.0026,frame);
        oval((q,h,d)=>curve(q,h,d),.794,0,.032,.008,.009,silver,2);
        box(s*(l-.162),y-.025,t*.437,.223,.062,.065,seal);
      }
    }
    box(suv?1.864:2.065,suv?.56:.435,0,.026,.125,.54,trim);
    box(suv?-1.76:-2.014,suv?.792:.66,0,.016,.122,.538,trim);
    const pipeZ=suv?-.584:.474,pipeY=suv?.358:.275;
    add(new T.CylinderGeometry(.08,.078,.43,16).rotateZ(PI/2).scale(1,.65,1).translate(back+.24,pipeY+.036,pipeZ),0x504d49,1);
    add(new T.CylinderGeometry(.027,.027,.247,18).rotateZ(PI/2).translate(back+.057,pipeY,pipeZ),0x827c73,1);
    add(new T.CylinderGeometry(.023,.023,.003,18).rotateZ(PI/2).translate(back-.067,pipeY,pipeZ),black,1);
  }

  function wheel({T,add,grid,edge,cap}){
    const size=suv?.205:.166,depth=tyre/2,steel=suv?0xc9c9c1:0xaaa99f;
    const profile=[[.018,.65],[.218,.681],[.306,.747],[.42,.765],[.478,.706],[.602,.54],
      [.73,.596],[.83,.84],[.87,.938],[.926,.965],[.944,1.058],[1.01,1.08],[1.066,.87]];
    for(const s of ends){
      const polar=(a,q,z)=>[q*size*cos(a),q*size*sin(a),s*z*depth];
      grid(36,profile.length-1,(t,v)=>polar(t*PI*2,...profile[round(v*(profile.length-1))]),steel,2);
      for(const [q,z,d] of [[.245,.763,.003],[.934,1.032,.003],[.986,1.086,.004]])
        edge(path(24,t=>polar(t*PI*2,q,z)),d,steel,2,4);
      const vents=suv?16:6;
      for(let j=0;j<vents;j++){
        const pt=(u,v)=>{
          const a=u*PI*2;
          const q=.68+.072*v*(suv?1:.94)*sin(a);
          return polar(j*PI*2/vents+(suv?.118:.272)*cos(a)*v,q,.676+.052*v*sin(a)+.051*v*v);
        };
        grid(12,2,pt,0x111315,1);

      }
      const bolts=suv?5:4;
      for(let i=0;i<bolts;i++){
        const [x,y,z]=polar(2*PI*i/bolts+.252,suv?.34:.299,.81);
        cap(x,y,z,.015,.005,0x282729,1);
        add(new T.CylinderGeometry(.009,.01,.019,6).rotateX(PI/2).translate(x,y,z+s*.007),0x878988,2);
      }
      const hub=suv?.044:.032;
      cap(0,0,s*depth*.828,hub,.019,suv?0xb7b8b7:0x595a57);
      add(new T.SphereGeometry(hub,16,9).scale(1,1,suv?.65:.37).translate(0,0,s*depth*.929),suv?0xcdd0d0:0x66665f,2);
    }
  }
  // Smooth only the close normal pairs on the outer steel panels. Separate
  // grids around the wheel wells should not create a visible stripe per row.
  function finish({parts}){
    const {p}=parts.get(0),rows=new Map();
    for(const row of p){
      const key=row.slice(0,3).map(x=>round(x*10000)).join('/');
      if(!rows.has(key))rows.set(key,[]);
      rows.get(key).push(row);
    }
    for(const group of rows.values()){
      if(group.length<2)continue;
      const normals=group.map(v=>v.slice(3,6));
      for(const [j,v] of group.entries()){
        const sum=[0,0,0],n=normals[j];
        for(const normal of normals){
          const d=normal[0]*n[0]+normal[1]*n[1]+normal[2]*n[2];
          if(abs(d)>.822)for(let i=0;i<3;i++)sum[i]+=normal[i]*Math.sign(d);
        }
        const len=hypot(...sum);
        if(len)for(let i=0;i<3;i++)v[i+3]=sum[i]/len;
      }
    }
  }
  return {retain,cabin,build,wheel,finish};
};
