/* One invite; both devices read the current round, never send a link per turn. */
(function(w,d){
'use strict';
var A=w.SlovaOnline;if(!A)return;
var dialog,body,title,status,mode='menu',x=null,view=null,serial=0,flight=null,timer=null,foreground=true,wait=1100,sending=false,network='online',incoming=A.launch();
var explain={bad_word:'Слово не прошло проверку. Нужна цепочка по последней букве, без повторов.',auth:'Этот вход уже недоступен. Откройте новую комнату.',room_full:'В комнате уже два игрока. Для вас нужна новая ссылка.',expired:'Срок комнаты истёк. Создайте новый поединок.',not_found:'Комната не найдена. Проверьте ссылку.',bad_invite:'Эта ссылка не подходит. Попросите друга прислать приглашение заново.',room_waiting:'Дождитесь, пока друг войдёт.',not_your_turn:'Уже ходит друг. Обновляю игру.',stale:'Ход уже изменился. Обновляю игру.',room_finished:'Партия уже закончилась.',storage:'Не удаётся сохранить вход на этом устройстве. Разрешите хранилище и откройте игру снова.',network:'Нет связи с комнатой. Подключаюсь снова.',unavailable_api:'Онлайн-режим сейчас недоступен. Можно играть на одном телефоне или по обмену ссылками.',rate_limit:'Слишком много попыток. Немного подождите.',operation_conflict:'Ход уже обновился на другом экране. Проверьте доску.',rematch_closed:'Эта встреча завершена. Для новой игры создайте комнату.',vote_locked:'Ваш ответ уже принят.',rematch_not_ready:'Реванш доступен только после окончания раунда.',request_failed:'Не удалось открыть онлайн-режим. Попробуйте ещё раз.'};
function message(e){return(e&&e.code==='bad_word'&&e.hint)||explain[e&&e.code]||explain.request_failed;}
function E(tag,cls,text,into){var z=d.createElement(tag);if(cls)z.className=cls;if(text!==null&&text!==undefined)z.textContent=text;if(into)into.appendChild(z);return z;}
function B(text,fn,soft,into){
 var b=E('button','btn'+(soft?' soft':''),text,into||body);b.type='button';
 b.addEventListener('click',function(){try{var r=fn();if(r&&r.catch)r.catch(function(e){setStatus(message(e));});}catch(e){setStatus(message(e));}});return b;
}
function setStatus(s){if(status&&status.textContent!==s)status.textContent=s;}
function main(t){title.textContent=t;body.replaceChildren();if(dialog.open)dialog.scrollTop=0;setStatus('');view=null;}
function header(b){var t=A.telegram();try{if(t&&t.initData&&t.BackButton&&t.isVersionAtLeast('6.1')){b?t.BackButton.show():t.BackButton.hide();}}catch(e){}}
function audio(on){if(w.SlovaSound)w.SlovaSound.play(on);}
function buzz(x){
 if(w.SlovaSound)w.SlovaSound.fx(x);
 try{var t=A.telegram(),h=t&&t.initData&&t.HapticFeedback;if(!h||!t.isVersionAtLeast('6.1'))return;
  if(x==='finish')h.notificationOccurred('success');else if(x==='ok')h.impactOccurred('light');else if(x==='warn')h.notificationOccurred('warning');
 }catch(e){}
}
function stop(){clearTimeout(timer);timer=null;if(flight){flight.abort();flight=null;}}
function reset(next){serial++;stop();mode=next;sending=false;network='online';wait=1100;}
function open(){if(!dialog)mount();if(dialog.open)return;if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');header(true);}
function close(){if(!dialog||!dialog.open)return false;reset('menu');audio(false);try{A.setActive(null);}catch(e){}if(dialog.close)dialog.close();else dialog.removeAttribute('open');header(false);d.getElementById('onlineRoomBtn')?.focus();return true;}
function clearShare(){try{var u=new URL(w.location.href);['tgWebAppStartParam','startapp'].forEach(function(k){if(A.enter(u.searchParams.get(k)))u.searchParams.delete(k);});if(u.toString()!==w.location.href)w.history.replaceState(w.history.state,'',u.toString());}catch(e){}}
function masked(r){return r&&r.expiresAt>Date.now();}
function home(){
 open();reset('menu');x=null;audio(false);A.setActive(null);main('Онлайн вдвоём');
 E('p','ol-muted','Пригласите друга один раз. Ходы, счёт и реванш работают в этой же комнате.',body);
 var info=E('details','ol-guide',null,body);E('summary',null,'Правила за 15 секунд',info);
 E('p','ol-muted','Начните на «А», затем называйте слово на последнюю букву. Ь, Ъ, Ы и Й в конце пропускаются. По пять слов без таймера. Буква даёт одно очко; повторяться нельзя. В реванше первым ходит другой игрок.',info);
 if(!A.available){E('p','ol-muted',explain.unavailable_api,body);return;}
 var jar=A.load();
 B('Создать комнату',function(){return enter('create');});
 B('Войти по приглашению',paste,true);
 if(!jar.rows.length)E('p','ol-empty','Сыгранных встреч пока нет. Создайте первую комнату или откройте приглашение друга.',body);
 if(jar.rows.length){E('h3',null,'Мои партии',body);var box=E('div','ol-archive',null,body);
  jar.rows.forEach(function(r){var i=r.room.seat==='A'?0:1,m=r.room.words;
   B((r.room.phase==='done'?'Завершена':!masked(r.room)?'Истекла':r.room.phase==='waiting'?'Ожидает друга':'Продолжить')+
    ' · раунд '+r.room.round+' · '+r.room.scores[i]+':'+r.room.scores[1-i]+' · '+m.length+'/10'+(m.length?' · '+m.at(-1):''),function(){return resume(r);},true,box);});}
}
function paste(){
 reset('paste');main('Войти в комнату');E('p','ol-muted','Вставьте ссылку, которую вам прислал друг.',body);var form=E('form',null,null,body),i=E('input',null,null,form);
 i.inputMode='url';i.maxLength=180;i.placeholder='Ссылка из Telegram';i.setAttribute('aria-label','Ссылка из Telegram');i.autocomplete='off';i.spellcheck=false;
 var b=E('button','btn','Открыть приглашение',form);b.type='submit';form.addEventListener('submit',function(evt){evt.preventDefault();
  var raw=i.value.trim(),r=null;try{var u=new URL(raw);if(u.origin==='https://t.me'&&u.pathname.toLowerCase()==='/slovatebenaa_bot')r=A.enter(u.searchParams.get('startapp'));}catch(e){}
  if(!r){setStatus(explain.bad_invite);return;}preview(r);});
 B('Назад',home,true);
}
function preview(p){
 open();var existing=A.by(p.id);if(existing){resume(existing);return;}
 reset('preview');main('Приглашение в игру');
 E('p','ol-muted','Друг приглашает вас в онлайн-комнату. По пять слов у каждого, без таймера. После входа новые ссылки не нужны.',body);
 B('Войти в комнату',function(){return enter('join',p);});
 B('Не сейчас',home,true);
}
async function enter(kind,p){
 open();reset('opening');main(kind==='join'?'Входим в комнату…':'Создаём комнату…');E('p','ol-muted','Связываемся с сервером игры.',body);
 var marker=serial;
 try{
  var r=await A.initialize(kind,p&&p.id,p&&p.code);
  if(marker!==serial)return;clearShare();resume(r);
 }catch(e){if(marker!==serial)return;main(kind==='join'?'Не удалось войти':'Не удалось создать комнату');setStatus(message(e));
  if(!['room_full','expired','auth','not_found','bad_invite'].includes(e.code))B('Повторить',function(){return enter(kind,p);});
  B('К моим партиям',home,true);}
}
function copy(txt){
 if(w.navigator.clipboard&&w.navigator.clipboard.writeText)return w.navigator.clipboard.writeText(txt).then(function(){setStatus('Ссылка скопирована. Отправьте её другу.');},function(){manual(txt);});
 manual(txt);
}
function manual(txt){var i=d.getElementById('onlineInviteCopy');if(!i){i=E('input',null,null,view.controls);i.id='onlineInviteCopy';i.readOnly=true;i.setAttribute('aria-label','Ссылка-приглашение');}
 i.value=txt;i.focus();i.select();setStatus('Скопируйте приглашение и отправьте его другу.');}
function share(txt){var t=A.telegram();if(t&&t.initData&&t.openTelegramLink){try{t.openTelegramLink('https://t.me/share/url?url='+encodeURIComponent(txt)+'&text='+encodeURIComponent('Пойдём сыграем в слова?'));return;}catch(e){}}
 if(w.navigator.share){w.navigator.share({title:'Слова · онлайн вдвоём',url:txt}).catch(function(e){if(e.name!=='AbortError')copy(txt);});return;}
 copy(txt);
}
function shell(){
 var previous=status.textContent;main('Онлайн вдвоём');setStatus(previous);var board=E('div','ol-board',null,body);E('span',null,'Вы',board);var score=E('strong',null,'0 : 0',board);E('span',null,'Друг',board);
 var banner=E('div','ol-turn',null,body),turn=E('h3',null,null,banner),subtitle=E('p','ol-muted',null,banner);
 var rounds=E('div','ol-roundbar',null,body),roundText=E('strong',null,null,rounds),roundProgress=E('span',null,null,rounds);
 var steps=E('div','ol-steps',null,body);steps.setAttribute('aria-hidden','true');
 for(var mark=0;mark<10;mark++)E('i',null,null,steps);
 var controls=E('div','ol-controls',null,body),chainHeader=E('h3','ol-chainhead','Цепочка',body),chain=E('ol','ol-chain',null,body);
 var past=E('div','ol-history',null,body);B('Мои партии',home,true);view={steps:steps,past:past,round:roundText,progress:roundProgress,banner:banner,board:board,score:score,turn:turn,subtitle:subtitle,controls:controls,chain:chain,chainHeader:chainHeader,key:'',n:-1};
}
function mounted(){return dialog&&dialog.open&&mode==='room'&&x;}
function visible(){return mounted()&&foreground&&!d.hidden;}
function canPoll(force){return visible()&&(force||x.room.phase!=='done'||x.room.rematch.available||!!x.pendingVote)&&masked(x.room)&&network!=='stopped';}
function letter(r){if(!r.words.length)return 'А';if(w.Rules&&w.Rules.nextLetter)return (w.Rules.nextLetter(r.words.at(-1),true)||'а').toUpperCase();return r.words.at(-1).replace(/[ьъый]+$/i,'').slice(-1).toUpperCase();}
function render(){
 if(!mounted())return;
 var r=x.room,i=r.seat==='A'?0:1,mine=r.turn===r.seat;
 var pending=x.pending,pendingVote=x.pendingVote,expired=!masked(r), phase=r.phase, type=phase==='done'?'done':expired?'expired':phase==='waiting'?'waiting':mine?'turn':'other';
 if(!view||view.type!==type) {shell();view.type=type;}
 var k=type+':'+r.id+':'+r.round+':'+r.revision+':'+r.rematch.self+':'+r.rematch.opponent+':'+r.rematch.available+':'+(pending&&pending.opId||'')+':'+(pendingVote&&pendingVote.opId||'')+':'+sending;
 var changed=view.key!==k;view.key=k;
 view.score.textContent=r.scores[i]+' : '+r.scores[1-i];
 view.round.textContent='Раунд '+r.round+' из 5';view.progress.textContent=r.words.length+' / 10 слов';
 var count=r.words.length;
 if(view.steps.dataset.count!==String(count)){
   view.steps.dataset.count=String(count);
   Array.from(view.steps.children).forEach(function(item,index){item.classList.toggle('inked',index<count);});
 }
 view.banner.dataset.phase=type;
 var series=r.history.map(function(t){return t.round;}).join(',')+':'+r.phase;if(view.series!==series){
  view.series=series;view.past.replaceChildren();
  if(r.history.length){
   var ended=r.history.concat(r.phase==='done'?[r]:[]),win=[0,0],draw=0;
   ended.forEach(function(a){if(a.scores[i]===a.scores[1-i])draw++;else win[a.scores[i]>a.scores[1-i]?0:1]++;});
   E('p','ol-series-score','По раундам: вы '+win[0]+' · друг '+win[1]+(draw?' · ничьих '+draw:''),view.past);
   var log=E('details','ol-guide',null,view.past);E('summary',null,'Предыдущие раунды · '+r.history.length,log);
   r.history.forEach(function(prev){var item=E('div','ol-previous',null,log);E('strong',null,'Раунд '+prev.round+' · '+prev.scores[i]+' : '+prev.scores[1-i],item);E('p','ol-muted',prev.words.join(' → '),item);});
  }
 }
 audio(type==='turn'||type==='other');
 if(view.n!==r.round+':'+r.words.length){view.n=r.round+':'+r.words.length;view.chain.replaceChildren();view.chainHeader.textContent='Цепочка · '+r.words.length+'/10';
  r.words.forEach(function(word,j){var li=E('li',null,null,view.chain);E('small',null,(j+(r.starter==='B'?1:0))%2===i?'Вы':'Друг',li);E('b',null,word,li);});}
 title.textContent=type==='done'?'Итог раунда '+r.round:'Онлайн вдвоём';
 view.turn.textContent=({waiting:'Ждём друга',expired:'Комната закрыта',done:r.scores[i]===r.scores[1-i]?'Ничья':r.scores[i]>r.scores[1-i]?'Вы победили!':'Победил друг!',turn:'Ваш ход · на «'+letter(r)+'»',other:'Ход друга'})[type];
 view.subtitle.textContent=({waiting:'Отправьте одну ссылку. Как только друг войдёт, игра начнётся здесь.',expired:'Срок действия истёк. Старую ссылку нельзя использовать.',done:r.rematch.available?'Результат виден обоим. Хотите ещё раунд в этой комнате?':'Результат сохранён у обоих.',turn:'Введите слово на последнюю букву. Одно новое слово за ход.',other:'Как только друг ответит, слово появится здесь автоматически.'})[type];
 if(!changed)return;
 var control=view.controls,prevInput=control.querySelector('input:not([readonly])'),draft=prevInput&&prevInput.value;
 var focus=prevInput&&d.activeElement===prevInput;control.replaceChildren();
 if(type==='waiting'){
  if(x.inviteCode){var url=A.link(r.id,x.inviteCode);B('Пригласить друга',function(){return share(url);},false,control);B('Скопировать ссылку',function(){return copy(url);},true,control);}
  else E('p','ol-muted','Приглашение сохранено на устройстве, где создавалась комната.',control);
 }
 if(type==='done'){
  if(pendingVote){E('p','ol-muted','Подтверждаем ваш ответ…',control);var again=B('Проверить отправку',function(){return reply('');},true,control);again.disabled=sending;}
  else if(expired||!r.rematch.available){
   E('p','ol-muted',r.round>=5?'Сыграны все пять раундов.':r.rematch.opponent==='declined'?'Друг завершил встречу.':r.rematch.self==='declined'?'Вы завершили встречу.':'Встреча не ждёт новых ответов.',control);
   B('Создать новую комнату',function(){return enter('create');},false,control);
  }else if(r.rematch.self==='accepted'){
   var note=E('div','ol-wait-note','Вы согласились. Ждём решение друга.',control);note.setAttribute('role','status');
  }else{
   if(r.rematch.opponent==='accepted')E('p','ol-muted','Друг готов к реваншу. Если согласитесь, следующий раунд начнётся здесь.',control);
   B(r.rematch.opponent==='accepted'?'Принять реванш':'Реванш',function(){return reply('accept');},false,control);
   B('Закончить встречу',function(){return reply('decline');},true,control);
  }
  return;
 }
 if(type==='expired'){B('Создать новую комнату',function(){return enter('create');},false,control);return;}
 if(pending&&!expired&&type!=='done'){
  E('p','ol-muted','Проверяем ход «'+pending.word+'». Повтор не добавит новое слово.',control);
  var retry=B(sending?'Отправляем…':'Проверить отправку',function(){return send('');},true,control);retry.disabled=sending;
 }else if(type==='turn'){
  var form=E('form','ol-form',null,control),j=E('input',null,null,form);j.setAttribute('aria-label','Слово на '+letter(r));j.autocapitalize='none';j.autocomplete='off';j.spellcheck=false;j.maxLength=32;j.enterKeyHint='send';j.placeholder='Слово на '+letter(r);
  if(draft)j.value=draft;if(focus){try{j.focus({preventScroll:true});}catch(e){}}
  var submit=E('button','btn',sending?'Отправляем…':'Засчитать',form);submit.type='submit';submit.disabled=sending;
  form.addEventListener('submit',function(ev){ev.preventDefault();var word=A.input(j.value);if(!word){setStatus(explain.bad_word);buzz('warn');return;}send(word);});
 }
}
function resume(v){open();reset('room');x=v;A.setActive(v.room.id);view=null;render();
 if(masked(v.room)){if(v.room.phase!=='done')setStatus('Подключаемся к комнате…');poll(true);}}
function retryLater(ms){clearTimeout(timer);if(canPoll())timer=setTimeout(function(){poll(false);},ms);else if(mounted()&&!masked(x.room)&&x.room.phase!=='done'){render();setStatus(explain.expired);}}
async function poll(first){
 if(!canPoll(first)||flight||sending)return;
 var marker=serial,local=new AbortController();flight=local;
 try{
  var old=x.room,wasPending=x.pending,wasVote=x.pendingVote,xnew=await A.refresh(x,local.signal);if(marker!==serial||local.signal.aborted)return;
  x=xnew;var recovered=network==='retry'||first;wait=1100;
  if(old.round!==x.room.round)setStatus('Реванш начался');
  else if(wasPending&&!x.pending)setStatus('Слово засчитано');
  else if(wasVote&&!x.pendingVote)setStatus('Ответ принят');
  else if(network!=='online'||first)setStatus('На связи');
  network='online';
  if(old.revision!==x.room.revision||old.round!==x.room.round||old.rematch.available!==x.room.rematch.available){if(old.phase==='playing'&&x.room.phase==='done')buzz('finish');else if(old.words.length<x.room.words.length)buzz('ok');render();}
  if(recovered&&x.pendingVote&&x.room.round===x.pendingVote.expectedRound&&x.room.rematch.self==='idle'){setTimeout(function(){if(marker===serial&&canPoll()&&x.pendingVote&&!sending)reply('');},450);}
  if(recovered&&x.pending&&x.room.turn===x.room.seat&&x.room.revision===x.pending.expectedRev){
   // Retry only the original idempotent request, never interpret a new word.
   setTimeout(function(){if(marker===serial&&canPoll()&&x.pending&&!sending)send('');},450);
  }
 }catch(e){
  if(marker!==serial||local.signal.aborted)return;
  if(['expired','auth','not_found','storage'].includes(e.code)){network='stopped';setStatus(message(e));audio(false);if(e.code==='expired'){x.room.expiresAt=Date.now()-1;render();}return;}
  network='retry';setStatus(message(e));wait=Math.min(12000,Math.round(wait*1.65));
 }finally{if(marker===serial&&flight===local){flight=null;retryLater(wait);}}
}
async function send(word){
 if(sending||!mounted())return;var marker=serial, draft=word;stop();sending=true;
 try{
  var request=A.play(x,word);x=A.by(x.room.id)||x;render();
  var v=await request;if(marker!==serial)return;
  x=v;network='online';setStatus(v.room.phase==='done'?'Партия завершена':'Слово засчитано');buzz(v.room.phase==='done'?'finish':'ok');
 }catch(e){
  if(marker!==serial)return;x=A.by(x.room.id)||x;
  setStatus(message(e));buzz('warn');network=e.code==='network'?'retry':network;
 }finally{if(marker===serial){
  sending=false;render();var input=view.controls.querySelector('.ol-form input');if(input&&draft&&x.room.turn===x.room.seat)input.value=draft;
  retryLater(120);
 }}
}
async function reply(decision){
 if(sending||!mounted())return;
 var marker=serial,was=x.room.round;stop();sending=true;
 try{
  var request=A.vote(x,decision);x=A.by(x.room.id)||x;render();
  var v=await request;if(marker!==serial)return;x=v;network='online';
  setStatus(was!==v.room.round?'Реванш начался':'Ответ принят');if(was!==v.room.round)buzz('ok');
 }catch(e){if(marker!==serial)return;x=A.by(x.room.id)||x;setStatus(message(e));network=e.code==='network'?'retry':network;}
 finally{if(marker===serial){sending=false;render();retryLater(130);}}
}
function onVis(){
 if(!visible()){stop();return;}
 if(canPoll(true))poll(true);
}
var seen='';
function intake(p){if(!p)return false;var key=p.id+'_'+p.code;if(seen===key)return false;seen=key;if(A.available)preview(p);else home();return true;}
function mount(){
 if(dialog)return;
 dialog=E('dialog','ol-dialog',null,d.body);dialog.id='onlineRoomSheet';dialog.setAttribute('aria-labelledby','ol-title');
 var inner=E('div','ol-inner',null,dialog),head=E('header','ol-head',null,inner),left=E('div',null,null,head);
 E('p','ol-kicker','СЛОВА · ДВА ТЕЛЕФОНА',left);title=E('h2',null,'Онлайн вдвоём',left);title.id='ol-title';
 var c=E('button','ol-x','×',head);c.type='button';c.setAttribute('aria-label','Закрыть комнату');c.onclick=close;
 status=E('p','ol-status',null,inner);status.setAttribute('role','status');status.setAttribute('aria-live','polite');body=E('div','ol-body',null,inner);
 dialog.addEventListener('cancel',function(ev){ev.preventDefault();close();});
 var b=d.getElementById('onlineRoomBtn');if(b)b.addEventListener('click',function(){try{home();}catch(e){setStatus(message(e));}});
 d.addEventListener('visibilitychange',onVis);w.addEventListener('offline',function(){if(mounted()){stop();network='retry';setStatus(explain.network);}});
 w.addEventListener('online',onVis);w.addEventListener('pagehide',stop);
 function newLaunch(){try{intake(A.launch());}catch(e){if(dialog.open)setStatus(message(e));}}
 w.addEventListener('hashchange',newLaunch);w.addEventListener('popstate',newLaunch);
 var t=A.telegram();if(t&&t.onEvent){t.onEvent('deactivated',function(){foreground=false;onVis();});t.onEvent('activated',function(){foreground=true;newLaunch();onVis();});}
 try{if(incoming){intake(incoming);}else if(A.available&&shouldResume()){var reg=A.load();resume(A.by(reg.active));}}catch(e){open();setStatus(message(e));}
}
function shouldResume(){try{return !!(incoming||A.load().active&&A.by(A.load().active));}catch(e){return !!incoming;}}
w.SlovaOnlineView={close:close,shouldResume:shouldResume};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mount);else mount();
})(window,document);
