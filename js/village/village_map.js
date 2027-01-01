// The party and the village have separate seat IDs. Draw a party member
// once, using the same pose and actions as the travelling party.
window.KubachiMapPeople=function({p,live,party,spots,inVehicle}){
  const self='#ffd075',friend='#87c7ff',neighbour='#76eabd';
  return function rows(){
    const items=[{u:p,name:'Я',color:self,key:'self'}];
    for(const u of party())items.push({u,key:'party'+u.pid,name:u.heroName||u.name||'Участник',color:friend,partner:true,
      action:inVehicle(u)?'friends':'meet'+u.pid});
    if(live.active)for(const u of live.people){
      if(u.together)continue;
      items.push({u,key:u.pid,name:u.name,color:u.relation==='friend'?friend:neighbour,action:'lv:person:'+u.pid});
    }
    for(const item of items){
      const u=item.u;
      if(u.away)continue;
      const [x,z]=u.inside===10?spots[1]:[u.x,u.z];
      if(!Number.isFinite(x)||!Number.isFinite(z))continue;
      Object.assign(item,{x,z,d:Math.hypot(x-p.x,z-p.z)});
    }
    return items;
  };
};

window.KubachiMapVisits=function(data,html,b,icon){
  return '<strong>Другие игроки за 24 часа · '+data.total+'</strong><p>Скрытые визиты сюда не попадают.</p>'+
    data.people.map(v=>'<div class="vm-past">'+icon('hero',18)+'<b>'+html(v.name)+'</b><span>'+(v.online?'онлайн':['до 15 мин назад','менее часа назад','больше часа назад'][v.age])+'</span></div>').join('')+
    b('lv:options','Кто видит мои визиты','vm-link');
};

window.KubachiVillageMap=function({p,live,navigation,routeGoal,setPin,party,cloud,trip,world,social,club,spots,names,cars,station,target,inVehicle,b,html,icon,go}){
  const root=document.getElementById('village-map'),find=id=>root.querySelector('#'+id);
  const canvas=find('map'),c=canvas.getContext('2d'),tabs=find('vm-tabs'),list=find('map-party');
  const pages=find('vm-pages'),sizePerPage=16,recent=find('vm-recent'),places=find('vm-places'),legend=find('vm-legend'),info=find('vm-info');
  const W=canvas.width,H=canvas.height,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const self='#ffd075',neighbour='#76eabd';
  const base=document.createElement('canvas');base.width=W;base.height=H;
  let page=0,mode=live.active||trip.state?'now':'places',sector,projection,background='',hits=[],ticket=0,stamp='',historySeat='',busy=false;
  const km=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' км':Math.round(d)+' м';
  const title=name=>Array.from(name).length>12?Array.from(name).slice(0,11).join('')+'…':name;
  const rows=KubachiMapPeople({p,live,party,spots,inVehicle});
  function project(items){
    // Fit outlying visitors as well as the original atlas. Don't shift the
    // map every heartbeat as a car moves along the edge.
    const extra=items.some(v=>v.x!=null&&(v.x< -1980||v.x>505||v.z< -1000||v.z>850));
    const key=sector?'sector':extra?'wide':'main';
    if(key===background)return;
    const [cx,cz,sx,sz]=sector|| (extra?[-400,-500,.212,.14]:[-730,-68,.308,.25]);
    projection={x:v=>(v-cx)*sx+W/2,z:v=>(v-cz)*sz+H/2,world:(X,Z)=>[(X-W/2)/sx+cx,(Z-H/2)/sz+cz]};
    const m=base.getContext('2d'),{x,z}=projection;
    const wash=m.createLinearGradient(0,0,W,H);
    wash.addColorStop(0,'#1c3235');wash.addColorStop(1,'#0e191d');
    m.fillStyle=wash;m.fillRect(0,0,W,H);
    m.beginPath();
    for(const [a,b,d,e] of world.atlas.roads){m.moveTo(x(a),z(b));m.lineTo(x(d),z(e))}
    m.strokeStyle='#0c191d';m.lineWidth=sector?12:5;m.stroke();
    m.strokeStyle='#536465';m.lineWidth=sector?7:2.6;m.stroke();
    background=key;
  }
  function groupItems(items){
    const groups=[],{x,z}=projection;
    for(const v of items){
      if(v.x==null)continue;
      const X=x(v.x),Z=z(v.z);
      if(X<0||Z<0||X>W||Z>H)continue;
      const g=groups.find(a=>Math.hypot(a.X-X,a.Z-Z)<46);
      if(g)g.people.push(v);
      else groups.push({X,Z,people:[v]});
    }
    return groups;
  }
  function dot(X,Z,r,color){
    c.fillStyle=color;c.beginPath();c.arc(X,Z,r,0,Math.PI*2);c.fill();
  }
  function draw(groups,mark){
    const {x,z}=projection,occupied=groups.map(({X,Z})=>[X-20,Z-20,40,40]);
    c.drawImage(base,0,0);hits=[];
    navigation?.overview(c,routeGoal,x,z);
    for(const [i,[a,d]] of spots.entries()){
      const X=x(a),Z=z(d);
      if(i===target||i===mark?.spot){
        c.lineWidth=5;c.strokeStyle=i===target?self:neighbour;
        c.beginPath();c.arc(X,Z,23,0,Math.PI*2);c.stroke();
      }
      dot(X,Z,mode==='places'?8:4.5,'#ffde99');
    }
    if(typeof target==='string'&&spots[target])dot(x(spots[target][0]),z(spots[target][1]),10,self);
    function tag(X,Z,text,color,group){
      c.font='800 '+(group?32:27)+'px Nunito, sans-serif';
      const w=c.measureText(text).width+24,h=group?48:38;
      const mid=clamp(X-w/2,6,W-w-6);
      for(const [a,d] of [[mid,Z-23-h],[mid,Z+23],[X+26,Z-h/2],[X-26-w,Z-h/2],[mid,Z-30-h*2],[mid,Z+30+h]]){
        if(a<3||d<3||a+w>W-3||d+h>H-3||occupied.some(([l,t,r,s])=>a+w+5>l&&a<l+r+5&&d+h+5>t&&d<t+s+5))continue;
        occupied.push([a,d,w,h]);
        if(group){
          c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(X,Z);c.lineTo(a+w/2,d+h/2);c.stroke();
          c.fillStyle='#0b1518';c.beginPath();c.roundRect(a,d,w,h,14);c.fill();c.stroke();
          hits.push({group,a,d,w,h});
        }else{
          c.strokeStyle='#152327';c.lineWidth=7;c.lineJoin='round';c.strokeText(text,a+12,d+h*.74);
        }
        c.fillStyle=color;c.fillText(text,a+12,d+h*.74);break;
      }
    }
    for(const group of groups){
      const {X,Z,people}=group,[first]=people,n=people.length;
      const text=n<2?title(first.name):first.u===p?(n===2?'Я · '+title(people[1].name):'Я + '+(n-1)):n+' рядом';
      if(occupied.length<groups.length+12)tag(X,Z,text,first.color,group);
    }
    for(const i of [0,5,6,9,10,3,4,8]){
      const [a,d]=spots[i];tag(x(a),z(d),i===0?'Базар':names[i],'#d2d7cd');
    }
    for(const {X,Z,people} of groups){
      const color=people[0].color;
      dot(X,Z,23,color+'32');dot(X,Z,16,'#101b1e');dot(X,Z,12,color);
      if(people.length>1)dot(X,Z,5,'#122427');
    }
  }
  function showRows(items,mark){
    const participants=items.filter(v=>v.u!==p);
    const local=participants.filter(v=>v.d!=null),within=sector?local.filter(v=>Math.abs(projection.x(v.x)-W/2)<W/2&&Math.abs(projection.z(v.z)-H/2)<H/2):participants;
    const text=sector?'В этом месте · '+within.length:live.active&&!live.connected?'Восстанавливаем связь…':
      live.active?'Другие игроки · '+participants.length:trip.state?'Твоя компания · '+items.length:'Общее село отключено';
    info.textContent=text;
    const count=find('vm-count');count.textContent=String(live.active?live.count:items.length);
    find('vm-back').hidden=!sector;
    if(mode!=='now'||list.matches(':active'))return;
    // Even in a crowded square only mount one page of touch targets.
    const total=Math.ceil(within.length/sizePerPage);
    page=clamp(page,0,Math.max(0,total-1));
    pages.hidden=total<2;
    if(total>1){
      pages.children[0].disabled=page===0;
      pages.children[1].textContent=(page+1)+' / '+total;
      pages.children[2].disabled=page===total-1;
    }
    const body=(mark?b('mark'+mark.spot,'Сбор · '+names[mark.spot]+'　›','main'):'')+
      within.slice(page*sizePerPage,(page+1)*sizePerPage).map(v=>{
        const {u,partner}=v,area=live.area(u),job=VillageRules.roles[club?.role(u.pid)]?.[0];
        const state=u.away?'В игре · вне карты':u.ride||u.riding?'Пассажир':u.car>=0?cars[u.car]:u.action==='dance'?'Танцует':'Пешком';
        const near=area&&v.d!=null?area:'';
        const kind=partner?'Компания':u.relation==='friend'?'Друг':'';
        const detail=[kind,job,state,near].filter(Boolean).join(' · ');
        const glyph=u.car>=0||u.ride||u.riding?'auto':'hero';
        return b(v.action,'<i style="color:'+v.color+'">'+icon(glyph,20)+'</i><span><strong>'+html(v.name)+'</strong><small>'+html(detail)+'</small></span><em>'+
          (v.d==null?'':km(v.d))+' ›</em>','vm-row');
      }).join('')+(!within.length?'<p class="vm-empty">'+(sector?'Игроки уже ушли отсюда':live.active?'Пока ты здесь один. Новые игроки появятся автоматически.':'Зайди в общее село, чтобы видеть других игроков.')+'</p>':'');
    if(stamp!==body){
      const tmp=document.createElement('template');tmp.innerHTML=body;
      // Preserve keyboard focus, touch targets and scroll on distance updates.
      const prev=Array.from(list.children),size=tmp.content.children.length;
      Array.from(tmp.content.children).forEach((el,i)=>{
        if(prev[i]?.outerHTML===el.outerHTML)return;
        if(!prev[i])list.append(el);
        else if(el.classList.contains('vm-row')&&prev[i].dataset.go===el.dataset.go)prev[i].replaceChildren(...Array.from(el.childNodes));
        else prev[i].replaceWith(el);
      });
      for(const el of prev.slice(size))el.remove();
      stamp=body;
    }
  }
  let lastRead=0,revision=0;
  async function visits(){
    if(!live.active||mode!=='past'||busy)return;
    const seq=++ticket;
    busy=true;lastRead=performance.now();historySeat=live.seat;
    if(!recent.children.length)recent.textContent='Загружаем визиты…';
    try{
      const data=await live.visits();
      if(ticket!==seq||live.seat!==historySeat||mode!=='past')return;
      const markup=KubachiMapVisits(data,html,b,icon);
      if(markup!==recent._body){recent.innerHTML=markup;recent._body=markup}
    }catch{
      if(ticket===seq){recent.innerHTML='<p>Не удалось загрузить визиты.</p><button data-vm="past">Повторить</button>';recent._body=''}
    }finally{if(ticket===seq)busy=false}
  }
  function paint(){
    if(!root.isConnected)return;
    const connected=live.active,privateParty=trip.state&&!trip.state.village;
    find('vm-history').hidden=!connected;
    tabs.hidden=!connected&&!trip.state;
    find('vm-live').hidden=!!privateParty||!cloud.ready;
    if(mode==='past'){
      if(!connected||historySeat&&live.seat!==historySeat)return switchTab(connected?'now':'places');
      if(performance.now()-lastRead>15000||live.count!==revision){revision=live.count;visits()}
      find('vm-count').textContent=String(live.count);
      return;
    }
    if(!connected&&!trip.state&&mode==='now')return switchTab('places');
    const items=rows(),mark=social.rally();
    project(items);
    const groups=groupItems(mode==='places'?[items[0]]:items);
    draw(groups,mark);
    showRows(items,mark);
    canvas.onclick=e=>{
      const rect=canvas.getBoundingClientRect(),X=(e.clientX-rect.left)*W/rect.width,Z=(e.clientY-rect.top)*H/rect.height;
      if(mode==='now'){
        const g=hits.find(v=>X>=v.a&&X<=v.a+v.w&&Z>=v.d&&Z<=v.d+v.h)?.group||
          groups.find(v=>Math.hypot(X-v.X,Z-v.Z)<37);
        if(g){
          const others=g.people.filter(i=>i.u!==p);
          if(others.length===1)return go(others[0].action);
          if(others.length){
            const mean=k=>others.reduce((a,v)=>a+v[k],0)/others.length;
            const cx=mean('x'),cz=mean('z'),radius=Math.max(42,...others.map(v=>Math.hypot(v.x-cx,v.z-cz)));
            sector=[cx,cz,200/radius,200/radius];page=0;background='';list.scrollTop=0;paint();return;
          }
        }
      }
      let best=mode==='places'&&setPin?27:52,id=-1;
      spots.forEach(([a,b],i)=>{const d=Math.hypot(projection.x(a)-X,projection.z(b)-Z);if(d<best){best=d;id=i}});
      if(id>=0)return station(id);
      if(mode==='places'&&setPin)setPin(...projection.world(X,Z));
    };
  }
  function switchTab(next){
    ticket++;busy=false;mode=next;page=0;pages.hidden=true;sector=null;background='';list.scrollTop=0;
    for(const a of tabs.children)a.setAttribute('aria-pressed',String(a.dataset.vm===mode));
    list.hidden=legend.hidden=mode!=='now';places.hidden=mode!=='places';recent.hidden=mode!=='past';
    find('vm-panel').hidden=mode==='past';
    root.dataset.tab=mode;
    if(setPin&&mode==='places')canvas.setAttribute('aria-label','Коснись свободной точки карты, чтобы поставить метку');
    recent.replaceChildren();recent._body='';historySeat='';lastRead=-20000;
    paint();
  }
  root.addEventListener('click',e=>{
    const step=e.target.closest('[data-step]');
    if(step){page+=Number(step.dataset.step);list.scrollTop=0;paint();return}
    const button=e.target.closest('[data-vm]');
    if(button)switchTab(button.dataset.vm);
  });
  switchTab(mode);
  const timer=cloud.ready||trip.state?setInterval(paint,750):null;
  return ()=>{ticket++;clearInterval(timer)};
};
