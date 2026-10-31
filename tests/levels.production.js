import { test, expect } from '@playwright/test';

for (const level of [1, 2, 3]) {
  test(`built Level ${level} loads directly with textures, controls, its own save and no development hooks`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.addInitScript(() => {
      window.decodedRecordings = [];
      const decode = BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData = async function (...args) {
        const buffer = await decode.apply(this, args);
        window.decodedRecordings.push({ duration: buffer.duration,
          audible: buffer.getChannelData(0).some((sample) => Math.abs(sample) > 0.01) });
        return buffer;
      };
    });
    await page.goto('/');
    await page.locator(`#level-${level}`).click();
    await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
    await expect(page.locator('.edition')).toContainText(`LEVEL 0${level}`);
    await page.goto(`/levels/${level}/?test=1`);
    await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
    expect(await page.evaluate(() => window.__hollow)).toBeUndefined();
    const recordings = await page.evaluate(() => window.decodedRecordings);
    expect(recordings).toHaveLength(level === 2 ? 2 : level === 3 ? 1 : 0);
    for (const recording of recordings) {
      expect(recording.duration).toBeGreaterThan(1);
      expect(recording.audible).toBe(true);
    }
    await page.locator('#start').click();
    await page.waitForFunction(() => document.pointerLockElement !== null);
    await expect(page.locator('#hud')).toBeVisible();
    const position = await page.locator('#position').textContent();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1000);
    await page.keyboard.up('KeyW');
    await expect(page.locator('#position')).not.toHaveText(position);
    await page.keyboard.press('KeyM');
    await page.screenshot({ path: `test-results/production-level-${level}.png` });
    await page.keyboard.press('Escape');
    await page.locator('#pause-choose-level').click();
    await expect(page.locator('#level-1')).toBeVisible();
    expect(await page.evaluate(() => window.__levelSelector)).toBeUndefined();
    const key = level === 2 ? 'hollow-signal-save-v1' : `hollow-signal-level-${level}-save-v1`;
    if(level===3)expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)),key)).toEqual({version:1,checkpoint:'blackout'});
    else expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.found, key)).toEqual([]);
    await page.locator(`#level-${level}`).click();
    await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
    await expect(page.locator('#continue')).toBeVisible();
    await page.locator('#continue').click();
    await expect(page.locator('#hud')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
