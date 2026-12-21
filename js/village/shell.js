// Контурные знаки для дневника, заставки и управления.
window.KubachiShell=(()=>{
  const paths={
    home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9M9 10h6',
    board:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15M5 9h4M5 12h3M15 9h4M15 12h3',
    places:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
    garage:'M3 11l2-6h14l2 6v7H3Zm0 0h18M6 14h3m6 0h3M5 18v2m14-2v2',
    town:'M2 21h20M3 21V10l5-4 5 4v11m1-13V3h2v2h3V3h2v18M7 21v-6h2v6M17 10h1m-1 4h1',
    looks:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a8 6 0 0 1 16 0v1Z',
    settings:'M3 6h9m4 0h5M3 12h4m4 0h10M3 18h11m4 0h3M16 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM11 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    walk:'M2 20 10 6l5 8 3-4 5 10ZM7 11l3 1 2-2m4-5a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
    photo:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    next:'M3 12h17m-7-7 7 7-7 7',
    case0:'M3 8h18v13H3zM2 5h20v4H2zM12 5v16M12 5C7-3 2 4 9 5m3 0c5-8 10-1 3 0',
    case1:'M2 4h20v16H2zM6 4v16M18 4v16M2 9h4m-4 6h4m12-6h4m-4 6h4M6 12h12',
    rescue:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 9v6m-3-3h6',
    back:'M20 12H3l7-7m-7 7 7 7',
    field:'M12 22v-9q0-8 10-10-1 11-10 10ZM12 17Q2 16 2 6q10 1 10 11Z',
    build:'m3 19 11-11 3 3L6 22Zm8-13 4-4q5 0 7 6l-3 4Zm-2 2 4 4',
    decor:'M7 14V6q0-3 5-3t5 3v8M7 11q-4-4-4 1v6h18v-6q0-5-4-1M7 14h10M6 18v3m12-3v3',
    trade:'M3 3h18l1 6q-2 5-5 1-5 4-10 0-3 4-5-1Zm1 9v9h16v-9m-11 9v-6h6v6M8 4l-1 6m9-6 1 6',
    medal:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM12 5l2.4 4.6L19 12l-4.6 2.4L12 19l-2.4-4.6L5 12l4.6-2.4Z',
    roof:'M2 21V11h7v10m4 0V7h9v14M3 6q6-7 13-2m-3-3 3 3-4 1',
    runs:'M14 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0ZM5 10l4-3 5 2 3 4h4M13 9l-4 6 6 2-2 5M9 15l-3 4H2',
    craft:'M2 9l5-6h10l5 6-10 12Zm0 0h20M12 3 8 9l4 12 4-12-4-6',
    dance:'M9 17V6l11-3v12M9 10l11-3M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0Zm11-2a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
    weather:'M6 16a4 4 0 0 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6H6Zm2 3-1 2m6-2-1 2m6-2-1 2',
    detail:'M3 4h18v13H3Zm9 13v3m-4 0h8M6 13l4-4 3 3 2-2 3 3',
    layers:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    third:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    plus:'M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0Zm12 5 6 6M7 10h6m-3-3v6',
    minus:'M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0Zm12 5 6 6M7 10h6',
    jump:'M5 11l7-7 7 7M12 4v13M5 21h14',
    close:'m5 5 14 14M19 5 5 19',
    pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
  };
  function icon(key){
    return '<svg class="sign" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
  }
  const names=['Дневник','Места','Мой дом','Село','Гараж','Герои'];
  const routes=['board','places','home','town','garage','looks'];
  function nav(current){
    return '<nav class="atlas" aria-label="Разделы">'+routes.map((id,i)=>
      '<button data-go="'+id+'" '+(current===id?'aria-current="page"':'')+'>'+icon(id)+names[i]+'</button>').join('')+'</nav>';
  }
  function control(button,glyph,label){
    button.innerHTML=icon(glyph);
    button.title=label;button.setAttribute('aria-label',label);
  }
  function title(resume){
    const action=(key,label)=>'<button data-go="'+key+'">'+icon(key)+label+'</button>';
    return '<div class="arrival">'+
      '<div class="mist">'+Array.from({length:20},(_,i)=>'<i style="--u:'+(i*37%100)+'%;--v:'+(i*23%35)+'%;--t:-'+(i*1.29)+'s"></i>').join('')+'</div>'+
      '<button class="adjust" data-go="settings" aria-label="Настройки">'+icon('settings')+'</button>'+
      '<section class="intro"><div class="emblem"></div><h1>Кубачи</h1><p>До свадьбы один день</p>'+
      '<div class="doors"><button class="start" data-go="geo">Карта Кубачи'+icon('next')+'</button>'+
      '<div class="explore-links"><button class="stroll" data-go="'+(resume?'board':'job0')+'">'+icon('board')+(resume?'Продолжить сюжет':'Начать сюжет')+'</button><button class="stroll" data-go="walk">'+icon('walk')+'Прогулка</button></div></div></section>'+
      '<nav class="quick">'+action('home','Мой дом')+action(resume?'places':'board',resume?'Все места':'Дневник')+action('looks','Герои')+'</nav></div>';
  }
  function decorate(mode,el){
    if(['town','places','board','garage','looks','runs','friends','album'].includes(mode)){
      el.classList.add('journal');
      el.insertAdjacentHTML('beforeend',nav(mode));
    }
    for(const b of el.querySelectorAll('button.item,button.tag')){
      const id=b.dataset.go;
      if(!id||b.hidden||b.querySelector('svg'))continue;
      if(id==='board'&&b.textContent==='‹ Задания')b.textContent='‹ Дневник';
      const sign=b.textContent.startsWith('‹')?'back':paths[id]?id:id.startsWith('job')?(id==='job1'?'runs':'garage'):
        id.startsWith('visit')?'pin':id.startsWith('roof')?'roof':/^run\d/.test(id)?'runs':id.startsWith('town-site')?'trade':null;
      if(sign){
        if(sign==='back')b.firstChild.textContent=b.firstChild.textContent.replace(/^‹\s*/,'');
        b.insertAdjacentHTML('afterbegin',icon(sign));
      }
    }
  }
  return {icon,nav,title,decorate,control};
})();
