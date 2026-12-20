/* The viewport visible above the software keyboard is not necessarily 100vh.
 * Keep Telegram's chrome, device safe areas and the game footer separate. */
(function(w,d){
  'use strict';
  var a=w.Telegram&&w.Telegram.WebApp, root=d.documentElement, vv=w.visualViewport, queued=false;
  function refresh(){queued=false;var v=vv&&Math.abs(vv.scale-1)<.06?vv.height:0;
    var nativeHeight=a&&a.initData&&a.viewportHeight||0;
    var h=Math.max(100,Math.round(Math.min(w.innerHeight||1e5,v||1e5,nativeHeight||1e5)));
    root.style.setProperty('--play-height',h+'px');root.classList.toggle('shortplay',h<565);root.classList.toggle('tinyplay',h<365);
    ['top','right','bottom','left'].forEach(function(k){var safe=a&&a.safeAreaInset||{},content=a&&a.contentSafeAreaInset||{};
      root.style.setProperty('--native-'+k,Math.max(0,Number(safe[k])||0)+'px');
      root.style.setProperty('--content-'+k,Math.max(0,Number(content[k])||0)+'px');});
    var button=d.getElementById('moreActions');if(button&&h>=565){button.textContent='Действия';button.setAttribute('aria-expanded','false');root.classList.remove('actions-open');}
  }
  function queue(){if(!queued){queued=true;w.requestAnimationFrame(refresh);}}
  refresh();w.addEventListener('resize',queue);if(vv){vv.addEventListener('resize',queue);vv.addEventListener('scroll',queue);}
  if(a&&a.onEvent)['viewportChanged','safeAreaChanged','contentSafeAreaChanged','activated'].forEach(function(n){try{a.onEvent(n,queue);}catch(e){}});
  var btn=d.getElementById('moreActions');if(btn)btn.onclick=function(){
    var on=btn.getAttribute('aria-expanded')!=='true';root.classList.toggle('actions-open',on);btn.setAttribute('aria-expanded',String(on));btn.textContent=on?'Свернуть':'Действия';};
  d.addEventListener('click',function(e){if(btn&&e.target!==btn&&e.target.closest('#roundActions')){root.classList.remove('actions-open');btn.setAttribute('aria-expanded','false');btn.textContent='Действия';}});
})(window,document);
