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
    panel.innerHTML='<button data-go="face" aria-keyshortcuts="V">'+
      glyph('M3 9Q3 7 5 7H8L10 4H15L17 7H20Q22 7 22 9V18Q22 20 20 20H5Q3 20 3 18ZM16.3 13A3.8 3.8 0 1 1 8.7 13A3.8 3.8 0 1 1 16.3 13ZM18.8 10H19')+'</button>'+
      '<button data-go="rear" aria-label="Посмотреть назад" aria-keyshortcuts="B">'+
      glyph('M12 3V7M3.3 7H20.7Q22 7 22 8.8L23 15Q23.5 18 21 18H3Q.5 18 1 15L2 8.8Q2 7 3.3 7ZM5 18L9.5 11M19 18L14.5 11M12 10V11M12 14V15.5')+'</button>'+
      '<output aria-live="polite" hidden></output>';
    const [lens,back,label]=panel.children;
    let last=-1,hideAt=0;
    return function sync(driver,now){
      if(!driver){if(panel.parentNode)panel.remove();last=-1;return}
      if(panel.parentNode!==play&&play.querySelector('#ride'))play.appendChild(panel);
      const i=state.current(),next=cam.rear?views.length:i;
      if(last!==next){
        back.setAttribute('aria-pressed',String(!!cam.rear));
        lens.style.setProperty('--lens',100*i/views.length+'%');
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
