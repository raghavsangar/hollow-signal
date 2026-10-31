import { test, expect } from '@playwright/test';

async function frames(page, count = 3) {
  const before = await page.evaluate(() => window.__hollow.frames);
  await page.waitForFunction(({ before, count }) => window.__hollow.frames >= before + count, { before, count });
}
async function button(page, id) {
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: true, value: 1 }; }, id);
  await frames(page);
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: false, value: 0 }; }, id);
  await frames(page);
}
async function reachReserve(page) {
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.locator('#start').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(async () => {
    const { BEACON, RELICS } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    game.found = new Set(RELICS.map((_, i) => i)); game.endgame = true;
    game.phase = 'climbing'; game.climb = 0.999;
    Object.assign(game.enemy, { x: BEACON.x, z: BEACON.z + 12, mode: 'guard', route: [] });
    document.getElementById('chapter').style.display = 'none';
  });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__hollow.game.phase === 'lantern');
  await page.keyboard.up('KeyW');
  await page.evaluate(async () => {
    const { ROOFTOP_FLARES } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: ROOFTOP_FLARES.x, z: ROOFTOP_FLARES.z + 1.5, yaw: 0, pitch: -0.4 });
  });
  await expect(page.locator('#interaction')).toContainText('Take one rooftop flare');
}
async function clickMap(page, point) {
  const rect = await page.locator('#map').boundingBox();
  const x = Math.round(rect.x + (12 + (point.x + 250) / 500 * 396) / 420 * rect.width);
  const y = Math.round(rect.y + (12 + (point.z + 250) / 500 * 396) / 420 * rect.height);
  await page.mouse.click(x, y);
  return { x: ((x - rect.x) / rect.width * 420 - 12) / 396 * 500 - 250,
    z: ((y - rect.y) / rect.height * 420 - 12) / 396 * 500 - 250 };
}

test('the rooftop stash enables five live-map lures, simultaneous fireworks and an optional safe ending', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await reachReserve(page);
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('rooftop-flare-stash')
    .children.filter((object) => object.name === 'rooftop-reserve-popper' && object.visible).length)).toBe(5);
  await page.screenshot({ path: 'test-results/level-2/rooftop-flare-stash.png' });
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('KeyE');
    await expect(page.locator('#rooftop-flare-status')).toContainText(`${i + 1} CARRIED / ${4 - i} IN CRATE`);
    expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('rooftop-flare-stash')
      .children.filter((object) => object.name === 'rooftop-reserve-popper' && object.visible).length)).toBe(4 - i);
  }
  await expect(page.locator('#echo-age')).toHaveText('LIVE GHOST / LANTERN VIEW');
  await page.keyboard.press('KeyG');
  await expect(page.locator('#flare-map-controls')).toBeVisible();
  await page.waitForFunction(() => document.pointerLockElement === null);
  await page.locator('#map-panel').evaluate(async (element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  const before = await page.evaluate(() => ({ x: window.__hollow.game.player.x, z: window.__hollow.game.player.z,
    elapsed: window.__hollow.game.elapsed }));
  await page.keyboard.down('ArrowRight'); await frames(page, 8); await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => window.__hollow.paused)).toBe(false);
  const after = await page.evaluate(() => ({ x: window.__hollow.game.player.x, z: window.__hollow.game.player.z,
    elapsed: window.__hollow.game.elapsed }));
  expect(after.x).toBe(before.x); expect(after.z).toBe(before.z); expect(after.elapsed).toBeGreaterThan(before.elapsed);
  const water = await page.evaluate(async () => {
    const { riverX } = await import('/levels/2/src/core.js'); return { x: riverX(180), z: 180 };
  });
  await clickMap(page, water);
  await expect(page.locator('#flare-target-status')).toContainText('BLOCKED');
  expect(await page.evaluate(() => window.__hollow.game.rooftopFlares.remaining)).toBe(5);
  const targets = [{ x: 225, z: 225 }, { x: 225, z: -235 }, { x: -208, z: -46 }, { x: 105, z: 10 }, { x: 142, z: -126 }];
  const clicked = [];
  for (const [index, target] of targets.entries()) {
    clicked.push(await clickMap(page, target));
    await expect(page.locator('#rooftop-flare-status')).toContainText(`${4 - index} CARRIED`);
  }
  await clickMap(page, targets[0]);
  expect(await page.evaluate(() => window.__hollow.game.rooftopFlares.placed.length)).toBe(5);
  const placed = await page.evaluate(() => window.__hollow.game.rooftopFlares.placed.map(({ x, z }) => ({ x, z })));
  placed.forEach((point, index) => expect(Math.hypot(point.x - clicked[index].x, point.z - clicked[index].z)).toBeLessThan(0.02));
  await page.screenshot({ path: 'test-results/level-2/rooftop-flare-map.png' });
  await page.locator('#close-flare-map').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(() => {
    const { game, view } = window.__hollow, flare = game.rooftopFlares.placed.at(-1);
    game.player.yaw = Math.atan2(game.player.x - flare.x, game.player.z - flare.z);
    game.player.pitch = Math.atan2(flare.y + 32.3 - view.camera.position.y, Math.hypot(game.player.x - flare.x, game.player.z - flare.z));
  });
  await page.waitForFunction(() => {
    const game = window.__hollow.game;
    return game.rooftopFlares.placed.every((flare) => flare.state === 'burning')
      && game.elapsed - game.rooftopFlares.placed.at(-1).burstAt > 1.6;
  }, undefined, { timeout: 60000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const burning = await page.evaluate(() => {
    const { game, view, audio } = window.__hollow;
    document.getElementById('pause').style.visibility = 'hidden';
    const stars = view.scene.getObjectByName('rooftop-fireworks-4').getObjectByName('aerial-firework-stars');
    return { safe: game.safe, phase: game.phase, lure: game.enemy.rushTarget, hiss: audio.clipPlayCounts.hiss,
      shows: [0, 1, 2, 3, 4].map((i) => view.scene.getObjectByName(`rooftop-fireworks-${i}`).visible),
      voices: audio.fireworkVoices.size, matrices: [...stars.instanceMatrix.array], elapsed: game.elapsed };
  });
  expect(burning.safe).toBe(true); expect(burning.phase).toBe('lantern');
  expect(burning.lure).toEqual(placed.at(-1)); expect(burning.hiss).toBe(5);
  expect(burning.shows).toEqual([true, true, true, true, true]); expect(burning.voices).toBe(0);
  await page.screenshot({ path: 'test-results/level-2/rooftop-fireworks.png' });
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__hollow.game.elapsed)).toBe(burning.elapsed);
  expect(await page.evaluate(() => [...window.__hollow.view.scene.getObjectByName('rooftop-fireworks-4')
    .getObjectByName('aerial-firework-stars').instanceMatrix.array])).toEqual(burning.matrices);
  await page.locator('#pause').evaluate((element) => { element.style.visibility = ''; });
  await page.locator('#resume').click();
  await page.waitForFunction(() => window.__hollow.game.rooftopFlares.placed.every((flare) => flare.state === 'spent'),
    undefined, { timeout: 45000 });
  expect(await page.evaluate(() => ({ launches: window.__hollow.audio.fireworkLaunchCount,
    bursts: window.__hollow.audio.fireworkBurstCount }))).toEqual({ launches: 30, bursts: 30 });
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x + 2.6, z: BEACON.z, yaw: Math.PI / 2, pitch: 0.18 });
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#ending-title')).toHaveText('You became the light.');
  expect(await page.evaluate(() => localStorage.getItem('hollow-signal-save-v1'))).toBeNull();
  expect(errors).toEqual([]);
});

test('controller picks and fires flares one by one, leaving the rest on the crate across saves and reloads', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.testPad = { index: 0, id: 'Rooftop test pad', connected: true, mapping: 'standard',
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.testPad] });
  });
  await reachReserve(page);
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: true, value: 1 }; });
  await frames(page, 12);
  await expect(page.locator('#rooftop-flare-status')).toContainText('1 CARRIED / 4 IN CRATE');
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: false, value: 0 }; });
  await frames(page);
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('flare-held').visible)).toBe(true);
  await button(page, 7);
  await expect(page.locator('#flare-map-controls')).toBeVisible();
  const position = await page.evaluate(() => ({ x: window.__hollow.game.player.x, z: window.__hollow.game.player.z }));
  await page.evaluate(() => { window.testPad.axes = [0.7, 0, 0, 0]; });
  await frames(page, 10);
  await page.evaluate(() => { window.testPad.axes = [0, 0, 0, 0]; });
  await expect(page.locator('#flare-target-status')).toContainText('CLEAR TARGET');
  expect(await page.evaluate(() => ({ x: window.__hollow.game.player.x, z: window.__hollow.game.player.z }))).toEqual(position);
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: true, value: 1 }; });
  await frames(page, 12);
  expect(await page.evaluate(() => window.__hollow.game.rooftopFlares.remaining)).toBe(0);
  expect(await page.evaluate(() => window.__hollow.view.scene.getObjectByName('flare-held').visible)).toBe(false);
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: false, value: 0 }; });
  await frames(page);
  await button(page, 1);
  await expect(page.locator('#flare-map-controls')).toBeHidden();
  expect(await page.evaluate(() => window.__hollow.paused)).toBe(false);
  await button(page, 0);
  await expect(page.locator('#rooftop-flare-status')).toContainText('1 CARRIED / 3 IN CRATE');
  await button(page, 7);
  await page.evaluate(() => { window.testPad.axes = [0.7, 0, 0, 0]; });
  await frames(page, 10);
  await page.evaluate(() => { window.testPad.axes = [0, 0, 0, 0]; });
  await expect(page.locator('#flare-target-status')).toContainText('CLEAR TARGET');
  await button(page, 0);
  await expect(page.locator('#rooftop-flare-status')).toContainText('0 CARRIED / 3 IN CRATE');
  await button(page, 1);
  await button(page, 0);
  await expect(page.locator('#rooftop-flare-status')).toContainText('1 CARRIED / 2 IN CRATE');
  await button(page, 9);
  await expect(page.locator('#pause')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')).rooftopFlares);
  expect(saved.remaining).toBe(1); expect(saved.stock).toBe(2); expect(saved.placed).toHaveLength(2);
  expect(saved.placed.every((flare) => flare.state === 'armed' && flare.remaining > 0 && flare.remaining <= 15)).toBe(true);
  await page.reload();
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.locator('#continue').click();
  const restored = await page.evaluate(() => window.__hollow.game.rooftopFlares);
  expect(restored.collected).toBe(true); expect(restored.remaining).toBe(1); expect(restored.stock).toBe(2);
  restored.placed.forEach((flare, i) => expect(flare.detonatesAt).toBeCloseTo(saved.placed[i].remaining, 4));
  await page.evaluate((position) => {
    const game = window.__hollow.game;
    game.phase = 'lantern'; game.climb = 1;
    Object.assign(game.player, position, { yaw: 0, pitch: -0.4 });
  }, position);
  await button(page, 0);
  await expect(page.locator('#rooftop-flare-status')).toContainText('2 CARRIED / 1 IN CRATE');
  expect(errors).toEqual([]);
});
