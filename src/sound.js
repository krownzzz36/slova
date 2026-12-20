/* Original eight-bar motif, rendered from oscillators. No trackers, audio assets,
 * downloads or autoplay; each transport starts only after a real interaction. */
(function(w,d){
  'use strict';
  var ctx=null,alive=true,playing=false,timer=null,index=0,next=0,unlocked=false;
  var prefs={effects:true,music:false}, musicNodes=new Set();
  var notes=[[62,69,74,0,72,69],[58,65,69,0,65,0],[60,67,72,0,70,67],[57,64,69,0,64,0],
             [62,69,77,0,74,69],[58,65,74,0,72,65],[60,67,76,0,72,67],[57,64,73,0,69,0]];
  var bass=[50,46,48,45,50,46,48,45];
  function create(){if(!ctx){var C=w.AudioContext||w.webkitAudioContext;if(C){try{ctx=new C();}catch(e){}}}return ctx;}
  function unlock(ev){if(!ev.isTrusted||!alive||d.hidden)return;unlocked=true;
    if(!playing&&!(ev.target&&ev.target.closest&&ev.target.closest('#startBtn,#kidsBtn,#botBtn,#dailyBtn,#resumeYes,#resumeBtn,#challengeYes,[data-theme],#sonic-music,#sonic-effects,#friendDuelSheet,#onlineRoomSheet,#onlineRoomBtn')))return;var c=create();if(!c)return;
    if(c.state==='suspended')c.resume().then(refresh,function(){});else refresh();}
  function tone(n,t,dur,vol,type,music){
    if(!ctx||ctx.state!=='running'||!n)return;var o=ctx.createOscillator(),amp=ctx.createGain();
    o.type=type||'sine';o.frequency.value=440*Math.pow(2,(n-69)/12);
    amp.gain.setValueAtTime(.00001,t);amp.gain.exponentialRampToValueAtTime(vol,t+.014);
    amp.gain.exponentialRampToValueAtTime(.00001,t+dur);o.connect(amp);amp.connect(ctx.destination);
    if(music)musicNodes.add(o);o.onended=function(){musicNodes.delete(o);o.disconnect();amp.disconnect();};
    o.start(t);o.stop(t+dur+.02);
  }
  function stop(){clearInterval(timer);timer=null;musicNodes.forEach(function(o){try{o.stop();}catch(e){}});musicNodes.clear();}
  function schedule(){if(!ctx||ctx.state!=='running')return;var now=ctx.currentTime;
    if(next<now)next=now+.04;
    while(next<now+.22){var bar=Math.floor(index/6)%8,step=index%6;
      tone(notes[bar][step],next,.34,.028,'sine',true);if(!step)tone(bass[bar],next,.74,.018,'triangle',true);
      index=(index+1)%48;next+=.245;}}
  function refresh(){var yes=prefs.music&&playing&&alive&&!d.hidden&&unlocked&&ctx&&ctx.state==='running';
    if(yes&&!timer){next=ctx.currentTime+.04;schedule();timer=setInterval(schedule,90);}if(!yes&&timer)stop();}
  function render(){['effects','music'].forEach(function(k){var b=d.getElementById('sonic-'+k);if(b){b.setAttribute('aria-pressed',String(prefs[k]));b.querySelector('small').textContent=prefs[k]?'Включены':'Выключены';if(k==='music')b.querySelector('small').textContent=prefs[k]?'Включена':'Выключена';}});}
  function fx(kind){if(!prefs.effects||!unlocked||!ctx||!alive||d.hidden)return;var n=ctx.currentTime+.01;
    if(kind==='finish'){[62,65,69,74].forEach(function(p,i){tone(p,n+i*.085,.22,.07,'sine');});}
    else if(kind==='ok'){tone(69,n,.11,.08);tone(74,n+.07,.14,.07);}
    else if(kind==='warn'){tone(65,n,.12,.065,'triangle');}
    else{tone(56,n,.16,.065,'triangle');}}
  var changed=false;
  w.Storage.get('sound',function(x){if(x&&!changed){prefs.effects=x.effects!==false;prefs.music=x.music===true;}render();refresh();});
  ['effects','music'].forEach(function(k){var b=d.getElementById('sonic-'+k);b.onclick=function(e){changed=true;unlock(e);prefs[k]=!prefs[k];w.Storage.set('sound',prefs);render();if(k==='effects'&&prefs.effects)fx('ok');refresh();};});
  d.addEventListener('pointerdown',unlock,{capture:true,passive:true});d.addEventListener('keydown',unlock,true);
  function idle(){alive=false;stop();if(ctx&&ctx.state==='running')ctx.suspend().catch(function(){});}
  function back(){alive=true;/* wait for resume tap instead of restarting in the background */ }
  d.addEventListener('visibilitychange',function(){d.hidden?idle():back();});w.addEventListener('pagehide',idle);w.addEventListener('pageshow',back);
  var tg=w.Telegram&&w.Telegram.WebApp;if(tg&&tg.onEvent){tg.onEvent('deactivated',idle);tg.onEvent('activated',back);}
  w.SlovaSound={fx:fx,play:function(on){playing=!!on;refresh();},preferences:function(){return Object.assign({},prefs);}};
})(window,document);
