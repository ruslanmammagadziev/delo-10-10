// Accessories attach to the vehicle's local axes and follow pitch and suspension.
window.KubachiVehicleExtras=function(T,root,model,spec){
  const [length,width,height]=spec.slice(1,4).map(n=>n*.001);
  const group=new T.Group(),rear=new T.Group(),lid=new T.Group(),beams=[],lamps=[];
  const hatch=[1,3,5,7,8].includes(model),van=model===8||model===7;
  let lift=0;
  root.add(group);group.add(rear);rear.add(lid);
  function box(parent,color,x,y,z,w,h,d){
    const obj=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshPhongMaterial({color}));
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const x=-length*.5,base=height*(hatch?.88:.65),span=hatch?height*.49:Math.min(.84,length*.188),wide=width*.79;
  const tilt=hatch?(van?-.06:-.26):0;
  if(hatch)lid.position.set(x+(van?.04:.21),base,0);
  else lid.position.set(x+span,base,0);
  const ribbons=new T.Group();
  group.add(ribbons);
  for(const side of [-1,1]){
    const rim=new T.Mesh(new T.TorusGeometry(.164,.024,6,24),new T.MeshStandardMaterial({color:0xffcb52,emissive:0x62380c,roughness:.36}));
    rim.rotation.y=1.42+side*.26;rim.position.set(0,height+.205,.11*side);ribbons.add(rim);
    const ribbon=box(ribbons,side<0?0xb22b3a:0xfff5dc,0,height+.035,0,length*.34,.02,.092);
    ribbon.rotation.y=side*.45;
    box(ribbons,0xffebda,0,height+.056,0,.26,.043,.15).rotation.y=side*.63;
  }
  const paint=box(lid,0x47515a,-span*.5,0,0,span,.055,wide);
  box(lid,0x27282a,-span*.49,-.033,0,span*.8,.022,wide*.85);
  box(lid,0x969ca5,-span+.06,-.07,0,.04,.071,.123);
  if(hatch)box(lid,0x182432,-span*.28,.031,0,span*.44,.01,wide*.88);
  const recess=box(rear,0x121418,x+(hatch?-.015:span*.51),hatch?height*.61:base-.03,0,
    hatch?.035:span*.91,hatch?height*.44:.084,wide*.915);
  for(const side of [-1,1]){
    box(rear,0x575c5c,x+(hatch?-.02:span*.4),hatch?height*.36:base,side*wide*.474,
      hatch?.043:span*.8,.048,.046);
    const beam=new T.Mesh(new T.PlaneGeometry(8,2.5),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){float a=abs(v.y-.5)/(.08+.45*v.x);gl_FragColor=vec4(1.,.94,.76,(1.-smoothstep(.15,1.,a))*(1.-v.x)*.24);}'}));
    beam.position.set(length*.5+3.7,.07,width*.31*side);beam.rotation.x=-Math.PI*.5;
    group.add(beam);beams.push(beam);
    if(model>=10){
      for(const end of [-1,1]){
        const lamp=box(group,0xffad28,end*length*.487,height*.39,side*width*.357,.052,.06,.152);
        lamp.material.emissive.setHex(0xff8b13);lamp.material.emissiveIntensity=2;lamps.push({side,lamp});
      }
    }
  }
  return {
    step(dt,t,p){
      const flags=(p.instrument?.switches||0)|(p.fest?131:0);
      lift+=Math.max(-dt*1.9,Math.min(dt*1.9,(flags&32?1:0)-lift));
      group.visible=!!flags||lift>.005;ribbons.visible=!!(flags&128);
      rear.visible=lift>.005;recess.visible=lift>.06;
      lid.rotation.z=hatch?Math.PI*.5+tilt-lift*1.76:-1.12*lift;
      paint.material.color.setHex(window.KubachiTrim.hex(p.paint||1,p.kit||0));
      for(const beam of beams)beam.visible=!!(flags&4);
      for(const {side,lamp} of lamps)lamp.visible=!!(flags&(side<0?1:2))&&Math.sin(t*8)>0;
    },
    dispose(){
      group.removeFromParent();group.traverse(v=>{v.geometry?.dispose();v.material?.dispose()});
    }
  };
};