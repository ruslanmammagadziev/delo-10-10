import {createHmac, timingSafeEqual} from 'node:crypto';

export const root='https://delo-10-10-seven.vercel.app/';
export const username='kubachi_rp_bot';
// These are public Telegram bot IDs. Never take the signing bot from the request.
export const bots=[
  {id:'9177710562',username,token:()=>process.env.KUBACHI_RP_BOT_TOKEN},
  {id:'8869150423',username:'delo1010_bot',token:()=>process.env.TELEGRAM_BOT_TOKEN}
];
export const inviteRoot='https://kubachi-rp.vercel.app/';
export const brand='Кубачи RP';
export const intro='Гонки, погони и жизнь в горах Дагестана. Играй с друзьями в одном селе.';
export const description='Салам! Добро пожаловать в Кубачи.\n\nЭто онлайн-игра прямо в Telegram. Выбирай машину, встречайся с друзьями у базара и гоняй по горным дорогам.\n\nНажми «Старт», а затем «Играть». Если видишь кнопку «Открыть», можешь сразу зайти в игру.';
export const commands=[
  {command:'start',description:'Открыть Кубачи RP'},
  {command:'friends',description:'Позвать друга и встретиться в селе'},
  {command:'races',description:'Перейти к гонкам'},
  {command:'help',description:'Как играть и включить голос'}
];
export const menu={type:'web_app',text:'Играть',web_app:{url:root}};
export const cover=root+'kubachi/cover-crew.jpg';
const play={text:'▶️ Играть',web_app:{url:root}};
const people={text:'👋 Кто в селе',web_app:{url:root+'?tgWebAppStartParam=live'}};
const races={text:'🏁 Гонки',web_app:{url:root+'?tgWebAppStartParam=races'}};
const share={text:'Позвать друга',url:'https://t.me/share/url?'+new URLSearchParams({
  url:inviteRoot,text:'Заходи в Кубачи! Встретимся у базара и прокатимся по горам.'
})};
const welcome='<b>Кубачи RP</b>\n\nВстреть друзей у базара, устрой гонку по серпантину или загляни на свадьбу.\n\nНажми «Играть», выбери героя и нажми «Войти в село».\n\nУже играли вместе? Нажми «Кто в селе» и выбери друга.';
// Derive a separate header value. The bot token is never in our URL or client files.
export function hookSecret(token){
  return createHmac('sha256',token).update('kubachi/telegram/webhook/v1').digest('hex');
}
export function authentic(token,value){
  if(!token||typeof value!=='string'||!/^[0-9a-f]{64}$/.test(value))return false;
  return timingSafeEqual(Buffer.from(value),Buffer.from(hookSecret(token)));
}
export function reply(update,now=Date.now(),recipient=username){
  const m=update?.message;
  if(!Number.isSafeInteger(update?.update_id)||m?.chat?.type!=='private'||m.from?.is_bot||
     !Number.isSafeInteger(m.chat.id)||m.chat.id<=0||m.from?.id!==m.chat.id||
     !Number.isSafeInteger(m.date)||now/1000-m.date>900||m.date>now/1000+60)return null;
  if(!m.text&&!m.sticker&&!m.voice&&!m.photo)return null;
  const [raw,arg]=String(m.text||'').trim().split(/\s+/,2);
  const [cmd,target]=raw.toLowerCase().split('@');
  if(target&&target!==recipient&&cmd.startsWith('/'))return null;
  const content=(text,rows,photo=false)=>({chat_id:m.chat.id,parse_mode:'HTML',reply_markup:{inline_keyboard:rows},
    ...photo?{photo:cover,caption:text}:{text,link_preview_options:{is_disabled:true}}});
  if(cmd==='/ankety'||cmd==='/start'&&arg==='ankety')
    return content('<b>Анкеты Кубачи RP</b>\n\nПросмотр ответов доступен только владельцу игры.',[[{text:'Открыть ответы',web_app:{url:root+'ankety/'}}],[play]]);
  if(cmd==='/friends'||cmd==='/start'&&arg==='friends')
    return content('<b>Встретимся у базара?</b>\n\n1. Нажми «Позвать друга» и выбери, кому отправить ссылку.\n2. Когда вы оба в игре, открой «Кто в селе». Если появится кнопка «Войти в общее село», нажми её.\n3. Выбери имя друга → «Подойти к игроку».\n\nЕсли друга не видно, проверьте в разделе «Доступ», что вы оба в общем селе.',[[share],[people,play]]);
  if(cmd==='/races'||cmd==='/start'&&arg==='races')
    return content('<b>Кто первым доберётся до финиша?</b>\n\nОткрой гонки, выбери трассу и настрой машину. Позови друзей или стартуй с ботами.',[[races],[play,share]]);
  if(cmd==='/help'||cmd==='/start'&&arg==='help')
    return content('<b>Первые минуты в Кубачи</b>\n\n<b>Пешком.</b> Двигайся джойстиком слева. Подойди к машине и нажми кнопку с автомобилем.\n\n<b>За рулём.</b> Поверни телефон горизонтально. Слева кнопки поворота, справа газ и тормоз.\n\n<b>С друзьями.</b> Нажми «Кто в селе» → имя → «Подойти к игроку». Для разговора открой «Голос рядом».\n\nЕсли игра не открылась, вернись в чат и нажми «Играть» в меню внизу.',[[play],[people,share],[{text:'Оставить отзыв',url:root+'otzyv/'},{text:'Предложить место',url:root+'mesto/'}]]);
  if(cmd==='/start'||cmd==='/play'||/^(играть|старт|начать|start|play)$/i.test(raw))
    return content(welcome,[[play],[races,people],[share]],true);
  return content('Я запускаю <b>Кубачи RP</b>. Нажми «Играть», чтобы войти в село.\n\nПодсказки по управлению и голосу — /help. Чтобы позвать друга, нажми /friends.',[[play],[races,people]]);
}

// Telegram may refuse a photo if its CDN cannot reach the origin. Always offer the text launcher too.
export async function send(token,payload,request=fetch){
  const photo=payload.photo;
  async function call(method,body){
    try{
      const response=await request('https://api.telegram.org/bot'+token+'/'+method,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
        signal:AbortSignal.timeout(method==='sendPhoto'?4000:3500)});
      const r=await response.json();
      return r.ok?200:r.error_code||502;
    }catch{return 502}
  }
  if(photo){
    const code=await call('sendPhoto',payload);
    if(code!==400&&code<500)return code;
    const {caption,photo:_,...fields}=payload;
    return call('sendMessage',{...fields,text:caption});
  }
  return call('sendMessage',payload);
}
