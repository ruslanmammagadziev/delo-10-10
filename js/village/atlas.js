// Рисованные черты лица на плавном объёмном профиле. Свет и тени даёт сцена.
window.KubachiAtlas=(()=>{
  const motors='MOTORS_WEBP';
  const ids=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,9,0,7,12,8,5,10];
  // Лицо закреплено за жителем, костюм можно менять независимо.
  const roster={
    square0:2,square1:3,square2:4,barista_fox:12,cafe_hedgehog:28,cafe_hare:16,
    badger:13,baker_bunny:10,spring_hedgehog:7,mouse:17,granny_hedgehog:9,
    teacher_fox:18,pupil_bunny:15,pupil_kitten:14,herald_rooster:0,bear_craft:8,
    goat_grocer:19,lamb_cloth:20,squirrel_nuts:21,owl_keeper:22,kmb_raccoon:26,kmb_ram:27,
    hotel_goat:29,hotel_raccoon:30,hotel_otter:23,hotel_bear:31,hotel_marmot:32,
    wed_bride:11,wed_groom:33,wed_zurna:34,wed_drum:35,wed_aunt:24,wed_kid:15,
    pool_swimmer:25,guest0:16,guest1:36,guest2:19,guest3:37,kid2:15
  };
  [5,1,38,6,39,22,26,17,27,18,28,20,29,23,32,30].forEach((id,i)=>roster['road'+i]=id);
  [5,0,25,4,6,1,21,2].forEach((id,i)=>roster['dancer'+i]=id);
  [36,37,38,39].forEach((id,i)=>roster['mask'+i]=id);
  const face=(k,key,child=false)=>child?(k===6?14:15):roster[key]??ids[k];
  const traits=Array.from({length:40},(_,id)=>{
    const woman=[5,6,9,11,12,14].includes(id)||id>=16&&id<=25,kid=id===14||id===15;
    const old=[3,9,13,22,26,31,39].includes(id);
    const beard=[0,2,3,8,13,26,27,29,31,32,34,38,39].includes(id);
    const skin=['#cd8660','#e2a37b','#c2835f','#c58f70','#d89771','#dda27e','#d59a75','#e2ae86','#bc7959','#c18b69','#b87353','#e7ad8c','#d8906d','#ba805d','#edb792','#dc9a71',
      '#e8ab84','#c18465','#d59a72','#c78561','#e3a47a','#ecc19a','#ba7854','#cf875f','#dda780','#cc926c','#ae765b','#bb805f','#df9d75','#af7352','#dba180','#c49070','#ba704e','#de9665','#c6845e','#d3a47e','#cc8b66','#efb48d','#bf855e','#d49b74'][id];
    const hair=old&&!woman?'#55443a':['#221917','#462820','#241a20','#371f19','#50312a'][id%5];
    return {woman,kid,old,beard,skin,hair,wide:.915+.033*((id*5)%7),jaw:.82+.067*((id*5)%6),
      nose:.77+.088*((id*7)%6),brow:((id*11)%9-4)*.048};
  });
  const faces=document.createElement('canvas');faces.width=2048;faces.height=1280;
  const icons=document.createElement('canvas');icons.width=1024;icons.height=640;
  const ctx=faces.getContext('2d'),badge=icons.getContext('2d');
  for(let id=0;id<40;id++){
    const {woman,kid,old,beard,skin,hair,wide,jaw,brow,nose}=traits[id];
    const x=id%8*256,y=(id>>3)*256;
    ctx.save();ctx.translate(x+128,y);ctx.beginPath();ctx.rect(-128,0,256,256);ctx.clip();
    const fill=(color,path)=>{ctx.fillStyle=color;ctx.fill(new Path2D(path));};
    const line=(color,w,path)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke(new Path2D(path));};
    const oval=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();};
    function wash(x,y,w,h,color){
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      oval(g,0,0,1,1);ctx.restore();
    }
    ctx.fillStyle=skin;ctx.fillRect(-128,0,256,256);
    wash(0,96,99,146,'#ffdfab62');wash(0,55,57,42,'#ffdaa442');
    if(beard){
      ctx.save();ctx.translate(0,id%3===0?-9:id%3===1?4:0);
      ctx.globalAlpha=id%4===2?.58:.96;
      fill(hair,'M-98 102 Q-82 159 -43 170 Q-25 170 -20 190 Q0 202 20 190 Q25 170 43 170 Q82 159 98 102 L116 255 H-116Z');
      ctx.restore();
      wash(0,198,65,43,'#b1805c65');
      for(let j=0;j<74;j++){
        const a=(j*37%107)-53,b=196+26*Math.sin(j*12.4)**2;
        line('#edd8b42b',1.1,'M'+a+' '+b+' q-2 3 -1 7');
      }
    }
    for(const s of [-1,1]){
      ctx.save();ctx.scale(s,1);
      wash(48,141,33,27,woman||kid?'#d0454366':'#bd4e353d');
      wash(30,107,36,23,'#8339226e');
      wash(14,137,11,28,'#953c2845');
      ctx.save();ctx.translate(29+(id*3)%9,109+id%5);ctx.rotate(-.17+(id%6)*.054);
      ctx.scale(kid?1.1:.87+(id%5)*.067,kid?1.18:old?.8:.78+((id*3)%7)*.073);
      const eye='M-16 2 Q-4 -13 16 -2 Q3 11 -16 2Z';
      fill('#fff0d8',eye);
      ctx.save();ctx.clip(new Path2D(eye));
      oval('#281c22',-1,0,7.7,8.2);oval(['#623821','#59472e','#77492b','#42271d','#34211b'][id%5],-1,1,6.6,6);
      oval('#201b21',-1,-1,4.8,6);oval('#fff6de',-3,-2,2.1,2.1);oval('#fdd496',2,3,1,1);
      ctx.restore();
      line('#422421',woman?2.8:2,'M-16 2 Q-4 -12 16 -2 l3 -2');
      line('#8b4937',.85,'M-14 3 Q2 10 13 0');
      line('#71392888',1.4,'M-15 -5 Q-3 -16 13 -8');
      if(old)line('#73432d8a',1.1,'M-11 8 Q1 16 15 6 M16 2 l7 2 M16 5 l6 5');
      ctx.translate(0,-15-(id%7));ctx.rotate(brow);
      ctx.scale(1+((id*2)%5)*.028,.76+((id*3)%5)*.18);
      fill(hair,woman?'M-20 0 Q-1 -12 21 -2 Q7 -5 -15 4Z':'M-21 -3 Q-3 -10 15 -6 L22 0 Q5 -4 -16 4Z');
      ctx.restore();ctx.restore();
    }
    ctx.save();ctx.translate(0,150);ctx.scale(nose,1);ctx.translate(0,-150+id%5-2);
    wash(0,146,16,11,'#fff2c37a');
    line('#90452fe0',1.8,'M-10 154 Q-6 152 -3 156 M10 154 Q6 152 3 156');
    line('#8b3d2877',1.3,'M-13 148 Q-18 155 -11 157 M13 148 Q18 155 11 157');
    ctx.restore();
    if(id%6===1)oval('#693929b5',52,153,2,2);
    if(id%7===2)for(let j=0;j<19;j++)oval('#8a49394a',(j*37)%119-61,129+(j*17)%15,1.55,1.35);
    if(old)line('#743f2a52',1.3,'M-28 67 Q-4 71 29 66 M-27 73 Q3 77 24 72 M-18 159 Q-28 169 -28 182 M18 159 Q28 169 28 182');
    ctx.save();ctx.translate(0,180);ctx.scale(.78+(id%6)*.084,.7+((id*3)%7)*.105);ctx.translate(0,-180+id%5-2);
    const smile=woman?'#b45148':'#a55540';
    wash(0,194,19,8,'#77352446');
    fill(smile,'M-26 178 Q-12 181 -5 178 L0 180 L5 178 Q13 181 26 178 Q2 201 -26 178');
    line('#622d29',1.85,'M-26 178 Q-2 189 26 178');
    line('#fac5a0',1.2,'M-7 187 Q0 189 6 187');
    ctx.restore();
    if(id===35||id===37)fill(hair,'M0 166 Q-28 161 -41 188 Q-17 178 0 173 Q17 178 41 188 Q27 161 0 166');
    if(beard||id===10)fill(hair,'M0 166 Q-23 157 -35 184 Q-14 179 0 172 Q14 179 35 184 Q23 157 0 166');
    ctx.restore();
    badge.save();badge.translate(x/2,y/2);
    badge.fillStyle=['#bca57f','#739391','#ba8061'][id%3];badge.fillRect(0,0,128,128);
    badge.beginPath();badge.rect(0,0,128,128);badge.clip();
    const cloth=['#203641','#663c40','#31555a','#6d493d','#484053','#28544f','#8b483a'][id%7];
    const veil=[5,9,11,17,19,21,22,24,25].includes(id);
    const shape=(c,d)=>{badge.fillStyle=c;badge.fill(new Path2D(d));};
    const arc=(c,x,y,a,b)=>{badge.fillStyle=c;badge.beginPath();badge.ellipse(x,y,a,b,0,0,7);badge.fill();};
    shape(cloth,'M0 128 Q8 109 51 104 H77 Q120 109 128 128');
    shape(skin,'M49 86 H79 L81 111 Q64 130 47 111Z');
    shape('#57372c57','M49 92 H79 V107 Q63 120 49 112Z');
    badge.translate(64,kid?64:57);badge.scale(wide*(kid?.75:.84),kid?.77:.84);badge.translate(-64,-64);
    if(woman)shape(veil?cloth:hair,'M3 151 Q17 121 10 75 C-3 -23 131 -23 118 75 Q111 121 125 151 L85 136 Q110 104 93 71 H35 Q18 104 43 136Z');
    arc(hair,64,52,48,51);
    for(const s of [-1,1])arc(skin,64+s*44,69,5.8,11);
    badge.save();
    badge.beginPath();badge.moveTo(19,63);badge.bezierCurveTo(17,-5,112,-5,109,63);
    badge.bezierCurveTo(107,95,64+jaw*34,122,64,125);badge.bezierCurveTo(64-jaw*34,122,21,96,19,63);badge.clip();
    badge.drawImage(faces,x+41,y+16,174,220,16,5,96,120);
    badge.restore();
    if(woman){
      const part=[42,64,80][id%3];
      shape(hair,'M16 85 Q1 -14 84 6 Q121 14 111 83 Q109 40 '+part+' 22 Q41 44 27 42Z');
      if(veil){
        const edge=id===11?'#f6dfba':['#c48a4b','#a26359','#b79d73'][id%3];
        shape(edge,'M7 126 Q16 99 11 70 C1 -26 127 -26 117 70 Q112 99 121 126 L98 144 C122 44 102 17 64 12 C26 17 6 44 30 144Z');
        shape(id===11?'#f9ead9':cloth,'M0 146 Q11 103 8 70 C0 -29 128 -29 120 70 Q117 103 128 146 L104 148 C124 39 104 13 64 8 C24 13 4 39 24 148Z');
      }else for(const s of [-1,1])arc('#efc272',64+s*46,81,3,4);
    }else{
      if(id%4===0)for(let j=0;j<8;j++)arc(hair,28+j*10,33-17*Math.sin(Math.PI*j/7),12,14);
      else shape(hair,[
        '', 'M16 58 Q11 7 53 7 Q91 -6 106 27 Q89 19 78 26 Q42 42 28 31Z',
        'M16 60 Q10 5 60 2 Q109 1 111 58 L96 29 Q64 24 32 29Z',
        'M17 56 Q13 -3 69 3 Q109 6 111 58 L93 31 Q63 14 37 33Z'][id%4]);
      if([7,10,32,36].includes(id)){
        shape(cloth,'M12 39 Q18 0 53 -2 H75 Q109 0 116 39 Q64 25 12 39Z');
        shape('#dbb178','M12 39 Q64 24 116 39 L115 42 Q64 28 13 42Z');
      }
    }
    if([3,4,9,16,18,22,26,28].includes(id)){
      badge.lineWidth=2.3;badge.strokeStyle='#412d25';
      for(const s of [-1,1]){
        badge.beginPath();badge.ellipse(64+s*19,57,15,old?13:10,0,0,7);badge.stroke();
      }
      badge.stroke(new Path2D('M30 54 L17 49 M60 55 Q64 52 68 55 M98 54 L111 49'));
    }
    badge.restore();
  }
  document.documentElement.style.setProperty('--faces','url("'+icons.toDataURL()+'")');
  function portrait(k,child=false,key){
    const i=face(k,key,child);
    return '<i class="portrait" style="background-position:'+((i%8)*100/7)+'% '+((i>>3)*25)+'%"></i>';
  }
  function paint(T,mat,clock){
    const tex=new T.CanvasTexture(faces);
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
            diffuseColor.rgb*=faceUV.z< -2.5 ? grain*1.1 : (faceUV.z< -1.5 ? .66+grain*.62 : .68+1.24*grain);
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
    const {jaw,nose}=traits[id];
    const count=44,pts=[],ix=[];
    const clamp=v=>Math.max(0,Math.min(1,v));
    for(let r=0;r<rows.length-1;r++){
      const steps=r===rows.length-2?2:Math.ceil((rows[r+1][0]-rows[r][0])/.008);
      for(let j=0;j<steps;j++){
        const [y,rx,rz,cz,h]=rows[r].map((v,i)=>v+(rows[r+1][i]-v)*j/steps);
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count,s=Math.sin(a),c=Math.cos(a),x=rx*s*width*(1+(jaw-1)*clamp((1.455-y)/.10)),u=Math.abs(x);
          const bump=(dx,dy,w,d)=>Math.exp(-(((u-dx)/w)**2+((y-dy)/d)**2));
          const relief=.019*nose*bump(0,1.456,.018*nose,.043)+.021*nose*bump(0,1.427,.021*nose,.015)
            +.009*bump(.019,1.421,.011,.008)-.009*bump(.047,1.469,.026,.014)
            +.008*bump(.066,1.439,.032,.023)+.006*bump(.045,1.495,.033,.012)
            +.007*bump(0,1.382,.04,.012)+.005*bump(0,1.346,.04,.016);
          const v=pts.length/3,w=i===count-1?v-count+1:v+1;
          pts.push(x,y,cz+rz*c+Math.max(c,0)*relief);
          if(v>=count)ix.push(v-count,w-count,v,v,w-count,w);
          const tx=.5+s*(.296+.04*s*s)*Math.min(1,rx/.116);
          const ty=h;
          const alpha=clamp((c-.03)*3.3)*clamp((y-1.306)*100)*clamp((1.61-y)*23);
          mask.push((id%8+tx)/8,1-((id>>3)+ty)/5,alpha,.011*bump(.054,1.469,.032,.013));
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
    function details(type){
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
  return {ids,traits,face,paint,portrait,head,garage};
})();
