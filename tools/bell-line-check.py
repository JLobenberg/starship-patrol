"""Exercise the actual dropdown and campaign director in Chromium. No game cheat flags."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os, shutil
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parent.parent
srv=ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=root))
Thread(target=srv.serve_forever,daemon=True).start()
url=os.environ.get('BELL_URL',f'http://127.0.0.1:{srv.server_port}/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM',shutil.which('chromium')),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':1320,'height':900}); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url,wait_until='domcontentloaded'); page.select_option('#gameMode','bell')
    assert page.locator('#slotPlay2').inner_text()=='Launch tour'
    page.click('#slotPlay2')
    assert page.locator('#title').inner_text()=='A Call in Our Voice'
    page.click('#start'); before=page.evaluate('state.player.x')
    page.keyboard.down('ArrowLeft');page.wait_for_timeout(200);page.keyboard.up('ArrowLeft')
    assert page.evaluate('state.player.x')<before,'Flight input'
    page.keyboard.press('p');assert page.evaluate('state.mode')=='paused'
    assert page.locator('#save').is_hidden()
    page.click('#start')
    # Avoid music/FX flooding audio hardware under an accelerated clock.
    page.evaluate('soundOn=false;musicOn=false;stopMusic();')
    seen=set()
    for idx in range(6):
        assert page.evaluate('state.bell.index')==idx
        if idx: page.click('#start')
        log=page.evaluate("""()=>{const before=state.time,seen=new Set(),k0=state.kills;let low=1000;
        for(let f=0;f<60*330&&state.mode==='playing';f++){
          const s=state.bell,p=state.player;keys.clear();keys.add('Space');
          const host=state.enemies.filter(e=>e.hull>0&&e.y>25&&e.arrival<=state.time);
          host.forEach(e=>seen.add(e.bellHull));
          const candidates=host.filter(e=>e.bellHull!=='listener'||!host.some(a=>a.bellHull==='anchor'));
          candidates.sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x));
          const e=candidates[0],m=s.marker,tx=m?.x??e?.x??W*.5,ty=m?.y??510;
          if(tx>p.x+4)keys.add('KeyD');else if(tx<p.x-4)keys.add('KeyA');
          if(ty>PY+4)keys.add('KeyS');else if(ty<PY-4)keys.add('KeyW');
          if(e&&Math.abs(p.x-e.x)<e.r+20){keys.add('KeyE');if(f%50===0){for(const id of ['target','spread','quantum','lance','barrage'])specialWeapon(id);}}
          low=Math.min(low,p.hull);update(1/60,false);
        }keys.clear();hud();draw();return {mode:state.mode,i:state.bell.index,sec:Math.round(state.time-before),low,kills:state.kills-k0,types:[...seen],card:state.bell.card};}""")
        print(idx+1,log,flush=True);seen.update(log['types'])
        assert log['mode']=='story' and (log['i']==idx+1 or idx==5 and log['card']=='end'), (idx,log,page.evaluate('({b:state.bell,e:state.enemies.map(e=>[e.bellHull,e.hull,e.y]),p:state.player})'))
    assert len(seen)==7,seen
    page.click('#start'); assert page.evaluate('state.mode')=='won'
    assert page.evaluate('JSON.parse(localStorage.getItem("starship-patrol.bell-line.v1.slot.2")).won')
    assert not page.evaluate('localStorage.getItem("starship-patrol.bell-line.v1.slot.1")')
    page.click('#start'); page.select_option('#gameMode','bell');assert page.locator('#slotPlay2').inner_text()=='Replay finale'
    page.click('#slotPlay2');page.click('#start')
    page.evaluate('state.player.hull=0;for(let i=0;i<240;i++)update(1/60,false);')
    assert page.evaluate('state.mode')=='lost'
    page.click('#continue');assert page.evaluate("state.bell.index===5&&state.player.hull===state.player.maxHull&&state.mode==='story'")
    page.click('#menuButton');page.locator('#quitDialog button[value="quit"]').click()
    page.select_option('#gameMode','campaign');page.click('#slotPlay1')
    assert page.evaluate("Boolean(!state.bell&&state.rebuild)"),'Classic campaign regression'
    assert not errors,errors
    print('PASS: dropdown, real keyboard flight, pause, six playable mission clears, seven enemy types, retry, isolated slot resume, original campaign, no uncaught JS errors.')
    mobile=b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,device_scale_factor=1)
    tab=mobile.new_page();tab.goto(url,wait_until='domcontentloaded');tab.select_option('#controlLayout','mobile');tab.select_option('#gameMode','bell');tab.locator('#slotPlay1').tap();tab.locator('#start').tap()
    tab.wait_for_function("state.mode==='playing' && document.querySelector('#gameShell').dataset.touchActive==='true'",timeout=5000)
    assert tab.locator('#mobileJoystick').is_visible() and 'Bell Line' in tab.locator('#mobileMission').inner_text(), tab.evaluate("[state.mode,document.querySelector('#gameShell').dataset,document.querySelector('#mobileMission').innerText]")
    assert tab.locator('#mobileEvent').inner_text() and 'sector' not in tab.locator('#mobileEvent').inner_text().lower()
    print('PASS landscape phone viewport, touch mode/launch and dedicated flight status.')
    media=page.evaluate("""async()=>{const imgs=await Promise.all(bellLine.missions.map((m,i)=>new Promise(resolve=>{const x=new Image();x.onload=()=>resolve([m.chart,x.naturalWidth,x.naturalHeight]);x.onerror=()=>resolve([m.chart,0,0]);x.src='assets/bell-line/'+m.chart+([0,1,5].includes(i)?'.webp':'.svg');})));const ctx=new AudioContext();const secs=[];for(const n of ['ops','pilot','listener','home']){const r=await fetch('assets/bell-line/voice/'+n+'.mp3');const a=await ctx.decodeAudioData(await r.arrayBuffer());secs.push([n,a.duration]);}await ctx.close();return {imgs,secs};}""")
    print('Media',media);assert all(w and h for _,w,h in media['imgs']) and all(d>3 for _,d in media['secs'])
    b.close()
srv.shutdown()
