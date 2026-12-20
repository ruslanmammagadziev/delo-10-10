// Копируем готовый кадр до очистки буфера WebGL. Снимки остаются у игрока.
window.KubachiPostcard = function({renderer,S,subtitle,rect,ping}){
  const src=renderer.domElement, pic=document.createElement('canvas'), c=pic.getContext('2d');
  const x=rect?rect.x*src.width/innerWidth:0, y=rect?rect.y*src.height/innerHeight:0;
  const w=rect?rect.width*src.width/innerWidth:src.width,h=rect?rect.height*src.height/innerHeight:src.height;
  const scale=Math.min(1.8,2048/Math.max(w,h));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  const u=Math.max(1,Math.min(width,height)/640), pad=Math.round(u*17);
  pic.width=width+2*pad;pic.height=height+pad+Math.round(118*u);
  c.fillStyle='#fff7df';c.fillRect(0,0,pic.width,pic.height);
  c.drawImage(src,x,y,w,h,pad,pad,width,height);
  c.save();c.translate(pad+8*u,height+pad);c.scale(u,u);
  c.fillStyle='#1a3c4d';c.font='700 53px Caveat, cursive';c.fillText('Привет из Кубачи!',0,57);
  c.font='900 18px Nunito, sans-serif';c.fillText(subtitle.toUpperCase(),2,92,width/u-157);
  c.translate(width/u-71,58);c.rotate(-.16);
  c.strokeStyle=c.fillStyle='#ad572a';c.lineWidth=2;
  for(const r of [38,46]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
  c.beginPath();c.moveTo(-30,6);c.lineTo(-15,-13);c.lineTo(-8,-4);c.lineTo(6,-25);c.lineTo(29,6);c.closePath();c.fill();
  c.fillStyle='#fff7df';c.beginPath();c.moveTo(-3,-10);c.lineTo(6,-23);c.lineTo(13,-11);c.lineTo(5,-15);c.fill();
  c.fillStyle='#ad572a';c.textAlign='center';c.font='900 11px Nunito, sans-serif';c.fillText('КУБАЧИ',0,22);
  c.restore();
  const dialog=document.createElement('dialog');
  dialog.id='souvenir';
  dialog.innerHTML='<img alt="Открытка из Кубачи"><div><button>Назад</button><a download="Kubachi.png">Сохранить PNG</a></div>';
  const uri=pic.toDataURL('image/png');
  dialog.querySelector('img').src=uri;
  dialog.querySelector('a').href=uri;
  document.body.append(dialog);
  const paused=S.paused;
  S.paused=true;
  dialog.onclose=()=>{S.paused=paused;dialog.remove();};
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.showModal();ping();
};
