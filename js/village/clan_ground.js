// The club occupies the level shoulder at the fork west of the hotel.
// Local +Z faces the lane. The original ground, public road and house remain unchanged.
window.KubachiClanGround=(()=>{
  'use strict';
  const X=-1180.598,Z=14.984,Y=138.5,A=-2.309788;
  const {abs,cos,sin,hypot,PI}=Math,c=cos(A),s=sin(A);
  const local=(x,z)=>[(x-X)*c+(z-Z)*s,(z-Z)*c-(x-X)*s];
  const point=(x,z,a=0)=>[X+x*c-z*s,Z+x*s+z*c,A+a];
  // The chase camera extends almost 8 m behind the patrol van. Issue cars
  // in the unobstructed centre of the exit rather than under the sign.
  const spawn=point(0,5,1.5*PI),parking=point(0,8.95,PI/2);
  // Distinct slots even when the other three seats have not sent their first
  // poses yet. Both rows clear the sign, the gate lamps and the public road.
  const slots=[[1.81,12.41],[-1.81,12.41],[1.81,6.94],[-1.81,6.94]];
  const meeting=[[-.71,3.37],[.71,3.37],[-2.13,3.37],[2.13,3.37]];
  function clear(x,z){
    if(abs(x-X)>19||abs(z-Z)>19)return false;
    const [u,v]=local(x,z);
    return v>=-10.65&&(v<9.5?abs(u)<10.7:v<=15&&abs(u)<5+(v-9.5)*.49);
  }
  function ground({T,world,p,cam}){
    let clan=null,signature='',root=null,obstacles=[],parked=[],photoCam=null,disposed=false;
    const assets=new Set(),save=o=>(assets.add(o),o);
    let illuminate=null;
    function release(){
      if(root)world.scene.remove(root);
      root=null;obstacles=[];parked=[];illuminate=null;
      for(const obj of assets)obj.dispose();
      assets.clear();
    }
    function barrier(x,z,a,l,w,low=-Infinity,high=Infinity,ignorePid){
      if(!root||abs(x-X)>21||abs(z-Z)>21)return false;
      const [u,v]=local(x,z),dx=cos(a-A),dz=sin(a-A),ax=abs(dx),az=abs(dz);
      for(const [cx,cz,rx,rz,y0,y1,car] of obstacles){
        if(car&&(ignorePid===car.pid||car.missingUntil>performance.now()))continue;
        if(high<y0||low>y1)continue;
        const x=u-cx,z=v-cz;
        if(abs(x)>rx+l*ax+w*az||abs(z)>rz+l*az+w*ax)continue;
        if(abs(x*dx+z*dz)<=l+rx*ax+rz*az&&abs(z*dx-x*dz)<=w+rz*ax+rx*az)return true;
      }
      return false;
    }
    function update(value){
      if(disposed)return;
      const next=value?JSON.stringify([value.name,value.badge,value.lastRank===1,value.sunday?.length||0,[...(value.owned||[])].sort(),value.loans]):'';
      if(next!==signature){release();signature=next;if(!value)photo(false);}
      clan=value;
    }
    function build(){
      const owns=k=>clan.owned?.includes(k);
      root=new T.Group();root.name='Двор · '+clan.name;root.rotation.y=-A;
      root.position.set(X,Y,Z);world.scene.add(root);
      const elevation=(x,z)=>(world.ground(...point(x,z).slice(0,2))??Y)-Y;
      const solid=(x,z,width,depth,top,bottom=-1.2)=>obstacles.push([x,z,width/2,depth/2,Y+bottom,Y+top]);
      const materials={},batches=new Map(),tmp=new T.Object3D();
      let lounge=false;
      function material(kind){
        if(materials[kind])return materials[kind];
        let map=null;
        if(['limestone','timber','grit'].includes(kind)&&typeof Image!=='undefined'){
          map=save(new T.TextureLoader().load('highland/scape/'+kind+'.webp'));
          map.wrapS=map.wrapT=T.RepeatWrapping;
          // The village's tiling surfaces store linear mid-grey detail, like landscape.js.
          map.anisotropy=4;
        }
        return materials[kind]=save(kind==='bulb'?new T.MeshBasicMaterial():new T.MeshLambertMaterial({map}));
      }
      // Batch repeated stones, mouldings, timbers and lamps by material.
      function piece(x,y,z,w,h,d,color,kind='iron',rx=0,rz=0,shape='box'){
        const cushion=lounge&&kind==='iron'&&shape==='box';
        const id=kind+'-'+shape+(cushion?'-tea':'');
        if(!batches.has(id))batches.set(id,{kind,shape,lounge:cushion,rows:[]});
        tmp.position.set(x,y,z);tmp.rotation.set(rx,0,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
        batches.get(id).rows.push([tmp.matrix.clone(),new T.Color(color)]);
      }
      const stone=(x,y,z,w,h,d,tint=0xe5d6c6)=>piece(x,y,z,w,h,d,tint,'limestone');
      const wood=(x,y,z,w,h,d,tint=0xca9b78,...rot)=>piece(x,y,z,w,h,d,tint,'timber',...rot);
      const tube=(x,y,z,w,h,color,angle=0)=>piece(x,y,z,w,h,w,color,'iron',angle,0,'tube');
      const iron=0x263336,gold=0xd9a458,red=0x99392a,pine=0x183e3c;
      // The winners keep the cup on the entrance pier until the next final.
      if(clan.lastRank===1){
        tube(4.65,2.035,8.91,.37,.11,iron);
        tube(4.65,2.22,8.91,.098,.28,gold);
        tube(4.65,2.115,8.91,.314,.048,gold);
        tube(4.65,2.775,8.91,.592,.023,0xffdb79);
        tube(4.65,2.79,8.91,.522,.009,0x956621);
        piece(4.65,2.612,9.169,.086,.086,.021,0xffedb5,'iron',0,Math.PI/4);
        for(let i=0;i<8;i++)tube(4.65,2.33+i*.055,8.91,.23+.052*i,.06,gold);
        for(const d of [-1,1]){
          piece(4.65+d*.32,2.65,8.91,.21,.046,.066,gold);
          piece(4.65+d*.39,2.55,8.91,.039,.2,.066,gold);
          piece(4.65+d*.286,2.4,8.91,.25,.049,.066,gold,'iron',0,d*.46);
        }
      }
      for(let j=0;j<(clan.sunday?.length||0);j++){
        const z=8.91,x=-4.65;
        piece(x,1.66-j*.307,z+.396,.211,.211,.041,gold,'iron',0,Math.PI/4);
        piece(x,1.66-j*.307,z+.42,.12,.12,.038,[red,pine,iron,0x765198][j],'iron',0,Math.PI/4);
      }
      // Follow the measured road shoulder rather than floating a level platform above it.
      const slab=save(new T.PlaneGeometry(21,19.5,72,65));slab.rotateX(-PI/2);slab.translate(0,0,-.55);
      const {position,uv}=slab.attributes,shade=[];
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),z=position.getZ(i);
        const bay=Math.max(0,Math.min(1,(-z-2)/2));
        const edge=Math.max(0,Math.min(1,abs(x)-9.1));
        const tent=owns('awning')&&x<-5.1&&z>-1.6&&z<6.1;
        const value=(.96-.42*bay-.48*edge)*(tent?.54:1);
        position.setY(i,elevation(x,z)+.027);
        uv.setXY(i,x/4.7,z/4.7);shade.push(value,value*.966,value*.86);
      }
      slab.setAttribute('color',new T.Float32BufferAttribute(shade,3));slab.computeVertexNormals();
      const grit=material('grit');grit.vertexColors=true;grit.polygonOffset=true;grit.polygonOffsetFactor=-1;
      root.add(new T.Mesh(slab,grit));
      function wall(x,z,w,d,h){
        stone(x,h/2-.5,z,w,h+1,d);stone(x,h+.07,z,w+.095,.14,d+.095,0xf5ebd7);
        solid(x,z,w,d,h+.14);
      }
      wall(0,-10,18.3,.46,3.8);
      for(const sign of [-1,1]){
        wall(8.93*sign,-6.67,.43,6.6,3.4);
        wall(10.24*sign,-.47,.37,19.15,.84);
        wall(7.46*sign,8.91,5.55,.37,.85);
        wall(4.65*sign,8.91,.73,.75,1.7);
        stone(4.65*sign,1.92,8.91,.57,.11,.57);
        for(let j=0;j<20;j++)piece(sign*(5+j*.253),1.18,8.91,.04,.62,.045,iron);
        piece(7.56*sign,1.49,8.91,5.36,.06,.065,iron);
      }
      // Four open bays, thick piers, diagonal knee braces and a standing seam roof.
      for(let j=-2;j<=2;j++){
        const x=j*4.43;
        wall(x,-3.42,.55,.63,3.12);
        wood(x,3.21,-3.42,.61,.41,.69);
        for(const k of [-1,1])if(abs(j+k)<=2){
          wood(x+.55*k,2.88,-3.38,.16,1.2,.18,0xcda783,0,-k*.84);
          piece(x+.24*k,2.45,-3.075,.13,.14,.08,gold);
        }
      }
      wood(0,3.43,-3.4,18.45,.32,.6);
      solid(0,-6.56,19.15,7.88,4.87,3.25);
      for(const dir of [-1,1]){
        const z=-6.66+dir*1.98;
        piece(0,4.13,z,19.22,.14,4.1,0x354748,'iron',.28*dir);
        for(let j=-19;j<=19;j++)piece(j*.498,4.209,z,.041,.046,4.09,0x657270,'iron',.28*dir);
      }
      piece(0,4.73,-6.66,19.25,.12,.17,iron);
      wood(0,3.5,-2.74,19.25,.32,.24);
      const models=[3,4,7,10].map(id=>owns('car'+id)?id:null);
      // Keep the starter visible from the pedestrian entrance. Its place
      // moves to the next empty bay as larger cars are bought.
      const vacant=[1,2,0,3].find(i=>models[i]===null);
      if(owns('starter')&&vacant!=null)models[vacant]=0;
      // Show keyholders' cars in free spaces without replacing purchased cars.
      const colors={};
      for(const loan of Object.values(clan.loans||{})){
        const idx=models.indexOf(null);
        if(idx<0)break;
        if(!models.includes(loan.car)){models[idx]=loan.car;colors[idx]=loan.paint}
      }
      models.forEach((car,i)=>{
        const x=(i-1.5)*4.43;
        wood(x,2.02,-9.72,3.96,2.85,.13,0x7d6856);
        for(const q of [-1,1])wood(x+q*.9,2.02,-9.59,.16,3.2,.13,0xc79c78,0,q*.61);
        if(car==null)return;
        const [u,v,a]=point(x,-6.55,PI/2),spec=world.atlas?.garage?.[car];
        const dim=k=>spec?.[k]/1e3;
        parked.push({pid:'clan-car'+car,car,x:u,z:v,a,look:1,profile:2,inside:0,parked:true,speed:0,paint:colors[i]??(car===0?2:i%3)});
        solid(x,-6.55,dim(2)||1.85,dim(1)||4.5,elevation(x,-6.55)+(dim(3)||1.7));
        obstacles.at(-1).push(parked.at(-1));
      });

      // Deep enamel fascia with brass filigree. Player names are drawn as text only.
      piece(0,3.98,-2.61,8.48,1.52,.32,pine);
      for(const dir of [-1,1]){
        piece(0,3.98+dir*.72,-2.43,8.42,.045,.045,gold);
        piece(4.18*dir,3.98,-2.43,.045,1.44,.045,gold);
      }
      if(typeof document!=='undefined'){
        const canvas=document.createElement('canvas');canvas.width=1664;canvas.height=288;
        const ctx=canvas.getContext('2d'),texture=save(new T.CanvasTexture(canvas));
        if('colorSpace' in texture)texture.colorSpace=T.SRGBColorSpace;else texture.encoding=T.sRGBEncoding;
        texture.anisotropy=4;
        const label=new T.Mesh(save(new T.PlaneGeometry(8.27,1.39)),save(new T.MeshBasicMaterial({map:texture})));
        label.position.set(0,3.98,-2.425);root.add(label);
        ctx.fillStyle='#153633';ctx.fillRect(0,0,1664,288);
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f0bd77';
        ctx.font='bold 42px Georgia, serif';ctx.fillText(clan.lastRank===1?'★   Ч Е М П И О Н Ы    К У Б А Ч И   ★':'К У Б А Ч И    ◆    А В Т О К Л У Б',866,55);
        ctx.fillStyle='#fff0c8';ctx.font='bold 130px Georgia, serif';ctx.fillText(clan.name,832,174,1050);
        ctx.strokeStyle='#dca759';ctx.lineWidth=5;
        for(const x of [154,1508]){
          ctx.save();ctx.translate(x,144);
          for(let j=0;j<12;j++){
            ctx.rotate(PI/6);ctx.beginPath();ctx.ellipse(70,0,47,19,0,0,2*PI);ctx.stroke();
          }
          ctx.restore();
        }
        if(window.KubachiClanCrest&&typeof Image!=='undefined'){
          const crest=new Image();
          crest.onload=()=>{
            if(!assets.has(texture))return;
            ctx.fillStyle='#153633';ctx.fillRect(10,12,270,262);
            ctx.drawImage(crest,44,18,224,252);texture.needsUpdate=true;
          };
          crest.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(window.KubachiClanCrest(clan.badge));
        }
      }
      if(owns('awning')){
        for(const x of [-9.62,-5.43])for(const z of [-1.06,5.86]){
          wood(x,1.04,z,.2,3.46,.2);solid(x,z,.22,.22,2.77);
          stone(x,-.11,z,.41,1.1,.41);piece(x,.46,z,.27,.12,.27,gold);
        }
        for(const x of [-9.62,-5.43])wood(x,2.69,2.4,.32,.29,7.88);
        for(let i=0;i<10;i++)wood(-7.53,2.82,-1.34+.84*i,5.06,.14,.155);
        for(let i=0;i<21;i++)piece(-7.53,2.963,-1.5+.39*i,5.1,.12,.397,i%2?0xd4b886:0x9a4532);
        solid(-7.53,2.4,5.1,8.16,3.1,2.59);
      }
      if(owns('tea')){
        lounge=owns('lights');
        // Cedar divan, kilim and samovar. Individual planks follow the slope.
        for(let i=0;i<27;i++){
          const z=.03+i*.186;
          wood(-7.48,.071,z,3.92,.17,.182);
          if(i>0&&i<26)piece(-7.48,.17,z,3.4,.026,.186,[red,red,red,pine,0xc58948,red,0x632429][i%7]);
        }
        for(const x of [-8.87,-6.09]){
          const side=x<-7?-1:1;
          wood(x,.339,2.53,.81,.39,3.87);
          wood(x+side*.366,.779,2.53,.14,.64,3.87);
          for(let i=0;i<5;i++){
            const z=1.02+i*.75;
            piece(x,.59,z,.79,.18,.734,red);
            piece(x+side*.244,.88,z,.22,.58,.725,i%2?pine:red,'iron',0,-side*.19);
            piece(x-side*.393,.59,z,.023,.023,.726,gold);
          }
          solid(x,2.53,.8,3.87,1.105);
        }
        wood(-7.48,.84,2.53,.89,.103,2.45);solid(-7.48,2.53,.91,2.45,1.14);
        for(const z of [1.47,3.59])wood(-7.48,.49,z,.69,.65,.14);
        for(const [w,h,y] of [[.28,.08,.91],[.15,.22,1],[.33,.305,1.245],[.376,.043,1.42],[.25,.04,1.46],[.108,.215,1.58]])tube(-7.48,y,1.76,w,h,gold);
        for(const x of [-7.72,-7.24])for(let i=0;i<3;i++){
          const z=2.44+i*.48;
          tube(x,.91,z,.19,.014,0xffefcf);tube(x,.966,z,.1,.11,0x9b4826);
        }
        lounge=false;
      }
      if(owns('shop')){
        solid(9,1.23,1.7,4.36,2.27);
        const base=elevation(9,1.1);
        wood(9.75,base+1.63,1.22,.16,2.92,4.25);
        wood(9.03,base+.97,1.22,1.52,.12,4.3);
        for(let j=0;j<9;j++){
          const z=-.43+.4*j;
          tube(9.51,base+1.85,z,.068,.62,0xaaa593);
          tube(9.51,base+2.18,z,.14,.062,0xaaa593);
          piece(9.51,base+1.49,z,.1,.201,.1,j%2?red:gold);
        }
        piece(9,base+.49,1.22,1.16,.94,3.63,red);
        for(let i=0;i<5;i++)for(let j=0;j<2;j++){
          const z=.35+1.76*j;
          piece(8.38,base+.132+i*.17,z,.105,.15,1.69,0xaf301e);
          piece(8.31,base+.153+i*.17,z,.069,.042,1.12,0xc6ceca);
        }
        for(let j=0;j<4;j++)tube(8.94,base+.16+j*.254,4.12,.84,.231,0x232524);
        tube(8.94,base+1.03,4.12,.52,.039,0xafb2b6);solid(8.94,4.12,.84,.84,base+1.06);
      }
      const loungeMats=[];
      if(owns('lights')){
        const warm=0xffdb94;
        const glow=[];
        for(const dir of [-1,1]){
          const x=4.65*dir;
          if(dir<0||clan.lastRank!==1){
            tube(x,2.32,8.91,.094,.85,iron);tube(x,2.79,8.91,.32,.092,iron);
            piece(x,3.01,8.91,.23,.4,.23,warm,'bulb');piece(x,3.24,8.91,.4,.105,.4,iron);
            glow.push(x,3.01,8.91);
          }else{
            // The champion's cup replaces the lamp, so carry the wire on a
            // bracket bolted to the adjacent fence rail, clear of the handles.
            tube(x+.57,2.396,8.91,.055,1.832,iron);
            piece(x+.285,3.278,8.91,.62,.053,.055,iron);
            piece(x+.451,3.145,8.91,.35,.035,.041,iron,'iron',0,-.8);
            tube(x,3.28,8.91,.072,.077,gold);
          }
          for(let i=0;i<20;i++){
            const t=(i+.5)/20,z=-2.51+11.42*t,y=3.47-.95*sin(PI*t)-.19*t;
            piece(x,y,z,.025,.025,.58,iron,'iron',(.19+.95*PI*cos(PI*t))/11.42);
            if(i%2===0){piece(x,y-.092,z,.102,.136,.102,warm,'bulb',0,0,'tube');glow.push(x,y-.092,z)}
          }
        }
        for(let j=-4;j<=4;j++)piece(j*2.15,3.289,-2.72,.918,.091,.105,warm,'bulb');
        if(owns('awning')){
          for(const z of [1.32,3.68]){
            piece(-7.48,2.52,z,.29,.41,.29,warm,'bulb');glow.push(-7.48,2.52,z);
            piece(-7.48,2.75,z,.39,.066,.39,iron);
            piece(-7.48,2.29,z,.35,.064,.35,iron);
          }
        }
        // Bake warm light pools onto the same hillside mesh. One extra
        // floor draw and one point batch replace dozens of dynamic lights.
        const floor=save(slab.clone()),shade=floor.attributes.color;
        for(let i=0;i<position.count;i++){
          const x=position.getX(i),z=position.getZ(i),w=abs(x);
          const lantern=Math.exp(-((w-4.65)**2)/1.61)*(z>=-2.6?.66+.31*cos((z+2.225)*5.5):0);
          const gate=Math.exp(-((w-4.65)**2+(z-8.91)**2)/3.2);
          const garage=Math.exp(-((z+2.9)**2)/3.9)*(.64+.36*cos(x*2.9));
          const tea=Math.exp(-((x+7.5)**2+(z-2.56)**2)/7);
          const brightness=Math.min(1.42,.09+lantern+gate+garage+tea);
          shade.setXYZ(i,brightness,brightness*.61,brightness*.23);
        }
        const wash=save(new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,
          depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,fog:false}));
        root.add(new T.Mesh(floor,wash));
        const pixels=new Uint8Array(32*32*4);
        for(let i=0;i<1024;i++){
          const d=hypot(i%32-15.5,(i>>5)-15.5)/16;
          pixels.set([255,211,149,Math.round(255*Math.max(0,1-d)**2.5)],4*i);
        }
        const bloom=save(new T.DataTexture(pixels,32,32));
        bloom.magFilter=T.LinearFilter;bloom.needsUpdate=true;
        const sparks=save(new T.BufferGeometry());
        sparks.setAttribute('position',new T.Float32BufferAttribute(glow,3));
        const haze=save(new T.PointsMaterial({map:bloom,size:1.04,transparent:true,depthWrite:false,
          blending:T.AdditiveBlending,fog:false}));
        root.add(new T.Points(sparks,haze));
        illuminate=()=>{
          const dark=p.nightRound?1:1-Math.min(1,Math.max(0,1.6*sin(((p.hour??12)-6)*PI/13)));
          wash.opacity=dark*.31;haze.opacity=dark*.85;
          for(const m of loungeMats)m.emissive.setRGB(.144*dark,.061*dark,.013*dark);
        };
      }
      for(const {kind,shape,rows,lounge} of batches.values()){
        const geo=save(shape==='tube'?new T.CylinderGeometry(.5,.5,1,14):new T.BoxGeometry());
        const mat=lounge?save(material(kind).clone()):material(kind);
        if(lounge)loungeMats.push(mat);
        const mesh=new T.InstancedMesh(geo,mat,rows.length);
        for(let i=0;i<rows.length;i++){
          mesh.setMatrixAt(i,rows[i][0]);mesh.setColorAt(i,rows[i][1]);
        }
        mesh.computeBoundingSphere?.();root.add(save(mesh));
      }
    }

    const near=()=>Boolean(clan)&&!p.inside&&clear(p.x,p.z);
    function action(){
      if(!root||!near()||p.car>=0||p.ride||p.hit||p.climb)return null;
      const [u,v]=local(p.x,p.z);
      if(clan.owned?.includes('shop')&&u>6.46&&u<8.39&&v>-.96&&v<3.65)
        return ['cl:work','Верстак'];
      if(clan.owned?.includes('tea')&&u>-9.78&&u< -4.78&&v>-.11&&v<5.17)
        return ['cl:tea','За стол'];
      if(abs(u)>=8.74||v< -9.77||v> -2.42)return null;
      for(const car of parked){
        if(car.missingUntil>performance.now())continue;
        const spec=world.atlas.garage[car.car];
        const [x,z]=local(car.x,car.z);
        const dx=Math.max(0,abs(u-x)-spec[2]/2000),dz=Math.max(0,abs(v-z)-spec[1]/2000);
        if(hypot(dx,dz)<1.53&&world.orderCar(car.car))return ['cl:garage','Машины'];
      }
      return null;
    }
    // The candidate faces along the local Z axis. Test the oriented footprint
    // of each live or parked neighbour rather than just its centre point.
    function arrive(driving,index=0,peers=[]){
      if(!clan||disposed)return null;
      const occupied=[];
      for(const q of peers){
        if(!q||q.inside||q.away)continue;
        if(!q.ride)occupied.push(q);
        if(q.park)occupied.push(q.park);
      }
      const w=driving?1.13:.43,l=driving?2.65:.43;
      function open([u,v]){
        for(const q of occupied){
          if(!Number.isFinite(q.x+q.z))continue;
          const [x,z]=local(q.x,q.z),dx=u-x,dz=v-z;
          const spec=world.atlas.garage[q.car],b=Number.isFinite(q.a)?q.a-A:PI/2;
          const tx=cos(b),tz=sin(b),ax=abs(tx),az=abs(tz);
          const a=spec?spec[1]/2000+.13:.43,bw=spec?spec[2]/2000+.13:.43;
          if(abs(dx)>w+a*ax+bw*az||abs(dz)>l+a*az+bw*ax)continue;
          if(abs(dx*tx+dz*tz)<=a+w*ax+l*az&&abs(dz*tx-dx*tz)<=bw+l*ax+w*az)return false;
        }
        return true;
      }
      const order=driving?slots:meeting,seat=(index|0)&3;
      const options=order.map((_,j)=>order[(seat+j)%4]);
      if(peers.length===0&&!seat)options.unshift(driving?[0,8.95]:[0,5]);
      if(driving)options.push([3.04,8.95],[-3.04,8.95]);
      else options.push([-3.52,2.72],[3.52,2.72],[-1.26,.62],[1.26,.62]);
      const q=options.find(open);
      return q?point(...q,driving?PI/2:1.5*PI):null;
    }
    function photo(on=true){
      if(!on||!near()){
        if(p.errandView===photoCam)delete p.errandView;
        photoCam=null;return false;
      }
      const vector=(x,y,z)=>{const [u,v]=point(x,z);return new T.Vector3(u,Y+y,v);};
      const aspect=(globalThis.innerWidth||390)/(globalThis.innerHeight||804);
      const fov=aspect<.65?74:58,dist=Math.min(32,Math.max(14,11/(aspect*Math.tan(fov*PI/360))));
      photoCam={eye:vector(1.7,7.3,dist-2.7),aim:vector(0,1.35,-1.92),fov,tow:true};
      p.errandView=photoCam;return true;
    }
    const empty=[];
    function tick(dt,peers){
      if(!clan||disposed)return empty;
      if(photoCam){
        if(!near()||abs(p.speed||0)>.9)photo(false);
        else p.errandView=photoCam;
      }
      const distance=hypot(p.x-X,p.z-Z);
      if(distance>170||p.inside){if(root)root.visible=false;return empty;}
      if(!root){
        if(distance>130||!world.ready(X,Z))return empty;
        build();
      }
      root.visible=true;
      illuminate?.();
      if(distance>75)return empty;
      return parked.filter(car=>world.orderCar(car.car));
    }
    function dispose(){
      photo(false);release();clan=null;disposed=true;
    }
    return {spawn:[...spawn],parking:[...parking],near,photo,barrier,action,arrive,update,tick,dispose};
  }
  ground.clear=clear;
  return ground;
})();
