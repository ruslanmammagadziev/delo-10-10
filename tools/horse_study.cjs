// node tools/horse_study.cjs [coat ...] — render the same rig and material used by the game.
const {chromium}=require('playwright'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:960,height:680}});
 page.on('pageerror',err=>console.error(err.message));
 for(const name of ['vendor/three.min','vendor/fflate.min','village/horses'])await page.addScriptTag({content:fs.readFileSync('js/'+name+'.js','utf8').replace('HORSE_SURFACE',fs.readFileSync('art/kubachi/horse.gz').toString('base64'))});
 await page.evaluate(()=>{
  document.body.style='margin:0;background:#b9c3c4';
  const T=THREE,renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(26,960/680,.02,50);
  renderer.setSize(960,680);
  
  document.body.append(renderer.domElement);
  scene.background=new T.Color(0x9ca9ad);
  scene.add(new T.HemisphereLight(0xfffaff,0x897972,.68));
  for (const [x,y,z,c,h] of [[4,7,3,0xfff2d9,.74],[-3,5,-4,0xc3e6ff,.46]]){
    const l=new T.DirectionalLight(c,h);
    l.position.set(x,y,z);scene.add(l);
  }
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({color:0x78867a}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.008;scene.add(floor);
  const root=new T.Group();scene.add(root);root.add(new T.Group());
  let rig;
  window.portrait=id=>{
    scene.background=null;floor.visible=false;
    renderer.setClearColor(0,0);renderer.setSize(444,290);camera.aspect=444/290;camera.updateProjectionMatrix();
    renderPose(id,[2.344,1.79,1.876,.81,1.734]);return renderer.domElement.toDataURL('image/webp',.94);
  };
  window.renderPose=(id,view)=>{
    if(id){
      rig?.dispose();while(root.children.length>1)root.remove(root.children[1]);
      rig=KubachiHorses.build(T,root,null,id);
      if(view[6]==null)rig.step(0,0,{x:0,z:0,a:0,speed:0},()=>0);
    }
    const [x,y,z,tx,ty,bare,index]=view;
    if(index!=null)rig.step(index/8/2.45,index/8/2.45,{x:0,z:0,a:0,speed:12.75},()=>0);
    root.children[1].skeleton.bones[0].children.at(-2).visible=!bare;
    camera.position.set(x,y,z);camera.lookAt(tx,ty,0);
    renderer.render(scene,camera);return renderer.info.render;
  };
 });
 const out=process.env.KUBACHI_RP_SHOTS||'../bot-studio';
 for(const c of process.argv.length>2?process.argv.slice(2).map(Number).filter(Boolean):[1,2,3,4,5,6]){
  if(process.argv.includes('--cards')){
    const card=await page.evaluate(id=>window.portrait(id),c);
    fs.writeFileSync('site/highland/horse-'+c+'.webp',Buffer.from(card.split(',')[1],'base64'));continue;
  }
  if(process.argv.includes('--gaits')){
    for(let i=0;i<8;i++){
      await page.evaluate(([id,n])=>renderPose(id,[.05,1.42,5.88,-.106,1.1,true,n]),[c,i]);
      await page.screenshot({path:out+'/stud-'+c+'-gait'+i+'.png'});
    }continue;
  }
  let first=c;
  for(const [name,view] of Object.entries({side:[.05,1.42,5.55,.09,1.1],face:[2.38,1.85,1.71,1.012,1.81],angle:[3.82,1.59,4.52,.11,1.11],rear:[-4.45,1.62,-3.61,.11,1.1],bare:[.05,1.42,5.55,.09,1.1,true]})){
    const info=await page.evaluate(([id,v])=>renderPose(id,v),[first,view]);
    if(first)console.log(c,info.triangles,'triangles',info.calls,'draws');first=0;
    await page.screenshot({path:out+'/stud-'+c+'-'+name+'.png'});
  }
 }
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
