/* Each local snapshot is synchronous and atomic. Telegram is an optional mirror.
 * Chunk writes publish their manifest LAST; an interrupted upload is never loaded.
 * v36 keys are read without changing them. Settings for distinct Telegram users
 * on the same browser are kept separate. No contact/profile data is transferred. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory;
  else root.Storage=factory(root);
})(typeof window==='object'?window:this,function(w){
  'use strict';
  var app=w.Telegram&&w.Telegram.WebApp, user=app&&app.initDataUnsafe&&app.initDataUnsafe.user;
  var cloud=app&&app.initData&&app.CloudStorage&&(!app.isVersionAtLeast||app.isVersionAtLeast('6.9'))?app.CloudStorage:null;
  var prefix='slova_37_'+(user&&Number.isSafeInteger(user.id)?user.id:'guest')+'_';
  var ls; try{ls=w.localStorage;ls.setItem(prefix+'test','1');ls.removeItem(prefix+'test');}catch(e){ls=null;}
  var mem=Object.create(null), queue=Object.create(null), busy=Object.create(null), stamp=0, seq=0, timeouts=0;
  var piece=3400, cap=32; // Telegram: up to 4096 characters per key; keep head small.
  var api={backend:ls?'local':cloud?'cloud':'memory',persistent:!!(ls||cloud),lastCloud:'none'};
  function json(s){try{return JSON.parse(s);}catch(e){return null;}}
  function local(k){if(mem[k])return mem[k];try{return ls&&json(ls.getItem(prefix+k));}catch(e){return null;}}
  function keep(k,v){mem[k]=v;try{if(ls)ls.setItem(prefix+k,JSON.stringify(v));}catch(e){api.localFailure=true;}}
  function call(method,args){
    return new Promise(function(resolve){if(!cloud||typeof cloud[method]!=='function'){resolve({err:true});return;}
      var done=false,t=setTimeout(function(){if(!done){done=true;timeouts++;resolve({err:true});}},1300);
      try{cloud[method].apply(cloud,args.concat(function(err,val){if(done)return;done=true;clearTimeout(t);resolve({err:!!err,val:val});}));}catch(e){done=true;clearTimeout(t);resolve({err:true});}
    });
  }
  function head(k){return 's37_'+k;} function part(h,g,i){return h+'_'+g+'_'+i;}
  function isHead(x){return x&&x.v===1&&Number.isSafeInteger(x.t)&&x.t>0&&(typeof x.s==='string'||(/^[a-z0-9]{3,24}$/.test(x.g)&&Number.isInteger(x.n)&&x.n>=1&&x.n<=cap));}
  function bulk(keys){if(!keys.length)return Promise.resolve({val:{}});
    if(cloud.getItems)return call('getItems',[keys]);
    return Promise.all(keys.map(function(k){return call('getItem',[k]);})).then(function(rows){var v={};rows.forEach(function(r,i){v[keys[i]]=r.val;});return {err:rows.some(function(r){return r.err;}),val:v};});}
  // One Telegram round-trip per group of simultaneous reads, not one per toggle.
  var pulls=null;
  function one(k){return new Promise(function(resolve){if(!pulls){pulls=new Map();setTimeout(async function(){
    var batch=pulls;pulls=null;var keys=Array.from(batch.keys()),r=await bulk(keys);
    batch.forEach(function(wait,key){wait.forEach(function(f){f({err:!!r.err,val:r.val&&r.val[key]});});});
  },0);}if(!pulls.has(k))pulls.set(k,[]);pulls.get(k).push(resolve);});}
  async function remote(k){
    var h=head(k),r=await one(h);if(r.err)return {err:true};
    var m=json(r.val);if(!isHead(m))return {};
    var s=m.s;if(s===undefined){var keys=Array.from({length:m.n},function(_,i){return part(h,m.g,i);});var p=await bulk(keys);
      if(p.err||!p.val||keys.some(function(n){return typeof p.val[n]!=='string'||!p.val[n];}))return {err:true};
      s=keys.map(function(n){return p.val[n];}).join('');}
    try{return {data:{t:m.t,v:JSON.parse(s)},meta:m};}catch(e){return {err:true};}
  }
  async function legacy(k,list){
    function lr(n){try{return ls&&ls.getItem(n);}catch(e){return null;}}
    async function read(n){if(cloud){var r=await one(n);if(!r.err&&r.val)return r.val;}return cloud&&user?null:lr(n);}
    if(list){var n=Math.min(20,parseInt(await read(k+'_n'),10)||0);
      if(n>0){var rows=await Promise.all(Array.from({length:n},function(_,i){return read(k+'_'+i);}));return rows.flatMap(function(s){var v=json(s);return Array.isArray(v)?v:[];});}}
    return json(await read(k));
  }
  async function drain(k){
    if(!cloud||busy[k]||!queue[k])return;busy[k]=true;
    try{while(queue[k]){
      var v=queue[k];delete queue[k];var h=head(k),s=JSON.stringify(v.v);
      if(s.length>piece*cap){api.lastCloud='local-only';continue;}
      var prev=await call('getItem',[h]);if(prev.err){api.lastCloud='pending';break;}
      var old=json(prev.val);if(isHead(old)&&old.t>v.t){api.lastCloud='newer-remote';continue;}
      var m={v:1,t:v.t},failed=false;
      if(JSON.stringify({v:1,t:v.t,s:s}).length<4000)m.s=s;else{m.g=Date.now().toString(36)+Math.random().toString(36).slice(2,7)+(++seq%36).toString(36);m.n=Math.ceil(s.length/piece);
        for(var i=0;i<m.n;i++){var r=await call('setItem',[part(h,m.g,i),s.slice(i*piece,(i+1)*piece)]);if(r.err){failed=true;break;}}}
      if(!failed){var wr=await call('setItem',[h,JSON.stringify(m)]);failed=wr.err;}
      if(failed){api.lastCloud='pending';break;}
      api.lastCloud='ok';
      if(isHead(old)&&old.g&&cloud.removeItems){var dead=Array.from({length:old.n},function(_,i){return part(h,old.g,i);});await call('removeItems',[dead]);}
    }}finally{busy[k]=false;if(queue[k])drain(k);}
  }
  function sync(k,v){if(!cloud)return;queue[k]=v;drain(k);}
  function set(k,val,cb){var cur=local(k);stamp=Math.max(Date.now(),stamp+1,(cur&&cur.t||0)+1);var v={t:stamp,v:JSON.parse(JSON.stringify(val))};keep(k,v);sync(k,v);if(cb)cb();}
  function get(k,list,cb){
    (async function(){var a=local(k),r=cloud?await remote(k):{};a=local(k)||a;
      if(r.data&&(!a||r.data.t>a.t)){a=r.data;keep(k,a);}
      else if(a&&cloud&&!r.err&&(!r.data||r.data.t<a.t))sync(k,a);
      if(a)return a.v;
      var old=await legacy(k,list);a=local(k);if(a)return a.v;
      if(old!==null&&old!==undefined)keep(k,{t:1,v:old});
      return old;
    })().then(function(v){cb(list?(Array.isArray(v)?v:[]):v);},function(){var a=local(k);cb(a?a.v:list?[]:null);});
  }
  api.get=function(k,cb){get(k,false,cb);};api.getList=function(k,cb){get(k,true,cb);};
  api.set=set;api.del=function(k,cb){set(k,null,cb);};api.setList=function(k,v,cb){set(k,v.slice(),cb);};
  return api;
});
