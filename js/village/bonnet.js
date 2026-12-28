// A top-down mechanical workbench. All positions (including pointer hit tests)
// use the same engine-bay millimetres, both at overview and inspection scale.
window.KubachiBonnet=function({fault,seed,car,paint,onFixed,onClose}){
  const {PI,cos,sin,min,max,hypot,abs,atan2}=Math,TAU=2*PI;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x)),ease=t=>t*t*(3-2*t);
  let rnd=2166136261;
  for(const c of String(seed))rnd=Math.imul(rnd^c.charCodeAt(0),16777619)>>>0;
  const random=()=>((rnd=Math.imul(1664525,rnd)+1013904223>>>0)/4294967296);
  const models=['ВАЗ-2107','ВАЗ-2114','Приора','Нива','Toyota Camry','Land Cruiser','Lexus RX','УАЗ-469','Газель','Mercedes W124','Giulia','Roadster'];
  const layout=window.KubachiEngineLayout(car,paint),anchors=layout.points;
  const body='#'+layout.body.toString(16).padStart(6,'0');
  const locations={fuse:[199,277],battery:[538,277],belt:[199,750],coolant:[538,750]};
  const fuses=[10,15,20],wire=['#dc4934','#2487bc','#f0ae28'],slots=[0,1,2,rnd%3];
  for(let i=3;i>0;--i){const j=Math.floor(random()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]]}
  const blown=fault==='fuse'?Math.floor(random()*4):-1;
  const batterySide=(rnd>>>7)%2,loose=(rnd>>>4)%3;
  const crank=[[130,692,43],[271,705,43],[193,824,43]];
  const post=[batterySide?614:456,208];
  const cap=[484,668],bottle=[622,764];
  const make=(rnd>>>14)%2?'G11':'G12';
  const grade=make==='G11'?['#377782','#4bb6bb','#316f7c']:['#933b50','#d77388','#75314f'];
  let removed=-1,used=-1,selected=-1,unplugged=fault==='battery',turns=unplugged?0:3;
  let slack=fault==='belt',sealed=true,level=fault==='coolant'?.09:.84;
  let focus='',grab=null,shake=0,fill=0,run=0,won=false,closed=false,progress=0,transition=null;
  const solved=()=>!unplugged&&turns===3&&!slack&&level>=.8&&sealed&&removed===-1&&(blown<0||used!==-1);
  const shell=document.createElement('section');
  shell.id='bonnet';shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');shell.setAttribute('aria-label','Под капотом');
  shell.innerHTML='<canvas></canvas><header><button data-part="back" aria-label="Общий план" hidden><svg viewBox="0 0 24 24"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button><div><small>Под капотом</small><b></b></div><button data-part="hint" aria-expanded="false" aria-label="Подсказка" aria-controls="bn-hint">?</button><button data-part="close" aria-label="Закрыть капот"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header><aside id="bn-hint" role="status" hidden></aside>'+
    '<footer><div class="bn-warn"><svg viewBox="0 0 38 24"><path d="M6 9h4l3-4h12l2 4h4v4h3V9h2v11h-3v-3h-2v4H16l-5-5H6zM2 9v9m0-5h4m9-11h7m-3 0v3"/></svg></div><button data-part="start" aria-label="Запустить двигатель">START<br>STOP</button><div class="bn-meter"><small>VOLT</small><output></output></div></footer>';
  const $=s=>shell.querySelector(s);
  $('b').textContent=models[car]||'Кубачи';
  $('small').textContent=layout.name;
  const display=$('output'),screen=$('canvas'),ctx=screen.getContext('2d',{alpha:false});
  const back=$('[data-part=back]'),start=$('[data-part=start]');
  const help=$('[data-part=hint]'),tip=$('#bn-hint');
  const parts={fuse:'блок предохранителей',battery:'аккумулятор',belt:'ремень',coolant:'бачок с жидкостью'};
  function clue(){
    if(solved())return 'Всё на месте. Нажми START.';
    const part=removed>=0?'fuse':!sealed||level<.8?'coolant':fault;
    if(focus&&focus!==part)return 'Вернись стрелкой назад. Проверь '+parts[part]+'.';
    if(!focus){
      const point=anchors[part];
      if(!point)return 'Коснись узла, чтобы рассмотреть его ближе.';
      const [x,y]=point;
      return 'Проверь '+parts[part]+' '+(x<293?'слева':x>447?'справа':'по центру')+(y<415?' вверху':y>604?' внизу':'')+'.';
    }
    if(part==='battery')return unplugged?'Перетащи свободную клемму на контакт.':'Нажми на гайку ещё '+(3-turns)+' '+(turns===2?'раз.':'раза.');
    if(part==='belt')return 'Потяни середину ремня к свободному ролику.';
    if(part==='coolant')return fill?'Дождись, пока бачок наполнится.':sealed?'Нажми на крышку бачка.':level<.8?'Коснись канистры, чтобы долить жидкость.':'Закрой крышку бачка.';
    if(removed!==-1&&removed!==blown)return selected<0?'Коснись пустого гнезда, чтобы вернуть деталь.':'Сними выделение с запасного предохранителя.';
    if(selected>=0)return selected!==slots[blown]?'Подбери запасной с таким же числом.':removed===-1?'Нажми на перегоревший предохранитель.':'Коснись пустого гнезда.';
    return removed<0?'Найди разорванную нить в верхнем ряду.':'Выбери снизу запасной с тем же числом.';
  }
  tip.hidden=true;
  help.onclick=()=>{
    tip.hidden=!tip.hidden;
    help.setAttribute('aria-expanded',String(!tip.hidden));
    if(!tip.hidden)tip.textContent=clue();
  };
  document.body.append(shell);
  const layer=document.createElement('canvas');layer.width=1520;layer.height=2200;
  let g=layer.getContext('2d');
  const linear=(x,y,w,h,...colors)=>{
    const a=g.createLinearGradient(x,y,x+w,y+h);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
  };
  const metal=(x,y,w,h)=>linear(x,y,w*.24,h,'#686965','#eee7d5','#a59c89','#555553','#b6ad9d','#716f6b');
  const hard=(x,y,w,h)=>linear(x,y,w*.39,h,'#525858','#292d2c','#1d201f','#111312');
  function path(color,edge,width){
    if(color){g.fillStyle=color;g.fill()}
    if(edge){g.strokeStyle=edge;g.lineWidth=width||1;g.stroke()}
  }
  function box(x,y,w,h,r,...args){
    g.beginPath();g.roundRect(x,y,w,h,r);path(...args);
  }
  function disk(x,y,r,...args){
    g.beginPath();g.arc(x,y,r,0,TAU);path(...args);
  }
  function line(points,col,w=1){
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.lineCap=g.lineJoin='round';g.strokeStyle=col;g.lineWidth=w;g.stroke();
  }
  function tag(text,x,y,size,color='#cccac2',weight=700){
    g.font=weight+' '+size+'px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(text,x,y);
  }
  function cast(blur=12){
    g.shadowColor='rgba(0,0,0,.82)';g.shadowBlur=blur;g.shadowOffsetY=blur*.56;g.shadowOffsetX=blur*.21;
  }
  const clear=()=>{g.shadowColor='transparent';g.shadowBlur=g.shadowOffsetX=g.shadowOffsetY=0};
  function around(x,y,a,fn){g.save();g.translate(x,y);g.rotate(a);fn();g.restore()}
  function hex(x,y,r,angle=.37){
    disk(x+1.5,y+2,r+2,'#0f1213');
    disk(x,y,r+1,metal(x-r,y-r,2*r,2*r));
    g.beginPath();
    for(let i=0;i<=6;i++){const a=angle+i*PI/3;g.lineTo(x+r*cos(a),y+r*sin(a))}
    path(metal(x-r,y-r,2*r,2*r),'#4d4b43',.9);
    disk(x,y,.41*r,'#615e54','#c6bead',.9);
    line([x-r*.32*cos(angle),y-r*.32*sin(angle),x+r*.32*cos(angle),y+r*.32*sin(angle)],'#242522',1.4);
  }
  function housing(x,y,w,h,r=14){
    cast(24);box(x-4,y-4,w+8,h+11,r+4,'#090a0a');clear();
    box(x,y,w,h,r,hard(x,y,w,h),'#88887d',1.3);
    box(x+5,y+5,w-10,h-10,r-3,null,'#101212',2);
    box(x+6,y+6,w-12,h-12,r-4,null,'#ffffff2c',1);
  }
  function cable(points,w,tint='#393936',rib=false){
    cast(w*.6);line(points,'#090a0a',w);clear();
    line(points,tint,w*.81);line(points.map((v,i)=>v-(i%2?w*.2:w*.147)),'#e3d9c429',w*.21);
    if(rib){
      g.save();g.setLineDash([1.3,5.3]);g.lineCap='butt';
      g.beginPath();g.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
      g.strokeStyle='#0c0c0cc4';g.lineWidth=w*.91;g.stroke();g.restore();
    }
  }
  // Static hardware is rasterized once. Only moving assemblies redraw.
  g.scale(2,2);g.translate(10,40);
  box(-10,-40,760,1100,0,'#191a18');
  for(const x of [0,663])box(x,0,77,1006,11,linear(x,0,77,0,'#130f0c',body,'#b8a386',body,'#130e0a'));
  housing(44,19,652,52);
  for(let i=0;i<40;i++)box(58+15.7*i,26,7,36,3,'#070808','#4b4a46',.8);
  // Draw the same castings as the 3D engine, from the same side as the player.
  const shadeOf=(c,v=0)=>'#'+[16,8,0].map(b=>clamp(((c>>b)&255)+v,0,255).toString(16).padStart(2,'0')).join('');
  function block(x,y,w,h,z,c){
    const u=x-w*.5,v=y-h*.5,r=min(17,w*.19,h*.16);
    if(min(w,h)>42)cast(19);
    box(u,v+4,w,h,r,shadeOf(c,-24),'#030408',2);
    clear();
    box(u,v,w,h,r,linear(u,v,w*.34,h,shadeOf(c,35),shadeOf(c,3),shadeOf(c,-10),shadeOf(c,5)),shadeOf(c,41),1.3);
    if(min(w,h)>32){
      box(u+4,v+4,w-8,h-8,r*.8,null,'#0006',2);
      line([u+r,v+7,u+w-r,v+7],'#ffefd533',1.3);
    }
  }
  function disc(x,y,r,z,c){
    if(r===5)return hex(x,y,r);
    if(r>=40)cast(12);
    disk(x,y+3,r,shadeOf(c,-15),'#07090b',2);clear();
    disk(x,y,r,linear(x-r,y-r,r*.76,r*2,shadeOf(c,27),shadeOf(c),shadeOf(c,-19),shadeOf(c,16)),shadeOf(c,37),1.4);
    if(r>4)disk(x,y,r-4,null,'#0004',2);
    if(r===165)for(let i=0;i<70;i++){
      const a=i*TAU/70;
      line([x+161*cos(a),y+161*sin(a),x+167*cos(a+.014),y+167*sin(a+.014)],'#262929',5);
    }
  }
  function tube(path,width,z,c){
    if(width>=31&&hypot(path[0][0]-path[1][0],path[0][1]-path[1][1])<11){
      const [[x,y],[u,v]]=path;
      // A crimp band is a short perpendicular strip, not a capped hose.
      around((x+u)/2,(y+v)/2,atan2(v-y,u-x),()=>{
        if(c!==0x999f9f){
          box(-2,-width*.5,4,width,1,'#111418','#565959');return;
        }
        box(-4,-width*.5,8,width,1,metal(-4,-width*.5,8,width),'#0a0b0b',1);
        box(-6,-6,13,11,1,'#797d78','#252729',1);hex(0,0,3);
      });
      return;
    }
    cable(path.flat(),width,shadeOf(c),width>=34&&c===0x24282b);
  }
  function shape(points,z,c,b=6){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const u=min(...xs),v=min(...ys),w=max(...xs)-u,h=max(...ys)-v;
    const color=(...colors)=>linear(u,v,w*.41,h,...colors.map(k=>shadeOf(c,k)));
    const loop=(y,bg,edge,t)=>{
      g.beginPath();points.forEach(([a,d],i)=>i?g.lineTo(a,d+y):g.moveTo(a,d+y));g.closePath();
      g.lineJoin='round';path(bg,edge,t);
    };
    cast(19);loop(6,shadeOf(c,-24),'#08090a',3);clear();
    loop(0,color(16,-4,-14,14,-15),color(40,16,-24,12,-25),b);
    g.save();g.clip();
    loop(0,null,color(42,23,-8,10,-20),b*1.35);
    loop(0,null,'#0005',2.3);
    g.restore();
  }
  function mark(words,x,y,size,z,color='#dbdbce',weight=700){
    tag(words,x+.9,y+1.5,size,'#0008',weight);
    tag(words,x,y,size,color,weight);
  }
  layout.fuses=slots.map(k=>parseInt(wire[k].slice(1),16));
  window.KubachiEngineParts(car,layout,{block,disc,tube,shape,mark});
  housing(84,931,577,66);
  for(let i=0;i<72;i++)box(96+7.76*i,942,4,43,1,'#090a09','#51534d',.6);
  for(const y of [2,1000])box(0,y,740,16,6,linear(0,y,0,16,'#191c1b',body,'#796759',body,'#080909'));
  for(let i=0;i<26000;i++){
    g.fillStyle=i%2?'#eee0ba19':'#00000028';g.fillRect(random()*740,random()*1016,1.6,1.2);
  }
  g=ctx;
  function blade(x,y,k,burnt){
    const color=wire[k],width=42;
    cast(7);box(x-width/2,y-36,width,72,5,'#121312');clear();
    box(x-21,y-37,42,69,4,linear(x-21,y-37,42,68,color,'#2f1e19',color),'#0a0b0b',1.2);
    box(x-20,y-34,40,64,4,color+'cb','#ffedd450');
    box(x-17,y-30,34,23,3,'#0003');tag(fuses[k],x,y-18,17,'#fff3d8');
    box(x-15,y-2,30,29,4,burnt?'#251d15':'#110c0a94','#f4eadb44');
    const lead=metal(x-10,y,14,24);
    line([x-10,y+23,x-10,y+8,x-4,y+8],lead,4);
    line([x+10,y+23,x+10,y+8,x+4,y+8],lead,4);
    if(burnt){
      disk(x,y+9,9,'#080807d6');
      line([x-11,y+8,x-7,y+11,x-4,y+6],'#bb7a48',3);
      line([x+11,y+8,x+6,y+5],'#ac7348',3);
      line([x-7,y+24,x-3,y+14,x+1,y+19,x+5,y+8,x+11,y+5],'#0a0a09',1.7);
      const haze=g.createRadialGradient(x,y+15,2,x,y+15,32);
      haze.addColorStop(0,'#130f0940');haze.addColorStop(.48,'#0d0b097c');haze.addColorStop(1,'#0000');
      disk(x,y+15,32,haze);
    }else line([x-5,y+8,x-3,y+13,x+3,y+13,x+5,y+8],lead,3);
    for(const d of [-1,1])box(x+12*d-3,y-36,6,4,1,metal(x,y-36,2,4));
  }
  function fusePanel(){
    housing(69,146,260,258,15);
    for(const x of [90,308])hex(x,166,6);
    tag('F1     /     F2     /     F3     /     F4',199,168,11,'#aeaea4');
    for(let i=0;i<4;i++){
      const x=112+i*58,y=232;
      box(x-25,y-42,50,82,5,'#090a09','#55564f');
      for(const d of [-1,1])box(x+d*11-4,y-8,8,16,2,'#987551');
      if(removed!==i)blade(x,y,slots[i],i===blown&&used<0);
      tag(fuses[slots[i]]+' A',x,285,12,'#d3cdbf');
    }
    box(86,302,224,3,1,'#444744');
    for(let i=0;i<3;i++){
      const x=138+i*61,y=352;
      box(x-22,y-38,44,73,5,'#070808','#464642');
      if(i!==used&&i!==grab?.spare)blade(x,y-(selected===i?10:0),i,false);
    }
    for(const x of [95,301]){
      box(x-5,321,10,53,4,metal(x-5,331,4,30));
      hex(x,345,6);
    }
    if(grab?.spare!=null)blade(grab.x,grab.y,grab.spare,false);
  }
  function battery(){
    const remote=!layout.amp;
    housing(408,146,260,258);box(416,154,244,103,9,'#242728','#4f5252',2);
    if(!remote)for(let i=0;i<6;i++){
      const x=446+i*37;
      disk(x,271,12,'#191b1b','#646260',1.5);line([x-7,271,x+7,271],'#060707',3);
    }
    for(const side of [0,1]){
      const x=side?614:456,d=side?1:-1,missing=side===batterySide&&unplugged;
      const tint=side?'#363d43':'#ad3725';
      box(x-33,173,66,65,12,hard(x-31,175,60,65),'#171918',3);
      tag(side?'−':'+',x-47*d,202,27,side?'#a3a59f':'#e06851');
      disk(x,208,21,'#191b19');disk(x,207,17,metal(x-15,190,24,29));
      disk(x,205,13,'#767568','#cdc7b6',1.5);
      const moved=missing&&grab?.cable,dx=moved?grab.x:missing?x-21*d:x,dy=moved?grab.y:missing?285:208;
      cable([x+66*d,123,x+55*d,158,dx+40*d,dy-11,dx+17*d,dy],14,tint);
      around(dx,dy,missing?-.262:0,()=>{
        box(d>0?9:-44,-10,35,18,4,metal(-19,-11,22,23),'#1c1e1b',1.5);
        box(d>0?23:-42,-12,18,24,5,tint,'#090a0a',1.4);
        if(!missing&&side===batterySide&&turns<3)disk(0,0,17,'#302c25','#a88f68',2);
        disk(0,0,22,null,'#22231f',13);
        disk(0,0,22,null,metal(-23,-23,41,43),10);
        box(-12,18,24,15,3,metal(-5,18,9,14));
        const k=side===batterySide?turns:3;
        if(k<3&&!missing){
          box(-9,27,18,9*(3-k),3,'#827968','#312c21',2);
          for(let j=0;j<2*(3-k);j++)line([-8,28+4.1*j,8,31+4.1*j],'#241e18',1.8);
        }
        const ext=missing?0:9*(3-k);
        hex(0,24+ext,k===3?8:11,k*.484);
        if(k<3)around(0,24+ext,k*.88,()=>line([-5,0,5,0],'#282720',2.2));
      });
    }

    box(425,322,226,59,5,'#151a1e','#515556');
    box(433,330,71,43,3,'#d1c7a8');
    tag('12 V',469,353,24,'#242927',900);
    tag(remote?'AUX   /   12 V':layout.amp+' Ah',576,342,15,'#e1dccf');
    if(remote)tag('B+    •    GND',537,289,18,'#c0bbb0');
    for(let i=0;i<39;i++)box(517+3*i,357,1+i%3,12,0,'#bab6a9');
    if(!remote){
      box(440,302,196,10,3,metal(440,302,196,10));
      for(const x of [448,627])hex(x,307,6);
    }
  }
  function drive(){
    housing(69,617,260,268);
    if(car===11&&fault!=='belt'){
      for(const x of [117,163,211,257]){
        cable([x,618,x,673,x+23,702],18,'#d67621',true);
      }
      cast(13);box(88,685,221,173,15,metal(90,686,189,192),'#282421',3);clear();
      for(let i=0;i<13;i++)box(104+i*15,697,8,145,3,metal(104+i*15,697,15,141),'#181919',1);
      box(126,727,145,79,7,hard(122,724,140,72),'#959589',2);
      line([202,740,189,761,206,761,191,780],'#edc15e',5);
      tag('HIGH  VOLTAGE',197,792,12,'#e5cb8a');
      for(const x of [99,298])for(const y of [697,845])hex(x,y,6);
      return;
    }
    for(const x of [86,310])for(const y of [635,868])hex(x,y,6);
    for(let i=0;i<3;i++){
      const [x,y,r]=crank[i];
      cast(14);disk(x,y,r+1,'#141619');clear();
      disk(x,y,r-2,metal(x-r,y-r,85,85),'#565854',2);
      disk(x,y,r-7,hard(x-r,y-r,57,77),'#171919',1);
      for(let j=0;j<8;j++){
        const a=j*PI/4+progress;
        disk(x+25*cos(a),y+25*sin(a),6.5,'#0a0b0b','#777769',1);
      }
      disk(x,y,17,metal(x-20,y-20,36,36),'#000');
      hex(x,y,12,progress+.27);
    }
    const path=crank.filter((v,i)=>!(slack&&i===loose)).map(([x,y])=>[x,y,43]);
    if(slack&&grab?.belt){
      const {x,y}=grab;
      path.splice(loose,0,[x,y,1]);
    }
    // Common exterior tangents give each wheel a proper arc of contact.
    function loop(col,size){
      g.beginPath();
      for(let i=0;i<path.length;i++){
        const p=path[i],q=path[(i+1)%path.length],l=path[(i+path.length-1)%path.length];
        const phi=(a,b)=>atan2(b[1]-a[1],b[0]-a[0])-Math.acos(clamp((a[2]-b[2])/max(.1,hypot(b[0]-a[0],b[1]-a[1])),-1,1));
        g.arc(p[0],p[1],p[2],phi(l,p),phi(p,q));
      }
      g.closePath();g.strokeStyle=col;g.lineWidth=size;g.stroke();
    }
    loop('#4a4d49',15);loop('#111413',13);loop('#2c2e2b',9);
    g.setLineDash([1.35,5]);g.lineDashOffset=progress*43;loop('#51524b',7);g.setLineDash([]);g.lineDashOffset=0;
  }
  function cooling(){
    housing(408,617,260,268);cable([425,860,432,779,479,762],21,'#333632',true);
    box(434,682,118,173,28,linear(435,689,120,138,'#b7b4a2','#fff9d7','#92978b','#dad7be'),'#282925',3);
    box(443,704,99,135,18,'#acafa5');
    const high=835-122*level;
    box(446,high,92,835-high,min(13,(835-high)/2),linear(446,high,94,0,...grade),'#dce3c4',1.6);
    for(const [y,str] of [[733,'MAX'],[781,'MIN']]){
      line([448,y,477,y],'#364545',3);tag(str,500,y,13,'#233f40');
    }
    disk(...cap,33,'#d0c8aa','#808173',2);disk(...cap,26,'#242728','#d1ceb8',3);disk(...cap,16,'#0f1112');
    const lid=sealed?cap:[569,660];
    cast(6);disk(...lid,29,'#c8951d');clear();
    for(let i=0;i<16;i++)disk(lid[0]+27*cos(i*PI/8),lid[1]+27*sin(i*PI/8),3,'#d5a423');
    disk(...lid,23,'#e5ac2e','#855916',2);tag('!',...lid,24,'#322719');
    const active=grab?.pour||fill>0;
    const x=fill?560:active?grab.x:bottle[0],y=fill?613:active?grab.y:bottle[1];
    if(fill)line([489,626,484,661],grade[1],7);
    around(x,y,fill?-1.78:active?-.44:0,()=>{
      cast(15);box(-33,-57,66,133,13,'#131c21');clear();
      box(-31,-58,62,130,13,linear(-32,-34,62,17,'#1c3e46','#437e84','#265964','#122934'));
      box(-14,-75,28,19,4,'#345d64');if(!fill)box(-16,-81,32,12,2,'#313737','#696d68');
      box(-26,-29,52,68,3,'#d7d5c4');tag('−40°',0,-7,17,'#2a5257',900);
      box(-26,14,52,18,0,grade[0]);tag(make,0,23,11,'#fff');
      for(let i=0;i<3;i++)line([-19,49+6*i,19,49+6*i],'#132a2f',2);
    });
  }
  let view=[370,509,1],w,h,dpr,top,bottom,last=0,raf;
  function overview(){return [370,510,min(w/740,(h-top-bottom)/930)]}
  function pose(name){
    if(!name)return overview();
    const [x,y,s]=anchors[name];
    return [x,y,min(w/298,(h-top-bottom)/304)/s];
  }
  function zoom(name){
    if(run||fill||transition)return;
    focus=name;selected=-1;grab=null;
    transition={from:view.slice(),to:pose(name),k:0};
    back.hidden=!name;draw();
  }
  function action(x,y){
    const hit=(a,b,r)=>hypot(a-x,b-y)<r;
    if(!focus){
      let nearest,range=Infinity;
      for(const [name,part] of Object.entries(anchors)){
        if(!part)continue;
        const [u,v,s]=part,d=max(abs(x-u),abs(y-v));
        if(d<=max(157*s,24/view[2])&&d<range){nearest=name;range=d}
      }
      if(nearest)zoom(nearest);
      return;
    }
    const [u,v]=locations[focus];
    if(abs(x-u)>151||abs(y-v)>152){zoom('');return}
    const hand={x,y,x0:x,y0:y};
    if(focus==='fuse'){
      for(let i=0;i<3;i++)if(i!==used&&hit(138+61*i,352,31))return {...hand,spare:i};
      for(let i=0;i<4;i++)if(abs(x-112-58*i)<27&&abs(y-230)<44)return {...hand,slot:i};
    }
    if(focus==='battery'){
      const d=batterySide?1:-1;
      if(unplugged&&hit(post[0]-21*d,285,38))return {...hand,cable:true};
      if(!unplugged&&hit(post[0],post[1]+32,46))return {...hand,nut:true};
    }
    if(focus==='belt'&&slack){
      const other=crank.filter((_,i)=>i!==loose),[a,b]=other;
      const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
      if(hypot(a[0]+dx*t-x,a[1]+dy*t-y)<68)return {...hand,belt:true};
    }
    if(focus==='coolant'){
      if(sealed?hit(...cap,38):hit(569,660,34)||hit(...cap,34))return {...hand,lid:true};
      if(abs(x-bottle[0])<=48&&abs(y-bottle[1])<=81)return {...hand,pour:true};
    }
    return hand;
  }
  function bad(){
    shake=.245;
  }
  function fit(i,k){
    if(i!==removed||slots[i]!==k)return bad();
    if(i===blown&&used===-1)used=k;
    removed=selected=-1;
  }
  function release(hand){
    const {x,y}=hand,tap=hypot(x-hand.x0,y-hand.y0)<15;
    if(hand.slot!=null){
      if(!tap&&hand.slot===blown&&abs(y-352)<=42){
        const k=Math.round((x-138)/61);
        if(k>=0&&k<=2&&slots[hand.slot]===k&&used===-1){used=k;removed=selected=-1;return}
        return bad();
      }
      if(selected>=0){
        if(removed===-1&&hand.slot===blown&&used===-1&&slots[hand.slot]===selected){used=selected;selected=-1;return}
        return fit(hand.slot,selected);
      }
      if(removed===hand.slot){
        removed=-1;
      }else if(removed===-1)removed=hand.slot;
      else bad();
    }else if(hand.spare!=null){
      if(tap)selected=selected===hand.spare?-1:hand.spare;
      else if(removed===-1&&blown>=0&&abs(y-232)<54&&abs(x-112-58*blown)<36&&used===-1&&slots[blown]===hand.spare){used=hand.spare;selected=-1}
      else if(abs(y-232)<54&&abs(x-112-58*removed)<36)fit(removed,hand.spare);
      else bad();
    }else if(hand.cable&&hypot(x-post[0],y-post[1])<39)unplugged=false;
    else if(hand.nut&&turns<3)turns++;
    else if(hand.belt&&hypot(x-crank[loose][0],y-crank[loose][1])<57)slack=false;
    else if(hand.lid)sealed=!sealed;
    else if(hand.pour&&!sealed&&level<.8&&(tap||hypot(x-cap[0],y-cap[1])<88))fill=.001;
    else bad();
  }
  function point(e){
    const [x,y,k]=view;
    const X=x+(e.clientX-w*.5)/k,Y=y+(e.clientY-(h+top-bottom)*.5)/k;
    if(!focus)return [X,Y];
    const [cx,cy,s]=anchors[focus],[u,v]=locations[focus];
    return [u+(X-cx)/s,v+(Y-cy)/s];
  }
  screen.onpointerdown=e=>{
    e.preventDefault();
    if(run||fill||grab||transition||e.button!==0)return;
    grab=action(...point(e));
    if(grab){grab.id=e.pointerId;screen.setPointerCapture(e.pointerId)}
    draw();
  };
  screen.onpointermove=e=>{
    if(!grab||e.pointerId!==grab.id)return;
    [grab.x,grab.y]=point(e);draw();
  };
  screen.onpointerup=e=>{
    if(!grab||e.pointerId!==grab.id)return;
    [grab.x,grab.y]=point(e);
    const held=grab;grab=null;release(held);draw();
  };
  screen.onlostpointercapture=screen.onpointercancel=e=>{
    if(grab?.id===e.pointerId){grab=null;draw()}
  };
  function ignite(){
    if(run||fill||transition||grab||closed)return;
    won=solved();run=.001;
    if(won&&focus){
      const from=view.slice();focus='';back.hidden=true;
      transition={from,to:overview(),k:0};
    }
    draw();
  }
  const keys=e=>{
    if(e.repeat)return;
    if(e.key==='Escape'){e.preventDefault();focus?zoom(''):close()}
    if(e.code==='Space'){e.preventDefault();ignite()}
  };
  function frame(t){
    if(closed)return;
    raf=0;
    const dt=min(.06,(t-last)*.001);last=t;
    shake=max(0,shake-dt);
    if(transition){
      const q=transition;q.k=clamp(q.k+dt*3.35);
      view=q.from.map((n,i)=>n+(q.to[i]-n)*ease(q.k));
      if(q.k===1)transition=null;
    }
    if(fill){
      fill+=dt;level=min(.86,level+dt*.716);
      if(level>=.86)fill=0;
    }
    if(run){
      run+=dt;
      progress+=dt*(won?16:2.5);
      if(won&&run>=1.42)return close();
      if(!won&&run>=.85)run=0;
    }
    const [x,y,k]=view,shakeX=shake?9*shake*cos(88*t):run?1.27*sin(t*.139):0;
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#121414';g.fillRect(0,0,w,h);
    g.save();g.translate(w*.5+shakeX,(h+top-bottom)*.5);
    g.scale(k,k);g.translate(-x,-y);
    g.drawImage(layer,-10,-40,760,1100);
    const all={fuse:fusePanel,battery:battery,belt:drive,coolant:cooling};
    function renderPart(key){
      if(!anchors[key])return;
      const [X,Y,s]=anchors[key],[u,v]=locations[key];
      g.save();g.translate(X,Y);g.scale(s,s);g.translate(-u,-v);
      all[key]();g.restore();
    }

    // Keep the inspection view mechanical. Failures are physical changes on
    // the corresponding casting, also visible before it is touched.
    function faults(){
      if(blown>=0&&used<0||removed>=0){
        const [u,v,s]=anchors.fuse;
        for(let i=0;i<4;i++){
          if(i!==removed&&!(i===blown&&used<0))continue;
          const a=u+(i-1.5)*48*s,b=v+23*s;
          box(a-17*s,b-36*s,34*s,69*s,2,'#130e09');
          if(i!==removed){
            disk(a,b,16*s,'#47251a');
            line([a-7*s,b-28*s,a+7*s,b-17*s,a-s,b-6*s],'#e4a870',3);
            line([a-2*s,b+24*s,a+7*s,b+11*s],'#b2744d',3);
          }
        }
      }
      if(unplugged||turns<3){
        const [u,v,s]=anchors.battery,d=batterySide?1:-1;
        const a=u+d*78*s,b=v-(layout.amp?69:0)*s;
        if(unplugged){
          disk(a,b,35*s,'#161818');disk(a,b,22*s,metal(a-12,b-12,20,23));
          disk(a,b,13*s,'#676765');
          cable([a+d*17,b-15,a+d*22,b+12,a+d*9,b+48*s],9,d<0?'#b73627':'#3c4649');
          disk(a+d*5,b+53*s,18*s,null,'#c7b99f',5);
        }else hex(a,b+9,5);
      }
      if(level<.8||!sealed){
        const [u,v,s]=anchors.coolant;
        box(u-87*s,v+37*s,174*s,44*s,5,'#8c8376');
        if(!sealed)disk(u-3,v-41*s,33*s,'#1a1917','#bdb292',2);
        box(u-78*s,v+(73-38*level)*s,156*s,Math.max(2,43*level*s),1,grade[0]);
      }
      if(slack&&anchors.belt){
        const [u,v,s]=anchors.belt;
        if([1,2,4,6].includes(car)){
          cable([u-23,v-36,u-17,v-59,u+7,v-53,u+25,v+14,u+13,v+27,u+8,v+11,u-18,v-13,u-23,v-36],8,'#343432');
        }else cable([u-44,v-23,u-16,v-13,u+26,v-20,u+40,v,u+29,v+7,u-12,v+2,u-44,v-23],8,'#343432');
      }
    }
    if(!focus)faults();
    if(focus){g.fillStyle='rgba(4,7,9,'+(transition?transition.k*.59:.59)+')';g.fillRect(-10,-40,760,1100);renderPart(focus)}
    const shade=g.createRadialGradient(x,y,33,x,y,focus?269:519);
    shade.addColorStop(.12,'#ffdbc009');shade.addColorStop(.73,'#0000000c');shade.addColorStop(1,'#04050880');
    g.fillStyle=shade;g.fillRect(-10,-40,760,1100);g.restore();
    if(!tip.hidden){
      if(won)help.onclick();
      else{const text=clue();if(tip.textContent!==text)tip.textContent=text}
    }
    display.textContent=won?'14.2':run?'9.7':unplugged?'0.0':'12.4';
    shell.classList.toggle('cranking',!!run);shell.classList.toggle('running',won);
    if(run||fill||shake||transition)draw();
  }
  function draw(){if(!raf&&!closed)raf=requestAnimationFrame(frame)}
  function resize(){
    w=shell.clientWidth;h=shell.clientHeight;dpr=min(2.5,devicePixelRatio||1);
    screen.width=Math.round(w*dpr);screen.height=Math.round(h*dpr);
    const wide=h<=520&&w>h;
    top=wide?9:$('header').getBoundingClientRect().bottom;
    bottom=wide?9:h-$('footer').getBoundingClientRect().top;
    view=pose(focus);transition=null;grab=null;draw();
  }
  function close(){
    if(closed)return;
    closed=true;
    cancelAnimationFrame(raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',keys,true);
    shell.remove();layer.width=screen.width=1;
    if(won)onFixed?.();else onClose?.();
  }
  window.addEventListener('resize',resize);window.addEventListener('keydown',keys,true);
  back.onclick=()=>zoom('');
  $('[data-part=close]').onclick=close;
  start.onclick=ignite;
  resize();
  return {close};
};
