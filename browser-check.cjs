const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(path.join(path.dirname(path.dirname(process.execPath)), 'node_modules', 'playwright'));
}
(async () => {
  const browser = await playwright.chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(process.argv.slice(2).find(arg=>arg!=='--smoke') || path.join(__dirname, 'index.html')).href);
    await page.waitForFunction('shipAtlas.complete && shipAtlas.naturalWidth>0');
    await page.waitForFunction('flagshipArt.complete && flagshipArt.naturalWidth>0');
    await page.waitForFunction('borgAtlas.complete && borgAtlas.naturalWidth>0');
    await page.waitForFunction('blockadeArt.complete && blockadeArt.naturalWidth>0');
    await page.waitForFunction('squadronArt.complete && squadronArt.naturalWidth>0');
    await page.waitForFunction('eliteArt.complete && eliteArt.naturalWidth>0 && veteranArt.complete && veteranArt.naturalWidth>0');
    assert.equal(await page.locator('#barrageChargeText').textContent(),'READY');
    await page.bringToFront();
    await page.evaluate(`window.reachFinalDefenders=()=>{
      for(let i=0;nextPatrol() && i<20;i++){
        state.enemies.forEach(e=>e.hull=0);update(0);
        for(let i=0;state.counterattack&&i<30;i++){
          if(state.mode==='story')dismissStory();
          state.time+=state.counterattack.phase==='retreat'?8:3;
          state.enemies.forEach(e=>e.hull=0);update(0);
        }
        if(state.counterattack)throw Error('Counterattack stalled');
        const wave=nextPatrol();if(!wave)break;
        state.distance=wave.at;state.time=Math.max(state.time,state.quietUntil);update(0);
      }
      if(nextPatrol())throw Error('Patrol stalled');
    };`);
    await page.locator('#slotDifficulty1').selectOption('hard');
    await page.locator('#slotPlay1').click();
    assert.equal(await page.locator('#difficulty option[value="q"]').count(),1);
    assert.equal(await page.evaluate('state.difficulty'), 'hard');
    await page.waitForFunction("state.mode==='story'");
    assert.match(await page.locator('#title').textContent(),/out of the nebula/i);
    await page.locator('#start').click();
    assert(await page.locator('#difficulty').isDisabled());
    await page.waitForFunction("state.mode==='playing' && state.time>0", null, { timeout: 5000 });
    await page.keyboard.down('w');
    await page.waitForFunction('state.distance > 0', null, { timeout: 5000 });
    await page.keyboard.up('w');
    const forwardY=await page.evaluate('PY');
    await page.keyboard.down('s');
    await page.waitForFunction(`PY > ${forwardY}+10`,null,{timeout:5000});
    await page.keyboard.up('s');
    assert(await page.evaluate('state.distance > 0'), 'Forward input advances');
    if (process.argv.includes('--smoke')) {
      assert(await page.evaluate(() => !!(mobileControls && controllerSupport && starfighterMode)));
      for (const mode of ['arcade', 'starfighter', 'dogfight']) {
        await page.evaluate(mode => {
          quitToMenu();
          if (mode === 'dogfight') dogfightMode.begin('reckoning');
          else arcadeMode.start('reckoning', mode);
        }, mode);
        await page.waitForFunction("state.mode==='playing' && state.time>0.2", null, { timeout: 5000 });
        assert.equal(await page.evaluate(() => state.arcade?.theme ?? (state.dogfight && 'dogfight')), mode);
        await page.keyboard.press('p');
        assert.equal(await page.evaluate('state.mode'), 'paused');
      }
      assert.deepEqual(errors, []);
      console.log('PASS Edge: campaign movement, both Arcade variants, Battle Arena, pause and runtime scripts.');
      return;
    }
    const trackCount = await page.evaluate('GENERATED_TRACKS.length');
    assert.equal(await page.evaluate('recordedMusic.index'), 0);
    for (let i = 1; i <= trackCount; i++) {
      await page.waitForFunction('!recordedMusic.player.paused && recordedMusic.player.currentTime>0', null, {timeout:10000});
      await page.evaluate("recordedMusic.player.dispatchEvent(new Event('ended'))");
      assert.equal(await page.evaluate('recordedMusic.index'), i % trackCount);
    }
    await page.locator('#musicVolume').evaluate(el=>{el.value='60';el.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await page.evaluate('musicVolume'),0.6);
    assert.equal(await page.locator('#musicLevel').textContent(),'60%');
    await page.locator('#musicVolume').evaluate(el=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await page.evaluate('recordedMusic.player.volume'),0);
    assert.equal(await page.evaluate('soundOn'),true);
    await page.locator('#musicVolume').evaluate(el=>{el.value='25';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await page.locator('#music').click();
    assert.equal(await page.evaluate('musicOn'), false);
    await page.locator('#engine').click();
    assert.equal(await page.evaluate('engineOn'), false);
    await page.locator('#engine').click();
    assert.equal(await page.evaluate('engineOn'), true);
    assert.equal(await page.evaluate('musicVoices.size'), 0);
    assert.equal(await page.evaluate('recordedMusic.player.paused'), true);
    assert.equal(await page.evaluate('soundOn'), true);
    await page.locator('#music').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate('state.mode'), 'paused');
    assert.equal(await page.evaluate('musicVoices.size'), 0);
    await page.locator('#start').click();
    assert.equal(await page.evaluate('state.mode'), 'playing');
    await page.evaluate(`
      state=fresh();state.mode='playing';
      spawn('scout',180);spawn('raider',400);spawn('cruiser',620);
      state.enemies.forEach(e=>{e.y=220;damage(e,5,e.x+15,e.y+20);e.fire=0.2;});
      damage(state.player,15,420,570);
      state.pickups.push({x:220,y:420,amount:25},{x:580,y:420,amount:55});
      draw();
    `);
    await page.waitForTimeout(150);
    await page.evaluate(`state.player.shield=20;state.player.lastHit=state.time;updateAlarm();hud();draw();`);
    assert.match(await page.locator('#status').textContent(), /Shields below 25%/);
    assert.equal(await page.locator('#shield').getAttribute('class'), 'critical');
    await page.locator('#sound').click();
    assert.equal(await page.evaluate('soundOn'), false);
    await page.evaluate(`state.pickups.push({x:state.player.x,y:PY,amount:25});update(0);`);
    assert.equal(await page.evaluate('lowShields()'), false);
    assert.equal(await page.locator('#shield').getAttribute('class'), '');
    await page.evaluate(`state=fresh('hard');state.mode='playing';state.next=1;state.distance=encounters[1].at;update(0);state.horde=null;state.time=difficultyRules().reinforceAfter-5;update(0);`);
    assert.equal(await page.evaluate('state.gate'),null,'No blockade at sector entry');
    assert.match(await page.locator('#threat').textContent(), /Enemies are calling for reinforcements.*distress call goes out \(5s\)/);
    await page.evaluate(`state.time=difficultyRules().reinforceAfter;update(0);`);
    assert.equal(await page.evaluate('state.reinforcements'), 1);
    await page.evaluate(`state=fresh('hard');state.mode='playing';state.next=7;state.distance=encounters[7].at;update(0);reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);`);
    assert.equal(await page.evaluate('state.mode'),'playing','A refit must wait for the barrier breach');
    await page.evaluate(`hitGate(99999,400,gateY());update(0);`);
    assert.equal(await page.evaluate('state.mode'), 'upgrade');
    assert.equal(await page.locator('#choices button:visible').count(), 3);
    assert(await page.locator('#start').isHidden());
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate('state.mode'), 'upgrade', 'Firing key must not accidentally choose a refit');
    const stoppedTime=await page.evaluate('state.time');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate('state.time'), stoppedTime);
    const firstOffer=await page.evaluate('state.offers[2]');
    await page.locator('#choice2').click();
    assert.equal(await page.evaluate('state.mode'), 'playing');
    assert.equal(await page.evaluate('state.upgrades[0]'), firstOffer);
    await page.evaluate(`state.next=11;state.distance=encounters[11].at;state.time=state.quietUntil;update(0);reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);hitGate(99999,400,gateY());update(0);`);
    await page.keyboard.press('1');
    assert.equal(await page.evaluate('state.upgrades.length'), 2);
    assert.equal(await page.evaluate('state.mode'), 'playing');
    assert.notEqual(await page.locator('#build').textContent(), 'No refits installed. Clear a sector to choose one.');
    assert.equal(errors.length, 0, `Browser errors: ${errors.join('; ')}`);
    assert.equal(await page.locator('#distance').getAttribute('max'), await page.evaluate('String(ROUTE)'));
    assert.equal(await page.locator('#sectorProgress').getAttribute('max'),'100');
    const audioMetrics=await page.evaluate(async()=>{
      const offline=new OfflineAudioContext(1,88200,44100),stage=createSoundstage(offline);
      for(const kind of ['playerDisruptor','torpedo','enemyPhaser','targetBeam','lance','hit','enemyShield','enemyHull','explosion','pickup','alarm','enemyBolt','enemyPlasma','enemyCharge','enemyBeam','borgBeam','barrierHit','torpedoImpact'])stage.play(kind);
      stage.setAmbience(true,true);
      stage.scoreBeat(0,true,false,new Set());
      const rendered=await offline.startRendering(),samples=rendered.getChannelData(0);
      let peak=0,energy=0;for(const sample of samples){peak=Math.max(peak,Math.abs(sample));energy+=sample*sample;}
      return{peak,rms:Math.sqrt(energy/samples.length)};
    });
    assert(audioMetrics.peak<1 && audioMetrics.rms>0.001,'Soundstage renders audible, unclipped output');
    await page.evaluate(`
      for(let i=0;i<6;i++)paintSpace(ctx,1000,i*4+1);
      state=fresh();state.mode='paused';state.next=12;state.distance=22000;state.time=4;
      state.player.shield=58;state.player.hull=78;
      spawn('sphere',210);spawn('lancer',480);spawn('cube',650);
      state.enemies.forEach(e=>{e.y=220;damage(e,5,e.x,e.y+30);enemyVolley(e);});
      damage(state.player,5,420,570);updateDisruptor(true);torpedo();state.shots.forEach((s,i)=>s.y=340+i*15);
      state.beams.forEach(b=>{b.fired=true;b.age=b.charge;});
      ui.overlay.hidden=true;hud();draw();
    `);
    await page.locator('#game').screenshot({path:path.join(__dirname,'preview.png')});
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Mobile layout does not overflow');
    await page.evaluate('offerUpgrades();');
    await page.locator('#choice2').click();
    assert.equal(await page.evaluate('state.upgrades.length'), 1);
    assert.equal(errors.length, 0, `Browser errors: ${errors.join('; ')}`);
    await page.evaluate(`paintGate(ctx,{sector:4,hp:60,maxHp:100,flash:0},400,1,true);paintAmbushWarning(ctx,4,10,1);`);
    await page.evaluate(`state=fresh();state.mode='playing';state.unlocks=['barrage'];hud();canvas.focus();`);
    await page.keyboard.press('v');
    await page.waitForFunction("state.barrage?.fired>0 && !state.player.barrageCooldown");
    await page.waitForFunction("!state.barrage && state.player.barrageCooldown>9");
    await page.evaluate(`state=fresh('q');state.mode='playing';state.distance=500;update(0);`);
    assert.equal(await page.evaluate('state.gate'),null);
    await page.evaluate(`state.enemies.forEach(e=>e.hull=0);update(0);`);
    assert.equal(await page.evaluate('state.journey.nextWave'),1);
    await page.keyboard.down('w');
    await page.waitForFunction('state.journey?.nextWave===2',null,{timeout:5000});
    await page.keyboard.up('w');
    assert.equal(await page.evaluate('state.next'),1,'Cruising reaches another patrol, not another sector');
    assert.equal(await page.evaluate('state.gate'),null,'Barrier remains absent after keyboard-driven travel');
    assert.equal(await page.evaluate('state.enemies.length'),await page.evaluate('patrolDeployment(encounters[0].waves[1]).length'));
    await page.evaluate('reachFinalDefenders();');
    const invulnerable=await page.evaluate(`const beforeHP=state.gate.hp;hitGate(99999,400,gateY());state.gate.hp===beforeHP`);
    assert(invulnerable);
    await page.setViewportSize({width:1280,height:1000});
    await page.evaluate(`
      state=fresh();state.mode='playing';state.distance=500;PY=BASE_PY;update(0);
      for(let i=0;i<2;i++){state.enemies.forEach(e=>e.hull=0);update(0);state.distance=nextPatrol().at;state.time=state.quietUntil;update(0);}
      state.enemies.forEach(e=>e.y=220);state.mode='paused';ui.difficulty.value='medium';ui.overlay.hidden=true;hud();draw();
    `);
    assert.equal(await page.evaluate('state.gate'),null);
    assert.match(await page.locator('#threat').textContent(),/Patrol 3\/6/);
    assert.equal(await page.locator('#sectorDistance').textContent(),'35%');
    await page.screenshot({path:path.join(__dirname,'journey-preview.png'),fullPage:true});
    await page.evaluate(`
      state=fresh('hard');state.mode='playing';state.distance=500;PY=BASE_PY;update(0);
      reachFinalDefenders();state.enemies.forEach(e=>e.hull=0);update(0);state.distance=state.gate.at-500;state.mode='paused';
      state.gate.fire=0;state.gate.secondaryFire=0;updateBlockade(0);hud();draw();
    `);
    assert.equal(await page.evaluate('state.gate.maxHp'),1180);
    assert.equal(await page.evaluate("state.shots.filter(s=>s.source==='blockade').length"),14);
    assert.match(await page.locator('#threat').textContent(),/Siege plasma in/);
    await page.locator('#game').screenshot({path:path.join(__dirname,'blockade-preview.png')});
    await page.evaluate(`updateBlockade(1.1);state.shots.forEach(s=>{s.x+=s.vx*0.7;s.y+=s.vy*0.7;});hud();draw();`);
    assert.equal(await page.evaluate("state.shots.filter(s=>s.kind==='siegePlasma').length"),3);
    assert.equal(await page.evaluate('state.gate.heavyCharge'),null);
    assert.equal(errors.length,0,'Blockade charge and heavy plasma render without errors');
    await page.evaluate(`state=fresh('medium');state.mode='playing';state.distance=encounters[4].at;state.next=4;update(0);state.player.hull=0;update(0);requestGameFrame();`);
    assert.equal(await page.evaluate('state.mode'),'dying');
    await page.waitForFunction("state.mode==='lost'",null,{timeout:5000});
    assert.match(await page.locator('#title').textContent(),/Mission failed/);
    assert(await page.locator('#continue').isVisible());
    await page.locator('#continue').click();
    assert.equal(await page.evaluate('state.mode'),'playing');
    assert.equal(await page.evaluate('state.player.hull'),100);
    await page.waitForFunction('state.next===5',null,{timeout:5000});
    assert.equal(errors.length,0);
    console.log('PASS real Edge: long sector journeys, late anchored blockades, progress meters, charged attacks, assets, sound, controls, refits, narrow layout and checkpoint retry; no script errors.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
