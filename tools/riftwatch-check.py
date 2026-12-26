"""Real menu/input checks + accelerated combat in genuine Chromium, no external libraries in game."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os,shutil
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
root=Path(__file__).resolve().parent.parent
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root))
Thread(target=http.serve_forever,daemon=True).start()
url=os.environ.get('RIFT_URL',f'http://127.0.0.1:{http.server_port}/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM',shutil.which('chromium')),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1320,'height':900});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto(url,wait_until='domcontentloaded');page.select_option('#gameMode','rift')
 assert page.locator('#title').inner_text()=='Riftwatch'
 assert page.locator('[data-how="rift"]').is_visible()
 page.click('#start')
 assert page.locator('#dogfightShips button').count()==5
 page.click('[data-ship="reckoning"]')
 assert page.evaluate("state.arcade?.rift?.idx===0 && state.arcade.theme==='rift'")
 x=page.evaluate('state.player.x');page.keyboard.down('ArrowLeft');page.wait_for_timeout(250);page.keyboard.up('ArrowLeft');assert page.evaluate('state.player.x')<x
 page.keyboard.press('p');assert page.evaluate("state.mode==='paused'");page.click('#start')
 page.evaluate("musicOn=false;soundOn=false;stopMusic();")
 # Play from wave one through both bosses and into the second circuit with only
 # real movement and weapon commands. No HP writing, invulnerability, or kill-all.
 report=page.evaluate("""()=>{const seen=new Set(),events=new Set(),waves=[];let low=999,caps=0,last=0;
 for(let frame=0;frame<60*700&&state.mode==='playing'&&state.arcade.wave<8;frame++){
  const a=state.arcade,f=a.rift,p=state.player,t=state.time;
  for(const e of state.enemies){seen.add(e.riftKind);if(e.cast)events.add(e.riftKind);};
  keys.clear();keys.add('Space');
  let foes=state.enemies.filter(e=>e.hull>0&&e.y>0&&e.arrival<=t).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x));
  const target=foes.find(e=>e.riftKind==='prism')||foes[0];
  const pod=f.pods.find(k=>Math.abs(k.y-PY)<100&&Math.abs(k.x-p.x)<190);
  const tx=pod?.x??target?.x??W/2;
  const ty=pod?.y??550;
  if(tx>p.x+3)keys.add('ArrowRight');if(tx<p.x-3)keys.add('ArrowLeft');
  if(ty>PY+4)keys.add('ArrowDown');if(ty<PY-4)keys.add('ArrowUp');
  if(target){keys.add('KeyE');if(frame%9===0)for(const key of ['F','R','V','G'])arcadeMode.shoot(key);}
  update(1/60,false);low=Math.min(low,p.hull);caps=Math.max(caps,state.shots.length);
  if(a.wave!==last){waves.push([a.wave,Math.round(t),Math.round(p.hull)]);last=a.wave;}
 }keys.clear();hud();draw();const a=state.arcade;return {waves,types:[...seen],attacks:[...events],rescues:a.rift.rescued,chain:a.rift.peak,score:a.score,wave:a.wave,low,caps,mode:state.mode};}""")
 print('Combat pilot:',report,flush=True)
 assert report['wave']>=7 and len(report['types'])==6 and report['rescues'] and report['chain']>1
 assert page.evaluate("Number(localStorage.getItem('starship-patrol.rift-best.medium.reckoning'))>0 && !localStorage.getItem('starship-patrol.arcade-best.medium.reckoning')")
 # Check telegraphed cut lanes precisely, plus committed targets and damage.
 grid=page.evaluate("""()=>{const a=state.arcade;a.wave=5;state.enemies=[];state.shots=[];a.nextWaveAt=state.time;
 state.horde=null;arcadeMode.update();const boss=a.rift.boss;
 boss.y=155;boss.ready=state.time;riftwatch.move(boss,0);const cue=boss.cast;
 if(!cue)return null;state.player.x=W-90;const frozen=cue.x;
 state.time=cue.at;riftwatch.move(boss,0);draw();
 return {slots:cue.lanes,gap:cue.gap,locked:frozen===cue.x,lanes:state.shots.filter(x=>x.rift).map(s=>Math.floor(s.x/W*cue.lanes))};}""")
 assert grid and grid['locked'] and len(grid['lanes'])==grid['slots']-1 and grid['gap'] not in grid['lanes'],grid
 page.evaluate("damage(state.player,99999);for(let i=0;i<300;i++)update(1/60,false);")
 assert page.evaluate("state.mode==='lost'");page.click('#start');assert page.locator('[data-ship="meridian"]').is_visible()
 for ship in ['resolute','meridian','aurelian','colossus']:
  page.click('[data-ship="'+ship+'"]');assert page.evaluate("state.arcade.ship")==ship
  page.click('#menuButton');page.locator('#quitDialog button[value="quit"]').click();page.select_option('#gameMode','rift');page.click('#start')
 page.reload(wait_until='domcontentloaded');page.select_option('#gameMode','arcade');page.click('#start');page.click('[data-ship="reckoning"]')
 assert page.evaluate("state.arcade.theme==='arcade'&&!state.arcade.rift")
 page.reload(wait_until='domcontentloaded');page.select_option('#gameMode','bell');assert page.locator('#slotPlay1').inner_text()=='Launch tour'
 assert not errs,errs
 mobile=b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True);tab=mobile.new_page();tab.goto(url,wait_until='domcontentloaded');tab.select_option('#controlLayout','mobile');tab.select_option('#gameMode','rift');tab.locator('#start').tap();tab.locator('[data-ship="resolute"]').tap();tab.wait_for_function("document.querySelector('#gameShell').dataset.touchActive==='true'")
 assert tab.locator('#mobileJoystick').is_visible() and 'Border Echo' in tab.locator('#mobileEvent').inner_text()
 print('PASS: dropdown; five hulls; keyboard; pause; both bosses; rescue; chains; safe column; scores; retry; classic Arcade; Bell Line menu; touch launch/HUD.');b.close()
