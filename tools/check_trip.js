async page=>{
// playwright-cli run-code --filename tools/check_trip.js with tools/preview_highland.mjs running.
const errors=[];
const base="http://127.0.0.1:8794/";
const q=await page.context().browser().newPage({viewport:{width:402,height:844}});
try{
const observe=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',async r=>{if(!r.url().includes('/api/'))return;const b=await r.json().catch(()=>({}));if(b.invite)invite=b.invite;if(b.peers)events.push([p===page?'a':'b',b.stage,b.peers.length,b.peers[0]?.car,b.peers[0]?.ride?.length,b.peers[0]?.action,b.peers[0]?.x,b.peers[0]?.hero])})};
const tap=(p,name)=>p.getByRole('button',{name,exact:true}).first().click({timeout:4800});
let invite;const events=[];observe(page);observe(q);
await page.goto(base+'?tgWebAppStartParam=square&run='+Date.now()+'#tgWebAppData=test-a');
await tap(page,'Вместе');await tap(page,'Собрать друзей');await page.getByText('Пригласить',{exact:true}).waitFor({timeout:5000});
await q.goto(base+'?tgWebAppStartParam=trip_'+invite+'#tgWebAppData=test-b');
await tap(q,'Присоединиться');await tap(page,'×');await q.locator('#tags span').first().waitFor({state:'attached',timeout:6000});
await page.waitForTimeout(1800);
await tap(page,'Забрать узелок');await tap(page,'Забрать у Амина');

const goal=async (s,e)=>{await s.locator('#task').filter({hasText:e+'/8'}).waitFor({timeout:10000})};
const hit=async(s,g)=>s.locator('[data-go="'+g+'"]:visible').first().click({timeout:4200});
await goal(q,1);await hit(q,'team');await hit(q,'travel17');await hit(q,'team');await hit(q,'do1');
const seq=(await q.locator('.sheet p').first().innerText()).match(/[◆☾✿]/gu).reverse();
for(const x of seq)await tap(q,x);
await goal(page,2);await hit(page,'team');await hit(page,'job1');await page.keyboard.down('w');
try{await page.locator('#task').filter({hasText:'3/8'}).waitFor({timeout:30000})}finally{await page.keyboard.up('w')}
await hit(page,'team');await hit(page,'do3');
await goal(q,4);await hit(q,'team');await hit(q,'travel0');await hit(q,'team');await hit(q,'do4');
for(let i=0;i<7;i++)await q.locator('.spark').click({force:true,timeout:3500});
await goal(page,5);await hit(page,'team');await hit(page,'travel16');await hit(page,'team');await hit(page,'do5');
await tap(page,'Принять вызов');
for(let i=0;i<3;i++){let btn=page.locator('#circle-tap.hit');await btn.waitFor({timeout:5500});await btn.click({force:true,timeout:300});await page.waitForTimeout(395)}
await goal(q,6);await hit(q,'team');await hit(q,'travel16');
for(const [s,i] of [[page,2],[q,3]]){
  await hit(s,'board');await hit(s,'heroes');await hit(s,'cast'+i);await hit(s,'heroGo');
}
await tap(page,'Танцевать');await tap(q,'Танцевать');await goal(page,7);
const dancingHeroes=()=>new Set(events.filter(e=>e[5]==='dance').map(e=>e[7]));
for(let tries=0;tries<30&&![2,3].every(id=>dancingHeroes().has(id));tries++)await page.waitForTimeout(150);
if(![2,3].every(id=>dancingHeroes().has(id)))throw Error('Missing remote dance partner appearance');
await hit(q,'team');await hit(q,'do7');await hit(q,'endcover');await goal(page,8);
if(errors.length)throw Error(errors.join(', '));return {heroes:[...dancingHeroes()],progress:[...new Set(events.map(e=>e[1]))]}
}finally{await q.close()}
}
