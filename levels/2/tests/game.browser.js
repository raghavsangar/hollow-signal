import { test, expect } from '@playwright/test';

test('render, controls, stealth, shelters, persistence, full relic quest and lighthouse ending', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.waitForFunction(() => window.__hollow?.frames > 4, { timeout: 90000 });
  const renderedColors = await page.evaluate(async () => {
    const { view } = window.__hollow;
    view.composer.render();
    const image = new Image();
    image.src = view.renderer.domElement.toDataURL();
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
    const pixels = context.getImageData(image.width * 0.25, image.height * 0.2,
      image.width * 0.4, image.height * 0.5).data;
    const colors = new Set();
    for (let i = 0; i < pixels.length; i += 40) colors.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    return colors.size;
  });
  expect(renderedColors, 'HDR post-processing must not produce an empty central viewport').toBeGreaterThan(100);
  await page.screenshot({ path: 'test-results/level-2/title-screen.png' });
  expect(await page.evaluate(() => window.__hollow.world.trees.length)).toBeGreaterThan(2000);
  await page.click('#guide-toggle');
  await expect(page.locator('#guide')).toBeVisible();
  await page.locator('#guide .close-modal').click();
  await page.click('#start');
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const origin = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  const moved = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  expect(Math.hypot(moved.x - origin.x, moved.z - origin.z)).toBeGreaterThan(0.3);
  await page.mouse.move(900, 400);
  expect(await page.evaluate(() => window.__hollow.game.player.yaw)).not.toBe(origin.yaw);
  await page.keyboard.down('ControlLeft'); await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__hollow.game.player.crouching)).toBe(true);
  await page.keyboard.up('ControlLeft');
  await page.keyboard.press('KeyF');
  expect(await page.evaluate(() => window.__hollow.game.flashlight)).toBe(false);
  await page.keyboard.press('KeyF');
  await page.keyboard.press('KeyM'); await expect(page.locator('#map-panel')).toHaveClass('expanded');
  await page.keyboard.press('KeyM');
  await page.evaluate(() => {
    Object.assign(window.__hollow.game.player, { yaw: -0.15, pitch: -0.08 });
    document.getElementById('chapter').style.display = 'none';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/forest-gameplay.png' });
  expect(await page.evaluate(() => window.__hollow.audio.ctx.state)).toBe('running');
  expect(await page.evaluate(() => window.__hollow.audio.drones.length)).toBe(5);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const pauseTime = await page.evaluate(() => window.__hollow.game.elapsed);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__hollow.game.elapsed)).toBe(pauseTime);
  await page.click('#resume');
  await page.waitForFunction(() => !window.__hollow.paused);

  // Drive the real simulation in deterministic increments instead of depending on GPU frame rate.
  await page.evaluate(async () => {
    const { updateGame } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    const world = { obstacles: [], bushes: [] };
    game.grace = 0; Object.assign(game.player, { x: 200, z: 180, yaw: Math.PI });
    Object.assign(game.enemy, { x: 200, z: 164, mode: 'roam', timer: 50, target: { x: 200, z: 170 } });
    for (let i = 0; i < 30; i++) updateGame(game, { forward: true }, 0.025, world);
  });
  expect(await page.evaluate(() => window.__hollow.game.enemy.mode)).toBe('chase');
  await page.evaluate(async () => {
    const { HUTS, updateGame } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow;
    Object.assign(game.player, HUTS[0]);
    for (let i = 0; i < 80; i++) updateGame(game, {}, 0.025, world);
  });
  await expect(page.locator('#stealth')).toHaveText('SANCTUARY');
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('playing');
  await page.screenshot({ path: 'test-results/level-2/safe-hut.png' });
  await page.evaluate(async () => {
    const { HUTS } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: HUTS[0].x, z: HUTS[0].z + 11, yaw: 0, pitch: 0.1 });
    Object.assign(window.__hollow.game.enemy, { x: HUTS[0].x + 6, z: HUTS[0].z + 6, mode: 'roam', route: [] });
    window.__hollow.game.grace = 100;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/face-and-shelter.png' });

  for (let i = 0; i < 6; i++) {
    await page.evaluate(async (id) => {
      const { RELICS } = await import('/levels/2/src/core.js');
      Object.assign(window.__hollow.game.player, RELICS[id]);
      window.__hollow.game.grace = 100;
    }, i);
    await page.keyboard.press('KeyE');
    await expect.poll(() => page.evaluate(() => window.__hollow.game.found.size)).toBe(i + 1);
    if (i === 0) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      await page.reload();
      await expect(page.locator('#continue')).toBeVisible({ timeout: 90000 });
      await page.click('#continue');
      await page.waitForFunction(() => document.pointerLockElement !== null);
      expect(await page.evaluate(() => window.__hollow.game.found.size)).toBe(1);
      expect(await page.evaluate(() => window.__hollow.game.shelter)).toBe(0);
      await page.evaluate(() => { document.getElementById('chapter').style.display = 'none'; });
    }
  }
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')).found.length)).toBe(6);
  expect(await page.evaluate(() => window.__hollow.game.endgame)).toBe(true);
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x, z: BEACON.z + 8, yaw: 0, pitch: 0.25 });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/level-2/lighthouse-door.png' });
  await page.keyboard.press('KeyE');
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('climbing');
  await page.evaluate(async () => {
    const { updateGame } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow;
    for (let i = 0; i < 300; i++) updateGame(game, { forward: true }, 0.05, world);
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/level-2/lighthouse-stairs.png' });
  await page.evaluate(async () => {
    const { updateGame } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow;
    for (let i = 0; i < 400; i++) updateGame(game, { forward: true }, 0.05, world);
  });
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('lantern');
  await expect(page.locator('#ending')).toBeHidden();
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x, z: BEACON.z + 4, yaw: Math.PI, pitch: -0.5 });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/level-2/lighthouse-overlook.png' });
  await page.keyboard.press('KeyE');
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('lantern');
  const before = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  await page.keyboard.down('KeyD'); await page.waitForTimeout(350); await page.keyboard.up('KeyD');
  const after = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.1);
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x, z: BEACON.z + 2.7, yaw: 0, pitch: 0.2 });
  });
  await expect(page.locator('#interaction')).toContainText('finish your escape');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#ending-title')).toHaveText('You became the light.', { timeout: 15000 });
  await page.screenshot({ path: 'test-results/level-2/ending.png' });
  expect(await page.evaluate(() => localStorage.getItem('hollow-signal-save-v1'))).toBeNull();
  expect(errors).toEqual([]);
});

test('river reflections, traversable bridge, sweep echo and ghost audio are connected to the game', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const shelterGround = await page.evaluate(async () => {
    const { HUTS, heightAt } = await import('/levels/2/src/core.js');
    const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { game, view } = window.__hollow, hut = HUTS[0], base = heightAt(hut.x, hut.z);
    const ground = view.scene.children.find((o) => o.geometry?.parameters?.width === 560);
    const ray = new Raycaster(), heights = [];
    for (const x of [-4.25, 0, 4.25]) for (const z of [-5, 0, 5, 5.6]) {
      ray.set(new Vector3(hut.x + x, base + 5, hut.z + z), new Vector3(0, -1, 0));
      heights.push(ray.intersectObject(ground)[0].point.y);
    }
    Object.assign(game.player, { x: hut.x, z: hut.z + 11, yaw: 0, pitch: 0.05 });
    game.grace = 200; document.getElementById('chapter').style.display = 'none';
    return Math.max(...heights) - Math.min(...heights);
  });
  expect(shelterGround, 'rendered terrain must also stay below the flat wooden floor').toBeLessThan(0.08);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/level-riverside-shelter.png' });
  await page.evaluate(async () => {
    const { BRIDGES } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow, b = BRIDGES[1];
    Object.assign(game.player, { x: b.x + 23, z: b.z, yaw: Math.PI / 2, pitch: -0.08 });
    game.grace = 200; document.getElementById('chapter').style.display = 'none';
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/level-2/old-bridge.png' });
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1300); await page.keyboard.up('KeyW');
  expect(await page.evaluate(async () => {
    const { BRIDGES, heightAt, WATER_LEVEL } = await import('/levels/2/src/core.js');
    const p = window.__hollow.game.player;
    return p.x < BRIDGES[1].x + 22 && heightAt(p.x, p.z) > WATER_LEVEL + 1;
  })).toBe(true);
  await page.evaluate(async () => {
    const { BRIDGES } = await import('/levels/2/src/core.js');
    const b = BRIDGES[1];
    Object.assign(window.__hollow.game.player, { x: b.x + 13, z: b.z - 7, yaw: 0.6, pitch: -0.28 });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/level-2/moonlit-river.png' });
  expect(await page.evaluate(() => window.__hollow.view.river.material.uniforms.mirrorSampler.value.isRenderTargetTexture)).toBe(true);
  const sheltered = await page.evaluate(async () => {
    const { BEACON, BEACON_PERIOD, HUTS, updateBeacon } = await import('/levels/2/src/core.js');
    const { game, audio } = window.__hollow, hut = HUTS[0];
    Object.assign(game.player, hut);
    game.shelter = 0; game.safe = true;
    Object.assign(game.enemy, { mode: 'roam', lastSeen: null, target: null, route: [] });
    game.events.length = 0;
    game.elapsed = ((Math.atan2(BEACON.z - hut.z, hut.x - BEACON.x) + 2 * Math.PI) % (2 * Math.PI))
      * BEACON_PERIOD / (2 * Math.PI);
    audio.nextVoice = Infinity;
    updateBeacon(game);
    return { echo: { ...game.ghostEcho }, voices: audio.voiceCount };
  });
  await expect(page.locator('#subtitle')).toContainText('The ward hid your position');
  await expect(page.locator('#stealth')).toHaveText('SANCTUARY');
  expect(await page.evaluate(() => window.__hollow.game.enemy.lastSeen)).toBeNull();
  expect(await page.evaluate(() => window.__hollow.game.enemy.mode)).not.toBe('rush');
  expect(await page.evaluate(() => window.__hollow.audio.voiceCount)).toBe(sheltered.voices);
  expect(await page.evaluate(() => window.__hollow.game.ghostEcho)).toEqual(sheltered.echo);
  expect(await page.evaluate(async () => {
    const { beaconAngle } = await import('/levels/2/src/core.js');
    return Math.abs(window.__hollow.view.beamPivot.rotation.y - beaconAngle(window.__hollow.game.elapsed));
  })).toBeLessThan(0.001);
  const samples = await page.evaluate(async () => {
    const { BEACON, BEACON_PERIOD, updateBeacon } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: 220, z: BEACON.z });
    Object.assign(game.enemy, { x: -180, z: 150, route: [] });
    game.elapsed = BEACON_PERIOD; updateBeacon(game);
    return { ...game.ghostEcho };
  });
  await expect(page.locator('#echo-age')).toContainText('LAST SEEN');
  expect(await page.evaluate(() => window.__hollow.game.enemy.mode)).toBe('rush');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__hollow.game.ghostEcho)).toEqual(samples);
  await page.keyboard.press('KeyM');
  await page.screenshot({ path: 'test-results/level-2/sweep-map.png' });
  await page.keyboard.press('KeyM');
  expect(await page.evaluate(() => window.__hollow.audio.voiceCount)).toBeGreaterThan(0);
  await page.evaluate(() => { window.__hollow.game.endgame = true; });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__hollow.audio.growlGain.gain.value)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('settings apply, the face renders, capture ends the run, and retry remains playable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#settings-toggle');
  await page.selectOption('#quality', 'low');
  await page.locator('#motion').uncheck();
  await page.locator('#volume').fill('40');
  await page.locator('#settings .close-modal').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-settings-v1')).volume)).toBe(40);
  expect(await page.evaluate(() => window.__hollow.view.renderer.getPixelRatio())).toBe(0.75);
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(() => {
    const { game } = window.__hollow;
    Object.assign(game.player, { x: 0, z: 184, yaw: 0, pitch: 0.06 });
    Object.assign(game.enemy, { x: 0, z: 174, mode: 'roam', target: { x: 0, z: 150 }, timer: 50 });
    game.grace = 100;
    document.getElementById('chapter').style.display = 'none';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/the-face.png' });
  const performance = await page.evaluate(() => ({ frames: window.__hollow.frames, now: window.performance.now() }));
  await page.waitForTimeout(1800);
  const result = await page.evaluate(() => ({ frames: window.__hollow.frames, now: window.performance.now() }));
  expect((result.frames - performance.frames) / ((result.now - performance.now) / 1000)).toBeGreaterThan(10);
  await page.evaluate(() => {
    const { game } = window.__hollow;
    Object.assign(game.enemy, { x: game.player.x, z: game.player.z - 1.2, mode: 'chase', awareness: 1 });
    game.grace = 0;
  });
  await expect(page.locator('#capture')).toBeVisible();
  await expect(page.locator('#ending-title')).toHaveText('It remembered you.');
  await page.click('#retry');
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('playing');
  expect(errors).toEqual([]);
});

test('looking toward the moon never exposes a clipped black disk in the sky', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(() => {
    const { game } = window.__hollow;
    Object.assign(game.player, { x: 0, z: 184, yaw: Math.atan2(130, 370), pitch: Math.atan2(170, Math.hypot(130, 370)) });
    game.grace = 200;
    document.getElementById('chapter').style.display = 'none';
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/moon-sky.png' });
  const views = await page.evaluate(async () => {
    const { view } = window.__hollow;
    const sky = view.scene.children.find((o) => o.geometry?.parameters?.radius === 620);
    const moon = view.scene.children.find((o) => o.geometry?.parameters?.radius === 6.7);
    const glow = view.scene.children.find((o) => o.isSprite && o.scale.x === 105);
    const visibility = view.scene.children.map((o) => [o, o.visible]);
    const results = [];
    try {
      for (const [object] of visibility) object.visible = [sky, moon, glow, view.camera].includes(object);
      for (const [x, y, z] of [[0, 0, 184], [240, 10, 240], [-240, 10, -240], [80, 48, -206]]) {
        view.camera.position.set(x, y, z);
        view.camera.lookAt(x - 130, y + 170, z - 370);
        view.animate(0, null);
        const image = new Image(); image.src = view.renderer.domElement.toDataURL(); await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
        const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, image.width, image.height).data;
        let black = 0, sampled = 0;
        for (let i = 0; i < pixels.length; i += 40) {
          if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 4) black++;
          sampled++;
        }
        const center = (Math.floor(image.height / 2) * image.width + Math.floor(image.width / 2)) * 4;
        results.push({ x, z, blackFraction: black / sampled, moonBrightness: Math.max(...pixels.slice(center, center + 3)) });
      }
    } finally {
      for (const [object, visible] of visibility) object.visible = visible;
    }
    return results;
  });
  for (const result of views) {
    expect(result.blackFraction, `sky at ${result.x}, ${result.z}`).toBeLessThan(0.001);
    expect(result.moonBrightness, 'the moon must remain visible, not disappear with the artifact').toBeGreaterThan(150);
  }
  expect(errors).toEqual([]);
});

test('actual forest logs conceal the player only while crouching and update the stealth HUD', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(async () => {
    const { createGame, ghostCanSee, blocked, riverBlocked, RELICS } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow;
    const log = world.logs.find((log) => {
      const probe = createGame();
      Object.assign(probe.player, { x: log.x, z: log.z + 1.25 });
      if (blocked(probe.player, world.obstacles) || riverBlocked(probe.player)
        || !world.navigation.clear({ x: log.x, z: log.z - 8 }, { x: log.x, z: log.z - 25 })) return false;
      for (const reach of [8, 14]) {
        Object.assign(probe.enemy, { x: log.x, z: log.z - reach });
        probe.player.crouching = false;
        if (!ghostCanSee(probe, world)) return false;
        probe.player.crouching = true;
        if (ghostCanSee(probe, world)) return false;
      }
      return true;
    });
    if (!log) throw new Error('No dry log with an exposed standing player and crouched cover');
    Object.assign(game.player, { x: log.x, z: log.z + 1.25, yaw: 0, pitch: -0.05 });
    Object.assign(game.enemy, { x: log.x, z: log.z - 8, mode: 'roam', awareness: 0,
      target: { x: log.x, z: log.z - 25 }, timer: 100, route: [], routeGoal: null,
      patrolSite: RELICS.length, patrolUntil: game.elapsed + 100 });
    game.grace = 200; game.flashlight = true;
    document.getElementById('chapter').style.display = 'none';
  });
  await expect(page.locator('#stealth')).toHaveText('LIGHT EXPOSED');
  await page.screenshot({ path: 'test-results/level-2/log-standing-exposed.png' });
  await page.keyboard.down('ControlLeft');
  await expect(page.locator('#stance')).toHaveText('CROUCHED');
  await expect(page.locator('#stealth')).toHaveText('CONCEALED');
  expect(await page.evaluate(() => window.__hollow.game.enemy.visible)).toBe(false);
  await page.screenshot({ path: 'test-results/level-2/log-crouching-hidden.png' });
  await page.keyboard.up('ControlLeft');
  await expect(page.locator('#stance')).toHaveText('STANDING');
  await expect(page.locator('#stealth')).toHaveText('LIGHT EXPOSED');
  expect(await page.evaluate(() => window.__hollow.game.enemy.visible)).toBe(true);
  expect(errors).toEqual([]);
});

test('roofed shrines are visibly open on four sides and every entrance reaches sanctuary', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const openings = await page.evaluate(async () => {
    const { HUTS, heightAt } = await import('/levels/2/src/core.js');
    const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js');
    const { game, view } = window.__hollow;
    game.grace = 200; game.flashlight = false;
    document.getElementById('chapter').style.display = 'none';
    view.scene.updateMatrixWorld(true);
    return HUTS.map((hut) => {
      const shrine = view.scene.getObjectByName(`shrine-${hut.number}`), base = heightAt(hut.x, hut.z);
      if (!shrine) return null;
      const ray = new Raycaster(undefined, undefined, 0, 16);
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => {
        ray.set(new Vector3(hut.x + dx * 8, base + 1.65, hut.z + dz * 8), new Vector3(-dx, 0, -dz));
        return ray.intersectObject(shrine, true).length;
      });
      ray.set(new Vector3(hut.x, base + 8, hut.z), new Vector3(0, -1, 0));
      const roof = ray.intersectObject(shrine, true)[0]?.point.y - base;
      return { sides, roof };
    });
  });
  for (const shrine of openings) {
    expect(shrine).not.toBeNull();
    expect(shrine.sides).toEqual([0, 0, 0, 0]);
    expect(shrine.roof).toBeGreaterThan(5);
  }
  await page.evaluate(async () => {
    const { HUTS } = await import('/levels/2/src/core.js'), hut = HUTS[0];
    Object.assign(window.__hollow.game.player, { x: hut.x + 7, z: hut.z + 8, yaw: Math.atan2(7, 8), pitch: 0.14 });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/level-2/open-shrine-exterior.png' });
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    await page.evaluate(async ([dx, dz]) => {
      const { HUTS } = await import('/levels/2/src/core.js'), hut = HUTS[0];
      Object.assign(window.__hollow.game.player, { x: hut.x + dx * 8, z: hut.z + dz * 8, yaw: Math.atan2(dx, dz), pitch: 0 });
    }, [dx, dz]);
    await page.waitForFunction(() => !window.__hollow.game.safe);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__hollow.game.safe, undefined, { timeout: 10000 });
    await expect(page.locator('#stealth')).toHaveText('SANCTUARY', { timeout: 10000 });
    await page.keyboard.up('KeyW');
    expect(await page.evaluate(() => window.__hollow.game.shelter)).toBe(0);
    expect(await page.evaluate(() => window.__hollow.game.enemy.visible)).toBe(false);
  }
  await page.screenshot({ path: 'test-results/level-2/open-shrine-sanctuary.png' });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')).shelter)).toBe(0);
  const patrol = await page.evaluate(async () => {
    const { RELICS, BEACON, distance, updateGame } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow, before = { ...game.enemy };
    game.elapsed = game.enemy.patrolUntil;
    updateGame(game, {}, 0.025, world);
    return { speed: game.enemy.speed, moved: distance(before, game.enemy),
      radius: distance(game.enemy.target, RELICS[game.enemy.patrolSite] || BEACON) };
  });
  expect(patrol.speed).toBe(2.4);
  expect(patrol.moved).toBeLessThanOrEqual(2.4 * 0.025 + 1e-8);
  expect(patrol.radius).toBeLessThanOrEqual(50);
  expect(errors).toEqual([]);
});

test('flare pickup, aimed launch, paused fuse, saved countdown, burst visuals and growling work together', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(async () => {
    const { FLARE } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: FLARE.x, z: FLARE.z + 2, yaw: 0, pitch: -0.32 });
    Object.assign(game.enemy, { x: 200, z: 150, route: [] });
    game.grace = 200; document.getElementById('chapter').style.display = 'none';
  });
  await expect(page.locator('#interaction')).toContainText('Take flare popper');
  await page.screenshot({ path: 'test-results/level-2/flare-pickup.png' });
  await page.keyboard.press('KeyE');
  expect(await page.evaluate(() => window.__hollow.game.flare.state)).toBe('held');
  await page.evaluate(async () => {
    const { OLD_HUT } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: OLD_HUT.x, z: OLD_HUT.z + 7, yaw: Math.PI, pitch: -0.4 });
  });
  await expect(page.locator('#flare-status')).toContainText('FLARE READY');
  await page.waitForFunction(() => window.__hollow.view.scene.getObjectByName('flare-aim').visible);
  await page.screenshot({ path: 'test-results/level-2/flare-aim.png' });
  await page.keyboard.press('KeyG');
  await page.waitForFunction(() => window.__hollow.game.flare.state === 'armed');
  await expect(page.locator('#flare-status')).toContainText('DETONATES IN');
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('flare-pickup').visible)).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const paused = await page.evaluate(() => ({ time: window.__hollow.game.elapsed,
    deadline: window.__hollow.game.flare.detonatesAt, saved: JSON.parse(localStorage.getItem('hollow-signal-save-v1')).flare }));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__hollow.game.elapsed)).toBe(paused.time);
  expect(await page.evaluate(() => window.__hollow.game.flare.detonatesAt)).toBe(paused.deadline);
  expect(paused.saved.remaining).toBeGreaterThan(13);
  await page.reload();
  await expect(page.locator('#continue')).toBeVisible({ timeout: 90000 });
  await page.click('#continue');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const remaining = await page.evaluate(() => window.__hollow.game.flare.detonatesAt - window.__hollow.game.elapsed);
  expect(remaining).toBeLessThanOrEqual(paused.saved.remaining);
  expect(remaining).toBeGreaterThan(paused.saved.remaining - 1);
  await page.evaluate(async () => {
    const { OLD_HUT } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: OLD_HUT.x, z: OLD_HUT.z + 7, yaw: Math.PI, pitch: -0.4 });
    Object.assign(game.enemy, { x: 200, z: 150, mode: 'roam', lastSeen: { x: 180, z: 60 }, route: [] });
    game.grace = 200; game.flashlight = false;
    document.getElementById('chapter').style.display = 'none';
  });
  await page.screenshot({ path: 'test-results/level-2/flare-armed.png' });
  const detonation = await page.evaluate(async () => {
    const { updateGame } = await import('/levels/2/src/core.js'), { game, world } = window.__hollow;
    game.elapsed = game.flare.detonatesAt - 0.001;
    updateGame(game, {}, 0, world);
    const before = game.flare.state;
    game.elapsed = game.flare.detonatesAt;
    updateGame(game, {}, 0.025, world);
    return { before, after: game.flare.state, source: game.enemy.rushSource,
      target: game.enemy.rushTarget, landing: { x: game.flare.x, z: game.flare.z }, lastSeen: game.enemy.lastSeen };
  });
  expect(detonation.before).toBe('armed'); expect(detonation.after).toBe('burning');
  expect(detonation.source).toBe('flare'); expect(detonation.target).toEqual(detonation.landing);
  expect(detonation.lastSeen).toEqual({ x: 180, z: 60 });
  await expect(page.locator('#stealth')).toHaveText('FLARE / DISTRACTED');
  await page.waitForFunction(() => window.__hollow.audio.flarePopCount === 1);
  expect(await page.evaluate(() => window.__hollow.audio.clipPlayCounts.hiss)).toBe(1);
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('flare-burst').visible)).toBe(true);
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('flare-burst').children.find((o) => o.isPointLight).intensity)).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/level-2/flare-burst.png' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/level-2/flare-smoke.png' });
  const growls = await page.evaluate(() => {
    const { game, audio } = window.__hollow;
    Object.assign(game.enemy, { x: game.player.x + 14, z: game.player.z - 5, route: [] });
    audio.nextGrowl = 0;
    return audio.growlCount;
  });
  await expect.poll(() => page.evaluate(() => window.__hollow.audio.growlCount)).toBeGreaterThan(growls);
  expect(await page.evaluate(() => window.__hollow.audio.ctx.state)).toBe('running');
  await page.evaluate(async () => {
    const { FLARE, updateGame } = await import('/levels/2/src/core.js'), { game, world } = window.__hollow;
    game.elapsed = game.flare.burstAt + FLARE.burn;
    updateGame(game, {}, 0, world);
  });
  await expect(page.locator('#flare-status')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')).flare.state)).toBe('spent');
  expect(await page.evaluate(() => window.__hollow.audio.flarePopCount)).toBe(1);
  expect(errors).toEqual([]);
});
