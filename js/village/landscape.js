// Materials, survey masks, building returns and vegetation for the mobile renderer.
// Stay in the authored vertex-color space. Surface details are deviations about 50% grey.
window.KubachiLandscape=function(T,scene,matte,loader,device){
  // Wetness, snow cover, low visibility and cloud shadow. Shared by the
  // terrain, street meshes and distant passes even as sectors stream in.
  const weatherSurface={value:new T.Vector4(0,0,0,0)};
  const base='highland/scape/',files=new Map(),clock={value:0},dusk={value:0},hourOfDay={value:10};
  function tex(name,fallback=[128,128,128,255]){
    if(files.has(name))return files.get(name);
    const flat=new T.DataTexture(Uint8Array.from(fallback),1,1,T.RGBAFormat);
    flat.needsUpdate=true;
    const u={value:flat};files.set(name,u);
    loader.load(base+name+'.webp?v=15',t=>{
      if(name!=='quarter')t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=name==='patch'?1:4;
      if(['Leaf','quarter','herbarium','catchment','rills'].includes(name))t.flipY=false;
      u.value=t;flat.dispose();
    },undefined,()=>console.warn('Missing district texture',name));
    return u;
  }
  const pair=n=>[tex(n),tex(n+'-detail',[128,128,255,255])];
  const grain=tex('patch'),survey=tex('quarter',[0,0,0,255]);
  const herbarium=tex('herbarium',[80,105,49,0]),talus=pair('talus'),lichen=tex('lichen');
  const sward=tex('sward',[96,105,55,255]);
  const coverPixels=new Uint8Array(192*192*4),coverOrigin={value:new T.Vector2()};
  const cover=new T.DataTexture(coverPixels,192,192,T.RGBAFormat);
  cover.magFilter=cover.minFilter=T.LinearFilter;cover.needsUpdate=true;
  // Warm overlapping pools on the ground, independent of the coarse terrain normals.
  const headlights={value:new T.Vector4()},beamSlope={value:new T.Vector3()};
  const wheelOrigin={value:new T.Vector2(5000,5000)};
  const road=pair('grit'),rock=pair('slate'),blocks=pair('limestone'),earth=pair('bank'),wood=pair('timber');
  // Both walks start at the bridge landing and end in the open aisle.
  // The path mask, vegetation exclusion and HUD follow these same bends.
  const yardRoutes=[
    [[-20.63,19.82],[-18.66,15.78],[-14.7,11.67],[-10.3,7.81],[-9.29,5.74],[-6, -1]],
    [[-20.63,19.82],[-18.66,15.78],[-12.2,15.12],[-10.3,7.81],[-9.29,5.74],[-6,-1]]
  ];
  // Sample once per 10 cm. Blend the outer handspan into the existing
  // gravel shader, directly on the terrain triangles (no hovering ribbon).
  const laneBytes=new Uint8Array(480*400*2);
  for(const [route,points] of yardRoutes.entries()){
    for(let i=1;i<points.length-2;i++){
      const [a,b]=points[i-1],[x,z]=points[i],u=x-a,v=z-b;
      const r=route?(i<5?.78:1.02):(i>=8?1.98:1.48);
      for(let row=Math.max(0,Math.floor((Math.min(b,z)-5)*10));row<Math.min(400,(Math.max(b,z)+1)*10);row++)
      for(let col=Math.max(0,Math.floor((Math.min(a,x)+37)*10));col<Math.min(480,(Math.max(a,x)+43)*10);col++){
        const dx=(col+.5)*.1-40-a,dz=(row+.5)*.1+2-b;
        const t=Math.max(0,Math.min(1,(dx*u+dz*v)/(u*u+v*v)));
        const w=128+168*(r-Math.hypot(dx-u*t,dz-v*t));
        const k=2*(row*480+col);laneBytes[k]=Math.max(laneBytes[k],Math.min(255,w));
      }
    }
  }
  // Red holds the bazaar lanes, green the school trail in its own bounds.
  window.KubachiBurialPath?.paint(laneBytes,480,400);
  const laneMask=new T.DataTexture(laneBytes,480,400,T.RGFormat);
  laneMask.minFilter=laneMask.magFilter=T.LinearFilter;laneMask.needsUpdate=true;
  function onYardPath(x,z){
    if(window.KubachiFestivalYard?.clear(x,z))return true;
    if(x<=-40||x>=8||z<=2||z>=42)return false;
    return laneBytes[2*(Math.floor((z-2)*10)*480+Math.floor((x+40)*10))]>110;
  }
  const project=`
    varying vec3 scapeV,scapeN,scapeLocal;
    uniform sampler2D grainA,quarterA,stoneA,stoneN,finishA,finishN;
    uniform sampler2D ledgeA;
    uniform sampler2D talusA,talusN,lichenA,swardA;
    uniform sampler2D coverMap,weddingLane;
    uniform vec2 coverBase,wheelBase;
    float rut(vec2 pt){
      vec2 q=(pt-wheelBase)/16.;
      float edge=max(abs(q.x),abs(q.y));
      if(edge>=.5)return 0.;
      return (1.-smoothstep(.361,.498,edge))*texture2D(coverMap,q+.5).g;
    }
    uniform float scapeTime;uniform vec4 villageClimate;
    float jitter(vec2 p){
      vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    uniform float dusk,hourOfDay;
    // Align curtains, highlights and household lighting with the exported façade bays.
    // The glass reflects the sky while the curtains sit behind it and shift with the view.
    vec3 pane(vec2 st,vec3 ray,vec3 n,vec3 col,inout vec3 source,vec4 measured){
      vec3 ref=reflect(ray,n);
      float fres=pow(1.-clamp(abs(dot(n,ray)),.0,1.),3.);
      vec3 P=scapeV;
      bool hotel=abs(P.x+1571.)<20.1&&abs(P.z-164.48)<.071;
      bool school=abs(P.x+186.)<25.&&abs(P.z-29.)<20.&&P.y>17.6&&P.y<22.91;
      vec2 panel=vec2(fract(st.x/1.46+.124),fract(-st.y/1.93+.06));
      vec2 bay=floor(vec2(st.x*.37,-st.y*.33));
      float curtainScale=1.;
      if(measured.x+measured.y>.19){
        panel=measured.xz/(measured.xz+measured.yw);
        // X increases left to right on a surveyed opening regardless of its world orientation.
        bay=vec2(floor(-st.y-measured.z+.03),floor(dot(n.xz,P.xz)*1.92+.025)+floor(P.x+measured.x*n.z+.131));
      }else if(hotel){
        float u=-1571.-P.x;
        float x=abs(u);
        float center=x<2.34?1.15:x<4.74?3.5:x<7.28?6.:x<9.86?8.55:x<12.8?11.35:x<16.?14.1:17.9;
        float w=abs(center-11.35)<.01?2.1:1.6;
        float row=P.y<121.?0.:P.y<125.?1.:P.y<128.?2.:3.;
        float base=row<.1?118.08:row<1.5?121.99:row<2.5?125.33:128.58;
        float h=row<.1?2.41:row>2.5?2.61:2.46;
        if(row<.1){center=7.1;w=4.7;}
        if(row>2.5&&x<10.){center=x<4.76?2.3:7.3;w=4.12;}
        panel=vec2(.5+(x-center)/w,(P.y-base)/h);
        bay=vec2(sign(u)*center,row+71.);
        curtainScale=w/1.6;
      }else if(school){
        float u=dot(P.xz-vec2(-185.87,28.535),vec2(-.87462,-.48481));
        float x=abs(u),center=x<1.8?1.034:x<3.9?2.593:5.05+2.6*floor((x-5.05)/2.6+.5);
        float row=step(20.,P.y);
        panel=vec2(.5+(x-center)/1.1,(P.y-mix(17.77,21.14,row))/1.7);
        bay=vec2(center*sign(u),row+44.);
      }
      float seedA=jitter(bay+vec2(13.4,97.));
      float seedB=jitter(bay+vec2(91.,7.));
      // Reflected distant ridge, darker trees below the skyline, strip of clear sky above.
      float horizon=ref.y+.102+.088*sin(ref.x*13.1)+.048*sin(ref.z*17.6);
      float sky=smoothstep(-.12,.069,horizon);
      float clouds=smoothstep(.13,.64,sin(14.2*ref.x+ref.y*3.8)*.51+.43*sin(ref.z*11.81+ref.y*16.1));
      vec3 skyColor=mix(vec3(.073,.112,.136),vec3(.346,.502,.63)+vec3(.164,.134,.127)*clouds,sky);
      skyColor*=1.-.45*dusk;
      float reveal=.38+.62*smoothstep(.0,.102,min(min(panel.x,panel.y),min(1.-panel.x,1.-panel.y)));
      float pull=seedB>.73?.42:.125+.181*seedB;
      float shift=dot(ray,vec3(n.z,0.,-n.x))*.096/curtainScale;
      float shiftX=panel.x-shift-.031*sin(panel.y*3.54+seedA*3.);
      float seam=abs(shiftX-.5);
      float drape=smoothstep(.462-pull,.511-pull,seam);
      float wave=shiftX*54.*curtainScale+sin(shiftX*18.)*.89;
      float folds=.81+.13*cos(wave)+.113*cos(wave*1.66+seedB*3.);
      vec3 curtain=(seedA>.53?vec3(.532,.455,.378):vec3(.48,.481,.452))*folds;
      vec3 depths=mix(vec3(.055,.069,.086),vec3(.167,.17,.168),seedA);
      vec3 room=mix(depths,curtain,drape*.839);
      if(school&&seedB<.25)room+=.052*step(.5,fract(panel.y*10.));
      float evening=smoothstep(.11,.82,dusk)*(1.-smoothstep(21.35,23.96,hourOfDay)*.62);
      float threshold=school?.64:hotel?.351:.565;
      float occupied=step(threshold,seedA);
      if(hotel&&P.y<121.)occupied=1.;
      if(hourOfDay<5.9)occupied*=school?.0:.28;
      float warm=evening*occupied;
      float sideGlow=(1.-smoothstep(.0,.71,length(panel-vec2(.34+.26*seedB,.765))));
      float warmth=(.487+.496*sideGlow)*(.78+.23*folds)*(.86+.14*drape);
      source=mix(vec3(.986,.612,.251),vec3(1.,.816,.524),seedB)*warmth*warm*reveal;
      vec3 reflected=mix(room,skyColor,.415+.251*fres);
      reflected+=vec3(.079,.115,.135)*fres;
      source+=vec3(.126,.192,.236)*(.3+.7*sky)*(.52+.48*seedB)*(1.-dusk)*reveal;
      return reflected*reveal*(1.-.42*warm)+col*.031;
    }
  `;
  const start=`
    #include <color_fragment>
    vec3 P=scapeV;
    vec3 N=normalize(scapeN);
    vec3 absN=abs(N);
    vec3 srcTone=diffuseColor.rgb;
    vec3 tone=srcTone;
    vec3 eyeRay=inverseTransformDirection(-vViewPosition,viewMatrix);
    vec2 uv=P.xz;
    float level=length(vViewPosition);
    float faceUp=absN.y;
    vec3 sideU=vec3(1.,0.,0.);
    if(faceUp<.7){
      sideU=normalize(vec3(N.z,0.,-N.x));
      uv=vec2(dot(P,sideU),-P.y);
    }
    vec2 maskUV=(P.xz-50.)/512.+.5;
    vec3 surveyMask=texture2D(quarterA,clamp(maskUV,.001,.999)).rgb;
    vec2 surveyRange=abs(maskUV-.5);
    float hasMask=1.-smoothstep(.444,.495,max(surveyRange.x,surveyRange.y));
    surveyMask*=hasMask;
    vec3 patchA=texture2D(grainA,uv*.024).rgb-.5;
    vec3 patchB=texture2D(grainA,uv.yx*.093).rgb-.5;
    vec2 bumpXY=vec2(0.);
    vec3 lamp=vec3(0.);
    float archShade=0.;
  `;
  const dirt=`
    // The authored terrain stores a graded verge in its vertex colors.
    // Preserve the road widths, then break up each shoulder at two spatial scales.
    float green=srcTone.g-srcTone.r;
    float grassy=smoothstep(-.057,.051,green+.115*patchA.g+.082*patchB.y+.038*patchB.z);
    grassy*=1.-.956*surveyMask.b;
    float track=texture2D(weddingLane,(P.xz-vec2(-40.,2.))/vec2(48.,40.)).r;
    float footpath=smoothstep(.24,.76,track+.27*patchB.b+.19*patchA.g);
    grassy*=1.-footpath;
    float oldSlope=smoothstep(.049,.306,1.-absN.y+.164*patchA.g+.089*patchB.r);
    float gmask=grassy;
    vec2 laneUV=P.xz;
    vec2 a=laneUV*.147+patchA.r*.016;
    vec2 b=laneUV*.132+patchA.r*.029+patchB.gb*.012;
    vec3 grit=texture2D(stoneA,a).rgb;
    vec3 scrub=texture2D(finishA,b).rgb;
    vec3 gritN=texture2D(stoneN,a).rgb;
    vec3 scrubN=texture2D(finishN,b).rgb;
    float wear=surveyMask.r*(.8+.4*patchB.g);
    float sandy=smoothstep(.08,.6,patchA.x*1.19+patchA.g*.63+.13*oldSlope);
    float greenTint=grassy*(1.-.75*sandy);
    vec3 chalk=mix(srcTone,vec3(.68,.583,.458),.55);
    chalk=mix(chalk,vec3(.643,.546,.421)+.105*patchA.r,footpath*.87);
    vec3 pathTint=chalk*vec3(.985,.993,1.034)*(1.-.235*wear);
    vec3 grassTint=mix(vec3(.498,.431,.276),vec3(.331,.393,.214),greenTint);
    grassTint=mix(grassTint,vec3(.269,.336,.167),smoothstep(.078,.37,patchA.b*.49-patchB.r+.22*patchA.g));
    vec2 screeUV=vec2(P.x*.868-P.z*.497,P.z*.868+P.x*.497);
    vec3 moss=texture2D(lichenA,screeUV*.442+patchB.gr*.04).rgb;
    float breakup=clamp(.075+patchA.g*.57+patchB.r*.44+grassy*.75,.0,1.);
    vec3 detailCol=mix(grit,scrub,breakup);
    detailCol=mix(detailCol,moss,smoothstep(.05,.26,greenTint*.23+patchA.g*.49+patchB.r*.19)*.537);
    vec3 detailN=mix(gritN,scrubN,breakup);
    // Pebbles that are still large enough to read from a chase camera share
    // the gravel scan with a much finer layer rotated across its grain.
    vec2 fineUV=screeUV*.632+patchB.rg*.044;
    vec3 grains=texture2D(stoneA,fineUV).rgb;
    float nearSoil=1.-smoothstep(7.,24.,level);
    float loose=(.56+.408*smoothstep(-.28,.251,patchB.g+.21*patchA.g))*(1.-.672*wear);
    float bare=(1.-.72*greenTint)*nearSoil;
    detailCol+=(grains-.5)*(.73-.28*loose)*bare;
    float pebble=clamp((grit.r*.473+grit.g*.527-.531)*3.612,0.,1.)*bare*loose;
    float crevice=clamp((.419-grit.r*.48-grit.g*.52)*3.54,0.,1.)*bare;
    pathTint=mix(pathTint,vec3(.701,.681,.625)+.162*patchB.b,pebble*.73);
    pathTint*=1.-.301*crevice+.081*pebble;
    // On broken slopes expose thin bands of schist and their loose fragments.
    // Blend at the talus foot according to grade, so the gravel returns on gentler inclines.
    float bluff=smoothstep(.116,.418,oldSlope*.73+.21*patchA.y+patchB.g*.36+.08*cos(P.y*2.14+patchA.x*5.));
    bluff*=mix(.067,1.,grassy);
    float pocket=.52*sin(.663*P.x-.527*P.z)+.38*sin(.759*P.z+.48*P.x)+.296*cos(1.661*P.x+.81*P.z);
    float clearing=(1.-smoothstep(-.93,-.248,pocket+patchA.g*.424+patchB.r*.371))*grassy;
    bluff=max(bluff,clearing*smoothstep(.015,.102,1.-absN.y+patchB.g*.163)*.794);
    if((abs(P.x+93.)<13.&&abs(P.z-79.)<40.)||(abs(P.x+1501.)<50.&&abs(P.z-69.)<44.))bluff*=.13;
    grassTint=mix(grassTint,vec3(.473,.377,.253),clearing*.752);
    vec2 seamUV=vec2(screeUV.x+.137*screeUV.y,-P.y+.153*screeUV.y);
    vec2 roughUV=mix(screeUV,seamUV,oldSlope)*vec2(.264,.367)+.059*patchA.rg;
    vec3 shale=texture2D(talusA,roughUV).rgb;
    vec3 shaleN=texture2D(talusN,roughUV).rgb;
    vec3 torn=vec3(.46,.431,.374)+patchA.x*vec3(.081,.061,.049);
    grassTint=mix(grassTint,torn,bluff*.944);
    detailCol=mix(detailCol,shale,bluff*.883);
    detailN=mix(detailN,shaleN,bluff);
    tone=mix(pathTint,grassTint,gmask);
    tone*=clamp(.21+1.57*detailCol,.36,1.46)*(.85+.15*detailN.z);
    tone*=1.+patchA.r*.223+patchA.y*.186+patchB.y*.21+patchB.z*.098;
    vec2 nearUV=(P.xz-coverBase)/48.;
    float coverFade=1.-smoothstep(.348,.497,max(abs(nearUV.x),abs(nearUV.y)));
    float roots=texture2D(coverMap,nearUV+.5).r;
    tone*=1.-.312*surveyMask.g;
    tone*=1.-coverFade*roots*.523;
    // Distributed stalks seen from overhead continue through gaps between the
    // wind-deformed clumps and meet the closely cropped lawn at both forecourts.
    vec3 grassFloor=texture2D(swardA,screeUV*.357+patchA.gr*.074).rgb;
    float mulch=smoothstep(.112,.737,greenTint)*(1.-bluff)*(1.-clearing*.834);
    tone*=mix(vec3(1.),vec3(.352)+grassFloor*vec3(1.521,1.309,2.531),mulch*.858);
    // At ground level the coarse albedo loses texture between taller patches.
    // Mix a differently oriented sample at the scale of leaves in the litter.
    if(nearSoil>.01&&mulch>.02){
      vec2 tiny=vec2(P.x*.38+P.z*.925,P.x*.925-P.z*.38)*1.42+.011*patchB.gr;
      vec3 litter=texture2D(swardA,tiny).rgb;
      float fibre=dot(litter-grassFloor,vec3(.55,1.13,.23));
      float part=nearSoil*mulch;
      tone*=1.+clamp(fibre,-.42,.45)*part*.74;
      detailN.xy+=vec2(litter.g-litter.r,litter.r-litter.b)*.35*part;
    }
    float compressed=rut(P.xz)*(.84+.15*patchB.g-.39*greenTint);
    tone*=1.-compressed*vec3(.247,.275,.293);
    bumpXY=(detailN.xy-.5)*(1.29+.604*nearSoil);
    if(dusk>.03){
      float toPost=min(length(P.xz-vec2(-18.661,18.968)),length(P.xz-vec2(-3.276,26.381)));
      float arc=1.-smoothstep(.12,3.83,toPost+patchB.g*.21);
      lamp+=vec3(.239,.135,.048)*(dusk*arc)*(.6+.79*grit.r);
    }
    // Compacted earth and wheel marks in front of the east shop row.
    if(P.x>-9.&&P.x<44.&&P.z>-6.&&P.z<35.){
      vec2 m=mat2(.95544,-.29532,.29532,.95544)*(P.xz-vec2(16.435,15.786));
      float court=(1.-smoothstep(10.,13.,abs(m.x+2.6)))*(1.-smoothstep(6.7,9.,abs(m.y-7.3)));
      float road=m.x+2.31*m.y-.025*m.y*m.y-11.79;
      float tyre=abs(abs(road+.01)-1.438)+.039*patchB.x+.03*patchA.y;
      float dark=(1.-smoothstep(.075,.285,tyre))*(.59+.56*grit.y+patchA.y*.81);
      float dirt=clamp(.431+.44*grit.r+.36*patchB.g+.21*scrub.r+.135*grains.g,.42,1.3);
      float wet=1.-smoothstep(.48,1.,length((m-vec2(-5.96,8.03))*vec2(.88,1.55))+.83*patchB.z+.73*patchA.x+.49*(grit.x-.43));
      vec3 ruts=vec3(.638,.527,.381)*dirt*(1.-.315*dark-.43*wet);
      tone=mix(tone,ruts,court*(.81-.32*pebble));
      vec2 uvRock=mat2(.91,.42,-.42,.91)*m*vec2(3.21,4.27)+.25*patchB.xy+.13*gritN.xy;
      vec2 cell=floor(uvRock);
      vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      seed=fract((seed.xxy+seed.yxx)*seed.zyx);
      vec2 stone=fract(uvRock)-.5+(seed.xy-.5)*.406;
      float radius=length(stone*vec2(.69+.49*seed.z,.81+.54*seed.y))+.143*patchB.z+.129*(gritN.y-.5);
      float show=smoothstep(.15,.55,patchA.z*.92+patchB.x*.53+grit.r*.38+.58*seed.z-.26);
      float clay=.17+.83*smoothstep(1.38,4.27,abs(road)+.54*patchA.y+.64*seed.y);
      float cobble=clay*court*show*(1.-smoothstep(.123,.233,radius-.177*seed.x));
      tone=mix(tone,vec3(.754,.687,.582)*(.47+grit.x+.26*stone.y),(.25+.48*seed.x)*cobble);
      bumpXY=bumpXY*(1.-.43*court)+stone*cobble*.51;
    }
    // Worn turf and dust in the first handspan by the stone edging.
    if(abs(P.x+1571.)<26.&&abs(P.z-146.5)<19.&&P.y>116.){
      vec2 lawn=P.xz-vec2(-1572.,146.5);
      float circleEdge=length(lawn)-5.5;
      float border=min(abs(lawn.y+17.7)-.3,abs(lawn.y)-1.3);
      if(lawn.y>-18.&&lawn.y<5.5)border=min(border,abs(lawn.x)-1.3);
      float edge=max(0.,min(circleEdge,border));
      float wearOut=(1.-smoothstep(.0,.63,edge+patchB.g*.47))*.68;
      tone=mix(tone,pathTint*(.22+1.53*grit),wearOut);
      tone*=.65+.35*smoothstep(.0,.22,edge);
    }
    if(P.x>-148.&&P.x< -24.&&P.z>30.&&P.z<146.){
      float trail=texture2D(weddingLane,(P.xz-vec2(-148.,30.))/vec2(124.,116.)).g;
      float worn=smoothstep(.24,.79,trail+.26*patchB.g+.18*patchA.b+.12*(scrub.r-.5));
      vec3 clay=vec3(.52,.414,.302)*(.43+.83*scrub.r+.25*scrub.g+.17*grains.r+.23*patchB.b+.14*patchA.g);
      tone=mix(tone,clay,worn);
      bumpXY=mix(bumpXY,(scrubN.xy-.5)*1.24,worn);
      grassy*=1.-worn;
    }
    float damp=villageClimate.x;
    float wetStone=smoothstep(-.12,.22,patchA.x+patchB.y*.63+.36*(grit.x-.5))*damp*(1.-grassy);
    tone*=1.-damp*.228-wetStone*.18;
    float grazing=pow(1.-abs(eyeRay.y),3.);
    tone+=vec3(.31,.38,.45)*wetStone*(.075+.867*grazing);
    float powder=clamp(villageClimate.y*1.35+.55*patchA.y+.63*patchB.x+.41*(grit.y-.5),0.,1.);
    powder*=smoothstep(.0,.19,villageClimate.y)*smoothstep(.43,.88,faceUp);
    powder*=mix(.45,.94,grassy)*(1.-compressed*.71);
    tone=mix(tone,vec3(.805,.863,.92)*(.94+.26*patchB.b+.37*(grit.x-.5)),powder);
    bumpXY*=1.-.52*powder-.32*wetStone;
    if(abs(P.x+186.)<27.&&abs(P.z-29.)<30.&&P.y>15.){
      vec2 court=mat2(-.87462,.48481,-.48481,-.87462)*(P.xz-vec2(-185.87,28.535));
      float edge=max(abs(court.y-19.46),abs(court.x)-9.59);
      float worn=1.-smoothstep(.0,.83,edge+patchB.g*.59);
      tone=mix(tone,pathTint*(.27+1.43*grit),worn*.47);
    }
  `;
  const wall=`
    vec2 blocksUV=uv*vec2(.325,.346);
    vec2 slabUV=uv*vec2(.313,.395);
    vec3 lime=texture2D(stoneA,blocksUV).rgb;
    vec3 stone=texture2D(finishA,slabUV).rgb;
    vec3 limeN=texture2D(stoneN,blocksUV).rgb;
    vec3 slateN=texture2D(finishN,slabUV).rgb;
    float section=fract(abs(dot(floor(N.xz*8.+.5),vec2(.615,.278)))+.18);
    float rough=smoothstep(.35,.8,section+patchA.g*.27);
    vec3 weather=mix(lime,stone,rough);
    vec3 normalSample=mix(limeN,slateN,rough);
    float damp=clamp(.18+.17*patchA.g+.28*patchB.x,.0,.45);
    vec3 sand=mix(srcTone,vec3(.663,.598,.511),.43);
    sand*=vec3(.981,.984,.972);
    tone=sand*clamp(.163+1.67*weather,.36,1.42);
    tone*=.73+.27*normalSample.z;
    tone*=(1.+patchA.r*.17+patchB.g*.09-.18*damp);
    if(baySpan.x+baySpan.y>1.){
      // Each surface carries distances from the surveyed masonry corners,
      // allowing short damp skirts, eave shadows and stones tied through the corner.
      float side=min(baySpan.x,baySpan.y);
      float bottom=baySpan.z, top=baySpan.w;
      float plinth=1.-smoothstep(.038,.733,bottom+.237*patchB.g+.103*patchB.r);
      float runoff=texture2D(grainA,uv*vec2(.763,.071)).g;
      float upper=1.-smoothstep(.14,.77+.34*runoff,top);
      float ledge=1.-smoothstep(.047,.304,top);
      float edge=1.-smoothstep(.047,.447,side);
      tone*=1.-.177*plinth-.143*upper-.174*ledge-.057*edge;
      tone+=vec3(-.043,-.017,-.027)*plinth;
      float inset=mod(floor(bottom*3.19),2.);
      float quoins=1.-smoothstep(.22+.147*inset,.26+.147*inset,side);
      float course=1.-smoothstep(.008,.055,fract(bottom*3.19));
      tone*=1.+quoins*(.083-.161*course-.079*rough);
      tone*=1.-.138*runoff*runoff*(plinth+upper);
    }
    bumpXY=(normalSample.xy-.5)*1.23;
  `;
  const beam=`
    vec2 w=uv.yx*.59;
    vec3 bark=texture2D(stoneA,w).rgb,grain=texture2D(stoneN,w).rgb;
    tone=srcTone*(.32+1.34*bark)*(.83+.17*grain.z);
    tone*=1.+patchA.g*.09;
    bumpXY=(grain.xy-.5)*.68;
  `;
  const masonry=`
    vec2 sUV=uv*.31;
    vec3 grime=texture2D(stoneA,sUV).rgb,grimeN=texture2D(stoneN,sUV).rgb;
    float plaster=smoothstep(.29,.55,srcTone.r);
    float windowPane=(1.-smoothstep(.34,.51,srcTone.r))*smoothstep(.006,.035,srcTone.b-srcTone.r);
    tone=mix(srcTone,srcTone*(.28+1.4*grime)*(.81+.19*grimeN.z),plaster);
    if(windowPane>.023&&faceUp<.15&&srcTone.b>.159){
      tone=mix(tone,pane(uv,eyeRay,N,srcTone,lamp,vec4(0.)),windowPane*.91);
      lamp*=windowPane*.754;
    }
    if(srcTone.r>.997&&abs(srcTone.g-.8784)<.003&&abs(srcTone.b-.6314)<.003)
      lamp+=vec3(1.,.72,.346)*dusk;
    bumpXY=(grimeN.xy-.5)*plaster*.93;
  `;
  const sheet=`
    // Standing seams on sheet-metal roof planes. Color-coded glazing stays translucent in tone.
    float glassMask=step(faceUp,.08)*smoothstep(.61,.745,srcTone.g)*smoothstep(-.018,.002,srcTone.b-srcTone.g);
    float hotel=step(abs(P.x+1571.),24.)*step(abs(P.z-175.),16.);
    glassMask=max(glassMask,hotel*step(faceUp,.08)*step(.93,srcTone.r)*step(.13,srcTone.g-srcTone.b));
    float school=step(abs(P.x+186.),35.)*step(abs(P.z-29.),36.);
    if(school>.5){
      // The white gable trim shares the pane tint. Light only the two rows of classrooms.
      float inRow=max(step(abs(P.y-18.63),.874),step(abs(P.y-21.965),.837));
      glassMask=step(faceUp,.08)*step(.94,srcTone.r)*step(.926,srcTone.b)*inRow;
    }
    float roof=smoothstep(.55,.88,faceUp);
    float r=fract(uv.x*2.12);
    float seam=(smoothstep(.91,.944,r)-smoothstep(.948,.998,r))*(1.-smoothstep(15.,44.,level));
    float ribs=(sin(uv.x*45.)*.5+sin(uv.x*92.)*.21)*(1.-smoothstep(10.,26.,level));
    vec3 oxidation=texture2D(finishA,uv*.19).rgb-.5;
    vec3 zinc=srcTone*(.904+patchA.r*.12+patchA.g*.09+oxidation*.16+patchB.g*.083-.25*seam+.07*ribs);
    zinc+=vec3(.032,.05,.069)*clamp(1.1-abs(dot(N,eyeRay)),0.,1.);
    // The exposed tin on the old ridge has staggered joins and weathered
    // replacement sheets. Keep painted roofs around the new village.
    float oldSlope=smoothstep(45.,138.,P.z)*(1.-smoothstep(119.,284.,abs(P.x-146.)));
    if(oldSlope>.0 && roof>.0){
      vec2 cell=vec2(floor(uv.x*1.47),floor(uv.y*.48+floor(uv.x*1.47)*.37));
      float sheetTone=fract(52.982*fract(dot(cell,vec2(.06711,.00583))));
      vec2 edge=fract(vec2(uv.x*1.47,uv.y*.48+cell.x*.37));
      float joins=1.-smoothstep(.002,.024,min(edge.x,edge.y));
      float rust=smoothstep(.791,.927,sheetTone)*smoothstep(-.082,.195,patchA.g+.48*oxidation.r+.13*edge.y+.155*sin(uv.y*5.1+patchA.g*32.));
      vec3 metal=mix(zinc,vec3(.625,.666,.693),.48)*(.97+.11*sheetTone+oxidation*.21);
      metal=mix(metal,vec3(.452,.216,.126)*(.94+patchA.r),.84*rust);
      metal*=1.-.27*joins*(1.-smoothstep(18.,61.,level));
      zinc=mix(zinc,metal,oldSlope*.89);
    }
    vec3 plaster=srcTone*clamp(.655+.53*texture2D(stoneA,uv*.294).rgb,.68,1.095);
    plaster*=1.+.088*patchA.x+.072*patchB.g;
    tone=mix(plaster,zinc,roof);
    if(baySpan.x+baySpan.y>.5&&srcTone.r>.59)glassMask=1.;
    if(glassMask>.012){
      vec3 glass=pane(uv,eyeRay,N,vec3(.1,.13,.145),lamp,baySpan);
      tone=mix(tone,glass,glassMask*.986);
      lamp*=glassMask;
    }
    bumpXY.x=roof*(.21*ribs+.26*seam);
    if(abs(P.x+1571.)<26.&&abs(P.z-146.5)<19.&&P.y>116.&&P.y<120.3){
      vec2 court=P.xz-vec2(-1572.,146.5);
      float rPool=length(court);
      if(abs(P.y-117.74)<.012&&faceUp>.8){
        // Offset stone paving. Radial cuts exactly follow the existing outer ring.
        bool ring=rPool<5.51&&srcTone.r>.791;
        vec2 slab=ring?vec2(atan(court.y,court.x)*11.4591559,(rPool-3.75)*3.42857):court*vec2(1.923,3.0769);
        slab.x+=mod(floor(slab.y),2.)*.5;
        vec2 edge=abs(fract(slab)-.5);
        float gap=smoothstep(.449,.496,max(edge.x,edge.y))*(1.-smoothstep(21.,38.,level));
        float soaked=1.-smoothstep(3.64,4.47,rPool+patchB.g*.32);
        float coping=smoothstep(5.08,5.16,rPool)*step(rPool,5.52);
        vec3 paving=mix(vec3(.733,.686,.611),vec3(.47,.375,.312),coping);
        tone=paving*(.907+.157*jitter(floor(slab))+.45*oxidation.r-.42*gap-.231*soaked+.118*patchB.y);
        bumpXY=gap*(fract(slab)-.5)*.29;
      }
      if(rPool<3.61&&P.y>117.763){
        tone=vec3(.623,.588,.536)*(.363+1.22*texture2D(stoneA,uv*.653).rgb+.25*patchB.g);
        float rim=step(119.,P.y);
        float surface=mix(118.38,119.65,rim),width=mix(3.245,.923,rim);
        if(abs(surface-P.y)<.01&&rPool<width&&faceUp>.95){
          vec2 ripples=texture2D(grainA,court*.24+scapeTime*vec2(.033,-.027)).gb-.5;
          float spread=sin(43.*rPool-6.75*scapeTime+2.5*ripples.x);
          float foam=1.-smoothstep(.025,.225,abs(rPool-mix(1.65,.76,rim)+ripples.y*.25));
          float edge=1.-smoothstep(.0,.158,width-rPool);
          vec3 waveNormal=normalize(vec3(ripples.x*.36,1.,ripples.y*.28+spread*.075));
          float horizon=max(0.,reflect(eyeRay,waveNormal).y);
          float glint=pow(max(0.,dot(reflect(eyeRay,waveNormal),normalize(vec3(-.56,.76,-.47)))),55.);
          tone=mix(vec3(.364,.538,.567),vec3(.226,.367,.323),horizon);
          tone+=glint*.63+foam*(.23+ripples.y*.43)+.056*spread+.104*ripples.x-.17*edge;
          bumpXY=waveNormal.xz*.62;
        }
      }
    }
    if(school>.5&&abs(P.y-16.321)<.018&&faceUp>.94){
      vec2 walk=mat2(-.87462,.48481,-.48481,-.87462)*(P.xz-vec2(-185.87,28.535));
      vec2 brick=walk*vec2(2.7,4.83);
      brick.x+=mod(floor(brick.y),2.)*.5;
      vec2 edge=abs(fract(brick)-.5);
      float light=(.815+.21*jitter(floor(brick)));
      float gap=smoothstep(.445,.484,max(edge.x,edge.y))*(1.-smoothstep(12.,43.,level));
      vec3 slab=mix(vec3(.612,.57,.501),vec3(.615,.435,.33),step(abs(abs(walk.x)-3.33),.397));
      tone=slab*(1.+patchA.x*.22+patchB.g*.15+oxidation.x*.48)*light*(1.-.44*gap);
      bumpXY=gap*(fract(brick)-.5)*.37;
    }
  `;
  const stairOpen={value:0};
  const plaza=`
    // Open the stairwell only from below. A flush hatch covers the landing.
    if(abs(P.y-3.04)<.01&&length(P.xz-vec2(108.,111.6))<3.38&&stairOpen>.5)discard;

    vec2 co=uv*.36;
    bool keepWall=length(P.xz-vec2(108.,111.6))<6.77&&absN.y<.81;
    if(keepWall){
      // Nineteen whole repeats around the keep so the mortar courses continue past the seam.
      vec2 local=P.xz-vec2(108.,111.6);
      co=vec2(atan(local.x,-local.y)*3.023944,-P.y*.464);
    }
    vec3 block=texture2D(stoneA,co).rgb;
    vec3 crag=texture2D(stoneN,co).rgb;
    float paneMask=smoothstep(.006,.056,srcTone.b-srcTone.r)*(1.-smoothstep(.32,.56,srcTone.r));
    vec3 dust=texture2D(finishA,uv*.153).rgb;
    vec3 dustN=texture2D(finishN,uv*.153).rgb;
    dust+=(texture2D(finishA,uv.yx*vec2(.562,-.562)).rgb-.5)*(.71*(1.-smoothstep(8.,25.,level)));
    float bed=smoothstep(.73,.955,absN.y);
    vec3 detail=mix(block,dust,bed),surfaceN=mix(crag,dustN,bed);
    float fade=smoothstep(.19,.394,srcTone.r)*.885;
    tone=srcTone*(.964+.19*patchA.g+.10*patchB.g);
    tone*=mix(vec3(1.),clamp(.40+1.17*detail,.42,1.37)*(.84+.16*surfaceN.z),fade);
    if(paneMask>.022&&faceUp<.14){
      tone=mix(tone,pane(uv,eyeRay,N,srcTone,lamp,vec4(0.)),paneMask*.86);
      lamp*=paneMask*.709;
    }
    float courtyard=step(P.y,1.1)*step(length(P.xz-vec2(-12.,16.)),24.);
    float ascent=step(length(P.xz-vec2(52.,46.)),59.)*step(P.y,-.09);
    float lane=max(courtyard*.76,ascent*.7);
    float bankTint=smoothstep(.013,.076,srcTone.g-srcTone.r);
    vec3 clay=vec3(.597,.493,.383)*(.26+1.47*dust)*(1.+.17*patchA.r+.072*patchB.g);
    tone=mix(tone,clay,bed*lane*(1.-bankTint));
    if(lane>0.)tone*=1.-rut(P.xz)*bed*lane*vec3(.204,.237,.272);
    if(ascent>.5&&bed>.26&&srcTone.r>.264&&srcTone.r<.333&&srcTone.g<.24){
      // The original drainage run is a continuous strip. Dirt lodges in its stone joints.
      vec2 gully=vec2(P.x*.794+P.z*.608,P.z*.794-P.x*.608);
      float split=fract(gully.x*2.72+gully.y*.285+patchB.b*.147);
      float joint=(1.-smoothstep(.004,.069,min(split,1.-split)))*(1.-smoothstep(11.,25.,level));
      tone=mix(clay,vec3(.39,.342,.254)*(.4+1.21*dust),.55)*(.928+.31*patchB.y-.39*joint);
      bumpXY+=(dustN.xy-.5)*.69;
    }
    tone*=1.-.25*surveyMask.g*bed;
    if(courtyard>.5&&dusk>.03){
      float toPost=min(length(P.xz-vec2(-18.661,18.968)),length(P.xz-vec2(-3.276,26.381)));
      lamp+=vec3(.243,.131,.049)*bed*dusk*(1.-smoothstep(.12,3.83,toPost+patchB.g*.21))*(.58+.83*dust.r);
    }
    if(abs(P.y-4.42)<.59&&length(P.xz-vec2(-13.5,23.3))<13.&&
        distance(srcTone,vec3(.764706,.705882,.603922))<.003){
      lamp+=vec3(1.,.754,.391)*dusk;
    }
    bumpXY+=(surfaceN.xy-.5)*fade;
    vec2 local=P.xz-vec2(108.,111.6);
    if(dot(local,local)<283.){
      float safeStone=step(.29,srcTone.r)*step(.23,srcTone.g)*step(.04,srcTone.r-srcTone.b);
      if(keepWall){
        vec3 lime=srcTone*vec3(.875,.974,1.135);
        vec3 cove=texture2D(ledgeA,co*.43).rgb;
        vec3 dressed=lime*clamp(.17+1.32*block+.34*cove,.34,1.34);
        float runoff=clamp(.18+patchB.z*.12+patchA.g*.19+.083*sin(8.5*co.x),.0,.37);
        float damp=1.-smoothstep(-9.,-6.13,P.y+patchA.g*.41);
        dressed*=1.-.14*runoff-.26*damp+.061*patchB.y;
        tone=mix(tone,dressed,safeStone);
        bumpXY=(crag.xy-.5)*1.07*safeStone;
      }else if(P.y<-6.55&&absN.y<.72){
        vec3 shale=texture2D(ledgeA,uv*.357).rgb;
        tone=mix(tone,tone*vec3(.851,.921,1.028)*(.32+shale*1.35),safeStone*.855);
      }
      vec2 gate=local-vec2(-6.805,-6.665);
      float toGate=dot(gate,vec2(.292,.956));
      float across=abs(dot(gate,vec2(.956,-.292)));
      float covered=smoothstep(-.21,.51,toGate)*(1.-smoothstep(4.7,6.1,toGate));
      archShade=covered*(1.-smoothstep(2.05,2.63,across))*(1.-smoothstep(-6.98,-5.9,P.y));
    }
    vec2 square=P.xz-vec2(-13.5,23.3);
    vec2 span=mat2(.898794,-.438371,.438371,.898794)*square;
    if(abs(span.x)<9.4&&abs(span.y)<1.56&&P.y<3.62){
      float soffit=1.-smoothstep(.95,1.39,abs(span.y));
      archShade=soffit*(1.-smoothstep(1.14,1.68,abs(span.x)));
      if(srcTone.r>.359&&srcTone.b<srcTone.r){
        vec3 stratum=texture2D(ledgeA,uv*vec2(.362,.303)).rgb;
        float waterline=1.-smoothstep(.419,1.23,P.y+patchA.g*.29);
        float voussoir=1.-smoothstep(.05,.22,abs(length(vec2(span.x,max(.0,P.y-1.515)))-1.386));
        tone*=mix(vec3(.854,.922,1.025),vec3(.961,1.,1.042),voussoir);
        tone*=.504+stratum*1.03-.178*waterline;
        tone*=1.-.29*soffit;
      }
    }
  `;
  const reception=`
    // The wedding asset contains the raised earth court, tables and costumed spectators.
    // Apply ground only to the plate beneath the dancers, never to white clothes or faces.
    vec2 court=scapeLocal.xz;
    float lateral=dot(court,vec2(-.898794,-.438371));
    float along=dot(court,vec2(-.438371,.898794));
    float floorMask=(1.-smoothstep(.024,.05,abs(scapeLocal.y)))*smoothstep(.94,.99,absN.y);
    vec3 grit=texture2D(stoneA,court*.196).rgb;
    vec3 gritN=texture2D(stoneN,court*.196).rgb;
    grit+=(texture2D(stoneA,court.yx*.694).rgb-.5)*.496;
    float ring=smoothstep(2.8,5.5,length(court)+.45*patchA.y);
    float edge=1.-.32*ring-.08*smoothstep(1.93,2.88,length(court));
    vec3 pathTint=mix(srcTone,vec3(.644,.554,.435),.71);
    vec3 dust=pathTint*(.24+grit*1.51)*(.94+.06*gritN.z);
    dust*=edge+.22*patchA.r+.106*patchA.g+.109*patchB.g;
    tone=mix(tone,dust,floorMask);
    bumpXY=(gritN.xy-.5)*.84*floorMask;
    if(along< -9.26&&abs(lateral)<2.74&&scapeLocal.y<0.&&absN.y>.8){
      // The old, bright solid treads are now the dark joints between slabs.
      tone*=.54+.27*grit.r;
    }
    if(abs(abs(lateral)-5.046)<.522&&abs(along)<3.336&&scapeLocal.y>.564&&scapeLocal.y<.825){
      vec2 st=vec2(along,absN.y>.5?lateral:scapeLocal.y)*6.8;
      vec2 o=abs(fract(st)-.5);
      float diamond=1.-smoothstep(.018,.068,abs(o.x+o.y-.31));
      float red=1.-smoothstep(.075,.125,length(o));
      vec3 ivory=vec3(.838,.777,.63)+patchB.g*.11;
      tone=mix(ivory,vec3(.51,.403,.215),diamond*.55);
      tone=mix(tone,vec3(.47,.181,.106),red);
      tone*=.941+.062*cos(along*50.);
    }
    if((scapeLocal.y>2.65||length(court)>8.71||scapeLocal.y<-.08)&&absN.y<.45){
      vec3 front=texture2D(finishA,uv*.327).rgb;
      tone=mix(tone,vec3(.693,.611,.505),.315)*(.216+1.52*front);
      tone*=.974+.31*patchB.g+.168*patchA.r;
      bumpXY=(texture2D(finishN,uv*.327).xy-.5)*1.047;
    }
  `;
  function material(label,code,main,second=main){
    const mat=matte.clone();
    mat.customProgramCacheKey=()=>label+'-scape15';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.villageClimate=weatherSurface;
      Object.assign(shader.uniforms,{grainA:grain,quarterA:survey,stoneA:main[0],stoneN:main[1],finishA:second[0],finishN:second[1],ledgeA:rock[0],scapeTime:clock,dusk,hourOfDay});
      Object.assign(shader.uniforms,{talusA:talus[0],talusN:talus[1],lichenA:lichen,swardA:sward});
      shader.uniforms.coverMap={value:cover};shader.uniforms.coverBase=coverOrigin;
      shader.uniforms.wheelBase=wheelOrigin;
      shader.uniforms.weddingLane={value:laneMask};
      shader.vertexShader='varying vec3 scapeV,scapeN,scapeLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          scapeV=(modelMatrix*vec4(position,1.)).xyz;scapeN=normal;scapeLocal=position;
      `);
      shader.fragmentShader=project+shader.fragmentShader.replace('#include <color_fragment>',start+code+`
        ${label==='sheet'||label==='masonry'||label==='plaza'||label==='wall'?`
          if(P.y>-420.&&faceUp>.68){
            float snowEdge=smoothstep(.68,.95,faceUp)*clamp(villageClimate.y*(.83+.72*patchA.g+.52*patchB.r),0.,.94);
            tone=mix(tone*(1.-.19*villageClimate.x),vec3(.823,.87,.912)*(.98+.25*patchB.b),snowEdge);
          }`:''}
        diffuseColor.rgb=clamp(tone,vec3(.017),vec3(1.03));
        totalEmissiveRadiance+=lamp;
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal *= faceDirection;
        vec3 sideV=faceUp<.7?vec3(0.,-1.,0.):vec3(0.,0.,1.);
        normal=normalize(normal+mat3(viewMatrix)*(sideU*bumpXY.x-sideV*bumpXY.y));
      `);
      if(label==='ground'){
        // The sun's soft PCF kernel normally covers only a few centimetres.
        // On the sloping road a tall vehicle projects a very long silhouette.
        // Spread the same 16 comparisons over a disc. Bias the outer taps
        // progressively so nearby tyres retain their close contact shadow.
        const disc=Array.from({length:16},(_,i)=>{
          const radius=Math.sqrt(i)*2.18,angle=i*2.399963;
          const dx=(Math.cos(angle)*radius).toFixed(3),dy=(Math.sin(angle)*radius).toFixed(3);
          return 'texture2DCompare(shadowMap,shadowCoord.xy+vec2('+dx+','+dy+')/shadowMapSize,shadowCoord.z-'+(radius*.00024).toFixed(6)+')';
        });
        const soft=/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]+?#elif defined\( SHADOWMAP_TYPE_VSM \)/;
        const shadow=T.ShaderChunk.shadowmap_pars_fragment.replace(soft,
          '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\n shadow=('+disc.join('+')+')*.0625;\n#elif defined( SHADOWMAP_TYPE_VSM )');
        shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadow);
        shader.uniforms.headlights=headlights;shader.uniforms.beamSlope=beamSlope;
        shader.fragmentShader='uniform vec4 headlights;uniform vec3 beamSlope;\n'+shader.fragmentShader.replace('totalEmissiveRadiance+=lamp;',`
          totalEmissiveRadiance+=lamp;
          if(dot(headlights.zw,headlights.zw)>.5){
            vec2 gap=scapeV.xz-headlights.xy;
            float reach=dot(gap,headlights.zw);
            float off=abs(dot(gap,vec2(-headlights.w,headlights.z)));
            float above=scapeV.y-beamSlope.x-beamSlope.y*reach;
            float falloff=smoothstep(2.25,5.4,reach)*(1.-smoothstep(6.,27.,reach));
            float width=.76+max(0.,reach)*.218;
            vec2 q=(vec2(off-.79,off+.79))/width;
            vec2 glow=exp(-q*q*1.52);
            falloff*=beamSlope.z*(1.-smoothstep(.9,3.6,abs(above)));
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.497,.431,.326)*falloff*(glow.x+glow.y);
          }
        `);
      }
      if(label==='wall'||label==='sheet'){
        shader.vertexShader='attribute vec4 casing; varying vec4 baySpan;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n baySpan=casing*.08;');
        shader.fragmentShader='varying vec4 baySpan;\n'+shader.fragmentShader;
      }
      if(label==='plaza'){
        shader.uniforms.stairOpen=stairOpen;
        shader.fragmentShader='uniform float stairOpen;\n'+shader.fragmentShader;
      }
      if(label!=='reception')shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          // Match distant terrain shading instead of bleaching loaded districts to pure fog.
          float mist=(1.-exp(-.00118*level))*.817;
          if(P.y>-420.)mist=1.-(1.-mist)*exp(-level*(.00068*villageClimate.w+.024*villageClimate.z*villageClimate.z));
          vec3 air=fogColor*vec3(.823,.907,.994);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,air,mist);
        #endif
      `);
      if(label==='plaza')shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
        // Only indirect light reaches the masonry beneath either covered entrance.
        outgoingLight=mix(outgoingLight,reflectedLight.indirectDiffuse*vec3(.877,.878,.931),archShade);
        #include <output_fragment>
      `);
    };
    return mat;
  }
  const mats=[matte,material('wall',wall,blocks,rock),material('beam',beam,wood),
    material('masonry',masonry,rock),material('ground',dirt,road,earth),material('sheet',sheet,blocks,earth),material('plaza',plaza,blocks,road)];
  mats.weatherSurface=weatherSurface;
  const party=material('reception',reception,road,blocks);
  if(window.KubachiResort)Object.assign(mats,window.KubachiResort.finish(T,mats,dusk,clock));
  // A shared non-uniform height field exported directly from the full Unreal
  // relief. Near the village every sample survives. Outlying strips are sparser.
  async function relief(){
    const response=await fetch(base+'ridge.bin?v=15');
    if(!response.ok)throw Error('Terrain packet missing');
    const data=await response.arrayBuffer(),header=new DataView(data);
    const n=header.getUint32(4,true);
    if(header.getUint32(0,false)!==0x4b453031||n<2||n>512||data.byteLength!==8+2*n*(n+1))throw Error('Bad terrain packet');
    const axis=new Int16Array(data,8,n),height=new Int16Array(data,8+2*n);
    const geom=new T.BufferGeometry(),pos=new Float32Array(n*n*3),tint=new Uint8Array(pos.length);
    const tri=n*n>65535?new Uint32Array((n-1)*(n-1)*6):new Uint16Array((n-1)*(n-1)*6);
    let j=0;
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){
      const k=v*n+u;
      pos[3*k]=axis[u];pos[3*k+1]=height[k]/16;pos[3*k+2]=axis[v];
      tint[k*3]=119;tint[k*3+1]=125;tint[k*3+2]=76;
      if(u+1===n||v+1===n)continue;
      const slash=Math.abs(height[k+n]-height[k+1])<Math.abs(height[k]-height[k+n+1]);
      tri[j++]=k;tri[j++]=k+n;tri[j++]=slash?k+1:k+n+1;
      tri[j++]=slash?k+n:k;tri[j++]=k+n+1;tri[j++]=k+1;
    }
    geom.setAttribute('position',new T.BufferAttribute(pos,3));
    geom.setAttribute('color',new T.BufferAttribute(tint,3,true));
    geom.setIndex(new T.BufferAttribute(tri,1));
    geom.userData.adaptive=true;
    return new Map([[1,geom]]);
  }
  // The source DEM steps vary from 30 to 375 metres. Give the distant ridgelines
  // a little sub-cell variation while leaving the surveyed village untouched.
  function prepareRidge(geo){
    const p=geo.attributes.position.array;
    if(geo.userData.adaptive){
      // Retain surveyed elevations. Only the material adds subcell features.
      geo.computeVertexNormals();geo.computeBoundingSphere();return;
    }
    for(let i=0;i<p.length;i+=3){
      const x=p[i],z=p[i+2],r2=x*x+z*z;
      if(r2<4100000)continue;
      const amount=Math.min(1,(r2-4100000)/69000000);
      const rough=seed(Math.round(x*2),Math.round(z*2))-.5;
      const fold=Math.sin(x*.00821+z*.00672+.91*Math.sin(x*.004))*.61+
        .27*Math.sin(z*.0213-x*.0184)+.14*Math.sin(z*.0281+x*.043);
      p[i+1]+=amount*(35.*rough+56.*fold);
    }
    geo.attributes.position.needsUpdate=true;geo.computeBoundingSphere();
  }
  const ridge=matte.clone();ridge.fog=false;
  const catchment=tex('catchment'),rills=tex('rills');
  ridge.customProgramCacheKey=()=>'highland-ranges';
  ridge.onBeforeCompile=s=>{
    s.uniforms.villageClimate=weatherSurface;
    Object.assign(s.uniforms,{hillMask:grain,hillBank:earth[0],hillSlate:talus[0],hillN:talus[1],haze:{value:scene.fog?.color||new T.Color(.84,.883,.908)},catchment,rills});
    const vars='varying vec3 peak,peakN;\n';
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      peak=position;peakN=normal;
    `);
    s.fragmentShader=vars+'uniform vec4 villageClimate;uniform vec3 haze;uniform sampler2D hillMask,hillBank,hillSlate,hillN,catchment,rills;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      float rangeM=length(vViewPosition);
      if(rangeM<376.)discard;
      vec2 side=peak.xz*.894+peak.zx*vec2(.445,-.445);
      vec3 outcrop=texture2D(hillMask,side/2800.).rgb-.5;
      vec3 hummock=texture2D(hillMask,side/543.+outcrop.gb*.038).rgb-.5;
      vec2 mapPoint=peak.xz/16384.;
      float known=1.-smoothstep(.434,.497,max(abs(mapPoint.x),abs(mapPoint.y)));
      vec3 drains=texture2D(catchment,clamp(.5+mapPoint,.001,.999)).rgb;
      vec2 normalXZ=(drains.rg-.5)*1.818;
      vec3 slopeN=normalize(mix(peakN,vec3(normalXZ.x,sqrt(max(.012,1.-dot(normalXZ,normalXZ))),normalXZ.y),known*.877));
      float hollow=(.5-drains.b)*known;
      float steep=1.-abs(slopeN.y);
      vec2 runoff=peak.xz/5312.+.000958*hummock.gb;
      float rillWeight=(1.-smoothstep(.382,.499,max(abs(runoff.x),abs(runoff.y))))*smoothstep(.014,.09,steep);
      float fluting=(texture2D(rills,clamp(.5+runoff,.001,.999)).g-.5)*rillWeight;
      float ravine=smoothstep(-.031,.305,hollow+.16*hummock.r+.153*outcrop.g);
      vec2 stoneUV=vec2(side.x*.85+side.y*.29,-peak.y+side.y*.139)*vec2(.0047,.0112)+.06*hummock.rg;
      vec3 splinter=texture2D(hillN,stoneUV).rgb;
      float ledges=smoothstep(.087,.215,steep+.166*outcrop.g+.144*hummock.r+.083*hummock.g+.18*(splinter.g-.5)-.105*hollow+.227*fluting);
      float exposure=dot(slopeN.xz,vec2(-.826,-.564));
      float basin=.57*hollow-.184*exposure-.164*fluting;
      float understory=smoothstep(-.027,.126,outcrop.r*.35+outcrop.g*.21+hummock.g*.247+basin-.00018*peak.y);
      vec3 dry=mix(vec3(.337,.383,.197),vec3(.591,.514,.292),smoothstep(-.09,.244,outcrop.g+.52*hummock.r-.42*hollow));
      vec3 copse=vec3(.114,.192,.124);
      vec3 soil=mix(dry,copse,understory*.873);
      soil=mix(soil,vec3(.488,.432,.363),ledges);
      vec3 scrub=texture2D(hillBank,side/99.+outcrop.gg*.135).rgb;
      vec3 slab=texture2D(hillSlate,stoneUV).rgb;
      vec3 stratum=mix(scrub,slab,ledges);
      float fleck=outcrop.r*.172+hummock.y*.226+hummock.z*.247;
      float sunlit=smoothstep(-.279,.179,exposure+outcrop.r*.16-.42*hollow);
      vec3 indirect=mix(vec3(.523,.665,.778),vec3(1.067,1.034,.936),sunlit);
      soil=mix(soil,vec3(.72,.79,.87),villageClimate.y*smoothstep(.56,.94,slopeN.y)*.86);
      diffuseColor.rgb=soil*indirect*(.32+stratum*1.386+fleck-.283*ravine+.806*fluting);
    `)
    .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;normal=normalize(normal+mat3(viewMatrix)*vec3(splinter.x-.5,.0,splinter.y-.5)*(.16+.59*ledges));')
    .replace('#include <dithering_fragment>',`
      #include <dithering_fragment>
      float floorMist=.17*(1.-smoothstep(-302.,19.,peak.y+outcrop.r*102.));
      float scattered=1.-exp(-rangeM*.000174);
      float density=clamp(.076+.865*scattered+floorMist,.099,.944);
      vec3 air=haze*mix(vec3(.624,.798,.973),vec3(.942,.971,.994),scattered);
      gl_FragColor.rgb=mix(gl_FragColor.rgb*vec3(.859,.936,.977),air,density);
      float shade=smoothstep(445.,1460.,rangeM)*(1.-smoothstep(2800.,6000.,rangeM));
      float gully=1.-smoothstep(-410.,95.,peak.y);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.147,.242,.322)*(.67+.34*haze.b),shade*(.15+.57*gully));
      float bank=1.-exp(-rangeM*(.00028*villageClimate.w+.0019*villageClimate.z*villageClimate.z+.018*smoothstep(.56,.96,villageClimate.z)));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,haze*mix(vec3(.823,.907,.994),vec3(1.),bank),bank);

    `);
  };
  // The mobile geometry pack keeps position, normal, and tint but strips glTF UVs.
  // Restore the authored cutouts. A shrub uses 3 tiers of sprays, not its 27k-triangle source.
  const bark=tex('bark',[103,78,58,255]),leaves=tex('Leaf',[93,121,39,255]);
  // All verge and wildflower variants use the shared meadow atlas.
  const seed=(x,z=0)=>{let n=Math.imul(x|0,0x1f123bb5)^Math.imul(z|0,0x54a913b);n=Math.imul(n^n>>>16,0x7feb352d);return ((n^n>>>15)>>>0)/4294967296};
  function sprays(){
    const pts=[],uv=[],normal=[],tri=[];
    for(let i=0;i<33;i++){
      const a=i*2.4,c=Math.cos(a),s=Math.sin(a),y=i/33,h=.21+.38*y+.15*seed(123,i),w=.19+.19*seed(334,i);
      const spread=.46*(1.-y*.75),x=spread*c,z=spread*s;
      const base=i*4;
      for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
        const rise=(v-.5)*.68;
        pts.push(x-w*s*u+c*rise*.45,h+rise,z+w*c*u+s*rise*.45);
        uv.push((u+1)*.215,1-v);
        normal.push(c*.76,.66,s*.76);
      }
      tri.push(base,base+1,base+2,base,base+2,base+3);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setAttribute('foliageUV',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);
    return g;
  }
  // Tapered bark tubes and staggered, leaf-bearing spurs. Work at the scale
  // of a twig rather than a whole opaque crown. All instances reuse the mesh.
  const plantGeometries=new Map(),plantShaders=new Map();
  function botanicalShape(id){
    if(plantGeometries.has(id))return plantGeometries.get(id);
    const pts=[],normals=[],idx=[],layer=[];
    let tick=41+id*462;
    const rand=()=>seed(++tick,49531);
    const v=(x,y,z)=>new T.Vector3(x,y,z);
    const mix=(a,b,t)=>a.clone().lerp(b,t);
    function vertex(p,n,u,w,lit){
      pts.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);layer.push(u,w,lit);
    }
    function tube(a,b,r,s,n=5){
      const axis=b.clone().sub(a).normalize();
      const u=v(0,0,1).cross(axis).normalize(),w=axis.clone().cross(u);
      const base=pts.length/3;
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        const theta=i*6.283185/n,dir=u.clone().multiplyScalar(Math.cos(theta)).addScaledVector(w,Math.sin(theta));
        const p=(j?b:a).clone().addScaledVector(dir,j?s:r);
        vertex(p,dir,-1,-1,.932);
        if(j){
          const m=base+i,h=base+(i+1)%n;
          idx.push(m,h,m+n,m+n,h,h+n);
        }
      }
    }
    function shoot(start,angle,w,h,tip,cell,value){
      const c=Math.cos(angle),s=Math.sin(angle),base=pts.length/3;
      const along=v(c*Math.sin(tip),Math.cos(tip),s*Math.sin(tip));
      const transverse=v(-s,0,c);
      const n=v(c*.56,.76,s*.56).normalize();
      for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
        const pos=start.clone().addScaledVector(transverse,(x-.5)*w).addScaledVector(along,h*y);
        vertex(pos,n,(cell%4+.009+x*.982)*.25,(Math.floor(cell/4)+.991-y*.982)*.25,value*(.693+y*.402));
      }
      idx.push(base,base+1,base+2,base,base+2,base+3);
    }
    if(id===1){
      let foot=v(.0,-.364,0);const spine=[foot];
      for(let i=0;i<9;i++){
        const p=v(.155*Math.sin(i*1.38)+i*.027,.26+i*.495,.144*Math.cos(i*.891));
        tube(foot,p,.183-.0173*i,.1657-.0173*i,i<4?9:6);spine.push(p);foot=p;
      }
      for(let j=0;j<6;j++){
        const a=j*2.4,w=.391+.23*rand();
        tube(spine[1],v(w*Math.cos(a),-.076,w*Math.sin(a)),.106,.024);
      }
      for(let j=0;j<14;j++){
        const h=j/14,a=2.4*j+.27*rand(),w=(1.71+.452*rand())*(1.-.64*h*h);
        const a0=spine[3+Math.floor(h*6)];
        const elbow=a0.clone().add(v(w*.56*Math.cos(a+.103),.362+.432*rand(),w*.56*Math.sin(a+.103)));
        const end=a0.clone().add(v(w*Math.cos(a),.832+.691*rand(),w*Math.sin(a)));
        tube(a0,elbow,.074-h*.039,.041-h*.023,6);
        tube(elbow,end,.043-h*.022,.011,5);
        for(let i=0;i<6;i++){
          const start=i<2?mix(a0,elbow,.56+rand()*.42):mix(elbow,end,(i-1)*.201);
          const turn=a+(i%2?1.4:-1.3)*(.62+.57*rand());
          const span=.363+.371*rand();
          const bud=start.clone().add(v(span*Math.cos(turn),.157+.51*rand(),span*Math.sin(turn)));
          tube(start,bud,.022,.005,4);
          const bright=.765+.238*rand()+h*.134;
          for(let k=0;k<6;k++){
            const r=.69+.405*rand(),th=turn+k*2.389;
            const p=mix(start,bud,k>3?.834+.19*rand():.43+.43*rand());
            const edge=k>3;
            shoot(p,th,r*(edge?.541:.948),r*(edge?.928:.816),.489+rand()*1.553,
              (edge?12:8)+Math.floor(rand()*4),bright*(edge?1.133:.966));
          }
        }
      }
    }else if(id===2){
      for(let j=0;j<12;j++){
        const a=j*2.4,b=.18+.346*rand(),h=.16+.243*rand();
        const root=v(.125*Math.cos(a),-.061,.125*Math.sin(a));
        const tip=v(b*Math.cos(a),h,b*Math.sin(a));
        tube(root,tip,.025,.004,4);
        for(let k=0;k<8;k++){
          const p=mix(root,tip,.25+rand()*.75),th=a+2.396*k,w=.228+.207*rand();
          shoot(p,th,w,w*1.131,.041+rand()*1.274,8+Math.floor(rand()*8),.718+.317*rand());
        }
      }
    }else{
      for(let j=0;j<(id===3?3:7);j++){
        const th=j*2.4,b=.094+.109*rand();
        const p=v(b*Math.cos(th),-.037,b*Math.sin(th));
        shoot(p,th,.369+rand()*.28,.281+rand()*.17,.14+rand()*.52,id===3?j:4+j%4,.962);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('sprout',new T.Float32BufferAttribute(layer,3));g.setIndex(idx);
    g.computeBoundingSphere();plantGeometries.set(id,g);
    return g;
  }
  const treeMotion=`
    #include <begin_vertex>
    vec3 basePos=instanceMatrix[3].xyz;
    float variant=fract(sin(dot(basePos.xz,vec2(1.095,.661)))*81.73);
    float h=max(0.,position.y);
    float phase=dot(basePos.xz,vec2(.387,-.563));
    float breeze=.82*sin(windTime*1.172+phase)+.44*sin(windTime*2.368+.69*phase+.979*h);
    vec2 shift=vec2(.71,.391)*breeze;
    float rise=smoothstep(.12,5.,h);
    if(treeKind==1){
      float habit=fract(variant*9.36);
      float spread=mix(.71,1.235,habit);
      transformed.xz*=vec2(.814,.984)+variant*vec2(.346,-.137);
      transformed.xz*=mix(1.,spread,smoothstep(1.36,4.2,h));
      transformed.xz+=rise*vec2(.516*variant-.29,.47*habit-.214);
      transformed.y*=.991+.214*variant-.09*habit;
      transformed.xz+=.073*rise*shift;
      if(sprout.x>0.)transformed.xz+=.022*(1.-fract(sprout.y*4.))*vec2(sin(windTime*3.623+position.x*7.),breeze);
    }else{
      float sway=treeKind==2?.063:.134;
      transformed.xz+=h*h*sway*shift;
    }
    sproutUV=sprout.xy;
    fieldPoint=position;
    float openSky=treeKind==1?smoothstep(.495,5.33,h):smoothstep(.0,treeKind==2?.86:.397,h);
    variation=vec3(.917+variant*.266,.951+variant*.128,.842+variant*.155)*sprout.z*(.479+.756*openSky);
    float cultivar=fract(variant*3.41);
    variation*=mix(vec3(.712,.841,1.174),vec3(1.059,.902,.913),cultivar);
    if(treeKind==1&&sprout.x>0.){
      float tint=smoothstep(-.8,1.245,dot(position.xz,vec2(.49,-.871)));
      variation*=.821+.21*tint+.111*cos(position.y*2.78+phase);
    }
    if(sprout.x<.0)variation=vec3(.626+.251*openSky,.632+.216*openSky,.611+.191*openSky);
  `;
  // Soft stems yield under a passing vehicle. Keep rigid trunks solid.
  const axle={value:new T.Vector4()},clearance={value:new T.Vector3()};
  const flatten=`
    vec3 shootPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    vec2 rel=shootPos.xz-axle.xy;
    vec2 span=abs(vec2(dot(rel,axle.zw),dot(rel,vec2(-axle.w,axle.z))))-clearance.xy;
    float press=1.-smoothstep(-.04,.47,max(span.x,span.y));
    transformed.y*=1.-.95*press*clearance.z;
  `;
  function botanicalMaterial(id,streamed=false){
    const key=streamed?'stream'+id:id;
    if(plantShaders.has(key))return plantShaders.get(key);
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaToCoverage:true});
    mat.customProgramCacheKey=()=>'leaves41-'+key;
    const vary='varying vec2 sproutUV;varying vec3 fieldPoint,variation;\n';
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{windTime:clock,atlasLeaf:herbarium,trunkMap:bark,axle,clearance});
      s.uniforms.villageClimate=weatherSurface;
      s.vertexShader=vary+'uniform vec4 axle; uniform vec3 clearance; attribute vec3 sprout; uniform float windTime; const int treeKind='+id+';\n'+s.vertexShader.replace('#include <begin_vertex>',treeMotion+(id===1?'':flatten));
      s.fragmentShader=vary+'uniform vec4 villageClimate;uniform sampler2D atlasLeaf,trunkMap;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`
          if(sproutUV.x<-.1){
            vec2 coord=vec2(fieldPoint.x+.611*fieldPoint.z,fieldPoint.y*.407);
            diffuseColor.rgb=texture2D(trunkMap,coord).rgb*variation;
          }else{
            vec4 tuft=texture2D(atlasLeaf,sproutUV);
            if(tuft.a<.238)discard;
            diffuseColor.a=smoothstep(.218,.657,tuft.a);
            diffuseColor.rgb=tuft.rgb*variation*vec3(.954,.952,1.012)/max(.887,tuft.a);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.798,.856)*variation,villageClimate.y*(.69+.18*sin(fieldPoint.x*7.+fieldPoint.z*3.)));
            totalEmissiveRadiance=diffuseColor.rgb*.132;
          }
        `).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
      if(streamed){
        // Keep real branches behind the fading skyline card.
        // Fixed gardens share the wind but never participate in streaming.
        const paired=id===1;
        s.vertexShader='varying float lodCut;'+(paired?'attribute float lodPair;':'')+'\n'+s.vertexShader.replace('#include <project_vertex>',`
          float rootRange=length((modelViewMatrix*vec4(basePos,1.)).xyz);
          lodCut=${paired?'lodPair>.5?smoothstep(58.,77.,rootRange):smoothstep(66.,88.,rootRange)':id===2?'smoothstep(28.,45.,rootRange)':'smoothstep(18.,30.,rootRange)'};
          #include <project_vertex>
        `);
        s.fragmentShader='varying float lodCut;\n'+s.fragmentShader.replace('if(sproutUV.x<-.1){',`
          if(lodCut>0.){
            vec3 grain=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
            grain+=dot(grain,grain.yzx+33.33);
            if(lodCut>fract((grain.x+grain.y)*grain.z))discard;
          }
          if(sproutUV.x<-.1){
        `);
      }
    };
    plantShaders.set(key,mat);return mat;
  }
  let shadowLeaves;
  function canopyDepth(){
    if(shadowLeaves)return shadowLeaves;
    // Use cutout silhouettes in the existing sun map. Solid billboards would cast square shadows.
    shadowLeaves=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
    shadowLeaves.customProgramCacheKey=()=>'branches40';
    shadowLeaves.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{windTime:clock,atlasLeaf:herbarium});
      const vary='varying vec2 sproutUV;varying vec3 fieldPoint,variation;\n';
      s.vertexShader=vary+'attribute vec3 sprout;uniform float windTime;const int treeKind=1;\n'+s.vertexShader.replace('#include <begin_vertex>',treeMotion);
      s.fragmentShader=vary+'uniform sampler2D atlasLeaf;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
        if(sproutUV.x>0.&&texture2D(atlasLeaf,sproutUV).a<.357)discard;
      `);
    };
    return shadowLeaves;
  }
  function plantMaterial(id,geo,planted=false){
    if(id>4)return matte;
    if(!planted){
      geo.copy(botanicalShape(id));
      if(id===1)geo.setAttribute('lodPair',new T.InstancedBufferAttribute(new Float32Array(160),1));
      return botanicalMaterial(id,true);
    }
    // The separately planted garden hedge already carries its sprout UVs.
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaToCoverage:true});
    mat.customProgramCacheKey=()=>'verge'+id+(planted?'fixed':'');
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{foliageMap:leaves,windTime:clock});
      s.uniforms.villageClimate=weatherSurface;
      const vars='varying vec2 leafUV; varying float treelight;\n';
      s.vertexShader=vars+'attribute vec2 foliageUV;uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        leafUV=foliageUV;
        vec3 treeBase=instanceMatrix[3].xyz;
        float moment=sin(1.1*windTime+treeBase.x*.6+treeBase.z*.56+position.y*1.76);
        transformed.x+=.021*moment*max(0.,position.y);
        transformed.z+=.011*moment*max(0.,position.y);
        treelight=.78+.29*smoothstep(0.,.95,position.y)+.05*cos(treeBase.x*.92+treeBase.z*.4);
      `);
      s.fragmentShader=vars+'uniform vec4 villageClimate;uniform sampler2D foliageMap;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        vec4 leafColor=texture2D(foliageMap,leafUV);
        if(leafColor.a<.29)discard;
        diffuseColor.rgb=clamp(leafColor.rgb*vec3(1.11,1.04,.83),vec3(.068),vec3(.71))*treelight;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.75,.81)*treelight,villageClimate.y*(.38+.37*leafColor.g));
        totalEmissiveRadiance=diffuseColor.rgb*.132;
        diffuseColor.a=smoothstep(.29,.73,leafColor.a);
      `);
    };
    return mat;
  }
  // Static, indexed terrain buckets for ground cover. Refill a bounded pool every 4 m.
  // The blades use barycentric positions and tint from each rendered terrain triangle.
  const beds=new Map();
  function rememberBed(g,geo,x,z){
    const pos=geo.attributes.position.array,col=geo.attributes.color.array,idx=geo.index.array;
    const lookup=new Map(),apron=new Map();
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      const stony=col[a+1]-col[a]<3||col[b+1]-col[b]<3||col[c+1]-col[c]<3;
      const dx=pos[b]-pos[a],dz=pos[b+2]-pos[a+2],ex=pos[c]-pos[a],ez=pos[c+2]-pos[a+2];
      const area=Math.abs(dx*ez-dz*ex)*.5;
      if(area<.1||area>7.)continue;
      const code=Math.floor((pos[a]+x)*.125)*1024+Math.floor((pos[a+2]+z)*.125);
      const table=stony?apron:lookup;
      let bucket=table.get(code);if(!bucket)table.set(code,bucket=[]);
      bucket.push(i);
    }
    beds.set(g,{pos,col,idx,lookup,apron,x,z});
  }
  // Project an angular stone chip onto each road triangle's tangent plane.
  // They are millimetres high on packed earth, most prominent at the shoulders.
  const chips=(()=>{
    const shape=new T.BufferGeometry(),p=[],c=[],tri=[];
    for(let j=0;j<2;j++)for(let i=0;i<5;i++){
      const t=i*1.256637+j*.131,r=(j?.493:1)*(.689+.435*seed(i,252));
      p.push(Math.sin(t)*r,j?.27+.208*seed(i,83):-.094,Math.cos(t)*r*.786);
      const lit=(j?.837:.267)*(.68+.55*seed(i,19));
      c.push(lit,lit,lit);
      if(!j){
        const k=(i+1)%5;tri.push(i,k,i+5,i+5,k,k+5);
      }
    }
    tri.push(5,6,7,5,7,8,5,8,9);
    shape.setAttribute('position',new T.Float32BufferAttribute(p,3));
    shape.setAttribute('color',new T.Float32BufferAttribute(c,3));shape.setIndex(tri);
    shape.computeVertexNormals();
    const surface=matte.clone();
    surface.customProgramCacheKey=()=>'angular-chips';
    surface.onBeforeCompile=s=>{
      s.uniforms.rockChip=talus[0];
      s.vertexShader='varying vec2 texturePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 vChip=(instanceMatrix*vec4(position,1.)).xyz;
        texturePoint=(vChip.xz+vChip.y*vec2(.51,.733))*1.656;
      `);
      s.fragmentShader='uniform sampler2D rockChip;varying vec2 texturePoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=.117+1.763*texture2D(rockChip,texturePoint).rgb;
      `).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
    };
    const stones=new T.InstancedMesh(shape,surface,1060);
    stones.frustumCulled=false;stones.receiveShadow=true;
    stones.instanceMatrix.setUsage(T.DynamicDrawUsage);
    stones.setColorAt(0,new T.Color());stones.instanceColor.setUsage(T.DynamicDrawUsage);
    stones.count=0;scene.add(stones);return stones;
  })();
  function gritAround(x,z,regions,bx,bz){
    const m=chips.instanceMatrix.array,c=chips.instanceColor.array,cap=chips.instanceMatrix.count;
    let n=0;
    for(const [dx,dz] of offsets){
      if(n===cap||dx*dx+dz*dz>11)break;
      const key=(bx+dx)*1024+bz+dz;
      for(const tile of regions){
        const {pos,idx,col,apron}=tile,faces=apron.get(key);if(!faces)continue;
        for(const k of faces){
          const a=idx[k]*3,b=idx[k+1]*3,e=idx[k+2]*3;
          const X=pos[a]+tile.x,Z=pos[a+2]+tile.z,d=(X-x)**2+(Z-z)**2;
          if(d>309||underRoof(X,Z,0))continue;
          const ux=pos[b]-pos[a],uz=pos[b+2]-pos[a+2],uy=pos[b+1]-pos[a+1];
          const vx=pos[e]-pos[a],vz=pos[e+2]-pos[a+2],vy=pos[e+1]-pos[a+1];
          const det=ux*vz-uz*vx,sy=(uy*vz-uz*vy)/det,sz=(ux*vy-uy*vx)/det;
          if(sy*sy+sz*sz>.647)continue;
          const edge=Math.max(col[a+1]-col[a],col[b+1]-col[b],col[e+1]-col[e]);
          const verge=edge> -8,clump=seed(k-341,571);
          const density=(verge?2.654:.712)*(d<68?1.:.404)*(.46+clump*clump*3.41);
          const count=Math.min(19,Math.floor(Math.abs(det)*density+seed(k,158)));
          for(let j=0;j<count&&n<cap;j++){
            let u=seed(k,j*389),v=seed(k,29-j*431);
            if(u+v>1){u=1-u;v=1-v}
            const px=X+ux*u+vx*v,pz=Z+uz*u+vz*v;
            if(onYardPath(px,pz)||(px+6)**2+(pz+1)**2<130||Math.abs(px+1571)<30&&Math.abs(pz-146)<22)continue;
            const t=seed(4239-k,j*173);
            const w=(.014+t*t*t*(verge?.083:.049))*(d>92?1.26:1.);
            const rot=seed(k,179+j*201)*6.28,cs=w*Math.cos(rot),sn=w*Math.sin(rot);
            const l=n*16;
            m[l]=cs;m[l+1]=cs*sy-sn*sz;m[l+2]=-sn;
            m[l+4]=0;m[l+5]=w*(.387+.862*seed(j,121-k));m[l+6]=0;
            m[l+8]=sn;m[l+9]=sn*sy+cs*sz;m[l+10]=cs;
            m[l+12]=px;m[l+13]=pos[a+1]+uy*u+vy*v;m[l+14]=pz;m[l+15]=1;
            const value=.453+.412*seed(j,k),cool=seed(j,53-k);
            c[n*3]=value;c[n*3+1]=value*(.848+.127*cool);c[n*3+2]=value*(.688+.241*cool);
            n++;
          }
        }
      }
    }
    chips.count=n;chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true;
  }
  // Each perennial tuft consists of intersecting, bent sprays. The base of each
  // spray follows the exact plane of its host triangle even on a steep hillside.
  const blades=(()=>{
    const geometry=new T.BufferGeometry(),arr=[],uv=[],normal=[],idx=[];
    for(let i=0;i<2;i++){
      const a=i*1.327,c=Math.cos(a),s=Math.sin(a);
      for(const t of [0,.47,1]){
        const n=arr.length/3;
        for(const u of [-.5,.5]){
          const w=u*(.648+.264*t),curl=(i-.48)*(.184+t*t*.329);
          arr.push(c*w+s*curl,t-.119,s*w-c*curl);
          uv.push(u+.5,t);
          normal.push(c*u*.45,.956,s*u*.45);
        }
        if(t>0)idx.push(n-2,n,n-1,n-1,n,n+1);
      }
    }
    const maxTufts=4400,kind=new T.InstancedBufferAttribute(new Float32Array(maxTufts*3),3);
    geometry.setAttribute('position',new T.Float32BufferAttribute(arr,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geometry.setAttribute('bladeUV',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('species',kind);geometry.setIndex(idx);
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaToCoverage:true});
    mat.customProgramCacheKey=()=>'meadow40';
    mat.onBeforeCompile=s=>{
      s.uniforms.windTime=clock;s.uniforms.sprigs=herbarium;s.uniforms.villageClimate=weatherSurface;
      const vars='varying vec2 meadowUV;varying vec3 hue;varying float alphaCut;\n';
      s.vertexShader=vars+'attribute vec3 species;attribute vec2 bladeUV;uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 tuft=instanceMatrix[3].xyz;
        float dist=length((modelViewMatrix*vec4(tuft,1.)).xyz);
        float farFade=1.-smoothstep(21.,31.,dist);
        float lowCover=species.x<4.?1.-smoothstep(1.4,5.8,dist):0.;
        vec2 loc=vec2(mod(species.x,4.),floor(species.x*.25));
        meadowUV=(loc+.011+vec2(bladeUV.x,1.-bladeUV.y)*.978)*.25;
        // Break the straight edge of each spray. Taller stems lean in the
        // prevailing direction, low ground cover stays close to the slope.
        float drift=sin(12.7*tuft.x-7.68*tuft.z);
        float wave=sin(windTime*1.193+tuft.x*.376-tuft.z*.547);
        float gust=wave*.58+.23*sin(2.71*windTime+tuft.x*.731+tuft.z*.386+species.z);
        float bend=bladeUV.y*bladeUV.y;
        // Root at the sampled surface. Gradually uncouple the upper blades
        // from the tangent plane of the hill to avoid flattened fans.
        float slope=transformed.x*instanceMatrix[0].y+transformed.z*instanceMatrix[2].y;
        float scaleY=max(instanceMatrix[1].y,.045);
        transformed.y-=clamp(slope/scaleY,-.38,.38)*.62*bend;
        transformed.y*=(.171+.829*farFade)*(1.+.32*drift*(bladeUV.x-.5));
        transformed.z+=.093*bend*drift;
        transformed.xz*=1.-.191*lowCover;
        float broad=sin(dot(tuft.xz,vec2(.83,1.47)));
        transformed.y*=species.x<4.?.79+.146*broad:1.;
        // A vertically offset sample on each panel avoids mirrored fans.
        if(species.x<4.)meadowUV.y-=.032*max(0.,drift)*bladeUV.y*(1.-bladeUV.y);
        transformed.x+=.12*bend*species.z;
        transformed.x+=bend*(.019+.124*gust);
        transformed.z+=bend*(.088*gust+.031*sin(windTime*3.88+tuft.z*3.2));
        hue=mix(vec3(.451,.493,.391),vec3(.984,.962,.959),smoothstep(.012,.77,bladeUV.y))*species.y;
        hue*=mix(vec3(.824,.896,1.03),vec3(1.14,.98,.823),smoothstep(-.46,.52,species.z));
        hue.r+=.028*species.z;
        alphaCut=.239+.221*(1.-farFade);
      `);
      s.fragmentShader=vars+'uniform vec4 villageClimate;uniform sampler2D sprigs;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        vec4 sampleLeaf=texture2D(sprigs,meadowUV);
        if(sampleLeaf.a<alphaCut)discard;
        diffuseColor=vec4(sampleLeaf.rgb*hue/max(.648,sampleLeaf.a),smoothstep(alphaCut,.721,sampleLeaf.a));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.79,.862)*(.71+.46*sampleLeaf.g),.84*villageClimate.y);
        totalEmissiveRadiance=diffuseColor.rgb*.096;
      `).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
    };
    const field=new T.InstancedMesh(geometry,mat,maxTufts);
    field.count=0;field.receiveShadow=true;field.frustumCulled=false;
    field.instanceMatrix.setUsage(T.DynamicDrawUsage);kind.setUsage(T.DynamicDrawUsage);
    scene.add(field);return field;
  })();
  // Near-camera seed heads and narrow blades with an actual curved profile.
  // Reuse sampled root matrices, avoiding a second terrain walk or new textures.
  const stems=(()=>{
    const geo=new T.BufferGeometry(),points=[],normals=[],tints=[],faces=[];
    for(let j=0;j<11;j++){
      const a=j*2.3999,d=.061+.158*seed(71,j),x=d*Math.cos(a),z=d*Math.sin(a);
      const angle=a+.32+seed(462,j),c=Math.cos(angle),s=Math.sin(angle);
      const height=.692+1.012*seed(j,36),bend=.052+.152*seed(j,60);
      const bright=j%7===1, tint=bright?[.597,.518,.298]:[.285,.391,.161];
      for(let i=0;i<3;i++){
        const t=[0,.61,1][i],w=[.013,.008,0][i]*(bright?.7:1);
        const n=points.length/3;
        for(const sign of i===2?[0]:[-1,1]){
          const lean=bend*t*t;
          points.push(x+lean*c+sign*w*s,t*height-.063,z+lean*s-sign*w*c);
          normals.push(.437*c,.9,.437*s);
          const light=(.395+.594*t)*(.81+.426*seed(j,8));
          tints.push(light*tint[0],light*tint[1],light*tint[2]);
        }
        if(i===1)faces.push(n-2,n-1,n,n-1,n+1,n);
        if(i===2)faces.push(n-2,n-1,n);
      }
    }
    // Ground-hugging rosettes span the gaps at the edges of the grasses.
    // Each leaf has a slightly raised midrib and four tapered sides.
    for(let j=0;j<7;j++){
      const a=2.4*j+.81,cs=Math.cos(a),sn=Math.sin(a),r=.128+.16*seed(87,j);
      const spread=.021+.013*seed(j,39),rise=.056+.142*seed(52,j),n=points.length/3;
      const ox=(seed(j,28)-.5)*.617,oz=(seed(j,85)-.5)*.616;
      const hue=seed(j,2);
      for(const [u,v,h,b] of [[0,0,-.048,.39],[.6,-1,.73,.75],[.65,0,1,1.19],[.57,1,.75,.94],[1,0,.63,.88]]){
        points.push(ox+cs*u*r-sn*v*spread,h*rise,oz+sn*u*r+cs*v*spread);
        normals.push(.29*cs-v*.3*sn,.89,.29*sn+v*.3*cs);
        tints.push(b*(.202+hue*.15),b*(.304+hue*.061),b*(.119+hue*.024));
      }
      faces.push(n,n+2,n+1,n,n+3,n+2,n+1,n+2,n+4,n+2,n+3,n+4);
    }
    const vein=new Float32Array(points.length/3);
    for(let k=55;k<vein.length;k+=5)vein.set([0,-1,0,1,0],k);
    geo.setAttribute('vein',new T.BufferAttribute(vein,1));
    for(const [name,list] of [['position',points],['color',tints],['normal',normals]])geo.setAttribute(name,new T.Float32BufferAttribute(list,3));
    geo.setIndex(faces);
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.onBeforeCompile=s=>{
      s.uniforms.windTime=clock;
      s.vertexShader='uniform float windTime; attribute float vein; varying vec2 nervure;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        nervure=vec2(vein,position.y);
        vec3 root=instanceMatrix[3].xyz;
        float distanceFade=1.-smoothstep(6.,11.,length((modelViewMatrix*vec4(root,1.)).xyz));
        float phase=dot(root.xz,vec2(.376,-.547));
        float wave=sin(windTime*1.193+phase);
        float drift=sin(root.z*13.8+root.x*4.1+position.z*13.);
        float t=max(0.,transformed.y);
        transformed.x+=t*t*(.074*wave+.069*drift);
        transformed.z-=t*t*(.047*wave+.021*sin(4.*windTime+11.*root.x));
        transformed.y*=distanceFade*(.83+.174*drift);
      `);
      s.uniforms.villageClimate=weatherSurface;
      s.fragmentShader='varying vec2 nervure;uniform vec4 villageClimate;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float vein=abs(nervure.x);
        float fork=sin(nervure.y*243.-vein*5.);
        if(vein>.94+.047*fork)discard;
        float rib=smoothstep(.001,.029,vein)*(1.-smoothstep(.04,.145,vein));
        diffuseColor.rgb*=1.+.224*rib+.081*fork*smoothstep(.04,.42,vein);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.66,.72),.76*villageClimate.y);
      `).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
    };
    const detail=new T.InstancedMesh(geo,mat,480);
    detail.count=0;detail.frustumCulled=false;detail.receiveShadow=true;
    detail.instanceMatrix.setUsage(T.DynamicDrawUsage);
    blades.add(detail);return detail;
  })();
  const offsets=[];
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)offsets.push([i,j]);
  offsets.sort(([x,z],[u,v])=>x*x+z*z-u*u-v*v);
  let nextX=1e5,nextZ=1e5,wasDark=false;
  // Keep the authored square, school and hotel forecourts clear of procedural cover.
  function paved(x,z){
    if(window.KubachiFestivalYard?.clear(x,z))return true;
    if(window.KubachiSchool?.clear(x,z)||window.KubachiNeighbours?.clear(x,z)||window.KubachiMarsh?.clear(x,z))return true;
    if(window.KubachiOldQuarter?.clear(x,z)||window.KubachiShamova?.clear(x,z)||window.KubachiResort?.clear(x,z))return true;
    if(window.KubachiMarketRow?.clear(x,z))return true;
    if(window.KubachiBurialPath?.clear(x,z)||window.KubachiTrail?.clear(x,z))return true;
    if(window.KubachiClanGround?.clear(x,z))return true;
    if(window.KubachiPlot?.clear(x,z)||window.KubachiCafe?.clear(x,z))return true;
    if(x<-1500){
      const u=x+1572,v=z-146.5;
      return Math.abs(u)<27&&Math.abs(v)<20&&(u*u+v*v<33||Math.abs(v+17.7)<.45||
        Math.abs(v)<1.45||(Math.abs(u)<1.45&&v>-18.15&&v<5.7)||v>16.1||
        (Math.abs(Math.abs(u)-15)<3.7&&(Math.abs(v+6)<1.47||Math.abs(v-8)<1.47)));
    }
    if(x<-140)return Math.abs(x+190)<35&&Math.abs(z-30)<47;
    if(x>90)return Math.abs(x-105)<5.8&&Math.abs(z-99)<12;
    if(onYardPath(x,z)||(x+6)**2+(z+1)**2<110)return true;
    const d=x+13.5,e=z-23.3;
    return Math.abs(-.438371*d+.898794*e+8.3)<11.32&&Math.abs(-.898794*d-.438371*e-.55)<11.12;
  }
  function fill(x,z,dark){
    let count=0;
    stems.count=0;
    const farRoots=[];
    const packRoot=l=>{
      const offset=16*stems.count++,out=stems.instanceMatrix.array;
      for(let i=0;i<16;i++)out[offset+i]=mat[l+i];
    };
    const mat=blades.instanceMatrix.array,species=blades.geometry.attributes.species;
    const bx=Math.floor(x/8),bz=Math.floor(z/8);
    const regions=[];
    for(const [g,tile] of beds){
      if(!g.parent){beds.delete(g);continue}
      if(Math.abs(x-tile.x)<188&&Math.abs(z-tile.z)<188)regions.push(tile);
    }
    for(const [dx,dz] of offsets){
      if(count>=blades.instanceMatrix.count)break;
      const code=(bx+dx)*1024+bz+dz;
      for(const {pos,idx,lookup,x:ox,z:oz} of regions){
        const group=lookup.get(code);if(!group)continue;
        for(const k of group){
          const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
          const L=pos[a]+ox,M=pos[a+2]+oz,ds=(L-x)**2+(M-z)**2;
          if(ds>878||underRoof(L,M,0))continue;
          const ux=pos[b]-pos[a],uz=pos[b+2]-pos[a+2],uy=pos[b+1]-pos[a+1];
          const vx=pos[c]-pos[a],vz=pos[c+2]-pos[a+2],vy=pos[c+1]-pos[a+1];
          const det=ux*vz-uz*vx;
          const sy=(uy*vz-uz*vy)/det,sz=(ux*vy-uy*vx)/det;
          const grade=sy*sy+sz*sz;
          if(grade>1.34)continue;
          const groupTone=seed(Math.floor(L*.32),Math.floor(M*.32)),dry=seed(Math.floor(L*.17),Math.floor(M*.17));
          const vitality=.63+.294*Math.sin(.64*L+.4*M)+.24*Math.cos(.43*M-.52*L)+.28*(groupTone-.5);
          const lean=Math.max(.193,1.-grade*.673);
          const density=.5+12.22/(1+ds*ds*.00014);
          const pop=Math.min(34,Math.floor(Math.abs(det)*.5*density*(.31+vitality)*lean+seed(k,99)));
          for(let slot=0;slot<pop&&count<blades.instanceMatrix.count;slot++){
            let u=seed(k+71,slot*37),v=seed(1203+k,821+slot);
            if(u+v>1){u=1-u;v=1-v}
            const px=L+ux*u+vx*v,pz=M+uz*u+vz*v;
            const schoolX=px+185.87,schoolZ=pz-28.535;
            const schoolSide=Math.abs(schoolX*.87462+schoolZ*.48481);
            const schoolFront=schoolX*.48481-schoolZ*.87462;
            const cut=schoolSide<21.8&&schoolFront<27.7&&(schoolFront>19.64||schoolSide>9.774&&schoolFront>2.4);
            if(paved(px,pz)&&(!cut||window.KubachiSchool?.clear(px,pz)))continue;
            const pocket=.52*Math.sin(.663*px-.527*pz)+.38*Math.sin(.759*pz+.48*px)+.296*Math.cos(1.661*px+.81*pz);
            const fringe=pocket<-.323+.25*seed(k-17,slot+344);
            if(fringe&&(ds>113||pocket<-.96||slot%2))continue;
            const y=pos[a+1]+uy*u+vy*v;
            if(Math.abs(px+1571)<32&&Math.abs(pz-144)<27||cut&&ds>105)continue;
            const dryHay=seed(k+81,slot);
            const flower=!fringe&&groupTone>.537&&dryHay>.836;
            const which=flower?4+Math.floor(groupTone*29)%4:dry>.764&&dryHay<.518?2:dryHay<.364?1:dryHay<.646?3:0;
            const size=(.56+.352*vitality+.247*pocket)*(.692+.64*seed(k-73,slot+282));
            // Short, spreading turf grows between taller tufts and close to dry edges.
            const growth=seed(k-355,slot+974);
            const matting=!flower&&!cut&&(fringe||growth<.484);
            const w=(cut?.236:.541+.35*ds/(ds+106))*size*(matting?1.188:.755+.38*dryHay);
            const h=(cut?.112:flower?.337:matting?.142+.096*growth:.182+.177*growth)*size;
            const a0=31*seed(k+24,slot-37),sn=w*Math.sin(a0),cs=w*Math.cos(a0);
            const l=count*16;
            mat[l]=cs;mat[l+1]=cs*sy-sn*sz;mat[l+2]=-sn;
            mat[l+4]=0;mat[l+5]=h;mat[l+6]=0;
            mat[l+8]=sn;mat[l+9]=sn*sy+cs*sz;mat[l+10]=cs;
            mat[l+12]=px;mat[l+13]=y;mat[l+14]=pz;mat[l+15]=1;
            if(!cut&&!flower&&stems.count<stems.instanceMatrix.count){
              const d2=(px-x)**2+(pz-z)**2;
              if(d2<31)packRoot(l);
              else if(d2<118&&slot%2===0)farRoots.push(l);
            }
            species.setXYZ(count,cut?slot%2:which,(matting?.529:.617)+.243*seed(17+k,slot-75),dry-.517+.15*Math.sin(px+pz));
            count++;
          }
        }
      }
    }
    for(const l of farRoots){
      if(stems.count>=stems.instanceMatrix.count)break;
      packRoot(l);
    }
    stems.instanceMatrix.needsUpdate=true;
    blades.count=count;blades.instanceMatrix.needsUpdate=true;species.needsUpdate=true;
    gritAround(x,z,regions,bx,bz);
    contactPass(x,z);
  }
  // Fill only long blank returns of residential shells. Surveyed openings and
  // their surrounds are detected from the original façade panels and preserved.
  function returns(g,ox,oz){
    const shell=g.children.find(o=>o.material===mats[1]);
    const roof=g.children.find(o=>o.material===mats[5]);
    function spans(o){
      if(!o)return;
      const geometry=o.geometry,attr=new T.Uint8BufferAttribute(geometry.attributes.position.count*4,4);
      geometry.setAttribute('casing',attr);
      return attr;
    }
    const wallSpan=spans(shell),glassSpan=spans(roof);
    if(!shell)return;
    const occupied=new Map();
    function panels(object,visit){
      const pts=object.geometry.attributes.position.array,I=object.geometry.index.array;
      for(let i=0;i<I.length-5;i+=3){
        if(I[i]!==I[i+3]||I[i+1]!==I[i+5])continue;
        const a=I[i]*3,b=I[i+2]*3,d=I[i+4]*3;
        i+=3;
        const x=pts[a],z=pts[a+2],y=pts[a+1],ux=pts[b]-x,uz=pts[b+2]-z,h=pts[d+1]-y;
        if(h<.74||Math.abs(pts[d]-x)+Math.abs(pts[d+2]-z)>.045||Math.abs(pts[b+1]-y)>.04)continue;
        const len=Math.hypot(ux,uz);if(len<.44)continue;
        const attr=object===shell?wallSpan:object===roof&&h<2.32&&len<2.36?glassSpan:null;
        if(attr){
          const W=Math.min(255,Math.round(len*12.5)),H=Math.min(255,Math.round(h*12.5));
          attr.setXYZW(a/3,0,W,0,H);attr.setXYZW(b/3,W,0,0,H);
          attr.setXYZW(d/3,0,W,H,0);attr.setXYZW(I[i-2],W,0,H,0);
        }
        visit(x,z,y,len,h,ux/len,uz/len);
      }
    }
    for(const object of g.children)if(object.material===mats[3]||object.material===mats[5]){
      panels(object,(x,z,y,len,h,u,v)=>{
        if(len>3.75||h>3.)return;
        x+=len*u*.5;z+=len*v*.5;
        const code=Math.floor(x/6)*2048+Math.floor(z/6);
        if(!occupied.has(code))occupied.set(code,[]);
        occupied.get(code).push([x,z,y,len,h]);
      });
    }
    const verts=[],norm=[],colors=[],tri=[];
    panels(shell,(x,z,y,len,h,u,v)=>{
      if(h<2.47||len<5.5||h>9.35||len>27)return;
      const num=Math.max(1,Math.min(5,Math.floor(len/3.34))),floors=Math.max(1,Math.min(3,Math.round(h/2.78)));
      const tint=seed(Math.round(ox+x)*59,Math.round(oz+z)*79);
      const frame=tint>.7?0xa9aea6:tint>.26?0xd9d3c4:0x8b7966;
      const shade=tint>.62?0x303a42:0x27333b;
      const wx=x+u*(len/2),wz=z+v*(len/2);
      const features=[];
      for(let i=Math.floor((wx-len*.55)/6);i<=Math.floor((wx+len*.55)/6);i++)
      for(let j=Math.floor((wz-len*.55)/6);j<=Math.floor((wz+len*.55)/6);j++){
        const items=occupied.get(i*2048+j);if(!items)continue;
        for(const [X,Z,Y,width,height] of items){
          if(Y<y-.65||Y>y+h||Math.abs((X-x)*v-(Z-z)*u)>1.24)continue;
          const offset=(X-x)*u+(Z-z)*v;
          if(offset>-.3&&offset<len+.3)features.push([offset,Y-y,width,height]);
        }
      }
      function quad(s,b,w,H,o,color){
        const f=verts.length/3;
        for(const [a,c] of [[s-w*.5,b],[s-w*.5,b+H],[s+w*.5,b+H],[s+w*.5,b]]){
          verts.push(x+a*u+v*o,y+c,z+a*v-u*o);norm.push(v,0,-u);
          colors.push(color>>16,(color>>8)&255,color&255);
        }
        tri.push(f,f+1,f+2,f,f+2,f+3);
      }
      if(features.length===0){
        for(let level=0;level<floors;level++){
          const fy=(h/floors)*level+.78;
          const count=level?num:Math.max(1,num-1);
          for(let k=0;k<count;k++){
            const p=len*(k+.5)/count,ww=level?1.28:1.074,hh=level?1.31:1.09;
            if(!level&&floors>1&&tint<.39)continue;
            quad(p,fy-.095,ww+.23,hh+.19,.021,0x5f5447);
            quad(p,fy,ww,hh,.043,frame);
            quad(p,fy+.062,ww-.142,hh-.132,.052,shade);
            quad(p,fy+.017,.054,hh-.04,.067,frame);
            quad(p,fy+hh*.745,ww-.067,.052,.069,frame);
            quad(p,fy-.15,ww+.34,.068,.04,0x463d36);
            quad(p,fy-.086,ww+.34,.074,.152,0xb6aa96);
            for(const side of [-1,1])quad(p+side*(ww+.052)*.5,fy-.023,.07,hh+.09,.082,0xbba88e);
            quad(p,fy+hh+.048,ww+.28,.101,.095,0xc7b8a1);
          }
        }
      }
      // Fine contact gradients below eaves, corners and masonry lintels.
      quad(len*.5,h-.315,len,.186,.014,0x7d6f5e);
      quad(len*.5,h-.214,len,.103,.021,0x5d5044);
      if(tint>.37){
        const p=tint>.65?.31:len-.31;
        quad(p-.029,0,.146,h-.194,.052,0x554e43);
        quad(p,0,.107,h-.167,.073,0x7d7b74);
        quad(p+.029,0,.029,h-.167,.079,0xb5b1a6);
        for(let j=.52;j<h-.5;j+=2.14)quad(p,j,.158,.051,.091,0x5b5145);
      }
    });
    // The two stepped gables opposite the bridge are part of the original square,
    // independent of the streamed homes. Tie their trim to that survey, in metres.
    if(ox===50&&oz===50){
      function face(X,Z){
        const u=.48481,v=-.87462;
        return (center,bottom,width,height,depth,color,tilt=0,reach=0)=>{
          const k=verts.length/3;
          for(const [s,a] of [[-.5,0],[-.5,1],[.5,1],[.5,0]]){
            const p=center+s*width,d=depth+a*reach;
            verts.push(X-ox+p*u+v*d,bottom+a*height+tilt*s,Z-oz+p*v-u*d);
            norm.push(v,0,-u);colors.push(color>>16,(color>>8)&255,color&255);
          }
          tri.push(k,k+1,k+2,k,k+2,k+3);
        };
      }
      const right=face(11.689,40.921),left=face(15.174,34.631);
      function casement(q,at,y,w,h,depth,trim){
        q(at,y-.09,w+.24,h+.21,depth,0x52483e);
        q(at,y,w,h,depth+.01,trim);
        q(at,y+.069,w-.134,h-.142,depth+.018,0x243444);
        q(at,y+.017,.065,h-.035,depth+.025,trim);
        q(at,y+.73*h,w-.034,.058,depth+.026,trim);
        q(at,y-.143,w+.32,.085,depth+.096,0x736758);
        q(at,y-.081,w+.3,.085,depth+.11,0xb7aba0);
      }
      // Projecting timber gallery with planked apron and corbels.
      right(3.5,3.31,6.53,3.11,.185,0x39302a);
      right(3.5,3.31,6.53,0,.185,0x4e4033,0,.378);
      right(3.5,3.31,6.53,3.11,.564,0x675244);
      for(let i=0;i<41;i++){
        right(.31+i*.159,3.41,.154,.768,.579,[0x948477,0x877367,0xa19384,0x776961,0x8f8478][i%5]);
      }
      for(let i=0;i<5;i++){
        const p=.926+i*1.287;
        casement(right,p,4.264,1.13,1.806,.594,0xd4cabe);
        right(p,2.66,.132,.642,.034,0x544539,0,.52);
        right(p,3.207,.149,.11,.545,0x453832);
      }
      for(const d of [.23,6.77])right(d,3.28,.122,3.14,.684,0x584237);
      right(3.5,6.32,6.86,.134,.65,0x40362d);
      right(3.5,6.444,6.94,.141,.7,0xb1a596);
      right(1.98,.12,2.23,2.55,.034,0x3f3229);
      for(let i=0;i<14;i++)right(.954+i*.157,.124,.149,2.492,.048,i%3===0?0x635143:0x574032);
      for(const p of [1.44,2.53])for(const y of [.44,2.24])right(p,y,.978,.109,.064,0x332c25);
      casement(right,5.31,1.02,1.28,1.337,.034,0x9b8b74);
      left(3.05,6.374,6.15,.155,.075,0x5b493c);
      left(3.05,6.524,6.28,.123,.145,0x978c7e);
      for(const p of [1.374,4.594])casement(left,p,4.021,1.397,1.78,.053,0xd3cdc0);
      casement(left,1.374,1.21,1.28,1.247,.038,0xa89a82);
      left(4.61,.012,1.653,2.851,.051,0x463a31);
      left(4.61,.012,1.386,2.745,.058,0x322722);
      left(4.61,.18,1.199,2.45,.075,0x684c39);
      for(const p of [4.333,4.887])for(const y of [.423,1.606])left(p,y,.436,.84,.091,0x473326);
      left(4.61,2.813,2.12,.152,.098,0x584838);
      left(4.61,2.958,2.28,-.134,.096,0x8c8171,0,.526);
      left(5.846,-.2,.159,6.777,.073,0x60594e);
      left(5.867,-.2,.05,6.777,.088,0xa49f96);
    }
    if(!verts.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));geo.setIndex(tri);
    const existing=new T.Mesh(geo,mats[3]);existing.receiveShadow=true;g.add(existing);
  }
  // Renew the lettering lost when atlas textures were stripped for the mobile pack.
  // Keep the same art in memory as districts unload and stream back in.
  const nameplates=new Map();
  let sprayMat;
  function fountain(g,ox,oz){
    // Two linked tiers. Use metre-scale ballistic paths with a gentle change of pressure.
    // The same draw call carries both the thin centre jets and the falling rim curtains.
    if(!sprayMat)sprayMat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{time:{value:clock.value},sprayFog:{value:scene.fog?.color||new T.Color(.84,.883,.908)}},
      vertexShader:`
        uniform float time;
        varying vec3 foam;
        varying float distanceM;
        attribute vec2 ribbon;
        void main(){
          float angle=position.x,u=position.y,tier=position.z;
          float start=mix(.062,1.069,tier),finish=mix(.773,1.65,tier);
          float width=mix(.015,.036,tier)*(.67+.56*ribbon.y);
          float wobble=sin(angle*3.1+time*1.72);
          float head=mix(.789+.123*wobble+.135*ribbon.y,.0,tier);
          float drop=mix(.498,1.274,tier);
          float span=(sqrt(2.*head)+sqrt(2.*(head+drop)))/sqrt(9.81);
          float t=span*u;
          float y=mix(120.13,119.675,tier)+sqrt(19.62*head)*t-4.905*t*t;
          float r=mix(start,finish,u)+u*.034*wobble;
          float phase=sin(36.*t-12.*time+angle*7.);
          float sweep=(width*(1.+u*u*.45)+.003*phase)*ribbon.x;
          vec2 dir=vec2(cos(angle),sin(angle));
          vec2 q=dir*r+vec2(-dir.y,dir.x)*(sweep+.011*phase*u*u);
          foam=vec3(tier,t,angle+ribbon.x*.18);
          vec4 view=modelViewMatrix*vec4(q.x,y,q.y,1.);
          distanceM=length(view.xyz);
          gl_Position=projectionMatrix*view;
        }
      `,
      fragmentShader:`
        varying vec3 foam;
        varying float distanceM;
        uniform float time;
        uniform vec3 sprayFog;
        void main(){
          float ripple=sin(foam.y*45.-18.*time+foam.z*23.);
          float sparkle=smoothstep(.39,.94,ripple*cos(foam.z*14.+foam.y*57.-time*17.));
          float mist=sin(44.*foam.z+foam.y*64.-time*35.);
          float alpha=(.44+.18*mist+.13*ripple+.23*sparkle)*(.97-.19*foam.x);
          alpha*=1.-smoothstep(36.,84.,distanceM);
          vec3 col=mix(vec3(.671,.798,.85),vec3(1.),.421+.29*ripple+sparkle*.39);
          gl_FragColor=vec4(col*(.15+sprayFog*.97),alpha);
        }
      `
    });
    sprayMat.uniforms.time=clock;
    const geom=new T.BufferGeometry(),pts=[],ribbon=[],tri=[];
    for(let tier=0;tier<2;tier++){
      const count=tier?56:13,steps=tier?10:21;
      for(let i=0;i<count;i++){
        const a=(i+.38*seed(i,530))*6.283185/count,pressure=seed(i,41);
        for(let j=0;j<=steps;j++){
          const n=pts.length/3;
          pts.push(a,j/steps,tier,a,j/steps,tier);
          ribbon.push(-1,pressure,1,pressure);
          if(j)tri.push(n-2,n-1,n,n,n-1,n+1);
        }
      }
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geom.setAttribute('ribbon',new T.Float32BufferAttribute(ribbon,2));geom.setIndex(tri);
    geom.boundingSphere=new T.Sphere(new T.Vector3(0,119.68,0),3.54);
    const o=new T.Mesh(geom,sprayMat);o.position.set(-1572-ox,0,146.5-oz);g.add(o);
  }
  function plaque(g,x,z,school){
    if(typeof document==='undefined')return;
    if(!nameplates.has(school)){
      const art=document.createElement('canvas');
      art.width=school?1024:512;art.height=school?128:256;
      const ctx=art.getContext('2d'),{width:w,height:h}=art;
      ctx.textAlign='center';ctx.textBaseline='middle';
      if(school){
        ctx.strokeStyle='#f3d489';ctx.lineWidth=3;
        ctx.strokeRect(12,10,w-24,h-20);
        ctx.fillStyle='#fff1cb';ctx.font='bold 71px Arial,sans-serif';
        ctx.fillText('КУБАЧИНСКАЯ ШКОЛА',w/2,h*.542);
      }else{
        ctx.lineWidth=5;ctx.strokeStyle='#6c4434';
        ctx.beginPath();ctx.ellipse(w/2,h/2,w*.483,h*.479,0,0,2*Math.PI);ctx.stroke();
        ctx.fillStyle='#563827';ctx.font='bold 38px Arial,sans-serif';ctx.fillText('О Т Е Л Ь',w/2,h*.29);
        ctx.font='bold 97px Georgia,serif';ctx.fillText('Кубачи',w/2,h*.592);
        ctx.fillRect(176,208,160,3);
      }
      const map=new T.CanvasTexture(art);map.anisotropy=4;
      nameplates.set(school,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false}));
    }
    const geo=school?new T.PlaneGeometry(5.25,.52):new T.PlaneGeometry(3.721,1.655);
    const o=new T.Mesh(geo,nameplates.get(school));
    if(school)o.position.set(-185.852-x,20.185,28.503-z);
    else o.position.set(-1571-x,132.69,164.431-z);
    o.rotation.y=school?2.63545:Math.PI;
    g.add(o);
  }
  let bedMaterial;
  // Both landmarks use surveyed, flat window and entrance planes in the mobile
  // export. Recess the glass behind deep jambs and a sill that catches sunlight.
  function portico(g,ox,oz,school){
    const x=school?-186.843:-1571,z=school?30.632:164.5;
    const ax=school?.87462:1,az=school?.48481:0;
    const verts=[],norms=[],cols=[],idx=[];
    function trim(u,y,d,w,h,l,col){
      function face(rx,ry,rz,a,b,c,e){
        const first=verts.length/3;
        for(const i of [a,b,c,e]){
          const s=u+((i&1)?.5:-.5)*w;
          const b=d+((i&2)?.5:-.5)*l;
          verts.push(x-ox+ax*s+az*b,y+((i&4)?h:0),z-oz+az*s-ax*b);
          norms.push(ax*rx+az*rz,ry,az*rx-ax*rz);
          cols.push(col>>16,col>>8&255,col&255);
        }
        idx.push(first,first+1,first+2,first,first+2,first+3);
      }
      face(0,0,1,2,6,7,3);face(0,-1,0,0,2,3,1);face(0,1,0,4,5,7,6);
      face(1,0,0,1,3,7,5);face(-1,0,0,0,4,6,2);
    }
    const sheet=g.children.find(m=>m.material===mats[5])?.geometry;
    if(sheet){
      const p=sheet.attributes.position.array,I=sheet.index.array,c=sheet.attributes.color.array;
      for(let i=0;i<I.length;i+=3){
        const a=I[i]*3,b=I[i+1]*3,k=I[i+2]*3;
        if(c[a]<235||c[a+2]<220)continue;
        const y=p[a+1],H=p[b+1]-y;
        if(H<1.49||H>2.86||Math.abs(p[k+1]-y)>.025)continue;
        const u=p[a]+ox-x,v=p[a+2]+oz-z;
        const d=u*az-v*ax,s=u*ax+v*az;
        if(Math.abs(d)>.55)continue;
        const w=(p[k]-p[a])*ax+(p[k+2]-p[a+2])*az;
        if(Math.abs(w)<.91||Math.abs(w)>4.4)continue;
        const w0=Math.abs(w),center=s+w*.5;
        const shade=school?0x5d473a:0x6a6054;
        trim(center,y-.128,d+.039,w0+.194,.118,.183,shade);
        trim(center,y-.076,d+.062,w0+.241,.092,.237,school?0xb7a08c:0xd5c2a3);
        trim(center,y+H+.015,d+.035,w0+.231,.114,.162,school?0xb7987c:0xdfcbaa);
        if(!school&&H>2.32){
          for(const side of [-1,1])trim(center+side*(w0+.084)*.5,y+.008,d+.045,.088,H,.128,0xc9b79f);
        }
      }
    }
    const floor=school?16.893:117.729;
    const doorAt=school?.355:.057;
    const tone=school?0x501b18:0x3e3732;
    for(const s of [-1,1]){
      const at=s*(school?1.048:.652),f=school?1.26:1.28;
      trim(at,floor,doorAt,f,2.394,.078,tone);
      trim(at,floor+.132,doorAt+.055,f-.154,2.111,.049,0x15212c);
      trim(at,floor+.156,doorAt+.088,f-.225,2.053,.038,0x253d49);
      if(school){
        trim(at,floor+.112,doorAt+.121,f-.106,.717,.046,0x772c25);
        trim(at,floor+.202,doorAt+.151,f-.236,.518,.027,0x57221c);
        trim(at,floor+.736,doorAt+.132,.053,1.524,.048,tone);
      }
      trim(at,floor+1.976,doorAt+.138,f-.064,.063,.031,tone);
      trim(at-s*.418,floor+.967,doorAt+.191,.041,.454,.053,0xcebb98);
      for(const b of [.967,1.387])trim(at-s*.418,floor+b,doorAt+.152,.044,.034,.11,0x936e4a);
      trim(at,floor+2.342,doorAt+.056,f+.071,.087,.12,0x382e29);
    }
    if(!school){
      // A glazed foyer facing the fountain, with timber soffit and a copper
      // drip edge. The whole walk-up, including both door leaves, stays clear.
      trim(0,floor+2.41,.046,2.608,.422,.092,0x2b414e);
      for(const s of [-1,1]){
        trim(s*1.801,floor+.086,.023,.958,2.762,.081,0x243745);
        for(const l of [1.325,2.277])trim(s*l,floor,.125,.094,2.855,.187,0x413633);
        trim(s*1.785,floor+2.35,.095,.947,.086,.081,0x493b2f);
        trim(s*2.57,floor,.107,.341,2.93,.331,0xb39c7b);
        trim(s*2.57,floor+.228,.234,.423,.17,.232,0x7a6b58);
        trim(s*2.57,floor+2.515,.234,.457,.161,.231,0x948778);
        trim(s*2.568,floor+1.727,.39,.217,.366,.233,0xffe0a1);
        for(const h of [1.682,2.087])trim(s*2.568,floor+h,.39,.296,.065,.28,0x392e26);
        trim(s*3.43,floor,.073,1.321,.61,.237,0xab9984);
        trim(s*3.43,floor+.539,.157,1.394,.084,.27,0x796956);
      }
      trim(0,floor+2.831,.96,5.924,.169,2.14,0x403127);
      trim(0,floor+2.982,.96,6.107,.128,2.281,0x734832);
      trim(0,floor+2.956,2.117,6.107,.046,.064,0xba9168);
      for(let i=-5;i<=5;i++)trim(i*.534,floor+2.752,.86,.103,.108,2.069,0x73492f);
      for(let i=0;i<3;i++)trim(0,floor-.053,1.05+.42*i,4.98,.207-.052*i,2.1,0xa08a71);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(cols,3,true));geo.setIndex(idx);
    const part=new T.Mesh(geo,mats[3]);part.castShadow=part.receiveShadow=true;g.add(part);
  }
  function garden(g,ox,oz,school){
    portico(g,ox,oz,school);
    // Close the 3–5 cm gap under the raised path plates, then run low planted
    // borders along just two edges. Leave the crossing and accessible paths open.
    const points=[],normals=[],colors=[],indices=[],plants=[];
    const toLocal=(s,d)=>school?
      [-185.87-ox-s*.87462+d*.48481,28.535-oz-s*.48481-d*.87462]:
      [-1572-ox+s,146.5-oz+d];
    const y=school?16.321:117.74;
    function addPoint(x,h,z,nx,ny,nz,tint){
      points.push(x,h,z);normals.push(nx,ny,nz);
      colors.push(tint>>16,(tint>>8)&255,tint&255);
    }
    function hem(s1,d1,s2,d2){
      const [x,z]=toLocal(s1,d1),[u,v]=toLocal(s2,d2),at=points.length/3;
      const len=Math.hypot(x-u,z-v),nx=(v-z)/len,nz=(x-u)/len;
      for(const [a,b] of [[x,z],[u,v]]){
        addPoint(a,y-.128,b,nx,0,nz,0x665847);
        addPoint(a,y,b,nx,0,nz,0xab9e87);
      }
      indices.push(at,at+1,at+3,at,at+3,at+2);
    }
    function border(s,d,size,id){
      const [x,z]=toLocal(s,d);
      const height=size*(.88+.42*seed(231,id));
      plants.push([x,z,size,height]);
      // Small, irregular groups of flowers emerge through alpha-tested leaf sprays.
      const hue=[0xc95f59,0xe3d1a0,0x9c4744,0x993e4d,0xbda083][id%5];
      for(let i=0;i<26;i++){
        const a=i*2.4,c=Math.cos(a),sn=Math.sin(a);
        const r=.368*size*seed(i+3,id+611),w=.012+.021*seed(i,id+33);
        const px=x+c*r,pz=z+sn*r,h=y+height*(.91+.26*seed(id,i+34)-r*.47);
        const n=points.length/3;
        addPoint(px-w*c,h-w,pz-w*sn,c,.42,sn,hue);
        addPoint(px+w*sn,h,pz-w*c,c,.68,sn,hue);
        addPoint(px+w*c,h+w,pz+w*sn,c,.77,sn,hue);
        addPoint(px-w*sn,h,pz+w*c,c,.58,sn,hue);
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
    }
    if(school){
      if(!window.KubachiSchool)hem(-9.601,19.46,9.601,19.46);
      for(const side of [-1,1]){
        if(!window.KubachiSchool)hem(9.6*side,19.46,9.6*side,4.53);
        for(let j=0;j<17;j++)border(side*(5.8+j*.628),-.72+.11*Math.sin(j),.64+.27*seed(j,12),j+22);
      }
    }else{
      hem(-24,-18,26,-18);hem(-24,-17.4,26,-17.4);
      for(const side of [-1,1]){
        hem(1.3*side,-18,1.3*side,-5.5);
        hem(-24,1.3*side,-5.5,1.3*side);hem(26,1.3*side,5.5,1.3*side);
        for(let j=0;j<17;j++){
          // The hotel arrival marker stands in the first metre beside the walk.
          if(j>2)border(2.07*side+.062*Math.sin(j),-15.46+.469*j,.402+.131*seed(19,j),j);
          border(side*(6.18+.469*j),-1.91+.082*Math.sin(j),.57+.17*seed(4,j),j+9);
        }
      }
      for(let i=0;i<36;i++){
        const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
        hem(5.5*Math.sin(a),5.5*Math.cos(a),5.5*Math.sin(b),5.5*Math.cos(b));
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));geo.setIndex(indices);
    const trim=new T.Mesh(geo,matte);trim.receiveShadow=true;g.add(trim);
    const shoots=sprays();
    if(!bedMaterial)bedMaterial=plantMaterial(2,shoots,true);
    const beds=new T.InstancedMesh(shoots,bedMaterial,plants.length),stem=new T.Object3D();
    beds.frustumCulled=false;beds.receiveShadow=true;
    plants.forEach(([x,z,w,h],i)=>{
      stem.position.set(x,y-.068,z);stem.scale.set(w,h,w);stem.rotation.y=i*2.4;
      stem.updateMatrix();beds.setMatrixAt(i,stem.matrix);
    });
    g.add(beds);
  }
  const permanentRoots=new Map(),coverPatches=new Map();
  function localGrove(g,id,locations){
    if(!locations.length)return;
    const geometry=botanicalShape(id).clone();
    const m=new T.InstancedMesh(geometry,botanicalMaterial(id),locations.length);
    m.frustumCulled=false;m.receiveShadow=true;
    if(id===1){m.castShadow=true;m.customDepthMaterial=canopyDepth()}
    const o=new T.Object3D();
    locations.forEach(([x,y,z,w,h,dir],i)=>{
      o.position.set(x,y,z);o.rotation.y=dir===undefined?seed(i,71)*Math.PI*2:dir;
      o.scale.set(w,h,w);o.updateMatrix();m.setMatrixAt(i,o.matrix);
      if(id<=2){
        if(!permanentRoots.has(g))permanentRoots.set(g,[]);
        permanentRoots.get(g).push([g.position.x+x,g.position.z+z,w*(id===1?2.36:.856),id===1?w*.139:0]);
      }
    });
    if(device?.phone&&id!==1&&locations.length>48)
      coverPatches.set(m,KubachiGroundCover(m,g.position.x,g.position.z));
    g.add(m);
  }
  function prune(geo,remove){
    const I=geo.index.array,keep=[];
    const pos=geo.attributes.position.array,col=geo.attributes.color.array;
    for(let j=0;j<I.length;j+=3){
      const a=I[j]*3;
      if(!remove(pos[a],pos[a+1],pos[a+2],col[a],col[a+1],col[a+2]))keep.push(I[j],I[j+1],I[j+2]);
    }
    if(keep.length!==I.length)geo.setIndex(keep);
  }
  function lodgeGarden(g,x,z){
    const mesh=g.children.find(o=>o.material===mats[3]);
    if(!mesh)return;
    const ornamental=new Map(),bushes=[];
    prune(mesh.geometry,(u,y,v,r,b,a)=>{
      if(y<117||y>122)return false;
      if((r===168&&b===184&&a===73)||(r===135&&b===170&&a===66)){
        const key=Math.round((u+x)/2)+','+Math.round((v+z)/2);
        if(!ornamental.has(key))ornamental.set(key,[u,y,v]);
        if(y>ornamental.get(key)[1])ornamental.set(key,[u,y,v]);
        return true;
      }
      return (r===84&&b===130&&a===70)||(r===101&&b===146&&a===80);
    });
    const trees=[];
    for(const [u,y,v] of Array.from(ornamental.values()).sort((a,b)=>b[1]-a[1])){
      if(y<120.51||trees.some(([a,,b])=>(u-a)**2+(v-b)**2<1.8))continue;
      trees.push([u,117.765,v,.493,(y-117.76)*.186]);
    }
    for(const side of [-1,1])for(let i=0;i<46;i++){
      const north=130.67+i*.738;if(side>0&&north>143&&north<156)continue;
      bushes.push([-1571+25.4*side-x,117.641,north-z,.904+.273*seed(i,9),.831+.236*seed(i,14)]);
    }
    localGrove(g,1,trees);localGrove(g,2,bushes);
  }
  // The baked guests use a 116-degree local frame. Rotate that single
  // frame on the new parcel so the entrance faces the bridge.
  function yardAccess(g){
    const c=-.4383711468,s=.8987940463;
    // A few guests in the original stage model stand in the only doorway.
    // Shift whole outfits, hands and heads together; preserve existing poses.
    const places={5:4.22,6:3.68,7:3.1,8:2.49,9:1.87,10:-1.91,11:-2.54,12:-3.16,13:-3.73,14:-4.24,
      31:2.61,32:1.86,33:-1.85,34:-2.48,67:2.58,68:1.9,69:-1.86,
      114:-3.16,115:3.17,116:2.34,117:-2.39};
    const aisle=g.userData.aisle={};
    const heads=window.KubachiCircleScene?.meta?.heads;
    if(heads?.length===133)for(const j of Object.keys(places).map(Number)){
      const [X,Z]=heads[j],x=X+62,z=Z-34;
      const u=places[j]-(-s*x+c*z);
      const v=(j===114||j===115?-7.59:j===116||j===117?-8.01:c*x+s*z)-(c*x+s*z);
      aisle[j]=[-s*u+c*v,c*u+s*v];
    }
    if(heads?.length===133){
      // Leave a gap behind the dancers for the couple and the band.
      let n=0;
      heads.forEach(([X,Z],j)=>{
        const x=X+62,z=Z-34,u=-s*x+c*z,v=c*x+s*z;
        if(v<4.12||Math.abs(u)>3.09)return;
        const a=(n%2?1:-1)*(5.73+.61*(n%4>1?1:0)),b=4.47+.61*Math.floor(n/4);
        aisle[j]=[-s*(a-u)+c*(b-v),c*(a-u)+s*(b-v)];n++;
      });
    }
    g.position.set(-6,.44,-1);g.rotation.y=Math.PI;
    const slab=(w,h,d,y,mat,col)=>{
      const geo=new T.BoxGeometry(w,h,d).rotateY(-206*Math.PI/180);
      geo.translate(0,y-h/2,0);
      const colors=new Uint8Array(geo.attributes.position.count*3);
      for(let k=0;k<colors.length;k+=3)colors.set(col,k);
      geo.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
      const o=new T.Mesh(geo,mat);o.receiveShadow=true;g.add(o);
    };
    slab(18.08,10,16.66,-.034,mats[1],[161,146,123]);
    slab(18.09,.055,16.67,.014,party,[185,166,144]);
  }
  // Parcel 20 is replaced in both render and collision geometry before
  // building the facade batches. Keep the neighbouring shop's end wall.
  function clearYardEntry(g,ox,oz){
    for(const o of g.children){
      const geo=o.geometry;
      if(!geo?.index||o.material===mats[4])continue;
      const p=geo.attributes.position,I=geo.index.array,keep=[];
      const uv=i=>{
        const x=p.getX(i)+ox+6,z=p.getZ(i)+oz+1;
        return [.898794*x+.438371*z,.438371*x-.898794*z];
      };
      for(let j=0;j<I.length;j+=3){
        const a=I[j],b=I[j+1],d=I[j+2];
        if(Math.abs(p.getX(a)+ox+6)<34&&Math.abs(p.getZ(a)+oz+1)<24){
          const [u,v]=uv(a),[x,z]=uv(b),[r,t]=uv(d);
          const h=(u+x+r)/3,k=(v+z+t)/3;
          if(h> -8.05&&h<30.89&&k> -7.72&&k<(h>8.1?4.93:6.69))continue;
        }
        keep.push(a,b,d);
      }
      if(keep.length!==I.length)geo.setIndex(keep);
    }
  }
  let market;
  function landmark(key,g,ground){
    if(key==='square'){
      // Move the shop row out of the wedding pavilion before replacing its third bay.
      const geo=g.children[0].geometry,p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        const v=.438371*(x-7.5)-.898794*(z+24.3);
        if(v<=-10)continue;
        // The open grocery door was exported with an 18 cm deep display
        // frame. Recess its glazing and narrow the sill to the door leaf.
        const u=.898794*(x-7.5)+.438371*(z+24.3)+17;
        const depth=.956*(u-12.302)+.294*(v+7.627);
        const along=.956*(v+7.627)-.294*(u-12.302);
        const glass=depth<-.04&&depth>-.36&&along>-.01&&along<1.15&&p.getY(i)>.74&&p.getY(i)<2.11;
        const shift=glass?-.81*depth:0;
        p.setX(i,x+17*.898794+.988*shift);p.setZ(i,z+17*.438371+.155*shift);
      }
      const handle=new T.Mesh(new T.BoxGeometry(.074,.254,.039),new T.MeshPhongMaterial({color:0xb38b51}));
      handle.position.set(7.5+12.19*.898794-7.545*.438371,1.09,-24.3+12.19*.438371+7.545*.898794);
      handle.rotation.y=-.156;g.add(handle);
      market=window.KubachiMarketRow?.install(T,g,grain,dusk,herbarium);
      p.needsUpdate=true;geo.computeBoundingSphere();return;
    }
    if(key==='circle'){yardAccess(g);g.updateMatrixWorld(true);return}
    if(key!=='road'&&key!=='tower')return;
    const o=g.children[0];if(!o?.geometry)return;
    const x=g.position.x,z=g.position.z,h=g.position.y;
    if(key==='road'){
      // Raise the gas pipe and extend both uprights over the sloping lane.
      // The index is built afterwards, so tall vans see the same clearance.
      const pos=o.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const Y=pos.getY(i)+h;
        if(Y<.08||Y>.26)continue;
        const X=pos.getX(i)+x,Z=pos.getZ(i)+z;
        if(Math.hypot(X-34.2,Z-33.32)<.16||Math.hypot(X-30.59,Z-39.87)<.16)
          pos.setY(i,pos.getY(i)+1.36);
      }
      pos.needsUpdate=true;o.geometry.computeBoundingSphere();
    }
    const shoots=new Map();
    prune(o.geometry,(u,y,v,r,b,a)=>{
      // The short ochre cones were the stalks of the original solid hedge.
      if(key==='road'&&r>=62&&r<=96&&b/r<.765&&b/r>.674&&a/r<.60&&a/r>.45&&y<4.11)return true;
      if(key==='road'&&r>=62&&r<=124&&b/r<.931&&b/r>.868&&a/r<.74&&a/r>.641&&v*.847-u*.533>1.166&&y<3.63)return true;
      if(b<r+6||b<a+16||y>5.1||r>136)return false;
      const code=Math.floor(u*1.2)*2048+Math.floor(v*1.2);
      const p=shoots.get(code);
      if(!p)shoots.set(code,[u,y,v,u,y,v,1]);
      else{
        p[0]=Math.min(u,p[0]);p[1]=Math.min(y,p[1]);p[2]=Math.min(v,p[2]);
        p[3]=Math.max(u,p[3]);p[4]=Math.max(y,p[4]);p[5]=Math.max(v,p[5]);p[6]++;
      }
      return true;
    });
    const bushes=[],herbs=[];
    let i=0;
    for(const [left,low,north,right,top,south,n] of shoots.values()){
      if(n<5)continue;
      const u=(left+right)*.5,v=(north+south)*.5;
      const floor=(ground?.(x+u,z+v)??(h+low))-h;
      const base=Math.max(floor-.061,Math.min(low,top-.412));
      const size=Math.min(1.47,Math.max(.227,top-base));
      i++;
      if(key==='road'&&size>.49&&n>13){
        bushes.push([u,base,v,.89+.268*seed(i,7),size*(.81+.198*seed(i,37))]);
      }else if(key!=='tower'||seed(i,62)>.28)herbs.push([u,Math.max(floor,low)-.026,v,.64+.33*seed(i,32),.76+seed(i,13)*.65]);
    }
    localGrove(g,2,bushes);
    if(key!=='tower')localGrove(g,3,herbs);
  }
  // A stratified, broken outcrop is assembled from sloping fragments. The
  // exposed lip points downhill, with smaller stones embedded at its foot.
  let scree;
  function stonePool(){
    const pos=[],indices=[],colors=[];
    for(let j=0;j<4;j++){
      const off=pos.length/3,size=1.-j*.163;
      const x=.59*seed(j,137)-.29,z=(j-1.2)*.422;
      for(let ring=0;ring<4;ring++){
        for(let k=0;k<9;k++){
          const a=k*.698132+.275*j+.151*seed(k,j+3),r=size*(.69+.352*seed(k,j+712))*(ring===2?.769:ring===3?.368:1.);
          const height=ring===0?-.352:ring===1?.062+.099*seed(j,k+513):ring===2?.184+.098*seed(k+31,j):.263+.065*seed(k+11,j+5);
          const u=r*Math.cos(a),v=.55*r*Math.sin(a);
          pos.push(x+u,height*size-.068*u-.017*j,z+v);
          const shade=(ring===0?.326:ring===1?.699:1.)*(.753+.26*seed(j*103+k,26491));
          colors.push(.595*shade,.551*shade,.459*shade);
          if(ring){
            const n=off+(ring-1)*9+k,m=off+(ring-1)*9+(k+1)%9;
            indices.push(n,n+9,m,m,n+9,m+9);
          }
        }
      }
      for(let k=1;k<8;k++)indices.push(off+27,off+28+k,off+27+k);
    }
    const geo=new T.BufferGeometry();geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const m=matte.clone();m.customProgramCacheKey=()=>'scree40';
    m.onBeforeCompile=s=>{
      s.uniforms.shaleTexture=talus[0];s.uniforms.shaleN=talus[1];
      s.vertexShader='varying vec3 reliefP,rockNormal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        reliefP=(instanceMatrix*vec4(position,1.)).xyz;
        rockNormal=normalize(mat3(instanceMatrix)*normal);
      `);
      s.fragmentShader='varying vec3 reliefP,rockNormal;uniform sampler2D shaleTexture,shaleN;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 q=reliefP*.398;
        vec3 mask=rockNormal*rockNormal;mask*=mask;
        mask/=max(.002,dot(mask,vec3(1.)));
        vec3 cliffs=texture2D(shaleTexture,q.zy).rgb*mask.x+texture2D(shaleTexture,q.xz).rgb*mask.y+texture2D(shaleTexture,q.xy).rgb*mask.z;
        vec3 faceRelief=texture2D(shaleN,q.zy).rgb*mask.x+texture2D(shaleN,q.xz).rgb*mask.y+texture2D(shaleN,q.xy).rgb*mask.z;
        diffuseColor.rgb*=.14+1.854*cliffs;
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal*faceDirection+vec3(faceRelief.xy-.5,0.)*.66);
      `);
    };
    const stones=new T.InstancedMesh(geo,m,122);stones.count=0;stones.frustumCulled=false;
    stones.receiveShadow=true;stones.castShadow=true;scene.add(stones);return stones;
  }
  const ringCells=[];
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const d=i*i+j*j;if(d<=144)ringCells.push([i,j,d]);
  }
  ringCells.sort((a,b)=>a[2]-b[2]);
  // Keep the upper skin of the larger outcrops under feet and tyres.
  // The render mesh is instanced and otherwise absent from the tile grid.
  const outcrops=new Map();
  function rockSurface(x,z,soil){
    const rows=outcrops.get(Math.floor(x)*4096+Math.floor(z));
    if(rows)for(const [a,b,c,u,v,w,d,h,k,inv] of rows){
      const s=((x-a)*d-(z-b)*w)*inv,t=((z-b)*u-(x-a)*v)*inv;
      if(s>=0&&t>=0&&s+t<=1)soil=Math.max(soil,c+h*s+k*t);
    }
    return soil;
  }
  // A tyre rolls up the shoulder of a stone before its centre reaches
  // the top. Cache the rounded support envelope on a 25 cm grid. Never
  // add it to ground(): walking, tree roots and airborne clearance all
  // need the true terrain below the stone.
  const rockCells=new Set(),riseField=new Map(),patchField=new Map(),rawField=new Map();
  // Radius near the contact point, then a gradual climb over an exposed
  // face. Include the whole visible height of the outcrop. The old hard
  // cutoff on a bumper sample made even a glancing pass report a crash.
  const shoulder=[],patch=[];
  for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
    const r2=i*i+j*j;
    if(r2<=36)shoulder.push([i,j,.68*(Math.sqrt(.36*.36+r2*.0625)-.36)]);
    // The visible tyre needs a shorter approach than the sprung mass
    // or a gap can appear just before it touches the face of the stone.
    if(r2<=4)patch.push([i,j,.405-Math.sqrt(Math.max(0,.405*.405-r2*.0625))]);
  }
  function riseAt(i,j,ground){
    const key=i*16384+j,known=rawField.get(key);
    if(known!==undefined)return known;
    const x=i*.25,z=j*.25,top=rockSurface(x,z,-Infinity);
    const y=top===-Infinity?0:Math.max(0,top-(ground(x,z)??top));
    rawField.set(key,y);return y;
  }
  function roundedRise(i,j,ground,tyre){
    const field=tyre?patchField:riseField;
    const key=i*16384+j,known=field.get(key);
    if(known!==undefined)return known;
    let height=0;
    for(const [a,b,drop] of tyre?patch:shoulder)height=Math.max(height,riseAt(i+a,j+b,ground)-drop);
    field.set(key,height);return height;
  }
  function tyreRise(x,z,ground,tyre=false){
    if(!rockCells.has(Math.floor(x)*4096+Math.floor(z)))return 0;
    const i=Math.floor(x*4),j=Math.floor(z*4),u=x*4-i,v=z*4-j;
    return (1-v)*((1-u)*roundedRise(i,j,ground,tyre)+u*roundedRise(i+1,j,ground,tyre))+
              v*((1-u)*roundedRise(i,j+1,ground,tyre)+u*roundedRise(i+1,j+1,ground,tyre));
  }
  const source=new T.Vector3(),vertices=[];
  function outcrop(matrix){
    const p=scree.geometry.attributes.position,I=scree.geometry.index.array;
    for(let i=0;i<p.count;i++){
      const v=vertices[i]??=source.clone();
      v.fromBufferAttribute(p,i).applyMatrix4(matrix);
    }
    for(let i=0;i<I.length;i+=3){
      const a=vertices[I[i]],b=vertices[I[i+1]],c=vertices[I[i+2]];
      const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,d=c.z-a.z;
      const det=u*d-v*w;if(Math.abs(det)<.000025)continue;
      const f=[a.x,a.z,a.y,u,v,w,d,b.y-a.y,c.y-a.y,1/det];
      for(let x=Math.floor(Math.min(a.x,b.x,c.x));x<=Math.floor(Math.max(a.x,b.x,c.x));x++)
      for(let z=Math.floor(Math.min(a.z,b.z,c.z));z<=Math.floor(Math.max(a.z,b.z,c.z));z++){
        const id=x*4096+z;
        if(!outcrops.has(id)){
          outcrops.set(id,[]);
          for(let di=-2;di<=2;di++)for(let dj=-2;dj<=2;dj++)rockCells.add(id+di*4096+dj);
        }
        outcrops.get(id).push(f);
      }
    }
  }
  function escarpment(batches,x,z){
    const trees=batches.get(1),shrubs=batches.get(2);
    if(!trees||!shrubs)return;
    if(!scree)scree=stonePool();
    scree.count=0;outcrops.clear();rockCells.clear();riseField.clear();patchField.clear();rawField.clear();
    const bx=Math.floor(x*.125),bz=Math.floor(z*.125);
    const candidates=[];
    for(const [g,tile] of beds){
      if(g.parent&&Math.abs(x-tile.x)<252&&Math.abs(z-tile.z)<252)candidates.push(tile);
    }
    const marker=new T.Object3D(),planned=[];
    for(const [dx,dz,d2] of ringCells){
      const ix=bx+dx,iz=bz+dz,kid=ix*1024+iz;
      for(const {lookup,pos,col,idx,x:ox,z:oz} of candidates){
        const slots=lookup.get(kid);if(!slots||slots.length<2)continue;
        let used0=-1,used1=-1;
        for(let it=0;it<(d2<25?3:1);it++){
          const f=seed(kid,49+it),k=slots[Math.floor(f*slots.length)];
          if(k===used0||k===used1)continue;
          if(it===0)used0=k;else used1=k;
          const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
          const u=(pos[a]+pos[b]+pos[c])/3+ox,v=(pos[a+2]+pos[b+2]+pos[c+2])/3+oz;
          if(paved(u,v)||Math.abs(u+1571)<37&&Math.abs(v-149)<34||Math.abs(u+190)<39&&Math.abs(v-32)<38)continue;
          if((u+6)**2+(v+1)**2<168||(u+13.5)**2+(v-23.3)**2<342||(u-108)**2+(v-111.6)**2<191)continue;
          const y=(pos[a+1]+pos[b+1]+pos[c+1])/3;
          const sx=pos[b]-pos[a],sz=pos[b+2]-pos[a+2],tx=pos[c]-pos[a],tz=pos[c+2]-pos[a+2];
          const sy=pos[b+1]-pos[a+1],ty=pos[c+1]-pos[a+1],det=sx*tz-sz*tx;
          const gx=(sy*tz-ty*sz)/det,gz=(sx*ty-tx*sy)/det,grade=Math.sqrt(gx*gx+gz*gz);
          const r=seed(kid,404+it*12),s=seed(kid,289+it*211);
          if(underRoof(u,v,.432))continue;
          // Select a species from terrain and a stable seed, before any
          // viewer-dependent draw budget. A tree cannot become a boulder.
          const green=grade>.076&&grade<.82&&col[a+1]-col[a]>7&&Math.min(col[b+1]-col[b],col[c+1]-col[c])>7;
          if(it===0&&green&&r<.162&&grade<.642){
            if(window.RaceSpec?.onTrophy?.(u,v)||underRoof(u,v,2.83)||visibleTrees.some(([p,q])=>(u-p)**2+(v-q)**2<21))continue;
            planned.push({u,v,y,s,r,f,d:(x-u)**2+(z-v)**2});
          }else if(grade>.229&&r<Math.min(.808,(grade-.094)*1.656)){
            if(d2>=30||scree.count>=122)continue;
            if((u-52.29)**2+(v-47.21)**2<542||underRoof(u,v,1.61))continue;
            const outer=grade>.375&&!underRoof(u,v,2.81);
            const scale=(.371+s*s*1.435)*(outer?1.:.55);
            marker.position.set(u,y-.004*scale,v);
            marker.rotation.set(0,Math.atan2(gz,-gx)+.193-f*.362,-Math.atan(grade)*.931,'YXZ');
            marker.scale.set(scale,scale*(.871+.458*r),scale*(.61+.747*f));marker.updateMatrix();
            scree.setMatrixAt(scree.count++,marker.matrix);
            if(d2<12&&scale>.46)outcrop(marker.matrix);
            rootPoints.push([u,v,scale*1.267]);
          }else if(green&&d2<46&&r<.263&&shrubs.count<160){
            const scale=.414+.674*s;
            marker.position.set(u,y-.06,v);marker.rotation.set(0,23.*f,0);
            marker.scale.set(scale,scale*(.697+.24*f),scale);marker.updateMatrix();
            shrubs.setMatrixAt(shrubs.count++,marker.matrix);rootPoints.push([u,v,scale*.922]);
          }
        }
      }
    }
    // Neighbours decide priority by seed, independent of approach direction.
    planned.sort((a,b)=>a.d-b.d||a.u-b.u||a.v-b.v);
    for(const {u,v,y,s,r,f} of planned){
      // The surveyed canopy uses up to 92 slots. Reserve the nearest
      // hillside trees too, so the detail pass never drops every roadside tree.
      if(trees.count>=104)break;
      if(planned.some(b=>b.f<f&&(b.u-u)**2+(b.v-v)**2<21))continue;
      const scale=.571+.901*s;
      marker.position.set(u,y-.121*scale,v);marker.rotation.set(0,r*38.,.03-f*.056);
      marker.scale.set(scale,scale*(.872+.351*f),scale);marker.updateMatrix();
      trees.setMatrixAt(trees.count++,marker.matrix);visibleTrees.push([u,v,.145*scale]);
      rootPoints.push([u,v,scale*2.37]);
    }
    scree.instanceMatrix.needsUpdate=true;
  }
  const visibleTrees=[],rootPoints=[];
  // Extract the ordered wall loops from the district instead of seeding trees
  // solely from terrain colour. The original terrain continues under every home.
  const parcels=new Map();
  // The two survey meshes omit the window reveals and the raised gallery's
  // access. Work in metres along each existing façade. Depth points outwards.
  function mosqueDetails(g,ox,oz,arcade){
    const vertices=[],normals=[],colors=[],indices=[],walk=[],floor=[];
    let x,z,u,v;
    function axis(X,Z,dx,dz){
      x=X-ox;z=Z-oz;const w=Math.hypot(dx,dz);u=dx/w;v=dz/w;
    }
    function piece(s,y,d,width,height,depth,tint,step=false){
      const p=(i)=>s+(i&1?.5:-.5)*width,q=(i)=>d+(i&2?.5:-.5)*depth;
      const loc=(i)=>[x+p(i)*u-q(i)*v,y+(i&4?height:0),z+p(i)*v+q(i)*u];
      function face(a,b,c,e,nx,ny,nz,lit){
        const first=vertices.length/3;
        for(const i of [a,b,c,e]){
          vertices.push(...loc(i));normals.push(nx*u-nz*v,ny,nx*v+nz*u);
          colors.push((tint>>16)*lit,(tint>>8&255)*lit,(tint&255)*lit);
        }
        indices.push(first,first+1,first+2,first,first+2,first+3);
      }
      face(2,3,7,6,0,0,1,1);
      face(4,6,7,5,0,1,0,.976);face(0,1,3,2,0,-1,0,.66);
      face(0,2,6,4,-1,0,0,.862);face(1,5,7,3,1,0,0,.847);
      if(step){
        const k=walk.length/3;
        for(const i of [4,6,7,5])walk.push(...loc(i));
        floor.push(k,k+1,k+2,k,k+2,k+3);
      }
    }
    if(arcade){
      // Opening between piers 2 and 3, directly opposite the interactive stop.
      // Preserve the timber floor, whose surveyed ends are d=-5.48 and d=.51.
      axis(130.361,338.857,19.597,11.395);
      const s=6.013,y=-94.841;
      const h=y+.103;
      for(let i=0;i<8;i++){
        const top=h-.169*i,d=.658+i*.305;
        piece(s,top-.175,d,2.391,.175,.306,i%2?0xb3a28b:0x9f927f,true);
        piece(s,top-.049,d+.15,2.412,.049,.053,0xc2b29b);
        for(const side of [-1,1]){
          const at=s+side*1.208;
          piece(at,-96.32,d,.197,top+96.534,.307,0x93836b);
          piece(at,top+.205,d,.246,.074,.326,0xc7b69b);
        }
      }
      const k=walk.length/3;
      for(const [a,b] of [[0,-5.46],[0,.51],[22.65,.51],[22.65,-5.46]]){
        walk.push(x+a*u-b*v,y,z+a*v+b*u);
      }
      floor.push(k,k+1,k+2,k,k+2,k+3);
      // The platform ends at the prayer hall. A recessed timber double leaf
      // between stone jambs sits on that line and is approached along the bay.
      piece(11.324,y,-5.62,22.65,5.06,.33,0xb7a689);
      for(const a of [.19,2.552,4.746])piece(11.324,y+a,-5.404,22.664,.113,.118,0x594332);
      piece(s,y,-5.315,2.528,2.866,.296,0x786750);
      piece(s,y+.033,-5.139,2.156,2.65,.077,0x281d16);
      for(const side of [-1,1]){
        const at=s+.494*side;
        piece(s+1.186*side,y,-5.083,.187,2.743,.334,0xcdba9a);
        piece(at,y+.047,-5.06,.949,2.524,.117,0x6c422d);
        for(let i=-3;i<=3;i++)piece(at+i*.131,y+.069,-4.989,.124,2.454,.025,i%2?0x66402c:0x75503a);
        for(const r of [.176,1.268,2.337])piece(at,y+r,-4.963,.921,.109,.075,0x402b21);
        piece(s+.124*side,y+.935,-4.883,.052,.289,.081,0xc2a065);
      }
      piece(s,y+2.739,-5.077,2.778,.185,.562,0xd0b999);
      piece(s,y+2.927,-5.041,2.887,.084,.621,0x765b3e);
    }else{
      // Each rectangular pane retains the position and width of its original
      // upper semicircle. Stop the central reveal above the existing lintel.
      const glass=g.children.find(o=>o.material===mats[5])?.geometry;
      if(!glass)return;
      const pos=glass.attributes.position.array,C=glass.attributes.color.array,I=glass.index.array;
      for(let i=0;i<I.length;i+=3){
        const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
        if(C[a]!==255||C[a+1]!==231||C[a+2]!==182||Math.abs(pos[a+1]+79.821)>.03)continue;
        if(Math.abs(pos[c+1]-pos[a+1])<2.4)continue;
        const dx=pos[b]-pos[a],dz=pos[b+2]-pos[a+2],w=Math.hypot(dx,dz);
        if(w<1.21||w>1.32)continue;
        const center=pos[a]+ox+.5*dx;
        axis(center,pos[a+2]+oz+.5*dz,dx,dz);
        const floor=Math.abs(center+290.76)<.4?-79.14:pos[a+1];
        const h=pos[c+1]-floor;
        piece(0,floor,.024,w+.043,h,.049,0x312a24);
        piece(0,floor+.068,.059,w-.091,h-.081,.046,0x253948);
        for(const side of [-1,1]){
          piece(side*(w*.5+.072),floor-.026,.106,.167,h+.037,.226,0xd9c4a1);
          piece(side*(w*.5-.009),floor,.104,.068,h,.139,0x5b4532);
          piece(side*(w*.5-.071),floor+.045,.116,.019,h-.074,.029,0x9a866b);
        }
        piece(0,floor+.026,.122,.053,h-.027,.046,0x443326);
        piece(0,floor+h*.576,.126,w-.086,.051,.041,0x534031);
        piece(0,floor+h-.037,.119,w+.065,.063,.081,0x614732);
        piece(0,floor-.102,.162,w+.453,.114,.342,0xceba96);
      }
      // Follow the leaf lines and the low lintel of the exported upper door.
      axis(-290.782,-911.0035,1.564,.493);
      const base=-81.918;
      piece(0,base-.022,.329,2.048,.067,.719,0x94816d,true);
      piece(0,base+.036,.19,1.872,.048,.415,0xbca68a,true);
      for(const side of [-1,1]){
        const at=side*.348;
        piece(side*.822,base+.038,.095,.144,2.378,.212,0xccb691);
        piece(side*.738,base+.079,.146,.093,2.263,.172,0x46312a);
        piece(side*.822,base+2.342,.131,.209,.109,.245,0xbaa07b);
        for(let j=0;j<5;j++)piece(at+(j-2)*.134,base+.085,.126,.131,2.227,.049,
          [0x634330,0x60412c,0x533322,0x67462d,0x5a392a][j]);
        for(const t of [.167,1.093,2.129])piece(at,base+t,.16,.653,.09,.047,0x4e3322);
        piece(side*.061,base+.125,.16,.051,2.144,.048,0x4e3426);
        piece(side*.132,base+1.083,.181,.098,.237,.039,0x765635);
        piece(side*.132,base+1.117,.225,.041,.162,.073,0xd5b471);
        for(const j of [.185,2.137])piece(side*.599,base+j,.184,.122,.057,.035,0x302e27);
      }
      piece(0,base+2.314,.114,1.509,.099,.181,0x483322);
    }
    if(!vertices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));geo.setIndex(indices);
    const section=new T.Mesh(geo,mats[3]);section.castShadow=section.receiveShadow=true;g.add(section);
    if(floor.length){
      const skin=new T.BufferGeometry();
      skin.setAttribute('position',new T.Float32BufferAttribute(walk,3));skin.setIndex(floor);
      const proxy=new T.Mesh(skin,mats[4]);proxy.visible=false;g.add(proxy);
      g.children.unshift(g.children.pop());
    }
  }
  function upperLane(g,ox,oz){
    // The lane is nearly two metres below the doors. Keep the road plane intact
    // and build an actual landing, dwarf walls and eleven stone risers.
    const positions=[],normals=[],colors=[],indices=[],walk=[],steps=[];
    function masonryBox(x1,x2,z1,z2,y0,y1,stone,foot=false){
      const a=x1-ox,b=x2-ox,c=z1-oz,d=z2-oz;
      function face(nx,ny,nz,i,j,k,l){
        const f=positions.length/3;
        for(const q of [i,j,k,l]){
          positions.push((q&1)?b:a,(q&4)?y1:y0,(q&2)?d:c);normals.push(nx,ny,nz);
          const ao=(q&4)?1:Math.max(.396,1.-.31*(y1-y0));
          colors.push((stone>>16)*ao,((stone>>8)&255)*ao,(stone&255)*ao);
        }
        indices.push(f,f+1,f+2,f,f+2,f+3);
      }
      face(0,1,0,4,6,7,5);face(0,0,-1,0,4,5,1);face(0,0,1,2,3,7,6);
      face(-1,0,0,0,2,6,4);face(1,0,0,1,5,7,3);
      if(foot){
        const f=walk.length/3;
        walk.push(a,y1,c,a,y1,d,b,y1,d,b,y1,c);
        steps.push(f,f+1,f+2,f,f+2,f+3);
      }
    }
    const tier=-79.76;
    masonryBox(-301.5,-280.96,-889.06,-887.892,-83.25,tier,0x968475,true);
    masonryBox(-301.5,-300.08,-887.916,-873.418,-81.87,tier,0xa79c83,true);
    function parapet(x1,x2,z1,z2,y,b){
      masonryBox(x1,x2,z1,z2,b,y,0xa79b84);
      masonryBox(x1-.039,x2+.039,z1-.035,z2+.035,y,y+.076,0xcbbea8);
    }
    parapet(-301.6,-301.317,-889.12,-873.423,-79.172,-81.65);
    for(const [x1,x2] of [[-301.37,-292.355],[-289.069,-280.992]]){
      parapet(x1,x2,-889.145,-888.864,-79.172,-82.67);
    }
    for(let j=0;j<11;j++){
      const end=-889.06-j*.272,y=tier-(j+1)*.167;
      masonryBox(-292.355,-289.069,end-.272,end,y-.31,y,j%2?0xb9ae96:0xb2a48d,true);
      for(const x of [-292.581,-289.069])parapet(x,x+.226,end-.272,end,y+.322,-82.271);
    }
    const visible=new T.BufferGeometry();
    visible.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    visible.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    visible.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));visible.setIndex(indices);
    const part=new T.Mesh(visible,mats[3]);part.receiveShadow=part.castShadow=true;g.add(part);
    // The elevation index takes the first walkable face. A separate hidden
    // skin exposes only treads and landing, never the parapets or their tops.
    const support=new T.BufferGeometry();
    support.setAttribute('position',new T.Float32BufferAttribute(walk,3));support.setIndex(steps);
    const floor=new T.Mesh(support,mats[4]);floor.visible=false;g.add(floor);
    g.children.unshift(g.children.pop());
  }
  function prepareTile(g,ox,oz){
    if(ox===50&&oz===50){clearYardEntry(g,ox,oz);window.KubachiMarketRow?.prepare(g,mats[4])}
    if(ox===-250&&oz===-850)mosqueDetails(g,ox,oz,false);
    if(ox===50&&oz===350)mosqueDetails(g,ox,oz,true);
    const mesh=g.children.find(o=>o.material===mats[1]);
    if(!mesh)return;
    const plots=new Map(),geo=mesh.geometry,p=geo.attributes.position.array,I=geo.index.array;
    let chain=[];
    for(let i=0;i<I.length-5;i+=3){
      if(I[i]!==I[i+3]||I[i+1]!==I[i+5])continue;
      const a=I[i]*3,b=I[i+2]*3,c=I[i+4]*3;
      i+=3;
      if(p[c+1]-p[a+1]<2.19||Math.abs(p[b+1]-p[a+1])>.015)continue;
      const x=ox+p[a],z=oz+p[a+2],u=ox+p[b],v=oz+p[b+2];
      if(Math.abs(u-x)+Math.abs(v-z)<.081)continue;
      if(!chain.length||chain[chain.length-1][0]!==x||chain[chain.length-1][1]!==z)chain=[[x,z]];
      chain.push([u,v]);
      if(chain[0][0]!==u||chain[0][1]!==v||chain.length<4)continue;
      let X=Infinity,Z=Infinity,U=-Infinity,V=-Infinity;
      for(const [s,t] of chain){X=Math.min(X,s);Z=Math.min(Z,t);U=Math.max(U,s);V=Math.max(V,t)}
      if(U-X>2.61&&V-Z>2.61)for(let ix=Math.floor((X-2.9)/8);ix<=Math.floor((U+2.9)/8);ix++)
        for(let iz=Math.floor((Z-2.9)/8);iz<=Math.floor((V+2.9)/8);iz++){
          const key=ix*1024+iz;
          let list=plots.get(key);
          if(!list)plots.set(key,list=[]);
          list.push(chain);
        }
      chain=[];
    }
    parcels.set(g,plots);
    // On the high lane above the mosque a downhill foundation is inserted
    // into the slope. Lift its occupied storey above the uphill sill line,
    // retaining the bottom of the stone foundation and the measured road.
    if(ox===-250&&oz===-850)for(const child of g.children){
      if(child.material===mats[4])continue;
      const pos=child.geometry.attributes.position,a=pos.array;
      for(let j=0;j<a.length;j+=3){
        const x=a[j]+ox,z=a[j+2]+oz;
        if(x< -302.15||x> -279.19||z< -889.21||z> -871.53||a[j+1]< -84.9||a[j+1]> -76.3)continue;
        a[j+1]+=1.732;
      }
      pos.needsUpdate=true;child.geometry.computeBoundingSphere();
    }
    if(ox===-250&&oz===-850)upperLane(g,ox,oz);
  }
  function underRoof(x,z,gap){
    if(window.KubachiLantern?.clear(x,z)||window.KubachiMarketRow?.clear(x,z))return true;
    if(window.KubachiBurialPath?.clear(x,z)||window.KubachiTrail?.clear(x,z))return true;
    if(window.KubachiClanGround?.clear(x,z))return true;
    if(onYardPath(x,z)||window.KubachiPlot?.clear(x,z))return true;
    const key=Math.floor(x/8)*1024+Math.floor(z/8);
    for(const plots of parcels.values()){
      const homes=plots.get(key);if(!homes)continue;
      for(const ring of homes){
        let inside=false;
        for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i],u=b[0]-a[0],v=b[1]-a[1],s=x-a[0],t=z-a[1];
          if((a[1]>z)!==(b[1]>z)&&s<t*u/v)inside=!inside;
          if(gap>0){
            const d=Math.max(0,Math.min(1,(s*u+t*v)/(u*u+v*v)));
            if((s-u*d)**2+(t-v*d)**2<gap*gap)return true;
          }
        }
        if(inside)return true;
      }
    }
    return false;
  }
  function contactPass(x,z){
    const cx=Math.round(x),cz=Math.round(z);
    coverOrigin.value.set(cx,cz);
    for(let i=0;i<coverPixels.length;i+=4)coverPixels[i]=0;
    function footprint(px,pz,radius,weight){
      const u=(px-cx)*4+95.5,v=(pz-cz)*4+95.5;
      const r=radius*4;
      if(u< -r||v< -r||u>191+r||v>191+r)return;
      const x0=Math.max(0,Math.ceil(u-r)),x1=Math.min(191,Math.floor(u+r));
      const z0=Math.max(0,Math.ceil(v-r)),z1=Math.min(191,Math.floor(v+r));
      for(let a=z0;a<=z1;a++)for(let b=x0;b<=x1;b++){
        const f=1.-((a-v)**2+(b-u)**2)/(r*r);
        if(f<=0.)continue;
        const i=(a*192+b)*4;
        coverPixels[i]=Math.max(coverPixels[i],Math.floor(f*f*weight));
      }
    }
    const I=blades.instanceMatrix.array;
    for(let i=0;i<blades.count;i++)footprint(I[16*i+12],I[16*i+14],.24+Math.min(.18,.53*I[16*i+5]),I[16*i+5]<.125?57:92);
    for(const [u,v,w] of rootPoints)footprint(u,v,w,w>1.1?195:163);
    for(const [g,rows] of permanentRoots){
      if(!g.parent){permanentRoots.delete(g);continue}
      for(const [u,v,w] of rows)footprint(u,v,w,193);
    }
    cover.needsUpdate=true;
  }
  // The spare green channel of the contact texture is a 16 m patch at 12 px/m.
  // Rasterise the two rear wheel paths only when the car moves. This follows
  // actual steering and reversing, and needs neither road decals nor extra draws.
  const tread=[],wheelWidths=[.668,.689,.714,.728,.802,.834,.812,.769,.863,.736];
  let rear=null,seconds=0,lastGrip=-1;
  function wheelPass(p,dt){
    seconds+=dt;
    const driving=p.car>=0&&!p.inside&&!p.ride&&Number.isFinite(p.a);
    let moved=false;
    if(driving){
      const axle=p.car===8?1.48:p.car===3?.985:1.187;
      const x=p.x-Math.cos(p.a)*axle,z=p.z-Math.sin(p.a)*axle;
      const d=rear?Math.hypot(x-rear.x,z-rear.z):99;
      if(d>.075){
        if(rear&&d<4.6&&rear.car===p.car&&Math.abs(p.speed)>.166){
          const dir=Math.atan2(Math.sin(p.a-rear.a),Math.cos(p.a-rear.a));
          const half=wheelWidths[p.car]||.729;
          const strength=Math.min(1,.672+Math.abs(dir)*1.43+Math.abs(p.speed)*.011);
          const n=Math.ceil(d/.086);
          for(let j=1;j<=n;j++){
            const f=j/n,a=rear.a+dir*f;
            tread.push({x:rear.x+(x-rear.x)*f,z:rear.z+(z-rear.z)*f,
              dx:-Math.sin(a)*half,dz:Math.cos(a)*half,at:seconds,strength});
          }
          moved=true;
        }
        rear={x,z,a:p.a,car:p.car};
      }
    }else rear=null;
    if(!tread.length)return;
    if(tread.length>514)tread.splice(0,tread.length-514);
    if(seconds-lastGrip<(moved?.094:.385))return;
    lastGrip=seconds;
    while(tread.length&&seconds-tread[0].at>25)tread.shift();
    const center=wheelOrigin.value;
    if(Math.abs(p.x-center.x)>1.72||Math.abs(p.z-center.y)>1.72)center.set(Math.round(p.x),Math.round(p.z));
    for(let i=1;i<coverPixels.length;i+=4)coverPixels[i]=0;
    for(let i=0;i<tread.length;i++){
      const t=tread[i],age=Math.min(1,Math.max(0,(25-seconds+t.at)*.113));
      const value=(i%4===1?193:249)*age*t.strength;
      for(let side=-1;side<=1;side+=2){
        const x=(t.x+t.dx*side-center.x)*12+95.5,z=(t.z+t.dz*side-center.y)*12+95.5;
        if(x<2||z<2||x>189||z>189)continue;
        const X=Math.round(x),Z=Math.round(z);
        for(let v=Z-1;v<=Z+1;v++)for(let u=X-1;u<=X+1;u++){
          const k=(192*v+u)*4+1;
          const coverage=Math.min(1,1.436-.62*((x-u)**2+(z-v)**2));
          coverPixels[k]=Math.max(coverPixels[k],value*coverage);
        }
      }
    }
    cover.needsUpdate=true;
  }
  function blocksTree(x,z,r){
    for(const [u,v,radius] of visibleTrees)if((u-x)**2+(v-z)**2<(r+radius)**2)return true;
    return false;
  }
  function dressed(batches,x,z){
    for(const g of parcels.keys())if(!g.parent)parcels.delete(g);
    visibleTrees.length=0;rootPoints.length=0;
    for(const [g,rows] of permanentRoots)if(g.parent){
      for(const [u,v,,r] of rows)if(r>0)visibleTrees.push([u,v,r]);
    }
    const tree=batches.get(1);
    if(tree)tree.customDepthMaterial=canopyDepth();
    for(const id of [1,2,3,4]){
      const m=batches.get(id);if(!m)continue;
      const a=m.instanceMatrix.array;
      let count=0;
      for(let i=0;i<m.count;i++){
        const u=a[i*16+12],v=a[i*16+14];
        if(id===1&&window.RaceSpec?.onTrophy?.(u,v))continue;
        if(paved(u,v)&&id!==1)continue;
        if(underRoof(u,v,id===1?2.49:id===2?.47:.02))continue;
        if(id===1)visibleTrees.push([u,v,Math.min(.29,Math.abs(a[i*16+5])*.128)]);
        if(id<=2)rootPoints.push([u,v,(id===1?2.71:.927)*Math.abs(a[i*16+5])]);
        if(count!==i)a.copyWithin(count*16,i*16,i*16+16);
        count++;
      }
      m.count=count;m.instanceMatrix.needsUpdate=true;
    }
    escarpment(batches,x,z);
  }
  function decorate(g,x,z){
    window.KubachiShamova?.grove(g,mats[4],localGrove);
    if(z===50&&(x===-250||x===-1450))plaque(g,x,z,x===-250);
    if(z===50&&x===-1450){fountain(g,x,z);lodgeGarden(g,x,z)}
    const land=g.children.find(o=>o.material===mats[4]&&o.visible);
    if(land)rememberBed(g,land.geometry,x,z);
    returns(g,x,z);
    if(z===50&&(x===-250||x===-1450))garden(g,x,z,x===-250);
    nextX=1e5;
  }
  function update(p,dt,t,dimensions,daylight,lamp=0){
    if(dimensions){
      axle.value.set(p.x,p.z,Math.cos(p.a),Math.sin(p.a));
      clearance.value.set(dimensions[1]/2000,dimensions[2]/2000,1-Math.min(1,(p.lift||0)*.74));
    }else clearance.value.z=0;
    if(lamp>.001&&dimensions&&p.roadY!=null){
      headlights.value.set(p.x,p.z,Math.cos(p.a),Math.sin(p.a));
      beamSlope.value.set(p.roadY,Math.tan(p.roadPitch||0),lamp);
    }else headlights.value.set(0,0,0,0);
    clock.value=(clock.value+dt)%8192;
    hourOfDay.value=Number.isFinite(p.hour)?p.hour:10;
    const sun=daylight??Math.max(0,Math.min(1,1.6*Math.sin((hourOfDay.value-6)*Math.PI/13)));
    dusk.value=(1-sun)*(1-(p.powerLoss??(p.blackout?1:0)));
    const dark=p.hour<7||p.hour>18;
    for(const [mesh,refresh] of coverPatches){
      if(!mesh.parent?.parent)coverPatches.delete(mesh);
      else if(!p.inside||p.inside===21)refresh(p.x,p.z);
    }
    chips.visible=blades.visible=!p.inside;
    wheelPass(p,dt);
    if(scree)scree.visible=!p.inside;
    if(blades.visible&&(Math.hypot(p.x-nextX,p.z-nextZ)>4.85||wasDark!==dark)){
      nextX=p.x;nextZ=p.z;wasDark=dark;fill(p.x,p.z,dark);
    }
  }
  // Indoor packets share the UE village palette. Recover the timber grain, woven carpets,
  // and the centres of the chased metal ware from the authored dimensions and tints.
  let indoors,loom;
  const textileRooms=new Set([1,2,3,7,8,9,11,15,16]);
  function woven(){
    if(loom)return loom;
    const cloth=document.createElement('canvas');cloth.width=1024;cloth.height=640;
    const ctx=cloth.getContext('2d');
    const indigo='#1c3340',red='#7c2426',ochre='#cb955c',wine='#401e29',cotton='#e5c89d',mint='#397069';
    function line(color,w){ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()}
    function star(x,y,r,n,a,b,depth=.52){
      ctx.beginPath();
      for(let i=0;i<n*2;i++){
        const v=i*Math.PI/n,t=i%2===0?r:r*depth;
        ctx.lineTo(x+t*Math.cos(v),y+t*Math.sin(v));
      }
      ctx.closePath();ctx.fillStyle=a;ctx.fill();line(b,r>11?2.3:1);
    }
    function rose(x,y,w,variant){
      star(x,y,w,8,variant?mint:red,cotton,.7);
      star(x,y,w*.74,8,variant?indigo:ochre,wine,.58);
      star(x,y,w*.44,4,variant?ochre:mint,cotton);
      star(x,y,w*.22,4,red,wine);
    }
    for(const [d,hue] of [[0,wine],[7,cotton],[10,indigo],[24,ochre],[29,indigo],[66,red],[73,cotton],[76,mint],[80,wine],[86,ochre],[89,red]]){
      ctx.fillStyle=hue;ctx.fillRect(d,d,1024-2*d,640-2*d);
    }
    for(let i=0;i<30;i++){
      const t=47+i*32;
      for(const y of [47,593])rose(t,y,16,i%2);
      if(i>0&&i<17)for(const x of [47,977])rose(x,t,16,i%2);
    }
    for(let i=0;i<17;i++)for(let j=0;j<9;j++)rose(128+48*i,128+48*j,12+(i+j)%2*4,(i+j)%3);
    for(const x of [247,512,777]){
      const r=x===512?167:135;
      star(x,320,r,8,indigo,cotton,.778);
      star(x,320,r*.93,8,wine,ochre,.79);
      for(let k=0;k<8;k++){
        const t=k*Math.PI/4;
        rose(x+Math.cos(t)*r*.745,320+Math.sin(t)*r*.745,r*.144,k%2);
      }
      star(x,320,r*.67,8,red,ochre,.83);
      rose(x,320,r*.514,x===512);
    }
    for(const x of [137,887])for(const y of [139,501])rose(x,y,44,0);
    loom=new T.CanvasTexture(cloth);loom.anisotropy=4;
    return loom;
  }
  function indoorMaterial(){
    if(indoors)return indoors;
    indoors=matte.clone();indoors.customProgramCacheKey=()=>'village-interior';
    indoors.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{textile:{value:woven()},oakMap:wood[0],oakN:wood[1],fleckMap:grain,wallMap:blocks[0]});
      const vars='varying vec3 localP,localN,fabric;\n';
      s.vertexShader=vars+'attribute vec3 furnishing;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localP=position;localN=normal;fabric=furnishing;
      `);
      s.fragmentShader=vars+'uniform sampler2D textile,oakMap,oakN,fleckMap,wallMap;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 P=localP,N=normalize(localN),col=diffuseColor.rgb;
        vec3 incidence=inverseTransformDirection(-vViewPosition,viewMatrix);
        vec2 st=abs(N.y)>.62?P.xz:abs(N.x)>.62?P.zy:P.xy;
        vec3 patina=texture2D(fleckMap,st*.077).rgb-.5;
        float kind=fabric.x;
        float edge=min(6.-abs(P.x),4.5-abs(P.z));
        float contact=.61+.39*smoothstep(.0,.39,max(0.,edge)+.47*P.y);
        float upper=1.-.29*smoothstep(3.52,4.07,P.y);
        vec2 bump=vec2(0.);
        float glint=0.;
        if(kind<.5){
          col*=1.+.143*patina.b+.07*patina.r;
        }else if(kind<1.5){
          // Limewash, rubbed corners and reflected warmth from the floor.
          vec3 chalk=texture2D(wallMap,st*.26).rgb;
          col*=.834+.242*chalk+.105*patina.y+.067*patina.z;
          col*=.73+.27*smoothstep(.0,.64,P.y);
          float seam=min(abs(abs(P.x)-6.),abs(abs(P.z)-4.5));
          float corner=max(abs(abs(P.x)-6.),abs(abs(P.z)-4.5));
          col*=.76+.24*smoothstep(.0,.62,corner-seam);
          if(P.y<.136&&abs(N.y)<.33)col=vec3(.241,.138,.085);
          if(P.y>3.82&&P.y<3.913&&abs(N.y)<.3)col=vec3(.353,.22,.16);
        }else if(kind<3.5){
          bool floorboard=kind<2.5;
          vec2 plank=floorboard?P.zx:st;
          float row=floor(plank.x/.3097);
          if(floorboard)plank.y+=.217*row;
          vec2 coords=plank*vec2(.815,.417);
          vec3 timber=texture2D(oakMap,coords).rgb;
          float knot=(floorboard?.155:.08)*patina.x;
          col*=.175+1.61*timber+knot;
          if(floorboard){
            col*=vec3(.972,.917,.892);
            float gap=abs(fract(plank.y/1.76)-.5);
            float end=smoothstep(.488,.5,gap);
            col*=1.-.37*end;
          }
          bump=(texture2D(oakN,coords).xy-.5)*.672;
        }else if(kind<4.5){
          vec2 uv=fabric.yz;
          vec3 threads=texture2D(textile,uv).rgb;
          float shortPile=sin(uv.x*2780.)*sin(uv.y*1513.)*.031;
          col=threads*(.957+patina.z*.19+shortPile);
          if(P.y>.15)col*=.92+.07*cos(P.z*19.)+.024*cos(P.z*38.);
        }else if(kind<5.5){
          vec2 u=fabric.yz;
          float radial=length(u),az=atan(u.y,u.x);
          float chased=sin(az*16.+radial*5.1);
          float motif=smoothstep(.41,.81,cos(17.*radial+chased*2.5));
          float rim=smoothstep(.787,.88,radial)-smoothstep(.924,.996,radial);
          float etch=1.-smoothstep(.024,.074,abs(radial-.582-.071*cos(az*8.)));
          vec3 metal=mix(col,vec3(.678,.585,.419),.392);
          if(radial<.44)metal=mix(vec3(.283,.442,.478),vec3(.737,.629,.41),motif);
          col=metal*(.745+.258*motif+.311*rim-.42*etch);
          col+=.184*pow(max(.0,cos(az*2.+.41+incidence.z*2.)),6.);
          glint=.191*rim;
        }else if(kind<6.5){
          // Brass, tin, ceramic trim.
          vec3 refl=reflect(incidence,N);
          col*=.759+.36*refl.y+.282*smoothstep(-.23,.024,refl.y);
          glint=.23*pow(abs(refl.x),14.);
        }else if(kind<7.5){
          float silk=.5+.5*sin(st.x*35.+patina.g*1.6);
          col*=.752+.29*silk+.152*patina.b;
        }else if(kind<8.5){
          vec3 refl=reflect(incidence,N);
          col=mix(vec3(.244,.366,.392),vec3(.753,.839,.879),smoothstep(-.49,.069,refl.y));
          glint=.218;
        }else if(kind<9.5){
          col=vec3(1.,.78,.426);glint=1.01;
        }
        diffuseColor.rgb=clamp(col*upper*contact,.015,1.);
        totalEmissiveRadiance=glint*diffuseColor.rgb;
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal*=faceDirection;
        normal=normalize(normal+vec3(bump,.0));
      `);
    };
    return indoors;
  }
  const palettes=new Map([
    [1,[0xe0cba6,0xc3a67d,0xd0ba92]],
    [2,[0x836a47,0x8c724c,0x7d6342,0x95552a,0x8e4e26,0x9e5d2f,0xb19571,0xbb9d76,0xab8d6c]],
    [3,[0x673823,0x935b3a,0x473932,0x7a5a38,0x1b4238,0x45918c]],
    [6,[0xba7e2e,0xac622a,0xc6832a,0xdddcd2,0xe1a749]],
    [7,[0x2a6d7b,0xa34d2e,0xf8f2dc,0x87211f]],
    [8,[0x658da2]],[9,[0xffda91]]
  ].flatMap(([kind,palette])=>palette.map(c=>[c,kind])));
  function detailRoom(geo,id){
    if(geo.getAttribute('furnishing'))return;
    const p=geo.attributes.position.array,c=geo.attributes.color.array;
    const marks=new Float32Array(p.length),ware=[];
    const carpet=id===8?[.6,2.48,1.67]:id===11?[0,2.82,2.05]:[0,3.44,1.9];
    const mosque=id===9||id===16;
    if(mosque||id===3||id===10){
      const before=geo.index.array,after=[];
      for(let j=0;j<before.length;j+=3){
        const a=before[j]*3,b=before[j+1]*3,d=before[j+2]*3;
        const col=(c[a]<<16)+(c[a+1]<<8)+c[a+2];
        const x=(p[a]+p[b]+p[d])/3,y=(p[a+1]+p[b+1]+p[d+1])/3,z=(p[a+2]+p[b+2]+p[d+2])/3;
        // Player tables receive live orders instead of the baked white cups.
        if(id===10&&Math.abs(x+.1)<.23&&Math.abs(Math.abs(z)-2.707)<.49&&y>.819&&y<.956)continue;
        // Keep the outside bays. The two narrow centre arches used to put
        // a support directly in front of the prayer niche.
        if(mosque&&col===(id===9?0x935b3a:0x575247)&&x>3.65&&x<4.1&&
            (Math.abs(z-.05)<.22||y>2.43&&Math.abs(z)<1.993))continue;
        // The back shelves of a silversmith house tools and wire spools.
        if(id===3&&x>5.19&&x<5.56&&Math.abs(z)>1.63&&y<2.75&&
          [0xac622a,0xc6832a,0xdddcd2,0xe1a749].includes(col))continue;
        after.push(before[j],before[j+1],before[j+2]);
      }
      geo.setIndex(after);
    }
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2],v=c[i]*65536+c[i+1]*256+c[i+2];
      let kind=palettes.get(v)||0;
      if(textileRooms.has(id)){
        const [offset,w,h]=carpet;
        if(y>.013&&y<.059&&(kind!==1||v===0xd0ba92)&&kind!==2&&kind!==3){
          kind=4;
          marks[i+1]=mosque?(x+4.7)/8.41:(x+offset+w)/(2*w);
          marks[i+2]=mosque?(z+3.99)/7.98:(z+h)/(2*h);
        }
        if(!mosque&&id!==8&&x>5.728&&Math.abs(z)<1.51&&y>.61&&y<3.27&&
          [0x3f161f,0xe1a749,0x30504f,0x8f1f1c,0xe4a54b,0xc1532a,0x45918c,0xf8f2dc].includes(v)){
          kind=4;marks[i+1]=.5+z/3.;marks[i+2]=id===11?(y-.684)/2.41:(y-1.062)/2.112;
        }
      }
      marks[i]=kind;
      if(x>5.296&&x<5.456&&y>.40&&y<2.65&&(v===0xac622a||v===0xc6832a||v===0xdddcd2)){
        // The exporter keeps each serving plate as two rings of 18 vertices.
        if(i+105>=p.length||Math.abs(p[i+54]-x)<.028)continue;
        let cy=0,cz=0;for(let k=0;k<54;k+=3){cy+=p[i+k+1];cz+=p[i+k+2]}
        cy/=18;cz/=18;
        const r=Math.hypot(y-cy,z-cz);
        if(r>.086&&r<.197){
          ware.push([cy,cz,r]);
          for(let k=i;k<i+108;k+=3){marks[k]=5;marks[k+1]=(p[k+2]-cz)/r;marks[k+2]=(p[k+1]-cy)/r}
          i+=105;
        }
      }
    }
    for(let i=0;i<p.length&&ware.length;i+=3){
      if(p[i]<5.292||p[i]>5.45||marks[i]!==3)continue;
      for(const [y,z,r] of ware){
        if(Math.abs(p[i+1]-y)>.086||Math.abs(p[i+2]-z)>.086)continue;
        marks[i]=5;marks[i+1]=(p[i+2]-z)/r;marks[i+2]=(p[i+1]-y)/r;break;
      }
    }
    clearStock(geo,id,marks);
    geo.setAttribute('furnishing',new T.Float32BufferAttribute(marks,3));
  }
  // Strip only the duplicated placeholder still life. Keep every surveyed shelf and counter.
  function clearStock(geo,id,marks){
    if(![3,4,5,14].includes(id))return;
    const p=geo.attributes.position.array,c=geo.attributes.color.array,I=geo.index.array,keep=[];
    for(let i=0;i<I.length;i+=3){
      const a=I[i]*3;
      const x=p[a],y=p[a+1],z=p[a+2];
      if(id===5){
        if(c[a]===248&&y<1.064&&x<2.4)continue;
      }else{
        if(marks[a]===5||x>5.292&&x<5.464&&y>.394&&y<2.68&&(c[a]===103||c[a]===225))continue;
        if((id===4||id===14)&&x>3.46&&x<4.26&&y>.897&&y<1.24&&
            Math.abs(z)<4.13&&(c[a]===193||c[a]===161||c[a]===225))continue;
      }
      keep.push(I[i],I[i+1],I[i+2]);
    }
    geo.setIndex(keep);
  }
  function stockRoom(room,id,release){
    if(![3,4,5,6,9,14,16].includes(id))return;
    const points=[],normals=[],tints=[],faces=[];
    const ivory=0xf6e5bf,bronze=0xb07841,brass=0xd6a258,silver=0xb3b9b5,dark=0x353839,linen=0xc9a77d;
    function v(x,y,z,nx,ny,nz,col){
      points.push(x,y,z);normals.push(nx,ny,nz);tints.push(col>>16,(col>>8)&255,col&255);
    }
    function box(x,y,z,w,h,d,color){
      for(const [nx,ny,nz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]){
        const at=points.length/3;
        for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          const dx=nx||s,dy=ny||(nx?s:t),dz=nz||t;
          v(x+.5*w*dx,y+.5*h*dy,z+.5*d*dz,nx,ny,nz,color);
        }
        if(nx+nz-ny>0)faces.push(at,at+1,at+2,at,at+2,at+3);
        else faces.push(at,at+2,at+1,at,at+3,at+2);
      }
    }
    if(id===9||id===16){
      const trim=id===9?0xbd8654:0xad9d82,base=id===9?0x834d31:0x7d6e59;
      for(const side of [-1,1]){
        const z=side*2;
        for(const y of [.06,.147,2.36,2.46])box(3.88,y,z,.39,.084,.414,base);
        box(3.88,2.39,z,.409,.023,.428,trim);
      }
      // One wide segmental arch with a staggered ring of voussoirs.
      for(let i=0;i<33;i++){
        const a=Math.PI*i/33+.002,b=Math.PI*(i+1)/33-.002;
        const color=i===16?brass:i%2?base:trim;
        const ring=(ang,d,x)=>[x,2.48+(1.029+d)*Math.sin(ang),(1.868+d)*Math.cos(ang)];
        function quad(p,q,r,s){
          const n=new T.Vector3().crossVectors(new T.Vector3(...q).sub(new T.Vector3(...p)),new T.Vector3(...r).sub(new T.Vector3(...p))).normalize();
          const j=points.length/3;
          for(const xyz of [p,q,r,s])v(...xyz,n.x,n.y,n.z,color);
          faces.push(j,j+1,j+2,j,j+2,j+3);
        }
        const h=i===16?.298:.244;
        const A=ring(a,0,3.723),B=ring(a,h,3.723),C=ring(b,h,3.723),D=ring(b,0,3.723);
        const E=ring(a,0,4.016),F=ring(a,h,4.016),G=ring(b,h,4.016),H=ring(b,0,4.016);
        quad(A,B,C,D);quad(E,H,G,F);quad(A,D,H,E);quad(B,F,G,C);quad(A,E,F,B);quad(D,C,G,H);
      }
    }
    // Turned vessels, pots and bottles are profiles of revolution; no per-object draw calls.
    function turn(x,y,z,r,h,rings,n=10){
      const base=points.length/3;
      for(let k=0;k<rings.length;k++){
        const [t,w,color]=rings[k],lo=rings[Math.max(0,k-1)],hi=rings[Math.min(k+1,rings.length-1)];
        const sy=(lo[1]-hi[1])*r,sn=(hi[0]-lo[0])*h,l=Math.hypot(sy,sn)||1;
        for(let i=0;i<n;i++){
          const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
          v(x+r*w*c,y+t*h,z+r*w*s,c*sn/l,sy/l,s*sn/l,color);
          if(!k)continue;
          const u=base+(k-1)*n+i,u2=base+(k-1)*n+(i+1)%n;
          faces.push(u,u+n,u2,u2,u+n,u2+n);
        }
      }
    }
    function pot(x,y,z,r,h,color,crown){
      turn(x,y,z,r,h,[[0,.61,dark],[.1,.78,color],[.31,1,color],[.659,.928,color],[.722,.812,crown],
        [.859,.492,color],[.902,.486,crown],[.97,.6,crown],[1,.6,brass],[1,.441,dark],[.86,.402,dark]]);
    }
    function jar(x,y,z,r,h,color,stamp){
      turn(x,y,z,r,h,[[0,.77,dark],[.11,.94,color],[.235,1,color],[.265,1,stamp],[.596,1,stamp],
        [.624,1,color],[.757,1,color],[.85,.724,color],[.884,.748,bronze],[.994,.811,brass],[1,0,brass]],8);
      box(x-r,y+.42*h,z,.005,.106*h,.85*r,color);
    }
    function book(x,y,z,c,w=.239,d=.169){
      box(x,y+.015,z,w,.026,d,c);box(x,y+.032,z,w*.977,.019,d*.953,ivory);
      box(x,y+.042,z,w,.007,d,c);box(x+w*.246,y+.046,z,w*.137,.004,d*.665,ivory);
    }
    const fruit=[0xbc3f24,0xeaa43b,0xd37729,0x94a148,0xdbbd56,0x8d292b];
    const fabrics=[0x72393f,0x2c5251,0xba6e45,0x396279,0x804c39,0xe4c29b];
    if(id===5){
      // Notebooks and writing utensils at the three rows of desks.
      for(const [row,x] of [-2.13,.034,2.134].entries())for(const [i,z] of [-3,-2.37,-1.23,-.6,.61,1.23,2.37,2.99].entries()){
        const c=fabrics[(i+row*3)%6];
        if((row+i)%4===0){
          box(x,.831,z,.23,.017,.331,ivory);box(x,.841,z,.236,.005,.006,linen);
          for(let k=-3;k<4;k++)for(const side of [-1,1])box(x+.024*k,.842,z+side*.081,.003,.002,.117,0x97a9b8);
        }else book(x,.823,z,c);
        box(x,.834,z+.176,.154,.014,.012,i%2?0x344a68:0xce8135);
        if((i+row)%3===1)box(x-.09,.849,z-.18,.172,.052,.067,0x204749);
      }
      for(let k=0;k<4;k++)book(4.01,.923+k*.047,-1.65,fabrics[k],.283,.211);
    }
    if(id===3){
      for(const side of [-1,1]){
        const z=side*2.81;
        box(5.29,1.56,z,.059,2.36,2.38,0x493426);
        for(let i=-6;i<=6;i++)box(5.24,1.555,z+i*.174,.057,2.287,.166,i%2?0x5b4031:0x684633);
        for(const y of [.44,1.27,2.63])box(5.153,y,z,.193,.084,2.384,0x774933);
        for(let j=-4;j<=4;j++){
          const zz=z+j*.232,u=1.76+(j*j%5)*.046;
          box(5.14,2.16,zz,.156,.031,.045,brass);
          // Chasing punches and narrow planishing hammers on walnut handles.
          turn(5.076,u-.235,zz,.039,.464,[[0,.78,bronze],[.04,1,linen],[.33,.91,bronze],[.94,.73,0x4e2e18],[1,.71,brass]],14);
          if((j+4)%3===1){
            box(5.08,u+.193,zz,.069,.085,.181,0x919496);
            box(5.08,u+.193,zz-.084,.076,.092,.035,0xd8d4cc);
          }else{
            turn(5.076,u+.226,zz,.021,.624-u*.084,[[0,.8,brass],[.1,1,silver],[.89,.91,silver],[1,.42,dark]],10);
          }
          const tint=[brass,silver,bronze][(j+5)%3];
          turn(5.106,.49,zz,.088,.223,[[0,1,dark],[.08,1,linen],[.09,.864,tint],[.91,.864,tint],[.92,1,linen],[1,1,bronze],[1,0,bronze]],20);
          for(const y of [.53,.59,.65])turn(5.106,y,zz,.079,.009,[[0,1,dark],[1,1,tint]],20);
        }
        box(5.17,.99,z,.123,.105,2.267,0x242e2e);
        for(let k=0;k<12;k++){
          const zz=z-1.02+.185*k;
          box(5.098,.995,zz,.03,.071,.143,bronze);
          box(5.076,.995,zz,.016,.019,.067,0x422c20);
        }
      }
      // Two bench vices and small chasing hammers sit either side of the task lamps.
      for(const side of [-1,1]){
        const z=side*2.247;
        box(1.324,.833,z,.189,.031,.213,dark);
        box(1.324,.887,z,.132,.092,.151,0x4f6063);
        for(const edge of [-1,1]){
          box(1.324+edge*.049,.953,z,.054,.067,.167,0x4e5454);
          box(1.324+edge*.049,.994,z,.054,.016,.175,silver);
        }
        box(1.198,.901,z,.174,.022,.022,silver);
        box(1.115,.901,z,.016,.017,.139,bronze);
        box(.791,.847,z,.034,.032,.257,0x90502f);
        box(.791,.854,z-side*.139,.143,.069,.054,0x404a51);
        box(.72,.854,z-side*.139,.016,.07,.055,silver);
        turn(1.281,.818,side*2.834,.082,.082,[[0,.945,dark],[.134,1,silver],[.765,1,brass],[1,1,silver],[1,0,silver]],12);
      }
    }
    if(id===4){
      // Groceries. The top row alternates tea packets with preserves and bottles.
      for(let j=-1;j<=1;j++){
        const z0=j*2.79;
        for(let row=0;row<4;row++){
          const y=.461+row*.58;
          for(let k=0;k<10;k++){
            const z=z0+(k-4.5)*.226,f=fruit[(row*2+Math.floor(k/3)+3*j+6)%6];
            if((j+row+4)%3===0){
              const h=.303+.063*seed(k,row);
              box(5.399,y+h*.5,z,.187,h,.176,f);
              box(5.3,y+h*.552,z,.011,.102,.158,ivory);
              box(5.291,y+h*.552,z,.01,.04,.081,0x524732);
              box(5.399,y+h,z,.182,.02,.176,0x67512d);
            }else if((j+row+4)%3===1){
              jar(5.39,y,z,.094,.272+.085*seed(row,k),f,ivory);
            }else{
              const c=k%4===0?0x73513c:0x465841;
              turn(5.39,y,z,.077,.413,[[0,.82,dark],[.09,1,c],[.185,1,linen],[.447,1,ivory],
                [.473,1,c],[.686,1,c],[.801,.423,c],[.94,.402,c],[.952,.423,brass],[1,.436,brass],[1,0,brass]],8);
            }
          }
        }
        for(let k=-1;k<=1;k++){
          const z=z0+.795*k,c=fruit[(j*3+k+8)%6];
          box(3.815,.957,z,.512,.082,.758,0x754a31);
          for(const side of [-1,1]){
            box(3.815+.25*side,1.048,z,.029,.113,.758,0xb48453);
            box(3.815,1.072,z+.367*side,.511,.181,.027,0x8b5835);
          }
          for(let a=0;a<13;a++){
            const x=3.684+a%3*.134,zz=z+(Math.floor(a/3)-1.63)*.124;
            turn(x,.971+(a>10?.063:0),zz,.064,.148,[[0,0,dark],[.214,.861,c],[.54,1,c],[.881,.802,c],[1,0,0x837442]],7);
          }
          box(3.541,1.085,z+.123,.012,.104,.184,ivory);
          box(3.531,1.085,z+.123,.007,.018,.119,0x61422f);
        }
      }
    }
    if(id===14||id===3){
      const studio=id===3;
      for(const side of studio?[-1,1]:[-1,0,1]){
        const z0=side*(studio?2.87:2.79);
        for(let j=0;j<4;j++)for(let i=0;i<5;i++){
          const z=z0+(i-2)*.453,y=.46+j*.58,c=fabrics[(i+side+2*j+7)%6];
          if(!studio&&(j+side+i)%3===1){
            // Woven cloth stacks with alternating selvage.
            for(let k=0;k<4;k++){
              box(5.39,y+.041+k*.079,z,.281,.074,.377,fabrics[(i+k+3)%6]);
              box(5.245,y+.039+k*.079,z,.007,.013,.361,ivory);
            }
          }else if(studio&&(j+i)%2===0){
            // Wood and metal spools of wire.
            box(5.36,y+.046,z,.24,.091,.38,0x533727);
            for(const t of [-.089,.089])turn(5.36,y+.094,z+t,.072,.158,
              [[0,1,0x71442a],[.13,1,0x71442a],[.158,.82,brass],[.821,.82,i%2?bronze:silver],[.866,1,bronze],[1,1,bronze],[1,0,dark]]);
          }else{
            const h=.259+.167*seed(i,j+14);
            pot(5.375,y,z,.119+.035*seed(j,i),h,studio?(i%2?silver:bronze):c,studio?dark:ivory);
          }
        }
        if(!studio){
          // Drape indigo behind the case, with individual pedestals for the craftwork.
          box(3.412,.431,z0,.038,.735,2.481,0x224642);
          for(const level of [.117,.758])box(3.391,level,z0,.018,.026,2.383,brass);
          for(const t of [-1,0,1]){
            const z=z0+t*.753,k=side*3+t+4;
            box(3.84,.964,z,.486,.091,.51,0x442c23);
            box(3.84,1.018,z,.414,.021,.437,brass);
            if(k%2)pot(3.84,1.03,z,.172,.358+.169*seed(k,5),fabrics[(k+3)%6],ivory);
            else{
              turn(3.84,1.029,z,.183,.343,[[0,.59,brass],[.12,.676,brass],[.15,.28,dark],
                  [.341,.23,silver],[.483,.391,silver],[.541,.611,silver],[.68,.83,bronze],[.94,1,silver],[1,1,brass],[1,.876,dark],[.734,.704,0x61615b]]);
            }
          }
        }
      }
    }
    if(id===6){
      for(let side=-1;side<=1;side++){
        const z=side*2.79;
        // A dark felt case with pinstripes and a brass frame.
        box(3.86,.936,z,.725,.037,2.47,0x1f3938);
        for(const h of [.985,1.496])for(const x of [3.52,4.177])box(x,h,z,.031,.033,2.434,brass);
        for(const dz of [-1.2,-.602,0,.602,1.2]){
          for(const x of [3.52,4.177])box(x,1.241,z+dz,.028,.516,.029,bronze);
          box(3.849,1.493,z+dz,.661,.022,.022,brass);
        }
        for(const d of [-.908,-.286,.286,.908]){
          box(3.584,.991,z+d,.027,.099,.225,ivory);
          box(3.563,.991,z+d,.006,.012,.131,dark);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Uint8BufferAttribute(tints,3,true));geo.setIndex(faces);
    const props=new T.Mesh(geo,matte);
    props.castShadow=props.receiveShadow=true;
    room.add(props);release.push(geo);
  }
  function interior(T,room,id,geo){
    detailRoom(geo,id);
    room.children[0].material=indoorMaterial();
    const release=[];
    stockRoom(room,id,release);
    if(typeof document!=='undefined')roomAccents(room,id,release);
    return ()=>{for(const resource of release)resource.dispose()};
  }
  function roomAccents(room,id,release){
    function art(w,h,x,y,z,metres,paint){
      const paper=document.createElement('canvas');
      paper.width=w;paper.height=h;
      const a=paper.getContext('2d');
      a.textAlign='center';a.textBaseline='middle';paint(a,w,h);
      const map=new T.CanvasTexture(paper);map.anisotropy=4;
      const m=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false});
      const geometry=new T.PlaneGeometry(metres,metres*h/w);
      const o=new T.Mesh(geometry,m);o.rotation.y=-Math.PI/2;o.position.set(x,y,z);
      room.add(o);release.push(geometry,m,map);
    }
    function flower(a,x,y,r,gold,blue){
      a.save();a.translate(x,y);
      for(let j=0;j<12;j++){
        a.rotate(Math.PI/6);
        a.beginPath();a.moveTo(0,0);
        a.bezierCurveTo(-r*.18,r*.36,-r*.167,r*.67,0,r*.89);
        a.bezierCurveTo(r*.167,r*.66,r*.18,r*.33,0,0);
        a.fillStyle=blue;a.fill();a.strokeStyle=gold;a.lineWidth=r*.03;a.stroke();
      }
      a.fillStyle=gold;a.beginPath();a.arc(0,0,r*.136,0,2*Math.PI);a.fill();a.restore();
    }
    const blue='#163337',gold='#d2a669';
    if(id===5){
      art(1280,556,5.708,2.14,0,5.02,(a,w,h)=>{
        a.fillStyle='#624431';a.fillRect(0,0,w,h);
        a.fillStyle='#a88864';a.fillRect(6,6,w-12,h-12);
        a.fillStyle='#203f36';a.fillRect(20,20,w-40,h-40);
        for(let i=0;i<1380;i++){
          a.fillStyle='rgba(207,220,203,.021)';
          a.fillRect(21+seed(i,1)*(w-186),21+seed(i,2)*(h-47),22+seed(i,3)*107,2);
        }
        a.fillStyle='#edeade';a.font='italic 62px Georgia,serif';
        a.fillText('Кубачинский орнамент',w/2,104);
        a.font='italic 41px Georgia,serif';a.fillText('Ритм',299,199);a.fillText('Симметрия',950,199);
        a.lineWidth=3;a.strokeStyle='#d6dfce';
        a.beginPath();a.moveTo(632,168);a.lineTo(632,467);a.stroke();
        for(let i=0;i<5;i++){
          flower(a,134+86*i,355,44,i%2?'#dfbe78':'#dedfd1','#416254');
          a.beginPath();a.arc(138+i*86,355,40,Math.PI*(i%2),Math.PI*(1+i%2));a.stroke();
        }
        flower(a,950,352,125,'#e6dcc4','#365345');
        a.beginPath();a.arc(950,352,118,0,Math.PI*2);a.stroke();
        a.setLineDash([12,7]);a.beginPath();a.moveTo(950,225);a.lineTo(950,481);a.stroke();
        a.fillRect(1077,526,81,9);
      });
    }
    if(id===8){
      art(1344,504,5.839,2.055,0,6.4,(a,w)=>{
        const grad=a.createLinearGradient(0,0,0,480);
        grad.addColorStop(0,'#343435');grad.addColorStop(.55,'#173940');grad.addColorStop(1,'#122729');
        a.fillStyle=grad;a.fillRect(0,0,w,504);
        a.lineWidth=5;a.strokeStyle=gold;a.strokeRect(9,9,w-18,486);
        a.lineWidth=1.7;a.strokeRect(16,16,w-32,472);
        for(let i=0;i<7;i++){
          const px=168+168*i;
          const gilt=a.createLinearGradient(px-52,40,px+52,148);
          gilt.addColorStop(0,'#ae7142');gilt.addColorStop(.48,'#fff0ac');gilt.addColorStop(1,'#96633b');
          a.fillStyle=gilt;a.beginPath();a.arc(px,102,57,0,Math.PI*2);a.fill();
          a.fillStyle=blue;a.beginPath();a.arc(px,102,51,0,Math.PI*2);a.fill();
          flower(a,px,102,53,gilt,i%2?'#7a5437':'#54757b');
        }
        a.fillStyle='#f2d0a0';a.font='42px Georgia,serif';a.fillText('О Т Е Л Ь',w/2,213);
        a.font='bold 119px Georgia,serif';a.fillText('К у б а ч и',w/2,325);
        a.strokeStyle=gold;a.beginPath();a.moveTo(236,425);a.lineTo(1108,425);a.stroke();
        flower(a,w/2,425,34,gold,blue);
      });
      art(1024,192,2.98,.485,0,3.87,(a,w,h)=>{
        a.strokeStyle='#b48052';a.lineWidth=4;a.strokeRect(4,4,w-8,h-8);
        for(const x of [158,459,765]){
          a.strokeRect(x-132,18,263,156);
        }
        for(const x of [156,460,766])flower(a,x,96,50,gold,'#55342c');
      });
      for(const side of [-1,1])art(384,192,3.311,1.22,1.2*side,.703,(a,w,h)=>{
        a.fillStyle=blue;a.fillRect(0,0,w,h);a.fillStyle='#dcb589';a.font='bold 54px Georgia,serif';a.fillText('Кубачи',w/2,98);
      });
    }
    if(id===10)art(1024,220,5.898,3.22,0,3.37,(a,w)=>{
      window.markharaiSignCanvas({canvas:a.canvas,width:w});
    });
    const titles={3:'ЮВЕЛИРНАЯ МАСТЕРСКАЯ',4:'ПРОДУКТЫ',6:'КУБАЧИНСКИЙ ХУДОЖЕСТВЕННЫЙ КОМБИНАТ',14:'ЛАВКА'};
    if(titles[id]){
      art(1280,135,id===3?5.828:5.734,id===3?3.579:3.172,0,id===6?5.7:id===3?3.68:2.91,(a,w,h)=>{
        a.fillStyle='#412d26';a.fillRect(0,0,w,h);a.strokeStyle=gold;a.lineWidth=4;a.strokeRect(8,8,w-16,h-16);
        a.fillStyle='#f3d4a4';a.font='bold '+(id===6?42:62)+'px Georgia,serif';a.fillText(titles[id],w/2,h*.53,w-224);
        for(const x of [65,w-65])flower(a,x,h/2,40,gold,blue);
      });
    }
    if(id===9||id===16){
      art(512,768,5.68,1.549,0,2.074,(a,w,h)=>{
        a.fillStyle='#1b4b46';a.fillRect(0,0,w,h);
        for(const i of [16,29,72,77]){
          a.lineWidth=i===72?7:3;a.strokeStyle=gold;
          a.beginPath();a.moveTo(i,h);a.lineTo(i,310);
          a.quadraticCurveTo(i,161+i*.4,w/2,i);a.quadraticCurveTo(w-i,161+i*.4,w-i,310);a.lineTo(w-i,h);a.stroke();
        }
        for(let j=0;j<8;j++)for(const x of [49,w-49])flower(a,x,318+59*j,22,gold,blue);
        for(const x of [157,355]){
          flower(a,x,316,79,gold,blue);
          flower(a,x,316,45,'#e4d8ad','#397168');
          for(let j=0;j<5;j++)flower(a,x,435+j*68,31,gold,blue);
        }
      });
    }
  }
  return {woven,localGrove,weatherSurface,stairOpen,mats,get market(){return market},decorate,update,plantMaterial,party,yardRoutes,ridge,interior,landmark,dressed,blocksTree,rockSurface,tyreRise,paved,underRoof,windTime:clock,prepareRidge,prepareTile,relief};
};
