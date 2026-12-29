// Kubachi Hotel. Survey points in the supplied 1053 x 865 overhead view.
// The existing 40 m gable is the datum. Match its centre and roof axis,
// keeping the shipped plaza, entrance, race grid and through-road intact.
window.KubachiResort=(()=>{
  const {cos,sin,PI,hypot,abs,min,max,floor}=Math;
  const scale=hypot(.378,.193),theta=Math.atan2(-.193,.378);
  const world=(u,v)=>[-1571+(u-406)*.378+(v-426)*.193,175-(u-406)*.193+(v-426)*.378];
  const pixel=(x,z)=>[406+(.378*(x+1571)-.193*(z-175))/(scale*scale),426+(.193*(x+1571)+.378*(z-175))/(scale*scale)];
  const sector=(x,z)=>floor((x+2200)/300)+'_'+floor((z+2200)/300);
  const keys=['1_7','1_8','2_7','2_8','3_7','3_8'];
  const parts=[];
  function plot(type,u,v,y,degrees,w,d,pad=2.1){
    const [x,z]=world(u,v),a=theta+degrees*PI/180,c=cos(a),s=sin(a);
    const p=(i,j)=>[x+i*c-j*s,z+i*s+j*c];
    const site={type,u,v,x,z,y,p,w,d,c,s,key:sector(x,z),pad};
    parts.push(site);return site;
  }
  // Facing the common lawns. The three western plots follow the descent.
  for(const a of [[201,381,107.4,-20],[154,445,101.2,-19],[138,535,91.8,9],
    [677,122,130.3,-7],[721,120,131.6,-4],[767,118,131.3,-1],[811,119,128.8,3],[852,121,125.5,11],
    [835,353,123.4,90],[835,422,121,90],[836,468,120.8,90],[838,515,123.5,90],
    [842,564,126.5,89],[845,612,129.8,89],[847,659,132.7,91]])plot('villa',...a,11.8,14.4,1.35);
  plot('field',300,138,117.7,20,24,15);
  plot('padel',447,131,123.8,45,20,10);
  plot('club',387,153,120.5,33,23,17);
  plot('pond',667,277,122.25,0,34,38,1.1);
  plot('bath',923,785,132.6,-45,27,9,2.4);
  plot('reception',163,307,111.1,5,12,8);
  plot('reception',209,310,112.3,5,12,8);
  // These uses are inferred from the hotel description. Leave space clear
  // around the race line, south-east of the low ancillary building.
  plot('annex',429,271,118.4,27,29,8);
  plot('lookout',705,386,118.55,27,9,8);
  plot('terrace',406,426,117.69,27,0,0,0);
  plot('parking',150,208,112.3,0,34,34,0);
  const greens=[[296,98,115.9],[341,85,118.3],[385,99,121],[405,72,122.2],[447,78,123.9],[463,104,124.4],[490,89,125],[498,135,125.4]];
  for(const [u,v,y] of greens)plot('golf',u,v,y,(u*3)%120-60,9,5.3,1.25);
  const lanes=[
    [14, [64,244],[99,259],[175,265],[206,272],[216,117],[234,83],[344,38],[509,47],[785,45],[864,50],[904,69],[915,112],[913,229],[921,344],[889,494],[902,686],[924,742],[953,773]],
    [13,[903,75],[941,48],[1002,46]],
    [12,[115,546],[109,464],[119,344],[122,304],[144,280],[206,272],[286,289],[341,308],[383,326],[413,345],[493,340]],
    [10,[347,37],[239,34],[154,28],[116,51],[54,158],[26,182]],
    [10,[578,47],[580,96],[657,98],[866,92],[913,111]],
    [7,[914,340],[885,342],[878,426],[880,645],[898,666]],
    [5,[195,280],[241,241],[331,201],[368,180],[411,186],[480,156],[535,101],[586,96]],
    [5,[325,302],[358,199],[365,183],[332,154],[346,107],[361,91],[364,54],[426,51],[504,77],[527,100]],
    [5,[217,118],[275,84],[365,55],[445,137],[477,164]],
    [4,[258,150],[275,101],[344,124],[337,158],[366,185],[424,181],[469,155],[510,110],[476,71],[431,91],[382,118],[344,124]],
    [5,[322,310],[279,330],[162,371],[118,404],[171,378],[209,398]],
    [5,[122,422],[147,418],[162,427]], [5,[111,474],[155,479],[148,515]],
    [6,[507,332],[580,280],[619,256],[678,222],[709,230],[727,253],[735,162]],
    [6,[582,282],[660,326],[681,371],[704,387],[732,411],[799,380],[873,366]],
    [5,[499,318],[574,193],[630,172],[702,160],[769,164],[793,178],[867,309],[879,344]],
    [5,[567,194],[598,146],[632,96]],
    [4,[610,261],[617,287],[641,307],[668,322],[678,324],[698,303],[711,259],[707,235]],
    [5,[899,697],[875,722],[899,776],[928,797]],
    [4,[223,279],[224,352]], [4,[677,160],[676,137]],[4,[723,161],[721,137]],
    [4,[767,163],[767,136]],[4,[811,209],[811,132]],[4,[845,265],[853,142]]
  ];
  for(const p of parts)if(p.type==='villa'&&p.u>825&&p.v>290)lanes.push([4,[p.u+15,p.v],[881,p.v]]);
  // Index plant exclusion by 2.1 m cells, never scan paths per grass blade.
  const pathCells=new Set();
  for(const [width,...pts] of lanes)for(let k=1;k<pts.length;k++){
    const [x,y]=pts[k-1],dx=pts[k][0]-x,dy=pts[k][1]-y,n=Math.ceil(hypot(dx,dy)/2);
    for(let i=0;i<=n;i++){
      const u=x+dx*i/n,v=y+dy*i/n,r=width*.5+1;
      for(let j=floor((u-r)/5);j<=floor((u+r)/5);j++)
        for(let l=floor((v-r)/5);l<=floor((v+r)/5);l++)pathCells.add(j*512+l);
    }
  }
  const dist=(q,x,z)=>{
    const a=x-q.x,b=z-q.z;
    return max(abs(q.c*a+q.s*b)-q.w/2,abs(q.c*b-q.s*a)-q.d/2);
  };
  function clear(x,z){
    if(x< -1780||x> -1260||z< -89||z>299)return false;
    const [u,v]=pixel(x,z);
    return pathCells.has(floor(u/5)*512+floor(v/5))||parts.some(q=>abs(q.x-x)<31&&abs(q.z-z)<31&&dist(q,x,z)<2.2);
  }
  function grade(geo,ox,oz,key){
    if(!keys.includes(key))return;
    const p=geo.attributes.position;
    const sites=parts.filter(q=>q.type!=='terrace'&&q.type!=='parking'&&abs(q.x-ox)<190&&abs(q.z-oz)<190);
    for(let i=0;i<p.count;i++){
      const x=ox+p.getX(i),z=oz+p.getZ(i);
      if(x> -1601&&x< -1536&&z>115&&z<197)continue;
      let blend=0,target=0;
      for(const q of sites){
        if(abs(x-q.x)>30||abs(z-q.z)>30)continue;
        const t=min(1,1-(dist(q,x,z)-q.pad)/(q.type==='golf'?3:7));
        if(t>blend){target=q.y;blend=t}
      }
      if(blend)p.setY(i,p.getY(i)+(target-p.getY(i))*blend*blend*(3-2*blend));
    }
    // The survey stores signed, normalized byte normals. Summing raw
    // triangle normals into that attribute overflows on the coarser cells.
    geo.computeBoundingSphere();
  }
  // Paint just the paving onto a second pass of the actual terrain triangles.
  // This retains the irregular crest of each drive without floating road slabs.
  let paving,signage;
  function paint(T){
    const c=document.createElement('canvas');c.width=c.height=2048;
    const g=c.getContext('2d');g.scale(2,2);
    g.lineJoin=g.lineCap='round';
    const line=(list,w,col)=>{
      g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(...list[0]);
      for(let j=1;j<list.length-1;j++){
        const [u,v]=list[j],[s,t]=list[j+1];g.quadraticCurveTo(u,v,(s+u)/2,(t+v)/2);
      }
      g.lineTo(...list[list.length-1]);g.stroke();
    };
    for(const [w,...pts] of lanes)line(pts,w+2,'#d3c7b1');
    for(const [w,...pts] of lanes)if(w<8)line(pts,w,'#b1aa9b');
    for(const [w,...pts] of lanes)if(w>=8)line(pts,w,'#57565a');
    for(const p of parts){
      if(p.type!=='villa'&&p.type!=='parking')continue;
      g.save();g.translate(p.u,p.v);g.rotate(Math.atan2(p.s,p.c)-theta);
      const car=p.type==='parking';
      g.fillStyle=car?'#777270':'#c8bda8';
      const w=car?42:19,d=car?42:23;
      g.fillRect(-w,-d,2*w,2*d);
      if(car){
        for(const x of [-39,-6,25])for(let i=-38;i<=38;i+=6)g.fillStyle='#efe4cf',g.fillRect(x,i,13,.44);
      }else{
        g.fillStyle='#716c65';g.fillRect(-17,-20,2.4,39);g.fillRect(14.6,-20,2.4,39);
      }
      g.restore();
    }
    for(const q of parts)if(['field','padel','club','golf'].includes(q.type)){
      g.save();g.translate(q.u,q.v);g.rotate(Math.atan2(q.s,q.c)-theta);
      g.clearRect(-q.w/scale/2,-q.d/scale/2,q.w/scale,q.d/scale);g.restore();
    }
    const tex=new T.CanvasTexture(c);tex.flipY=false;tex.anisotropy=4;
    const mat=new T.MeshLambertMaterial({map:tex,alphaTest:.4,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide});
    mat.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vUv*1024.;
        float grain=fract(52.982*fract(dot(floor(p*9.),vec2(.06711,.00583))));
        vec2 cell=p*vec2(.86,1.71);
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 edge=min(fract(cell),1.-fract(cell));
        float joint=(1.-smoothstep(.007,.065,min(edge.x,edge.y)))*(1.-smoothstep(.035,.46,fwidth(cell.y)));
        diffuseColor.rgb*=.79+.18*grain+.042*sin(p.x*3.+cos(p.y*1.41))-.23*joint*step(.49,diffuseColor.r);
      `).replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.74*(1.-exp(-.00087*vFogDepth)));
        #endif`);
    };
    return mat;
  }
  function pave(T,g,soil,key){
    if(!keys.includes(key))return;
    const geo=g.children.find(o=>o.material===soil)?.geometry;if(!geo)return;
    const p=geo.attributes.position,uv=new Float32Array(p.count*2),idx=geo.index.array,I=[];
    for(let i=0;i<p.count;i++){
      const [u,v]=pixel(p.getX(i)+g.position.x,p.getZ(i)+g.position.z);
      uv[2*i]=u/1024;uv[2*i+1]=v/1024;
    }
    for(let j=0;j<idx.length;j+=3){
      const i=idx[j]*2,u=uv[i],v=uv[i+1];
      if(u>0&&u<1&&v>0&&v<.87)I.push(idx[j],idx[j+1],idx[j+2]);
    }
    if(!I.length)return;
    const road=new T.BufferGeometry();
    road.setAttribute('position',p);road.setAttribute('normal',geo.attributes.normal);
    road.setAttribute('uv',new T.BufferAttribute(uv,2));road.setIndex(I);
    const mesh=new T.Mesh(road,paving??=paint(T));mesh.userData.visualOnly=true;
    mesh.name='Kubachi Hotel · аллеи';mesh.receiveShadow=true;g.add(mesh);
    const club=parts.find(p=>p.type==='club');
    if(key===club.key){
      if(!signage){
        const c=document.createElement('canvas');c.width=1024;c.height=256;
        const ctx=c.getContext('2d');ctx.textAlign='center';ctx.fillStyle='#203244';
        ctx.font='bold 54px Arial';ctx.fillText('K U B A C H I',512,70);
        ctx.font='italic 117px Georgia';ctx.fillText('Sport     Club',512,205);
        ctx.beginPath();ctx.arc(513,165,47,0,PI*2);ctx.lineWidth=4;ctx.strokeStyle='#203244';ctx.stroke();
        ctx.beginPath();ctx.moveTo(476,177);ctx.lineTo(503,140);ctx.lineTo(522,165);ctx.lineTo(537,149);ctx.lineTo(550,177);ctx.stroke();
        signage=new T.MeshLambertMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide,alphaTest:.29});
      }
      for(const sign of [-1,1]){
        const [x,z]=club.p(11.53*sign,0);
        const board=new T.Mesh(new T.PlaneGeometry(10.2,2.55),signage);
        board.position.set(x-g.position.x,club.y+3.1,z-g.position.z);
        board.rotation.y=sign*PI/2-Math.atan2(club.s,club.c);
        board.userData.visualOnly=true;g.add(board);
      }
    }
  }

  function build(key,far,{face,polygon,stick,shade,mix,rise}){
    if(!keys.includes(key))return;
    const steel=0x26262a,white=0xe5ddd1,stone=0xb9a892,bronze=0x684831;
    for(const q of parts){
      if(q.key!==key)continue;
      const {p,w,d,y,type}=q;
      const at=(x,h,z)=>{const [X,Z]=p(x,z);return [X,y+h,Z]};
      const run=(a,b,t,col,id=10,h=t)=>stick(at(...a),at(...b),t,col,id,h);
      const path=(x,z,W,D)=>[p(x,z),p(x,z+D),p(x+W,z+D),p(x+W,z)];
      function quad(x,z,W,D,h,col,id=10){
        polygon(id,col,[at(x,h,z),at(x,h,z+D),at(x+W,h,z+D),at(x+W,h,z)],null,true);
      }
      const walls=(x,z,W,D,b,h,col,id=0)=>{
        const list=path(x,z,W,D);
        return list.map((a,j)=>{
          const f=face(a,list[(j+1)%4]);
          f.panel(f.L/2,y+b,f.L,h-b,0,shade(col,[.9,1,.95,.89][j]),id);return f;
        });
      };
      const box=(x,z,W,D,b,h,col,id=0,cap=col)=>{
        const f=walls(x,z,W,D,b,h,col,id);quad(x,z,W,D,h,cap,id);return f;
      };
      const strip=(f,s,b,W,H,col,o=.046,id=10)=>f.panel(s,y+b,W,H,o,col,id);
      function pane(f,s,b,W,H,n=2){
        strip(f,s,b,W,H,steel,.052,0);
        if(far)return;
        strip(f,s,b+.093,W-.184,H-.18,0xadc2c9,.098,15);
        for(let j=1;j<n;j++)strip(f,s+(j/n-.5)*W,b,.069,H,steel,.13);
        f.ledge(s,y+b-.014,W+.07,.064,.186,0x4c4942);
      }
      function light(f,s,b){
        if(far)return;
        f.ledge(s,y+b,.137,.29,.136,steel);
        for(const side of [-1,1])strip(f,s,b+side*.151-.032,.127,.065,0xffe0a1,.147,12);
        // Grazing light in both directions. The shader follows village dusk.
        for(let j=0;j<2;j++)strip(f,s,b-.85+j*.985,.55,.72,0xffe0a1,.022,17);
      }
      const ring=(x,z,r,h,c,id=10,count=20)=>{
        const a=i=>at(x+cos(i*2*PI/count)*r,h,z+sin(i*2*PI/count)*r);
        for(let j=0;j<count;j++)polygon(id,c,[at(x,h,z),a(j),a(j+1)],null,true);
      };
      function drum(x,z,r,b,h,col,top,id=0,n=20){
        for(let i=0;i<n;i++){
          const a=j=>p(x+r*cos(2*PI*j/n),z-r*sin(2*PI*j/n));
          const f=face(a(i),a(i+1));
          f.panel(f.L/2,y+b,f.L,h-b,0,col,id);
        }
        ring(x,z,r,h,top,id,n);
      }
      function roof(W,D,h,H,col){
        const peak=(j,k)=>at(j*W/2,h+H,0);
        for(const j of [-1,1]){
          polygon(5,col,[at(-W/2,h,j*D/2),at(W/2,h,j*D/2),peak(1),peak(-1)],null,true);
          polygon(0,white,[at(j*W/2,h,-D/2),at(j*W/2,h,D/2),peak(j)]);
          run([-W/2,h,j*D/2],[W/2,h,j*D/2],.155,steel,10,.23);
        }
      }
      if(type==='villa'){
        const half=w*.5,edge=d*.5;
        box(-half,-edge,w,d,-2.1,.145,0x95836f,3,stone);
        for(let k=0;k<2;k++){
          const b=.145+k*3.35,D=d-(k?3.16:0),h=b+3.35;
          const [left,f,right,back]=walls(-half,-edge,w,D,b,h,0xd7c9b0);
          box(-half-.064,-edge-.068,w+.128,D+.128,h-.113,h+.075,0xe4ddca,0,0xafa38f);
          for(const j of [-1,1])pane(f,w/2+j*2.85,b+.135,3.8,2.57,2);
          for(const s of [.51,half,w-.51])light(f,s,b+1.52);
          for(const f of [left,right]){
            pane(f,D*.47,b+.91,2.26,1.53);
            if(!k)pane(f,f===right?2.45:D-2.45,b+.125,1.33,2.53,1);
          }
          pane(back,2.73,b+1.26,1.86,1.08);pane(back,w-2.66,b+.82,2.23,1.59);
          if(!k){
            strip(back,half,.15,1.67,2.62,bronze,.09,0);light(back,half+1.11,1.83);
            strip(back,half-.67,1,.047,.61,white,.138);
            for(const s of [0,w]){
              run([s-half,3.55,edge],[s-half,4.52,edge],.068,steel);
              run([s-half,4.52,edge],[s-half,4.52,edge-3.24],.057,steel);
              run([s-half,3.69,edge],[s-half,3.69,edge-3.24],.063,steel);
            }
            strip(f,half,3.64,w,.84,0x687d80,.033,0);
            for(let j=0;j<=6;j++)strip(f,w*j/6,3.56,.04,.981,steel,.075);
            f.ledge(half,y+4.519,w,.062,.1,steel);
          }
        }
        // Raised white coping around a recessed roof, two separate terrace suites.
        walls(-half,-edge,w,d-3.16,6.88,7.23,0xded6c4);
        for(const j of [-1,1]){
          run([j*half,7.22,-edge],[j*half,7.22,edge-3.16],.24,white,0,.07);
          if(!far){
            box(2.84*j-.54,edge-1.92,1.08,.73,3.59,3.72,bronze,10);
            for(const side of [-1,1])box(2.84*j+side-.26,edge-1.86,.52,.56,3.59,4.059,0x846444,10);
          }
        }
        for(const z of [-edge,edge-3.16])run([-half,7.22,z],[half,7.22,z],.26,white,0,.07);
      }
      if(type==='field'||type==='padel'){
        const small=type==='padel',W=w*.5,D=d*.5,H=small?3.6:5.6;
        box(-W-.45,-D-.46,w+.9,d+.92,-.55,.046,0x927c62,0,small?0xb43c22:0x274938);
        const line=(x,z,X,Z,c=white,t=.078,h=.066)=>{
          const dx=X-x,dz=Z-z,r=t*.5/(hypot(dx,dz)||1),a=dz*r,b=dx*r;
          polygon(10,c,[at(x+a,h,z-b),at(X+a,h,Z-b),at(X-a,h,Z+b),at(x-a,h,z+b)],null,true);
        };
        function loop(x,z,r,c,start=0,end=2*PI){
          for(let j=0;j<28;j++){
            const a=start+(end-start)*j/28,b=start+(end-start)*(j+1)/28;
            line(x+r*cos(a),z+r*sin(a),x+r*cos(b),z+r*sin(b),c);
          }
        }
        // Open gates beside the centre line. A cut-out grid shares one draw call.
        function net(a,b,h,solid=true){
          const f=face(p(...a),p(...b)),n=Math.ceil(f.L/2.63);
          if(!far){
            if(solid)polygon(8,steel,[f.at(0,y+.04),f.at(f.L,y+.04),f.at(f.L,y+h),f.at(0,y+h)]);
          }
          for(let j=0;j<=n;j++)stick(f.at(f.L*j/n,y+.04),f.at(f.L*j/n,y+h),.081,steel,0);
          for(const k of [.1,h*.49,h])stick(f.at(0,y+k),f.at(f.L,y+k),.052,steel,10);
        }
        for(const j of [-1,1]){
          line(j*W,-D,j*W,D);line(-W,j*D,W,j*D);
          net([j*(W+.21),-D-.21],[j*(W+.21),D+.21],H);
          for(const i of [-1,1]){
            net([.87*i,j*(D+.21)],[(W+.21)*i,j*(D+.21)],H);
            const x=i*(W-2.6),z=j*(D+.33);
            run([x,0,z],[x,H+1.26,z],.126,steel,0);
            run([x,H+1.25,z],[x,H+1.25,z-j*.62],.106,steel);
            run([x-.45,H+1.17,z-j*.63],[x+.45,H+1.17,z-j*.63],.43,steel,10,.12);
            run([x-.41,H+1.09,z-j*.63],[x+.41,H+1.09,z-j*.63],.37,0xffe0a1,12,.06);
          }
          if(small)line(j*6.95,-D,j*6.95,D);
          else{
            line(j*(W-3.1),-4,j*(W-3.1),4);
            for(const i of [-1,1]){
              line(j*W,i*4,j*(W-3.1),i*4);
              run([j*W,.07,i*1.52],[j*W,2.1,i*1.52],.093,white,0);
            }
            run([j*W,2.1,-1.52],[j*W,2.1,1.52],.104,white,0);
            run([j*(W-.53),3.12,-.91],[j*(W-.53),3.12,.91],.082,white,10,1.06);
            run([j*(W-.6),2.88,0],[j*(W-1.08),2.88,0],.49,0xa54221,10,.058);
            loop(j*W,0,5.63,0xe3b041,PI/2*j,PI/2*j+PI);
          }
        }
        if(small){line(-7,0,7,0);net([0,-D],[0,D],.91);run([0,.963,-D],[0,.963,D],.06,white)}
        else{line(0,-D,0,D);loop(0,0,2.44,white)}
      }
      if(type==='club'){
        // Linked white fabric arches with a smaller side hall.
        function arch(offset,L,r,H){
          const steps=far?10:28;
          const pt=(s,k)=>at(s*L/2,.32+H*sin(PI*k/steps),offset+r*cos(PI*k/steps));
          for(let j=0;j<steps;j++){
            const col=j%3===0?0xd4d8d6:0xe9ebe5;
            polygon(0,col,[pt(-1,j),pt(-1,j+1),pt(1,j+1),pt(1,j)],null,true);
            for(const s of [-1,1]){
              polygon(0,0xd3dadb,[pt(s,j),pt(s,j+1),at(s*L/2,.31,offset)]);
              stick(pt(s,j),pt(s,j+1),.115,0x9ca6a8);
            }
          }
          walls(-L/2,offset-r,L,r*2,-.77,.33,0x878a88);
        }
        arch(-4.2,17,5.6,4.9);arch(2.1,23,7.14,6.12);
        for(const j of [-1,1]){
          const f=face(p(11.5*j,4.52*j+2.1),p(11.5*j,-4.52*j+2.1));
          strip(f,4.52,.23,9.04,.144,0x4e636f);
        }
      }
      if(type==='golf'){
        const N=28;
        const arc=(j,t)=>{
          const a=j*PI*2/N,r=1+.09*sin(a*3+q.u)+.12*cos(a*2+q.v);
          return at(cos(a)*r*(4.59-t),t?.059:.074,sin(a)*r*(2.27-t));
        };
        for(let l=0;l<2;l++)for(let j=0;j<N;j++){
          const a=arc(j,l*.36),b=arc(j+1,l*.36);
          if(!l)polygon(0,0x3c6830,[at(0,.077,0),a,b],null,true);
          else polygon(10,0x78984c,[a,b,arc(j+1,0),arc(j,0)],null,true);
        }
        ring(2.52,0,.129,.091,steel);
        run([2.52,.064,0],[2.52,1.52,0],.035,steel);
        for(let i=0;i<4;i++)for(let j=0;j<3;j++){
          const f=(i,j)=>at(2.52+.126*i,1.54-.118*j-.02*i,.063*sin(i*1.46));
          polygon(10,(i+j)%2?white:0xb12c22,[f(i,j),f(i+1,j),f(i+1,j+1),f(i,j+1)]);
        }
        quad(-3.97,-.74,1.59,1.3,.085,0x758542);
      }
      if(type==='pond'){
        // Rounded triangular basin, with a lowered reflecting surface, a lip
        // following its entire shoreline and an open view from the deck.
        const knots=[[620,271],[655,244],[687,231],[701,239],[704,265],[693,305],[681,321],[647,309],[621,289]];
        const shore=[];
        for(let i=0;i<knots.length;i++){
          const a=knots[i],b=knots[(i+1)%knots.length],c=knots[(i+2)%knots.length];
          for(let j=0;j<5;j++){
            const t=j/5;
            const [u,v]=a.map((e,k)=>.5*(1-t)**2*e+(.5+t-t*t)*b[k]+.5*t*t*c[k]);
            shore.push(world(u,v));
          }
        }
        const mid=at(0,.108,0);
        const corner=(j,s,h)=>{const [x,z]=shore[j%shore.length];return [q.x+(x-q.x)*s,y+h,q.z+(z-q.z)*s]};
        for(let j=0;j<shore.length;j++){
          const a=corner(j,1,.1),b=corner(j+1,1,.1);
          polygon(far?0:9,0x254652,[mid,a,b],null,true);
          polygon(0,stone,[a,b,corner(j+1,1,.459),corner(j,1,.459)]);
          polygon(0,0xe2cbae,[corner(j,1,.46),corner(j+1,1,.46),corner(j+1,1.092,.46),corner(j,1.092,.46)],null,true);
          polygon(0,0x897865,[corner(j,1.092,.46),corner(j+1,1.092,.46),corner(j+1,1.092,-2),corner(j,1.092,-2)]);
          if(!far)stick(corner(j,1,.462),corner(j,1.09,.462),.032,0x887968,10,.018);
        }
        box(12,-10.9,10,3.8,.29,.57,bronze);
        for(const x of [12.26,16.9,21.8])for(const z of [-10.7,-7.3])run([x,-4,z],[x,.57,z],.22,bronze,0);
        for(let j=0;j<35;j++)run([12.1+j*.286,.579,-10.8],[12.1+j*.286,.579,-7.2],.013,steel,10,.013);
      }
      if(type==='reception'||type==='annex'){
        const inn=type==='annex',h=inn?5.93:3.47;
        const sides=walls(-w/2,-d/2,w,d,-.86,h,inn?0xbfac91:0xd9c7a6);
        for(const f of [sides[1],sides[3]]){
          const n=inn?9:3;
          for(let j=0;j<n;j++){
            const s=w*(j+.5)/n;
            if(j===floor(n/2)){
              strip(f,s,0,1.98,2.52,steel,.06,0);
              pane(f,s,.09,1.76,2.29);light(f,s+1.26,1.88);
            }else pane(f,s,.59,inn?1.95:2.79,1.72);
            if(inn)pane(f,s,3.55,1.91,1.75);
          }
          f.ledge(w/2,y+2.7,w+.12,.22,.52,bronze);
        }
        for(const i of [0,2])pane(sides[i],d/2,.84,2.65,1.62);
        roof(w+.74,d+.67,h,1.53,inn?0x47474b:0xaf4637);
      }
      if(type==='terrace'){
        // Garden side under the gable. Stay inside the bend of the south road.
        const f=box(-19.1,10.36,38.2,3.63,-1,3.86,0xb8ab94,0,0xa89b83)[1];
        for(let j=0;j<12;j++)pane(f,(j+.5)*38.2/12,.47,3.11,2.98);
        f.ledge(19.1,y+3.77,38.62,.24,.63,white,0);
        for(let i=0;i<20;i++)strip(f,(i+.5)*1.91,3.86,.053,1,steel);
        for(const h of [3.99,4.81])f.ledge(19.1,y+h,38.2,.059,.074,steel);
      }
      if(type==='bath'){
        const sides=box(-13.5,-4.5,27,9,-1.7,3.62,0x966742,0,0xdfd7c6);
        for(const f of [sides[1],sides[3]]){
          for(let j=0;j<7;j++){
            pane(f,2.1+j*3.79,.265,3.2,2.84);
            light(f,.36+j*3.79,1.8);
          }
          f.ledge(13.5,y+3.52,27.7,.263,.69,steel);
        }
        for(const f of [sides[0],sides[2]])pane(f,4.5,.38,6.8,2.76,4);
        box(-8,-9.41,16,5.02,-.7,.16,bronze);
        for(let j=0;j<49;j++)run([j*.322-7.9,.172,-9.37],[j*.322-7.9,.172,-4.52],.016,steel,10,.012);
        for(const j of [-1,1]){
          drum(j*2.7,-6.8,1.98,.14,1.08,0x614639,0xaf8051);
          ring(j*2.7,-6.8,1.71,1.095,0x294952,0);
          for(let k=0;k<2;k++)drum(j*2.7,-6.8,2,.29+k*.55,.36+k*.55,steel,0x614639,10);
          run([10*j,3.58,-1],[10*j,5.19,-1],.46,steel,0);
        }
      }
      if(type==='lookout'){
        const n=12;
        drum(0,0,4.13,-1.19,5.92,0xb19e83,0x62544b,1,n);
        drum(0,0,4.51,5.91,6.15,0x766454,0xaf9981,0,n);
        drum(0,0,4.62,9.12,9.44,steel,0x936348,0,n);
        for(let i=0;i<n;i++){
          const a=j=>p(4.09*cos(-2*PI*j/n),4.09*sin(-2*PI*j/n));
          const f=face(a(i),a(i+1));
          if(i===2||i===8)strip(f,f.L/2,.02,1.51,2.69,steel,.07,0);
          if(i%2===0)pane(f,f.L/2,3.56,.59,1.32,1);
          strip(f,f.L/2,6.14,f.L,3.02,steel,.041,0);
          pane(f,f.L/2,6.29,f.L-.173,2.71,1);
          polygon(0,0x90412d,[f.at(0,y+9.44,.47),f.at(f.L,y+9.44,.47),at(0,11.31,0)],null,true);
        }
        drum(0,6.39,.89,.02,.46,steel,0x51362b,0);
        for(const j of [-1,1])run([-1.43,.451,6.39+j*1.72],[1.43,.451,6.39+j*1.72],.55,bronze,0,.39);
      }
    }
  }

  // Special surfaces use batched geometry and the same clock as the village.
  const surfaces=new WeakMap();
  function finish(T,mats,dusk,time){
    if(surfaces.has(mats))return surfaces.get(mats);
    const shader=(body,blend=false)=>new T.ShaderMaterial({
      uniforms:{time,dusk},side:T.DoubleSide,transparent:blend,depthWrite:!blend,
      blending:blend?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`varying vec3 P;varying vec2 V;
        void main(){P=(modelMatrix*vec4(position,1.)).xyz;V=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:`varying vec3 P;varying vec2 V;uniform float dusk,time;
        void main(){float dist=distance(cameraPosition,P); `+body+`}`
    });
    const grid=shader(`
      vec2 p=vec2(dot(P.xz,vec2(.913,.653)),P.y)*7.5;
      vec2 r=abs(fract(p)-.5)/max(fwidth(p),vec2(.002));
      float a=1.-smoothstep(.15,.83,min(r.x,r.y));
      gl_FragColor=vec4(vec3(.087,.113,.121),mix(a*.77,.12,smoothstep(6.,31.,dist)));`);
    grid.transparent=true;grid.depthWrite=false;
    const glow=shader(`
      vec2 v=abs(V-.5)*2.;
      float edge=1.-smoothstep(.12,1.,v.x/(.25+v.y*.87));
      gl_FragColor=vec4(1.,.839,.565,dusk*edge*(1.-v.y)*.87);`,true);
    const water=shader(`
      vec2 uv=P.xz;
      float ripple=sin(uv.x*14.+sin(uv.y*2.+time)*2.+time)*.046+sin(uv.y*21.-time*2.3)*.035;
      float f=1.-abs(normalize(cameraPosition-P).y);
      vec3 c=mix(vec3(.055,.185,.217),vec3(.397,.572,.635),clamp(f*f+ripple,0.,1.));
      gl_FragColor=vec4(c*(1.-.77*dusk),1.);`);
    const result={8:grid,9:water,7:glow};surfaces.set(mats,result);return result;
  }
  return {keys,world,parts,grade,clear,pave,build,finish};
})();
