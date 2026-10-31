import { test, expect } from '@playwright/test';

async function start(page) {
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.locator('#start').click();
  await page.waitForFunction(() => document.pointerLockElement !== null && window.__hollow.audio.active);
}

test('supplied MP3s decode and actual sightings/sweeps play the hiss, while shrine sweeps and pause do not', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page);
  const decoded = await page.evaluate(() => {
    const sound = window.__hollow.audio;
    return { errors: sound.clipErrors, clips: Object.values(sound.clips).map((buffer) => ({
      duration: buffer.duration,
      peak: buffer.getChannelData(0).reduce((max, value) => Math.max(max, Math.abs(value)), 0),
    })) };
  });
  expect(decoded.errors).toEqual([]); expect(decoded.clips).toHaveLength(2);
  for (const clip of decoded.clips) {
    expect(clip.duration).toBeGreaterThan(1); expect(clip.peak).toBeGreaterThan(0.01);
  }
  await page.evaluate(async () => {
    const { updateGame } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: 0, z: 0, yaw: Math.PI });
    Object.assign(game.enemy, { x: 0, z: -12, mode: 'roam', target: { x: 0, z: -10 }, timer: 50, awareness: 0 });
    game.grace = 0;
    for (let i = 0; i < 32; i++) updateGame(game, {}, 0.025, { obstacles: [], bushes: [] });
    game.grace = 200;
    Object.assign(game.enemy, { x: -180, z: 150, mode: 'roam', route: [] });
  });
  await expect.poll(() => page.evaluate(() => window.__hollow.audio.clipPlayCounts.hiss)).toBe(1);
  expect(await page.evaluate(() => {
    const audio = window.__hollow.audio;
    return audio.clipSources.get('hiss')?.source.buffer === audio.clips.hiss;
  })).toBe(true);
  const protectedSweep = await page.evaluate(async () => {
    const { HUTS, BEACON, BEACON_PERIOD, updateBeacon } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow, hut = HUTS[0];
    Object.assign(game.player, hut);
    game.lastPingAt = -Infinity; game.lastPingCycle = -1;
    game.elapsed = ((Math.atan2(BEACON.z - hut.z, hut.x - BEACON.x) + 2 * Math.PI) % (2 * Math.PI))
      * BEACON_PERIOD / (2 * Math.PI) + BEACON_PERIOD;
    updateBeacon(game);
    return game.events.map((event) => event.type);
  });
  expect(protectedSweep).toContain('beacon-safe');
  await expect(page.locator('#stealth')).toHaveText('SANCTUARY');
  expect(await page.evaluate(() => window.__hollow.audio.clipPlayCounts.hiss)).toBe(1);
  await page.evaluate(async () => {
    const { BEACON, BEACON_PERIOD, updateBeacon } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: 220, z: BEACON.z });
    game.elapsed = BEACON_PERIOD * 3; game.lastPingAt = -Infinity; game.lastPingCycle = -1;
    updateBeacon(game);
  });
  await expect.poll(() => page.evaluate(() => window.__hollow.audio.clipPlayCounts.hiss)).toBe(2);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.__hollow.audio.clipSources.size)).toBe(0);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__hollow.audio.clipPlayCounts.hiss)).toBe(2);
  expect(errors).toEqual([]);
});

test('the flare launches six audible sky bursts with visible stars, pauses cleanly and retains its ground lure', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await start(page);
  await page.evaluate(async () => {
    const { BRIDGES, heightAt } = await import('/levels/2/src/core.js');
    const { game, view } = window.__hollow, bridge = BRIDGES[0];
    const x = bridge.x + bridge.length / 2 + 5, z = bridge.z, y = heightAt(x, z) + 0.2;
    Object.assign(game.player, { x: bridge.x - bridge.length / 2 - 5, z, pitch: 0, yaw: -Math.PI / 2 });
    const eye = heightAt(game.player.x, game.player.z) + 1.7;
    game.player.pitch = Math.atan2(y + 32.3 - eye, x - 3 - game.player.x);
    view.camera.position.set(game.player.x, eye, game.player.z);
    Object.assign(game.enemy, { x: 210, z: 180, mode: 'roam', route: [] });
    game.grace = 200; game.flashlight = false;
    game.flare = { state: 'armed', x, y, z, landsAt: game.elapsed, detonatesAt: game.elapsed + 0.15 };
    document.getElementById('chapter').style.display = 'none';
  });
  await expect.poll(() => page.evaluate(() => window.__hollow.audio.fireworkBurstCount), { timeout: 30000 }).toBe(1);
  await page.waitForFunction(() => window.__hollow.game.elapsed - window.__hollow.game.flare.burstAt > 1.6);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const frame = await page.evaluate(async () => {
    const { game, view, audio } = window.__hollow;
    document.getElementById('pause').style.visibility = 'hidden';
    const show = view.scene.getObjectByName('flare-fireworks');
    const stars = show.getObjectByName('firework-shell-0').getObjectByName('aerial-firework-stars');
    const matrices = JSON.stringify([...stars.instanceMatrix.array]);
    view.animate(1000, game);
    const frozen = matrices === JSON.stringify([...stars.instanceMatrix.array]);
    const images = [new Image(), new Image()];
    images[0].src = view.renderer.domElement.toDataURL();
    show.visible = false; view.composer.render();
    images[1].src = view.renderer.domElement.toDataURL();
    show.visible = true; view.composer.render();
    await Promise.all(images.map((image) => image.decode()));
    const canvas = document.createElement('canvas'); canvas.width = images[0].width; canvas.height = images[0].height;
    const context = canvas.getContext('2d');
    const pixels = images.map((image) => {
      context.drawImage(image, 0, 0);
      return context.getImageData(canvas.width / 2 - 250, canvas.height / 2 - 200, 500, 400).data;
    });
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      if (Math.abs(pixels[0][i] - pixels[1][i]) + Math.abs(pixels[0][i + 1] - pixels[1][i + 1]) > 15) changed++;
    }
    return { frozen, changed, height: stars.position.y,
      lure: game.enemy.rushTarget, landing: { x: game.flare.x, z: game.flare.z },
      hiss: audio.clipPlayCounts.hiss, voices: audio.fireworkVoices.size, clips: audio.clipSources.size,
      elapsed: game.elapsed, launches: audio.fireworkLaunchCount, bursts: audio.fireworkBurstCount };
  });
  expect(frame.frozen).toBe(true); expect(frame.height).toBeGreaterThan(30);
  expect(frame.changed).toBeGreaterThan(100);
  expect(frame.lure).toEqual(frame.landing); expect(frame.hiss).toBe(1);
  expect(frame.voices).toBe(0); expect(frame.clips).toBe(0);
  await page.screenshot({ path: 'test-results/level-2/aerial-fireworks.png' });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__hollow.game.elapsed)).toBe(frame.elapsed);
  expect(await page.evaluate(() => window.__hollow.audio.fireworkBurstCount)).toBe(frame.bursts);
  await page.locator('#pause').evaluate((element) => { element.style.visibility = ''; });
  await page.locator('#resume').click();
  await page.waitForFunction(() => window.__hollow.game.flare.state === 'spent', undefined, { timeout: 45000 });
  expect(await page.evaluate(() => ({
    launches: window.__hollow.audio.fireworkLaunchCount, bursts: window.__hollow.audio.fireworkBurstCount,
    visible: window.__hollow.view.scene.getObjectByName('flare-fireworks').visible,
    saved: JSON.parse(localStorage.getItem('hollow-signal-save-v1')).flare.state,
  }))).toEqual({ launches: 6, bursts: 6, visible: false, saved: 'spent' });
  expect(errors).toEqual([]);
});
