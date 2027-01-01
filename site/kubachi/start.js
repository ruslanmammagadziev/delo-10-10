const gallery=document.querySelector('#gallery');
const film=document.querySelector('#film'),video=film.querySelector('video');
const wide=matchMedia('(orientation: landscape)');
const scenes=[
  ['homes','Старый квартал'],['mosque','Мечеть «Маяк»'],['villagebus','Маршрутка на базаре'],
  ['launch','Гонки'],['gallop','Скачки'],['arc','Отель «Кубачи»'],['wedding','Свадьба']
];
let index=0,position=0;
function slide(offset){
  index=(index+offset+scenes.length)%scenes.length;
  const [file,title]=scenes[index],pic=gallery.querySelector('img');
  pic.alt=title;
  pic.src='/kubachi/scene-'+file+'.webp';
  const count=document.createElement('small');
  count.textContent=(index+1)+' / '+scenes.length;
  gallery.querySelector('.caption span').replaceChildren(count,title);
}
function movie(){
  if(!film.open)return;
  const play=!video.hasAttribute('src')||!video.paused;
  if(video.readyState>=1)position=video.currentTime;
  const src='/highland/tour-v2-journey-'+(wide.matches?'16x9':'9x16');
  film.querySelector('p').hidden=true;
  film.querySelector('a').href=src+'.mp4';
  video.hidden=false;
  video.poster=src+'.webp';
  video.src=src+'.mp4';
  if(play)video.play().catch(()=>{}); // Native controls remain available.
}
video.onloadedmetadata=()=>{if(position)video.currentTime=position;position=0};
video.onerror=()=>{if(film.open){video.hidden=true;film.querySelector('p').hidden=false}};
film.addEventListener('close',()=>{
  video.pause();
  video.removeAttribute('src');
  video.load();
  position=0;
});
wide.addEventListener('change',movie);
for(const button of document.querySelectorAll('[data-open]')){
  button.onclick=()=>{
    const modal=document.getElementById(button.dataset.open);
    modal.showModal();
    if(modal===gallery)slide(0);
    if(modal===film)movie();
  };
}
for(const modal of document.querySelectorAll('dialog')){
  modal.querySelector('.close').onclick=()=>modal.close();
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  });
}
for(const b of gallery.querySelectorAll('[data-step]'))b.onclick=()=>slide(Number(b.dataset.step));
gallery.onkeydown=e=>{
  if(e.key==='ArrowRight')slide(1);
  if(e.key==='ArrowLeft')slide(-1);
};
let start;
gallery.ontouchstart=e=>{start=e.touches[0].clientX};
gallery.ontouchend=e=>{
  const delta=e.changedTouches[0].clientX-start;
  if(Math.abs(delta)>48)slide(delta<0?1:-1);
};
