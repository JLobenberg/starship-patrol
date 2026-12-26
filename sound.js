'use strict';
const GENERATED_TRACKS=['assets/halcyon-veil-a.mp3','assets/halcyon-battle.mp3','assets/halcyon-veil-b.mp3','assets/silent-flank.mp3'];
function createRecordedPlaylist(tracks=GENERATED_TRACKS){
 const player=new Audio();player.preload='auto';player.volume=0.25;
 const playlist={player,index:0,requested:false,failed:false,errors:0,menu:false,
  update(enabled,critical,volume=0.25,menu=false){if(this.menu!==menu){this.menu=menu;player.loop=menu;if(menu&&this.index!==0){this.index=0;player.src=tracks[0];this.requested=false;}}if(!enabled){this.pause();return;}player.volume+=((critical?volume*0.48:volume)-player.volume)*0.08;if(!this.requested&&!this.failed){this.requested=true;player.play().catch(()=>{this.requested=false;});}},
  pause(){player.pause();this.requested=false;}
 };
 player.src=tracks[0];
 player.addEventListener('ended',()=>{playlist.index=playlist.menu?0:(playlist.index+1)%tracks.length;player.src=tracks[playlist.index];if(playlist.requested)player.play().catch(()=>{playlist.requested=false;});});
 player.addEventListener('error',()=>{if(playlist.menu||++playlist.errors>=tracks.length){playlist.failed=true;playlist.pause();return;}playlist.index=(playlist.index+1)%tracks.length;player.src=tracks[playlist.index];});
 return playlist;
}
function createSoundstage(a){
 const master=a.createGain(),limiter=a.createDynamicsCompressor(),effects=a.createGain(),music=a.createGain(),scoreOutput=a.createGain();
 master.gain.value=0.7;limiter.threshold.value=-16;limiter.knee.value=12;limiter.ratio.value=4;
 effects.connect(master);scoreOutput.connect(master);master.connect(limiter);limiter.connect(a.destination);
 function room(input,output,seconds,amount){
  const reverb=a.createConvolver(),buffer=a.createBuffer(2,Math.ceil(a.sampleRate*seconds),a.sampleRate),wet=a.createGain();
  for(let channel=0;channel<2;channel++){const data=buffer.getChannelData(channel);let smooth=0;for(let i=0;i<data.length;i++){smooth=smooth*0.65+(Math.random()*2-1)*0.35;data[i]=smooth*(1-i/data.length)**3;}}
  reverb.buffer=buffer;wet.gain.value=amount;input.connect(output);input.connect(reverb);reverb.connect(wet);wet.connect(output);
 }
 room(music,scoreOutput,2.8,0.34);
 const effectSend=a.createGain();room(effectSend,effects,0.75,0.12);
 const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=noise.getChannelData(0);
 let brown=0;for(let i=0;i<data.length;i++){brown=(brown+(Math.random()*2-1)*0.05)/1.025;data[i]=brown*3;}
 const brightNoise=a.createBuffer(1,a.sampleRate,a.sampleRate),brightData=brightNoise.getChannelData(0);for(let i=0;i<brightData.length;i++)brightData[i]=Math.random()*2-1;
 const engine=a.createGain();engine.gain.value=0;engine.connect(master);
 for(const frequency of[38,57]){const o=a.createOscillator(),g=a.createGain();o.frequency.value=frequency;g.gain.value=0.06;o.connect(g);g.connect(engine);o.start();}
 const engineNoise=a.createBufferSource(),engineFilter=a.createBiquadFilter(),noiseLevel=a.createGain();engineNoise.buffer=noise;engineNoise.loop=true;engineFilter.type='lowpass';engineFilter.frequency.value=160;noiseLevel.gain.value=0.18;engineNoise.connect(engineFilter);engineFilter.connect(noiseLevel);noiseLevel.connect(engine);engineNoise.start();
 function envelope(destination,duration,volume,delay=0,attack=0.02){const g=a.createGain(),t=a.currentTime+delay;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(volume,t+attack);g.gain.exponentialRampToValueAtTime(0.0001,t+duration);g.connect(destination);return[g,t];}
 function sweep(from,to,duration,volume,type='sine',delay=0){const[g,t]=envelope(effectSend,duration,volume,delay),o=a.createOscillator(),filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2200;o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);o.connect(filter);filter.connect(g);o.start(t);o.stop(t+duration);o.onended=()=>{o.disconnect();filter.disconnect();g.disconnect();};}
 function hiss(frequency,duration,volume,delay=0){const[g,t]=envelope(effectSend,duration,volume,delay),source=a.createBufferSource(),filter=a.createBiquadFilter();source.buffer=frequency>1000?brightNoise:noise;filter.type='bandpass';filter.frequency.value=frequency*(0.97+Math.random()*0.06);filter.Q.value=0.7;source.connect(filter);filter.connect(g);source.start(t);source.stop(t+duration);source.onended=()=>{source.disconnect();filter.disconnect();g.disconnect();};}
 // Integrate the frequency curve so fast laser sweeps stay phase-continuous.
 const tau=2*Math.PI;
 function glide(t,from,to,bend){
  return tau*(to*t+(from-to)*bend*(1-Math.exp(-t/bend)));
 }
 function laser(duration,from,to,bend,edge){
  return {duration,sample(t,noise){
   const phase=glide(t,from,to,bend);
   const attack=Math.min(1,t/0.0016);
   const decay=Math.exp(-3.8*t/duration);
   const core=Math.sin(phase+edge*decay*Math.sin(phase*1.47));
   const sheen=Math.sin(phase*1.016+0.42*Math.sin(tau*41*t));
   const snap=(0.15*noise+0.12*Math.sin(phase*2.03))*Math.exp(-120*t);
   return attack*(decay*(0.59*core+0.24*sheen)+snap);
  }};
 }
 function beamVoice(duration,frequency,flutter,depth){
  return {duration,sample(t,noise){
   const phase=glide(t,frequency*1.9,frequency,0.018)+depth*Math.sin(tau*flutter*t);
   const energy=Math.min(1,t/0.005,(duration-t)/0.055);
   const body=0.48*Math.sin(phase)+0.2*Math.sin(1.505*phase)+0.09*Math.sin(2.02*phase);
   return energy*(body*(0.84+0.16*Math.cos(tau*flutter*0.5*t))+0.065*noise);
  }};
 }
 function energyPulse(from,to,duration,volume,rate=90,brightness=2100){
  const[g,t]=envelope(effectSend,duration,volume),carrier=a.createOscillator(),mod=a.createOscillator(),depth=a.createGain(),filter=a.createBiquadFilter();
  const variation=0.98+Math.random()*0.04;carrier.frequency.setValueAtTime(from*variation,t);carrier.frequency.exponentialRampToValueAtTime(to*variation,t+duration);
  mod.frequency.setValueAtTime(rate,t);mod.frequency.exponentialRampToValueAtTime(rate*0.4,t+duration);depth.gain.setValueAtTime(from*0.18,t);depth.gain.exponentialRampToValueAtTime(6,t+duration);mod.connect(depth);depth.connect(carrier.frequency);
  filter.type='bandpass';filter.frequency.setValueAtTime(brightness,t);filter.frequency.exponentialRampToValueAtTime(brightness*0.5,t+duration);filter.Q.value=0.8;carrier.connect(filter);filter.connect(g);carrier.start(t);mod.start(t);carrier.stop(t+duration);mod.stop(t+duration);
  carrier.onended=()=>{carrier.disconnect();mod.disconnect();depth.disconnect();filter.disconnect();g.disconnect();};
 }
 // A struck spring separates high frequencies from low ones. Return trips add a softer chirp.
 function springChirp(t,high,low,dispersion){
  if(t<0)return 0;
  const phase=2*Math.PI*(low*t+(high-low)*dispersion*t/(dispersion+t));
  return Math.min(1,t/0.004)*Math.exp(-t*29)*Math.sin(phase);
 }
 // Low, diffuse pressure wave with a second resonance as the shield settles.
 function shieldImpact(){
  const smoothing=1-Math.exp(-tau*650/a.sampleRate);
  let low=0,filtered=0;
  return {duration:0.36,sample(t,noise){
   low+=smoothing*(noise-low);
   filtered+=smoothing*(low-filtered);
   const phase=glide(t,315,112,0.049);
   const body=0.46*Math.sin(phase)+0.21*Math.sin(phase*1.53+0.55*Math.sin(tau*18*t));
   const ripple=0.78+0.22*Math.cos(tau*12*t);
   return Math.min(1,t/0.008)*Math.exp(-t*10.5)*(body*ripple+2.5*filtered);
  }};
 }
 function hullImpact(){
  // A brief compression thud and dull crunch, with no sustained metal resonance.
  const smoothing=1-Math.exp(-tau*850/a.sampleRate);
  let low=0,filtered=0;
  return {duration:0.21,sample(t,noise){
   low+=smoothing*(noise-low);
   filtered+=smoothing*(low-filtered);
   const body=0.52*Math.sin(glide(t,162,58,0.024))*Math.exp(-t*24);
   const crunch=filtered*(1.65*Math.exp(-t*20)+1.3*Math.exp(-t*80));
   return Math.min(1,t/0.003)*(body+crunch);
  }};
 }
 function metalImpact(duration,base){
  const modes=[1,1.67,2.83,4.31];
  return {duration,sample(t,noise){
   const age=t/duration;
   const phase=tau*base*t;
   let ring=0;
   for(let i=0;i<modes.length;i++){
    ring+=Math.sin(phase*modes[i]+0.55*Math.sin(tau*34*t))*Math.exp(-(4+i)*age)/(i+2);
   }
   const crack=0.55*noise*Math.exp(-age*18);
   return Math.min(1,t/0.0015)*(0.63*ring+crack);
  }};
 }
 const weaponVoices={
  // Short, pitched sweeps leave space between bolts in a 75 ms burst.
  disruptor:laser(0.118,3150,710,0.013,0.48),
  hostile:laser(0.145,1950,480,0.024,0.83),
  turret:laser(0.235,2400,365,0.038,0.92),
  arc:laser(0.165,3850,1030,0.021,0.24),
  plasma:laser(0.34,1460,375,0.075,1.3),
  charge:{duration:0.48,sample(t){
   const phase=glide(t,410,1750,0.36);
   return Math.min(1,t/0.035,(0.48-t)/0.065)*(0.3+t)*(Math.sin(phase)+0.2*Math.sin(phase*1.51));
  }},
  photonBody:{duration:0.32,sample(t){
   // Let the laser transient lead, then fill in the low end and speaker-friendly harmonics.
   const phase=glide(t,176,72,0.055);
   const contour=Math.min(1,t/0.014)*Math.exp(-t*11);
   return contour*(0.66*Math.sin(phase)+0.32*Math.sin(2*phase)+0.14*Math.sin(3*phase));
  }},
  photon:{duration:0.45,sample(t,noise){
   const click=springChirp(t,1950,680,0.013)*0.24;
   const phase=2*Math.PI*(42*t+118*0.056*(1-Math.exp(-t/0.056)));
   const thrust=Math.min(1,t/0.012)*Math.exp(-t*9.2);
   const body=0.58*Math.sin(phase)+0.16*Math.sin(phase*2.05);
   return click+thrust*body+0.26*Math.min(1,t/0.0025)*Math.exp(-t*68)*noise;
  }},
  lanceEdge:laser(0.31,2850,520,0.047,0.58),
  beam:beamVoice(0.22,860,49,0.64),
  borg:beamVoice(0.24,545,81,1.48),
  shield:shieldImpact(),
  hull:hullImpact(),
  barrier:metalImpact(0.26,425)
 };
 const phaserGain=10**(-6/20);
 const photonRate=0.5; // One octave below the player disruptor.
 function playPhotonLaunch(volume){
  playWeaponVoice('disruptor',volume,photonRate);
  playWeaponVoice('photonBody',volume*0.72,1,0.006);
 }
 const weaponClips=new Map();
 // Local script data keeps the sample available when index.html opens from disk.
 const bytes=atob(ARRAY_PCM);
 const arrayClip=a.createBuffer(1,bytes.length/2,48000);
 const samples=arrayClip.getChannelData(0);
 for(let i=0;i<samples.length;i++){
  const value=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8);
  samples[i]=(value>=32768?value-65536:value)/32768;
 }
 weaponClips.set('phaserArray',arrayClip);
 // Crossfade two copies to extend the same pitched tone through the full discharge.
 const forwardClip=a.createBuffer(1,Math.round(48000*FORWARD_DURATION),48000);
 const forwardSamples=forwardClip.getChannelData(0);
 const offset=forwardSamples.length-samples.length;
 const overlap=samples.length-offset;
 for(let i=0;i<forwardSamples.length;i++){
  const mix=Math.max(0,Math.min(1,(i-offset)/overlap));
  forwardSamples[i]=(samples[i]||0)*Math.cos(mix*Math.PI/2)+(samples[i-offset]||0)*Math.sin(mix*Math.PI/2);
 }
 weaponClips.set('phaserForward',forwardClip);
 // Merge simultaneous enemy volleys without masking the player's trigger.
 const lastVoice=new Map();
 const spacing={hostile:0.036,turret:0.042,arc:0.035,beam:0.035,borg:0.035,plasma:0.05,charge:0.09};
 function playWeaponVoice(kind,volume,rate=1,delay=0){
  if(spacing[kind]){
   const when=a.currentTime+delay;
   if(when-(lastVoice.get(kind)??-Infinity)<spacing[kind])return;
   lastVoice.set(kind,when);
  }
  let buffer=weaponClips.get(kind);
  if(!buffer){
   const {duration,sample}=weaponVoices[kind];
   buffer=a.createBuffer(1,Math.ceil(duration*a.sampleRate),a.sampleRate);
   const data=buffer.getChannelData(0);
   let noise=0;
   for(let i=0;i<data.length;i++){
    const t=i/a.sampleRate;
    noise=noise*0.36+(Math.random()*2-1)*0.64;
    const fade=Math.min(1,(duration-t)/0.012);
    const value=sample(t,noise);
    data[i]=(kind==='photon'?value:Math.tanh(value))*fade;
   }
   weaponClips.set(kind,buffer);
  }
  const source=a.createBufferSource(),gain=a.createGain();
  source.buffer=buffer;
  source.playbackRate.value=rate*(kind.startsWith('phaser')||kind==='shieldAlert'?1:0.975+Math.random()*0.05);
  gain.gain.value=volume;
  source.connect(gain);gain.connect(effectSend);
  source.start(a.currentTime+delay);
  source.onended=()=>{source.disconnect();gain.disconnect();};
 }
 // Restrained harmonic spectra suggest bowed strings and mellow brass.
 const stringWave=a.createPeriodicWave(new Float32Array(8),new Float32Array([0,1,0.28,0.13,0.07,0.035,0.015,0.008]));
 const hornWave=a.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,0.42,0.2,0.06,0.018,0.005]));
 function instrument(midi,duration,volume,timbre,pan,registry){
  const now=a.currentTime,g=a.createGain(),filter=a.createBiquadFilter(),panner=a.createStereoPanner();
  const attack=timbre==='pad'?0.8:timbre==='horn'?0.16:0.04;
  g.gain.setValueAtTime(0.0001,now);g.gain.linearRampToValueAtTime(volume,now+attack);g.gain.setValueAtTime(volume*0.7,now+duration*0.65);g.gain.exponentialRampToValueAtTime(0.0001,now+duration);
  filter.type='lowpass';filter.frequency.value=timbre==='pad'?1100:timbre==='horn'?1600:600;panner.pan.value=pan;g.connect(filter);filter.connect(panner);panner.connect(music);
  const count=timbre==='bass'?1:2;let remaining=count;
  for(let i=0;i<count;i++){const o=a.createOscillator();if(timbre==='bass')o.type='sine';else o.setPeriodicWave(timbre==='horn'?hornWave:stringWave);o.frequency.value=440*2**((midi-69)/12);o.detune.value=count===1?0:i===0?-5:5;o.connect(g);registry.add(o);o.start(now);o.stop(now+duration);o.onended=()=>{registry.delete(o);o.disconnect();if(--remaining===0){g.disconnect();filter.disconnect();panner.disconnect();}};}
 }
 const harmony=[[50,57,62,65,69],[46,53,58,62,65],[53,60,65,69,72],[48,55,60,64,67],[43,50,55,58,62],[46,53,58,62,69],[48,55,60,65,67],[45,52,57,61,64]];
 const themes=[[69,0,72,74,0,77,76,0],[65,0,69,72,0,74,69,0],[72,0,76,77,0,81,79,0],[67,0,72,76,0,74,72,0],[62,0,65,69,0,70,69,0],[65,0,69,74,0,77,74,0],[67,0,72,77,0,76,72,0],[64,0,69,73,0,76,73,0]];
 // A continuous pitch contour and a moving harmonic layer give the alerts
 // a siren-like swell. Integrate pitch to keep the waveform smooth throughout the rise.
 const alarmGain=10**(-9/20);
 function bridgeSiren(incoming){
  const perfectFifth=2**(7/12);
  const period=incoming?5/6:1.12;
  const length=incoming?0.68:1.12;
  const clip=a.createBuffer(1,Math.round(period*a.sampleRate),a.sampleRate);
  const values=clip.getChannelData(0);
  let phase=0;
  for(let i=0;i<values.length;i++){
   const t=i/a.sampleRate;
   const u=t/length;
   if(u>=1)break;
   // Curved sawtooth: accelerate upward, then reset during the silent gap.
   const arc=u*(0.45+0.55*u);
   const pitch=perfectFifth*(incoming?345+410*arc:232+174*arc);
   phase+=tau*pitch/a.sampleRate;
   const flutter=Math.sin(tau*(incoming?14:8)*t);
   const carrier=phase+0.13*flutter;
   // Bring out the upper partials throughout the sweep, even at its lowest point.
   const body=0.26*Math.sin(carrier)+0.075*Math.sin(phase*1.008);
   const mids=0.27*Math.sin(2*carrier+0.32*flutter)+0.235*Math.sin(3*phase);
   const edge=0.175*Math.sin(4*carrier)+0.135*Math.sin(5*phase+0.4*flutter)
             +0.093*Math.sin(7*carrier)+0.044*Math.sin(9*phase);
   const attack=Math.min(1,t/(incoming?0.065:0.12));
   const release=Math.min(1,(length-t)/0.025);
   const envelope=Math.sin(attack*Math.PI/2)*Math.sin(release*Math.PI/2);
   values[i]=alarmGain*envelope*(0.77+0.23*arc)*(body+mids+edge*(0.78+0.22*arc));
  }
  return clip;
 }
 weaponClips.set('shieldAlert',bridgeSiren(false));
 let incomingClip,ambushSiren=null;
 function setAmbushSiren(active){
  const now=a.currentTime;
  if(active&&!ambushSiren){
   incomingClip??=bridgeSiren(true);
   const voice=a.createBufferSource(),level=a.createGain();
   voice.buffer=incomingClip;voice.loop=true;level.gain.value=0.115;
   voice.connect(level);level.connect(effects);
   voice.onended=()=>{voice.disconnect();level.disconnect();};
   voice.start(now);
   ambushSiren={voice,level};
  }else if(!active&&ambushSiren){
   const {voice,level}=ambushSiren;
   level.gain.setValueAtTime(level.gain.value,now);
   level.gain.linearRampToValueAtTime(0,now+0.035);
   voice.stop(now+0.035);ambushSiren=null;
  }
 }
 return{setAmbushSiren,setMusicVolume(volume){music.gain.setTargetAtTime(Math.max(0,Math.min(1,volume))/0.25,a.currentTime,0.03);},setAmbience(active,thrust=false){engine.gain.setTargetAtTime(active?(thrust?0.5:0.24):0,a.currentTime,0.2);},setMuted(muted){master.gain.setTargetAtTime(muted?0:0.7,a.currentTime,0.025);},stopScore(){scoreOutput.gain.setTargetAtTime(0,a.currentTime,0.025);},
 scoreBeat(beat,combat,critical,registry){
  scoreOutput.gain.setTargetAtTime(critical?0.48:0.9,a.currentTime,0.15);
  const phrase=Math.floor(beat/16)%8,step=beat%16,chord=harmony[phrase];
  if(step===0){chord.slice(1).forEach((note,i)=>instrument(note,7.2,0.013,'pad',(i-1.5)*0.35,registry));instrument(chord[0]-12,5.7,0.045,'bass',0,registry);}
  const note=themes[phrase][Math.floor(step/2)];if(step%2===0&&note)instrument(note,1.55,combat?0.035:0.028,'horn',0.12,registry);
  if(combat&&step%4===0)instrument(chord[0],1.15,0.025,'bass',-0.1,registry);
 },play(kind){
  // Group simultaneous banks into a single cue to keep dense volleys legible.
  // Original space-opera sound set: short resonant laser chirps, heavy cannon reports and ion crackle.
  if(kind==='starLaser'||kind==='imperialLaser'){sweep(kind==='starLaser'?1720:1140,190,.17,.16,'triangle');sweep(620,100,.12,.07,'square',.012);hiss(1800,.08,.05);}
  if(kind==='turbolaser'){sweep(820,66,.30,.19,'sawtooth');sweep(280,48,.32,.12,'triangle');hiss(700,.19,.11);}
  if(kind==='ionCannon'){energyPulse(950,190,.28,.15,48);hiss(2600,.24,.07);}
  if(kind==='protonLaunch'){sweep(260,50,.38,.17,'triangle');hiss(1140,.35,.11);sweep(970,320,.25,.06,'sine');}
  if(kind==='dualBeam'){playWeaponVoice('phaserForward',phaserGain*.11);playWeaponVoice('phaserForward',phaserGain*.09,1.035,.018);}
  if(kind==='adaptive')playWeaponVoice('phaserArray',phaserGain*.14,1.24);
  if(kind==='heavyBeam'){playWeaponVoice('phaserForward',phaserGain*.2,.77);sweep(155,54,.4,.06);}
  if(kind==='dualPulse'||kind==='quadPulse'){
   playWeaponVoice('phaserArray',phaserGain*.13,2.25);
   if(kind==='quadPulse')playWeaponVoice('phaserArray',phaserGain*.12,1.85,.075);
  }
  if(kind==='salvo')playPhotonLaunch(.155);
  if(kind==='heavyQuantum'){playWeaponVoice('photon',.34,.65);energyPulse(880,120,.64,.1,45);sweep(154,38,.6,.1);}
  if(kind==='transphasic'){playWeaponVoice('photon',.27,.88);energyPulse(1150,245,.82,.105,21);}
  if(kind==='tricobalt'){playWeaponVoice('photon',.29,.55);sweep(230,73,.62,.095);}
  if(kind==='tricobaltHit'){hiss(320,.92,.23);sweep(115,28,.94,.22);}
  if(kind==='tractor')energyPulse(171,164,.48,.06,7);
  if(kind==='armor')playWeaponVoice('hull',.14,.72);
  if(kind==='harmonics'||kind==='reinforce'){playWeaponVoice('shield',.15,.86);sweep(148,kind==='reinforce'?625:990,.6,.09);}
  if(kind==='playerDisruptor')playWeaponVoice('disruptor',0.245);
  if(kind==='enemyBolt')playWeaponVoice('hostile',0.145);
  if(kind==='turretShell')playWeaponVoice('turret',0.18);
  if(kind==='enemyPhaser')playWeaponVoice('arc',phaserGain*0.135);
  if(kind==='enemyPlasma')playWeaponVoice('plasma',0.17);
  // Original nonmusical bridge/weapon cues, routed through the ordinary FX bus.
  if(kind==='riftTransport'){hiss(1700,.26,.048);sweep(410,1560,.25,.085);sweep(1470,1660,.13,.045,'sine',.16);}
  if(kind==='riftWarn'){sweep(490,360,.15,.065,'triangle');sweep(490,360,.15,.055,'triangle',.22);}
  if(kind==='riftGrid'){hiss(650,.31,.085);sweep(162,43,.37,.12,'sawtooth');}
  if(kind==='riftCloak'){hiss(1200,.25,.075);sweep(735,110,.37,.08,'triangle');}
  if(kind==='enemyCharge')playWeaponVoice('charge',0.095);
  if(kind==='enemyBeam')playWeaponVoice('beam',phaserGain*0.13);
  if(kind==='borgBeam')playWeaponVoice('borg',phaserGain*0.165);
  if(kind==='borgPlasma'){
   playWeaponVoice('plasma',0.175,0.81);
   playWeaponVoice('borg',0.085,1.17,0.025);
  }
  if(kind==='torpedo')playPhotonLaunch(0.245);
  if(kind==='torpedoImpact'){hiss(280,0.6,0.25);sweep(95,27,0.5,0.2);}
  if(kind==='quantum'){playWeaponVoice('photon',0.39,0.78);energyPulse(850,180,0.5,0.095,52,2300);}
  if(kind==='hit')playWeaponVoice('shield',0.235,0.9);
  if(kind==='playerHull')playWeaponVoice('hull',0.235,0.88);
  if(kind==='enemyShield')playWeaponVoice('shield',0.125,1.12);
  if(kind==='enemyHull')playWeaponVoice('hull',0.145);
  if(kind==='barrierHit')playWeaponVoice('barrier',0.155);
  if(kind==='spread')playWeaponVoice('phaserArray',phaserGain*0.15,1.28);
  if(kind==='lance'){
   playWeaponVoice('phaserArray',phaserGain*0.17,0.34/0.23);
   playWeaponVoice('lanceEdge',phaserGain*0.14,0.92);
  }
  if(kind==='phaserForward')playWeaponVoice('phaserForward',phaserGain*0.17);
  if(kind==='phaserArray')playWeaponVoice('phaserArray',phaserGain*0.19);
  if(kind==='targetBeam')playWeaponVoice('phaserArray',phaserGain*0.115,1.14);
  if(kind==='barrage')playWeaponVoice('phaserArray',phaserGain*0.125,0.34/0.23);
  if(kind==='ultimateCharge')playWeaponVoice('charge',0.19,1.37);
  if(kind==='ultimateSalvo'){
   playPhotonLaunch(0.19);
   playWeaponVoice('disruptor',0.16,1.08);
  }
  if(kind==='ultimateBeam')playWeaponVoice('disruptor',phaserGain*0.155,1.18);
  if(kind==='breach'){hiss(400,1,0.25);sweep(115,30,0.7,0.16);sweep(880,440,0.6,0.03);}
  if(kind==='refitInstall'){sweep(180,330,0.3,0.035);sweep(495,660,0.5,0.04,'sine',0.15);}
  if(kind==='explosion'){hiss(230,1.6,0.6);hiss(950,0.6,0.18);sweep(65,22,1.3,0.24);hiss(400,0.9,0.12,0.15);}
  // Comm alert: a soft two-note rising chirp, brief enough not to grate when messages come often.
  if(kind==='comm'){sweep(1180,1480,0.1,0.042);sweep(1580,1980,0.13,0.038,'sine',0.11);}
  if(kind==='primaryOnline'){
   sweep(240,480,0.18,0.046,'triangle');
   sweep(720,720,0.22,0.05,'sine',0.105);
   sweep(960,960,0.36,0.042,'sine',0.2);
  }
  if(kind==='pickup'){sweep(330,495,0.6,0.05);sweep(495,660,0.7,0.035,'sine',0.15);}
  if(kind==='alarm')playWeaponVoice('shieldAlert',ambushSiren?0.085:0.12);
 }};
}

const dialogueClipDurations={
 'obsidian-armada':15.54,
 'bajork':21.52,
 'bajork-intro':6.28,
 'bajork-leaves':5.52,
 'bajork-reminder':4.72,
 'bajork-return':15.16,
 'chapter-1':16.58,
 'core':14.30,
 'core-allies':11.10,
 'davis-arrival':15.28,
 'davis-exit':7.44,
 'defeat-anvil':5.58,
 'defeat-echo':1.62,
 'defeat-flock':4.88,
 'defeat-gazar':7.54,
 'defeat-magpie':4.96,
 'defeat-needle':5.14,
 'defeat-rook':4.12,
 'entry-1':19.64,
 'entry-13':16.42,
 'entry-17':11.46,
 'entry-19':12.98,
 'entry-2':11.56,
 'entry-21':13.68,
 'entry-5':12.28,
 'entry-6':13.74,
 'entry-9':14.64,
 'extract':16.10,
 'forward-test':7.88,
 'gazar-hail':14.94,
 'mini-anvil':10.30,
 'mini-echo':11.08,
 'mini-flock':10.54,
 'mini-magpie':9.28,
 'mini-needle':16.02,
 'mini-rook':10.86,
 'mission-start':5.30,
 'opening-hail':18.04,
 'rebuild-bolt':3.42,
 'rebuild-calibrated':13.00,
 'rebuild-evade':4.12,
 'rebuild-hull':16.78,
 'rebuild-retrofit':3.68,
 'rebuild-shields':9.74,
 'rebuild-shields-full':9.96,
 'rebuild-torpedoes':6.50,
 'rebuild-twin':14.52,
 'relay':10.32,
 'sable':11.78,
 'sable-return':12.12,
 'taunt-16':4.02,
 'taunt-20':2.96,
 'taunt-24':4.26,
 'taunt-8':4.54,
 'venn':11.62,
 'warden-1':5.48,
 'warden-10':5.18,
 'warden-11':6.36,
 'warden-13':5.02,
 'warden-14':6.00,
 'warden-15':5.90,
 'warden-17':6.50,
 'warden-18':6.00,
 'warden-19':6.54,
 'warden-2':5.48,
 'warden-21':6.12,
 'warden-22':6.42,
 'warden-23':5.48,
 'warden-3':5.00,
 'warden-5':6.14,
 'warden-6':5.38,
 'warden-7':5.72,
 'warden-9':6.22,
 'weapon-barrage':12.54,
 'weapon-lance':11.50,
 'weapon-overload':12.54,
 'weapon-quantum':11.50,
 'weapon-spread':11.26,
 'weapon-target':10.74,
 'weapon-torpedo':14.00,
};

function createDialoguePlayer(){
 const clip=new Audio();
 clip.volume=0.82;
 const pilotId="entry-1",pilotDuration=30.768;
 const legacySource=id=>"assets/dialogue/"+id+".wav?v=voice-cast-1";
 let active=false;
 return {
  get speaking(){return active&&!clip.paused&&!clip.ended;},
  play(id){
   if(!Object.hasOwn(dialogueClipDurations,id))return 0;
   clip.pause();
   clip.onerror=null;
   if(id===pilotId){
    clip.onerror=()=>{clip.onerror=null;if(active){clip.src=legacySource(id);clip.play().catch(()=>{});}};
    clip.src='assets/dialogue/entry-1-pilot.mp3?v=voice-pilot-1';
   }else clip.src=legacySource(id);
   active=true;
   clip.play().catch(()=>{});
   return id===pilotId?pilotDuration:dialogueClipDurations[id];
  },
  stop(){active=false;clip.pause();},
  pause(){clip.pause();},
  resume(){
   if(active&&!clip.ended)clip.play().catch(()=>{});
  }
 };
}
