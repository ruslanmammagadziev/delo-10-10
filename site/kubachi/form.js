import {post} from './api.js';
import {plan,parsePoint} from './map.js';
const $=s=>document.querySelector(s),form=$('form'),f=form.elements;
const place=!!f.point,limit=place?16:1,files=[],button=$('button[type=submit]'),result=$('#result');
const ticket=crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>(crypto.getRandomValues(new Uint8Array(1))[0]%16).toString(16));
if(place)plan(f.point);
else form.addEventListener('change',()=>{
  const failed=f.score.value==='0';
  $('#liked').hidden=failed;
  $('#question').textContent=failed?'Что вы увидели при запуске?':'Что стоит поправить в первую очередь?';
  f.note.placeholder=failed?'Например, загрузка остановилась на 80%':'Где вы были и что произошло?';
});

// Re-encode in the browser so filenames and EXIF, including GPS, never leave the device.
async function image(file,maxSide,budget){
  const url=URL.createObjectURL(file),img=new Image(),c=document.createElement('canvas');
  try{
    img.src=url;await img.decode();
    let ratio=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight));
    for(let n=0;n<9;n++){
      c.width=Math.max(1,Math.round(img.naturalWidth*ratio));
      c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      const ctx=c.getContext('2d',{alpha:false});
      ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
      const jpeg=c.toDataURL('image/jpeg',Math.max(.66,.88-n*.065));
      if(jpeg.startsWith('data:image/jpeg;base64,')&&jpeg.length<=budget)return jpeg;
      ratio*=.84;
    }
  }catch{}finally{
    URL.revokeObjectURL(url);img.removeAttribute('src');c.width=c.height=1;
  }
  throw Error('Не удалось открыть снимок. Попробуйте выбрать JPEG или PNG.');
}
function previews(){
  $('#previews').replaceChildren(...files.map(({thumb},index)=>{
    const node=document.createElement('button'),img=new Image();
    node.type='button';node.setAttribute('aria-label','Убрать снимок '+(index+1));
    img.alt='Фото '+(index+1);img.src=thumb;node.append(img);
    node.onclick=()=>{files.splice(index,1);previews()};
    return node;
  }));
  $('#fileStatus').textContent=files.length?'Добавлено снимков — '+files.length+' из '+limit:'';
}
$('#files').onchange=async e=>{
  const selected=Array.from(e.target.files);
  if(!selected.length)return;
  button.disabled=e.target.disabled=true;
  const status=$('#fileStatus');
  let error='';
  try{
    for(const file of selected){
      if(place&&files.length>=limit){error='Остальные фото можно передать ссылкой на альбом.';break}
      status.textContent='Готовлю снимки…';
      try{
        const thumb=await image(file,240,100000);
        if(!place)files.length=0;
        files.push({file,thumb});previews();
      }catch(err){error=err.message}
    }
    previews();if(error)status.textContent+=' '+error;
  }finally{button.disabled=e.target.disabled=false;e.target.value=''}
};
form.onsubmit=async e=>{
  e.preventDefault();
  if(button.disabled)return;
  const text=button.textContent;
  try{
    result.textContent='';
    const data={op:'send',kind:place?'place':'review',ticket,contact:f.contact.value,note:f.note.value,photos:[]};
    if(place){
      const p=parsePoint(f.point.value);
      if(!p){f.point.focus();throw Error('Отметьте место на схеме или вставьте его координаты.')}
      if(f.name.value.trim().length<2){f.name.focus();throw Error('Напишите название места.')}
      if(!files.length&&!f.album.value){$('#files').focus();throw Error('Добавьте фотографии или ссылку на альбом.')}
      Object.assign(data,p,{name:f.name.value,consent:f.consent.checked,album:f.album.value});
    }else Object.assign(data,{score:Number(f.score.value),device:f.device.value,favorite:$('#liked').hidden?'':f.favorite.value});
    button.disabled=true;form.inert=true;
    const budget=Math.min(730000,Math.floor(3320000/files.length));
    for(const {file} of files){
      button.textContent='Готовлю фото '+(data.photos.length+1)+' из '+files.length+'…';
      data.photos.push((await image(file,1920,budget)).split(',')[1]);
    }
    button.textContent='Отправляю…';
    const {id}=await post(data);
    if(!Number.isInteger(id))throw Error('Нет подтверждения. Повторите отправку.');
    files.length=0;previews();form.reset();
    $('#entry').hidden=true;
    $('#receipt').textContent=(place?'Заявка':'Отзыв')+' № '+id;
    $('#thanks').hidden=false;window.scrollTo(0,0);
  }catch(err){result.textContent=err.message;result.scrollIntoView({block:'center'})}
  finally{button.textContent=text;button.disabled=false;form.inert=false}
};
