/* The viewport visible above the software keyboard is not necessarily 100vh.
 * Keep Telegram's chrome, device safe areas and the game footer separate. */
(function(w,d){
  'use strict';
  var a=w.Telegram&&w.Telegram.WebApp, root=d.documentElement, vv=w.visualViewport, queued=false;
  var lastHeight=-1;
  function refresh(){
    queued=false;
    // The host updates viewportHeight on every drag. Anchor controls to its last
    // stable size; visualViewport still wins while the software keyboard is up.
    var v=vv&&Math.abs(vv.scale-1)<.06?vv.height:0;
    var nativeHeight=a&&a.initData&&(a.viewportStableHeight||a.viewportHeight)||0;
    var h=Math.max(100,Math.round(Math.min(w.innerHeight||1e5,v||1e5,nativeHeight||1e5)));
    if(h!==lastHeight){root.style.setProperty('--play-height',h+'px');lastHeight=h;}
    var safe=a&&a.safeAreaInset||{},content=a&&a.contentSafeAreaInset||{};
    var insets=0;
    ['top','right','bottom','left'].forEach(function(k){
      var n=Math.max(0,Number(safe[k])||0),c=Math.max(0,Number(content[k])||0);
      if(k==='top'||k==='bottom')insets+=n+c;
      if(root.style.getPropertyValue('--native-'+k)!==n+'px')root.style.setProperty('--native-'+k,n+'px');
      if(root.style.getPropertyValue('--content-'+k)!==c+'px')root.style.setProperty('--content-'+k,c+'px');
    });
    var usable=h-insets,compact=usable<655;
    root.classList.toggle('shortplay',compact);root.classList.toggle('tinyplay',usable<365);
    var button=d.getElementById('moreActions');if(button&&!compact){button.textContent='Действия';button.setAttribute('aria-expanded','false');root.classList.remove('actions-open');}
  }
  function queue(){if(!queued){queued=true;w.requestAnimationFrame(refresh);}}
  refresh();w.addEventListener('resize',queue);if(vv){vv.addEventListener('resize',queue);vv.addEventListener('scroll',queue);}
  if(a&&a.onEvent)['viewportChanged','safeAreaChanged','contentSafeAreaChanged','activated'].forEach(function(n){try{a.onEvent(n,queue);}catch(e){}});
  var btn=d.getElementById('moreActions');if(btn)btn.onclick=function(){
    var on=btn.getAttribute('aria-expanded')!=='true';root.classList.toggle('actions-open',on);btn.setAttribute('aria-expanded',String(on));btn.textContent=on?'Свернуть':'Действия';};
  d.addEventListener('click',function(e){if(btn&&e.target!==btn&&e.target.closest('#roundActions')){root.classList.remove('actions-open');btn.setAttribute('aria-expanded','false');btn.textContent='Действия';}});
})(window,document);
