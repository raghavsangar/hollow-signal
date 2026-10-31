import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import * as first from '../levels/1/src/core.js';
import * as second from '../levels/2/src/core.js';

function layout(core, world) {
  const { trees, bushes, rocks, logs, obstacles } = world;
  return { trees, bushes, rocks, logs, obstacles,
    bridges: core.BRIDGES, shrines: core.HUTS, relics: core.RELICS, flare: core.FLARE };
}
const signatures = [first, second].map((core) => createHash('sha256')
  .update(JSON.stringify(layout(core, core.createWorldData()))).digest('hex'));

async function assertLevel(page, level) {
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await expect(page.locator('.edition')).toContainText(`LEVEL 0${level}`);
  const actual = await page.evaluate(async (level) => {
    const core = await import(`/levels/${level}/src/core.js`);
    const { world, view } = window.__hollow;
    const { trees, bushes, rocks, logs, obstacles } = world;
    const value = { trees, bushes, rocks, logs, obstacles,
      bridges: core.BRIDGES, shrines: core.HUTS, relics: core.RELICS, flare: core.FLARE };
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
    return {
      hash: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(''),
      atmosphere: !!view.atmosphere,
      hut: !!view.scene.getObjectByName('old-flare-hut'),
      arches: view.scene.children.filter((object) => object.name.startsWith('stone-arch-')).length,
    };
  }, level);
  expect(actual).toEqual({ hash: signatures[level - 1], atmosphere: level === 2, hut: level === 2, arches: level === 2 ? 4 : 0 });
}

test('both exact worlds load, existing progress stays in Level 2 and saves/settings never cross levels', async ({ page }) => {
  test.setTimeout(300000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto('/?test=1');
  await page.evaluate(() => {
    localStorage.setItem('hollow-signal-save-v1', JSON.stringify({ found: [0, 2], shelter: 2, flare: { state: 'held' } }));
    localStorage.setItem('hollow-signal-settings-v1', JSON.stringify({ volume: 37, quality: 'low', motion: false }));
  });
  await page.goto('/levels/1/?test=1');
  await assertLevel(page, 1);
  await expect(page.locator('#continue')).toBeHidden();
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#volume')).toHaveValue('65');
  await page.locator('#volume').evaluate((input) => { input.value = 11; input.dispatchEvent(new Event('input')); });
  await page.locator('#settings .close-modal').click();
  await page.locator('#start').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.evaluate(async () => {
    const { RELICS } = await import('/levels/1/src/core.js');
    Object.assign(window.__hollow.game.player, RELICS[1]);
    window.__hollow.game.grace = 200;
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#relic-count')).toHaveText('1 / 6 RECOVERED');
  await page.keyboard.press('Escape');
  await page.locator('#pause-choose-level').click();
  await expect(page.locator('#level-2')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')))).toEqual({
    found: [0, 2], shelter: 2, flare: { state: 'held' },
  });
  await page.goto('/levels/2/?test=1');
  await assertLevel(page, 2);
  await expect(page.locator('#continue')).toBeVisible();
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#volume')).toHaveValue('37');
  await page.locator('#settings .close-modal').click();
  await page.locator('#continue').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  expect(await page.evaluate(() => {
    const { game } = window.__hollow;
    return { found: [...game.found], shelter: game.shelter, flare: game.flare.state, x: game.player.x, z: game.player.z };
  })).toEqual({ found: [0, 2], shelter: 2, flare: 'held', x: second.HUTS[2].x, z: second.HUTS[2].z });
  await page.keyboard.press('Escape');
  await page.locator('#pause-choose-level').click();
  await page.goto('/levels/1/?test=1');
  await assertLevel(page, 1);
  await expect(page.locator('#continue')).toBeVisible();
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#volume')).toHaveValue('11');
  await page.locator('#settings .close-modal').click();
  await page.locator('#continue').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  expect(await page.evaluate(() => [...window.__hollow.game.found])).toEqual([1]);
  await page.evaluate(() => {
    window.__hollow.game.phase = 'won';
    window.__hollow.game.events.push({ type: 'win' });
  });
  await expect(page.locator('#ending')).toBeVisible();
  await page.locator('#ending-choose-level').click();
  expect(await page.evaluate(() => localStorage.getItem('hollow-signal-level-1-save-v1'))).toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hollow-signal-save-v1')).found)).toEqual([0, 2]);
  expect(errors).toEqual([]);
});

async function ticks(page) {
  const start = await page.evaluate(() => (window.__levelSelector || window.__hollow).frames);
  await page.waitForFunction((start) => (window.__levelSelector || window.__hollow).frames >= start + 3, start);
}
async function button(page, id) {
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: true, value: 1 }; }, id);
  await ticks(page);
  await page.evaluate((id) => { window.testPad.buttons[id] = { pressed: false, value: 0 }; }, id);
  await ticks(page);
}

test('keyboard and controller can select either level and return without starting a game accidentally', async ({ page }) => {
  await page.addInitScript(() => {
    window.testPad = { index: 0, id: 'Level selector controller', connected: true, mapping: 'standard',
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.testPad] });
  });
  await page.goto('/?test=1');
  await page.keyboard.press('Tab');
  await expect(page.locator('#level-1')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#level-2')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#level-3')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.screenshot({ path: 'test-results/level-selector.png' });
  await page.keyboard.press('Enter');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await expect(page.locator('.edition')).toContainText('LEVEL 02');
  await expect(page.locator('#menu')).toBeVisible();
  await page.locator('#menu-choose-level').click();
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__levelSelector?.frames > 3);
  await button(page, 13);
  await expect(page.locator('#level-2')).toBeFocused();
  await button(page, 13);
  await expect(page.locator('#level-3')).toBeFocused();
  await button(page, 12);
  await button(page, 12);
  await expect(page.locator('#level-1')).toBeFocused();
  await page.locator('#level-1').evaluate((link) => { link.search = '?test=1'; });
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: true, value: 1 }; });
  await expect(page).toHaveURL(/\/levels\/1\/index.html\?test=1$/);
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('.edition')).toContainText('LEVEL 01');
  await ticks(page);
  await button(page, 0);
  await expect(page.locator('#hud')).toBeVisible();
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();
  await button(page, 9);
  await expect(page.locator('#pause')).toBeVisible();
  await button(page, 13); await button(page, 13); await button(page, 13);
  await expect(page.locator('#pause-choose-level')).toBeFocused();
  await page.evaluate(() => { window.testPad.buttons[0] = { pressed: true, value: 1 }; });
  await expect(page.locator('#level-1')).toBeVisible();
});
