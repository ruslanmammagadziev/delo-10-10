// Coordinates use the same metre grid as the walking and driving solvers.
export const VillageRules={
  places:{0:[-8.72,13.44],1:[22.6,53.2],2:[101.25,92.3],4:[-182,21.54],5:[-1567.4,126.6],6:[-445.4,-924.4],7:[-320.6,-896.8],8:[134,346.4],9:[-16.6,748.4],10:[-614.4,-517.4],11:[-384.4,-890.4],12:[-239.4,-879.4],13:[-10.3,7.81],17:[-12.32,20.42]},
  // Survey centre of the painted parking bays, KubachiResort.world(150,208).
  exhibition:[-1709.842,142.004],
  finishes:[5,4,0,6,9,7],
  garages:[0,1,3,7,2,9,4,5,6,8,10,11],
  prices:[1800,2100,2600,2500,4200,5800,6800,3000,3500,4100,9500,16000],
  roles:{
    patrol:['Патруль','Посты, остановки и погони','shield'],
    taxi:['Таксист','Заказы жителей и соседей','auto'],
    van:['Маршрутчик','ГАЗель · остановки и сдача','auto'],
    mechanic:['Механик','Выездной ремонт и тюнинг','tune'],
    silver:['Ювелир','Гравировка и продажа серебра','gem'],
    farm:['Фермер','Урожай, молоко и поставки','leaf'],
    business:['Хозяин дела','Кафе, лавка или отель','shop'],
    courier:['Теневой курьер','Доставь тайный груз за 3 минуты','jobs'],
    getaway:['Угонщик','Уведи заказное авто от патруля','auto']
  },
  grades:{
    patrol:['Стажёр','Инспектор','Старший инспектор','Начальник смены'],
    taxi:['Стажёр','Водитель','Профессионал','Ас дорог'],
    van:['Стажёр','Водитель линии','Бригадир','Легенда маршрута'],
    mechanic:['Ученик','Слесарь','Мастер','Главный механик'],
    silver:['Ученик','Подмастерье','Гравёр','Мастер Кубачи'],
    farm:['Помощник','Садовод','Хозяин двора','Агроном'],
    business:['Продавец','Управляющий','Предприниматель','Купец'],
    courier:['Посыльный','Курьер','Связной','Невидимка'],
    getaway:['Новичок','Перегонщик','Пилот','Призрак гор']
  },
  career(role,job={}){
    const count=job.count||0,rep=job.rep??Math.min(100,count*4);
    const step=rep>=100?3:rep>=40?2:rep>=12?1:0;
    return {count,rep,step,title:this.grades[role][step],next:[12,40,100][step],
      left:4-count%4,salary:[120,180,260,380][step]};
  },
  repairMs:5500,
  // Longitudinal service point and outer fender, metres from chassis centre.
  // Approach from either side, clear of the forward-opening 2107 and Niva lids.
  bays:[[1.44,.81],[1.52,.825],[1.58,.84],[1.27,.84],[1.81,.92],[1.83,.99],
    [1.85,.95],[1.52,.89],[2.32,1.04],[1.77,.87],[1.72,.94],[1.69,1.03]],
  bay(p,mechanic){
    const [d,width]=this.bays[p.car]||this.bays[0],u=Math.cos(p.a),v=Math.sin(p.a);
    const side=mechanic&&(mechanic.z-p.z)*u-(mechanic.x-p.x)*v<0?-1:1;
    return {x:p.x+u*d,z:p.z+v*d,a:p.a,side,width};
  },
  hood(p,mechanic){
    const {x,z,a,side,width}=this.bay(p,mechanic),offset=side*(width+.44);
    return [x-Math.sin(a)*offset,z+Math.cos(a)*offset];
  },
  signals:['Нужна подмога','Начинаю погоню','На месте','Всё спокойно'],
  runs:{
    courier:[[0,9],[9,6],[6,0]],
    getaway:[[4,5,0],[5,6,2],[6,4,1]]
  },
  pasture:[138.7,350.8],
  patrol:[0,4,9,6,5],
  // Lay-bys on the same road followed by Shuttle, with the right kerb on each leg.
  // x, z, heading, stop, customer, group size, banknote, destination request.
  vanStops:[
    [-43.77,7.75,-2.927,'Базар','Зарема',2,200,'У дома с синим забором, пожалуйста!'],
    [-154.75,-50.16,-3.096,'Синий забор','Мурад',1,100,'Брат, возле того дерева остановишь?'],
    [-218.45,-56.89,.201,'Дерево у поворота','Саид',1,200,'У дома на спуске, сразу после поворота.'],
    [-97.46,-13.81,.659,'Дом на спуске','Аминат',2,500,'Возле базара, пожалуйста. С пакетами далеко идти!']
  ],
  vanFare:60,
  fares:[[0,9,'Фотограф на закате'],[9,6,'Мастерица на смену'],[6,5,'Гости с выставки'],[5,0,'За покупками к базару']],
  goods:[['Яблоки',180],['Молоко',210],['Подвеска',340],['Браслет',400],['Поднос',480]],
  patterns:[['Веточка',[0,1,0,2]],['Солнце',[1,2,1,2]],['Завиток',[2,0,1,0]]],
  jobs:{stop:['Проверка документов',0],repair:['Починка автомобиля',150],sport:['Спортивные диски и обвес',300],trim:['Орех и коньячная кожа',300]},
  businesses:[3,5,7],
  properties:['Дом у башни','Дом у школы','Дом у родника','Кафе у площади','Мастерская','Продуктовая лавка','Гараж у отеля','Гостиница «Кубачи»'],
  addresses:[2,4,10,1,11,12,5,5],
  homes:[799,536,532],
  costs:[5000,4800,4600,5500,4900,3700,2800,7200],
  week(t){return Math.floor((t+3*86400000+10800000)/604800000)},
  court(u=0,v=0){return [-185.87+.87462*(56.4+u)-.48481*(.96+v),28.535+.48481*(56.4+u)+.87462*(.96+v)]},
  pitch(x,z){return [(x+185.87)*.87462+(z-28.535)*.48481-56.4,(z-28.535)*.87462-(x+185.87)*.48481-.96]},
  ball(ball,now){
    let {x,z,dx,dz,at}=ball,dt=Math.min(5,Math.max(0,(now-at)/1000));
    while(dt>0){
      const step=Math.min(.026,dt);dt-=step;
      x+=dx*step;z+=dz*step;
      if(Math.abs(x)>7){x=Math.sign(x)*7;dx*=-.71}
      if(Math.abs(z)>12.81){
        if(Math.abs(x)<2.06)return {goal:z>0?1:2,x:0,z:0,dx:0,dz:0,at:now};
        z=Math.sign(z)*12.8;dz*=-.65;
      }
      dx*=Math.exp(-.96*step);dz*=Math.exp(-.96*step);
    }
    return {x,z,dx,dz,at:now};
  }
};