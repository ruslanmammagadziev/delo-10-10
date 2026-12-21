// Materials, survey masks, building returns and vegetation for the mobile renderer.
// Stay in the authored vertex-color space. Surface details are deviations about 50% grey.
window.KubachiLandscape=function(T,scene,matte,loader){
  const base='highland/scape/',files=new Map(),clock={value:0},dusk={value:0},hourOfDay={value:10};
  function tex(name,fallback=[128,128,128,255]){
    if(files.has(name))return files.get(name);
    const flat=new T.DataTexture(Uint8Array.from(fallback),1,1,T.RGBAFormat);
    flat.needsUpdate=true;
    const u={value:flat};files.set(name,u);
    loader.load(base+name+'.webp?v=14',t=>{
      if(name!=='quarter')t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=name==='patch'?1:4;
      if(['Leaf','Weed','Blade','quarter'].includes(name))t.flipY=false;
      u.value=t;flat.dispose();
    },undefined,()=>console.warn('Missing district texture',name));
    return u;
  }
  const pair=n=>[tex(n),tex(n+'-detail',[128,128,255,255])];
  const grain=tex('patch'),survey=tex('quarter',[0,0,0,255]);
  const road=pair('grit'),rock=pair('slate'),blocks=pair('limestone'),earth=pair('bank'),wood=pair('timber');
  const project=`
    varying vec3 scapeV,scapeN,scapeLocal;
    uniform sampler2D grainA,quarterA,stoneA,stoneN,finishA,finishN;
    uniform sampler2D ledgeA;
    uniform float scapeTime;
    float jitter(vec2 p){
      vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    uniform float dusk,hourOfDay;
    // Align curtains, highlights and household lighting with the exported façade bays.
    // The glass reflects the sky while the curtains sit behind it and shift with the view.
    vec3 pane(vec2 st,vec3 ray,vec3 n,vec3 col,inout vec3 source){
      vec3 ref=reflect(ray,n);
      float fres=pow(1.-clamp(abs(dot(n,ray)),.0,1.),3.);
      vec3 P=scapeV;
      bool hotel=abs(P.x+1571.)<20.1&&abs(P.z-164.48)<.071;
      bool school=abs(P.x+186.)<25.&&abs(P.z-29.)<20.&&P.y>17.6&&P.y<22.91;
      vec2 panel=vec2(fract(st.x/1.46+.124),fract(-st.y/1.93+.06));
      vec2 bay=floor(vec2(st.x*.37,-st.y*.33));
      float curtainScale=1.;
      if(hotel){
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
      vec3 reflected=mix(room,skyColor,.318+.338*fres);
      reflected+=vec3(.069,.094,.12)*fres;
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
    vec3 eyeRay=normalize(P-cameraPosition);
    vec2 uv=P.xz;
    float level=length(cameraPosition-P);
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
    float grassy=smoothstep(-.055,.037,green+.068*patchA.g+.046*patchB.y);
    grassy*=1.-.97*surveyMask.b;
    float oldSlope=smoothstep(.12,.42,1.-absN.y+.123*patchA.g);
    float gmask=grassy;
    vec2 laneUV=P.xz;
    vec2 a=laneUV*.43+patchA.r*.024;
    vec2 b=laneUV*.213+patchA.r*.04;
    vec3 grit=texture2D(stoneA,a).rgb;
    vec3 scrub=texture2D(finishA,b).rgb;
    vec3 gritN=texture2D(stoneN,a).rgb;
    vec3 scrubN=texture2D(finishN,b).rgb;
    float wear=surveyMask.r*(.8+.4*patchB.g);
    float sandy=smoothstep(.20,.68,patchA.x*1.4+patchA.g*.9+oldSlope*.6);
    float greenTint=grassy*(1.-.68*sandy);
    vec3 chalk=mix(srcTone,vec3(.68,.583,.458),.55);
    vec3 pathTint=chalk*vec3(.985,.993,1.034)*(1.-.235*wear);
    vec3 grassTint=mix(vec3(.445,.377,.273),vec3(.34,.39,.195),greenTint);
    grassTint=mix(grassTint,vec3(.442,.414,.365),oldSlope*.9);
    float breakup=clamp(.04+patchA.g*.84+patchB.r*.37+grassy*.79+oldSlope*.49,0.,1.);
    vec3 detailCol=mix(grit,scrub,breakup);
    vec3 detailN=mix(gritN,scrubN,breakup);
    tone=mix(pathTint,grassTint,gmask);
    tone*=clamp(.21+1.57*detailCol,.36,1.46)*(.85+.15*detailN.z);
    tone*=1.+patchA.r*.34+patchA.y*.18+patchB.y*.17+patchB.z*.085;
    tone*=1.-.38*surveyMask.g;
    bumpXY=(detailN.xy-.5)*1.11;
    if(dusk>.03){
      float toPost=min(length(P.xz-vec2(-18.661,18.968)),length(P.xz-vec2(-3.276,26.381)));
      float arc=1.-smoothstep(.12,3.83,toPost+patchB.g*.21);
      lamp+=vec3(.239,.135,.048)*(dusk*arc)*(.6+.79*grit.r);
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
      tone=mix(tone,pane(uv,eyeRay,N,srcTone,lamp),windowPane*.91);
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
    vec3 plaster=srcTone*clamp(.655+.53*texture2D(stoneA,uv*.294).rgb,.68,1.095);
    plaster*=1.+.088*patchA.x+.072*patchB.g;
    tone=mix(plaster,zinc,roof);
    if(glassMask>.012){
      vec3 glass=pane(uv,eyeRay,N,vec3(.1,.13,.145),lamp);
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
  const plaza=`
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
    vec3 dust=texture2D(finishA,uv*.53).rgb;
    vec3 dustN=texture2D(finishN,uv*.53).rgb;
    float bed=smoothstep(.73,.955,absN.y);
    vec3 detail=mix(block,dust,bed),surfaceN=mix(crag,dustN,bed);
    float fade=smoothstep(.19,.394,srcTone.r)*.885;
    tone=srcTone*(.964+.19*patchA.g+.10*patchB.g);
    tone*=mix(vec3(1.),clamp(.40+1.17*detail,.42,1.37)*(.84+.16*surfaceN.z),fade);
    if(paneMask>.022&&faceUp<.14){
      tone=mix(tone,pane(uv,eyeRay,N,srcTone,lamp),paneMask*.86);
      lamp*=paneMask*.709;
    }
    float courtyard=step(P.y,1.1)*step(length(P.xz-vec2(-12.,16.)),24.);
    float ascent=step(length(P.xz-vec2(52.,46.)),59.)*step(P.y,-.09);
    float lane=max(courtyard*.76,ascent*.7);
    float bankTint=smoothstep(.013,.076,srcTone.g-srcTone.r);
    vec3 clay=vec3(.597,.493,.383)*(.26+1.47*dust)*(1.+.17*patchA.r+.072*patchB.g);
    tone=mix(tone,clay,bed*lane*(1.-bankTint));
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
    vec3 grit=texture2D(stoneA,court*.51).rgb;
    vec3 gritN=texture2D(stoneN,court*.51).rgb;
    float ring=smoothstep(2.8,5.5,length(court)+.45*patchA.y);
    float edge=1.-.32*ring-.08*smoothstep(1.93,2.88,length(court));
    vec3 pathTint=mix(srcTone,vec3(.644,.554,.435),.71);
    vec3 dust=pathTint*(.24+grit*1.51)*(.94+.06*gritN.z);
    dust*=edge+.22*patchA.r+.106*patchA.g+.109*patchB.g;
    tone=mix(tone,dust,floorMask);
    bumpXY=(gritN.xy-.5)*.84*floorMask;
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
    if(scapeLocal.y>2.65&&absN.y<.45){
      tone*=.41+1.155*texture2D(finishA,uv*.318).rgb;
      bumpXY=(texture2D(finishN,uv*.318).xy-.5)*.75;
    }
  `;
  function material(label,code,main,second=main){
    const mat=matte.clone();
    mat.customProgramCacheKey=()=>label+'-scape14';
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{grainA:grain,quarterA:survey,stoneA:main[0],stoneN:main[1],finishA:second[0],finishN:second[1],ledgeA:rock[0],scapeTime:clock,dusk,hourOfDay});
      shader.vertexShader='varying vec3 scapeV,scapeN,scapeLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          scapeV=(modelMatrix*vec4(position,1.)).xyz;scapeN=normal;scapeLocal=position;
      `);
      shader.fragmentShader=project+shader.fragmentShader.replace('#include <color_fragment>',start+code+`
        diffuseColor.rgb=clamp(tone,vec3(.017),vec3(1.03));
        totalEmissiveRadiance+=lamp;
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal *= faceDirection;
        vec3 sideV=faceUp<.7?vec3(0.,-1.,0.):vec3(0.,0.,1.);
        normal=normalize(normal+mat3(viewMatrix)*(sideU*bumpXY.x-sideV*bumpXY.y));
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
  const party=material('reception',reception,road,blocks);
  // Keep the survey heights and silhouette. The nearest 450m are covered by the streamed
  // terrain; on the distant DEM, switch to weathered scree, wooded ravines, and aerial haze.
  const ridge=matte.clone();ridge.fog=false;
  ridge.customProgramCacheKey=()=>'highland-ranges';
  ridge.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{hillMask:grain,hillBank:earth[0],hillSlate:rock[0],haze:{value:scene.fog?.color||new T.Color(.84,.883,.908)}});
    const vars='varying vec3 peak,peakN;\n';
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      peak=position;peakN=normal;
    `);
    s.fragmentShader=vars+'uniform vec3 haze;uniform sampler2D hillMask,hillBank,hillSlate;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      float rangeM=length(vViewPosition);
      if(rangeM<450.)discard;
      vec3 slopeN=normalize(peakN);
      vec2 side=peak.xz*.894+peak.zx*vec2(.445,-.445);
      vec3 outcrop=texture2D(hillMask,side/3500.).rgb-.5;
      vec3 hummock=texture2D(hillMask,side/533.+outcrop.gb*.021).rgb-.5;
      float steep=1.-abs(slopeN.y);
      float ledges=smoothstep(.124,.367,steep+.211*outcrop.g+.351*hummock.r);
      float understory=smoothstep(-.112,.168,outcrop.r*.81+outcrop.g*.53+hummock.g*.38-.00036*peak.y);
      vec3 dry=vec3(.493,.441,.323);
      vec3 copse=vec3(.177,.242,.159);
      vec3 soil=mix(dry,copse,understory);
      vec3 original=diffuseColor.rgb;
      soil=mix(soil,original,.29);
      soil=mix(soil,vec3(.514,.481,.442),ledges);
      vec3 scrub=texture2D(hillBank,side/117.+outcrop.gg*.15).rgb;
      vec3 slab=texture2D(hillSlate,vec2(side.x+side.y,peak.y)*vec2(.0043,.0122)).rgb;
      vec3 stratum=mix(scrub,slab,ledges);
      float fleck=outcrop.r*.17+hummock.y*.26+hummock.z*.19;
      diffuseColor.rgb=soil*(.397+stratum*1.18+fleck);
    `)
    .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;')
    .replace('#include <dithering_fragment>',`
      #include <dithering_fragment>
      float floorMist=.115*(1.-smoothstep(-360.,175.,peak.y));
      float scattered=1.-exp(-rangeM*.000147);
      float density=clamp(.17+.75*scattered+floorMist,.16,.935);
      vec3 air=haze*mix(vec3(.846,.925,1.018),vec3(1.),scattered);
      gl_FragColor.rgb=mix(gl_FragColor.rgb*vec3(.79,.899,1.015),air,density);
    `);
  };
  // The mobile geometry pack keeps position, normal, and tint but strips glTF UVs.
  // Restore the authored cutouts. A shrub uses 3 tiers of sprays, not its 27k-triangle source.
  const bark=tex('bark',[103,78,58,255]),leaves=tex('Leaf',[93,121,39,255]);
  const herb=tex('Weed',[94,111,43,255]),blade=tex('Blade',[112,125,53,255]);
  const uvSets=new Map([1,3,4].map(i=>[i,fetch(base+'p'+i+'.bin?v=14')
    .then(r=>r.ok?r.arrayBuffer():null).then(buf=>buf?Float32Array.from(new Int16Array(buf),n=>n/31000):null).catch(()=>null)]));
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
  function plantMaterial(id,geo,planted=false){
    if(id>4)return matte;
    if(id===2)geo.copy(sprays());
    else{
      const count=geo.attributes.position.count;
      const uv=new Float32Array(count*2);
      if(id===1){
        uv.fill(-1,0,2*(count-3200));
        for(let i=count-3200;i<count;i+=4)uv.set([0,1,.438,1,.438,0,0,0],i*2);
      }else for(let i=0;i<count;i++){uv[2*i]=(i%4<2?.14:.58);uv[2*i+1]=i%2?.6:.24}
      geo.setAttribute('foliageUV',new T.BufferAttribute(uv,2));
      uvSets.get(id).then(data=>{
        if(data?.length!==uv.length)return;
        uv.set(data);geo.attributes.foliageUV.needsUpdate=true;
      });
    }
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaToCoverage:true});
    mat.customProgramCacheKey=()=>'verge'+id+(planted?'fixed':'');
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{foliageMap:id===3?blade:id===4?herb:leaves,trunkMap:bark,windTime:clock});
      const vars='varying vec2 leafUV; varying vec3 relativeV; varying float treelight;\n';
      s.vertexShader=vars+'attribute vec2 foliageUV;uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        leafUV=foliageUV;relativeV=position;
        vec3 treeBase=instanceMatrix[3].xyz;
        float moment=sin(1.1*windTime+treeBase.x*.6+treeBase.z*.56+position.y*1.76);
        transformed.x+=.021*moment*max(0.,position.y);
        transformed.z+=.011*moment*max(0.,position.y);
        ${id===1||planted?'':`
        vec2 d=treeBase.xz-vec2(-13.5,23.3);
        float f=dot(d,vec2(-.438371,.898794)),h=dot(d,vec2(-.898794,-.438371));
        if((abs(f+8.3)<11.3&&abs(h-.55)<11.12)||
          (abs(treeBase.x+1571.)<32.&&abs(treeBase.z-141.)<28.)||
          (abs(treeBase.x+190.)<34.&&abs(treeBase.z-30.)<46.))transformed=vec3(0.);
        `}
        treelight=.78+.29*smoothstep(0.,${id===1?'4.':'.95'},position.y)+.05*cos(treeBase.x*.92+treeBase.z*.4);
      `);
      s.fragmentShader=vars+'uniform sampler2D foliageMap,trunkMap;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        vec4 leafColor=texture2D(foliageMap,leafUV);
        if(leafUV.x<-.01){
          diffuseColor.rgb=texture2D(trunkMap,relativeV.xy*vec2(.9,.42)+relativeV.z*.37).rgb*vec3(.76,.71,.61);
        }else{
          if(leafColor.a<.29)discard;
          diffuseColor.rgb=clamp(leafColor.rgb*vec3(1.11,1.04,.83),vec3(.068),vec3(.71))*treelight;
          totalEmissiveRadiance=diffuseColor.rgb*.132;
          diffuseColor.a=smoothstep(.29,.73,leafColor.a);
        }
      `);
    };
    return mat;
  }
  // Static, indexed terrain buckets for ground cover. Refill a bounded pool every 4 m.
  // The blades use barycentric positions and tint from each rendered terrain triangle.
  const beds=new Map();
  function rememberBed(g,geo,x,z){
    const pos=geo.attributes.position.array,col=geo.attributes.color.array,idx=geo.index.array;
    const lookup=new Map();
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      if(col[a+1]-col[a]<3||col[b+1]-col[b]<3||col[c+1]-col[c]<3)continue;
      const dx=pos[b]-pos[a],dz=pos[b+2]-pos[a+2],ex=pos[c]-pos[a],ez=pos[c+2]-pos[a+2];
      const area=Math.abs(dx*ez-dz*ex)*.5;
      if(area<.1||area>7.)continue;
      const code=Math.floor((pos[a]+x)*.125)*1024+Math.floor((pos[a+2]+z)*.125);
      let bucket=lookup.get(code);if(!bucket)lookup.set(code,bucket=[]);
      bucket.push(i);
    }
    beds.set(g,{pos,col,idx,lookup,x,z});
  }
  const blades=(()=>{
    const geometry=new T.BufferGeometry(),arr=[],colors=[],idx=[];
    for(let i=0;i<10;i++){
      const n=i*4,a=i*2.4,s=Math.sin(a),c=Math.cos(a);
      const h=(.052+.093*seed(i,89)),x=.18*c,z=.18*s,w=.0038+.004*seed(i,51);
      arr.push(x-s*w,-.025,z+c*w,x+s*w,-.025,z-c*w,x+c*h*.22+s*w*.58,h*.57,z+s*h*.22-c*w*.58,x+c*h*.66,h,z+s*h*.66);
      colors.push(.36,.42,.2,.36,.42,.2,.93,1.,.68,1.05,1.,.81);
      idx.push(n,n+1,n+2,n,n+2,n+3);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(arr,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(idx);
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=s=>{
      s.uniforms.windTime=clock;
      s.vertexShader='uniform float windTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 tuft=instanceMatrix[3].xyz;
        float breeze=sin(windTime*1.54+tuft.x*.7+tuft.z*.44);
        transformed.x+=position.y*.18*breeze;
      `);
    };
    const field=new T.InstancedMesh(geometry,mat,1870);field.count=0;field.frustumCulled=false;scene.add(field);return field;
  })();
  let nextX=1e5,nextZ=1e5,wasDark=false;
  const bladeTransform=new T.Object3D(),bladeColor=new T.Color();
  // Keep the authored square, school and hotel forecourts clear of procedural cover.
  function paved(x,z){
    if(x<-1500){
      const u=x+1572,v=z-146.5;
      return Math.abs(u)<27&&Math.abs(v)<20&&(u*u+v*v<33||Math.abs(v+17.7)<.45||
        Math.abs(v)<1.45||(Math.abs(u)<1.45&&v>-18.15&&v<5.7)||v>16.1||
        (Math.abs(Math.abs(u)-15)<3.7&&(Math.abs(v+6)<1.47||Math.abs(v-8)<1.47)));
    }
    if(x<-140)return Math.abs(x+190)<35&&Math.abs(z-30)<47;
    if(x>90)return Math.abs(x-105)<5.8&&Math.abs(z-99)<12;
    if((x+62)**2+(z-34)**2<110)return true;
    const d=x+13.5,e=z-23.3;
    return Math.abs(-.438371*d+.898794*e+8.3)<11.32&&Math.abs(-.898794*d-.438371*e-.55)<11.12;
  }
  function fill(x,z,dark){
    let count=0;
    for(const [g,{pos,col,idx,lookup,x:ox,z:oz}] of beds){
      if(!g.parent){beds.delete(g);continue}
      if(Math.abs(x-ox)>184||Math.abs(z-oz)>184)continue;
      for(let i=Math.floor(x/8)-3;i<=Math.floor(x/8)+3;i++)
      for(let j=Math.floor(z/8)-3;j<=Math.floor(z/8)+3;j++){
        const group=lookup.get(i*1024+j);if(!group)continue;
        for(const k of group){
          const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
          const L=pos[a]+ox,M=pos[a+2]+oz,ds=(L-x)**2+(M-z)**2;
          if(ds>552)continue;
          const avg=seed(Math.floor(L*1.17),Math.floor(M*1.17));
          if(avg<.28)continue;
          const density=ds>190?1:ds>61?2:4;
          for(let slot=0;slot<density&&count<blades.instanceMatrix.count;slot++){
            let u=seed(k+71,slot*37),v=seed(1203+k,821+slot);
            if(u+v>1){u=1-u;v=1-v}
            const w=1-u-v;
            const px=L+(pos[b]-pos[a])*u+(pos[c]-pos[a])*v,pz=M+(pos[b+2]-pos[a+2])*u+(pos[c+2]-pos[a+2])*v;
            if(paved(px,pz))continue;
            const y=pos[a+1]*w+pos[b+1]*u+pos[c+1]*v;
            const s=(.48+.55*avg)*(.54+.67*seed(k-73,slot+282));
            bladeTransform.position.set(px,y,pz);bladeTransform.rotation.y=31*seed(k+24,slot-37);
            const cut=Math.abs(px+1571)<32&&Math.abs(pz-144)<27;
            bladeTransform.scale.set(1.28*s,cut?s*.42:s,1.28*s);bladeTransform.updateMatrix();
            blades.setMatrixAt(count,bladeTransform.matrix);
            const sun=(dark?.69:1)*(.74+.48*seed(17+k,slot-75));
            bladeColor.setRGB((.31+.15*avg)*sun,(.33+.17*avg)*sun,(.18+.13*avg)*sun);
            blades.setColorAt(count++,bladeColor);
          }
        }
      }
    }
    blades.count=count;blades.instanceMatrix.needsUpdate=true;
    if(blades.instanceColor)blades.instanceColor.needsUpdate=true;
  }
  // Fill only long blank returns of residential shells. Surveyed openings and
  // their surrounds are detected from the original façade panels and preserved.
  function returns(g,ox,oz){
    const shell=g.children.find(o=>o.material===mats[1]);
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
  function garden(g,ox,oz,school){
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
      hem(-9.601,19.46,9.601,19.46);
      for(const side of [-1,1]){
        hem(9.6*side,19.46,9.6*side,4.53);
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
  function decorate(g,x,z){
    if(z===50&&(x===-250||x===-1450))plaque(g,x,z,x===-250);
    if(z===50&&x===-1450)fountain(g,x,z);
    const land=g.children.find(o=>o.material===mats[4]);
    if(land)rememberBed(g,land.geometry,x,z);
    returns(g,x,z);
    if(z===50&&(x===-250||x===-1450))garden(g,x,z,x===-250);
    nextX=1e5;
  }
  function update(p,dt,t){
    clock.value=(clock.value+dt)%8192;
    hourOfDay.value=Number.isFinite(p.hour)?p.hour:10;
    dusk.value=1-Math.max(0,Math.min(1,1.6*Math.sin((hourOfDay.value-6)*Math.PI/13)));
    const dark=p.hour<7||p.hour>18;
    blades.visible=!p.inside;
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
        vec3 incidence=normalize(P+vec3(0.,-500.,0.)-cameraPosition);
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
    if(![3,4,5,6,14].includes(id))return;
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
  return {mats,decorate,update,plantMaterial,party,ridge,interior};
};
