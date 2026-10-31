import { test, expect } from '@playwright/test';

async function enterPaused(page) {
  await page.goto('/levels/2/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  await page.click('#start');
  await page.waitForFunction(() => document.pointerLockElement !== null);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await page.evaluate(() => {
    document.getElementById('pause').style.visibility = 'hidden';
    document.getElementById('chapter').style.display = 'none';
    window.__hollow.game.grace = 0;
  });
}

test('rituals, impossible footprints, weathering and keeper props render without moving cover; wards remain safe', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await enterPaused(page);
  const details = await page.evaluate(async () => {
    const { HUTS, updateGame, saveGame, heightAt } = await import('/levels/2/src/core.js');
    const { game, world, view } = window.__hollow, { atmosphere } = view;
    const geometry = JSON.stringify(world.obstacles), shrine = HUTS[0];
    Object.assign(game.player, { ...shrine, yaw: 0, pitch: 0 });
    Object.assign(game.enemy, { x: shrine.x + 8, z: shrine.z, mode: 'roam', route: [] });
    updateGame(game, {}, 0, world);
    game.elapsed = 20;
    const saved = JSON.stringify(saveGame(game)), enemy = JSON.stringify(game.enemy);
    view.camera.position.set(shrine.x, heightAt(shrine.x, shrine.z) + 1.7, shrine.z);
    view.animate(900, game);
    const enemyUnchanged = JSON.stringify(game.enemy) === enemy;
    const reacting = view.scene.getObjectByName('shrine-01');
    const papers = [];
    reacting.traverse((o) => { if (o.userData.restAngle !== undefined) papers.push(o.rotation.x); });
    const warm = view.scene.children.find((o) => o.isPointLight && o.position.x === shrine.x && o.position.z === shrine.z);
    const dimmed = warm.intensity;
    Object.assign(game.enemy, { x: 200, z: 200 }); view.animate(901, game);
    const bright = warm.intensity;
    const ritual = atmosphere.rituals[0];
    Object.assign(game.player, { x: ritual.site.position.x, z: ritual.site.position.z + 6, yaw: 0, pitch: -0.08 });
    view.camera.position.set(game.player.x, ritual.site.position.y + 1.7, game.player.z);
    view.camera.lookAt(ritual.site.position.clone().add({ x: 0, y: 1.2, z: 0 }));
    view.animate(902, game);
    const before = ritual.statue.rotation.y;
    game.found.add(0); view.animate(903, game);
    const watched = ritual.statue.rotation.y;
    view.camera.rotation.y += Math.PI; view.animate(904, game);
    const turned = ritual.statue.rotation.y, pathAngle = ritual.pathAngle;
    const changed = ritual.extras.visible && ritual.flames.every((f) => !f.visible);
    game.found.clear(); view.animate(905, game);
    const reset = !ritual.extras.visible && ritual.flames.every((f) => f.visible);
    const props = ['impossible-footprints', 'peeling-lighthouse', 'rain-puddles', 'cold-meal',
      'muddy-boots', 'scratched-out-portrait', 'chair-facing-door'];
    const face = view.scene.getObjectByName('living-face');
    Object.assign(game.enemy, { x: game.player.x, z: game.player.z - 8, mode: 'roam' });
    view.camera.lookAt(game.enemy.x, ritual.site.position.y + 2, game.enemy.z); view.animate(906, game);
    const rotation = face.rotation.toArray(), shaderTime = face.material.userData.shader?.uniforms.ghostTime.value;
    view.animate(1500, game);
    return { safe: game.safe, collisionUnchanged: JSON.stringify(world.obstacles) === geometry,
      saveUnchanged: JSON.stringify(saveGame(game)) === saved, enemyUnchanged,
      papers, dimmed, bright, before, watched, turned, pathAngle, changed, reset,
      props: props.map((name) => !!view.scene.getObjectByName(name)),
      rituals: atmosphere.rituals.length,
      pauseStable: JSON.stringify(face.rotation.toArray()) === JSON.stringify(rotation),
      shaderTime, shaderPaused: face.material.userData.shader?.uniforms.ghostTime.value === shaderTime };
  });
  expect(details.safe).toBe(true);
  expect(details.collisionUnchanged).toBe(true); expect(details.saveUnchanged).toBe(true);
  expect(details.enemyUnchanged).toBe(true);
  expect(details.papers).toHaveLength(16); expect(details.papers.every((p) => p < -0.4)).toBe(true);
  expect(details.dimmed).toBeLessThan(details.bright); expect(details.dimmed).toBeGreaterThan(10);
  expect(details.before).toBe(details.watched); expect(details.turned).toBe(details.pathAngle);
  expect(details.changed).toBe(true); expect(details.reset).toBe(true);
  expect(details.props.every(Boolean)).toBe(true); expect(details.rituals).toBe(6);
  expect(details.pauseStable).toBe(true); expect(details.shaderTime).toBe(20); expect(details.shaderPaused).toBe(true);
  await page.evaluate(() => {
    const { game, view } = window.__hollow, ritual = view.atmosphere.rituals[0];
    Object.assign(game.player, { x: ritual.site.position.x, z: ritual.site.position.z + 6, yaw: 0, pitch: -0.03 });
    Object.assign(game.enemy, { x: -200, z: -200 });
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/level-2/haunting-ritual.png' });
  await page.evaluate(async () => {
    const { HUTS } = await import('/levels/2/src/core.js'), { game } = window.__hollow, shrine = HUTS[0];
    Object.assign(game.player, { x: shrine.x + 7, z: shrine.z + 8, yaw: Math.atan2(7, 8), pitch: 0.12 });
    Object.assign(game.enemy, { x: shrine.x - 8, z: shrine.z });
    const { audio } = window.__hollow; await audio.start(); audio.nextWardBell = 0; audio.update(game, 20);
  });
  expect(await page.evaluate(() => window.__hollow.audio.wardBellCount)).toBeGreaterThan(0);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/level-2/haunting-shrine.png' });
  await page.evaluate(async () => {
    const { BEACON } = await import('/levels/2/src/core.js'), { game } = window.__hollow;
    game.phase = 'climbing'; game.climb = 0;
    Object.assign(game.player, { x: BEACON.x, z: BEACON.z + 3.45, yaw: -0.05, pitch: -0.23 });
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/level-2/haunting-keeper.png' });
  await page.evaluate(async () => {
    const { game, view } = window.__hollow;
    const tree = view.scene.getObjectByName('footprint-trail').userData.tree;
    game.phase = 'playing';
    Object.assign(game.player, { x: tree.x + Math.sin(tree.angle) * 5, z: tree.z + Math.cos(tree.angle) * 5,
      yaw: tree.angle, pitch: -0.18 });
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/level-2/haunting-footprints.png' });
  expect(errors).toEqual([]);
});

test('water apparition renders only in the reflection, obeys cooldown and settings, and silhouettes follow the sweep', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await enterPaused(page);
  const reflection = await page.evaluate(async () => {
    const { BRIDGES, heightAt } = await import('/levels/2/src/core.js');
    const { game, view } = window.__hollow, bridge = BRIDGES[0], a = view.atmosphere;
    Object.assign(game.player, { x: bridge.x, z: bridge.z + 2.8, yaw: Math.PI, pitch: -0.65 });
    Object.assign(game.enemy, { x: 220, z: 220, mode: 'roam' });
    game.elapsed = 20;
    view.camera.position.set(game.player.x, heightAt(game.player.x, game.player.z) + 1.7, game.player.z);
    view.camera.rotation.set(game.player.pitch, game.player.yaw, 0, 'YXZ');
    window.reflectionDraws = [];
    a.reflection.onBeforeRender = (renderer, scene, camera) => window.reflectionDraws.push(camera === view.camera);
    view.animate(20, game);
    game.elapsed = 21.2; view.animate(21.2, game); view.animate(21.2, game); view.animate(21.2, game);
    return { active: a.reflectionActive, mainVisible: a.reflection.visible, draws: window.reflectionDraws,
      opacity: a.reflection.material.opacity };
  });
  expect(reflection.active).toBe(true); expect(reflection.mainVisible).toBe(false);
  expect(reflection.opacity).toBeGreaterThan(0.6);
  expect(reflection.draws.length).toBeGreaterThan(0);
  expect(reflection.draws.every((main) => !main)).toBe(true);
  const reflectionPixels = await page.evaluate(async () => {
    const { view } = window.__hollow, face = view.atmosphere.reflection;
    const opacity = face.material.opacity;
    for (let i = 0; i < 6; i++) view.composer.render();
    const shown = view.renderer.domElement.toDataURL();
    face.material.opacity = 0;
    for (let i = 0; i < 6; i++) view.composer.render();
    const hidden = view.renderer.domElement.toDataURL();
    face.material.opacity = opacity;
    for (let i = 0; i < 6; i++) view.composer.render();
    const images = [new Image(), new Image()]; images[0].src = shown; images[1].src = hidden;
    await Promise.all(images.map((image) => image.decode()));
    const c = document.createElement('canvas'); c.width = images[0].width; c.height = images[0].height;
    const context = c.getContext('2d'), pixels = images.map((image) => {
      context.drawImage(image, 0, 0);
      return context.getImageData(c.width / 2 - 140, c.height / 2 - 140, 280, 280).data;
    });
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) if (Math.abs(pixels[0][i] - pixels[1][i]) > 4) changed++;
    return changed;
  });
  expect(reflectionPixels, 'The reflected face must be visible in the actual water image').toBeGreaterThan(300);
  await page.screenshot({ path: 'test-results/level-2/haunting-water.png' });
  const controls = await page.evaluate(() => {
    const { game, view } = window.__hollow, a = view.atmosphere;
    const position = a.reflection.position.toArray();
    view.animate(900, game);
    const frozen = a.reflectionActive && JSON.stringify(position) === JSON.stringify(a.reflection.position.toArray());
    game.player.yaw += 0.5; view.animate(22, game);
    const turnedAway = !a.reflectionActive;
    game.player.yaw -= 0.5; game.elapsed = 25; view.animate(25, game);
    const cooldown = !a.reflectionActive;
    view.configure({ quality: 'low', motion: false, brightness: 100, scares: false });
    game.elapsed = 100; view.animate(100, game);
    const disabled = !a.reflectionActive && a.silhouettes.every((s) => !s.visible);
    const fogCount = a.lowMist.filter(({ sprite }) => sprite.visible).length;
    view.configure({ quality: 'high', motion: false, brightness: 100, scares: true }); view.animate(101, game);
    const fogHigh = a.lowMist.filter(({ sprite }) => sprite.visible).length;
    return { frozen, turnedAway, cooldown, disabled, fogCount, fogHigh };
  });
  expect(controls.frozen).toBe(true); expect(controls.turnedAway).toBe(true);
  expect(controls.cooldown).toBe(true); expect(controls.disabled).toBe(true);
  expect(controls.fogHigh).toBeGreaterThan(controls.fogCount);
  const sweep = await page.evaluate(async () => {
    const { BEACON, heightAt, blocked, riverBlocked, lineOfSight } = await import('/levels/2/src/core.js');
    const { game, view, world } = window.__hollow, figure = view.atmosphere.silhouettes[0];
    const point = figure.position;
    let eye;
    for (let i = 0; i < 64 && !eye; i++) {
      const angle = i * Math.PI / 32;
      const p = { x: point.x + Math.sin(angle) * 35, z: point.z + Math.cos(angle) * 35 };
      if (!blocked(p, world.obstacles) && !riverBlocked(p)
        && lineOfSight(p, point, world.obstacles, 1.7, 1.45, true)) eye = { ...p, yaw: angle };
    }
    if (!eye) throw new Error('No clear view of sweep silhouette');
    Object.assign(game.player, eye, { pitch: Math.atan2(point.y - heightAt(eye.x, eye.z) - 1.7, 35) });
    view.camera.position.set(game.player.x, heightAt(game.player.x, game.player.z) + 1.7, game.player.z);
    view.camera.lookAt(point);
    const bearing = (Math.atan2(BEACON.z - point.z, point.x - BEACON.x) + Math.PI * 2) % (Math.PI * 2);
    game.elapsed = bearing / (Math.PI * 2) * 120;
    view.animate(game.elapsed, game);
    const lit = figure.visible && figure.material.opacity > 0.5;
    game.elapsed += 5; view.animate(game.elapsed, game);
    const dark = !figure.visible;
    game.elapsed -= 5; view.animate(game.elapsed, game);
    view.composer.render();
    const shown = view.renderer.domElement.toDataURL();
    figure.visible = false; view.composer.render();
    const hidden = view.renderer.domElement.toDataURL();
    figure.visible = true; view.composer.render();
    const images = [new Image(), new Image()]; images[0].src = shown; images[1].src = hidden;
    await Promise.all(images.map((image) => image.decode()));
    const c = document.createElement('canvas'); c.width = images[0].width; c.height = images[0].height;
    const context = c.getContext('2d'), pixels = images.map((image) => {
      context.drawImage(image, 0, 0);
      return context.getImageData(c.width / 2 - 100, c.height / 2 - 100, 200, 200).data;
    });
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) if (Math.abs(pixels[0][i] - pixels[1][i]) > 3) changed++;
    return { lit, dark, changed };
  });
  expect(sweep.lit).toBe(true); expect(sweep.dark).toBe(true);
  expect(sweep.changed, 'A beam-lit silhouette must be visible between real tree meshes').toBeGreaterThan(20);
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/level-2/haunting-sweep.png' });
  expect(errors).toEqual([]);
});
