/* A friendly, asynchronous word duel. Transport is a Telegram link, not an online room.
 * F1 packets carry only a random match id, creation minute and public game words.
 * No server, personal records, names, chat ids, raw initData, analytics or secret keys. */
(function(root,factory){ var x=factory(); if(typeof module==='object'&&module.exports)module.exports=x;else root.FriendDuel=x; })(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var letters='абвгдеёжзийклмнопрстуфхцчшщъыьэюя-', symbols='abcdefghijklmnopqrstuvwxyzABCDEFGH';
  var TTL=72*60, MAX=10, MAX_LEN=32, BOT='https://t.me/SlovaTebeNaA_bot';
  function fail(code,msg){var e=new Error(msg);e.code=code;throw e;}
  function minute(time){return Math.floor((time===undefined?Date.now():time)/60000);}
  function timestamp(p,now){
    if (!Number.isSafeInteger(p.created)||p.created<=0||p.created>now+5)fail('bad','Некорректная дата партии.');
    if (now-p.created>=TTL)fail('expired','Ссылка действовала 72 часа. Начните новый поединок.');
  }
  function create(random,now){
    var a=new Uint8Array(12); random(a);
    return {id:Array.from(a,function(x){return x.toString(16).padStart(2,'0');}).join(''),created:minute(now),words:[]};
  }
  function wordIn(s){return String(s||'').trim().toLowerCase();}
  function needed(p,R){return p.words.length?R.nextLetter(p.words[p.words.length-1],true):'а';}
  function check(w,words,R,D){
    if(typeof w!=='string'||w.length<2||w.length>MAX_LEN||!/^[а-яё]+(-[а-яё]+)?$/.test(w))fail('word','Введите одно русское слово от 2 до 32 букв.');
    var used=new Set(words.map(R.norm)),res=R.checkMove(w,{required:needed({words:words},R),used:used,has:D.has,hasOther:D.hasOther||function(){return false;},cfg:{strictRoots:false,skipJ:true}});
    if(!res.ok)fail('word',res.message||'Это слово не подходит.');
    if(!R.nextLetter(w,true))fail('word','Это слово не задаёт следующую букву.');
    return res;
  }
  function pack(p){
    var spell=p.words.map(function(w){return Array.from(w).map(function(c){var i=letters.indexOf(c);if(i<0)fail('bad','Некорректное слово.');return symbols[i];}).join('');}).join('-');
    return 'f1_'+p.id+'_'+p.created.toString(36)+'_'+spell;
  }
  function unpack(s,R,D,now){
    if(typeof s!=='string'||s.length>400)fail('bad','Некорректная ссылка на поединок.');
    var m=/^f1_([a-f0-9]{24})_([a-z0-9]{4,8})_([a-zA-H-]+)$/.exec(s);
    if(!m)fail('bad','Некорректная ссылка на поединок.');
    var p={id:m[1],created:parseInt(m[2],36),words:[]};timestamp(p,minute(now));
    var fields=m[3].split('-');if(fields.length>MAX)fail('bad','Слишком много ходов.');
    if(!D||!D.ready)fail('dict','Нужен игровой словарь. Подождите загрузки и попробуйте ещё раз.');
    fields.forEach(function(v){var w=Array.from(v).map(function(c){return letters[symbols.indexOf(c)];}).join('');check(w,p.words,R,D);p.words.push(w);});
    if(pack(p)!==s)fail('bad','Некорректная ссылка на поединок.');
    return p;
  }
  function localTurn(entry){return entry.game.words.length<MAX && entry.game.words.length%2===entry.side;}
  function move(entry,raw,R,D,now){
    timestamp(entry.game,minute(now));
    if(!localTurn(entry))fail('turn','Сейчас не ваш ход.');
    if(!D||!D.ready)fail('dict','Словарь ещё загружается. Попробуйте через секунду.');
    var w=wordIn(raw);check(w,entry.game.words,R,D);
    return {side:entry.side,game:{id:entry.game.id,created:entry.game.created,words:entry.game.words.concat(w)}};
  }
  function merge(old,p){
    if(!old){if(p.words.length!==1)fail('missing','На этом устройстве нет начала партии. Откройте первое приглашение на устройстве, где начали играть.');return {side:1,game:p};}
    var b=old.game;
    if(b.id!==p.id||b.created!==p.created)fail('different','Это другая партия.');
    var n=Math.min(b.words.length,p.words.length);
    for(var i=0;i<n;i++)if(b.words[i]!==p.words[i])fail('branch','Это другая версия цепочки. Ваша партия не изменена.');
    if(p.words.length<=b.words.length)return old;
    if(p.words.length!==b.words.length+1||localTurn(old))fail('order','Ходы не совпали. Откройте последнюю ссылку от друга.');
    return {side:old.side,game:p};
  }
  function scores(p,R){var v=[0,0];p.words.forEach(function(w,i){v[i%2]+=R.norm(w).length;});return v;}
  function codeFrom(env){
    var loc=env.location||{},tg=env.Telegram&&env.Telegram.WebApp;
    var candidates=[tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param];
    try{var q=new URLSearchParams(loc.search||''), f=new URLSearchParams(String(loc.hash||'').slice(1));candidates.push(q.get('tgWebAppStartParam'),q.get('startapp'),q.get('duel'),f.get('tgWebAppStartParam'));}catch(_){}
    return candidates.find(function(s){return typeof s==='string'&&s.indexOf('f1_')===0;})||null;
  }
  function fromPaste(s){
    var t=String(s||'').trim();if(/^f1_[A-Za-z0-9_-]{1,395}$/.test(t))return t;
    try{var u=new URL(t);if(u.protocol==='https:'&&u.host==='t.me'&&!u.username&&!u.password&&u.pathname.toLowerCase()==='/slovatebenaa_bot'&&!u.hash){
       var c=u.searchParams.get('startapp');if(c&&/^f1_[A-Za-z0-9_-]{1,395}$/.test(c))return c;
    }}catch(_){}
    fail('bad','Нужна ссылка на ход из нашего бота, с параметром startapp=f1_…');
  }
  function link(p){return BOT+'?startapp='+pack(p);}
  return {TTL:TTL,MAX:MAX,create:create,move:move,merge:merge,pack:pack,unpack:unpack,link:link,scores:scores,needed:needed,minute:minute,localTurn:localTurn,codeFrom:codeFrom,fromPaste:fromPaste};
});
