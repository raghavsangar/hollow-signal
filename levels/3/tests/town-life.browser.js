import { test, expect } from '@playwright/test';

async function frames(page, count = 4) {
  const start = await page.evaluate(() => window.__hollow.frames);
  await page.waitForFunction(({ start, count }) => window.__hollow.frames >= start + count, { start, count });
}

test('Town Life renders seasons, visible moon, dim colored lanterns, unified map, and in-game Story/Town Life switch', async ({ page }) => {
  test.setTimeout(300000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.addInitScript(() => {
    localStorage.setItem('hollow-signal-level-3-settings-v1', JSON.stringify({ quality: 'balanced', motion: true, brightness: 105 }));
  });
  await page.goto('/levels/3/?test=1');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 90000 });
  // No Story vs Town Life switch in the title menu; only Day/Night + Season + Weather + single Start
  await expect(page.locator('#start-town')).toHaveCount(0);
  await expect(page.locator('#continue-town')).toHaveCount(0);
  await expect(page.locator('#menu-time')).toBeVisible();
  await expect(page.locator('#menu-season')).toBeVisible();
  await page.locator('#start').click();
  await frames(page, 4);

  // Check casual HUD (no "explore..." prompt) and visible moon over the northern lake sky at night (21:30)
  await page.evaluate(() => { window.__hollow.game.player.pitch = 0.14; });
  await frames(page, 3);
  await page.screenshot({ path: 'test-results/town-life-starry-moon.png', style: 'body > :not(#scene) { visibility:hidden !important; }' });
  const nightView = await page.evaluate(() => {
    const s = window.__hollow.view.scene, cam = window.__hollow.view.camera;
    const moon = s.getObjectByName('town-moon');
    const dir = moon ? moon.position.clone().sub(cam.position).normalize() : null;
    const proj = moon ? moon.position.clone().project(cam) : null;
    return {
      objective: document.getElementById('objective-text')?.textContent || '',
      detail: document.getElementById('objective-detail')?.textContent || '',
      subtitle: document.getElementById('subtitle')?.textContent || '',
      moonVisible: !!moon?.visible,
      moonInNorth: (dir?.z ?? 1) < -0.5,
      moonInView: !!proj && proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1,
      moonDist: moon ? moon.position.distanceTo(cam.position) : 0,
    };
  });
  expect(nightView.objective.toLowerCase()).not.toContain('explore');
  expect(nightView.detail.toLowerCase()).not.toContain('explore');
  expect(nightView.subtitle.toLowerCase()).not.toContain('explore');
  expect(nightView.moonVisible).toBe(true);
  expect(nightView.moonInNorth).toBe(true);
  expect(nightView.moonInView).toBe(true);
  expect(nightView.moonDist).toBeGreaterThan(4000);

  // 1. Golden hour at Lantern Quay Market — check dim colored paper lanterns
  const golden = await page.evaluate(async () => {
    const c = await import('/levels/3/src/core.js');
    const { setTownPreset } = await import('/levels/3/src/town-life.js');
    const { game: g, view } = window.__hollow;
    setTownPreset(g, { hour: 18.0, season: 'spring', weather: 'sunny', festival: false });
    const p = c.LANTERN_MARKET.path[2], q = c.LANTERN_MARKET.path[14];
    Object.assign(g.player, {
      x: p.x, z: p.z, towerY: null,
      yaw: Math.atan2(p.x - q.x, p.z - q.z),
      pitch: 0.05,
    });
    view.animate(g.elapsed, g);
    const market = view.scene.getObjectByName('lantern-quay-market');
    let silk;
    market.traverse(o => { if (o.material?.emissiveMap) silk = o.material; });
    return {
      silkEmissive: silk?.emissiveIntensity ?? 0,
      hasCivic: !!view.scene.getObjectByName('stillwater-civic-landmarks')?.visible,
      hasBoathouse: !!view.scene.getObjectByName('lantern-quay-boathouse')?.visible,
      hasResidents: !!view.scene.getObjectByName('town-life-districts'),
      hasAtmosphere: !!view.scene.getObjectByName('town-atmosphere'),
      hasIsland: !!view.scene.getObjectByName('heron-isle-scenery'),
      hasIslandDock: !!view.scene.getObjectByName('launch-dock-heron-isle'),
    };
  });
  expect(golden.silkEmissive).toBeGreaterThan(0.15);
  expect(golden.silkEmissive).toBeLessThan(0.5);
  expect(golden.hasCivic).toBe(true);
  expect(golden.hasBoathouse).toBe(true);
  expect(golden.hasResidents).toBe(true);
  expect(golden.hasAtmosphere).toBe(true);
  expect(golden.hasIsland).toBe(true);
  expect(golden.hasIslandDock).toBe(true);
  await frames(page, 4);
  await page.screenshot({ path: 'test-results/town-life-golden-hour.png', style: 'body > :not(#scene) { visibility:hidden !important; }' });

  // 2. Summer Festival evening — square lanterns + fireworks + Yatai stall
  await page.evaluate(async () => {
    const { setTownPreset } = await import('/levels/3/src/town-life.js');
    const { TOWN_PLACES } = await import('/levels/3/src/residents.js');
    const { game: g } = window.__hollow;
    setTownPreset(g, { hour: 19.75, season: 'summer', weather: 'sunny', festival: true });
    const sq = TOWN_PLACES.square;
    Object.assign(g.player, { x: sq.x - 10, z: sq.z - 2, yaw: -0.95, pitch: 0.14 });
  });
  await frames(page, 6);
  await page.screenshot({ path: 'test-results/town-life-summer-festival.png', style: 'body > :not(#scene) { visibility:hidden !important; }' });

  // 3. Winter Night — snowy rooftops, footprints, shore ice, warm lit windows
  await page.evaluate(async () => {
    const { setTownPreset } = await import('/levels/3/src/town-life.js');
    const { game: g, world } = window.__hollow;
    const { updateGame } = await import('/levels/3/src/core.js');
    setTownPreset(g, { hour: 21.5, season: 'winter', weather: 'snowy', festival: false });
    Object.assign(g.player, { x: -82, z: 326, yaw: 2.3, pitch: 0.02 });
    for (let i = 0; i < 30; i++) updateGame(g, { forward: 0.8 }, 0.05, world);
  });
  await frames(page, 4);
  await page.screenshot({ path: 'test-results/town-life-winter-night.png', style: 'body > :not(#scene) { visibility:hidden !important; }' });

  // 4. Test Family Album journal (J) + in-game switch to Story & Blackout and back to Town Life
  await page.evaluate(async () => {
    const { DISCOVERIES } = await import('/levels/3/src/town-activities.js');
    const { game: g, world } = window.__hollow;
    const { interact } = await import('/levels/3/src/core.js');
    Object.assign(g.player, DISCOVERIES[8].point);
    interact(g, world);
  });
  await frames(page);
  await expect(page.locator('#reading')).toBeVisible();
  await expect(page.locator('#document-title')).toContainText('Heron Isle');
  await page.locator('#close-reading').click();
  await page.waitForFunction(()=>!!document.pointerLockElement);
  await expect(page.locator('#inventory')).toContainText('J: ALMANAC');
  await page.keyboard.press('KeyJ');
  await expect(page.locator('#document-title')).toContainText('Stillwater Almanac');
  await expect(page.locator('#journal-nav')).toBeHidden();
  await page.keyboard.press('KeyJ');await page.waitForFunction(()=>!!document.pointerLockElement);

  const townMapCaption = await page.locator('#map-caption').textContent();

  // Switch to Story & Blackout strictly in-game via Pause menu (#mode-switch)
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await expect(page.locator('#mode-switch')).toContainText('START STORY & BLACKOUT');
  await page.locator('#mode-switch').click();
  await expect(page.locator('#briefing-story')).toContainText('your father');
  expect(await page.evaluate(()=>window.__hollow.paused)).toBe(true);
  await page.locator('#briefing-next').click();
  await expect(page.locator('#briefing-title')).toContainText('gold marker');
  await page.locator('#briefing-next').click();
  await expect(page.locator('#briefing-keys')).toContainText('J opens the journal');
  await page.locator('#briefing-next').click();
  await frames(page, 3);
  const campaignState = await page.evaluate(() => ({
    hasTownAtmo: !!window.__hollow.view.scene.getObjectByName('town-atmosphere'),
    civicVisible: window.__hollow.view.scene.getObjectByName('stillwater-civic-landmarks')?.visible ?? false,
    boathouseVisible: window.__hollow.view.scene.getObjectByName('lantern-quay-boathouse')?.visible ?? false,
    districtsVisible: window.__hollow.view.scene.getObjectByName('town-life-districts')?.visible ?? false,
    townPropsVisible: window.__hollow.view.scene.getObjectByName('town-life-props')?.visible ?? false,
    life: window.__hollow.game?.life ?? null,
    stage: window.__hollow.game?.stage,
    power: window.__hollow.game?.power,
    mapCaption: document.getElementById('map-caption')?.textContent,
  }));
  expect(campaignState.hasTownAtmo).toBe(false);
  expect(campaignState.civicVisible).toBe(true);
  expect(campaignState.boathouseVisible).toBe(true);
  expect(campaignState.districtsVisible).toBe(false);
  expect(campaignState.townPropsVisible).toBe(false);
  expect(campaignState.life).toBeNull();
  expect(campaignState.stage).toBe('arrival');
  expect(campaignState.power).toBe(true);
  expect(campaignState.mapCaption).toBe(townMapCaption);

  await page.evaluate(() => {
    window.__hollow.game.player.pitch = 0.55;
  });
  await frames(page, 3);
  await page.screenshot({ path: 'test-results/town-campaign-night-sky.png', style: 'body > :not(#scene) { visibility:hidden !important; }' });

  // Switch back to Town Life in-game via Pause menu (#mode-switch)
  await page.keyboard.press('Escape');
  await expect(page.locator('#mode-switch')).toContainText('SWITCH TO TOWN LIFE');
  await page.locator('#mode-switch').click();
  await frames(page, 3);
  expect(await page.evaluate(() => !!window.__hollow.game?.life)).toBe(true);

  // 5. Verify Komorebi Yokocho, Torii Stall Steps overlooking the lake, Pine Cedar Shrine & all 6 piers render cleanly
  const views = ['yokocho-night', 'yokocho-torii-lake', 'temple-stairs', 'pine-cedar-shrine'];
  for (const [idx, label] of views.entries()) {
    await page.evaluate(async ([idx]) => {
      const c = await import('/levels/3/src/core.js');
      const t = await import('/levels/3/src/town-life.js');
      const { game: g } = window.__hollow;
      let p, q, y;
      if (idx === 0) {
        t.setTownPreset(g, { hour: 21.0, season: 'summer', weather: 'rainy', festival: false });
        p = c.YOKOCHO_MARKET.at(8); q = c.YOKOCHO_MARKET.at(32); y = c.walkHeightAt(q.x, q.z) + 2.1;
      } else if (idx === 1) {
        t.setTownPreset(g, { hour: 10.5, season: 'summer', weather: 'sunny', festival: false });
        p = c.YOKOCHO_MARKET.at(51); q = c.shorePoint(2.29, -40); y = 2.0;
      } else if (idx === 2) {
        t.setTownPreset(g, { hour: 14.0, season: 'spring', weather: 'sunny', festival: false });
        p = c.YOKOCHO_MARKET.at(64); q = c.YOKOCHO_MARKET.templeTop; y = q.y + 5.0;
      } else {
        t.setTownPreset(g, { hour: 17.5, season: 'autumn', weather: 'sunny', festival: false });
        p = c.PINE_SHRINE.at(c.PINE_SHRINE.d0 + 8); q = c.PINE_SHRINE.sanctuary; y = q.y + 2.5;
      }
      Object.assign(g.player, {
        x: p.x, z: p.z, towerY: null,
        yaw: Math.atan2(p.x - q.x, p.z - q.z),
        pitch: Math.atan2(y - (c.walkHeightAt(p.x, p.z) + 1.7), c.distance(p, q)),
      });
    }, [idx]);
    await frames(page, 4);
    await page.screenshot({ path: `test-results/town-${label}.png`, style: 'body > :not(#scene) { visibility:hidden !important; }' });
  }
  const ruralCheck = await page.evaluate(async () => {
    const c = await import('/levels/3/src/core.js');
    const s = window.__hollow.view.scene;
    return {
      docks: c.ALL_DOCKS.map(d => !!s.getObjectByName('launch-dock-' + d.id)),
      yokocho: !!s.getObjectByName('komorebi-yokocho'),
      pineShrine: !!s.getObjectByName('pine-cedar-shrine'),
      poles: !!s.getObjectByName('rural-utility-poles'),
      noTrain: !s.getObjectByName('quay-timetable-shuttle'),
      bikeCount: window.__hollow.game.life.bikes?.length ?? 0,
    };
  });
  expect(ruralCheck.docks.every(Boolean)).toBe(true);
  expect(ruralCheck.docks.length).toBe(6);
  expect(ruralCheck.yokocho).toBe(true);
  expect(ruralCheck.pineShrine).toBe(true);
  expect(ruralCheck.poles).toBe(true);
  expect(ruralCheck.noTrain).toBe(true);
  expect(ruralCheck.bikeCount).toBeGreaterThanOrEqual(8);

  // Verify bicycle stays strictly 1P (no 3P) and handlebars stay locked to driving direction when camera turns
  const bikeTest = await page.evaluate(async () => {
    const c = await import('/levels/3/src/core.js');
    const { BIKE_DOCK } = await import('/levels/3/src/town-activities.js');
    const { game: g, world, view } = window.__hollow;
    g.life.cycling = false;
    Object.assign(g.player, { x: BIKE_DOCK.x, z: BIKE_DOCK.z, towerY: null });
    c.interact(g, world);
    const bikeYaw0 = g.life.bike.yaw;
    g.player.yaw = bikeYaw0 + 0.85;
    view.animate(g.elapsed, g);
    const bikeMesh = view.scene.getObjectByName('town-rental-bicycle');
    const toggled3p = c.toggleDrivingView(g);
    const cam3p = c.drivingCamera(g, world);
    const handleDiff = Math.abs(Math.atan2(Math.sin(bikeMesh.rotation.y - bikeYaw0), Math.cos(bikeMesh.rotation.y - bikeYaw0)));
    c.interact(g, world);
    return { toggled3p, has3pCam: !!cam3p, handleDiff, noCamChildBike: !view.camera.getObjectByName('town-bike-handlebar') };
  });
  expect(bikeTest.toggled3p).toBe(false);
  expect(bikeTest.has3pCam).toBe(false);
  expect(bikeTest.handleDiff).toBeLessThan(0.01);
  expect(bikeTest.noCamChildBike).toBe(true);

  // 6. Verify menu Day/Night + Season selectors apply on entry and HUD button (#ingame-mode-btn) switches to Story
  await page.keyboard.press('Escape');
  await page.locator('#quit').click();
  await expect(page.locator('#menu')).toBeVisible();
  await page.selectOption('#menu-time', '18');
  await page.selectOption('#menu-season', 'autumn');
  await page.selectOption('#menu-weather', 'sunny');
  await expect(page.locator('#menu .eyebrow')).toContainText('18:00 · AUTUMN · SUNNY');
  await page.locator('#start').click();
  await frames(page, 2);
  const selectedTown = await page.evaluate(async () => {
    const { townNow } = await import('/levels/3/src/town-life.js');
    return townNow(window.__hollow.game.life);
  });
  expect(selectedTown.season).toBe('autumn');
  expect(Math.round(selectedTown.hour)).toBe(18);
  await page.keyboard.press('KeyK');
  await frames(page, 2);
  const storyStarted = await page.evaluate(() => ({
    life: window.__hollow.game?.life ?? null,
    stage: window.__hollow.game?.stage,
    power: window.__hollow.game?.power,
  }));
  expect(storyStarted.life).toBeNull();
  expect(storyStarted.stage).toBe('blackout');
  expect(storyStarted.power).toBe(false);

  expect(errors).toEqual([]);
});
