// Night rally set. Coordinates along the road are metres, +side is the
// driver's right. All barriers stay on the side occupied by the real UAZ.
window.KubachiNightStage=function(T,world,p){
  const {abs,cos,sin,PI,min,max,hypot,atan2}=Math;
  const blue=0x439bff,red=0xff3047,ice=0x95eef8,amber=0xffb249,cream=0xfff5cc;
  const ink=0x15202d,metal=0x506075,white=0xf4f7ee,mint=0x61ffcb;
  const sides=[-1,1],pose=new T.Object3D(),tint=new T.Color();
  // Rear lens centres on each shell (rear offset, height, half track,
  // width and height of the luminous area), in the garage order.
  const tail=[
    [2.036,.683,.559,.41,.13],[2.003,.689,.585,.41,.14],
    [2.137,.664,.638,.258,.205],[1.785,.747,.69,.153,.29],
    [2.396,.889,.566,.511,.113],[2.433,1.047,.735,.373,.158],
    [2.45,.946,.571,.518,.113],[1.987,.835,.74,.107,.154],
    [2.688,.846,.88,.155,.326],[2.369,.714,.616,.474,.16],
    [2.327,.845,.637,.404,.107],[2.23,.736,.632,.522,.061]
  ];
  const mount=new T.Object3D(),lens=new T.Vector3();
  let brakeUntil=0,priorSpeed=0;
  let field,hot,markers,beacons,flare,lastPath,lastPosts,lastStrip,retry;
  // Two static batches and one moving light batch. No per-car point lights,
  // full-screen bloom or depth-disabled sprites visible through houses.
  function batch(shape,material,size){
    const mesh=new T.InstancedMesh(shape,material,size);
    mesh.frustumCulled=false;mesh.count=0;
    world.scene.add(mesh);
    return mesh;
  }
  function init(){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
    const g=canvas.getContext('2d'),light=g.createRadialGradient(48,48,0,48,48,48);
    for(const [r,a] of [[0,1],[.095,.74],[.23,.36],[.51,.12],[.76,.04],[1,0]]){
      light.addColorStop(r,'rgba(255,255,255,'+a+')');
    }
    g.fillStyle=light;g.fillRect(0,0,96,96);
    flare=new T.CanvasTexture(canvas);
    hot=new T.MeshBasicMaterial({map:flare,depthWrite:false,transparent:true,
      blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});
    hot.forceSinglePass=true;
    field=new T.MeshBasicMaterial({toneMapped:false});
    markers=batch(new T.BoxGeometry(),field,640);
    beacons=batch(new T.PlaneGeometry(),hot,128);
    const glow=batch(beacons.geometry,hot,192);
    glow.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return glow;
  }
  let moving;
  function stamp(group,x,y,z,a,w,h,d,color,roll=0,pitch=0,power=1){
    const i=group.count;
    if(i>=group.instanceMatrix.count)return;
    pose.position.set(x,y,z);
    pose.rotation.set(roll,-a,pitch,'YZX');pose.scale.set(w,h,d);pose.updateMatrix();
    group.setMatrixAt(i,pose.matrix);
    group.setColorAt(i,tint.setHex(color).multiplyScalar(power));group.count++;
  }
  function finish(group){
    group.visible=group.count>0;
    group.instanceMatrix.needsUpdate=true;
    if(group.instanceColor)group.instanceColor.needsUpdate=true;
  }
  function box(x,y,z,a,w,h,d,color,roll,pitch){
    stamp(markers,x,y,z,a,w,h,d,color,roll,pitch);
  }
  function glow(group,x,y,z,a,w,h,color,power){
    stamp(group,x,y,z,a+PI/2,w,h,1,color,0,0,power);
  }
  function pool(x,z,a,length,width,color,power){
    const y=world.ground(x,z);
    if(y==null)return;
    const u=cos(a),v=sin(a),s=length*.27;
    const back=world.ground(x-u*s,z-v*s),front=world.ground(x+u*s,z+v*s);
    if(back==null||front==null||abs(front-back)>s*1.25)return;
    stamp(moving,x,y+.062,z,a,length,width,1,color,-PI/2,atan2(front-back,2*s),power);
  }
  // A separate floor sample at both ends keeps each chevron flush with
  // the incline. Never bridge a cliff or an unloaded terrain tile.
  function stripe(path,m,left,q,right,color,width){
    const [x,z]=path.at(m,left),[X,Z]=path.at(q,right);
    const y=world.ground(x,z),Y=world.ground(X,Z);
    if(y==null||Y==null){retry=true;return}
    if(abs(y-Y)>.55)return;
    const d=hypot(X-x,Z-z);
    box((x+X)*.5,(y+Y)*.5+.083,(z+Z)*.5,atan2(Z-z,X-x),
      hypot(d,Y-y)+.035,.022,width,color,0,atan2(Y-y,d));
  }
  function stake(x,y,z,a,col){
    box(x,y+.3,z,a,.111,.95,.122,ink);
    box(x,y+.71,z,a,.134,.126,.144,col);
    box(x,y+.555,z,a,.119,.04,.129,white);
    glow(beacons,x-.075*cos(a),y+.71,z-.075*sin(a),a,1.07,.91,col,.66);
  }
  // Reflective chevrons stand outside a bend. A mint double arrow, on
  // the closed lane only, identifies the free lane at a police control.
  function panel(path,m,side,dir,block=false){
    const [x,z]=path.at(m,side),y=world.ground(x,z);
    if(y==null){retry=true;return}
    // Face the approach, not the departing tangent of a hairpin.
    const [fromX,fromZ]=path.at(m-16);
    const a=atan2(z-fromZ,x-fromX);
    const col=block?mint:amber,b=y+(block?1.34:1.18),w=block?1.54:1.04;
    box(x,y+.46,z,a,.068,1.29,.082,metal);
    box(x,b,z,a,.084,.86,w,col);
    box(x-.052*cos(a),b,z-.052*sin(a),a,.038,.79,w-.075,ink);
    for(const off of block?[-.27,.27]:[0]){
      const X=x-.091*cos(a)-off*sin(a),Z=z-.091*sin(a)+off*cos(a);
      for(const sign of sides){
        box(X,b+sign*.136,Z,a,.033,.494,.143,col,-dir*sign*.89);
      }
    }
    glow(beacons,x-.122*cos(a),b,z-.122*sin(a),a,w*1.34,1.03,col,.16);
  }
  function cone(path,m,side){
    const [x,z,a]=path.at(m,side),y=world.ground(x,z);
    if(y==null){retry=true;return}
    box(x,y-.034,z,a,.39,.27,.39,ink);
    for(let j=0;j<5;j++){
      const w=.275-j*.043;
      box(x,y+.141+.094*j,z,a,w,.099,w,j%2?white:0xff591d);
    }
  }
  function barricade(path,post){
    const {m,side,open}=post;
    // A short portable barrier with a stripe pattern, pair of trestle
    // feet and beacon caps. The driver can see the gap through the bend.
    const [x,z,a]=path.at(m-3.25,side*2.45),y=world.ground(x,z);
    if(y==null){retry=true;return}
    const U=cos(a),V=sin(a);
    const rail=(offset,level,w,h,d,col,roll=0,face=0)=>
      box(x-V*offset+face*U,y+level,z+U*offset+face*V,a,w,h,d,col,roll);
    for(const sign of sides){
      const v=sign*1.13;
      rail(v,.065,.69,.14,.25,ink);
      rail(v,.43,.078,.92,.08,metal);
      rail(v,.924,.134,.115,.135,amber);
      glow(beacons,x-V*v-U*.08,y+.92,z+U*v-V*.08,a,1.35,1.15,amber,.81);
    }
    rail(0,.61,.108,.34,2.99,white);
    for(let k=-3;k<=3;k++)rail(k*.408,.61,.017,.32,.201,red,open*.44,-.065);
    // On narrow portrait screens keep both arrowheads in view even
    // once the player has already shifted towards the open shoulder.
    panel(path,m-4.1,side*1.78,open,true);
    for(const s of [.47,3.91]){
      cone(path,m-4.4,side*s);cone(path,m+4.4,side*s);
    }
    cone(path,m-7,side*1.58);
    cone(path,m-10,side*2.88);
  }
  function build(path,station,posts){
    markers.count=beacons.count=0;retry=false;
    const from=max(0,station*6-12),to=min(path.length,station*6+144);
    const zones=posts.filter(q=>q.end>=from-18&&q.m<=to+30);
    const blocks=zones.filter(q=>q.kind==='block');
    const turns=path.turns||[];
    for(let m=from;m<=to;m+=6){
      const bend=turns.find(t=>t.s>=m-6&&t.s<=m+21);
      const zone=zones.find(q=>q.end>=m-16&&q.m<=m+30);
      const block=zone?.kind==='block';
      for(const side of sides){
        const [x,z,a]=path.at(m,side*4.78),y=world.ground(x,z);
        if(y==null){retry=true;continue}
        stake(x,y,z,a,zone?(zone.open===side?mint:block?red:amber):bend?amber:ice);
      }
      if((m%12&&!block&&!bend)||m>path.length-1)continue;
      // Guide the line through the open lane from 30 m out. Keep it
      // centred there until the rear bumper has cleared the barrier.
      const offset=s=>zone?zone.open*(block?2.4:2.02)*max(0,min(1,(30+s-zone.m)/21,(17-s+zone.end)/12)):0;
      const focus=offset(m+1.18);
      for(const sign of sides)stripe(path,m,offset(m)+sign*.58,m+.72,focus,
        zone?mint:bend?amber:ice,block?.161:.122);
    }
    for(const t of turns){
      if(t.s<from||t.s>to||blocks.some(b=>abs(b.m-t.s)<12))continue;
      const dir=Math.sign(t.delta);
      for(const h of [-4,1,6])panel(path,t.s+h,-4.57*dir,dir);
    }
    for(const q of blocks)barricade(path,q);
    finish(markers);finish(beacons);
  }
  function lamps(actor,ms,own){
    const {x,z,a,car}=actor;
    if(!tail[car]||actor.ride||actor.stale||hypot(x-p.x,z-p.z)>115)return;
    const spec=world.atlas.garage[car],U=cos(a),V=sin(a);
    const length=spec?spec[1]/2000:car===10?2.318:2.21;
    const span=(spec?spec[2]/1000:1.92)*.365;
    const height=car===8?.89:car===7?.81:car===5?.84:car===11?.52:.66;
    const patrol=actor.patrol||actor.police==='uaz';
    const center=world.ground(x,z);
    if(center==null)return;
    const body=actor.chassis?.car===car?actor.chassis:null;
    const [rear,level,track,w,h]=tail[car];
    mount.position.set(x,(body?.y??actor.roadY??center)+.009+(body?0:actor.lift||0),z);
    mount.rotation.set(body?.roll??actor.roadRoll??0,-a,body?.pitch??actor.roadPitch??0,'YXZ');
    mount.updateMatrix();
    if(own){
      if(actor.handbrake||actor.braking||priorSpeed-actor.speed>.49)brakeUntil=ms+260;
      priorSpeed=actor.speed;
    }
    const braking=own?ms<brakeUntil:actor.braking;
    const approaching=actor.kind==='traffic';
    for(const s of sides){
      lens.set(-rear,level,s*track).applyMatrix4(mount.matrix);
      glow(moving,lens.x,lens.y,lens.z,a,w*1.93,h*2.34,0xff1810,braking?1.45:.93);
      glow(moving,lens.x,lens.y,lens.z,a,1.33,.86,0xff1418,braking?.77:.37);
    }
    const value=.5+.5*Math.tanh(3*sin(ms*.0136));
    if(patrol){
      for(const side of sides){
        const color=side>0?red:blue,pulse=side>0?value:1-value;
        const X=x-.44*side*V,Z=z+.44*side*U;
        // A crossed pair stays visible even on a transverse patrol UAZ.
        for(const r of [0,PI/2])glow(moving,X,center+2.178,Z,a+r,3.14,2.12,color,.12+1.23*pulse);
        pool(x-1.54*side*V,z+1.54*side*U,a,6.8,4.28,color,.25+.86*pulse);
      }
    }
    for(const front of sides){
      const X=x+U*front*length,Z=z+V*front*length;
      const y=world.ground(X,Z);
      if(y==null||abs(y-center)>1.55)continue;
      const ahead=front>0,bright=ahead?cream:red;
      if(!own&&ahead){
        for(const s of sides){
          glow(moving,X-V*s*span,y+height,Z+U*s*span,a,approaching?2.21:1.4,
            approaching?1.51:1,bright,approaching?1.17:.88);
        }
      }
      if(!ahead||!own){
        const dist=ahead?2.21:-.43;
        pool(X+U*dist,Z+V*dist,a,ahead?6.8:2.6,3.21,bright,ahead?(approaching?.72:.47):braking?.49:.19);
      }
    }
  }
  function frame(path,meters,ageMs,posts=[],actors=[],rivals=[]){
    if(!moving)moving=init();
    const strip=max(0,Math.floor(meters/6));
    if(lastPath!==path||lastPosts!==posts||lastStrip!==strip||retry&&ageMs>=retryAt){
      build(path,strip,posts);
      lastPath=path;lastPosts=posts;lastStrip=strip;retryAt=ageMs+320;
    }
    moving.count=0;
    lamps(p,ageMs,true);
    for(const c of actors)lamps(c,ageMs,false);
    for(const c of rivals)if(c!==p)lamps(c,ageMs,false);
    finish(moving);
  }
  let retryAt=0;
  function clear(){
    if(!moving)return;
    for(const o of [markers,beacons,moving]){world.scene.remove(o);o.dispose?.()}
    markers.geometry.dispose();beacons.geometry.dispose();
    hot.dispose();field.dispose();flare.dispose();
    lastPath=lastPosts=markers=beacons=moving=field=hot=flare=null;lastStrip=-1;
    brakeUntil=priorSpeed=0;
  }
  return {frame,clear};
};
