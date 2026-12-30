// Shift-only equipment. No changes to the saved paint, race kit or garage.
// X, actual roof crown and stripe centre (metres) on the twelve shipped shells.
window.KubachiWorkCar=(()=>{
  const mounts=[
    [-.12,1.435,.716],[-.28,1.402,.72],[-.27,1.420,.747],[-.21,1.639,.79],
    [-.34,1.427,.79],[-.23,1.952,.948],[-.38,1.680,.826],[-.20,2.015,.975],
    [.82,2.262,1.02],[-.21,1.376,.75],[-.36,1.426,.785],[-.425,1.263,.66]
  ];
  // 0 personal, 1 available, 2 booked, 3 roadside mechanic.
  // Only the body-paint branch calls this, so no overlays on glass or lamps.
  const glsl=`
    uniform vec4 workCar;
    vec3 dutyPaint(vec3 base, vec3 p, float panel){
      if(workCar.x<.5)return base;
      bool cab=workCar.x<2.5;
      vec3 ink=vec3(.008,.013,.021);
      vec3 amber=vec3(1.,.709,.012);
      vec3 ivory=vec3(.96,.946,.84);
      vec3 coat=cab?amber:vec3(.012,.16,.179);
      float y=p.y-workCar.y;
      float side=smoothstep(workCar.z-.07,workCar.z,abs(p.z));
      float back=smoothstep(workCar.w-.13,workCar.w,-p.x);
      float pos=(side>.5?p.x:p.z);
      float d=abs(y);
      float aa=clamp(fwidth(y),.001,.03);
      float ribbon=max(side,back)*(1.-smoothstep(.091-aa,.091+aa,d));
      float stripe=max(side,back)*(1.-smoothstep(.006,.006+aa,abs(d-.112)));
      if(cab){
        // Two rows with derivative filtering down to a narrow dark band at range.
        vec2 grid=vec2(pos,y)/.085;
        vec2 feather=clamp(fwidth(grid),.018,1.);
        vec2 cells=clamp((abs(fract(grid*.5)-.5)-.25)*2./feather,-.5,.5);
        float check=.5-2.*cells.x*cells.y;
        coat=mix(coat,ink,stripe);
        coat=mix(coat,mix(ink,ivory,check),ribbon);
      }else{
        float slash=smoothstep(.46,.54,fract((pos+y*.72)*5.));
        coat=mix(coat,amber,stripe);
        coat=mix(coat,mix(ivory,amber,slash*step(.84,abs(pos))),ribbon);
      }
      return mix(base,coat,panel);
    }`;
  // One shared mesh geometry and at most three small atlases per scene.
  let geometry;
  const materials=[];
  function board(T){
    const positions=[],uv=[],indices=[];
    function face(a,b,c,d,u=.012,v=.08,w=.012,h=.08){
      const i=positions.length/3;
      positions.push(...a,...b,...c,...d);
      uv.push(u,v,w,v,w,h,u,h);indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function tier(y,h,x,z,X,Z,lit){
      const a=[x,y,z],b=[x,y,-z],c=[-x,y,-z],d=[-x,y,z];
      const e=[X,h,Z],f=[X,h,-Z],g=[-X,h,-Z],k=[-X,h,Z];
      const banner=lit?[.006,.264,.994,.992]:[];
      face(a,b,f,e,...banner);face(c,d,k,g,...banner);
      const end=lit?[.26,.02,.50,.23]:[];
      face(d,a,e,k,...end);face(b,c,g,f,...end);
      face(e,f,g,k,...(lit?[.56,.05,.94,.21]:[]));face(d,c,b,a);
    }
    tier(-.026,.018,.135,.301,.128,.294,false);
    tier(.018,.044,.12,.33,.117,.33,false);
    tier(.044,.206,.114,.323,.071,.279,true);
    tier(.206,.215,.071,.279,.065,.272,false);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  function material(T,mode){
    const mechanic=mode===3,free=mode===1;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
    const g=canvas.getContext('2d'),ink='#101821';
    g.fillStyle=ink;g.fillRect(0,0,512,192);
    const grad=g.createLinearGradient(0,0,0,140);
    grad.addColorStop(0,mechanic?'#ff9839':free?'#fff0a0':'#eaa345');
    grad.addColorStop(1,mechanic?'#ef630e':free?'#ffb308':'#b7600e');
    g.fillStyle=grad;g.fillRect(0,0,512,142);g.fillRect(128,145,384,47);
    g.fillStyle=ink;g.font='900 94px Arial';g.textAlign='center';g.textBaseline='middle';
    g.fillText(mechanic?'СЕРВИС':'ТАКСИ',256,76,mechanic?370:312);
    for(const x of [12,428]){
      if(mechanic){
        for(let i=0;i<3;i++)g.fillRect(x+18,38+i*28,38,12);
      }else for(let i=0;i<3;i++)for(let j=0;j<3;j++)if((i+j)%2===0)g.fillRect(x+i*24,33+j*24,24,24);
    }
    for(let i=0;i<5;i++)for(let j=0;j<2;j++)if((i+j)%2===0)g.fillRect(131+i*25,146+j*23,25,23);
    g.fillStyle=mechanic?'#ffb21b':free?'#009852':'#8c310b';g.fillRect(42,4,428,14);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshPhongMaterial({map,emissiveMap:map,emissive:0xffffff,
      emissiveIntensity:free?.8:mechanic?.35:.105,shininess:24});
  }
  function equip(T,shell,n,L,W){
    const [x,y,belt]=mounts[n],uniform={value:new T.Vector4(0,belt,W*.412,L*.46)};
    let sign,mode=0;
    function update(p){
      const next=p.rpService||0;
      if(next===mode)return;
      mode=next;uniform.value.x=mode;
      if(!mode){sign?.removeFromParent();return}
      const m=materials[mode]??=material(T,mode);
      if(!sign){
        sign=new T.Mesh(geometry??=board(T),m);
        sign.name='RP roof sign';sign.position.set(x,y,0);sign.castShadow=true;
      }
      sign.material=m;sign.scale.set(...(mode===3?[1.16,.66,1.36]:[1,1,1]));
      shell.add(sign);
    }
    return {uniform,update,dispose(){sign?.removeFromParent()}};
  }
  return {glsl,equip};
})();
