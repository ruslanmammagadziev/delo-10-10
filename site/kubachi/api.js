export async function post(data){
  const messages={
    telegram:'Откройте ответы кнопкой в личном чате с ботом.',
    forbidden:'Просмотр доступен только владельцу игры.',
    invalid:'Проверьте заполненные поля.',score:'Выберите оценку игры.',
    consent:'Подтвердите разрешение на использование фотографий.',
    point:'Укажите точку в Кубачи или окрестностях.',
    album:'Нужна полная ссылка на альбом, которая начинается с https://',
    rate:'Слишком много отправок подряд. Повторите через 10 минут.',
    storage:'Место для фото закончилось. Уберите вложения и добавьте ссылку на альбом или отправьте текстовый отзыв.',
    photo:'Проверьте снимки. Для места нужна хотя бы одна фотография или ссылка на альбом.',
    large:'Уменьшите число снимков или передайте их ссылкой на альбом.'
  };
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
  let response,answer;
  try{
    response=await fetch('/api/survey',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),signal:controller.signal});
    answer=await response.json();
  }catch{
    throw Error('Связь прервалась. Проверьте интернет и повторите попытку.');
  }finally{clearTimeout(timer)}
  if(!response.ok)throw Error(messages[answer.error]||'Сервис временно недоступен. Повторите попытку через минуту.');
  return answer;
}
