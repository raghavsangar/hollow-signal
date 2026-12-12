import { test, expect } from '@playwright/test';

async function frames(page,n=2){
  const start=await page.evaluate(()=>window.__hollow.frames);
  await page.waitForFunction(count=>window.__hollow.frames>=count,start+n);
}
async function pressPad(page,i){
  await page.evaluate(i=>window.launchPad.buttons[i]={pressed:true,value:1},i);await frames(page);
  await page.evaluate(i=>window.launchPad.buttons[i]={pressed:false,value:0},i);await frames(page);
}
test('passenger launch has a working onboard helm, chase view, controller and dry northwest landing',async({page},info)=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    localStorage.setItem('hollow-signal-level-3-settings-v1',JSON.stringify({quality:'balanced',motion:false,brightness:115}));
    window.launchPad={index:0,id:'Launch helm controller',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.launchPad]});
  });
  await page.goto('/levels/3/?test=1');await expect(page.locator('#start')).toBeEnabled({timeout:90000});
  await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g}=window.__hollow,d=c.BOAT_DOCKS[0];
    Object.assign(g.player,d.board,{yaw:Math.atan2(d.board.x-d.berth.x,d.board.z-d.berth.z),pitch:.01});
  });
  await frames(page);await expect(page.locator('#interaction')).toContainText('Board passenger launch');
  await page.keyboard.press('KeyE');await frames(page);await expect(page.locator('#stance')).toContainText('HELM');
  const helm=await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{view,game:g}=window.__hollow;
    const model=view.scene.getObjectByName('passenger-launch');
    const wheel=model.getObjectByName('launch-wheel'),camera=view.camera.position;
    const center=wheel.getWorldPosition(camera.clone()).project(view.camera);
    return {eye:c.distance(camera,c.boatPoint(g.boat,c.HELM.x,c.HELM.z)),height:camera.y,
      visibleWheel:center.z<1&&Math.abs(center.x)<1&&Math.abs(center.y)<1,lamp:view.headlights.visible};
  });
  expect(helm.eye).toBeLessThan(.01);expect(helm.height).toBeGreaterThan(1.7);
  expect(helm.visibleWheel).toBe(true);expect(helm.lamp).toBe(true);
  await page.screenshot({path:info.outputPath('launch-helm.png')});
  await page.keyboard.down('KeyW');await page.waitForFunction(()=>window.__hollow.game.boat.speed>1);
  await page.keyboard.up('KeyW');await page.keyboard.press('KeyV');await frames(page);
  expect(await page.evaluate(()=>{const {game:g,view}=window.__hollow;return Math.hypot(view.camera.position.x-g.boat.x,view.camera.position.z-g.boat.z);})).toBeGreaterThan(8);
  await page.evaluate(()=>{window.launchPad.axes[0]=-.55;window.launchPad.axes[1]=-.87;});
  await page.waitForFunction(()=>window.__hollow.game.boat.rudder>.3&&window.__hollow.game.boat.speed>1.3);
  await page.evaluate(async()=>{window.launchPad.axes[0]=window.launchPad.axes[1]=0;
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(let i=0;i<80;i++)c.updateGame(g,{forward:.70},.05,world);
    g.player.yaw=g.boat.yaw-.95;g.player.pitch=-.10;
  });await frames(page);
  await page.screenshot({path:info.outputPath('launch-under-way.png')});
  await pressPad(page,11);await expect(page.locator('#stance')).toContainText('HELM');
  await expect(page.locator('#transport-brake')).toContainText('LB');
  // The simulation test pilots both complete crossings. Frame the northwest approach, then motor in and brake.
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g}=window.__hollow,d=c.BOAT_DOCKS[1];
    Object.assign(g.boat,c.boatPoint(d.berth,d.side*1.1,-62),{yaw:d.yaw+Math.PI,speed:2,rudder:0});
    g.player.yaw=g.boat.yaw;g.player.pitch=.015;
  });
  await frames(page);await page.screenshot({path:info.outputPath('launch-helm-northwest.png')});
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow,d=c.BOAT_DOCKS[1];
    for(let i=0;i<500&&c.distance(g.boat,d.berth)>4.4;i++)c.updateGame(g,{forward:.6},.05,world);
    window.launchPad.buttons[4]={pressed:true,value:1};
  });
  await page.waitForFunction(()=>window.__hollow.game.boat.speed===0);
  await page.evaluate(()=>window.launchPad.buttons[4]={pressed:false,value:0});
  await frames(page);await expect(page.locator('#interaction')).toContainText('Stream Landing');await pressPad(page,0);
  await expect(page.locator('#stance')).toHaveText('STANDING');await expect(page.locator('#interaction')).toContainText('Board passenger launch');
  expect(await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    return g.boat.moored===c.BOAT_DOCKS[1].id&&!c.blocked(g.player,world)&&c.floorHeight(g)>c.WATER_LEVEL;
  })).toBe(true);
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/Stream Landing/);
  await page.screenshot({path:info.outputPath('stream-gangway.png')});
  expect(errors).toEqual([]);
});
