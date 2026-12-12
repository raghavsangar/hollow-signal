import { test, expect } from '@playwright/test';

test('procedural town mix is audible, stops all scheduled sounds on pause or mute, and returns to campaign audio', async ({ page }) => {
  // Use native offline audio: headphones, autoplay permissions and a heavyweight game boot are unnecessary.
  await page.route('**/town-audio-check', route => route.fulfill({ contentType: 'text/html', body: '<title>Town audio check</title>' }));
  await page.goto('/town-audio-check');
  const out = await page.evaluate(async () => {
    const { Soundscape } = await import('/levels/3/src/audio.js');
    const { createGame } = await import('/levels/3/src/core.js');
    const { createTownLife } = await import('/levels/3/src/town-life.js');
    const { TOWN_PLACES } = await import('/levels/3/src/residents.js');
    const Original = window.AudioContext, results = {};
    try {
      for (const mode of ['live', 'pause', 'mute', 'campaign']) {
        const ctx = new OfflineAudioContext(2, 24000, 24000);
        window.AudioContext = function () { return ctx; };
        const oscillator = ctx.createOscillator.bind(ctx); let tones = 0;
        ctx.createOscillator = () => { tones++; return oscillator(); };
        const s = new Soundscape(); s.create(); s.active = true; s.master.gain.value = .6;
        const g = createGame(); g.life = createTownLife({ day: 2, seasonIndex: 1, minuteOfDay: 720, weather: 'rainy' });
        Object.assign(g.player, TOWN_PLACES.station); s.update(g);
        g.life.minuteOfDay = 1080; g.elapsed += .15; const beforeSunset = tones; s.update(g);
        const train = tones - beforeSunset, beforeRepeat = tones; g.elapsed += .15; s.update(g);
        const repeated = tones - beforeRepeat; s.event('step', g);
        if (mode === 'pause') s.pause();
        if (mode === 'mute') s.configure({ volume: 0, scares: true });
        if (mode === 'campaign') { g.life = null; g.power = false; s.update(g); }
        const samples = (await ctx.startRendering()).getChannelData(0);
        let energy = 0;
        for (const n of samples) energy += n * n;
        results[mode] = { rms: Math.sqrt(energy / samples.length), drone: s.drones[0].level.gain.value, train, repeated };
      }
    } finally { window.AudioContext = Original; }
    return results;
  });
  expect(out.live.rms).toBeGreaterThan(.001);
  expect(out.live.drone).toBe(0);
  expect(out.live.train).toBeGreaterThan(0);
  expect(out.live.repeated).toBe(0);
  expect(out.pause.rms).toBeLessThan(.000001);
  expect(out.mute.rms).toBeLessThan(.000001);
  expect(out.campaign.rms).toBeGreaterThan(.001);
  expect(out.campaign.drone).toBeGreaterThan(.02);
});
