import { riverX } from './core.js';

function spatialSound(game, source, range = 120) {
  const dx = source.x - game.player.x, dz = source.z - game.player.z;
  const distance = Math.hypot(dx, dz) || 1;
  return { pan: Math.max(-1, Math.min(1, (dx * Math.cos(game.player.yaw) - dz * Math.sin(game.player.yaw)) / distance)),
    gain: Math.max(0, 1 - distance / range) };
}

export class Soundscape {
  constructor() {
    this.ctx = null;
    this.volume = 0.65;
    this.active = false;
    this.requested = false;
    this.nextWhisper = 0;
    this.nextBeat = 0;
    this.scareEnabled = true;
    this.nextVoice = 0;
    this.voiceCount = 0;
    this.nextGrowl = 0;
    this.growlCount = 0;
    this.flarePopCount = 0;
    this.nextFlareTick = 0;
  }
  async start() {
    if (!this.ctx) this.create();
    this.requested = true;
    await this.ctx.resume();
    if (!this.requested) return;
    this.active = true;
    this.master.gain.setTargetAtTime(this.volume * 0.6, this.ctx.currentTime, 0.6);
  }
  create() {
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16; limiter.knee.value = 16; limiter.ratio.value = 6;
    this.master.connect(limiter); limiter.connect(ctx.destination);
    this.reverb = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, ctx.sampleRate * 3.5, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    this.reverb.buffer = impulse;
    const wet = ctx.createGain(); wet.gain.value = 0.26;
    this.reverb.connect(wet); wet.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < samples.length; i++) {
      brown = (brown + Math.random() * 0.04 - 0.02) / 1.02;
      samples[i] = brown * 3;
    }
    const wind = ctx.createBufferSource(); wind.buffer = this.noise; wind.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.19;
    wind.connect(filter); filter.connect(this.windGain); this.windGain.connect(this.master); wind.start();
    this.drones = [];
    for (const [frequency, gain] of [[43.65, 0.09], [65.41, 0.035], [87.6, 0.028], [130.9, 0.014], [138.59, 0.008]]) {
      const oscillator = ctx.createOscillator(), envelope = ctx.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency; envelope.gain.value = gain;
      oscillator.connect(envelope); envelope.connect(this.master); envelope.connect(this.reverb);
      oscillator.start(); this.drones.push({ oscillator, envelope, base: gain });
    }
    this.tension = ctx.createOscillator(); this.tension.type = 'triangle'; this.tension.frequency.value = 49;
    this.tensionGain = ctx.createGain(); this.tensionGain.gain.value = 0;
    const tensionFilter = ctx.createBiquadFilter(); tensionFilter.frequency.value = 300;
    this.tension.connect(tensionFilter); tensionFilter.connect(this.tensionGain); this.tensionGain.connect(this.master); this.tension.start();
    this.growlGain = ctx.createGain(); this.growlGain.gain.value = 0;
    this.ghostPan = ctx.createStereoPanner();
    const throat = ctx.createBiquadFilter(); throat.type = 'lowpass'; throat.frequency.value = 680; throat.Q.value = 3;
    const tremolo = ctx.createGain(); tremolo.gain.value = 0.72;
    const pulse = ctx.createOscillator(), pulseDepth = ctx.createGain();
    pulse.frequency.value = 5.3; pulseDepth.gain.value = 0.24;
    pulse.connect(pulseDepth); pulseDepth.connect(tremolo.gain); pulse.start();
    for (const frequency of [43.2, 45.7, 86.9]) {
      const source = ctx.createOscillator(); source.type = 'sawtooth'; source.frequency.value = frequency;
      source.connect(throat); source.start();
    }
    throat.connect(tremolo); tremolo.connect(this.growlGain);
    this.growlGain.connect(this.ghostPan); this.ghostPan.connect(this.master); this.ghostPan.connect(this.reverb);
    const water = ctx.createBufferSource(); water.buffer = this.noise; water.loop = true; water.playbackRate.value = 1.7;
    const waterFilter = ctx.createBiquadFilter(); waterFilter.type = 'highpass'; waterFilter.frequency.value = 450;
    this.waterGain = ctx.createGain(); this.waterGain.gain.value = 0;
    water.connect(waterFilter); waterFilter.connect(this.waterGain); this.waterGain.connect(this.master); water.start();
  }
  setVolume(value) {
    this.volume = value;
    if (this.ctx) this.master.gain.setTargetAtTime(this.active ? value * 0.6 : 0, this.ctx.currentTime, 0.1);
  }
  pause() {
    this.requested = false;
    this.active = false;
    if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
  }
  tone(frequency, length, volume, delay = 0, type = 'sine') {
    if (!this.ctx) return;
    const ctx = this.ctx, start = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain); gain.connect(this.master); gain.connect(this.reverb);
    osc.start(start); osc.stop(start + length + 0.05);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }
  rustle(volume, duration = 0.22, frequency = 900, pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, source = ctx.createBufferSource(), gain = ctx.createGain();
    const filter = ctx.createBiquadFilter(), panner = ctx.createStereoPanner();
    source.buffer = this.noise; filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = 0.7;
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    gain.gain.setValueAtTime(0.001, ctx.currentTime); gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    source.connect(filter); filter.connect(gain); gain.connect(panner); panner.connect(this.master); panner.connect(this.reverb);
    source.start(0, Math.random() * 3); source.stop(ctx.currentTime + duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); panner.disconnect(); };
  }
  ghostVoice(game, urgent = false) {
    if (!this.ctx || !this.active) return;
    const ctx = this.ctx, start = ctx.currentTime, duration = urgent ? 2.2 : 3.8;
    const source = ctx.createOscillator(), breath = ctx.createBufferSource();
    const vibrato = ctx.createOscillator(), depth = ctx.createGain();
    const envelope = ctx.createGain(), pan = ctx.createStereoPanner();
    const dx = game.enemy.x - game.player.x, dz = game.enemy.z - game.player.z;
    const distance = Math.hypot(dx, dz) || 1;
    pan.pan.value = Math.max(-1, Math.min(1, (dx * Math.cos(game.player.yaw) - dz * Math.sin(game.player.yaw)) / distance));
    const gain = (urgent ? 0.19 : 0.12) * Math.max(0.12, 1 - distance / 140) * (game.safe ? 0.35 : 1);
    source.type = 'sawtooth';
    const pitch = urgent ? 115 + Math.random() * 65 : 62 + Math.random() * 35;
    source.frequency.setValueAtTime(pitch, start);
    source.frequency.exponentialRampToValueAtTime(pitch * 1.7, start + duration * 0.25);
    source.frequency.exponentialRampToValueAtTime(pitch * 0.42, start + duration);
    vibrato.frequency.value = 5.5 + Math.random() * 3; depth.gain.value = 23;
    vibrato.connect(depth); depth.connect(source.detune);
    breath.buffer = this.noise; breath.playbackRate.value = 0.7;
    const filters = [460, 1100, 2300].map((frequency, i) => {
      const filter = ctx.createBiquadFilter(); filter.type = 'bandpass';
      filter.frequency.value = frequency; filter.Q.value = 5 - i;
      source.connect(filter); breath.connect(filter); filter.connect(envelope); return filter;
    });
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.2);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    envelope.connect(pan); pan.connect(this.master); pan.connect(this.reverb);
    source.start(); breath.start(); vibrato.start();
    source.stop(start + duration); breath.stop(start + duration); vibrato.stop(start + duration);
    source.onended = () => {
      for (const node of [source, breath, vibrato, depth, envelope, pan, ...filters]) node.disconnect();
    };
    this.voiceCount++;
  }
  growl(game) {
    if (!this.ctx || !this.active) return;
    const position = spatialSound(game, game.enemy);
    if (!position.gain) return;
    const ctx = this.ctx, start = ctx.currentTime, duration = 1.5 + Math.random() * 1.2;
    const source = ctx.createOscillator(), breath = ctx.createBufferSource();
    const throat = ctx.createBiquadFilter(), pulse = ctx.createOscillator(), depth = ctx.createGain();
    const envelope = ctx.createGain(), pan = ctx.createStereoPanner();
    source.type = 'sawtooth'; source.frequency.setValueAtTime(55 + Math.random() * 18, start);
    source.frequency.exponentialRampToValueAtTime(32, start + duration);
    pulse.frequency.value = 15 + Math.random() * 5; depth.gain.value = 6;
    pulse.connect(depth); depth.connect(source.frequency);
    breath.buffer = this.noise; breath.playbackRate.value = 0.65;
    throat.type = 'lowpass'; throat.frequency.value = 550; throat.Q.value = 2.5;
    const gain = 0.22 * position.gain * (game.safe ? 0.3 : 1);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.14);
    envelope.gain.exponentialRampToValueAtTime(gain * 0.6, start + duration * 0.6);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    pan.pan.value = position.pan;
    source.connect(throat); breath.connect(throat); throat.connect(envelope);
    envelope.connect(pan); pan.connect(this.master); pan.connect(this.reverb);
    source.start(); breath.start(); pulse.start();
    source.stop(start + duration); breath.stop(start + duration); pulse.stop(start + duration);
    source.onended = () => {
      for (const node of [source, breath, throat, pulse, depth, envelope, pan]) node.disconnect();
    };
    this.growlCount++;
  }
  event(type, game) {
    if (!this.ctx || !this.active) return;
    if (type === 'step') {
      const volume = game.player.crouching ? 0.07 : game.player.sprinting ? 0.35 : 0.19;
      this.rustle(volume, 0.18, 600 + Math.random() * 500, Math.random() * 0.3 - 0.15);
      this.tone(65 + Math.random() * 20, 0.13, volume * 0.2);
    } else if (type === 'relic') {
      [261.63, 392, 523.25, 554.37].forEach((f, i) => this.tone(f, 2.4, 0.085, i * 0.14));
    } else if (type === 'spotted') {
      this.tone(46.25, 2, 0.27, 0, 'triangle'); this.tone(98, 1.8, 0.07, 0.2);
      this.rustle(0.25, 1.3, 1900);
      this.ghostVoice(game, true);
    } else if (type === 'beacon' || type === 'beacon-safe') {
      this.tone(73.42, 3.2, 0.19, 0, 'triangle');
      this.tone(146.83, 2.5, 0.05, 0.15);
      if (type === 'beacon') this.ghostVoice(game, true);
    } else if (type === 'lost' || type === 'endgame') {
      this.ghostVoice(game, type === 'endgame');
    } else if (type === 'death') {
      if (this.scareEnabled) {
        this.rustle(0.8, 0.9, 1800);
        [49, 103.8, 174.6].forEach((f) => this.tone(f, 1.4, 0.16, 0, 'sawtooth'));
      } else this.tone(55, 1.2, 0.12);
    } else if (type === 'win') {
      [130.81, 196, 261.63, 329.63, 392].forEach((f, i) => this.tone(f, 6, 0.07, i * 0.6));
    } else if (type === 'climb' || type === 'shelter') {
      this.tone(196, 2, 0.055); this.tone(293.66, 2, 0.035, 0.3);
    } else if (type === 'flashlight') {
      this.rustle(0.1, 0.07, 2300);
    } else if (type === 'flare-pickup') {
      this.tone(620, 0.12, 0.06); this.rustle(0.13, 0.12, 1700);
    } else if (type === 'flare-fired') {
      this.rustle(0.25, 0.18, 1900); this.tone(210, 0.2, 0.1, 0, 'triangle');
    } else if (type === 'flare-landed') {
      const position = spatialSound(game, game.flare, 35);
      if (position.gain) this.rustle(0.16 * position.gain, 0.16, 750, position.pan);
    } else if (type === 'flare-pop') {
      const position = spatialSound(game, game.flare, 200);
      if (position.gain) {
        this.rustle(0.55 * position.gain, 0.45, 2200, position.pan);
        this.tone(65, 0.7, 0.15 * position.gain, 0, 'triangle');
        this.rustle(0.18 * position.gain, 1.8, 3800, position.pan);
      }
      this.growl(game); this.flarePopCount++;
    } else if (type === 'flare-search') {
      this.growl(game);
    }
  }
  update(game, time) {
    if (!this.ctx || !this.active) return;
    const now = this.ctx.currentTime;
    const activeRun = ['playing', 'climbing', 'lantern'].includes(game.phase);
    const dx = game.enemy.x - game.player.x, dz = game.enemy.z - game.player.z;
    const distance = Math.hypot(dx, dz) || 1;
    this.ghostPan.pan.setTargetAtTime(Math.max(-1, Math.min(1,
      (dx * Math.cos(game.player.yaw) - dz * Math.sin(game.player.yaw)) / distance)), now, 0.08);
    this.growlGain.gain.setTargetAtTime(activeRun && game.endgame
      ? (0.025 + 0.1 * Math.max(0, 1 - distance / 130)) * (game.safe ? 0.28 : 1) : 0, now, 0.6);
    this.waterGain.gain.setTargetAtTime(activeRun
      ? Math.max(0, 1 - Math.abs(game.player.x - riverX(game.player.z)) / 42) * 0.13 : 0, now, 0.5);
    this.tensionGain.gain.setTargetAtTime(game.threat * 0.055, now, 0.4);
    this.windGain.gain.setTargetAtTime(game.safe ? 0.035 : 0.16 + Math.sin(time * 0.12) * 0.04, now, 1);
    this.drones.forEach(({ envelope, base }, i) => envelope.gain.setTargetAtTime(base * (0.8 + Math.sin(time * 0.08 + i) * 0.2) * (game.safe ? 0.4 : 1), now, 0.5));
    if (game.threat > 0.2 && time > this.nextBeat) {
      this.tone(44, 0.16, game.threat * 0.15);
      this.tone(39, 0.14, game.threat * 0.1, 0.16);
      this.nextBeat = time + 1.1 - game.threat * 0.45;
    }
    if (time > this.nextWhisper) {
      const dx = game.enemy.x - game.player.x, dz = game.enemy.z - game.player.z;
      const pan = (dx * Math.cos(game.player.yaw) - dz * Math.sin(game.player.yaw)) / (Math.hypot(dx, dz) || 1);
      this.rustle(game.safe ? 0.03 : 0.09, 2.2, 1200 + Math.random() * 800, pan);
      this.tone(310 + Math.random() * 80, 2.7, 0.014, 0.4);
      this.nextWhisper = time + 11 + Math.random() * 16;
    }
    if (activeRun && time > this.nextVoice) {
      const hunting = ['chase', 'rush', 'search'].includes(game.enemy.mode);
      this.ghostVoice(game, hunting);
      this.nextVoice = time + (hunting ? 2.5 + Math.random() * 2.5 : 8 + Math.random() * 13);
    }
    if (activeRun && time >= this.nextGrowl) {
      this.growl(game);
      const hunting = ['chase', 'rush', 'search'].includes(game.enemy.mode);
      this.nextGrowl = time + (hunting ? 3 + Math.random() * 3 : 5 + Math.random() * 5);
    }
    if (this.flare !== game.flare) { this.flare = game.flare; this.nextFlareTick = 0; }
    if (activeRun && ['armed', 'burning'].includes(game.flare.state) && game.elapsed >= this.nextFlareTick) {
      const position = spatialSound(game, game.flare, game.flare.state === 'armed' ? 35 : 80);
      const burning = game.flare.state === 'burning', urgent = game.flare.detonatesAt - game.elapsed < 3;
      if (position.gain) this.rustle((burning ? 0.14 : 0.07) * position.gain, burning ? 1.1 : 0.07, burning ? 3400 : 2600, position.pan);
      this.nextFlareTick = game.elapsed + (burning ? 0.9 : urgent ? 0.35 : 1);
    }
  }
}
