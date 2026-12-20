// Две общие текстуры. Портреты для дневника и для сетки берутся из одной ячейки.
window.KubachiAtlas=(()=>{
  const faces='FACES_WEBP',motors='MOTORS_WEBP';
  const ids=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,9,0,7,12,8,5,10];
  document.documentElement.style.setProperty('--faces','url("'+faces+'")');
  function portrait(k){
    const i=ids[k];
    return '<i class="portrait" style="background-position:'+((i%4)*100/3)+'% '+((i>>2)*100/3)+'%"></i>';
  }
  function paint(T,mat,clock){
    const tex=new T.TextureLoader().load(faces);
    tex.anisotropy=4;
    const fabric=new T.TextureLoader().load('FABRIC_WEBP');
    mat.onBeforeCompile=shader=>{
      shader.uniforms.villageTime=clock;
      shader.uniforms.fabric={value:fabric};
      shader.uniforms.gallery={value:tex};
      shader.vertexShader='attribute vec4 portrait; varying vec3 faceUV; uniform float villageTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=mod(villageTime+modelMatrix[3].x*.137+modelMatrix[3].z*.09,4.3);
        faceUV=portrait.xyz;
        faceUV.y+=portrait.w*(1.-smoothstep(.022,.11,abs(phase-2.1)));
      `);
      shader.fragmentShader='varying vec3 faceUV; uniform sampler2D gallery,fabric;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          if(faceUV.z>0.0) diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(gallery,faceUV.xy).rgb,faceUV.z);
          if(faceUV.z<0.0){
            float grain=texture2D(fabric,faceUV.xy).r;
            diffuseColor.rgb*=faceUV.z< -2.5 ? grain*1.1 : (faceUV.z< -1.5 ? .24+grain*1.33 : .35+3.1*grain);
          }`)
        .replace('#include <output_fragment>','outgoingLight+=diffuseColor.rgb*.19;\n#include <output_fragment>');
    };
  }
  // Профиль в метрах, последняя координата — положение на исходном портрете.
  function head(T,id,width,woman,beard,mask){
    const rows=[[1.305,.004,.008,.062,.978],[1.32,.047,.056,.063,.92],[1.346,woman?.074:.087,.094,.033,.839],
      [1.38,.104,.113,.014,.717],[1.422,.117,.126,.005,.608],[1.452,.125,.133,0,.5],
      [1.47,.125,.134,-.003,.433],[1.50,.124,.134,-.006,.348],[1.548,.129,.142,-.011,.209],
      [1.602,.115,.123,-.014,.073],[1.64,.067,.078,-.02,.032],[1.65,.004,.004,-.02,.02]];
    const count=56,pts=[],ix=[];
    const eye=[.437,.449,.428,.432,.433,.446,.46,.45,.414,.439,.418,.456,.456,.406,.461,.461][id];
    const clamp=v=>Math.max(0,Math.min(1,v));
    for(let r=0;r<rows.length-1;r++){
      const steps=r===rows.length-2?2:Math.ceil((rows[r+1][0]-rows[r][0])/.008);
      for(let j=0;j<steps;j++){
        const [y,rx,rz,cz,h]=rows[r].map((v,i)=>v+(rows[r+1][i]-v)*j/steps);
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count,s=Math.sin(a),c=Math.cos(a),x=rx*s*width,u=Math.abs(x);
          const bump=(dx,dy,w,d)=>Math.exp(-(((u-dx)/w)**2+((y-dy)/d)**2));
          const relief=.025*bump(0,1.456,.016,.044)+.027*bump(0,1.427,.019,.014)
            +.009*bump(.019,1.421,.011,.008)-.009*bump(.047,1.469,.026,.014)
            +.008*bump(.066,1.439,.032,.023)+.006*bump(.045,1.495,.033,.012)
            +.007*bump(0,1.382,.04,.012)+.005*bump(0,1.346,.04,.016);
          const v=pts.length/3,w=i===count-1?v-count+1:v+1;
          pts.push(x,y,cz+rz*c+Math.max(c,0)*relief);
          if(v>=count)ix.push(v-count,w-count,v,v,w-count,w);
          const tx=.5+s*(.296+.04*s*s)*Math.min(1,rx/.116);
          const ty=h+(eye-.433)*clamp(1-Math.abs(h-.433)*3)-(beard?0:.022)*clamp((h-.7)*4);
          const alpha=clamp((c-.03)*3.3)*clamp((y-1.306)*100)*clamp((1.61-y)*23);
          mask.push((id%4+tx)/4,1-((id>>2)+ty)/4,alpha,.014*bump(.054,1.469,.029,.012));
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setIndex(ix);g.computeVertexNormals();return g;
  }
  let shared;
  function garage(T){
    if(shared)return shared;
    const map=new T.TextureLoader().load(motors);map.anisotropy=4;
    const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
    const cache=new Map();
    function build(key,draw){
      if(!cache.has(key)){
        const pts=[],uv=[],color=[],ix=[];
        function point(p,u,v,l){
          pts.push(...p);uv.push(u/740,1-v/740);color.push(l,l,l);
        }
        function panel(corners,rect,light=1){
          const [a,b,c,d]=rect,n=pts.length/3;
          point(corners[0],a,b,light);point(corners[1],c,b,light);
          point(corners[2],c,d,light);point(corners[3],a,d,light);
          ix.push(n,n+1,n+2,n,n+2,n+3);
        }
        function disc(x,y,z,r,cell,side=false){
          const n=pts.length/3,center=92.5+185*cell;
          point([x,y,z],center,95,1);
          for(let i=0;i<32;i++){
            const a=i*Math.PI/16,s=Math.sin(a),c=Math.cos(a);
            point([x+(side?0:r*c),y+r*s,z+(side?r*c:0)],center+90*c,95-92*s,1);
            ix.push(n,n+i+1,n+(i+1)%32+1);
          }
        }
        draw(panel,disc);
        const g=new T.BufferGeometry();
        for(const [k,a,b] of [['position',pts,3],['color',color,3],['uv',uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,b));
        g.setIndex(ix);cache.set(key,g);
      }
      return new T.Mesh(cache.get(key),material);
    }
    function wheels(type){
      const cell=[0,3,7].includes(type)?2:1;
      return build('rim'+cell,(_,disc)=>{for(const s of [-1,1])disc(.848*s,0,0,.201,cell,true);});
    }
    function details(type,base,end,front,back,top,roof){
      return build(type,(panel,disc)=>{
        const classic=type===4,bus=type===6,old=classic||bus||type===5;
        function flat(x,y,z,w,h,rect){
          panel([[x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z]],rect);
        }
        flat(0,classic?.62:.568,1.83,classic?.35:.397,classic?.099:.095,old?[4,372,365,552]:[376,373,735,550]);
        for(const s of [-1,1]){
          flat(.58*s,.653,-1.849,s*.168,.093,[3,193,366,366]);
          if(old){
            for(const x of classic?[.46,.646]:[.558])disc(s*x,.619,1.881,.089,0);
            if(!classic)flat(s*.592,.797,1.826,s*.115,.03,[291,207,350,350]);
          }else flat(.57*s,.616,1.822,s*.165,.089,[374,195,737,365]);
        }
        // Стёкла повторяют наклон кузова. Стойки, дворники и рамки остаются поверх.
        const lo=bus?.19:.045,hi=bus?.68:.945;
        function pane(t,s,side){
          const x=.759-.092*t,y=base-.012+(top-base+.012)*t;
          const f=front+(roof-front)*t,b=end+(back-end)*t;
          if(side)return [side*(x+.005),y,s>0?f-.147:b+.147];
          return [s*(x-.145),y,f+.005];
        }
        panel([pane(hi,-1),pane(hi,1),pane(lo,1),pane(lo,-1)],[6,562,365,735],.71);
        for(const s of [-1,1]){
          panel([pane(hi,-1,s),pane(hi,1,s),pane(lo,1,s),pane(lo,-1,s)],[376,562,734,733],.55);
        }
        if(type!==2)panel([[-.51,top-.04,back-.012],[.51,top-.04,back-.012],[.599,base+.014,end-.006],[-.599,base+.014,end-.006]],[378,569,731,731],.58);
      });
    }
    // У исходных моделей собственная подвеска. Используем уже обновляемые кости и матрицы колёс.
    function retrofit(car){
      const w=car?.wheels;
      if(w?.isInstancedMesh&&car.dims){
        const rim=build('cabrio',(_,disc)=>{
          for(const s of [-1,1])disc(s*.126,0,0,car.dims.wheelR*.778,2,true);
        });
        const mesh=new T.InstancedMesh(rim.geometry,material,4);
        mesh.instanceMatrix=w.instanceMatrix;mesh.frustumCulled=false;
        w.add(mesh);
      }else if(w?.fl?.spin){
        for(const wheel of Object.values(w)){
          const s=Math.sign(wheel.x);
          const rim=build('sedan'+s+wheel.front,(_,disc)=>disc(s*(wheel.front?.122:.132),0,0,wheel.r*.778,1,true));
          wheel.spin.add(rim);
        }
      }
    }
    return shared={details,wheels,retrofit};
  }
  return {ids,paint,portrait,head,garage};
})();
