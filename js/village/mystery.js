// На площади. В блокнот попадают только те показания, которые игрок нашёл сам.
window.KubachiMystery=(()=>{
  const titles=['Три свёртка','Плёнка без номеров'];
  const ribbons=['Синяя лента','Алая лента','Золотая лента'];
  const ornaments=['птица','рыба','луна'];
  const shots=['Танец на площади','Букет на крыше','Кортеж у башни'];
  const sites=[
    [7.25,-9.47,'Лавка мастера'],[22,-7.55,'У продуктового магазина'],
    [10.42,-1.15,'Лавка тканей'],[15.05,-8.35,'У старого музея']
  ];
  function shuffle(){
    const a=[0,1,2];
    for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function story(k,p){
    const [a,b,c]=p.order,[i,j,l]=p.marks;
    const pairs=[];
    pairs[a]=ornaments[l];pairs[b]=ornaments[i];pairs[c]=ornaments[j];
    const receipt=ribbons.map((r,n)=>r+' — '+pairs[n]);
    if(!k)return {
      intro:'Мастер упаковал ключ от башни, кольца и ложки в одинаковые свёртки. На каждом своё клеймо. Подписи унёс ветер.',
      sites:[0,1],options:ribbons,answer:[a],
      clues:['В накладной вместо названий нарисованы клейма. На кольцах — '+ornaments[i]+', на ложках — '+ornaments[j]+'. Третье клеймо — '+ornaments[l]+'.',
        'Расул записал две пары, пока завязывал узлы. «'+receipt[i]+'. '+receipt[j]+'. А потом меня отвлекли абрикосы».'],
      question:'Какой свёрток отнести хранительнице?',
      explain:'Клеймо ключа — '+ornaments[l]+'. '+ribbons[a]+'! Мастер заглянул в карман и нашёл там ещё один ключ. От своего дома.'
    };
    return {
      intro:'Ветер сорвал со стенда три свадебных снимка. Фотографу надо развесить их по порядку, а свидетели помнят только по два события.',
      sites:[2,3],options:shots,answer:p.order,
      clues:['Швея помнит, что кадр «'+shots[c]+'» сняли позже, чем «'+shots[b]+'». «Солнце уже спряталось за горой».',
        'На полях альбома записано, что кадр «'+shots[a]+'» снят раньше кадра «'+shots[b]+'».'],
      question:'Разложи кадры от первого до последнего.',
      explain:p.order.map(n=>shots[n]).join(' → ')+'. Фотограф нашёл четвёртый кадр. На нём его собственный палец.'
    };
  }
  function create({ctx,btn,row,el,panel,wallet,data,save,ping,board,result}){
    const {S,T,scene,placeHero,setView,keys}=ctx;
    const book=data.cases ||= {solved:[0,0],open:[]};
    let k,state,plot,near=-1,selection=[],root,overlay=false,guide=false;
    function start(index){
      k=index;
      state=book.open[k] ||= {order:shuffle(),marks:shuffle(),found:0,mistakes:0,help:false};
      save();plot=story(k,state);
      panel('brief',row(btn('board','‹ Дневник','tag'),wallet())+
        '<article class="board"><small>Истории площади · '+(k+1)+'/2</small><h2>'+titles[k]+'</h2><p>'+plot.intro+'</p>'+
        '<p>Загляни в два места на площади. Ищи письма с красной печатью. Открыть письмо можно вблизи, кнопкой или клавишей F.</p>'+
        '<p>За разгадку до 180 ✦. Подсказка и ошибки уменьшают премию. Время не ограничено.</p>'+
        btn('caseGo',state.found?'Продолжить поиски':'Выйти на площадь','main')+'</article>','square');
    }
    function envelope(i){
      const [x,z]=sites[plot.sites[i]],g=new T.Group();
      function piece(geo,tone,X,Y,Z){
        const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:tone}));
        m.position.set(X,Y,Z);g.add(m);return m;
      }
      piece(new T.BoxGeometry(.64,.41,.05),0xffe7b2,0,0,0);
      for(const s of [-1,1])piece(new T.BoxGeometry(.38,.025,.066),0xb98650,s*.16,.08,0).rotation.z=s*.55;
      piece(new T.CylinderGeometry(.088,.088,.09,12),0xb52b27,0,-.036,0).rotation.x=Math.PI/2;
      g.position.set(x,S.region.ground(x,z)+1.3,z);
      g.visible=!(state.found&(1<<i));root.add(g);
    }
    function dispose(){
      if(!root)return;
      scene.remove(root);root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});
      root=null;S.course=null;document.body.classList.remove('on-course');
      for(const key in keys)keys[key]=false;
    }
    function go(){
      setView(null);panel('walk',row(btn('caseQuit','‹ Дневник','tag'),btn('caseBook','Блокнот','tag'))+
        '<div class="case-status tag"></div><button class="case-read main" data-go="caseRead" hidden></button><div class="case-overlay" hidden></div>');
      S.level='ground';placeHero(12.3,-5.2,-2.23,-2.23);
      root=new T.Group();scene.add(root);envelope(0);envelope(1);
      document.body.classList.add('on-course');
      near=-1;overlay=false;guide=false;selection=[];
      const status=el.querySelector('.case-status'),read=el.querySelector('.case-read');
      const projected=new T.Vector3(),origin=new T.Vector3();
      let clock=0;
      S.course={investigation:true,foot:true,get hold(){return overlay;},step(dt,cam){
        clock+=dt;near=-1;let hint='',best=Infinity;
        cam.updateMatrixWorld();
        root.children.forEach((g,i)=>{
          if(!g.visible)return;
          const [x,z,name]=sites[plot.sites[i]],d=Math.hypot(S.px-x,S.pz-z);
          g.position.y=S.region.ground(x,z)+1.47+.07*Math.sin(clock*2+i);g.quaternion.copy(cam.quaternion);
          if(d<2.05&&Math.abs(S.py-g.position.y)<2)near=i;
          if(d>=best)return;
          best=d;hint=name;
          if(guide){
            projected.copy(g.position).project(cam);origin.set(S.px,S.py+1.47,S.pz).project(cam);
            const a=projected.z>1?Math.PI:Math.atan2((projected.x-origin.x)*innerWidth,(projected.y-origin.y)*innerHeight);
            hint='↑↗→↘↓↙←↖'[(Math.round(a*4/Math.PI)+8)&7]+' '+name+' · '+Math.ceil(d)+' м';
          }
        });
        const text=state.found===3?'Обе улики в блокноте':(state.found?'1/2':'0/2')+' · '+hint;
        if(status.textContent!==text)status.textContent=text;
        read.hidden=overlay||near<0;
        if(!read.hidden)read.textContent='F · Прочесть письмо';
      },interact:()=>{if(!overlay&&near>=0)take();},cancel:()=>{if(overlay)hide();else{dispose();board();}}};
      if(state.found===3)notes();
    }
    function hide(){
      overlay=false;el.querySelector('.case-overlay').hidden=true;
      for(const key in keys)keys[key]=false;
    }
    function take(){
      if(near<0)return;
      state.found|=1<<near;root.children[near].visible=false;save();ping();near=-1;notes();
    }
    function notes(error=false){
      overlay=true;const box=el.querySelector('.case-overlay');box.hidden=false;
      el.querySelector('.case-read').hidden=true;
      const ready=state.found===3;
      box.innerHTML='<article class="board"><small>Полевой блокнот</small><h2>'+titles[k]+'</h2>'+
        plot.sites.map((n,i)=>'<p><b>'+sites[n][2]+'</b><br>'+((state.found&(1<<i))?plot.clues[i]:'Письмо пока не найдено')+'</p>').join('')+
        (ready?'<p><b>'+plot.question+'</b></p>'+(error?'<p>Не сходится. Сверь обе записи ещё раз.</p>':'')+
          plot.options.map((label,i)=>btn('casePick'+i,(selection.includes(i)?(selection.indexOf(i)+1)+' · ':'')+label,'item',selection.includes(i))).join('')+
          (selection.length?btn('caseClear','Сбросить порядок','sub'):''):
          btn('caseHint',guide?'Скрыть направление':'Показать направление'+(state.help?'':' · −30 ✦ от премии'),'sub'))+
        btn('caseClose','К площади','main')+'</article>';
    }
    function choose(i){
      if(!overlay||state.found!==3||selection.includes(i))return;
      selection.push(i);
      if(selection.length<plot.answer.length)return notes();
      if(selection.some((n,j)=>n!==plot.answer[j])){
        state.mistakes++;selection=[];save();notes(true);return;
      }
      const reward=Math.max(60,180-state.mistakes*35-(state.help?30:0));
      const gift=book.solved[k]?'':k?' Дома тебя ждёт картина с видом на горы.':' В гостиной появилась серебряная башня.';
      book.open[k]=null;book.solved[k]++;data.silver+=reward;
      dispose();save();ping();
      result(titles[k],'Дело раскрыто · +'+reward+' ✦',plot.explain+gift,
        row(btn('board','Дневник'),k?btn('home','Домой','main'):btn('job1','Нести ключ','main')));
    }
    function click(id){
      if(id==='case0'||id==='case1')return start(+id.slice(-1));
      if(id==='caseGo')return go();
      if(!root)return;
      if(id==='caseQuit'){dispose();board();}
      if(id==='caseClose')hide();
      if(id==='caseRead')take();
      if(id==='caseBook')notes();
      if(id==='caseHint'){guide=!guide;state.help=true;save();hide();}
      if(id==='caseClear'){selection=[];notes();}
      if(id.startsWith('casePick'))choose(+id.slice(-1));
    }
    return {click,start,book};
  }
  return {create,story,titles};
})();
