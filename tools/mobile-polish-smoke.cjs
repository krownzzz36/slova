/* Launch after serving the checkout. Optional PLAYWRIGHT_PATH, SDK_FILE, WEBKIT_PATH,
   CHROMIUM_PATH and EVIDENCE. No live multiplayer API or Telegram contacts. */
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright'),base=process.env.BASE||'http://127.0.0.1:8777/',screens=process.env.EVIDENCE;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let results=[],errors=[];if(screens)await fs.mkdir(screens,{recursive:true});
for(const engine of (process.env.ENGINES||'chromium,webkit').split(',')){
 const bin=process.env[engine.toUpperCase()+'_PATH'];const browser=await pw[engine].launch({headless:true,...bin&&{executablePath:bin},...engine==='chromium'&&{args:['--mute-audio']}});
 try{for(const [width,height,scheme,reduce] of [[320,568,'light',false],[390,844,'light',false],[430,932,'dark',true]]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true,colorScheme:scheme,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'allow'}),pg=await context.newPage();pg.setDefaultTimeout(7500);
 pg.on('pageerror',e=>errors.push(String(e)));let lexical=[];
 pg.on('request',req=>{if(/\/data\/(dict-data|attrs|themes)\.js/.test(req.url()))lexical.push(req.url())});
 if(process.env.SDK_FILE)await context.route('https://telegram.org/js/telegram-web-app.js',r=>r.fulfill({path:process.env.SDK_FILE,contentType:'text/javascript'}));
 const fakeUser=JSON.stringify({id:42,first_name:'Тест'});const fragment=new URLSearchParams({tgWebAppVersion:'8.1',tgWebAppData:'user='+encodeURIComponent(fakeUser),tgWebAppPlatform:engine==='webkit'?'ios':'android',tgWebAppThemeParams:JSON.stringify({bg_color:scheme==='dark'?'#111111':'#ffffff',text_color:scheme==='dark'?'#ffffff':'#111111'})});
 await pg.addInitScript(()=>{window.TelegramWebviewProxy={postEvent(type,raw){if(type==='web_app_invoke_custom_method'){const x=JSON.parse(raw);setTimeout(()=>window.Telegram.WebView.receiveEvent('custom_method_invoked',{req_id:x.req_id,result:x.method==='getStorageValues'?{}:true}),5)}}}});
 await pg.goto(base+'#'+fragment,{waitUntil:'domcontentloaded'});
 await pg.waitForFunction(()=>window.Telegram?.WebView&&window.SlovaOnlineView);
 async function host(h,top=0,bottom=0){await pg.evaluate(({h,top,bottom})=>{const w=Telegram.WebView;w.receiveEvent('viewport_changed',{height:h,is_expanded:true,is_state_stable:true});w.receiveEvent('safe_area_changed',{top,bottom,left:0,right:0});w.receiveEvent('content_safe_area_changed',{top:8,bottom:0,left:0,right:0})},{h,top,bottom});await pause(80)}
 await host(height,width===320?0:18,width===320?0:16);
 async function geom(selector){return await pg.locator(selector).evaluate(el=>{let b=el.getBoundingClientRect();return {x:b.x,y:b.y,b:b.bottom,r:b.right,w:b.width,h:b.height}})}
 const capture=async name=>{if(screens){await pause(320);await pg.screenshot({path:path.join(screens,engine+'-'+width+'-'+name+'.png')})}};
 const close=pg.locator('#obClose');await close.waitFor({state:'visible'});assert((await geom('#obClose')).b<=height);await capture('lesson');await close.click();
 const start=await geom('#startBtn'),bot=await geom('#botBtn'),cta=await geom('#onlineRoomBtn');assert(start.b<=height);assert(bot.b<start.y);assert(cta.b<start.y);
 assert.equal(lexical.length,0);await capture('lobby');
 await pg.locator('#onlineRoomBtn').click();await pg.locator('#onlineRoomSheet[open]').waitFor();await pg.getByText('Правила за 15 секунд').click();assert.equal(lexical.length,0);await capture('room');await pg.locator('.ol-x').click();
 await pg.locator('#clubTools summary').click();await pg.locator('#historyBtn').click();await pg.locator('#history.on').waitFor();await pg.locator('#historyBack').click();
 await pg.locator('#startBtn').click();await pg.locator('#game.on').waitFor();await pg.locator('#word').fill('арбуз');await pg.locator('#send').click();await pg.waitForFunction(()=>document.querySelector('#hist').textContent.toLowerCase().includes('арбуз'));await capture('play');
 const hist=await geom('#hist');assert(hist.h>65,JSON.stringify(hist));
 await pg.locator('#word').fill('бежать');await pg.locator('#send').click();assert((await pg.locator('#msg').textContent()).trim().length>0);
 await pg.setViewportSize({width,height:330});await host(330,8,7);assert(await pg.locator('html').evaluate(x=>x.classList.contains('shortplay')));
 const input=await geom('#word'),send=await geom('#send');assert(input.b<=323&&send.b<=323&&send.h>=44&&input.h>=44);await capture('keyboard');await pg.locator('#moreActions').click();await pg.locator('#pauseBtn').click();await pg.locator('#pauseOv.on').waitFor();await pg.locator('#resumeBtn').click();
 await pg.setViewportSize({width,height});await host(height,0,0);
 await pg.reload({waitUntil:'domcontentloaded'});await pg.locator('#resumeYes').waitFor({state:'visible'});await pg.locator('#resumeYes').click();await pg.waitForFunction(()=>document.querySelector('#hist').textContent.toLowerCase().includes('арбуз'));
 if(await pg.locator('#moreActions').isVisible())await pg.locator('#moreActions').click();
 await pg.locator('#finishBtn').click();assert.equal(await pg.locator('#pauseTitle').textContent(),'Закончить партию?');
 await pg.locator('#resumeBtn').click();assert(await pg.locator('#game.on').isVisible());
 if(await pg.locator('#moreActions').isVisible())await pg.locator('#moreActions').click();
 await pg.locator('#finishBtn').click();await pg.locator('#pauseFinish').click();await pg.locator('#over.on').waitFor();
 assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await pg.evaluate(()=>document.documentElement.dataset.telegramScheme),scheme);
 results.push({engine,width,height,scheme,reduce,botY:Math.round(bot.y),ctaY:Math.round(cta.y),historyHeight:Math.round(hist.h),keyboardSubmitY:Math.round(send.y)});console.log('PASS',JSON.stringify(results.at(-1)));
 await context.close();
 }}finally{await browser.close()}}
 assert.deepEqual(errors,[]);if(screens)await fs.writeFile(path.join(screens,'layout.json'),JSON.stringify(results,null,2));})().catch(e=>{console.error(e);process.exitCode=1});
