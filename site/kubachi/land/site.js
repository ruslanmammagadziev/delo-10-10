// Village time follows Moscow, like the game does. The button only flips the view.
const hero=document.querySelector('.hero'),clock=document.querySelector('#clock'),now=document.querySelector('#now');
const hour=()=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'}).format(new Date());
let temp='';
const tell=()=>{now.textContent='В селе '+hour()+temp};
const paint=night=>{hero.classList.toggle('is-night',night);clock.setAttribute('aria-pressed',night)};
const h=parseInt(hour(),10);paint(h>=20||h<6);tell();setInterval(tell,20000);
clock.onclick=()=>paint(!hero.classList.contains('is-night'));
fetch('/api/weather').then(r=>r.ok?r.json():null).then(w=>{const t=w?.current?.temp;if(typeof t==='number'){const n=Math.round(t);temp=', '+(n<0?'−'+-n:n>0?'+'+n:'0')+'°';tell()}}).catch(()=>{});

// Clips load just before they are needed and only play on screen.
const tall=matchMedia('(orientation:portrait)'),calm=matchMedia('(prefers-reduced-motion:reduce)');
const shots=[...document.querySelectorAll('.shot')].map(el=>{const v=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.setAttribute('muted','');v.preload='none';v.tabIndex=-1;v.setAttribute('aria-hidden','true');el.prepend(v);return{el,v}});
const dress=s=>{const f='/kubachi/land/v/'+s.el.dataset.clip+'-'+(tall.matches?'v':'h');if(s.f===f)return;s.f=f;s.v.poster=f+'.webp';if(!calm.matches)s.v.src=f+'.mp4'};
const near=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)dress(shots.find(s=>s.el===e.target))}),{rootMargin:'120% 0px'});
const seen=new IntersectionObserver(es=>es.forEach(e=>{const s=shots.find(s=>s.el===e.target);if(e.isIntersecting){dress(s);if(!calm.matches)s.v.play().catch(()=>{});const over=shots[shots.indexOf(s)-1];if(over)e.intersectionRatio>.97?over.v.pause():!calm.matches&&over.f&&over.v.play().catch(()=>{})}else s.v.pause()}),{threshold:[.05,.5,.98]});
shots.forEach(s=>{near.observe(s.el);seen.observe(s.el)});
tall.addEventListener('change',()=>shots.forEach(s=>{if(s.f){dress(s);if(!calm.matches)s.v.play().catch(()=>{})}}));

const film=document.querySelector('#film'),movie=film.querySelector('video');
document.querySelector('[data-film]').onclick=()=>{const f='/highland/tour-v2-journey-'+(tall.matches?'9x16':'16x9');movie.poster=f+'.webp';movie.src=f+'.mp4';film.showModal();movie.play().catch(()=>{})};
film.querySelector('.close').onclick=()=>film.close();
film.addEventListener('click',e=>{if(e.target===film)film.close()});
film.addEventListener('close',()=>{movie.pause();movie.removeAttribute('src');movie.load()});
