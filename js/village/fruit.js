// One set of rules for offline play and the host's shared garden.
// Only the server supplies the clock, position and balance for shared actions.
(function(){
  const varieties=[
    {tree:'Яблоня',fruit:'Яблоки',price:0,rate:12,kg:4,seconds:30,tone:0xc73a24},
    {tree:'Груша',fruit:'Груши',price:45,rate:18,kg:4,seconds:48,tone:0xdda934},
    {tree:'Слива',fruit:'Сливы',price:65,rate:24,kg:4,seconds:60,tone:0x62366c}
  ];
  const sites=[[12.04,1.95],[14.25,-1.24],[18.66,4.17]];
  const grill=[17.79,1.04],tea=[-372.424,64.253],market=[-8.72,13.44];
  // Parcel-local distances. The same tests run for solo and multiplayer.
  const capacity=3;
  const animals=[[3.87,5.39],[4.69,2.48],[4.97,4.05]];
  // Leave the feeding and milking side of the animal free for the worker.
  function attendant(i,slot){
    const [x,z]=animals[i], [u,v]=[
      [[2.24,5.51],[2.77,4.05],[3.74,3.62],[1.92,4.38]],
      [[3.584,2.057],[5.633,2.366],[4.71,1.52],[3.68,1.31]],
      [[5.72,3.57],[4.38,3.62],[5.79,4.41],[5.18,3.05]]
    ][i][slot%4];
    return [u,v,Math.atan2(z-v,x-u)];
  }
  function beside(p,[u,v],radius){
    const c=Math.cos(.246),s=Math.sin(.246);
    return p.car<0&&!p.ride&&!p.inside&&Math.hypot(p.x+386-c*u+s*v,p.z-58.7-s*u-c*v)<=radius;
  }
  function useWater(stock,id){
    const n=stock.pails?.[id];
    if(!(Number.isInteger(n)&&n>0&&n<=capacity))return false;
    stock.pails[id]=n-1;return true;
  }
  const price=120,meat=36,side=7000,burn=50000;
  const basket=g=>g?.basket||[0,0,0];
  const value=g=>basket(g).reduce((v,n,i)=>v+n*varieties[i].rate,0);
  function barbecue(g,now){
    const f=g?.fire;
    if(!f)return {state:g?.grill?'cold':'missing'};
    const ms=now-(f.turn||f.start);
    if(ms>=burn||f.turn&&f.turn-f.start>=burn)return {state:'burnt'};
    if(ms<side)return {state:f.turn?'second':'first',left:Math.ceil((side-ms)/1000)};
    return {state:f.turn?'serve':'turn',left:Math.ceil((burn-ms)/1000)};
  }
  function apply(doc,player,action,now){
    const {op,i,kind}=action||{};
    const at=op==='sell'?market:tea;
    if(!Number.isFinite(player?.x)||!Number.isFinite(player.z)||player.car>=0||player.inside||player.ride||
      Math.hypot(player.x-at[0],player.z-at[1])>(op==='sell'?8:8.5))
      return op==='sell'?'Выйди на базарную площадь':'Подойди к столу в саду';
    const g=doc.grove||{trees:[null,null,null],basket:[0,0,0],portions:0};
    const tree=Number.isInteger(i)&&i>=0&&i<sites.length?g.trees[i]:undefined;
    const state=barbecue(g,now).state;
    const stale='Уже изменилось. Проверь сад',poor='Не хватает серебра. Продай фрукты на базаре';
    let line;
    switch(op){
      case 'plant':{
        if(tree!==null||!Number.isInteger(kind)||!varieties[kind])return stale;
        const v=varieties[kind];
        if(doc.cash<v.price)return poor;
        doc.cash-=v.price;g.trees[i]={kind,placed:now};
        line=v.tree+' · посажена'+(v.price?' −'+v.price+' ✦':'');break;
      }
      case 'water':
        if(!tree||tree.ready)return stale;
        if(!beside(player,sites[i],1.65))return 'Подойди ближе к дереву';
        if(!useWater(doc.session||doc,player.pid||'solo'))return 'Набери воды у колодца';
        tree.watered=now;tree.ready=now+varieties[tree.kind].seconds*1000;
        line=varieties[tree.kind].tree+' · полили';break;
      case 'pick':{
        if(!tree?.ready||tree.ready>now)return 'Плоды ещё не созрели';
        const v=varieties[tree.kind];
        g.basket[tree.kind]+=v.kg;
        tree.mature=true;tree.watered=tree.ready=0;
        line=v.fruit+' · +'+v.kg+' кг';break;
      }
      case 'old':
        if(g.next>now)return 'Яблоки ещё не созрели';
        g.next=now+180000;g.basket[0]+=5;
        line='Старые яблони · +5 кг';break;
      case 'sell':{
        const amount=value(g);
        if(!amount)return 'В корзине пусто';
        doc.cash+=amount;g.basket=[0,0,0];line='Базар · +'+amount+' ✦';break;
      }
      case 'install':
        if(g.grill)return stale;
        if(doc.cash<price)return poor;
        doc.cash-=price;g.grill=true;line='Поставили мангал · −'+price+' ✦';break;
      case 'fire':
        if(state!=='cold'||g.portions)return stale;
        if(doc.cash<meat)return poor;
        doc.cash-=meat;g.fire={start:now};line='Шампуры на углях · −'+meat+' ✦';break;
      case 'turn':
        if(state!=='turn')return 'Проверь угли';
        g.fire.turn=now;line='Перевернули шампуры';break;
      case 'serve':
        if(state!=='serve')return 'Проверь вторую сторону';
        g.fire=null;g.portions=4;line='За стол! Четыре порции шашлыка';break;
      case 'clear':
        if(state!=='burnt')return stale;
        g.fire=null;line='Убрали пригоревшие шампуры';break;
      case 'eat':
        if(!player.orchardSeat||!g.portions)return 'Сядь за стол, пока шашлык горячий';
        g.portions--;line='Шашлык · за столом осталось '+g.portions;break;
      default:return stale;
    }
    if(['plant','water','pick','turn','fire','serve','eat'].includes(op)){
      const by=player.pid||'solo';
      const slot=op==='eat'?3+player.orchardSeat:['turn','fire','serve'].includes(op)?3:i;
      g.motion=[{by,op,i:slot,at:now},...(g.motion||[]).filter(m=>m.by!==by&&m.i!==slot&&now-m.at<2200)].slice(0,4);
    }
    doc.grove=g;g.line=line;
  }
  const api={animals,attendant,capacity,beside,useWater,apply,barbecue,basket,value,sites,grill,varieties,price,meat,side,burn};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.KubachiFruit=api;
})();
