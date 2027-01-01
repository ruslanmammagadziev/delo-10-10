// Village time follows Moscow, like the game does. The button only flips the view.
const hero=document.querySelector('.hero'),clock=document.querySelector('#clock'),now=document.querySelector('#now');
const hour=()=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'}).format(new Date());
let temp='';
const tell=()=>{now.textContent='В селе '+hour()+temp};
const paint=night=>{hero.classList.toggle('is-night',night);clock.setAttribute('aria-pressed',night)};
const h=parseInt(hour(),10);paint(h>=20||h<6);tell();setInterval(tell,20000);
clock.onclick=()=>paint(!hero.classList.contains('is-night'));
fetch('/api/weather').then(r=>r.ok?r.json():null).then(w=>{const t=w?.current?.temp;if(typeof t==='number'){const n=Math.round(t);temp=', '+(n<0?'−'+-n:n>0?'+'+n:'0')+'°';tell()}}).catch(()=>{});

// Clips load just before they are needed and only play on screen. Everything
// is full HD unless the connection is slow or saving data.
const net=navigator.connection,slow=net?.saveData||/2g|3g/.test(net?.effectiveType||'');
const tall=matchMedia('(orientation:portrait)'),calm=matchMedia('(prefers-reduced-motion:reduce)');
const shots=[...document.querySelectorAll('.shot')].map(el=>{const v=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.setAttribute('muted','');v.preload='none';v.tabIndex=-1;v.setAttribute('aria-hidden','true');el.prepend(v);return{el,v}});
const dress=s=>{const f='/kubachi/land/v/'+s.el.dataset.clip+'-'+(tall.matches?'v':'h');if(s.f===f)return;s.f=f;s.v.poster=f+'.webp?v=2';if(!calm.matches)s.v.src=f+(slow?'':'-hd')+'.mp4'};
const near=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)dress(shots.find(s=>s.el===e.target))}),{rootMargin:'120% 0px'});
const seen=new IntersectionObserver(es=>es.forEach(e=>{const s=shots.find(s=>s.el===e.target);if(e.isIntersecting){dress(s);if(!calm.matches)s.v.play().catch(()=>{});const over=shots[shots.indexOf(s)-1];if(over)e.intersectionRatio>.97?over.v.pause():!calm.matches&&over.f&&over.v.play().catch(()=>{})}else s.v.pause()}),{threshold:[.05,.5,.98]});
shots.forEach(s=>{near.observe(s.el);seen.observe(s.el)});
tall.addEventListener('change',()=>shots.forEach(s=>{if(s.f){dress(s);if(!calm.matches)s.v.play().catch(()=>{})}}));

// Heroes come alive up close. Each clip holds the picture on top and its
// transparency below; one small shader puts the two together on a canvas.
const strip=document.querySelector('.cast ul'),cards=[...strip.children],mouse=matchMedia('(hover:hover)');
const stage=li=>{
  const v=document.createElement('video'),c=document.createElement('canvas'),gl=c.getContext('webgl');
  if(!gl||calm.matches)return null;
  v.muted=v.loop=v.playsInline=true;v.setAttribute('muted','');v.setAttribute('playsinline','');
  c.width=1296;c.height=960;gl.viewport(0,0,1296,960);c.setAttribute('aria-hidden','true');
  const pr=gl.createProgram(),sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(pr,o)};
  sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}');
  sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){float y=clamp(u.y,.002,.998)*.5;float a=smoothstep(.03,.97,texture2D(t,vec2(u.x,y+.5)).g);gl_FragColor=vec4(min(texture2D(t,vec2(u.x,y)).rgb,vec3(a)),a);}');
  gl.linkProgram(pr);gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const p=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const[k,x]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,x);
  let on=false;
  const draw=()=>{if(chosen!==li){on=false;v.pause();return}
    if(v.readyState>1&&!v.paused){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,v);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);li.classList.add('live')}
    requestAnimationFrame(draw)};
  v.src='/kubachi/land/v/alive'+li.dataset.hero+'.mp4?v=3';li.append(c);
  return()=>{v.currentTime=0;v.play().then(()=>{if(!on){on=true;draw()}}).catch(()=>{})};
};
let chosen=null;
const pick=li=>{if(li===chosen)return;chosen?.classList.remove('live');chosen=li;if(!li)return;li.play??=stage(li)||(()=>{});li.play()};
cards.forEach(li=>{
  li.onpointerenter=e=>{if(e.pointerType==='mouse')pick(li)};
  li.onpointerleave=e=>{if(e.pointerType==='mouse')pick(null)};
  li.onclick=()=>{if(strip.scrollWidth>strip.clientWidth)li.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});pick(li)};
});
// On a phone the card in the middle of the strip is the one you are pointing at.
let onView=false,rest;
const middle=()=>{clearTimeout(rest);rest=setTimeout(()=>{if(!onView||mouse.matches)return;const r=strip.getBoundingClientRect(),x=r.left+r.width/2;
  const gap=li=>{const b=li.getBoundingClientRect();return Math.abs(b.left+b.width/2-x)};pick(cards.reduce((a,b)=>gap(b)<gap(a)?b:a))},160)};
strip.addEventListener('scroll',middle,{passive:true});
new IntersectionObserver(([e])=>{onView=e.intersectionRatio>=.6;if(onView)middle();else pick(null)},{threshold:[0,.6]}).observe(strip);

const film=document.querySelector('#film'),movie=film.querySelector('video');
document.querySelector('[data-film]').onclick=()=>{const f='/highland/tour-v2-journey-'+(tall.matches?'9x16':'16x9');movie.poster=f+'.webp';movie.onerror=()=>{movie.onerror=null;movie.src=f+'.mp4';movie.play().catch(()=>{})};movie.src=f+(slow?'':'-1080')+'.mp4';film.showModal();movie.play().catch(()=>{})};
film.querySelector('.close').onclick=()=>film.close();
film.addEventListener('click',e=>{if(e.target===film)film.close()});
film.addEventListener('close',()=>{movie.pause();movie.onerror=null;movie.removeAttribute('src');movie.load()});
