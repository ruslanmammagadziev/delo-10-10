async page=>{
  const q=await page.context().browser().newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:734}});
  const errors=[],results=[];
  q.on('pageerror',e=>errors.push(e.message));
  const click=go=>q.locator('[data-go="'+go+'"]:visible').first().tap({timeout:18000});
  const input=q.locator('#hero-name');
  const label=async expected=>{
    const actual=await q.locator('.cast-name span').innerText({timeout:15000});
    if(actual!==expected)throw Error('expected '+expected+', got '+actual);
    results.push(actual);
  };
  const shot=async name=>{await q.waitForTimeout(350);await q.screenshot({path:'output/playwright/'+name+'.png'})};
  const edit=async name=>{
    await click('rename');await input.fill(name);await input.press('Enter');
    await q.locator('.hero-editor').waitFor({state:'detached',timeout:2000});
  };
  try{
    await q.goto('http://127.0.0.1:8794/',{waitUntil:'domcontentloaded'});
    await label('Амина');await q.waitForTimeout(1150);await shot('name1');
    await click('rename');
    if(await input.inputValue()!=='Амина')throw Error('Blank suggestion');
    await input.fill('  Зарина   А.  ');await input.press('ArrowLeft');
    await shot('name2');await q.locator('.hero-editor .main').tap();
    await label('Зарина А.');await click('cast2');await label('Мурад');
    await edit('Магомед-Али');await click('heroZoom');await label('Магомед-Али');
    await click('cast3');await click('rename');await input.fill('<test>');
    if(await q.locator('.hero-editor .main').isEnabled())throw Error('invalid name accepted');
    await input.press('Escape');await label('Бабушка Патимат');
    await q.setViewportSize({width:320,height:547});
    await edit('Патимат Абдулмагомедовна');await shot('nameLong');
    await click('rename');await q.locator('.hero-editor .restore').tap();await input.press('Enter');
    await label('Бабушка Патимат');await shot('nameSmall');
    await q.setViewportSize({width:896,height:393});await click('cast4');await click('rename');await shot('nameWide');
    await q.locator('.hero-editor [aria-label="Отмена"]').tap();
    await q.setViewportSize({width:390,height:734});await click('cast1');await label('Зарина А.');await shot('name3');
    await click('heroGo');await click('board');await shot('nameDiary');
    await click('heroes');await edit('Не сохранять');await click('close');
    await q.reload({waitUntil:'domcontentloaded'});
    await click('board');await click('heroes');await label('Зарина А.');await click('cast2');await label('Магомед-Али');
    await edit('   ');await label('Мурад');await click('heroGo');
    const h=await q.evaluate(()=>JSON.parse(localStorage.getItem('kubachi.first-day.v1')).highland);
    if(h.hero!==2||h.heroNames[1]!=='Зарина А.'||h.heroNames[2])throw Error('Bad save');
    if(errors.length)throw Error(errors.join(', '));
    return results;
  }catch(e){await shot('nameErr');throw e}finally{await q.close()}
}