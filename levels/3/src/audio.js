import { distance, actorFloor, floorHeight, FIRE, GRID, shoreDistance, clamp, aboard, drivenVehicle } from './core.js';
import { fireworkCuesBetween } from '../../2/src/fireworks.js';
import { burningFlares, SIGNAL_PERIOD } from './story.js';
import { townNow } from './town-life.js';
import { stopTownAmbience, townStep, updateTownAmbience } from './town-ambience.js';

export class Soundscape {
  constructor() {
    this.ctx = null; this.active = false; this.requested = false; this.volume = .65; this.scares = true;
    this.voices = new Set(); this.hiss = null; this.hissCount = 0; this.nextGrowl = 0; this.nextFootstep = 0;
    this.fireworkVoices=new Set();this.fireworkLaunchCount=0;this.fireworkBurstCount=0;
  }
  async preload() {
    try {
      const response = await fetch('/audio/ghost-alert.mp3');
      if (!response.ok) throw new Error('Missing recording');
      this.hiss = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await response.arrayBuffer());
    } catch { this.missingClip = true; }
  }
  create() {
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -18; limiter.ratio.value = 7;
    this.master.connect(limiter); limiter.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const samples = this.noise.getChannelData(0); let brown = 0;
    for (let i=0;i<samples.length;i++) { brown = (brown + Math.random()*.06-.03)/1.025; samples[i]=brown*3; }
    this.crackle=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const crackle=this.crackle.getChannelData(0);
    for(let i=0;i<crackle.length;i++)crackle[i]=Math.random()*2-1;
    const wind=ctx.createBufferSource(),filter=ctx.createBiquadFilter();wind.buffer=this.noise;wind.loop=true;
    filter.type='lowpass';filter.frequency.value=550;this.wind=ctx.createGain();this.wind.gain.value=.2;
    wind.connect(filter);filter.connect(this.wind);this.wind.connect(this.master);wind.start();
    this.drones=[];
    for(const [hz,gain] of [[43.65,.07],[65.4,.03],[87.6,.02],[138.6,.008]]){
      const osc=ctx.createOscillator(),level=ctx.createGain();osc.frequency.value=hz;level.gain.value=gain;
      osc.connect(level);level.connect(this.master);osc.start();this.drones.push({osc,level,gain});
    }
    const water=ctx.createBufferSource(),waterFilter=ctx.createBiquadFilter();water.buffer=this.noise;water.loop=true;
    waterFilter.type='highpass';waterFilter.frequency.value=380;
    this.water=ctx.createGain();this.water.gain.value=0;water.connect(waterFilter);waterFilter.connect(this.water);this.water.connect(this.master);water.start();
    const electric=ctx.createOscillator();electric.type='triangle';electric.frequency.value=100;
    this.electric=ctx.createGain();this.electric.gain.value=0;electric.connect(this.electric);this.electric.connect(this.master);electric.start();
    this.engineOsc=ctx.createOscillator();this.engineOsc.type='sawtooth';this.engineOsc.frequency.value=45;
    const engineFilter=ctx.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=220;
    this.engine=ctx.createGain();this.engine.gain.value=0;
    this.engineOsc.connect(engineFilter);engineFilter.connect(this.engine);this.engine.connect(this.master);this.engineOsc.start();
  }
  async start() {
    if(!this.ctx)this.create();this.requested=true;await this.ctx.resume();
    if(!this.requested)return;this.active=true;this.master.gain.setTargetAtTime(this.volume*.6,this.ctx.currentTime,.25);
  }
  stopVoices() {
    for(const voice of this.voices){voice.source.stop();voice.disconnect();}this.voices.clear();
    for(const voice of this.fireworkVoices){voice.stop();voice.disconnect();}this.fireworkVoices.clear();
  }
  pause() {
    this.requested=false;this.active=false;this.stopVoices();stopTownAmbience(this);
    if(this.ctx){this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.08);this.engine.gain.setValueAtTime(0,this.ctx.currentTime);}
  }
  configure(settings) {
    this.volume=settings.volume/100;this.scares=settings.scares;
    if(!this.volume)stopTownAmbience(this);
    if(!this.volume||!this.scares)this.stopVoices();
    if(this.ctx)this.master.gain.setTargetAtTime(this.active?this.volume*.6:0,this.ctx.currentTime,.08);
  }
  pan(game,point) {
    const dx=point.x-game.player.x,dz=point.z-game.player.z,d=Math.hypot(dx,dz)||1;
    return clamp((dx*Math.cos(game.player.yaw)-dz*Math.sin(game.player.yaw))/d,-1,1);
  }
  voice(source,gain,pan=0,duration=1) {
    const ctx=this.ctx,amp=ctx.createGain(),panner=ctx.createStereoPanner();
    panner.pan.value=pan;amp.gain.setValueAtTime(.0001,ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),ctx.currentTime+.015);
    amp.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);
    source.connect(amp);amp.connect(panner);panner.connect(this.master);
    const voice={source,disconnect:()=>{source.disconnect();amp.disconnect();panner.disconnect();}};
    source.onended=()=>{voice.disconnect();this.voices.delete(voice);};
    this.voices.add(voice);source.start();source.stop(ctx.currentTime+duration);return voice;
  }
  tone(hz,gain=.08,duration=.5,pan=0,end=hz,type='sine') {
    if(!this.ctx||!this.active)return;
    const osc=this.ctx.createOscillator();osc.type=type;osc.frequency.value=hz;
    osc.frequency.exponentialRampToValueAtTime(end,this.ctx.currentTime+duration);
    this.voice(osc,gain,pan,duration);
  }
  rustle(gain=.1,duration=.25,pan=0,rate=1) {
    if(!this.ctx||!this.active)return;
    const source=this.ctx.createBufferSource();source.buffer=this.noise;source.playbackRate.value=rate;
    this.voice(source,gain,pan,Math.min(duration,3.8/rate));
  }
  alert(game) {
    if(!this.scares)return;
    if(this.hiss){
      const source=this.ctx.createBufferSource();source.buffer=this.hiss;
      this.voice(source,.5,this.pan(game,game.enemy),this.hiss.duration);this.hissCount++;
    }else this.tone(140,.15,1.3,0,45,'sawtooth');
    this.tone(47,.2,1.4);
  }
  fireworkSound(type,game,shell,flare){
    if(!this.ctx||!this.active||this.volume<=0)return;
    const source={x:flare.x+shell.x,z:flare.z+shell.z};
    const gainAt=Math.max(0,1-distance(game.player,source)/(flare.rooftop?1600:220))*(this.scares?1:.4);
    if(!gainAt)return;
    const ctx=this.ctx,now=ctx.currentTime,launch=type==='launch',length=launch?shell.flight:1.5;
    const noise=ctx.createBufferSource(),oscillator=ctx.createOscillator(),filter=ctx.createBiquadFilter();
    const noiseGain=ctx.createGain(),toneGain=ctx.createGain(),pan=ctx.createStereoPanner();
    noise.buffer=this.crackle;filter.type=launch?'bandpass':'highpass';
    filter.frequency.setValueAtTime(launch?1700:800,now);
    filter.frequency.exponentialRampToValueAtTime(launch?3300:2100,now+length);
    pan.pan.value=this.pan(game,source);
    const gain=gainAt*(launch?.07:.42);
    noiseGain.gain.setValueAtTime(.0001,now);
    noiseGain.gain.exponentialRampToValueAtTime(gain,now+(launch?.12:.004));
    noiseGain.gain.exponentialRampToValueAtTime(gain*.08,now+(launch?length*.8:.16));
    if(!launch)for(const offset of [.24,.39,.6,.83]){
      noiseGain.gain.exponentialRampToValueAtTime(gain*.2*(1-offset),now+offset);
      noiseGain.gain.exponentialRampToValueAtTime(.0001,now+offset+.045);
    }
    noiseGain.gain.exponentialRampToValueAtTime(.0001,now+length);
    oscillator.type='sine';oscillator.frequency.setValueAtTime(launch?850:105,now);
    oscillator.frequency.exponentialRampToValueAtTime(launch?2100:32,now+length);
    toneGain.gain.setValueAtTime(.0001,now);
    toneGain.gain.exponentialRampToValueAtTime(gainAt*(launch?.027:.2),now+.012);
    toneGain.gain.exponentialRampToValueAtTime(.0001,now+length);
    noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(pan);
    oscillator.connect(toneGain);toneGain.connect(pan);pan.connect(this.master);
    const voice={stop:()=>{noise.stop();oscillator.stop();},
      disconnect:()=>{for(const node of [noise,oscillator,filter,noiseGain,toneGain,pan])node.disconnect();}};
    this.fireworkVoices.add(voice);
    noise.onended=()=>{voice.disconnect();this.fireworkVoices.delete(voice);};
    noise.start();oscillator.start();noise.stop(now+length);oscillator.stop(now+length);
    if(launch)this.fireworkLaunchCount++;else this.fireworkBurstCount++;
  }
  event(type,game,event) {
    if(!this.active)return;
    if(type==='car-impact'){
      const {strength,pan}=event;
      this.tone(105,.24*strength,.32,pan,32,'triangle');
      this.rustle(.32*strength,.1+.22*strength,pan,.8);
      return;
    }
    if(game?.life){
      if(type==='step')townStep(this,game,townNow(game.life));
      else if(type==='bike-bell'){this.tone(1980,.06,.28);setTimeout(()=>this.active&&this.tone(2460,.05,.24),110);}
      else if(type==='shrine-bell'){this.tone(440,.065,1.8);this.tone(660,.04,1.5);this.tone(880,.02,1.2);}
      else if(type==='photo-snap'){this.rustle(.11,.06,0,2.2);this.tone(1320,.03,.04);}
      else if(type==='fish-cast'){this.rustle(.09,.25,0,1.4);this.tone(360,.03,.14,0,180);}
      else if(type==='fish-bite'){this.tone(620,.05,.14,0,440);}
      else if(['fish-catch','town-discovery'].includes(type)){this.tone(660,.045,.35);this.tone(990,.03,.5);}
      else if(['town-talk','town-shop'].includes(type)){this.tone(540,.02,.14);}
      else if(['bike-enter','bike-exit'].includes(type)){this.rustle(.08,.12,0,1.2);}
      if(!['flashlight','binoculars','car-enter','car-exit','car-brake'].includes(type))return;
    }
    if(type==='echo'){
      this.tone(event.tone,.095,1.25);this.tone(event.tone*2.014,.035,.65);
    }
    else if(type==='photo-snap'){this.rustle(.11,.06,0,2.2);this.tone(1320,.03,.04);}
    else if(type==='first-reply'||type==='tender-moving')this.tone(659,.09,.38);
    else if(type==='landed'){for(const hz of [329.63,493.88,659.25])this.tone(hz,.055,5);}
    else if(type==='race-gate')this.tone(720,.064,.19,0,1080,'triangle');
    else if(type==='radio-ring'){
      const pan=this.pan(game,event.point);
      this.rustle(.18,.9,pan,1.6);this.tone(750,.085,.74,pan,435,'triangle');
    }
    else if(type==='heard')this.tone(172,.047,.62,this.pan(game,game.enemy),91);
    else if(['revealed','spotted'].includes(type))this.alert(game);
    else if(type==='step'){this.rustle(game.player.crouching?.055:game.player.sprinting?.22:.12,.17,0,.8);this.tone(64,.035,.12);}
    else if(type==='flashlight'||type==='binoculars'||type==='optics-collected')this.rustle(.08,.07,0,1.8);
    else if(type==='blackout'||type==='final-blackout'){this.rustle(.28,.35);this.tone(100,.16,1.4,0,28,'triangle');}
    else if(type==='hide'||type==='unhide')this.rustle(.15,.55,0,.6);
    else if(type==='car-enter'){this.rustle(.18,.4);this.tone(80,.08,.6,0,45,'triangle');}
    else if(type==='car-exit'||type==='car-brake')this.rustle(.16,.3,0,.7);
    else if(type==='search-house')this.tone(52,.14,2,0,31,'triangle');
    else if(type==='watch-room-whisper')this.rustle(.13,1.8,this.pan(game,game.enemy),.58);
    else if(type==='celebration')this.rustle(.12,.4,0,1.7);
    else if(type==='key'){this.tone(880,.04,.3);this.tone(1320,.025,.5);}
    else if(type==='locked')this.rustle(.2,.3,0,1.7);
    else if(type==='unlock'){this.rustle(.23,.45,0,1.4);this.tone(170,.05,.22);}
    else if(type==='power'||type==='power-stable'){this.rustle(.4,1.1);this.tone(45,.2,2,0,100,'triangle');}
    else if(type==='fuse-failed'){this.rustle(this.scares?.55:.2,.6,this.pan(game,GRID),1.6);this.tone(90,.12,1,0,24,'sawtooth');}
    else if(type==='document'||type==='workshop-marked')this.rustle(.12,.45,0,1.3);
    else if(['workshop-key','flare-collected','trap-reserve','fuse-collected','holy-water'].includes(type)){this.tone(880,.035,.3);this.rustle(.08,.2);}
    else if(type==='workshop-open')this.rustle(.22,.6,0,.7);
    else if(type==='flare-thrown')this.rustle(.15,.3,0,1.6);
    else if(type==='flare-landed')this.rustle(.12,.2,0,.6);
    else if(type==='moon-water'){this.rustle(.07,1.5,0,.6);this.tone(523.25,.04,2.4);this.tone(783.99,.025,3);}
    else if(type==='house-revealed'){this.tone(659.25,.035,3);this.tone(987.77,.02,3.5);}
    else if(type==='guardian-turned'){this.rustle(.2,.8,0,.4);this.tone(75,.035,.8,0,48,'triangle');}
    else if(type==='guardian-aligned'){this.rustle(.13,.5,0,.5);this.tone(783.99,.04,2);this.tone(1174.66,.018,2.4);}
    else if(['moonstone-revealed','moonstone-collected','moonstone-installed','seal-cleansed'].includes(type)){
      this.tone(523.25,.05,3);this.tone(783.99,.025,3.5);this.rustle(.09,1.6,0,.7);
    }
    else if(type==='cage-set'){this.rustle(.25,1.4,0,.5);this.tone(135,.08,1.2,0,62,'triangle');}
    else if(type==='cage-caught'){
      this.rustle(.35,.8,0,.65);
      if(this.scares){this.alert(game);this.tone(680,.13,2.8,this.pan(game,game.enemy),92,'sawtooth');this.rustle(.3,2,0,.7);}
    }
    else if(type==='lantern-open'){this.rustle(.21,.6,0,.7);this.tone(190,.03,.35);}
    else if(type==='banished'){
      if(this.scares)this.alert(game);
      this.rustle(.2,2.5,0,.8);this.tone(196,.07,4);this.tone(293.66,.04,4.5);
    }
    else if(type==='departed'){this.tone(196,.04,2);this.tone(293.66,.025,2.4);}
    else if(type==='death'){if(this.scares){this.rustle(.65,.8);this.tone(103,.18,1.2,0,38,'sawtooth');}}
    else if(type==='win'){for(const hz of [130.81,196,261.63,329.63])this.tone(hz,.035,3.4);}
  }
  update(game) {
    if(!this.ctx||!this.active)return;
    const now=this.ctx.currentTime,t=game.elapsed;
    const vehicle=game.phase==='playing'&&drivenVehicle(game),launch=aboard(game);
    this.engine.gain.setTargetAtTime(vehicle ? .035+Math.min(24,Math.abs(vehicle.speed))*.006 : 0,now,.12);
    this.engineOsc.frequency.setTargetAtTime(!vehicle?45:launch?36+Math.abs(vehicle.speed)*5:24+vehicle.revs*212,now,.08);
    if(updateTownAmbience(this,game,townNow(game.life)))return;
    const d=Math.hypot(distance(game.player,game.enemy),floorHeight(game)-actorFloor(game.enemy));
    this.wind.gain.setTargetAtTime(game.hiding?.045:.14,now,.4);
    this.water.gain.setTargetAtTime(launch?.08+Math.abs(game.boat.speed)*.013:clamp(1-Math.abs(shoreDistance(game.player.x,game.player.z))/40,0,1)*.12,now,.5);
    this.electric.gain.setTargetAtTime(game.power?.035*(.3+.7*clamp(1-distance(game.player,GRID)/100,0,1)):0,now,1);
    this.drones.forEach(({level,gain},i)=>level.gain.setTargetAtTime(gain*(game.power?.3:1)*(1+Math.sin(t*.07+i)*.15),now,.5));
    if(this.lastGame!==game){this.lastGame=game;this.nextGrowl=0;this.nextFootstep=0;this.nextPorter=0;this.lastHum=-1;this.fireworkTime=t-.05;}
    const searching=game.encounter==='search'&&game.searchRoom&&game.searchRemaining>10;
    if(searching||game.stage==='banish'&&game.operatingLens&&game.lampReplies<2){
      const beat=Math.floor(((searching?t-game.searchStarted:t)%SIGNAL_PERIOD)/.75);
      if(this.lastHum!==beat&&beat<3){
        const hz=[329.63,493.88,392][beat];
        this.tone(hz,.05,beat===2?2.4:.7,searching?this.pan(game,game.enemy):0,hz*.988);
      }
      this.lastHum=beat;
    }
    const porter=game.night.porter;
    if(porter&&t>=this.nextPorter){
      const gain=.16/(1+distance(game.player,porter)*.16);
      this.rustle(gain,.28,this.pan(game,porter),.62);
      this.nextPorter=t+.67;
    }
    for(const flare of burningFlares(game)){
      for(const cue of fireworkCuesBetween(this.fireworkTime-flare.burstAt,t-flare.burstAt)){
        if(t-flare.burstAt-cue.time<=.2)this.fireworkSound(cue.type,game,cue.shell,flare);
      }
    }
    this.fireworkTime=t;
    if(game.ghostTrapped&&!game.banished&&d<80&&t>(this.nextStruggle||0)){
      if(this.scares){this.tone(165,.09*(1-d/80),1.6,this.pan(game,game.enemy),49,'sawtooth');this.rustle(.1*(1-d/80),.65);}
      this.nextStruggle=t+5+Math.random()*4;
    }
    if(game.ghostActive&&!game.power&&t>this.nextGrowl){
      if(d<120){const gain=.15*Math.max(.1,1-d/120);
        this.tone(62,gain,2,this.pan(game,game.enemy),31,'sawtooth');this.rustle(gain,2,this.pan(game,game.enemy),.65);}
      this.nextGrowl=t+(['chase','rush','search'].includes(game.enemy.mode)?3.3:8)+Math.random()*3;
    }
    if(game.ghostActive&&d<45&&t>this.nextFootstep&&game.enemy.speed>0){
      this.rustle(.17*(1-d/45),.23,this.pan(game,game.enemy),.65);
      this.nextFootstep=t+(game.enemy.mode==='rush'?.25:.63);
    }
    if(distance(game.player,FIRE)<35&&t>(this.nextCrackle||0)){
      this.rustle(.12*(1-distance(game.player,FIRE)/35),.2, this.pan(game,FIRE),1.8);this.nextCrackle=t+.4+Math.random()*.7;
    }
  }
}
