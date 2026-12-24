// Faces below each model's lamp line detach at the joint before the wheel arch.
// Use the same two planes on GPU and CPU, even when the hull switches to road LOD.
(()=>{
  const {abs,min,max,exp,sin}=Math;
  const cuts=(n,L)=>[
    L/2-[.29,.35,.35,.26,.41,.38,.44,.23,.39,.33,.34,.32][n],
    [.47,.41,.40,.51,.41,.58,.52,.57,.49,.45,.52,.417][n],
    L/2-[.34,.34,.42,.28,.44,.48,.45,.34,.35,.37,.45,.42][n],
    [.50,.55,.57,.53,.58,.66,.66,.56,.49,.52,.529,.478][n]
  ];
  window.KubachiBumperShader=(shader,{n,L,front,rear})=>{
    const s=shader;
    if(s.uniforms.kBumperCut)return;
    s.uniforms.kBumperCut={value:new Float32Array(cuts(n,L))};
    s.uniforms.kFrontLoss=front;s.uniforms.kRearLoss=rear;
    // Raw object coordinates precede panel dents. Keep uniform values out of
    // the shader source so different models can share one program.
    const main=/void\s+main\s*\(\s*\)\s*\{/;
    const decl='varying vec2 kFascia;\n';
    s.vertexShader=decl+s.vertexShader.replace(main,'$&\nkFascia=position.xy;');
    s.fragmentShader=decl+'uniform vec4 kBumperCut;uniform float kFrontLoss,kRearLoss;\n'+s.fragmentShader.replace(main,`$&
      if(kFrontLoss>=.82 && kFascia.x>kBumperCut.x && kFascia.y<kBumperCut.y)discard;
      if(kRearLoss>=.82 && -kFascia.x>kBumperCut.z && kFascia.y<kBumperCut.w)discard;`);
  };

  window.KubachiBumpers=(T,shell,n,paint,L,W,H,meshes,scene,ground)=>{
    const V=(...a)=>new T.Vector3(...a),limits=cuts(n,L);
    const sides=[1,-1].map((d,i)=>({d,key:i?'rear':'front',x:limits[i*2],y:limits[i*2+1]}));
    // Keep a reference to each full detail source. Do not mutate a shared
    // geometry, group, normal, paint material or the vehicle's geometry slot.
    const sources=meshes.map(m=>({g:m.geometry,m:Array.isArray(m.material)?m.material[0]:m.material}));
    const paintCodes=[0,0x9b3130,0x415f7b,0x566747,0xbb9b61,0x303338,0x673451];
    let first=true;
    function batch(){
      const xyz=[],rgb=[],normals=[];
      function point(v){
        xyz.push(v[0],v[1],v[2]);normals.push(v[3],v[4],v[5]);rgb.push(v[6],v[7],v[8]);
      }
      function box(hex,x,y,z,l,h,w,tilt=0){
        const c=new T.Color(hex),g=new T.BoxGeometry(l,h,w).rotateX(tilt).translate(x,y,z);
        const {position:p,normal:k}=g.attributes;
        for(const i of g.index.array)point([p.getX(i),p.getY(i),p.getZ(i),k.getX(i),k.getY(i),k.getZ(i),c.r,c.g,c.b]);
        g.dispose();
      }
      function finish(name,parent){
        const g=new T.BufferGeometry();
        for(const [key,data] of [['position',xyz],['normal',normals],['color',rgb]])
          g.setAttribute(key,new T.Float32BufferAttribute(data,3));
        const o=new T.Mesh(g,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,specular:0x393838,shininess:37}));
        o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o;
      }
      return {point,box,finish};
    }
    // Body-side parts exposed after separation: the absorber, two mounts,
    // cooler fins at the front and an unpainted sill at the rear.
    function reveal({d,x,y}){
      const {box,finish}=batch(),w=W*.83,h=min(.25,y*.52),cy=y-h*.57;
      box(0x141619,d*(x+.003),cy,0,.055,h*1.14,w);
      box(0x1b1c1f,d*(x+.058),y-.017,0,.15,.034,w*.94);
      if(d>0)for(let i=0;i<9;i++)box(0x48484a,d*(x+.04),y-.036-i*h*.1,0,.011,.006,w*.55);
      box(0x343537,d*(x+.068),cy-.014,0,.066,.078,w*.95,-.014);
      box(0x616064,d*(x+.104),cy+.016,0,.01,.01,w*.93,-.014);
      box(0x1a1919,d*(x+.105),cy-.033,0,.01,.012,w*.91,-.014);
      for(const side of [-1,1]){
        const z=side*w*.32;
        box(0x252627,d*(x+.067),cy,z,.108,.112,.128,side*.075);
        box(0x525052,d*(x+.124),cy,z,.018,.097,.099,side*.075);
        for(const a of [-1,1])box(0x161619,d*(x+.135),cy+a*.029,z,.008,.013,.067);
        box(0x271e1a,d*(x+.055),cy,side*w*.47,.057,h*.88,.092,side*.16);
      }
      return finish('Exposed '+(d>0?'front':'rear')+' reinforcement',shell);
    }
    function clip(poly,k,edge,dir){
      const out=[];
      let a=poly.at(-1);
      for(const b of poly){
        if((a[k]>=edge)!==(b[k]>=edge)){
          const t=(edge-a[k])/(b[k]-a[k]);
          out.push(a.map((v,i)=>v+(b[i]-v)*t));
        }
        if((b[k]-edge)*dir>=0)out.push(b);
        a=b;
      }
      return out;
    }
    // Slice only on a new break, retaining the real fascia, trim, grille,
    // diffuser and the correct colour rather than spawning a proxy cuboid.
    function detach(side,p){
      const {x,y,d}=side,{point,box,finish}=batch();
      const tint=new T.Color(paintCodes[paint]||0),center=V(d*(x+L/2)*.5,y-.116,0);
      const across=p.damage?.[d>0?'fx':'bx']??.5;
      const hand=abs(across-.5)>.065?Math.sign(across-.5):(sin(3.1*n+d+shell.position.y*11)>0?1:-1);
      const crush=abs(across-.5)>.065?(across-.5)*W*.93:.24*hand;
      for(const {g,m} of sources){
        const {position:v,normal:k,color:c,coach:id}=g.attributes,idx=g.index?.array;
        const cache=new Map();
        const vertex=i=>{
          const col=c?new T.Color(c.getX(i),c.getY(i),c.getZ(i)):m.color.clone();
          const part=id?.getX(i);
          if(part===0&&paint&&max(col.r,col.g,col.b)>.225)col.copy(tint);
          col.multiplyScalar(part===0?.76:part===2?.57:.89);
          return [v.getX(i),v.getY(i),v.getZ(i),k.getX(i),k.getY(i),k.getZ(i),col.r,col.g,col.b];
        };
        function bend(pt){
          const z=pt[2],dent=exp(-21*(z-crush)**2);
          pt[0]-=center.x+d*(.108*dent+.021*z*z);
          pt[1]-=center.y+.034*dent-.049*z*hand;
          if(dent>.44&&abs(pt[1]-.023*sin(26*z))<.006)pt[6]=pt[7]=pt[8]=.31;
          return pt;
        }
        function emit(i){
          let pt=cache.get(i);
          if(!pt){pt=bend(vertex(i));cache.set(i,pt)}
          point(pt);
        }
        for(let i=0,end=idx?.length??v.count;i<end;i+=3){
          const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
          if(v.getX(a)*d<=x&&v.getX(b)*d<=x&&v.getX(c)*d<=x)continue;
          if(v.getY(a)>=y&&v.getY(b)>=y&&v.getY(c)>=y)continue;
          if(v.getX(a)*d>=x&&v.getX(b)*d>=x&&v.getX(c)*d>=x&&
             v.getY(a)<=y&&v.getY(b)<=y&&v.getY(c)<=y){
            emit(a);emit(b);emit(c);continue;
          }
          let poly=clip([vertex(a),vertex(b),vertex(c)],0,d*x,d);
          if(poly.length<3)continue;
          poly=clip(poly,1,y,-1);
          for(const pt of poly)bend(pt);
          for(let j=2;j<poly.length;j++){point(poly[0]);point(poly[j-1]);point(poly[j])}
        }
      }
      box(0x1d1e20,-d*.024,.025,0,.059,.074,W*.71,-hand*.049);
      for(const s of [-1,1])box(0x373638,-d*.084,.02,s*W*.29,.102,.055,.08,-s*.14);
      const o=side.piece=finish('Loose '+side.key+' bumper',scene);
      shell.updateWorldMatrix(true,false);
      o.position.copy(center).applyMatrix4(shell.matrixWorld);
      shell.getWorldQuaternion(o.quaternion);
      const impact=p.impact,force=min(28,max(6,impact?.power||abs(p.speed||0)));
      const speed=impact?.speed??p.speed??0;
      side.v=V(d*(1.33+.071*force)+max(-5,min(5,speed*.36)),1.6+.061*force,hand*(1.56+.077*force)).applyQuaternion(o.quaternion);
      side.spin=V(hand*2.69,d*hand*3.35,-d*(4+.17*force)).applyQuaternion(o.quaternion);
      side.age=0;side.floor=ground?.(o.position.x,o.position.z)??shell.getWorldPosition(V()).y;
      const g=o.geometry;g.computeBoundingBox();const {min:A,max:B}=g.boundingBox;
      side.feet=[];
      for(const a of [A.x,B.x])for(const b of [A.y,B.y])for(const c of [A.z,B.z])side.feet.push(V(a,b,c));
    }
    const normal=V(),axis=V(),arm=V(),rot=new T.Quaternion(),temp=V(),impulse=V(),velocity=V();
    function travel(q,dt){
      const {piece:o,v,spin}=q,pos=o.position;
      q.age+=dt;
      if(q.age>24){remove(o);q.piece=null;return}
      if(q.asleep)return;
      // Terrain tangent is sampled at the loose part, never under the car.
      // Short integration steps resolve end-first contacts even at low FPS.
      const floor=ground?.(pos.x,pos.z)??q.floor;
      const at=(x,z)=>ground?.(pos.x+x,pos.z+z)??floor;
      normal.set(at(-.27,0)-at(.27,0),.54,at(0,-.27)-at(0,.27)).normalize();
      const count=max(1,Math.ceil(dt*90)),h=dt/count,x0=pos.x,z0=pos.z;
      for(let i=0;i<count;i++){
        v.y-=9.81*h;
        pos.addScaledVector(v,h);
        const angle=spin.length();
        if(angle>.0001){
          axis.copy(spin).multiplyScalar(1/angle);
          o.quaternion.premultiply(rot.setFromAxisAngle(axis,angle*h)).normalize();
        }
        let bottom=Infinity;
        for(const point of q.feet){
          temp.copy(point).applyQuaternion(o.quaternion);
          const dist=temp.dot(normal);
          if(dist<bottom){bottom=dist;arm.copy(temp)}
        }
        const depth=.008-bottom-normal.dot(temp.set(pos.x-x0,pos.y-floor,pos.z-z0));
        if(depth<=0)continue;
        pos.addScaledVector(normal,depth);
        // Approximate inverse inertia in the contact direction. A corner
        // strike turns into spin; a broadside landing loses energy quickly.
        velocity.crossVectors(spin,arm).add(v);
        const approach=velocity.dot(normal);
        if(approach<0){
          impulse.crossVectors(arm,normal);
          const force=-approach*(approach< -1.25?1.31:1)/(1+4.9*impulse.lengthSq());
          v.addScaledVector(normal,force);
          spin.addScaledVector(impulse,4.9*force);
          temp.copy(v).addScaledVector(normal,-v.dot(normal));
          v.addScaledVector(temp,-min(1,force*.68/max(.001,temp.length())));
          spin.multiplyScalar(exp(-h*6.5));
        }
        if(q.age>1.2&&spin.lengthSq()<.12&&v.lengthSq()<.085||q.age>8){
          // The bounding corners are conservative while tumbling. At rest
          // find the actual lowest vertex on the local tangent once, then
          // sample the road at that point to seat the bent lip precisely.
          const attr=o.geometry.attributes.position;
          let support=Infinity;
          for(let k=0;k<attr.count;k++){
            temp.fromBufferAttribute(attr,k).applyQuaternion(o.quaternion);
            const level=normal.dot(temp);
            if(level<support){support=level;arm.copy(temp)}
          }
          const bottom=ground?.(pos.x+arm.x,pos.z+arm.z)??floor;
          pos.y=bottom-arm.y+.004;
          q.asleep=true;break;
        }
      }
    }
    function remove(o){
      if(!o)return;
      o.removeFromParent();o.geometry.dispose();o.material.dispose();
    }
    function clear(q){
      remove(q.piece);remove(q.frame);
      q.piece=q.frame=null;q.asleep=false;
    }
    function update(p,dt){
      for(const q of sides){
        const loss=p.damage?.[q.key]||0;
        if(loss<.82){
          if(q.frame)clear(q);
          continue;
        }
        if(!q.frame){
          q.frame=reveal(q);
          // Restoring a save, changing cars or streaming in a damaged peer
          // must not replay an accident.
          if(!first&&scene)detach(q,p);
        }
        if(q.piece&&dt>0)travel(q,min(.12,dt));
      }
      first=false;
    }
    return {update,dispose(){sides.forEach(clear)}};
  };
})();
