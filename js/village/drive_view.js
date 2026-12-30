// A driver's lens is local. Never turn the car or its replicated camera boom
// around for a rear check. Use the same main render pass for every view.
window.KubachiDriveView=(()=>{
  const views=[
    {id:'follow',name:'За машиной'},
    {id:'far',name:'Дальний вид',extend:3.3,rise:1.75,lead:1.5},
    {id:'high',name:'Вид сверху',extend:.7,rise:8.6,lead:1.65},
    {id:'hood',name:'С капота'},
    {id:'cab',name:'Из салона'}
  ];
  function create(cam,p){
    let model=-1,owner=null,pressAt=0,until=0;
    const driving=()=>p.car>=0&&!p.ride;
    const current=()=>cam.driver?views.length-1:Math.max(0,views.indexOf(cam.driveLens));
    const clear=()=>{owner=null;until=0;cam.rear=false};
    function select(cabinOnly=false){
      if(!driving())return;
      clear();
      const i=cabinOnly?(cam.driver?0:views.length-1):(current()+1)%views.length;
      cam.driveLens=views[i];cam.driver=cam.driveLens.id==='cab';
      cam.show=false;cam.meetView=0;cam.carArm=cam.extraY=null;cam.yaw=p.a;cam.pitch=.015;
      model=p.car;
    }
    function press(id,now){
      if(!driving()||owner!==null)return;
      if(until>now){clear();return}
      owner=id;pressAt=now;until=0;cam.rear=true;cam.meetView=0;
    }
    function release(id,now,cancel=false){
      if(owner!==id)return;
      owner=null;
      if(!cancel&&now-pressAt<240)until=now+1250;
      else clear();
    }
    function tick(now){
      if(model!==-1&&(!driving()||model!==p.car)){
        clear();cam.driveLens=null;cam.carArm=cam.extraY=null;
        if(!p.ride)cam.driver=false;
      }
      model=driving()?p.car:-1;
      if(until&&now>=until)clear();
      if(cam.driveLens?.id==='cab'&&!cam.driver)cam.driveLens=null;
    }
    return {select,press,release,clear,tick,current};
  }

  // This pair is attached to the persistent HUD, outside the pedal racks.
  // Keep the nodes (and finger ownership) across contextual HUD redraws.
  function controls(state,cam,play){
    const panel=document.createElement('div');
    panel.id='driving-views';
    panel.setAttribute('role','group');panel.setAttribute('aria-label','Обзор за рулём');
    const glyph=path=>'<svg width="24" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
    panel.innerHTML='<button data-go="face" aria-keyshortcuts="V" title="Сменить вид · V">'+
      glyph('M5 7h3l2-3h4l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0')+'Камера</button>'+
      '<button data-go="rear" aria-label="Посмотреть назад" aria-keyshortcuts="B" title="Посмотреть назад · удерживай или нажми B">'+
      glyph('M12 3v4M5 7h14q2 0 2.5 2l.5 6q0 2-2.5 2h-15Q2 17 2 15l.5-6Q3 7 5 7ZM6 17l4-6m8 6-4-6M12 14v1')+'Сзади</button>'+
      '<output aria-live="polite" hidden></output>';
    const [lens,back,label]=panel.children;
    let last=-1,hideAt=0;
    return function sync(driver,now){
      if(!driver){if(panel.parentNode)panel.remove();last=-1;return}
      if(panel.parentNode!==play&&play.querySelector('#ride'))play.appendChild(panel);
      const i=state.current(),next=cam.rear?views.length:i;
      if(last!==next){
        back.setAttribute('aria-pressed',String(!!cam.rear));
        lens.setAttribute('aria-label','Сменить вид · '+views[i].name);
        label.textContent=cam.rear?'Вид назад':views[i].name+' · '+(i+1)+'/'+views.length;
        hideAt=last<0&&!cam.rear?0:now+1200;last=next;
        label.hidden=hideAt===0;
      }
      if(hideAt&&now>=hideAt){label.hidden=true;hideAt=0}
    };
  }

  // +X points forwards. Mount relative to the sprung chassis so the bonnet
  // stays visible on grades, but filter the horizon independently of the body.
  function mounted(camera,cam,p,body,spec,dt){
    const rear=cam.rear,length=spec[1]*.001,height=spec[3]*.001;
    // The short Gazelle bonnet starts much farther forward than a sedan's.
    const nose=rear?-length*.455:length*(p.car===8?.37:.237);
    const eye=rear?Math.max(1.34,height*.84):height*(p.car===8?.615:p.car===7?.794:.845);
    camera.position.set(nose,eye,0);
    body.localToWorld(camera.position);
    const pitch=(body.rotation.z||0)*(rear?-1:1);
    const key=p.car*2+(rear?1:0);
    if(cam.mountKey!==key||!dt)cam.mountPitch=pitch;
    cam.mountKey=key;
    cam.mountPitch+=(pitch-cam.mountPitch)*(1-Math.exp(-dt*12));
    const a=p.a+(rear?Math.PI:0),slope=cam.mountPitch-(rear?.163:.096);
    const eyePos=camera.position;
    camera.lookAt(eyePos.x+Math.cos(a),eyePos.y+Math.tan(slope),eyePos.z+Math.sin(a));
    camera.fov=(camera.aspect<1?79:62)+(rear?8:cam.rush*4);
    camera.updateProjectionMatrix();
    body.visible=!rear;
  }
  return {create,controls,mounted};
})();
