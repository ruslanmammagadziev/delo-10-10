// One shared countdown, based on the unwrapped pulse of the actual song.
// Only the owner chooses the prop. Joining friends choose their own reply.
window.KubachiJoke=function(beat,p,peers){
  const users=[p,...peers].filter(q=>!q.inside&&q.car<0&&Math.hypot(q.x+6,q.z+1)<4.6);
  const key=q=>q.pid||p.me||'me';
  const order=(a,b)=>key(a)<key(b)?-1:1;
  const hosts=users.filter(q=>q.prank&&q.action==='dance'&&beat-q.prank.at>=-2&&beat-q.prank.at<19);
  const host=hosts.sort((a,b)=>a.prank.at-b.prank.at||order(a,b))[0];
  if(!host)return null;
  const {at,kind,pass}=host.prank;
  const friend=users.filter(q=>q!==host&&q.action==='dance'&&q.reply?.at===at&&q.reply.choice).sort(order)[0];
  const bounce=friend?.reply.choice===2;
  // The prop, particles and the mask's reaction share one recipient.
  const recipient=!pass||friend&&!bounce?1:0;
  return {host,friend,at,age:beat-at,kind,pass,bounce,save:pass&&friend?.reply.choice===3,recipient};
};

window.KubachiProps=function(T,parent,hat){
  const {PI,cos,sin}=Math;
  const rig=()=>{const g=new T.Group();parent.add(g);return g};
  const flowers=rig(),cake=rig(),spill=rig(),second=hat.clone();
  parent.add(second);
  const pieces=[hat,flowers,cake];
  const moss=0x3d7237,cream=0xffe7ba,red=0xc93143;
  function prop(o,geometry,color,x,y,z){
    const m=new T.Mesh(geometry,new T.MeshLambertMaterial({color}));
    m.position.set(x,y,z);o.add(m);return m;
  }
  const disk=(o,r,h,y,c)=>prop(o,new T.CylinderGeometry(r,r*.975,h,20),c,0,y,0);
  const dot=new T.IcosahedronGeometry(1,1);
  disk(flowers,.039,.335,-.028,moss);disk(flowers,.052,.066,-.046,0xd6b062);
  for(let i=0;i<15;i++){
    const a=2.4*i,r=.047*Math.sqrt(i);
    prop(flowers,dot,[0xffecdd,red,0xfe89af][i%3],r*cos(a),.252-r*.44,r*sin(a)).scale.set(.082,.072,.074);
    if(i%2)prop(flowers,dot,moss,.17*cos(a),.112,.17*sin(a)).scale.set(.065,.046,.081);
  }
  disk(cake,.293,.037,0,0xa98348);
  for(const [i,r] of [.241,.173,.099].entries()){
    disk(cake,r,.103,i*.107+.065,cream);disk(cake,r+.006,.024,i*.107+.063,0xbb4161);
  }
  for(let i=0;i<3;i++)prop(cake,dot,red,.05*cos(i*2.1),.363,.05*sin(i*2.1)).scale.setScalar(.045);
  const scraps=Array.from({length:34},(_,i)=>prop(spill,dot,[red,cream,0xffbd39,0xfdf4da][i%4],0,0,0));
  const clamp=t=>Math.max(0,Math.min(1,t));
  function arc(o,from,to,k,high){
    const l=clamp(k);
    o.position.copy(from).lerp(to,l);
    o.position.y+=4*high*l*(1-l);
    o.rotation.z=sin(l*PI)*.39;
    o.rotation.y=2*PI*l;
  }
  return (heads,cast,frame,stage)=>{
    const j=frame.joke;
    for(const o of pieces)o.visible=false;
    spill.visible=second.visible=false;
    if(heads.length!==2)return;
    const kind=j?.kind??[0,-1,1,2][frame.gag];
    if(kind<0)return;
    const obj=pieces[kind],age=j?.age??0;
    obj.visible=true;obj.scale.setScalar(j?clamp(age+1)*clamp(19-age):clamp(stage*2.3));
    const anchor=(q,hand)=>{
      const actor=cast.get(q.pid||'me');
      if(!actor?.model.head)return heads[0];
      const part=hand?actor.model.limbs[1].wrist:actor.model.head;
      const at=parent.worldToLocal(part.getWorldPosition(new T.Vector3()));
      at.y+=hand?.071:kind===2?.16:.196;
      return at;
    };
    let burst=-1,owner=heads[1];
    if(j){
      const first=anchor(j.host,kind===1),other=j.friend?anchor(j.friend,kind===1):heads[1];
      const target=j.pass?other:heads[0];
      owner=heads[j.recipient];
      if(age<7)arc(obj,heads[0],first,(age-2)/2,.84);
      else if(age<13)arc(obj,first,target,(age-7)/2,.96);
      else arc(obj,target,owner,(age-13)/2,kind===2?.49:1.07);
      if(kind===0&&age>=7){
        second.visible=true;
        arc(second,first,j.save?first:obj.position,(age-7)/2,.58);
        second.position.y+=.19;second.scale.copy(obj.scale).multiplyScalar(.8);
      }
      if(j.save&&age>=13){
        arc(obj,target,anchor(j.friend,true),(age-13)/2,.22);
        return;
      }
      burst=age-15;
      if(kind===0&&burst>0)obj.position.y-=.164*clamp(burst*4);
      if(kind===2)obj.rotation.z+=.26*sin(age*PI);
      if(kind===1)obj.rotation.x=.33*sin(age*PI/2);
    }else{
      arc(obj,heads[0],heads[1],(frame.bar-19)/1.55,1.05);
      burst=frame.bar-20.55;
    }
    if(burst>=0){
      if(kind===2){obj.scale.y*=1-.79*clamp(burst*3);obj.rotation.z=.19}
      if(kind===1)obj.rotation.z+=.78*clamp(burst*2);
      if(kind===0)return;
      spill.visible=burst<3;
      for(let i=0;i<scraps.length;i++){
        const m=scraps[i],a=i*2.4,age=burst*.625;
        const r=age*(.52+1.09*(i%9)/9);
        m.position.copy(owner);m.position.x+=cos(a)*r;m.position.z+=sin(a)*r;
        m.position.y+=(1.59+i%7*.36)*age-4.35*age*age;
        m.visible=m.position.y>.04;
        m.scale.set(.039,kind===1?.012:.034,.028);m.rotation.set(a,age*9,a+age*6);
      }
    }
  };
};
