// Shared by the diary, the map and the in-world interaction prompt.
// Indices also correspond to server/trip.mjs. Keep old saves and party stages intact.
window.KubachiMissions=(()=>{
  const chapters=[
    ['Узелок Амина',0,'Спроси Амина','К свадьбе Ахмед выковал брошь. Застёжка пропала, а в магазин кто-то принёс узелок с именем невесты.','На площади нажми «Спросить Амина». Запомни, что торчит из узелка.','Первая улика'],
    ['Почерк левши',17,'Открой печать','Те же три знака на воротах под мостом. Амин вспомнил, что незнакомец писал левой рукой.','Спустись под арку. Нажимай знаки на ленте справа налево.','Ключ и 60 ✦'],
    ['Пока дверь открыта',15,'Отнеси ключ','«Кто последний до башни, тот моет посуду». В записке мелким почерком приписано «Я уже наверху».','На подъёме начни забег. Добеги до метки пешком. Опоздание лишает только премии.','125 ✦ · быстрее 20 с +60 ✦ · прыжок по сигналу +35 ✦'],
    ['За вывеской',2,'Осмотри тайник','За вывеской что-то звякнуло. Похоже, кто-то успел подложить ещё пару свёртков.','У ворот вспомни улику из узелка Амина. На шерсти осталась чёрная нитка.','Дружба с Ахмедом'],
    ['Последний лепесток',0,'Вырежи узор','Застёжка на месте, но на ней выцарапана маска. Ахмед предлагает спрятать её в узоре.','На площади обведи один лепесток по золотым точкам. В конце вернись к первой.','От 140 ✦'],
    ['Поймай жест',16,'Повтори жесты','В круг вышел пальтар. На рукаве распустилась чёрная нитка. Он подмигивает и прячет руки за спиной.','Прими вызов и нажимай «Лови!» при совпадении колец. Нужно 2 попадания из 3.','80 ✦'],
    ['Слово за тобой',16,'Станцуй лезгинку','Пальтар уступает круг. У самого края Камиль уже наводит на вас объектив.','Выбери «Лезгинка» и нажимай «Хоп!» в такт кольцу. Нужно 4 попадания из 12.','10 ✦ за такт, до 90 ✦'],
    ['Секунду, снимаю!',16,'Вручи брошь','Из-под маски слышен голос Расула. Он просит прикрыть его, а Камиль обещает лучший кадр вечера.','Передай подарок. От решения зависит, кто из друзей запомнит этот вечер.','300 ✦ и маска домой']
  ].map(([title,place,verb,plot,hint,reward])=>({title,place,verb,plot,hint,reward}));
  const clues=[[0,17],[16,2]];
  const footPay=[100,120,390,200,240,180,110,460,245,335,680];
  const casePay=log=>Math.max(60,180-(log?.mistakes||0)*35);
  function racePay(job,elapsed,bumps){
    const speed=elapsed<job.par?60:0,care=job.cargo?Math.max(0,75-bumps*15):0;
    return {speed,care,total:job.reward+speed+care};
  }
  function boxPay(k,late){
    return late?90:k===1?420:970;
  }
  function orderPay(h,wedding){
    return 670+Math.min(250,h.skill*39)+(wedding?185:0)+Math.max(-180,Math.min(340,21*(h.rep+1)));
  }
  // A personal investigation or work order may be paused while playing with a party.
  function goal(data,stage,cargo,party){
    const h=data.highland;
    if(!party&&h.focus==='free')return null;
    if(!party&&h.focus==='forge'){
      if(h.orders)return {at:16,title:'Продай серьги',action:'sell',page:'business',label:'Заказ · 3/3',radius:5};
      if(h.metal)return {at:6,title:'Сделай серьги',action:'forge',page:'business',label:'Заказ · 2/3',radius:16};
      return {at:6,title:'Купи заготовку',action:'business',page:'business',label:'Заказ · 1/3',radius:16};
    }
    if(!party&&(h.focus==='case0'||h.focus==='case1')){
      const i=Number(h.focus.at(-1)),log=data.cases?.open?.[i];
      if(log){
        const n=log.found===3?-1:log.found&1?1:0;
        return {at:n<0?null:clues[i][n],title:n<0?'Сопоставь улики':'Изучи улику',action:n<0?h.focus:'clue'+n,page:h.focus,label:'Улики · '+(n<0?2:log.found?1:0)+'/2',radius:5};
      }
    }
    if((cargo===1||cargo===2)&&(party||h.focus!=='story')){
      const due=cargo===1?16:18;
      return {at:cargo+3,title:'Передай ящик',action:'deliver',page:'cargo',label:party?'Доставка':h.hour>=due?'Опоздание · 90 ✦':'До '+due+':00',radius:18};
    }
    const c=chapters[stage];
    if(!c)return null;
    return {at:c.place,title:c.verb,action:party?'team':'campaign',page:party?'team':'campaign',label:(party?'Вместе':'Сюжет')+' · '+(stage+1)+'/8',radius:[6,4,6,9,6,4,4,4][stage]};
  }
  // Each checkpoint has a physical action. The race clock pauses in menus.
  const courses=[
    ['Чуду для мастера',[0,17,1],['jump','brake'],22,'Амин спорит, что ты не перепрыгнешь лужу у арки с подносом. У кафе остановись, чтобы передать завтрак.','Мастер проверил поднос. Даже сметана на месте!'],
    ['Код под аркой',[1,0,17],['memory','recall'],23,'На площади запомни клеймо. Под мостом найди его среди трёх похожих.','Замок открыт. Внутри запасной ключ от этого же замка.'],
    ['Почта соседей',[3,4,14],['beat','brake'],75,'У школы передай эстафету точно в такт. У соседей отдышись и вручи письмо.','Сосед прочёл вслух «Кто последний — ставит чай!»'],
    ['Рыжик на свободе',[0,14,4],['quiet','quiet'],39,'Подкрадись к Рыжику у соседей, потом у школы. Пройди несколько шагов медленно, слегка сдвигая джойстик или с Shift.','Кот сидит на весах. Яблок теперь ровно на два кило меньше.'],
    ['Клеймо мастера',[12,11,6],['memory','recall'],45,'В мастерской запомни два знака ученика. На комбинате повтори их по порядку.','Подпись ученика теперь рядом с подписью мастера.'],
    ['Башня в кадре',[15,2,15],['turn','beat'],32,'От башни наведи камеру на подъём. На обратном пути поймай момент затвора.','Камиль проверил плёнку. «А это кто там за спиной?»'],
    ['Хлопки на свадьбе',[14,13,16],['beat','beat'],18,'Музыкант без метронома. Отбей два разных вступления у входа и в самом кругу.','Барабанщик кивает. Оказывается, он просто ждал, когда принесут чай.'],
    ['Вода для гонцов',[10,6,11],['brake','quiet'],87,'Остановись у комбината, чтобы набрать воды из фляги. К мастерской подойди шагом и не пролей.','Ученик сделал глоток и опять взялся за резец.'],
    ['Два футляра',[6,11,12],['memory','recall'],48,'В мастерской две коробочки из трёх. Назови в лавке знак на пропавшем футляре.','В лавке пересчитали футляры. Один оказался подозрительно лёгким.'],
    ['След на склоне',[8,2,15],['jump','turn'],63,'Перепрыгни канаву у ворот, затем на подъёме оглянись на башню и сверь след.','Узор на подошве совпал. Пальтар всё время шёл задом наперёд.'],
    ['Открытка из Кубачи',[9,8,2],['turn','beat'],130,'У Джумы поймай в кадр направление к башне. У ворот нажми затвор вовремя.','Весь спуск в одном кадре. На обороте Камиль написал твоё время.']
  ].map(([name,route,tasks,par,brief,end])=>({name,route,tasks,par,brief,end}));
  const cues={jump:'Прыгни у метки ↑',brake:'Стой у метки 1 с',quiet:'Иди шагом 1 с',turn:'Смотри по стрелке',beat:'Поймай ритм',memory:'Запомни знак',recall:'Назови знак',park:'Затормози у метки'};
  function checkpoint(r,dt,speed,jump,angle){
    const task=r.tasks[r.leg],ok=task==='turn'?Math.abs(angle)<.25:task==='quiet'?speed>0&&speed<=2.4:
      task==='brake'?speed<.1:task==='park'?speed<1.8:false;
    r.hold=ok?r.hold+dt:0;
    return task==='pass'||task==='jump'&&jump||r.hold>=(task==='turn'?.45:task==='park'?.32:1);
  }
  function medal(r,course){
    return r.elapsed<course.par&&!r.misses?80:r.elapsed<course.par||!r.misses?40:0;
  }
  function challenge(i){
    const a=Math.floor(Math.random()*3),b=(a+1+Math.floor(Math.random()*2))%3;
    if(i===4)return {ask:'Запомни подпись',seen:[a,b],answer:[a,b],question:'Повтори знаки по порядку'};
    if(i===8)return {ask:'Какого знака тут нет?',seen:[a,b],answer:[3-a-b],question:'Какой знак пропал?'};
    return {ask:'Запомни клеймо',seen:[a],answer:[a],question:'Какое клеймо?'};
  }
  return {challenge,courses,cues,checkpoint,medal,chapters,clues,footPay,casePay,racePay,boxPay,orderPay,goal};
})();
