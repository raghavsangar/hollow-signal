import { test, expect } from '@playwright/test';

test('the mapped old hut has a readable inner message and its doorway leads to the relocated flare', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(async () => {
    const { OLD_HUT } = await import('/levels/2/src/core.js'), { game } = window.__hollow;
    Object.assign(game.player, { x: OLD_HUT.x, z: OLD_HUT.z + 7, yaw: 0, pitch: 0.04 });
    Object.assign(game.enemy, { x: 220, z: 180, mode: 'roam', route: [] });
    game.grace = 200;
    document.getElementById('chapter').style.display = 'none';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/old-hut-exterior.png' });
  await page.keyboard.down('KeyW');
  await expect(page.locator('#interaction')).toContainText('Take flare popper', { timeout: 10000 });
  await page.keyboard.up('KeyW');
  await expect(page.locator('#stealth')).not.toHaveText('SANCTUARY');
  const hut = await page.evaluate(async () => {
    const { OLD_HUT, FLARE, insideOldHut, heightAt } = await import('/levels/2/src/core.js');
    const { game, view } = window.__hollow, message = view.scene.getObjectByName('fireworks-message');
    return { inside: insideOldHut(game.player), safe: game.safe, shelter: game.shelter,
      message: message.userData.text, imageWidth: message.material.map.image.width,
      pickup: view.scene.getObjectByName('flare-pickup').position.toArray(),
      expected: [FLARE.x, heightAt(OLD_HUT.x, OLD_HUT.z) + 0.89, FLARE.z] };
  });
  expect(hut.inside).toBe(true); expect(hut.safe).toBe(false); expect(hut.shelter).toBeNull();
  expect(hut.message).toBe('The Geisha likes Fireworks'); expect(hut.imageWidth).toBe(1024);
  expect(hut.pickup).toEqual(hut.expected);
  await page.screenshot({ path: 'test-results/level-2/old-hut-message.png' });
  await page.keyboard.press('KeyE');
  expect(await page.evaluate(() => window.__hollow.game.flare.state)).toBe('held');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map-panel')).toHaveClass('expanded');
  await expect(page.locator('.dry-route')).toHaveText('-- DRY RIDGE TRAIL');
  await page.screenshot({ path: 'test-results/level-2/zigzag-river-map.png', animations: 'disabled' });
  await page.keyboard.press('KeyM');
  expect(errors).toEqual([]);
});

test('an upright shadow glides near 25m with one quiet cue, pauses, and respects distance and settings', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.waitForFunction(() => window.__hollow.game.elapsed > 0.05);
  await page.evaluate(async () => {
    const { SPAWN } = await import('/levels/2/src/core.js'), { game } = window.__hollow;
    Object.assign(game.player, SPAWN, { yaw: 0, pitch: 0 });
    Object.assign(game.enemy, { x: 220, z: 180, mode: 'roam' });
    game.grace = 0; game.elapsed = 40;
  });
  await expect.poll(() => page.evaluate(() => window.__hollow.audio.shadowPassCount)).toBe(1);
  expect(await page.evaluate(() => {
    const sound = window.__hollow.audio;
    return sound.clipPlayCounts.shadow === 1 && sound.clipSources.get('shadow')?.source.buffer === sound.clips.shadow;
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const result = await page.evaluate(async () => {
    const { SPAWN, heightAt, distance } = await import('/levels/2/src/core.js');
    const { game, view, world } = window.__hollow, a = view.atmosphere;
    document.getElementById('pause').style.visibility = 'hidden';
    document.getElementById('chapter').style.display = 'none';
    Object.assign(game.player, SPAWN, { yaw: 0, pitch: 0 });
    Object.assign(game.enemy, { x: 220, z: 180, mode: 'roam' }); game.grace = 0;
    const enemy = JSON.stringify(game.enemy), events = JSON.stringify(game.events);
    view.camera.position.set(SPAWN.x, heightAt(SPAWN.x, SPAWN.z) + 1.7, SPAWN.z);
    view.camera.rotation.set(0, 0, 0, 'YXZ');
    const run = a.runningSilhouette;
    if (!run) throw new Error('Expected a clear distant forest run');
    game.elapsed = run.startedAt + run.duration / 2;
    view.animate(game.elapsed, game);
    const p = a.runner.position;
    Object.assign(game.player, { yaw: Math.atan2(game.player.x - p.x, game.player.z - p.z),
      pitch: Math.atan2(p.y + 1.4 - view.camera.position.y, distance(game.player, p)) });
    view.camera.rotation.set(game.player.pitch, game.player.yaw, 0, 'YXZ');
    view.animate(game.elapsed, game);
    const at = p.toArray(), angles = a.runner.children[0].children.map((o) => o.rotation.toArray());
    const shown = view.renderer.domElement.toDataURL();
    a.runner.visible = false; view.composer.render();
    const hidden = view.renderer.domElement.toDataURL();
    a.runner.visible = true; view.animate(2000, game);
    const paused = JSON.stringify(p.toArray()) === JSON.stringify(at)
      && JSON.stringify(angles) === JSON.stringify(a.runner.children[0].children.map((o) => o.rotation.toArray()));
    const images = [new Image(), new Image()]; images[0].src = shown; images[1].src = hidden;
    await Promise.all(images.map((image) => image.decode()));
    const canvas = document.createElement('canvas'); canvas.width = images[0].width; canvas.height = images[0].height;
    const ctx = canvas.getContext('2d'), pixels = images.map((image) => {
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(canvas.width / 2 - 70, canvas.height / 2 - 70, 140, 140).data;
    });
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) if (Math.abs(pixels[0][i] - pixels[1][i]) > 3) changed++;
    return { range: distance(game.player, p), paused, changed,
      clear: world.navigation.clear(run.start, run.end), duration: run.duration,
      upright: a.runner.children[0].rotation.x === 0 && a.runner.children[0].rotation.z === 0,
      audioCount: window.__hollow.audio.shadowPassCount, mutedWhilePaused: !window.__hollow.audio.active,
      enemyUnchanged: JSON.stringify(game.enemy) === enemy, eventsUnchanged: JSON.stringify(game.events) === events };
  });
  expect(result.range).toBeGreaterThanOrEqual(27); expect(result.range).toBeLessThan(40);
  expect(result.clear).toBe(true);
  expect(result.paused).toBe(true); expect(result.changed).toBeGreaterThan(15);
  expect(result.upright).toBe(true); expect(result.duration).toBeLessThan(1.5);
  expect(result.audioCount).toBe(1); expect(result.mutedWhilePaused).toBe(true);
  expect(await page.evaluate(() => window.__hollow.audio.clipSources.size)).toBe(0);
  expect(result.enemyUnchanged).toBe(true); expect(result.eventsUnchanged).toBe(true);
  await page.screenshot({ path: 'test-results/level-2/gliding-shadow.png' });
  const termination = await page.evaluate(async () => {
    const { heightAt } = await import('/levels/2/src/core.js');
    const { game, view } = window.__hollow, a = view.atmosphere;
    const before = a.runner.position.clone();
    const pose = JSON.stringify(a.runner.children[0].children.map((o) => o.rotation.toArray()));
    game.elapsed += 0.15; view.animate(game.elapsed, game);
    const moved = a.runner.position.distanceTo(before);
    const rigid = pose === JSON.stringify(a.runner.children[0].children.map((o) => o.rotation.toArray()));
    const hover = a.runner.position.y - heightAt(a.runner.position.x, a.runner.position.z);
    Object.assign(game.player, { x: a.runner.position.x, z: a.runner.position.z + 24 });
    view.animate(game.elapsed, game);
    const tooClose = !a.runner.visible && a.runningSilhouette === null;
    game.elapsed += 1; view.animate(game.elapsed, game);
    const cooldown = !a.runner.visible;
    view.configure({ quality: 'low', motion: false, brightness: 100, scares: false });
    game.elapsed += 120; view.animate(game.elapsed, game);
    return { moved, rigid, hover, tooClose, cooldown, audioCount: window.__hollow.audio.shadowPassCount,
      disabled: !a.runner.visible && a.runningSilhouette === null };
  });
  expect(termination.moved).toBeGreaterThan(3);
  expect(termination.rigid).toBe(true); expect(termination.hover).toBeCloseTo(0.08);
  expect(termination.audioCount).toBe(1);
  expect(termination.tooClose).toBe(true); expect(termination.cooldown).toBe(true); expect(termination.disabled).toBe(true);
  expect(errors).toEqual([]);
});

test('stone arch decks match collision height, leave an open arch, and can be crossed with movement controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const details = await page.evaluate(async () => {
    const { BRIDGES, heightAt, WATER_LEVEL, riverBlocked } = await import('/levels/2/src/core.js');
    const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { game, view } = window.__hollow, arches = BRIDGES.filter((b) => b.style === 'arch');
    game.grace = 200; document.getElementById('chapter').style.display = 'none';
    const ray = new Raycaster(), errors = [], openings = [];
    view.scene.updateMatrixWorld(true);
    for (const b of arches) {
      const mesh = view.scene.getObjectByName(`stone-arch-${b.name}`).getObjectByName('arched-stone-deck');
      for (const fraction of [-0.9, -0.5, 0, 0.5, 0.9]) {
        const x = b.x + b.length / 2 * fraction;
        ray.set(new Vector3(x, heightAt(x, b.z) + 5, b.z), new Vector3(0, -1, 0)); ray.far = 10;
        const hit = ray.intersectObject(mesh)[0];
        errors.push(hit ? Math.abs(hit.point.y - heightAt(x, b.z)) : Infinity);
      }
      ray.set(new Vector3(b.x, WATER_LEVEL + 0.35, b.z - 8), new Vector3(0, 0, 1)); ray.far = 16;
      openings.push(ray.intersectObject(mesh).length === 0);
    }
    const bridge = arches[0];
    Object.assign(game.player, { x: bridge.x + 13, z: bridge.z + 9, yaw: Math.atan2(13, 9), pitch: 0.06 });
    if (riverBlocked(game.player)) throw new Error('Arch overlook must be on the bank, not underwater');
    return { errors, openings, bridge };
  });
  expect(Math.max(...details.errors)).toBeLessThan(0.02);
  expect(details.openings).toEqual([true, true, true, true]);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/stone-arch-bridge.png' });
  await page.evaluate((b) => {
    Object.assign(window.__hollow.game.player, { x: b.x + b.length / 2 + 2, z: b.z, yaw: Math.PI / 2, pitch: 0 });
  }, details.bridge);
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.__hollow.game.player.x), { timeout: 15000 })
    .toBeLessThan(details.bridge.x - details.bridge.length / 2 - 1);
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  expect(errors).toEqual([]);
});
