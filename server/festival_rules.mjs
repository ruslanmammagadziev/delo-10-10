// Coordinates are in the same X/Z system as the live village and its map.
export const FestivalRules={
  period:900000,
  meet:{x:-1567.4,z:126.6,radius:38,maxSpeed:1.5,maxLift:.05},
  events:[
    {spot:17,x:-12.32,z:20.42,radius:14,title:'Огни у моста',action:'Зажечь фонарь',unit:'фонарей',tip:'Зажгите два фонаря у Каменного моста. Каждый участник зажигает один. Вместе осветим арку.',image:'flag'},
    {spot:1,x:22.6,z:53.2,radius:13,title:'Кофе для соседей',action:'Угостить соседа',unit:'чашек',tip:'Зайдите в Мархарай. Каждый может поставить на общий стол одну чашку от заведения. Вдвоём откроете чаепитие.',image:'cup'},
    {spot:2,x:101.25,z:92.3,radius:17,title:'Привет с башни',action:'Передать привет',unit:'приветов',tip:'Помашите с площадки у башни. Два привета от разных игроков откроют общий снимок на память.',image:'camera'},
    {spot:13,x:-10.3,z:7.81,radius:18,title:'Один круг на всех',action:'Выйти в круг',unit:'танцоров',tip:'Соберитесь на свадьбе у базара. Станцуйте лезгинку вдвоём или всей компанией.',image:'people'},
    {spot:5,x:-1567.4,z:126.6,radius:36,title:'Голос моторов',action:'Дать сигнал',unit:'машин',tip:'Соберите машины у отеля. Нажмите «Дать сигнал» каждый в своей машине, чтобы открыть парад.',image:'auto'}
  ],
  round(now){return Math.floor(now/this.period)},
  current(now){return this.events[this.round(now)%this.events.length]},
  here(p,e){
    if(e.spot===1)return p.inside===10;
    return !p.inside&&!(p.lift>this.meet.maxLift)&&(e.spot===5?p.car>=0:p.car<0)&&Math.hypot(p.x-e.x,p.z-e.z)<=e.radius;
  },
  atMeet(p){
    const {x,z,radius,maxSpeed,maxLift}=this.meet;
    return !p.inside&&p.car>=0&&!(p.lift>maxLift)&&Math.abs(p.speed||0)<maxSpeed&&Math.hypot(p.x-x,p.z-z)<radius;
  }
};
