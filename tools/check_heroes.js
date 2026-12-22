async page=>{
// Exercise the public chooser and Dance button in an isolated local profile.
const q=await page.context().browser().newPage({isMobile:true,hasTouch:true,viewport:{width:393,height:734}});
const errors=[],results=[],url='http://127.0.0.1:8794/?check=heroes';
q.on('pageerror',e=>errors.push(e.message));
q.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
const tap=go=>q.locator('[data-go="'+go+'"]:visible').first().tap({timeout:18000});
try{
  await q.route(url,async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace('  let last=0,savedAt=0,loaded=false;','  window.qa={world,p,h,travel,data};let last=0,savedAt=0,loaded=false;');
    await route.fulfill({response,body});
  });
  await q.goto(url,{waitUntil:'domcontentloaded'});
  await q.waitForFunction(()=>document.querySelectorAll('[data-mode=heroes] img').length===5&&
    [...document.querySelectorAll('[data-mode=heroes] img')].every(i=>i.naturalWidth>100));
  const tapHero=async id=>{
    if(id>1){await tap('board');await tap('heroes')}
    await tap('cast'+id);await tap('heroZoom');await q.waitForTimeout(320);
    await tap('heroGo');
    await q.evaluate(()=>qa.travel(16));
    await tap('dance');
    await q.waitForFunction(()=>{
      const {world,p}=qa,f=world.floorFrame;
      return f?.partner&&f.poses.get(f.partner)?.action==='dance'&&f.poses.get(p)?.action==='dance';
    },null,{timeout:11000});
    const r=await q.evaluate(()=>{
      const {p,world,h}=qa,f=world.floorFrame;
      return [h.hero,p.hero,p.look,f.partner.look,f.partner.name,f.cast.filter(g=>g.action==='dance').length]
    });
    if(r[0]!==id||r[1]!==id||[0,1,3].includes(r[2])===[0,1,3].includes(r[3])||r[5]!==1)throw Error(JSON.stringify(r));
    results.push(r);
    await q.waitForTimeout(950);await q.screenshot({path:'output/playwright/castDance'+id+'.png'});
    await tap('dance');
  };
  for(let i=1;i<=5;i++)await tapHero(i);
  await q.reload({waitUntil:'domcontentloaded'});
  await q.locator('[data-go=board]:visible').waitFor({timeout:19000});
  if(!await q.evaluate(()=>qa.p.hero===5&&qa.p.look===5))throw Error('Selection did not survive a restart');
  if(errors.length)throw Error(errors.join(', '));
  return {results,errors};
}finally{await q.close()}
}