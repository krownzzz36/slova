/* Owns only #friendDuelSheet and its launcher. Existing solo/local games are untouched. */
(function(w,d){
'use strict';
var E=w.FriendDuel; if(!E)return;
var sheet,body,live,title,opener,session=null,waitTimer=0,modeCode=null,requestId=0,launchSeen=false;
var ttlMs=E.TTL*60000, recentMs=90*86400000, maxRooms=36;
function tg(){return w.Telegram&&w.Telegram.WebApp;}
function key(){var u=tg()&&tg().initDataUnsafe&&tg().initDataUnsafe.user;return 'slova_friends_v1:'+(u&&/^\d+$/.test(String(u.id))?String(u.id):'local');}
function safeDb(){
  var raw=w.localStorage.getItem(key()),rows=raw?JSON.parse(raw):[]; if(!Array.isArray(rows))throw Error('Не удалось прочитать партии на этом устройстве.');
  return rows.filter(function(x){return x&&x.game&&Array.isArray(x.game.words)&&/^[a-f0-9]{24}$/.test(x.game.id)&&(x.side===0||x.side===1)&&Date.now()-x.game.created*60000<recentMs;});
}
function saved(id){return safeDb().find(function(s){return s.game.id===id;});}
function persist(entry){
  var rows=safeDb().filter(function(e){return e.game.id!==entry.game.id;});rows.unshift(entry);
  if(rows.length>maxRooms){var keep=rows.filter(function(r){return r.game.words.length<E.MAX&&Date.now()-r.game.created*60000<ttlMs;});
    if(keep.length>maxRooms)throw Error('Список активных поединков заполнен. Доиграйте один из них или дождитесь истечения ссылки.');
    var rec=rows.filter(function(r){return keep.indexOf(r)<0;});rows=keep.concat(rec.slice(0,maxRooms-keep.length));}
  w.localStorage.setItem(key(),JSON.stringify(rows));return entry;
}
function el(tag,txt,cls,p){var x=d.createElement(tag);if(txt!==null&&txt!==undefined)x.textContent=txt;if(cls)x.className=cls;if(p)p.appendChild(x);return x;}
function btn(txt,fn,soft,p){var b=el('button',txt,'btn'+(soft?' soft':''),p||body);b.type='button';b.addEventListener('click',function(){safe(fn);});return b;}
function safe(fn){try{fn();}catch(e){if(live)live.textContent=e.name==='QuotaExceededError'||e.name==='SecurityError'?'Не удалось сохранить партию. Разрешите хранилище в этом браузере; ход не отправлен.':(e.message||'Не удалось открыть партию.');}}
function note(s){live.textContent=s;}
function stage(s){title.textContent=s;body.replaceChildren();note('');if(sheet.open)sheet.scrollTop=0;}
function open(){
  if(!sheet)mount(); if(!sheet.open){var t=tg();if(t&&t.initData&&t.BackButton&&t.isVersionAtLeast('6.1'))t.BackButton.show();opener=d.activeElement; if(sheet.showModal)sheet.showModal();else sheet.setAttribute('open','');}
}
function close(){if(!sheet||!sheet.open)return false;var t=tg();if(t&&t.initData&&t.BackButton&&t.isVersionAtLeast('6.1'))t.BackButton.hide(); if(w.SlovaSound)w.SlovaSound.play(false);requestId++;clearTimeout(waitTimer);if(sheet.close)sheet.close();else sheet.removeAttribute('open');if(opener&&opener.focus)opener.focus();return true;}
function waitDict(fn){
  var run=++requestId,end=Date.now()+15000;clearTimeout(waitTimer);
  function tryIt(){if(run!==requestId||!sheet.open)return;if(w.Dict&&w.Dict.ready&&w.Rules){safe(fn);return;}
    if(Date.now()>end){stage('Словарь не загрузился');el('p','Для поединка оба устройства проверяют слова по одному словарю. Подключитесь к сети и откройте игру снова.','fd-muted',body);btn('Проверить ещё раз',function(){waitDict(fn);},true);return;}
    stage('Загружаем словарь…');waitTimer=setTimeout(tryIt,120);}
  if(w.SlovaDictionary){stage('Готовим игровой словарь…');w.SlovaDictionary.ensure().then(function(ok){if(run!==requestId||!sheet.open)return;if(ok)safe(fn);else{
    stage('Словарь не загрузился');el('p','Подключитесь к сети, чтобы загрузить словарь для обоих игроков.','fd-muted',body);btn('Проверить ещё раз',function(){waitDict(fn);},true);}});return;}
  tryIt();
}
function home(){
  session=null;if(w.SlovaSound)w.SlovaSound.play(false);stage('Поединки с другом');
  el('p','Одна цепочка, два телефона. Назовите слово на последнюю букву и передайте ход ссылкой в Telegram. По 5 слов у каждого. Сколько букв в слове, столько и очков.','fd-muted',body);
  btn('Начать новый поединок',function(){waitDict(function(){session=persist({side:0,game:E.create(function(a){w.crypto.getRandomValues(a);})});game();});});
  btn('Открыть ссылку на ход',paste,true);
  var rows=safeDb();if(rows.length){el('h3','Мои поединки',null,body);var box=el('div',null,'fd-archive',body);
    rows.forEach(function(r){var g=r.game,summary=g.words.length===E.MAX?'Финиш':Date.now()-g.created*60000>=ttlMs?'Срок истёк':E.localTurn(r)?'Ваш ход':'Ход друга';
      var date=new Date(g.created*60000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}),word=g.words[g.words.length-1]||'Первое слово';
      btn(word+' · '+g.words.length+'/10 · '+summary+' · '+date,function(){session=r;game();},true,box);});}
  el('p','Партии хранятся на этом устройстве. Имена и контакты не передаются. Ссылка действует 72 часа с начала партии.','fd-muted',body);
}
function paste(){
  stage('Открыть ход друга');el('p','Если Telegram вернул вас в уже открытую игру, вставьте сюда ссылку из сообщения друга.','fd-muted',body);
  var f=el('form',null,null,body),i=el('input',null,null,f);i.type='text';i.maxLength=570;i.placeholder='https://t.me/SlovaTebeNaA_bot?startapp=…';i.setAttribute('aria-label','Ссылка из сообщения друга');i.autocomplete='off';i.autocapitalize='none';
  var go=el('button','Открыть ход','btn',f);go.type='submit';f.addEventListener('submit',function(evt){evt.preventDefault();safe(function(){received(E.fromPaste(i.value));});});btn('Все мои поединки',home,true);
}
function sharedText(g){return g.words.length===E.MAX?'Поединок в слова завершён. Открой результат:':g.words.length===1?'Сыграем в слова? Я начал цепочку. Твой ход:':'Твой ход в нашей цепочке слов:';}
function copy(p){var u=E.link(p);if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(function(){note('Ссылка скопирована. Отправьте её другу.');},function(){manual(u);});}else manual(u);}
function manual(u){note('Скопируйте ссылку и отправьте её другу.');var t=el('input',null,null,body);t.value=u;t.readOnly=true;t.setAttribute('aria-label','Ссылка на ход');t.focus();t.select();}
function share(p){
  if(Date.now()-p.created*60000>=ttlMs)throw Error('Срок ссылки истёк.');
  var u=E.link(p),s=sharedText(p),t=tg();
  if(t&&t.openTelegramLink){try{t.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(u)+'&text='+encodeURIComponent(s));return;}catch(_){}}
  if(navigator.share){navigator.share({title:'Слова · поединок',text:s,url:u}).catch(function(e){if(e.name!=='AbortError')copy(p);});return;} copy(p);
}
function game(){
  if(!session){home();return;}var g=session.game,me=session.side,tally=E.scores(g,w.Rules),n=g.words.length,done=n===E.MAX,expired=Date.now()-g.created*60000>=ttlMs;
  if(w.SlovaSound)w.SlovaSound.play(!done&&!expired&&E.localTurn(session));
  stage(done?'Финал поединка':'Поединок с другом');var board=el('div',null,'fd-board',body);
  el('span','Вы',null,board);el('strong',tally[me]+' : '+tally[1-me],null,board);el('span','Друг',null,board);
  if(done){el('h3',tally[me]===tally[1-me]?'Ничья!':tally[me]>tally[1-me]?'Вы победили!':'Победил друг!',null,body);}
  else if(expired){el('h3','Время поединка вышло',null,body);}
  else if(E.localTurn(session)){
    var l=E.needed(g,w.Rules).toUpperCase();el('h3','Ваш ход · слово на «'+l+'»',null,body);
    var f=el('form',null,null,body),i=el('input',null,null,f);i.type='text';i.maxLength=32;i.autocapitalize='none';i.setAttribute('aria-label','Слово на '+l);i.placeholder=n?'Ваше слово':'Например, арбуз';i.autocomplete='off';i.spellcheck=false;i.enterKeyHint='done';
    var sb=el('button','Засчитать слово','btn',f);sb.type='submit';f.addEventListener('submit',function(evt){evt.preventDefault();safe(function(){var fresh=saved(g.id);if(!fresh||E.pack(fresh.game)!==E.pack(g)){if(fresh){session=fresh;game();}throw Error('Партия изменилась в другой вкладке. Проверьте текущий ход.');}
      session=persist(E.move(fresh,i.value,w.Rules,w.Dict));if(w.SlovaSound)w.SlovaSound.fx(session.game.words.length===E.MAX?'finish':'ok');game();});});
    el('p','По одной попытке засчитать ход: после подтверждения заменить слово нельзя. Ошибку ввода можно исправить.','fd-muted',body);
  } else el('h3','Теперь ход друга',null,body);
  if(n&&(done||!E.localTurn(session))&&!expired){el('p',done?'Передайте итог другу, чтобы результат появился и у него.':'После нажатия выберите друга в Telegram. Само приложение ничего не отправляет.','fd-muted',body);
    btn(done?'Поделиться итогом':n===1?'Пригласить друга':'Передать ход',function(){share(g);});btn('Скопировать ссылку',function(){copy(g);},true);}
  if(n&&!done&&!expired&&!E.localTurn(session))btn('Открыть ответ друга по ссылке',paste,true);
  if(n){el('h3','Цепочка · '+n+'/10',null,body);var chain=el('ol',null,'fd-chain',body);g.words.forEach(function(s,k){var li=el('li',null,null,chain);el('small',k%2===me?'Вы':'Друг',null,li);el('b',s,null,li);});}
  btn('Все мои поединки',home,true);
}
function received(code){
  modeCode=code;open();waitDict(function(){
    var p,old,merged;
    try{p=E.unpack(code,w.Rules,w.Dict);old=saved(p.id);merged=E.merge(old,p);}
    catch(e){stage('Ссылка на поединок');el('p',e.message,'fd-muted',body);btn('К моим поединкам',home,true);return;}
    if(!old){stage('Вас зовут в поединок');el('p','Друг начал словом «'+p.words[0]+'». Вам на «'+E.needed(p,w.Rules).toUpperCase()+'». По пять ходов каждому, без таймера.','fd-muted',body);
      btn('Принять приглашение',function(){var nowp=E.unpack(code,w.Rules,w.Dict);session=persist(E.merge(saved(nowp.id),nowp));game();});btn('Не сейчас',close,true);return;}
    session=old===merged?old:persist(merged);game();if(old===merged)note('Этот ход уже учтён. Показано текущее состояние партии.');
  });
}
function mount(){
 if(sheet)return;
 sheet=el('dialog',null,null,d.body);sheet.id='friendDuelSheet';sheet.setAttribute('aria-labelledby','fd-title');
 var inner=el('div',null,'fd-inner',sheet),head=el('div',null,'fd-head',inner),headleft=el('div',null,null,head);
 el('p','Слова · два телефона','fd-kicker',headleft);title=el('h2','Поединок с другом',null,headleft);title.id='fd-title';
 var x=el('button','×','fd-close',head);x.type='button';x.setAttribute('aria-label','Закрыть поединок');x.addEventListener('click',close);
 live=el('p',null,'fd-status',inner);live.setAttribute('role','status');live.setAttribute('aria-live','polite');body=el('div',null,'fd-body',inner);
 sheet.addEventListener('cancel',function(ev){ev.preventDefault();close();});
 var b=d.getElementById('friendDuelBtn');if(b)b.addEventListener('click',function(){open();safe(home);});
 var incoming=E.codeFrom(w);if(incoming&&!launchSeen){launchSeen=true;received(incoming);}
}
w.FriendDuelUI={open:function(){open();safe(home);},close:close,active:function(){return !!(sheet&&sheet.open);},receive:received};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount);else mount();
})(window,document);
