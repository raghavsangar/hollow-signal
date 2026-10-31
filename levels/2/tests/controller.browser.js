import { test, expect } from '@playwright/test';

async function installController(page, mode = 'standard') {
  await page.addInitScript((mapping) => {
    window.testPad = { index: 1, id: 'Test standard gamepad', connected: true, mapping,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => {
      if (mapping === 'unavailable') throw new DOMException('Gamepad access denied', 'SecurityError');
      return [null, window.testPad.connected ? window.testPad : null];
    } });
    window.pointerRequests = 0;
    const request = Element.prototype.requestPointerLock;
    Element.prototype.requestPointerLock = function (...args) {
      window.pointerRequests++;
      return request.apply(this, args);
    };
  }, mode);
}
async function frames(page, count = 3) {
  const start = await page.evaluate(() => window.__hollow.frames);
  await page.waitForFunction(({ start, count }) => window.__hollow.frames >= start + count, { start, count });
}
async function button(page, id) {
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: true, value: 1 }; }, id);
  await frames(page);
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: false, value: 0 }; }, id);
  await frames(page);
}

test('controller plays the full quest, navigates settings, recovers from disconnect and coexists with keyboard/mouse', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await installController(page);
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await expect(page.locator('#controller-status')).toContainText('CONNECTED');
  await frames(page);
  await button(page, 0);
  await expect(page.locator('#hud')).toBeVisible();
  expect(await page.evaluate(() => window.pointerRequests)).toBe(0);
  expect(await page.evaluate(() => window.__hollow.paused)).toBe(false);
  await page.evaluate(() => window.__hollow.audio.ctx.suspend());
  await expect(page.locator('#enable-audio')).toBeVisible();
  await page.click('#enable-audio');
  await expect(page.locator('#enable-audio')).toBeHidden();
  expect(await page.evaluate(() => window.__hollow.audio.ctx.state)).toBe('running');
  expect(await page.evaluate(() => window.pointerRequests)).toBe(0);
  await page.evaluate(() => {
    window.__hollow.game.grace = 200;
    document.getElementById('chapter').style.display = 'none';
  });
  const origin = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  await page.evaluate(() => { window.testPad.axes = [0, -0.59, 0.6, -0.5]; });
  await page.waitForTimeout(500);
  const moved = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  expect(Math.hypot(moved.x - origin.x, moved.z - origin.z)).toBeGreaterThan(0.1);
  expect(moved.yaw).toBeLessThan(origin.yaw);
  expect(moved.pitch).toBeGreaterThan(origin.pitch);
  await page.evaluate(() => {
    window.testPad.axes = [0, -1, 0, 0];
    window.testPad.buttons[4] = { pressed: true, value: 1 };
  });
  await frames(page);
  expect(await page.evaluate(() => window.__hollow.game.player.sprinting)).toBe(true);
  await button(page, 1);
  expect(await page.evaluate(() => window.__hollow.game.player.crouching)).toBe(true);
  expect(await page.evaluate(() => window.__hollow.game.player.sprinting)).toBe(false);
  await button(page, 1);
  expect(await page.evaluate(() => window.__hollow.game.player.crouching)).toBe(false);
  await page.evaluate(() => {
    window.testPad.axes = [0, 0, 0, 0];
    window.testPad.buttons[4] = { pressed: false, value: 0 };
    window.testPad.buttons[2] = { pressed: true, value: 1 };
  });
  await frames(page);
  expect(await page.evaluate(() => window.__hollow.game.flashlight)).toBe(false);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__hollow.game.flashlight)).toBe(false);
  await page.evaluate(() => { window.testPad.buttons[2] = { pressed: false, value: 0 }; });
  await page.keyboard.press('KeyF');
  expect(await page.evaluate(() => window.__hollow.game.flashlight)).toBe(true);
  await expect(page.locator('.bottom-controls kbd').first()).toHaveText('SHIFT');
  await button(page, 3);
  await expect(page.locator('#map-panel')).toHaveClass('expanded');
  await expect(page.locator('.bottom-controls kbd').first()).toHaveText('LB / L1');
  await button(page, 3);
  await page.locator('#scene').click({ position: { x: 700, y: 450 } });
  await page.waitForFunction(() => document.pointerLockElement !== null);
  const heading = await page.evaluate(() => window.__hollow.game.player.yaw);
  await page.mouse.move(900, 400);
  expect(await page.evaluate(() => window.__hollow.game.player.yaw)).not.toBe(heading);
  await page.evaluate(async () => {
    const { RELICS } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, RELICS[0]);
  });
  await button(page, 0);
  expect(await page.evaluate(() => window.__hollow.game.found.size)).toBe(1);
  await page.screenshot({ path: 'test-results/level-2/controller-gameplay.png' });

  await button(page, 9);
  await expect(page.locator('#pause')).toBeVisible();
  const pausedTime = await page.evaluate(() => window.__hollow.game.elapsed);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__hollow.game.elapsed)).toBe(pausedTime);
  await button(page, 13);
  await expect(page.locator('#pause-settings')).toBeFocused();
  await button(page, 0);
  await expect(page.locator('#settings')).toBeVisible();
  await expect(page.locator('#volume')).toBeFocused();
  await button(page, 13); await button(page, 13);
  await expect(page.locator('#controllerSensitivity')).toBeFocused();
  await button(page, 15);
  await expect(page.locator('#controllerSensitivity')).toHaveValue('55');
  await button(page, 13); await button(page, 0);
  await expect(page.locator('#invertControllerY')).toBeChecked();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-settings-v1')).controllerSensitivity)).toBe(55);
  await button(page, 1);
  await expect(page.locator('#pause')).toBeVisible();
  await button(page, 9);
  await expect(page.locator('#pause')).toBeHidden();
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();
  const pitch = await page.evaluate(() => window.__hollow.game.player.pitch);
  await page.evaluate(() => { window.testPad.axes = [0, 0, 0, -0.8]; });
  await frames(page, 5);
  expect(await page.evaluate(() => window.__hollow.game.player.pitch)).toBeLessThan(pitch);
  await page.evaluate(() => { window.testPad.axes = [0, -1, 0, 0]; });
  await frames(page);
  await page.evaluate(() => { window.testPad.connected = false; });
  await expect(page.locator('#pause')).toBeVisible();
  await expect(page.locator('#pause')).toContainText('Controller disconnected');
  const stopped = await page.evaluate(() => ({ ...window.__hollow.game.player }));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__hollow.game.player.x)).toBe(stopped.x);
  expect(await page.evaluate(() => window.__hollow.game.player.z)).toBe(stopped.z);
  await page.evaluate(() => {
    window.testPad.connected = true;
    window.testPad.buttons[9] = { pressed: true, value: 1 };
  });
  await frames(page);
  expect(await page.evaluate(() => window.__hollow.paused)).toBe(true);
  await page.evaluate(() => {
    window.testPad.axes = [0, 0, 0, 0];
    window.testPad.buttons[9] = { pressed: false, value: 0 };
  });
  await frames(page);
  await button(page, 9);
  expect(await page.evaluate(() => window.__hollow.paused)).toBe(false);

  for (let id = 1; id < 6; id++) {
    await page.evaluate(async (id) => {
      const { RELICS } = await import('/levels/2/src/core.js');
      Object.assign(window.__hollow.game.player, RELICS[id]);
    }, id);
    await button(page, 0);
    expect(await page.evaluate(() => window.__hollow.game.found.size)).toBe(id + 1);
  }
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x, z: BEACON.z + 7, yaw: 0, pitch: 0 });
    Object.assign(window.__hollow.game.enemy, { x: -180, z: 180, route: [] });
  });
  await button(page, 0);
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('climbing');
  await page.evaluate(() => { window.testPad.axes[1] = -0.7; });
  await frames(page, 8);
  const climb = await page.evaluate(() => window.__hollow.game.climb);
  expect(climb).toBeGreaterThan(0);
  await page.evaluate(() => { window.testPad.axes[1] = 0.7; });
  await frames(page, 5);
  expect(await page.evaluate(() => window.__hollow.game.climb)).toBeLessThan(climb);
  await page.evaluate(async () => {
    window.testPad.axes[1] = 0;
    const { updateGame } = await import('/levels/2/src/core.js');
    const { game, world } = window.__hollow;
    for (let i = 0; i < 650; i++) updateGame(game, { forward: 1 }, 0.05, world);
  });
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('lantern');
  await button(page, 0);
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('lantern');
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: BEACON.x, z: BEACON.z + 2.7, yaw: 0, pitch: 0.18 });
  });
  await expect(page.locator('#interaction kbd')).toHaveText('A / CROSS');
  await button(page, 0);
  await expect(page.locator('#ending-title')).toHaveText('You became the light.');
  await frames(page);
  await button(page, 0);
  expect(await page.evaluate(() => window.__hollow.game.phase)).toBe('playing');
  expect(await page.evaluate(() => window.__hollow.game.found.size)).toBe(0);
  expect(errors).toEqual([]);
});

for (const mapping of ['', 'unavailable']) {
  test(`controller ${mapping || 'unmapped'} fallback keeps keyboard play working`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await installController(page, mapping);
    await page.goto('/levels/2/?test=1');
    await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
    await expect(page.locator('#controller-status')).toContainText(mapping ? 'unavailable' : 'without a standard layout');
    await button(page, 0);
    await expect(page.locator('#menu')).toBeVisible();
    await page.click('#start');
    await expect(page.locator('#hud')).toBeVisible();
    await page.waitForFunction(() => document.pointerLockElement !== null);
    expect(await page.evaluate(() => window.__hollow.paused)).toBe(false);
    expect(errors).toEqual([]);
  });
}

test('controller collects the flare with A and fires it once with RT', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await installController(page);
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await frames(page);
  await button(page, 0);
  await page.evaluate(async () => {
    const { FLARE } = await import('/levels/2/src/core.js');
    const { game } = window.__hollow;
    Object.assign(game.player, { x: FLARE.x, z: FLARE.z + 2, yaw: Math.PI, pitch: -0.4 });
    game.grace = 200;
  });
  await expect(page.locator('#interaction')).toContainText('Take flare popper');
  await button(page, 0);
  await expect(page.locator('#flare-control kbd')).toHaveText('RT / R2');
  await page.evaluate(async () => {
    const { OLD_HUT } = await import('/levels/2/src/core.js');
    Object.assign(window.__hollow.game.player, { x: OLD_HUT.x, z: OLD_HUT.z + 7, yaw: Math.PI, pitch: -0.4 });
  });
  await expect(page.locator('#flare-status')).toContainText('FLARE READY');
  await page.evaluate(() => { window.testPad.buttons[7] = { pressed: true, value: 1 }; });
  await page.waitForFunction(() => window.__hollow.game.flare.state === 'armed');
  const deadline = await page.evaluate(() => window.__hollow.game.flare.detonatesAt);
  await frames(page, 8);
  expect(await page.evaluate(() => window.__hollow.game.flare.detonatesAt)).toBe(deadline);
  await page.evaluate(() => { window.testPad.buttons[7] = { pressed: false, value: 0 }; });
  expect(await page.evaluate(() => window.pointerRequests)).toBe(0);
  expect(errors).toEqual([]);
});
