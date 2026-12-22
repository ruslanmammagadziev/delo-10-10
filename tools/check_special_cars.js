async page=>{
 // Isolated local profile. Buy both cars, take off, land on the same road and exit.
 const q=await page.context().browser().newPage({isMobile:true,hasTouch:true,viewport:{width:393,height:735}});
 const errors=[],result=[];
 q.on("pageerror",e=>errors.push(e.message));q.on('response',r=>{if(r.status()>399)errors.push(r.url())});
 const tap=id=>q.locator('[data-go="'+id+'"]:visible').first().tap({timeout:23000});
 const snap=async(name,delay=350)=>{await q.waitForTimeout(delay);await q.screenshot({path:"output/playwright/"+name+".png"});result.push(await q.evaluate(()=>[document.querySelector('.showcase')?.naturalWidth,document.querySelector('#wheel')?.innerText,document.querySelector('#distance')?.innerText,document.querySelector('#wheel')?.getBoundingClientRect().left]))};
 try{
 await q.addInitScript(()=>localStorage.setItem('kubachi.first-day.v1',JSON.stringify({silver:318000})));
 await q.goto('http://127.0.0.1:8794/?tgWebAppStartParam=square',{waitUntil:'domcontentloaded'});
 await tap('garage');await tap('showroom');await q.waitForTimeout(690);
 for(const n of [10,11]){await tap('select'+n);await snap('sale'+n);await tap('purchase'+n)}
 await tap('rideNow');await snap('ground',1200);await tap('flight');await q.waitForFunction(()=>document.querySelector('#distance')?.innerText.includes('↑ 18 м'),null,{timeout:23000});await snap('pilot',290);
 await q.setViewportSize({width:320,height:630});await snap('pilotS',560);
 await tap('flight');await q.locator('[data-go="exit"]:visible').waitFor({timeout:23000});await snap('landed');await tap('exit');await snap('buyEnd',560);result.push(await q.evaluate(()=>{const v=JSON.parse(localStorage.getItem('kubachi.first-day.v1'));return [v.silver,v.highland.own,v.highland.auto]}));}
 catch(e){errors.push(e.message.slice(0,230));await snap('buyError',10)}
 finally{await q.close()}
 if(errors.length||result[0][0]===0||result[1][0]===0||!result[3][1]?.includes('Посадка')||!result[3][2]?.includes('↑')||result[4][3]<0||!result[5][1]?.includes('Выйти')||result[6][1]||JSON.stringify(result[7])!=='[0,[0,10,11],11]')throw Error(JSON.stringify({errors,result}));
 return {errors,result};
}
