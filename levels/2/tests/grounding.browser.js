import { test, expect } from '@playwright/test';

test('artifact foundations and steep-bank tree bases meet the rendered ground without moving landmarks or crowns', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.locator('#start').click();
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.keyboard.press('Escape');
  const result = await page.evaluate(async () => {
    const { RELICS, heightAt } = await import('/levels/2/src/core.js');
    const { Raycaster, Vector3, Matrix4 } = await import('/node_modules/three/build/three.module.js');
    const { view, world } = window.__hollow;
    view.scene.updateMatrixWorld(true);
    const ground = view.scene.getObjectByName('forest-ground');
    const ray = new Raycaster(), down = new Vector3(0, -1, 0);
    const groundAt = (x, z) => {
      ray.set(new Vector3(x, 80, z), down);
      const hit = ray.intersectObject(ground, false)[0];
      if (!hit) throw new Error('No rendered terrain beneath a support');
      return hit.point.y;
    };
    let maxPlinthGap = -Infinity, minTopClearance = Infinity, maxStoneError = 0, stoneCount = 0;
    for (const [index, relic] of RELICS.entries()) {
      const site = view.scene.getObjectByName(`relic-site-${index}`);
      if (site.position.x !== relic.x || site.position.z !== relic.z) throw new Error('Artifact moved');
      const plinth = site.getObjectByName('grounded-relic-plinth');
      const bottom = site.position.y + plinth.position.y - plinth.scale.y / 2;
      const top = site.position.y + plinth.position.y + plinth.scale.y / 2;
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const surface = groundAt(relic.x + Math.sin(angle) * 0.65, relic.z + Math.cos(angle) * 0.65);
        maxPlinthGap = Math.max(maxPlinthGap, bottom - surface);
        minTopClearance = Math.min(minTopClearance, top - surface);
      }
      for (const stone of site.children.filter((object) => object.name === 'grounded-offering-stone')) {
        stoneCount++;
        const position = stone.getWorldPosition(new Vector3());
        maxStoneError = Math.max(maxStoneError, Math.abs(position.y - groundAt(position.x, position.z) - 0.2));
      }
    }
    const worst = [...world.trees].map((tree) => {
      const center = heightAt(tree.x, tree.z);
      let gap = 0;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        gap = Math.max(gap, center - heightAt(tree.x + Math.sin(a) * tree.radius, tree.z + Math.cos(a) * tree.radius));
      }
      return { tree, gap };
    }).sort((a, b) => b.gap - a.gap).slice(0, 8);
    const chosen = new Set(worst.map(({ tree }) => tree));
    const matrix = new Matrix4();
    let maxTreeGap = -Infinity, maxOldTreeGap = 0, topError = 0, treeCount = 0, sampled = 0;
    for (const mesh of view.scene.children.filter((object) => object.name === 'grounded-forest-trunks')) {
      for (const [index, tree] of mesh.userData.trees.entries()) {
        mesh.getMatrixAt(index, matrix);
        const top = new Vector3(0, 0.5, 0).applyMatrix4(matrix);
        topError = Math.max(topError, Math.abs(top.y - heightAt(tree.x, tree.z) - tree.height));
        treeCount++;
        if (!chosen.has(tree)) continue;
        sampled++;
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          const bottom = new Vector3(Math.sin(a), -0.5, Math.cos(a)).applyMatrix4(matrix);
          const surface = groundAt(bottom.x, bottom.z);
          maxTreeGap = Math.max(maxTreeGap, bottom.y - surface);
          maxOldTreeGap = Math.max(maxOldTreeGap, heightAt(tree.x, tree.z) - surface);
        }
      }
    }
    return { maxPlinthGap, minTopClearance, maxStoneError, stoneCount, maxTreeGap, maxOldTreeGap, topError,
      treeCount, expectedTreeCount: world.trees.length, sampled };
  });
  expect(result.maxPlinthGap).toBeLessThan(-0.1);
  expect(result.minTopClearance).toBeGreaterThan(0.9);
  expect(result.maxStoneError).toBeLessThan(0.001);
  expect(result.stoneCount).toBe(42);
  expect(result.maxOldTreeGap).toBeGreaterThan(0.5, 'fixture must include visibly broken pre-fix slopes');
  expect(result.maxTreeGap).toBeLessThan(-0.1);
  expect(result.topError).toBeLessThan(0.00001);
  expect(result.treeCount).toBe(result.expectedTreeCount); expect(result.sampled).toBe(8);

  await page.evaluate(async () => {
    const { RELICS, heightAt } = await import('/levels/2/src/core.js');
    const { game, view } = window.__hollow, relic = RELICS[4];
    document.getElementById('pause').style.visibility = 'hidden';
    document.getElementById('chapter').style.display = 'none';
    Object.assign(game.player, { x: relic.x + 4, z: relic.z + 2 });
    const eye = heightAt(game.player.x, game.player.z) + 1.7;
    const target = view.scene.getObjectByName('relic-site-4').position;
    game.player.yaw = Math.atan2(game.player.x - target.x, game.player.z - target.z);
    game.player.pitch = Math.atan2(target.y + 0.9 - eye, Math.hypot(game.player.x - target.x, game.player.z - target.z));
    view.camera.position.set(game.player.x, eye, game.player.z);
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'test-results/level-2/grounded-riverside-artifact.png' });
  expect(errors).toEqual([]);
});
