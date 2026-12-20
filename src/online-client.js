/* Network/storage boundary for the online game. Bearer keys only on this device
 * and in Authorization, never in outgoing links, analytics, or CloudStorage. */
(function(w){
'use strict';
var ID=/^[a-f0-9]{24}$/, INV=/^[A-Za-z0-9_-]{32}$/, TOKEN=INV, CODE=/^[a-z0-9_]{1,48}$/;
var endpoint=(w.SlovaOnlineConfig||{}).endpoint, host='';
try{
 var u=new URL(endpoint); if((u.protocol==='https:'||(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))&&!u.username&&!u.password&&!u.search&&!u.hash)host=u.href.replace(/\/$/,'');
}catch(e){}
function err(code,status,body){var x=new Error(code);x.code=code;x.status=status||0;x.revision=body&&Number.isSafeInteger(body.revision)?body.revision:null;return x;}
function fail(c){throw err(c);}
function telegram(){return w.Telegram&&w.Telegram.WebApp;}
function account(){var u=telegram()&&telegram().initDataUnsafe&&telegram().initDataUnsafe.user;return u&&Number.isSafeInteger(u.id)?String(u.id):'local';}
function key(){return 'slova_online_v1:'+account();}
function randomId(){var b=new Uint8Array(24);w.crypto.getRandomValues(b);return w.btoa(String.fromCharCode.apply(null,b)).replace(/\+/g,'-').replace(/\//g,'_');}
function onlineWord(x){return typeof x==='string'&&/^[а-яё]{2,32}$/i.test(x);}
function enter(code){var m=String(code||'').trim().match(/^r1_([a-f0-9]{24})_([A-Za-z0-9_-]{32})$/);return m?{id:m[1],code:m[2]}:null;}
function launch(){
 var t=telegram(),a=t&&t.initDataUnsafe&&t.initDataUnsafe.start_param;
 function read(s){var p=new URLSearchParams(String(s||'').replace(/^[#?]/,''));
  var payload=p.get('tgWebAppData');return p.get('tgWebAppStartParam')||p.get('startapp')||(payload&&new URLSearchParams(payload).get('start_param'));}
 // Telegram may deliver a second invite by replacing the hash of an open WebView.
 return enter(read(w.location.hash))||enter(read(w.location.search))||enter(a);
}
function link(id,code){if(!ID.test(id)||!INV.test(code||''))fail('bad_invite');return 'https://t.me/SlovaTebeNaA_bot?startapp=r1_'+id+'_'+code;}
function room(x){if(!x||!ID.test(x.id)||!['A','B'].includes(x.seat)||!['waiting','playing','done'].includes(x.phase)||![null,'A','B'].includes(x.turn)||
  !Number.isSafeInteger(x.revision)||x.revision<0||!Array.isArray(x.words)||x.words.length>10||!x.words.every(onlineWord)||
  !Array.isArray(x.scores)||x.scores.length!==2||!x.scores.every(function(n){return Number.isSafeInteger(n)&&n>=0;})||!Number.isSafeInteger(x.expiresAt))fail('invalid_response');
 return {id:x.id,seat:x.seat,phase:x.phase,turn:x.turn,revision:x.revision,words:x.words.slice(),scores:x.scores.slice(),expiresAt:x.expiresAt};
}
function load(){
 try{var s=JSON.parse(w.localStorage.getItem(key())||'{}');
 if(!s||typeof s!=='object')s={};
 var rows=(Array.isArray(s.rows)?s.rows:[]).filter(function(x){try{return x&&TOKEN.test(x.sessionKey||'')&&room(x.room)&&Date.now()-x.room.expiresAt<90*86400000;}catch(e){return false;}});
 return {rows:rows.slice(0,30),active:ID.test(s.active||'')?s.active:null,initial:s.initial&&s.initial.opId?s.initial:null};
 }catch(e){fail('storage');}
}
function save(s){try{w.localStorage.setItem(key(),JSON.stringify(s));}catch(e){fail('storage');}}
function by(id){return load().rows.find(function(x){return x.room.id===id;})||null;}
function setActive(id){var s=load();s.active=id||null;save(s);}
function prepare(kind,id,code){
 var s=load();var a=s.initial;
 if(!a||a.kind!==kind||a.id!==id||a.code!==code)a={kind:kind,id:id,code:code,opId:randomId()};
 s.initial=a;save(s);return a;
}
function clearInitial(opId){var s=load();if(s.initial&&s.initial.opId===opId){s.initial=null;save(s);}}
function storeRoom(v,session,inv,pending,initialId){
 var s=load(),old=s.rows.find(function(x){return x.room.id===v.id;});
 if(old&&old.room.revision>v.revision)return old;
 var x={room:v,sessionKey:session,inviteCode:v.phase==='waiting'&&inv&&INV.test(inv)?inv:null,pending:pending||null};
 var keep=s.rows.filter(function(y){return y.room.id!==v.id;});
 // Keep active games first; allow long history to age out before live rooms.
 keep.sort(function(a,b){return Number(b.room.phase!=='done')-Number(a.room.phase!=='done');});
 s.rows=[x].concat(keep).slice(0,30);if(initialId&&s.initial&&s.initial.opId===initialId)s.initial=null;save(s);return x;
}
function input(s){s=String(s||'').toLowerCase().trim().normalize('NFC');return onlineWord(s)?s:null;}
async function call(method,path,body,bearer,signal){
 if(!host)fail('unavailable_api');
 var timeout=new AbortController(),timer=setTimeout(function(){timeout.abort();},6500);
 var abort=function(){timeout.abort();}; if(signal){if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});}
 try{
  var h={'Accept':'application/json'};if(body)h['Content-Type']='application/json';if(bearer)h.Authorization='Bearer '+bearer;
  var resp=await w.fetch(host+path,{method:method,headers:h,body:body?JSON.stringify(body):undefined,credentials:'omit',
   signal:timeout.signal,cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(resp.status>=500)throw err('network',resp.status);
  var x;try{x=await resp.json();}catch(e){throw err(resp.ok?'invalid_response':'network',resp.status);}
  if(!resp.ok){var c=typeof x.code==='string'?x.code:typeof x.error==='string'?x.error:(x.error||{}).code;
   var fault=err(c&&CODE.test(c)?c:'request_failed',resp.status,x);
   if(c==='bad_word'&&x.error&&typeof x.error.message==='string')fault.hint=x.error.message.slice(0,120);
   throw fault;}
  return x;
 }catch(e){if(signal&&signal.aborted)throw err('cancelled');throw e.code?e:err('network');}
 finally{clearTimeout(timer);if(signal)signal.removeEventListener('abort',abort);}
}
async function initialize(kind,id,invite){
 var a=prepare(kind,id,invite);
 try{
  var x=await call('POST',kind==='join'?'/v1/rooms/'+id+'/join':'/v1/rooms',kind==='join'?{opId:a.opId,inviteCode:invite}:{opId:a.opId});
  if(!x||!TOKEN.test(x.sessionKey||''))fail('invalid_response');var data=room(x.room);
  if(data.id!==id&&kind==='join'||kind==='create'&&data.seat!=='A'||kind==='join'&&data.seat!=='B')fail('invalid_response');
  return storeRoom(data,x.sessionKey,x.inviteCode,null,a.opId);
 }catch(e){if([400,401,404,410].includes(e.status)||e.code==='room_full')clearInitial(a.opId);throw e;}
}
async function refresh(x,signal){
 var a=await call('GET','/v1/rooms/'+x.room.id,null,x.sessionKey,signal),r=room(a.room);
 if(r.id!==x.room.id||r.seat!==x.room.seat)fail('invalid_response');
 var latest=by(r.id)||x,p=latest.pending;
 // Server revisions are 1 at start and increment once per committed word.
 // Clear an uncertain write when a GET proves the same turn+word landed.
 if(p&&r.revision>p.expectedRev&&r.words[p.expectedRev-1]===p.word)p=null;
 return storeRoom(r,x.sessionKey,latest.inviteCode,p);
}
async function play(x,word){
 x=by(x.room.id)||x;var p=x.pending;
 if(!p){
  var value=input(word);if(!value)fail('bad_word');
  p={word:value,expectedRev:x.room.revision,opId:randomId()};x=storeRoom(x.room,x.sessionKey,x.inviteCode,p);
 }
 try{
  var a=await call('POST','/v1/rooms/'+x.room.id+'/moves',p,x.sessionKey),r=room(a.room);
  if(r.id!==x.room.id||r.seat!==x.room.seat)fail('invalid_response');
  return storeRoom(r,x.sessionKey,x.inviteCode,null);
 }catch(e){
  if(e.status>=400&&e.status<500&&e.status!==429){
    var fresh=by(x.room.id)||x;storeRoom(fresh.room,fresh.sessionKey,fresh.inviteCode,null);
  }
  throw e;
 }
}
w.SlovaOnline={available:!!host,launch:launch,link:link,enter:enter,load:load,by:by,setActive:setActive,initialize:initialize,refresh:refresh,play:play,
 clearInitial:clearInitial,input:input,account:account,telegram:telegram};
})(window);
