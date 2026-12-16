import { test, expect } from '@playwright/test';

async function frames(page, count=3) {
  const start=await page.evaluate(()=>window.__hollow.frames);
  await page.waitForFunction(({start,count})=>window.__hollow.frames>=start+count,{start,count});
}
async function advance(page,seconds,input={}) {
  await page.evaluate(async({seconds,input})=>{
    const {updateGame}=await import('/levels/3/src/core.js'),{game,world}=window.__hollow;
    for(let i=0;i<Math.round(seconds/.05);i++)updateGame(game,input,.05,world);
    game.events=game.events.filter(e=>e.type!=='step');
  },{seconds,input});await frames(page);
}
async function boot(page) {
  await page.goto('/levels/3/?test=1');
  await expect(page.locator('#start')).toBeEnabled({timeout:90000});
  await page.waitForFunction(()=>window.__hollow?.frames>2);
}
async function startStory(page) {
  await page.locator('#start').click();
  await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.keyboard.press('Escape');
  await page.locator('#mode-switch').click();
  await page.locator('#briefing-skip').click();
  await page.waitForFunction(()=>!!document.pointerLockElement&&!window.__hollow.game.life);
}
async function shot(page,name) {
  await frames(page,5);await page.screenshot({path:`test-results/town-${name}.png`});
}
async function pressPad(page,id) {
  await page.evaluate(id=>window.testPad.buttons[id]={pressed:true,value:1},id);await frames(page);
  await page.evaluate(id=>window.testPad.buttons[id]={pressed:false,value:0},id);await frames(page);
}

test('Lantern Quay, the alpine castle and the lakeshore chapel render in the playable survey',async({page})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await startStory(page);
  for(const place of ['lantern-quay','crown-bridge','lake-gallery','chapel']){
    await page.evaluate(async place=>{
      const c=await import('/levels/3/src/core.js'),{game:g}=window.__hollow,r=c.RIDGE_CASTLE,m=c.LANTERN_MARKET;
      const locations={
        'lantern-quay':[m.path[1],m.path[13],m.deck+2.55],
        'crown-bridge':[r.trail[9],r,r.level+16],
        'lake-gallery':[{x:r.gallery.x+r.gallery.w/2-.75,z:r.gallery.z+r.gallery.d/2-.8},{x:0,z:0},1],
        chapel:[c.shorePoint(-2.165,8.5),c.LAKE_CHAPEL,c.heightAt(c.LAKE_CHAPEL.x,c.LAKE_CHAPEL.z)+8],
      };
      const [p,q,y]=locations[place];g.stage='complete';g.restoredAt=null;g.power=true;
      Object.assign(g.player,{x:p.x,z:p.z,towerY:null,yaw:Math.atan2(p.x-q.x,p.z-q.z),
        pitch:Math.atan2(y-(c.walkHeightAt(p.x,p.z)+1.7),c.distance(p,q))});
    },place);
    await frames(page,4);
    await page.screenshot({path:`test-results/town-${place}.png`,style:'body > :not(#scene) { visibility:hidden !important; }'});
  }
  const lights=await page.evaluate(()=>{
    const {view,game:g}=window.__hollow,m=view.scene.getObjectByName('lantern-quay-market');
    let silk;m.traverse(o=>{if(o.material?.emissiveMap)silk=o.material;});
    const on=silk.emissiveIntensity;view.animate(g.elapsed,{...g,power:false});
    return {on,off:silk.emissiveIntensity,stream:!!view.scene.getObjectByName('spring-to-lake-cascade')};
  });
  expect(lights.on).toBeGreaterThan(0);expect(lights.off).toBe(0);expect(lights.stream).toBe(true);
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/Lantern Quay Market.*Highmere Castle/);
  expect(errors).toEqual([]);
});

test('ornamental globe lamps light the promenade and town, black out and return with the power',async({page})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  const geometry=await page.evaluate(()=>{
    const {view,world,game:g}=window.__hollow,scene=view.scene;
    g.stage='complete';g.restoredAt=null;
    const single=world.streetLamps.filter(l=>l.kind==='promenade').length;
    const double=world.streetLamps.length-single;
    return {
      single,double,
      promenade:scene.getObjectByName('promenade-lamp-posts').count,
      street:scene.getObjectByName('street-lamp-posts').count,
      bulbs:scene.getObjectByName('street-lamp-globes').count,
      pads:scene.getObjectByName('street-lamp-foundations').count,
      lightBudget:view.streetLights.length,
    };
  });
  expect(geometry.promenade).toBe(geometry.single);expect(geometry.street).toBe(geometry.double);
  expect(geometry.bulbs).toBe(geometry.single+geometry.double*2);
  expect(geometry.pads).toBe(geometry.single+geometry.double);
  expect(geometry.lightBudget).toBeLessThanOrEqual(16);
  for(const route of ['marine-1','terrace-0','terrace-1','terrace-2','hairpin-0']){
    await page.evaluate(async route=>{
      const c=await import('/levels/3/src/core.js'),{world,game:g}=window.__hollow;
      const lamps=world.streetLamps.filter(l=>l.route===route),lamp=lamps[Math.floor(lamps.length/2)];
      const dx=Math.sin(lamp.yaw),dz=Math.cos(lamp.yaw);
      let p={x:lamp.x+dz*3.1,z:lamp.z-dx*3.1};
      if(lamp.kind==='street'){
        let closest=Infinity;
        for(const road of c.ROADS)for(let i=1;i<road.length;i++){
          const a=road[i-1],b=road[i],t=c.segmentProgress(lamp,a,b);
          const q={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},distance=c.distance(q,lamp);
          if(distance<closest){closest=distance;p=q;}
        }
      }
      Object.assign(g.player,{x:p.x-dx*9,z:p.z-dz*9,yaw:Math.atan2(-dx,-dz),pitch:.08,towerY:null});
      g.place='town';g.power=true;g.restoredAt=null;g.stage='complete';
    },route);
    await shot(page,`ornamental-${route}`);
    expect(await page.evaluate(()=>window.__hollow.view.streetLights.some(l=>l.intensity>0))).toBe(true);
  }
  const power=await page.evaluate(()=>{
    const {view,game:g}=window.__hollow,bulbs=view.scene.getObjectByName('street-lamp-globes');
    const halos=view.scene.getObjectByName('street-lamp-halos'),gl=view.renderer.getContext();
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    const off=new Uint8Array(width*height*4),on=new Uint8Array(width*height*4);
    view.animate(g.elapsed,{...g,power:false});
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,off);
    const blackout={emission:bulbs.material.emissiveIntensity,halo:halos.visible,
      allOff:view.streetLights.every(l=>l.intensity===0&&!l.visible)};
    view.animate(g.elapsed,{...g,power:true,restoredAt:g.elapsed});
    const restoring=bulbs.material.emissiveIntensity;
    view.animate(g.elapsed,{...g,power:true,restoredAt:g.elapsed-1.5});
    const half=bulbs.material.emissiveIntensity;
    view.animate(g.elapsed,{...g,power:true,restoredAt:g.elapsed-3});
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,on);
    let brighter=0;
    for(let i=0;i<on.length;i+=4)if(on[i]+on[i+1]+on[i+2]>off[i]+off[i+1]+off[i+2]+45)brighter++;
    return {blackout,restoring,half,full:bulbs.material.emissiveIntensity,halo:halos.visible,brighter};
  });
  expect(power.blackout).toEqual({emission:0,halo:false,allOff:true});expect(power.restoring).toBe(0);
  expect(power.half).toBeGreaterThan(0);expect(power.half).toBeLessThan(power.full);
  expect(power.halo).toBe(true);expect(power.brighter).toBeGreaterThan(1000);
  await page.evaluate(()=>{window.__hollow.game.power=false;window.__hollow.game.stage='blackout';});
  await shot(page,'ornamental-blackout');
  expect(errors).toEqual([]);
});

test('sparse ridge lighting and a walkable feeder stairway from the upper road',async({page})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    const p=c.shorePoint(-1.85,150),q=c.shorePoint(-1.68,150);
    Object.assign(g.player,p,{yaw:Math.atan2(p.x-q.x,p.z-q.z),pitch:.05});
    g.stage='complete';g.restoredAt=null;
  });await shot(page,'sparse-ridge-lamps');
  const support=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),c=await import('/levels/3/src/core.js');
    const {view,game:g}=window.__hollow,group=view.scene.getObjectByName('feeder-road-approach');
    const stairs=group.getObjectByName('entrance-stair-treads'),matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    stairs.updateWorldMatrix(true,false);let burial=0;
    for(let i=0;i<stairs.count;i++){
      stairs.getMatrixAt(i,matrix);point.set(0,.5,0).applyMatrix4(matrix).applyMatrix4(stairs.matrixWorld);
      burial=Math.max(burial,point.y-c.walkHeightAt(point.x,point.z));
    }
    const start=c.GRID_APPROACH[0],end=c.GRID_APPROACH.at(-1);
    Object.assign(g.player,start,{yaw:Math.atan2(start.x-end.x,start.z-end.z),pitch:.37,towerY:null});
    Object.assign(g,{stage:'forest',power:false,ghostActive:false,flashlight:true,place:'town'});
    return {burial,count:stairs.count,rails:!!group.getObjectByName('entrance-handrails')};
  });
  expect(support.count).toBeGreaterThan(200);expect(support.burial).toBeLessThan(.001);expect(support.rails).toBe(true);
  await shot(page,'feeder-stairs-from-road');
  async function walkApproach(from,to){
    await page.evaluate(async({from,to})=>{
      const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
      const points=c.GRID_APPROACH.slice(from,to);
      if(to===c.GRID_APPROACH.length-1)points.push({x:c.GRID_GATE.x,z:c.GRID_GATE.z+2});
      let previous=c.floorHeight(g);
      for(const point of points){
        let n=0;
        while(c.distance(g.player,point)>.025&&n++<2000){
          g.player.yaw=Math.atan2(g.player.x-point.x,g.player.z-point.z);
          c.updateGame(g,{forward:Math.min(1,c.distance(g.player,point)/.16)},.05,world);
          const floor=c.floorHeight(g);
          if(Math.abs(floor-previous)>.4)throw Error(`Abrupt feeder stair step: ${floor-previous}`);
          previous=floor;
        }
        if(n>=2000)throw Error(`Feeder stairs blocked at ${JSON.stringify(point)}`);
      }
    },{from,to});await frames(page);
  }
  await walkApproach(1,4);await shot(page,'feeder-stair-landing');
  const end=await page.evaluate(async()=>(await import('/levels/3/src/core.js')).GRID_APPROACH.length-1);
  await walkApproach(4,end);
  const gate=()=>page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    return {action:c.interaction(g,world)?.type,open:g.gateOpen};
  });
  expect(await gate()).toEqual({action:'gate',open:false});
  await page.keyboard.press('KeyE');expect((await gate()).open).toBe(false);
  await page.evaluate(()=>{window.__hollow.game.key=true;window.__hollow.game.stage='grid';});
  await page.keyboard.press('KeyE');await frames(page);expect((await gate()).open).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(const point of [c.GRID_GATE,{x:c.GRID_GATE.x,z:c.GRID_GATE.z-2}]){
      for(let n=0;c.distance(g.player,point)>.025&&n<100;n++){
        g.player.yaw=Math.atan2(g.player.x-point.x,g.player.z-point.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,point)/.16)},.05,world);
      }
    }
    if(g.player.z>c.GRID_GATE.z-1.5)throw Error('Cannot enter the feeder from the stairs');
    g.player.yaw=Math.PI;g.player.pitch=-.35;
  });await shot(page,'feeder-stairs-from-gate');
  expect(errors).toEqual([]);
});

test('natural slopes, waterfront, exterior stairs and furnished room with free-side hiding',async({page})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g}=window.__hollow;
    const b=c.BUILDINGS.find(b=>b.shop&&b.tier===1);
    Object.assign(g.player,c.localPoint(b,0,b.d/2+12),{yaw:b.turn*Math.PI/2,pitch:.2});
  });await shot(page,'urban-street');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,s=c.VALLEY_STAIRS[2];
    Object.assign(g.player,s.a,{yaw:Math.atan2(s.a.x-s.b.x,s.a.z-s.b.z),pitch:.3});
  });await shot(page,'valley-stairs');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    const p=c.shorePoint(1.7,11),q=c.shorePoint(1.58,11);
    Object.assign(g.player,p,{yaw:Math.atan2(p.x-q.x,p.z-q.z),pitch:0});
  });await shot(page,'marine-drive');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,p=c.HILL_ROADS[0][17];
    Object.assign(g.player,{x:p.x+9,z:p.z+9,yaw:.7,pitch:-.2});
  });await shot(page,'hairpin-road');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:-401.6,z:211.2,yaw:Math.PI,pitch:.08});
  });await shot(page,'repaired-road-junction');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.LIGHTHOUSE.x+25,z:c.LIGHTHOUSE.z+10,yaw:Math.atan2(25,10),pitch:.45});
  });await shot(page,'square-watchtower');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-3,yaw:Math.PI,pitch:-.1,towerY:40});
    g.place='lookout';g.stage='scout';
  });await shot(page,'watch-room');
  for(const id of ['watch-room-bed','watch-room-wardrobe'])for(let side=0;side<3;side++){
    const entry=await page.evaluate(({id,side})=>{
      const {world,game}=window.__hollow,h=world.hides.find(h=>h.id===id);
      Object.assign(game.player,h.entries[side],{pitch:0});return h.entries[side];
    },{id,side});await frames(page);
    await page.keyboard.press('KeyE');
    expect(await page.evaluate(()=>window.__hollow.game.hiding?.id)).toBe(id);
    expect(await page.evaluate(()=>window.__hollow.game.player.towerY)).toBe(40);
    await page.keyboard.press('KeyE');
    const p=await page.evaluate(()=>window.__hollow.game.player);
    expect(Math.hypot(p.x-entry.x,p.z-entry.z)).toBeLessThan(.01);
  }
  const geometry=await page.evaluate(()=>{
    const {view}=window.__hollow;let invalid=0;
    view.scene.traverse(o=>{if(o.geometry?.attributes.position){
      for(const value of o.geometry.attributes.position.array)if(!Number.isFinite(value))invalid++;
    }});
    return {invalid,oldWalls:!!view.scene.getObjectByName('terraced-retaining-walls'),
      outsideSteps:!!view.scene.getObjectByName('exterior-stair-treads'),
      gallery:!!view.scene.getObjectByName('scouting-gallery')};
  });
  expect(geometry).toEqual({invalid:0,oldWalls:false,outsideSteps:true,gallery:true});
  expect(errors).toEqual([]);
});

test('all accessible houses have rendered approaches and varied interiors, and the tower opens from the front road',async({page})=>{
  test.setTimeout(300000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  const houses=await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{scene}=window.__hollow.view;
    for(const access of c.HOUSE_ACCESS){
      if(!scene.getObjectByName(access.id))throw Error(`Missing walkway: ${access.id}`);
      if(!scene.getObjectByName(`interior-${access.building}`))throw Error(`Missing interior: ${access.building}`);
    }
    const ascending=c.HOUSE_ACCESS.toSorted((a,b)=>(b.path[2].y-b.path[1].y)-(a.path[2].y-a.path[1].y))[0];
    const descending=c.HOUSE_ACCESS.toSorted((a,b)=>(a.path[2].y-a.path[1].y)-(b.path[2].y-b.path[1].y))[0];
    const level=c.HOUSE_ACCESS.find(a=>Math.abs(a.path[2].y-a.path[1].y)<.1);
    return [ascending,descending,level].map(a=>a.building);
  });
  const treads=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),core=await import('/levels/3/src/core.js'),{scene}=window.__hollow.view;
    const ground=scene.getObjectByName('town-terrain').geometry,vertices=ground.attributes.position;
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    const ray=new THREE.Ray(),hit=new THREE.Vector3();let count=0,minClearance=Infinity,worst='',burial=0;
    scene.traverse(o=>{
      if(!['entrance-stair-treads','public-valley-stairs'].includes(o.name))return;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);
        for(const side of [-.35,0,.35]){
          point.set(side,.5,0).applyMatrix4(matrix).applyMatrix4(o.matrixWorld);
          const g={player:{x:point.x,z:point.z,towerY:null,crouching:true}};
          burial=Math.max(burial,point.y+.95-core.playerEye(g));
        }
        point.set(0,.5,0).applyMatrix4(matrix).applyMatrix4(o.matrixWorld);
        const x=Math.floor((point.x+620)/2),z=Math.floor((point.z+620)/2),index=(z*620+x)*6;
        ray.origin.set(point.x,point.y+20,point.z);ray.direction.set(0,-1,0);count++;
        for(let face=0;face<2;face++){
          a.fromBufferAttribute(vertices,ground.index.getX(index+face*3));
          b.fromBufferAttribute(vertices,ground.index.getX(index+face*3+1));
          c.fromBufferAttribute(vertices,ground.index.getX(index+face*3+2));
          if(ray.intersectTriangle(a,b,c,false,hit)&&point.y-hit.y<minClearance){
            minClearance=point.y-hit.y;worst=`${o.parent.name}/${i}`;
          }
        }
      }
    });return {count,minClearance,worst,burial};
  });
  expect(treads.count).toBeGreaterThan(300);
  expect(treads.minClearance,`buried entrance tread ${treads.worst}`).toBeGreaterThan(-.01);
  expect(treads.burial,'crouched players must stand above the actual rendered stair meshes').toBeLessThan(.001);
  const railCrossings=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),c=await import('/levels/3/src/core.js');
    const {scene}=window.__hollow.view,rails=scene.getObjectByName('valley-guardrails'),ray=new THREE.Raycaster(),blocked=[];
    for(const landing of c.VALLEY_LANDINGS){
      if(!scene.getObjectByName(landing.id))continue;
      for(const [a,b]of[[landing.entry,landing],[landing,landing.exit]]){
        const direction=new THREE.Vector3(b.x-a.x,0,b.z-a.z),length=direction.length();direction.normalize();
        ray.set(new THREE.Vector3(a.x,landing.y+1.05,a.z).addScaledVector(direction,.05),direction);
        ray.far=length-.1;
        if(ray.intersectObject(rails,false).length)blocked.push(landing.id);
      }
    }return blocked;
  });
  expect(railCrossings,'handrails must not cut across the landing walking route').toEqual([]);
  for(const [i,id]of houses.entries()){
    await page.evaluate(async id=>{
      const c=await import('/levels/3/src/core.js'),{game:g}=window.__hollow;
      const access=c.HOUSE_ACCESS.find(a=>a.building===id),b=c.BUILDINGS.find(b=>b.id===id),p=access.path[1];
      Object.assign(g.player,p,{towerY:null,yaw:Math.atan2(p.x-b.x,p.z-b.z),
        pitch:Math.atan2(b.groundY-c.heightAt(p.x,p.z),c.distance(p,b))});
    },id);await shot(page,`house-entrance-${i}`);
    await page.evaluate(async id=>{
      const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
      const access=c.HOUSE_ACCESS.find(a=>a.building===id),b=c.BUILDINGS.find(b=>b.id===id);
      for(const p of access.path.slice(2)){
        let n=0;
        while(c.distance(g.player,p)>.025&&n++<2000){
          g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
          c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
        }
        if(n>=2000)throw Error(`Entrance blocked: ${id}`);
      }
      g.player.yaw=b.turn*Math.PI/2;g.player.pitch=-.1;g.events=[];
    },id);await shot(page,`furnished-house-${i}`);
    const mirrors=await page.evaluate(()=>{
      const active=[];window.__hollow.view.scene.traverse(o=>{if(o.isReflector&&o.visible)active.push(o.name);});
      return active;
    });
    expect(mirrors).toEqual([`${id}-live-mirror`]);
    if(i===0){
      await page.evaluate(async id=>{
        const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,b=c.BUILDINGS.find(b=>b.id===id);
        g.player.yaw=b.turn*Math.PI/2+Math.PI*.72;
      },id);await shot(page,'house-desk-and-lounge');
    }
  }
  await page.evaluate(()=>{
    const g=window.__hollow.game;g.power=true;g.restoredAt=g.elapsed-3;
  });await frames(page);
  expect(await page.evaluate(id=>window.__hollow.view.scene.getObjectByName(`${id}-pendant`)
    .children.find(o=>o.isPointLight).intensity,houses[2])).toBeGreaterThan(10);
  await shot(page,'furnished-house-powered');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,p=c.TOWER_APPROACH[0];
    g.power=false;
    Object.assign(g.player,p,{towerY:null,yaw:Math.atan2(p.x-c.LIGHTHOUSE.x,p.z-c.LIGHTHOUSE.z),pitch:.6});
  });await shot(page,'watchtower-front-road');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,c.TOWER_APPROACH[1],{yaw:Math.PI,pitch:.12});
  });await shot(page,'watchtower-straight-entrance');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,s=c.VALLEY_STAIRS[0],p=s.path[2],q=s.path[1];
    Object.assign(g.player,p,{yaw:Math.atan2(p.x-q.x,p.z-q.z),pitch:-.5});
    const missing=c.VALLEY_LANDINGS.filter(l=>l.outline.every(p=>c.roadGrade(p.x,p.z).distance>7.5))
      .filter(l=>!window.__hollow.view.scene.getObjectByName(l.id));
    if(missing.length)throw Error('Missing stair-turn landing');
  });await shot(page,'repaired-stair-turn');
  expect(errors).toEqual([]);
});

test('key rests on its crate, room boards have solid mounts, and restored power lights the keeper room',async({page})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await advance(page,7);
  const placement=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),{scene}=window.__hollow.view;
    scene.updateMatrixWorld(true);
    const key=new THREE.Box3().setFromObject(scene.getObjectByName('utility-key'));
    const crate=new THREE.Box3().setFromObject(scene.getObjectByName('utility-key-crate'));
    const solids=scene.children.filter(o=>o.name==='urban-block-batch'),ray=new THREE.Raycaster(),gaps=[];
    for(const name of ['keeper-room-sign','keeper-log-board','keeper-survey-board']){
      const board=scene.getObjectByName(name),{width,height}=board.geometry.parameters;
      const normal=new THREE.Vector3(0,0,1).transformDirection(board.matrixWorld);
      for(const x of [-.4,.4])for(const y of [-.4,.4]){
        const point=new THREE.Vector3(x*width,y*height,0).applyMatrix4(board.matrixWorld);
        ray.set(point.addScaledVector(normal,.2),normal.clone().negate());ray.far=.3;
        const hit=ray.intersectObjects(solids,false)[0];gaps.push(hit?hit.distance-.2:null);
      }
    }
    return {keyGap:key.min.y-crate.max.y,overCrate:key.min.x>crate.min.x&&key.max.x<crate.max.x&&
      key.min.z>crate.min.z&&key.max.z<crate.max.z,gaps};
  });
  expect(Math.abs(placement.keyGap)).toBeLessThan(.005);expect(placement.overCrate).toBe(true);
  for(const gap of placement.gaps){expect(gap).not.toBeNull();expect(gap).toBeGreaterThan(.005);expect(gap).toBeLessThan(.06);}
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-2,towerY:40,yaw:Math.PI,pitch:.1});
    g.place='lookout';g.stage='equip';
  });await shot(page,'keeper-room-blackout');
  const lamps=()=>page.evaluate(()=>[0,1].map(i=>{
    const light=window.__hollow.view.scene.getObjectByName(`keeper-electric-lamp-${i}`).children.find(o=>o.isPointLight);
    return {visible:light.visible,intensity:light.intensity};
  }));
  expect((await lamps()).every(l=>!l.visible&&l.intensity===0)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+10,towerY:null,yaw:0,pitch:.07});
    g.place='town';g.stage='restore';g.key=true;g.gateOpen=true;
  });await shot(page,'forest-feeder-site');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});if(!c.interact(g,world))throw Error('Feeder interaction failed');
    Object.assign(g.player,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-2,towerY:40,yaw:Math.PI,pitch:.1});g.place='lookout';
  });await advance(page,3.2);await shot(page,'keeper-room-powered');
  expect((await lamps()).every(l=>l.visible&&l.intensity>40)).toBe(true);
  expect(errors).toEqual([]);
});

test('quay junction has continuous asphalt and shoulders without overlapping road layers',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await boot(page);await page.locator('#start').click();
  await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,p=c.shorePoint(1.82,88);
    Object.assign(g.player,{x:p.x-3,z:p.z-1.5,yaw:-1.78,pitch:-.42});
  });await shot(page,'starting-road-junction');
  const surface=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    const c=await import('/levels/3/src/core.js'),{scene}=window.__hollow.view;
    const roads=[],shoulders=[];
    scene.traverse(o=>{
      if(o.name==='town-road')roads.push(o);
      if(o.name==='road-shoulder')shoulders.push(o);
    });
    const ground=scene.getObjectByName('town-terrain'),ray=new THREE.Raycaster(),quay=c.shorePoint(1.82,88);
    let samples=0,overlaps=0,missing=0,maxClearanceError=0;
    for(let dx=-8;dx<=8;dx+=2)for(let dz=-6;dz<=6;dz+=2){
      const x=quay.x+dx+.137,z=quay.z+dz+.219;
      if(c.pathDistance({x,z},c.ROADS)>3.75)continue;
      ray.set(new THREE.Vector3(x,c.heightAt(x,z)+3,z),new THREE.Vector3(0,-1,0));
      const asphalt=ray.intersectObjects(roads,false),shoulder=ray.intersectObjects(shoulders,false);
      const terrain=ray.intersectObject(ground,false)[0];
      samples++;
      if(asphalt.length>1||shoulder.length>1)overlaps++;
      if(!asphalt.length||!shoulder.length||!terrain){missing++;continue;}
      maxClearanceError=Math.max(maxClearanceError,Math.abs(asphalt[0].point.y-terrain.point.y-.13),
        Math.abs(shoulder[0].point.y-terrain.point.y-.075));
    }
    return {samples,overlaps,missing,maxClearanceError};
  });
  expect(surface.samples).toBeGreaterThan(20);
  expect(surface.overlaps,'the starting join must be one surface, not overlapping road ribbons').toBe(0);
  expect(surface.missing).toBe(0);
  expect(surface.maxClearanceError).toBeLessThan(.005);
  expect(errors).toEqual([]);
});

test('the journal pauses on the story first, pins a case and keeps the castle puzzle on reload',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await boot(page);await startStory(page);
  await expect(page.locator('#inventory')).toContainText('J: JOURNAL');
  await page.keyboard.press('KeyJ');
  await expect(page.locator('#document-inscription')).toContainText('Next:');
  await expect(page.locator('#case-list')).toBeHidden();
  const elapsed=await page.evaluate(()=>window.__hollow.game.elapsed);
  await page.locator('#briefing-replay').click();
  await expect(page.locator('#briefing-title')).toContainText('first night');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>window.__hollow.game.elapsed)).toBe(elapsed);
  await page.keyboard.press('KeyJ');await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.keyboard.press('KeyJ');await page.locator('#case-toggle').click();
  const entries=page.locator('#case-list button'),windows=entries.filter({hasText:'Five Windows'});
  await expect(entries).toHaveCount(4);
  expect(await page.evaluate(()=>window.__hollow.paused)).toBe(true);
  await windows.click();
  await expect(page.locator('#side-objective')).toContainText('Five Windows');
  await page.waitForFunction(()=>!!document.pointerLockElement);
  for(const i of [0,2,4]){
    await page.evaluate(async i=>{
      const {lamps}=await import('/levels/3/src/night.js');
      Object.assign(window.__hollow.game.player,lamps[i]);
    },i);
    await expect(page.locator('#interaction')).toContainText(`Switch lamp ${i+1}`);
    await page.keyboard.press('KeyE');
  }
  await expect(page.locator('#side-objective')).toBeHidden();
  expect(await page.evaluate(()=>window.__hollow.view.renderer.getContext().getError())).toBe(0);
  await page.reload();await expect(page.locator('#start')).toBeEnabled({timeout:90000});
  await page.locator('#continue').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await expect(page.locator('#briefing')).toBeHidden();
  await page.keyboard.press('KeyJ');await page.locator('#case-toggle').click();
  await expect(windows).toBeDisabled();
  await expect(windows).toContainText('radio now carries farther');
  await entries.filter({hasText:'The Last Courier'}).click();
  await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const {carPoint}=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    const car=g.cars.find(car=>car.id==='kiri-car');
    Object.assign(car,{x:720,z:152});Object.assign(g.player,carPoint(car,-1.85,0));
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#interaction')).toContainText('Race the Last Courier');
  await page.keyboard.press('KeyE');await advance(page,3.2);
  await expect(page.locator('#side-objective')).toContainText('Shopping street');
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('last-courier').visible)).toBe(true);
  await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.night.race)).toBeNull();
  expect(errors).toEqual([]);
});

test('playable blackout, binocular reveal, thirty-second hiding, key and power restoration',async({page})=>{
  test.setTimeout(420000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
  await boot(page);await shot(page,'title');
  await startStory(page);
  await frames(page);
  await expect(page.locator('#objective-text')).toHaveText('The South Ridge');
  await expect(page.locator('#objective-detail')).toContainText('Lights across the water.');
  expect(await page.evaluate(()=>window.__hollow.game.power)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.streetLights.some(light=>light.intensity>0))).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.fireGroup.visible)).toBe(false);
  await shot(page,'illuminated-marine-drive');
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeHidden();
  await advance(page,7);
  await expect(page.locator('#objective-text')).toHaveText('Blackout');
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/SOUTH QUAY WATCHTOWER/);
  expect(await page.evaluate(()=>window.__hollow.view.streetLights.every(light=>light.intensity===0))).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.fireGroup.visible)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.audio.hiss?.duration)).toBeGreaterThan(1);
  const smokePixels=await page.evaluate(()=>{
    const {view}=window.__hollow,column=view.scene.getObjectByName('forest-smoke'),gl=view.renderer.getContext();
    const p=view.fireGroup.position.clone();p.y+=45;p.x-=8;p.project(view.camera);
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,size=120;
    const x=Math.max(0,Math.min(w-size,Math.round((p.x+1)*w/2)-size/2));
    const y=Math.max(0,Math.min(h-size,Math.round((p.y+1)*h/2)-size/2));
    const shown=new Uint8Array(size*size*4),hidden=new Uint8Array(size*size*4);
    column.visible=false;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,hidden);
    column.visible=true;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,shown);
    let changed=0;
    for(let i=0;i<shown.length;i+=4)if(Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+1]-hidden[i+1])+Math.abs(shown[i+2]-hidden[i+2])>15)changed++;
    return changed;
  });
  expect(smokePixels,'the forest smoke is visible from Marine Drive without binoculars').toBeGreaterThan(80);
  await shot(page,'blackout');
  const before=await page.evaluate(()=>window.__hollow.game.player.z);
  await page.keyboard.down('KeyW');await page.waitForTimeout(500);await page.keyboard.up('KeyW');
  expect(await page.evaluate(()=>window.__hollow.game.player.z)).toBeLessThan(before);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    Object.assign(window.__hollow.game.player,c.TOWER_ENTRY,{yaw:Math.PI,pitch:0});
  });await frames(page);
  await expect(page.locator('#interaction')).toBeHidden();
  await page.keyboard.down('KeyW');await page.waitForFunction(()=>window.__hollow.game.place==='stairs');
  await page.keyboard.up('KeyW');
  expect(await page.evaluate(()=>window.__hollow.game.place)).toBe('stairs');
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeHidden();
  await shot(page,'exterior-stairway');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(const p of [...c.TOWER_PATH,...c.CORRIDOR_PATH]){
      let n=0;
      while(c.distance(g.player,p)>.025&&n++<2000){
        g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
      }
      if(n>=2000)throw Error('Physical stair traversal blocked');
    }
    g.events=g.events.filter(e=>e.type!=='step');
  });await frames(page);
  await expect(page.locator('#objective-text')).toHaveText('Forest fire');
  await expect(page.locator('#objective-detail')).toContainText('Collect the binoculars');
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/BINOCULARS/);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(const p of [{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-7},{x:c.LIGHTHOUSE.x,z:c.BINOCULAR_PICKUP.z},
      {x:c.BINOCULAR_PICKUP.x-1.3,z:c.BINOCULAR_PICKUP.z}]){
      let n=0;
      while(c.distance(g.player,p)>.025&&n++<1000){
        g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
      }
      if(n>=1000)throw Error('Desk approach blocked');
    }
    g.player.yaw=-Math.PI/2;g.player.pitch=-.5;g.events=[];
  });await frames(page);
  await expect(page.locator('#interaction')).toContainText("keeper's binoculars");
  await shot(page,'binoculars-on-desk');
  await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.hasBinoculars)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('watch-room-binoculars').visible)).toBe(false);
  await expect(page.locator('#objective-text')).toHaveText('Inspect the smoke.');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(const p of [{x:c.LIGHTHOUSE.x,z:c.BINOCULAR_PICKUP.z},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-7},c.LOOKOUT]){
      let n=0;
      while(c.distance(g.player,p)>.025&&n++<1000){
        g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
      }
      if(n>=1000)throw Error('Return to gallery blocked');
    }
    g.events=[];
    g.player.yaw=Math.atan2(g.player.x-g.enemy.x,g.player.z-g.enemy.z);
    g.player.pitch=Math.atan2(c.actorFloor(g.enemy)+2.35-c.playerEye(g),c.distance(g.player,g.enemy));
  });
  await shot(page,'panorama');
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeVisible();
  await shot(page,'binoculars');
  expect(await page.evaluate(()=>window.__hollow.game.stage)).toBe('scout');
  for(let i=0;i<15;i++)await page.keyboard.press('Equal');
  await expect(page.locator('#zoom-readout')).toHaveText('19x');
  await shot(page,'geisha-sighting');
  const visibleFacePixels=await page.evaluate(()=>{
    const {view}=window.__hollow,gl=view.renderer.getContext(),projected=view.monster.position.clone().project(view.camera);
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const x=Math.max(0,Math.min(w-100,Math.round((projected.x+1)*w/2)-50));
    const y=Math.max(0,Math.min(h-100,Math.round((projected.y+1)*h/2)-50));
    const hidden=new Uint8Array(40000),shown=new Uint8Array(40000);
    view.ghostSmoke.visible=false;
    view.monster.visible=false;view.composer.render();gl.readPixels(x,y,100,100,gl.RGBA,gl.UNSIGNED_BYTE,hidden);
    view.monster.visible=true;view.composer.render();gl.readPixels(x,y,100,100,gl.RGBA,gl.UNSIGNED_BYTE,shown);
    view.ghostSmoke.visible=true;
    let changed=0;for(let i=0;i<shown.length;i+=4)if(Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+1]-hidden[i+1])+Math.abs(shown[i+2]-hidden[i+2])>30)changed++;
    return changed;
  });
  expect(visibleFacePixels).toBeGreaterThan(40);
  expect(await page.evaluate(()=>window.__hollow.game.stage)).toBe('scout');
  await expect(page.locator('#rush-warning')).toBeHidden();
  await page.keyboard.press('Equal');
  await page.waitForFunction(()=>window.__hollow.game.stage==='approach',null,{timeout:20000});
  await expect(page.locator('#rush-warning')).toBeVisible();
  await expect(page.locator('#rush-warning')).toContainText('HIDE QUICKLY!');
  expect(await page.evaluate(()=>window.__hollow.paused)).toBe(false);
  expect(await page.evaluate(()=>Number(getComputedStyle(document.getElementById('rush-warning')).zIndex)
    >Number(getComputedStyle(document.getElementById('binocular-view')).zIndex))).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('lighthouse-strobe').visible)).toBe(true);
  const cityFlash=await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{view,game:g}=window.__hollow,p=c.shorePoint(.5,11);
    const position=view.camera.position.clone(),rotation=view.camera.quaternion.clone(),fov=view.camera.fov;
    view.camera.position.set(p.x,c.walkHeightAt(p.x,p.z)+1.7,p.z);
    view.camera.fov=73;view.camera.updateProjectionMatrix();view.camera.lookAt(view.tower.position);
    const gl=view.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const lit=new Uint8Array(w*h*4),dark=new Uint8Array(w*h*4);
    view.animate(0,{...g,elapsed:g.revealAt+.5});gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,lit);
    view.animate(0,{...g,elapsed:g.revealAt+1.01});gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dark);
    let changed=0;
    for(let i=0;i<lit.length;i+=4)if(lit[i]+lit[i+1]+lit[i+2]-dark[i]-dark[i+1]-dark[i+2]>60)changed++;
    view.camera.position.copy(position);view.camera.quaternion.copy(rotation);view.camera.fov=fov;view.camera.updateProjectionMatrix();
    view.animate(0,g);return changed;
  });
  expect(cityFlash,'the beacon flash illuminates the opposite waterfront, not just the player torch').toBeGreaterThan(1000);
  await shot(page,'lighthouse-strobe');
  await page.waitForFunction(()=>!window.__hollow.view.scene.getObjectByName('lighthouse-strobe').visible);
  await expect(page.locator('#binocular-view')).toBeVisible();
  expect(await page.evaluate(()=>window.__hollow.audio.hissCount)).toBe(1);
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeHidden();
  await page.evaluate(()=>{
    const h=window.__hollow.world.hides.find(h=>h.id==='watch-room-bed');Object.assign(window.__hollow.game.player,h.entry,{pitch:-.2,yaw:Math.PI});
  });await frames(page);await page.keyboard.press('KeyE');
  await expect(page.locator('#hide-view')).toBeVisible();
  await expect(page.locator('#rush-warning')).toBeHidden();
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeVisible();
  await page.keyboard.press('KeyB');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game,world}=window.__hollow;
    while(game.encounter==='approach'&&game.elapsed-game.revealAt<12.5)c.updateGame(game,{},.05,world);
  });await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.encounter)).toBe('search');
  expect(await page.evaluate(()=>window.__hollow.game.enemy.towerY)).toBe(40);
  const arrival=await page.evaluate(()=>window.__hollow.game.searchStarted-window.__hollow.game.revealAt);
  expect(arrival).toBeGreaterThanOrEqual(11.5);expect(arrival).toBeLessThanOrEqual(12.5);
  await shot(page,'under-bed');
  const remaining=await page.evaluate(()=>window.__hollow.game.searchRemaining);
  await advance(page,remaining+.1);
  await expect(page.locator('#objective-text')).toHaveText('Beyond the far shore.');
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/FOREST CLEARING/);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hollow-signal-level-3-save-v1')).checkpoint)).toBe('forest');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#senses')).toBeVisible();
  await page.evaluate(()=>{
    const {game,world}=window.__hollow,h=world.hides.find(h=>h.type==='wardrobe'&&h.towerY==null);
    Object.assign(game.player,h.entry,{yaw:Math.PI/2,pitch:0,towerY:null});game.place='town';game.grace=20;
  });await frames(page);await page.keyboard.press('KeyE');await shot(page,'wardrobe');
  expect(await page.evaluate(()=>window.__hollow.game.hiding.type)).toBe('wardrobe');
  await page.keyboard.press('KeyE');
  await page.keyboard.press('KeyQ');
  await expect(page.locator('#senses-label')).toContainText('RINGS IN');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+2,yaw:0,pitch:0});g.grace=100;
  });await frames(page);await page.keyboard.press('KeyE');
  await expect(page.locator('#subtitle')).toContainText('padlock');await shot(page,'locked-grid');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.KEY.x,z:c.KEY.z+1.6,yaw:0,pitch:-.1});
  });await frames(page);await shot(page,'fire-key');
  await expect(page.locator('#interaction')).toContainText('utility key');
  await page.keyboard.press('KeyE');await expect(page.locator('#inventory')).toContainText('UTILITY KEY');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+2,yaw:0,pitch:0});
  });await frames(page);await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.gateOpen)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.gatePivot.rotation.y)).toBeLessThan(-1);
  await page.keyboard.down('KeyW');await page.waitForTimeout(1400);await page.keyboard.up('KeyW');
  expect(await page.evaluate(async()=>window.__hollow.game.player.z<(await import('/levels/3/src/core.js')).GRID_GATE.z)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,
      {x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+c.FEEDER_HUT.d/2+1.2,yaw:0,pitch:0});
  });await shot(page,'locked-feeder-hut');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.hutDoor.rotation.y)).toBe(0);
  await advance(page,1,{forward:1});
  expect(await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');return window.__hollow.game.player.z>c.FEEDER_HUT.z+c.FEEDER_HUT.d/2+.3;
  })).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5,yaw:0,pitch:0});
  });await frames(page);await page.keyboard.press('KeyE');await advance(page,3.2);
  expect(await page.evaluate(()=>window.__hollow.game.power)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.hutDoor.rotation.y)).toBeCloseTo(Math.PI/2);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,
      {x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8,yaw:Math.PI/2,pitch:-.5});
  });await frames(page);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.key.visible)).toBe(true);
  await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.workshopKey&&!window.__hollow.game.rescued)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.game.stage)).toBe('complete');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.key.visible)).toBe(false);
  expect(await page.evaluate(()=>{
    const saved=JSON.parse(localStorage.getItem('hollow-signal-level-3-save-v1'));
    return saved.checkpoint==='restore'&&saved.feederHutOpen&&saved.workshopKey;
  })).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('restored-lighthouse-beam').visible)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    g.place='lookout';g.climb=1;Object.assign(g.player,c.LOOKOUT,{towerY:40,yaw:-.3,pitch:-.1});
  });await shot(page,'restored');
  expect(await page.evaluate(()=>window.__hollow.view.streetLights.some(light=>light.intensity>0))).toBe(true);
  await advance(page,7);
  expect(await page.evaluate(()=>window.__hollow.game.power)).toBe(false);
  expect(await page.evaluate(()=>window.__hollow.game.phase)).toBe('playing');
  expect(await page.evaluate(()=>window.__hollow.view.streetLights.every(light=>light.intensity===0))).toBe(true);
  await expect(page.locator('#ending')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('hollow-signal-level-3-save-v1'))).not.toBeNull();
  expect(errors).toEqual([]);
});

test('flare rescue, visible friend, workshop clues and moonlit shrine continue through the hidden address',async({page})=>{
  test.setTimeout(420000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.addInitScript(()=>{
    if(!localStorage.getItem('hollow-signal-level-3-save-v1'))
      localStorage.setItem('hollow-signal-level-3-save-v1','{"version":1,"checkpoint":"restore"}');
  });
  await boot(page);await page.locator('#continue').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5,yaw:0,pitch:0});
    Object.assign(g.enemy,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+25,towerY:null});
  });await frames(page);await page.keyboard.press('KeyE');await advance(page,3);
  expect(await page.evaluate(()=>window.__hollow.game.power)).toBe(true);
  await advance(page,7.2);
  expect(await page.evaluate(()=>window.__hollow.game.power)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    let n=0;while(!g.rescued&&n++<1000)c.updateGame(g,{},.05,world);
    if(!g.rescued)throw Error('The physical feeder rescue did not arrive');
    if(g.phase!=='playing')throw Error('The faster approach caught the player before the rescue');
    if(g.enemy.speed!==g.openingRushSpeed)throw Error('The rescue flare chase lost the opening rush speed');
    if(g.enemy.target.towerY!==null)throw Error('Rescue fireworks must target the road, not the gallery');
    g.player.yaw=Math.atan2(g.player.x-c.RESCUE_FLARE.x,g.player.z-c.RESCUE_FLARE.z);
    g.player.pitch=Math.atan2(g.rescueFlare.y+80-c.playerEye(g),c.distance(g.player,c.RESCUE_FLARE));
  });await advance(page,1.3);await shot(page,'watchtower-rescue-flares');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.shows[0].group.visible)).toBe(true);
  expect(await page.evaluate(()=>{
    const {game,view}=window.__hollow,p=view.storyWorld.shows[0].group.position,f=game.rescueFlare;
    return p.x===f.x&&p.y===f.y&&p.z===f.z;
  })).toBe(true);
  const rescuePixels=await page.evaluate(()=>{
    const {view}=window.__hollow,signal=view.scene.getObjectByName('lighthouse-rescue-signal'),show=view.storyWorld.shows[0].group,
      gl=view.renderer.getContext(),p=signal.getWorldPosition(view.camera.position.clone()).project(view.camera),
      w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,size=90,
      x=Math.max(0,Math.min(w-size,Math.round((p.x+1)*w/2)-size/2)),
      y=Math.max(0,Math.min(h-size,Math.round((p.y+1)*h/2)-size/2)),
      shown=new Uint8Array(size*size*4),hidden=new Uint8Array(size*size*4);
    show.visible=false;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,hidden);
    show.visible=true;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,shown);
    let changed=0;for(let i=0;i<shown.length;i+=4)if(Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+1]-hidden[i+1])+Math.abs(shown[i+2]-hidden[i+2])>30)changed++;
    return changed;
  });
  expect(rescuePixels,'the emergency flare must be visible across the lake from the feeder').toBeGreaterThan(30);
  await page.keyboard.press('KeyB');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;g.zoom=20;
    g.player.yaw=Math.atan2(g.player.x-c.FRIEND.x,g.player.z-c.FRIEND.z);
    g.player.pitch=Math.atan2(c.actorFloor(c.FRIEND)+1.55-c.playerEye(g),c.distance(g.player,c.FRIEND));
  });await advance(page,.8);await shot(page,'friendly-silhouette');
  await expect(page.locator('#objective-text')).toHaveText('Someone was watching.');
  const friendPixels=await page.evaluate(()=>{
    const {view}=window.__hollow,friend=view.storyWorld.friend,gl=view.renderer.getContext();
    const projected=friend.position.clone();projected.y+=1.2;projected.project(view.camera);
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,size=120,x=Math.max(0,Math.min(w-size,Math.round((projected.x+1)*w/2)-size/2)),
      y=Math.max(0,Math.min(h-size,Math.round((projected.y+1)*h/2)-size/2));
    const shown=new Uint8Array(size*size*4),hidden=new Uint8Array(size*size*4);
    friend.visible=false;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,hidden);
    friend.visible=true;view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,shown);
    let changed=0;for(let i=0;i<shown.length;i+=4)if(Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+1]-hidden[i+1])+Math.abs(shown[i+2]-hidden[i+2])>15)changed++;
    return changed;
  });
  expect(friendPixels,'the friend must actually render from the feeder, not merely pass the logic sightline').toBeGreaterThan(20);
  await page.keyboard.press('KeyB');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    let n=0;
    while(g.rescueLeaving&&n++<1200){
      c.updateGame(g,{},.05,world);
      if(g.enemy.towerY!==null)throw Error('The fireworks sent the ghost upstairs');
    }
    if(n>=1200||c.distance(g.enemy,c.RESCUE_FLARE)>=2||g.enemy.mode!=='search')
      throw Error('The ghost did not investigate the roadside launch point');
    Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+6,yaw:0,pitch:0});
  });await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.workshopKey)).toBe(false);
  expect(await page.evaluate(()=>window.__hollow.game.barrierRaised)).toBe(false);
  expect(await page.evaluate(()=>window.__hollow.world.darkBarrier)).toBe(false);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.barrier.visible)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(const p of [{x:c.GRID.x,z:c.GRID.z+10},{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4},
      {x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},{x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8}]){
      let n=0;while(c.distance(g.player,p)>.025&&n++<1500){
        g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
      }
      if(n>=1500)throw Error('Service hut is inaccessible');
    }
    g.player.yaw=Math.atan2(g.player.x-c.WORKSHOP_KEY.x,g.player.z-c.WORKSHOP_KEY.z);g.player.pitch=-.5;
    g.events=g.events.filter(e=>e.type!=='step');
  });await shot(page,'feeder-service-hut');await page.keyboard.press('KeyE');await frames(page);
  await expect(page.locator('#side-objective')).toContainText('Location unknown');
  await expect(page.locator('#map')).not.toHaveAttribute('aria-label',/electrical workshop marked/);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.key.visible)).toBe(false);
  expect(await page.evaluate(()=>window.__hollow.game.barrierRaised)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    Object.assign(window.__hollow.game.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+6,yaw:0,pitch:0});
  });await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.barrierRaised)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.world.darkBarrier)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.barrier.visible)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.FRIEND_NOTE.x-1.2,z:c.FRIEND_NOTE.z,towerY:40,yaw:-Math.PI/2,pitch:-.5});
    g.place='lookout';g.climb=1;g.grace=60;
  });await shot(page,'long-letter-on-desk');await page.keyboard.press('KeyE');
  await expect(page.locator('#reading')).toBeVisible();
  await expect(page.locator('#document-body')).toContainText('forty-one tickets');
  await expect(page.locator('#document-hidden')).toBeHidden();
  await expect(page.locator('#document-thought')).toContainText('unusually long sheet');
  expect(await page.evaluate(()=>window.__hollow.paused)).toBe(true);
  await shot(page,'friends-letter');await page.locator('#close-reading').click();
  await page.waitForFunction(()=>!window.__hollow.paused);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,{x:c.FRIEND_FLARES.x-.65,z:c.FRIEND_FLARES.z+1});
  });await frames(page);await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(1);
  await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(2);
  expect(await page.evaluate(()=>[0,1].every(id=>!window.__hollow.view.scene.getObjectByName(`friend-flare-${id}`).visible))).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,{x:c.KEEPER_MAP.x,z:c.KEEPER_MAP.z-1,yaw:Math.PI,pitch:.1});
  });await frames(page);await page.keyboard.press('KeyE');
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/electrical workshop marked/);
  await shot(page,'keeper-workshop-survey');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.WORKSHOP_DOOR.x-2,z:c.WORKSHOP_DOOR.z,towerY:null,yaw:-Math.PI/2,pitch:0});g.place='town';
  });await frames(page);await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.workshopDoor.rotation.y)).toBeLessThan(-1);
  await page.keyboard.down('KeyW');await advance(page,1,{forward:1});await page.keyboard.up('KeyW');
  expect(await page.evaluate(async()=>window.__hollow.game.player.x>(await import('/levels/3/src/core.js')).WORKSHOP_DOOR.x)).toBe(true);
  await shot(page,'electrical-workshop');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,start=c.SHRINE_APPROACH[0],end=c.SHRINE_ENTRY;
    Object.assign(g.player,start,{towerY:null,yaw:Math.atan2(start.x-end.x,start.z-end.z),pitch:.3});
  });await shot(page,'western-shrine-stairway');
  const stairs=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),c=await import('/levels/3/src/core.js'),
      {game:g,world,view}=window.__hollow,mesh=view.scene.getObjectByName('shrine-approach').getObjectByName('entrance-stair-treads'),
      matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    let burial=0,previous=c.floorHeight(g);mesh.updateWorldMatrix(true,false);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);point.set(0,.5,0).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
      burial=Math.max(burial,point.y-c.walkHeightAt(point.x,point.z));
    }
    for(const p of c.SHRINE_APPROACH.slice(1)){
      let n=0;while(c.distance(g.player,p)>.025&&n++<1500){
        g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
        c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
        const y=c.floorHeight(g);if(Math.abs(y-previous)>.4)throw Error('Abrupt shrine riser');previous=y;
      }
      if(n>=1500)throw Error('Blocked shrine approach');
    }
    g.events=g.events.filter(e=>e.type!=='step');g.player.yaw=.6;g.player.pitch=.04;
    return{burial,count:mesh.count};
  });
  expect(stairs.burial).toBeLessThan(.001);expect(stairs.count).toBeGreaterThan(200);
  await shot(page,'western-shrine-courtyard');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,c.SHRINE_SCROLL,{yaw:Math.PI/2,pitch:.05});
  });await frames(page);await page.keyboard.press('KeyE');
  await expect(page.locator('#document-body')).toContainText('Then whose light is that?');
  await expect(page.locator('#document-inscription')).toBeHidden();
  await page.locator('#close-reading').click();await page.waitForFunction(()=>!window.__hollow.paused);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,c.PAPER_SCROLL,{yaw:0,pitch:-.7});
  });await shot(page,'pond-velvet-scroll');await page.keyboard.press('KeyE');
  await expect(page.locator('#document-title')).toHaveText('The scroll beside the lunar pond');
  await expect(page.locator('#document-inscription')).toHaveText("Under the lunar rays, the water can reveal what's written");
  await page.locator('#close-reading').click();await page.waitForFunction(()=>!window.__hollow.paused);
  await expect(page.locator('#objective-text')).toHaveText('Locate the moonstone.');
  await expect(page.locator('#map')).not.toHaveAttribute('aria-label',/17 WILLOW/);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;Object.assign(g.player,c.POOL_EDGE);
    const p={x:c.SHRINE_POOL.x,z:c.SHRINE_POOL.z+2.1};
    g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
    g.player.pitch=Math.atan2(c.heightAt(c.SHRINE.x,c.SHRINE.z)+.44-c.playerEye(g),c.distance(g.player,p));
  });await shot(page,'moon-reflected-in-sacred-pool');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.pool.visible)).toBe(true);
  await page.keyboard.press('KeyE');await advance(page,1);await shot(page,'letter-in-lunar-water');
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('letter-in-moon-reflection').visible)).toBe(true);
  await advance(page,2.1);
  await expect(page.locator('#document-hidden')).toContainText('17 WILLOW LANE');
  await expect(page.locator('#document-hidden')).toContainText('two short flashes');
  await expect(page.locator('#map')).toHaveAttribute('aria-label',/17 WILLOW LANE/);
  await page.locator('#close-reading').click();await page.waitForFunction(()=>!window.__hollow.paused);
  expect(await page.evaluate(()=>window.__hollow.game.phase)).toBe('playing');
  await page.keyboard.press('Escape');await expect(page.locator('#pause')).toBeVisible();
  await page.reload();await expect(page.locator('#continue')).toBeVisible({timeout:90000});await page.locator('#continue').click();
  await page.waitForFunction(()=>window.__hollow?.game?.stage==='house');
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(2);
  expect(await page.evaluate(()=>window.__hollow.game.workshopOpen)).toBe(true);
  expect(errors).toEqual([]);
});

test('the moonstone finale runs from priest and workshop to a manual cage, front-entry lantern and optional fireworks ending',async({page})=>{
  test.setTimeout(420000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    localStorage.setItem('hollow-signal-level-3-save-v1',JSON.stringify({version:2,checkpoint:'shrine',
      story:{houseRevealed:true,noteRead:true,scrollRead:true,workshopKey:true,mapRead:true},
      pickedFlares:[0,1],flareStock:2}));
  });
  await boot(page);await page.locator('#continue').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    g.ghostActive=false;g.grace=9999;
    window.finaleWalk=points=>{
      for(const p of points){
        let n=0;while(c.distance(g.player,p)>.025&&n++<1600){
          g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
          c.updateGame(g,{forward:Math.min(1,c.distance(g.player,p)/.16)},.05,world);
        }
        if(n>=1600)throw Error(`Blocked finale route at ${p.x},${p.z}; floor ${g.player.towerY}`);
      }
      g.events=g.events.filter(e=>e.type!=='step');
    };
    Object.assign(g.player,c.localPoint(c.WORKSHOP,0,c.WORKSHOP.d/2+1.5),{towerY:null});
  });await frames(page);await page.keyboard.press('KeyE');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([c.localPoint(c.WORKSHOP,0,2),c.localPoint(c.WORKSHOP,-3,-1.3)]);
    window.__hollow.game.player.pitch=-.45;
  });await shot(page,'workshop-replacement-fuse');await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.fuse.visible)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([c.localPoint(c.WORKSHOP,0,0),c.localPoint(c.WORKSHOP,2.4,.3)]);
  });await frames(page);
  for(let i=0;i<3;i++){await page.keyboard.press('KeyE');await frames(page);}
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(5);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.shopFlares.every(f=>!f.visible))).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,c.localPoint(c.HIDDEN_HOUSE,0,c.HIDDEN_HOUSE.d/2+1.5));
    window.finaleWalk([c.localPoint(c.HIDDEN_HOUSE,0,4),c.localPoint(c.HIDDEN_HOUSE,.2,-1.6)]);
    g.player.yaw=-Math.PI/2;g.player.pitch=-.4;
  });await shot(page,'priest-house-offerings');await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.water.visible)).toBe(false);
  await page.keyboard.press('KeyE');await expect(page.locator('#reading')).toBeVisible();
  await expect(page.locator('#document-body')).toHaveText('When the lunar light meets the gaze of stone gargoyles, the moonstone will appear');
  await page.locator('#close-reading').click();await page.waitForFunction(()=>!window.__hollow.paused);
  for(let i=0;i<3;i++){
    await page.evaluate(async i=>{
      const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow,p=c.GARGOYLES[i];
      Object.assign(g.player,{x:p.x+2.6,z:p.z+1.2,yaw:Math.atan2(2.6,1.2),pitch:.22});
      while(g.gargoyleTurns[i]!==0)c.interact(g,world);
    },i);await frames(page,20);await shot(page,`moon-facing-gargoyle-${i}`);
    expect(await page.evaluate(i=>window.__hollow.view.storyWorld.finale.guardians[i].eyes.every(e=>e.visible),i)).toBe(true);
  }
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.moonstone.visible)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,
      {x:c.MOONSTONE_POINT.x+1.6,z:c.MOONSTONE_POINT.z,yaw:Math.PI/2,pitch:-.35});
  });await shot(page,'waterfront-moonstone');await page.keyboard.press('KeyE');await frames(page);
  await expect(page.locator('#objective-text')).toHaveText('The clearing');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,c.CAGE_ROPE,{yaw:Math.atan2(c.CAGE_ROPE.x-c.CAGE.x,c.CAGE_ROPE.z-c.CAGE.z),pitch:.2});
    Object.assign(g.enemy,c.FOREST_PATH[0],{towerY:null,route:[],routeGoal:null,replan:0});
  });await frames(page);await page.keyboard.press('KeyE');await advance(page,1.5);await shot(page,'raised-trap-cage');
  await page.keyboard.press('KeyE');await advance(page,16);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;g.ghostActive=true;
    let n=0;while(!c.underCage(g.enemy)&&n++<2400)c.updateGame(g,{},.05,world);
    if(n>=2400)throw Error('The flares did not lure her into the cage');
    g.events=g.events.filter(e=>e.type!=='step');
  });await frames(page);await page.keyboard.press('KeyE');await advance(page,.7);await shot(page,'captured-geisha');
  expect(await page.evaluate(()=>window.__hollow.game.ghostTrapped)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.cage.position.y)).toBeLessThan(.1);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');Object.assign(window.__hollow.game.player,
      {x:c.GRID_GATE.x,z:c.GRID_GATE.z+4.5,yaw:0,pitch:.12});
  });await shot(page,'feeder-dark-seal');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.barrier.visible)).toBe(true);
  await page.keyboard.press('KeyE');await advance(page,2.2);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.barrier.visible)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([{x:c.GRID.x,z:c.GRID.z+10},{x:c.GRID.x+7,z:c.GRID.z+6},{x:c.SWITCH.x,z:c.SWITCH.z+1.5}]);
  });await frames(page);await page.keyboard.press('KeyE');await advance(page,3);
  expect(await page.evaluate(()=>window.__hollow.game.powerStable)).toBe(true);
  const renderedPower=await page.evaluate(()=>{
    const {view}=window.__hollow;let glass=0,glowing=0;
    view.scene.traverse(o=>{if(o.isMesh&&o.material.name==='unlit-dwelling-glass'){
      glass++;if(o.material.emissiveIntensity>0&&o.material.emissive.getHex()!==0)glowing++;
    }});
    return{glass,glowing,ghost:view.monster.visible};
  });
  expect(renderedPower.glass).toBeGreaterThan(0);expect(renderedPower.glowing).toBe(0);expect(renderedPower.ghost).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,c.LANTERN_ENTRY,{towerY:40,yaw:Math.PI,pitch:.15});
  });await frames(page);await page.keyboard.press('KeyE');await shot(page,'front-facing-upper-stairs');
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.access.rotation.y)).toBeCloseTo(-Math.PI/2);
  const risers=await page.evaluate(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js'),c=await import('/levels/3/src/core.js'),
      stairs=window.__hollow.view.scene.getObjectByName('upper-lantern-stairs'),f=c.LANTERN_STAIR;
    stairs.updateWorldMatrix(true,true);let highest=0,lowest=Infinity;
    for(let i=0;i<48;i++){
      const p={x:c.LIGHTHOUSE.x+f.a.x,z:c.LIGHTHOUSE.z+f.a.z+(i+.5)/48*(f.b.z-f.a.z)};
      const ray=new THREE.Raycaster(new THREE.Vector3(p.x,c.heightAt(c.LIGHTHOUSE.x,c.LIGHTHOUSE.z)+60,p.z),new THREE.Vector3(0,-1,0));
      const hit=ray.intersectObject(stairs,true)[0];if(!hit)throw Error('Missing rendered upper tread');
      const delta=hit.point.y-c.heightAt(c.LIGHTHOUSE.x,c.LIGHTHOUSE.z)-c.lanternStairHeight(p,0)-.17;
      highest=Math.max(highest,delta);lowest=Math.min(lowest,delta);
    }
    return{highest,lowest};
  });
  expect(risers.highest).toBeLessThan(.13);expect(risers.lowest).toBeGreaterThan(-.01);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([{x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z-9.5},{x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z+8}]);
    window.__hollow.game.player.yaw=Math.PI/2;window.__hollow.game.player.pitch=0;
  });await shot(page,'upper-stair-south-landing');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+8},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+4.5},
      {x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+2.2}]);
    window.__hollow.game.player.pitch=.16;
  });await shot(page,'main-lighthouse-lens');await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.finale.installedStone.visible)).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([{x:c.LANTERN_WHEEL.x,z:c.LANTERN_WHEEL.z+1}]);
  });await frames(page);await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.operatingLens)).toBe(true);
  const bearing=await page.evaluate(()=>window.__hollow.game.lensYaw);
  await page.keyboard.down('KeyD');await frames(page,6);await page.keyboard.up('KeyD');
  expect(await page.evaluate(()=>window.__hollow.game.lensYaw)).toBeLessThan(bearing);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,a=c.lensAim(g);g.lensYaw=a.yaw;g.lensPitch=a.pitch;
  });await advance(page,3);
  expect(await page.evaluate(()=>window.__hollow.game.banished)).toBe(false);
  await page.evaluate(()=>{window.__hollow.game.lensYaw+=.1;});await advance(page,.1);
  expect(await page.evaluate(()=>window.__hollow.game.beamFocus)).toBe(0);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;g.lensYaw=c.lensAim(g).yaw;
  });await advance(page,5.1);await shot(page,'lunar-banishment');
  expect(await page.evaluate(()=>window.__hollow.game.banished)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.game.phase)).toBe('playing');
  await page.keyboard.press('KeyE');await frames(page);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');
    window.finaleWalk([{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+4.5},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+8},
      {x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z+8},{x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z-9.5},
      c.LANTERN_ENTRY,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-11},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-4}]);
  });await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.finalBlackout)).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.monster.visible)).toBe(false);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js');window.finaleWalk([c.LOOKOUT,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-12.25}]);
    const g=window.__hollow.game,p=c.CELEBRATION_SITES[2];
    g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
    g.player.pitch=Math.atan2(c.walkHeightAt(p.x,p.z)+65-c.playerEye(g),c.distance(g.player,p));
  });
  const previousBursts=await page.evaluate(()=>window.__hollow.audio.fireworkBurstCount);
  await expect(page.locator('#subtitle')).toContainText('still asking');
  await page.waitForFunction(()=>window.__hollow.view.scene.getObjectByName('unanswered-signal').visible);
  await advance(page,6);await shot(page,'shore-celebration');
  await page.waitForFunction(before=>window.__hollow.audio.fireworkBurstCount>before,previousBursts,{timeout:15000});
  expect(await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),shows=window.__hollow.view.storyWorld.finale.celebrationShows;
    return c.CELEBRATION_SITES.filter((site,i)=>shows[i].group.visible&&c.distance(shows[i].group.position,site)<.01).map(site=>site.drive);
  })).toEqual(['EAST MARINE DRIVE','EAST MARINE DRIVE','SOUTH QUAY','SOUTH QUAY','WEST ESPLANADE','WEST ESPLANADE']);
  for(const site of [0,2,4]){
    await page.evaluate(async site=>{
      const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,p=c.CELEBRATION_SITES[site];
      g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
      g.player.pitch=Math.atan2(c.walkHeightAt(p.x,p.z)+78-c.playerEye(g),c.distance(g.player,p));
    },site);await shot(page,`celebration-marine-drive-${site/2}`);
  }
  await advance(page,45);
  expect(await page.evaluate(()=>window.__hollow.game.phase)).toBe('playing');
  expect(await page.evaluate(()=>window.__hollow.game.ghostActive)).toBe(false);
  await page.evaluate(()=>{
    const {game:g,world}=window.__hollow;Object.assign(g.player,world.hides.find(h=>h.id==='watch-room-bed').entry);
  });await frames(page);await page.keyboard.press('KeyE');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.phase)).toBe('won');
  await expect(page.locator('#ending-title')).toHaveText('The light stays on.');
  expect(errors).toEqual([]);
});

test('the lighthouse can answer the amber lamp and guide Mio home without an investigation',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hollow-signal-level-3-save-v1',
    JSON.stringify({version:3,checkpoint:'lantern',story:{moonstonePlaced:true}})));
  await boot(page);await page.locator('#continue').click();
  await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,{x:c.LANTERN_WHEEL.x,z:c.LANTERN_WHEEL.z+1});
    const aim=c.lensAim(g,c.tenderPosition(0));g.lensYaw=aim.yaw;g.lensPitch=aim.pitch;
  });
  await page.keyboard.press('KeyE');await frames(page);
  await expect(page.locator('#lens-status')).toContainText('F: FLASH');
  const location=await page.evaluate(()=>{
    const {scene,camera}=window.__hollow.view,boat=scene.getObjectByName('mio-tender');
    const p=boat.position.clone();p.y=4;p.project(camera);
    return boat.visible&&Math.hypot(p.x,p.y)<.01&&p.z<1;
  });
  expect(location).toBe(true);
  await page.keyboard.press('KeyF');await advance(page,.6);await page.keyboard.press('KeyF');
  await expect(page.locator('#objective-text')).toHaveText('The long light');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    for(let i=0;i<400&&!g.banished;i++){
      const {yaw,pitch}=c.tenderBearing(g);
      c.updateGame(g,{left:yaw>0,right:yaw<0,forward:pitch>0,backward:pitch<0},.05,world);
    }
  });
  await expect(page.locator('#objective-text')).toHaveText('Forty-one ashore.');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hollow-signal-level-3-save-v1')).story.broughtHome)).toBe(true);
  await page.keyboard.press('KeyE');
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    Object.assign(g.player,{x:c.KEEPER.x,z:c.KEEPER.z,towerY:40});g.place='lookout';
    c.updateGame(g,{},.05,world);
    Object.assign(g.player,{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-11});c.updateGame(g,{},.05,world);
    Object.assign(g.player,world.hides.find(h=>h.id==='watch-room-bed').entry);
  });
  await expect(page.locator('#subtitle')).toContainText('Forty-one');
  expect(await page.evaluate(()=>window.__hollow.view.scene.getObjectByName('unanswered-signal').visible)).toBe(false);
  await page.keyboard.press('KeyE');
  await expect(page.locator('#ending-title')).toHaveText('Forty-one ashore.');
});

test('controller LT deploys the two saved flares from the high gallery without stealing RT optics',async({page})=>{
  test.setTimeout(180000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.testPad={index:0,id:'Flare controller',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.testPad]});
    if(!localStorage.getItem('hollow-signal-level-3-save-v1'))
      localStorage.setItem('hollow-signal-level-3-save-v1',JSON.stringify({version:2,checkpoint:'keeper',
        story:{noteRead:true},pickedFlares:[0,1],flareStock:2}));
  });
  await boot(page);await page.locator('#continue').click();await page.waitForFunction(()=>!!window.__hollow.game);
  await page.keyboard.press('Escape');await expect(page.locator('#pause')).toBeVisible();await frames(page);
  await pressPad(page,13);await expect(page.locator('#mode-switch')).toBeFocused();
  await pressPad(page,13);await expect(page.locator('#read-note')).toBeFocused();
  await pressPad(page,0);await expect(page.locator('#reading')).toBeVisible();
  expect(await page.locator('#reading .modal-panel').evaluate(panel=>panel.scrollTop)).toBe(0);
  await pressPad(page,1);await expect(page.locator('#pause')).toBeVisible();
  await pressPad(page,9);await page.waitForFunction(()=>!window.__hollow.paused);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),{game:g,world}=window.__hollow;
    Object.assign(g.player,{x:c.LIGHTHOUSE.x+11.3,z:c.LIGHTHOUSE.z-11.8,towerY:40});g.place='lookout';g.grace=999;
    if(c.upperBlocked(g.player,world))throw Error('Flare viewpoint must be inside the walkable gallery');
    for(const yaw of [-Math.PI/2,-Math.PI/4,0])for(const pitch of [-1.2,-1,-.8]){
      Object.assign(g.player,{yaw,pitch});const target=c.flareTarget(g,world);
      if(target&&c.playerEye(g)-target.y>30)return;
    }
    throw Error('There is no valid high-gallery flare throw');
  });await frames(page);
  await pressPad(page,6);
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(1);
  await pressPad(page,7);await expect(page.locator('#binocular-view')).toBeVisible();
  await pressPad(page,6);expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(1);
  await pressPad(page,7);await expect(page.locator('#binocular-view')).toBeHidden();
  await page.keyboard.press('KeyG');await frames(page);
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(0);
  await advance(page,2.4);await expect(page.locator('#flare-timer')).toBeVisible();
  expect(await page.evaluate(()=>window.__hollow.game.flares.every(f=>f.state==='armed'))).toBe(true);
  await advance(page,15);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.shows.slice(1,3).every(s=>s.group.visible))).toBe(true);
  expect(await page.evaluate(()=>window.__hollow.view.storyWorld.shows.slice(3).every(s=>!s.group.visible))).toBe(true);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game,f=g.flares[0];
    g.player.yaw=Math.atan2(g.player.x-f.x,g.player.z-f.z);
    g.player.pitch=Math.atan2(f.y+37-c.playerEye(g),c.distance(g.player,f));
  });await advance(page,2);await shot(page,'gallery-player-fireworks');
  const fireworkPixels=await page.evaluate(()=>{
    const {view}=window.__hollow,shows=view.storyWorld.shows.slice(1,3),gl=view.renderer.getContext(),size=320,
      x=Math.round(gl.drawingBufferWidth/2-size/2),y=Math.round(gl.drawingBufferHeight/2-size/2),
      shown=new Uint8Array(size*size*4),hidden=new Uint8Array(size*size*4);
    shows.forEach(s=>s.group.visible=false);view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,hidden);
    shows.forEach(s=>s.group.visible=true);view.composer.render();gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,shown);
    let changed=0;for(let i=0;i<shown.length;i+=4)if(Math.abs(shown[i]-hidden[i])+Math.abs(shown[i+1]-hidden[i+1])+Math.abs(shown[i+2]-hidden[i+2])>30)changed++;
    return changed;
  });
  expect(fireworkPixels).toBeGreaterThan(100);
  await page.keyboard.press('Escape');await expect(page.locator('#pause')).toBeVisible();
  await page.reload();await expect(page.locator('#continue')).toBeVisible({timeout:90000});await page.locator('#continue').click();
  await page.waitForFunction(()=>!!window.__hollow?.game);
  expect(await page.evaluate(()=>window.__hollow.game.flareStock)).toBe(0);
  expect(await page.evaluate(()=>window.__hollow.game.pickedFlares)).toEqual([0,1]);
  expect(await page.evaluate(()=>window.__hollow.game.flares.length)).toBe(2);
  await page.waitForFunction(()=>window.__hollow.game.enemy.mode==='decoy');
  expect(errors).toEqual([]);
});

test('controller optics and hiding work, pause freezes the mission and checkpoint progress is isolated',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.testPad={index:0,id:'Town controller',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.testPad]});
    localStorage.setItem('hollow-signal-save-v1','{"found":[1,4]}');
    localStorage.setItem('hollow-signal-level-1-save-v1','{"found":[0,3]}');
    localStorage.setItem('hollow-signal-settings-v1','{"volume":37}');
    localStorage.setItem('hollow-signal-level-3-save-v1','{"version":1,"checkpoint":"grid"}');
  });
  await boot(page);await expect(page.locator('#continue')).toBeVisible();
  await pressPad(page,13);await pressPad(page,0);
  await expect(page.locator('#hud')).toBeVisible();
  expect(await page.evaluate(()=>document.pointerLockElement)).toBeNull();
  expect(await page.evaluate(()=>window.__hollow.game.stage)).toBe('grid');
  await pressPad(page,15);await expect(page.locator('#reading-label')).toContainText('STORY JOURNAL');
  await expect(page.locator('#journal-help')).toContainText('D-pad left');
  await pressPad(page,1);await expect(page.locator('#reading')).toBeHidden();
  await pressPad(page,7);await expect(page.locator('#binocular-view')).toBeVisible();
  await pressPad(page,12);await expect(page.locator('#zoom-readout')).toHaveText('5x');
  await page.evaluate(()=>window.testPad.axes[1]=-.8);await frames(page,8);
  await page.evaluate(()=>window.testPad.axes[1]=0);
  await expect(page.locator('#zoom-readout')).toHaveText('5x');
  await pressPad(page,7);await expect(page.locator('#binocular-view')).toBeHidden();
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    Object.assign(g.player,c.RING_ROAD[0],{yaw:Math.PI,pitch:0});
    Object.assign(g.enemy,{x:g.player.x,z:g.player.z+12,mode:'chase',towerY:null});
    g.grace=100;
  });await frames(page);
  await pressPad(page,7);await expect(page.locator('#binocular-view')).toBeVisible();
  await pressPad(page,7);await shot(page,'smoky-geisha');
  const smokeBefore=await page.evaluate(()=>window.__hollow.view.ghostSmoke.children[0].position.toArray());
  await frames(page,8);
  expect(await page.evaluate(()=>window.__hollow.view.ghostSmoke.children[0].position.toArray())).not.toEqual(smokeBefore);
  await pressPad(page,9);await expect(page.locator('#pause')).toBeVisible();
  const state=await page.evaluate(()=>({time:window.__hollow.game.elapsed,ghost:window.__hollow.game.enemy.x,
    smoke:window.__hollow.view.ghostSmoke.children[0].position.toArray()}));
  await page.waitForTimeout(500);
  expect(await page.evaluate(()=>({time:window.__hollow.game.elapsed,ghost:window.__hollow.game.enemy.x,
    smoke:window.__hollow.view.ghostSmoke.children[0].position.toArray()}))).toEqual(state);
  expect(await page.evaluate(()=>window.__hollow.audio.voices.size)).toBe(0);
  await pressPad(page,13);await expect(page.locator('#mode-switch')).toBeFocused();
  await pressPad(page,13);await pressPad(page,0);
  await expect(page.locator('#settings')).toBeVisible();await expect(page.locator('#volume')).toHaveValue('65');
  await pressPad(page,1);await expect(page.locator('#pause')).toBeVisible();
  await pressPad(page,0);await expect(page.locator('#pause')).toBeHidden();
  await page.evaluate(()=>{
    const {world,game}=window.__hollow;Object.assign(game.player,world.hides.find(h=>h.type==='wardrobe'&&h.towerY==null).entry);
  });await frames(page);await pressPad(page,0);
  expect(await page.evaluate(()=>window.__hollow.game.hiding.type)).toBe('wardrobe');
  await pressPad(page,1);expect(await page.evaluate(()=>window.__hollow.game.hiding)).toBeNull();
  await page.evaluate(()=>window.testPad.connected=false);await expect(page.locator('#pause')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hollow-signal-save-v1')).found)).toEqual([1,4]);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hollow-signal-level-1-save-v1')).found)).toEqual([0,3]);
  await page.locator('#pause-choose-level').click();await expect(page.locator('#level-3')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the nearby survey follows the player and M switches to the full map',async({page})=>{
  await boot(page);await page.locator('#start').click();
  async function readMap(dx){
    await page.evaluate(dx=>{
      const {game:g}=window.__hollow;
      Object.assign(g.player,{x:g.cars[0].x+dx,z:g.cars[0].z,yaw:0});
    },dx);
    await frames(page,5);
    return page.evaluate(()=>{
      const ctx=document.querySelector('#map').getContext('2d');
      const pixel=(x,y)=>[...ctx.getImageData(x,y,1,1).data].slice(0,3);
      const row=ctx.getImageData(0,210,420,1).data;
      const carX=Array.from({length:420},(_,x)=>x).find(x=>row[4*x]===141&&row[4*x+1]===195&&row[4*x+2]===210);
      return {center:pixel(210,210),carX};
    });
  }
  const a=await readMap(10),b=await readMap(30);
  expect(a.center).toEqual([227,237,204]);expect(b.center).toEqual(a.center);
  expect(a.carX-b.carX).toBeGreaterThan(25);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map-panel')).toHaveClass(/expanded/);
  expect((await readMap(30)).center).not.toEqual(a.center);
  await page.keyboard.press('KeyM');
  expect(await readMap(30)).toEqual(b);
});

test('cars drive with keyboard and controller, switch 1P/3P, keep optics usable and freeze on pause',async({page})=>{
  test.setTimeout(240000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    window.testPad={index:0,id:'Driving controller',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.testPad]});
  });
  await boot(page);await page.locator('#start').click();await page.waitForFunction(()=>!!document.pointerLockElement);
  await page.evaluate(async()=>{
    const c=await import('/levels/3/src/core.js'),g=window.__hollow.game;
    g.hasBinoculars=true;
    Object.assign(g.player,c.carPoint(g.cars[0],-1.85,0));
  });await frames(page);
  await expect(page.locator('#interaction')).toContainText('Drive Fiat Punto');
  await page.keyboard.press('KeyE');await frames(page);
  await expect(page.locator('#stance')).toContainText('1P');
  expect(await page.evaluate(()=>window.__hollow.view.headlights.visible)).toBe(true);
  await shot(page,'car-first-person');
  await page.keyboard.press('KeyV');await frames(page);
  expect(await page.evaluate(()=>{
    const {view,game}=window.__hollow;
    return Math.hypot(view.camera.position.x-game.player.x,view.camera.position.z-game.player.z);
  })).toBeGreaterThan(5);
  await shot(page,'car-third-person');
  await page.keyboard.press('KeyB');await expect(page.locator('#binocular-view')).toBeVisible();
  expect(await page.evaluate(()=>{
    const {view,game}=window.__hollow;
    return Math.hypot(view.camera.position.x-game.player.x,view.camera.position.z-game.player.z);
  })).toBeLessThan(.01);
  for(let i=0;i<17;i++)await page.keyboard.press('Equal');
  await expect(page.locator('#zoom-readout')).toHaveText('20x');
  await page.waitForFunction(()=>Math.abs(window.__hollow.view.camera.fov-2*Math.atan(Math.tan(73*Math.PI/360)/20)*180/Math.PI)<.01);
  await page.mouse.wheel(0,120);await expect(page.locator('#zoom-readout')).toHaveText('19x');
  await pressPad(page,12);await pressPad(page,12);
  await expect(page.locator('#zoom-readout')).toHaveText('20x');
  await shot(page,'binoculars-20x');
  const distant=await page.evaluate(()=>{
    const {view,game}=window.__hollow;
    view.camera.position.set(710,70,152);
    view.camera.lookAt(-464,145,-448);
    view.animate(game.elapsed,game);
    return {castle:view.scene.getObjectByName('highmere-castle-precinct').visible,lake:view.lake.visible,
      error:view.renderer.getContext().getError()};
  });
  expect(distant).toEqual({castle:true,lake:true,error:0});
  await page.keyboard.press('KeyB');await frames(page);
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>window.__hollow.game.cars[0].speed*3.6>79.99);
  await page.keyboard.up('KeyW');
  await expect(page.locator('#stance')).toContainText('FIAT PUNTO');
  const {speed,needle}=await page.evaluate(()=>{
    const {game,view}=window.__hollow;
    return {speed:game.cars[0].speed*3.6,needle:view.carGroups.get(game.driving).needles[0].rotation.z};
  });
  expect(speed).toBeGreaterThan(70);expect(speed).toBeLessThanOrEqual(80.001);
  expect(needle).toBeCloseTo(2.35-speed/200*4.7,3);
  await shot(page,'car-coasting');
  expect(await page.evaluate(()=>window.__hollow.game.driven)).toBeGreaterThan(24);
  await page.keyboard.down('Space');await page.waitForFunction(()=>window.__hollow.game.cars[0].speed===0);await page.keyboard.up('Space');
  await page.keyboard.press('Escape');await expect(page.locator('#pause')).toBeVisible();
  const position=await page.evaluate(()=>({x:window.__hollow.game.cars[0].x,z:window.__hollow.game.cars[0].z,t:window.__hollow.game.elapsed}));
  await page.waitForTimeout(300);
  expect(await page.evaluate(()=>({x:window.__hollow.game.cars[0].x,z:window.__hollow.game.cars[0].z,t:window.__hollow.game.elapsed}))).toEqual(position);
  expect(await page.evaluate(()=>window.__hollow.audio.engine.gain.value)).toBe(0);
  await page.locator('#resume').click();await expect(page.locator('#pause')).toBeHidden();
  await frames(page,2); // Let the controller observe neutral after the resume input lockout.
  await pressPad(page,11);await expect(page.locator('#stance')).toContainText('1P');
  await pressPad(page,11);await expect(page.locator('#stance')).toContainText('3P');
  const before=await page.evaluate(()=>window.__hollow.game.driven);
  await page.evaluate(()=>window.testPad.axes[1]=-.8);await frames(page,20);
  await page.evaluate(()=>{window.testPad.axes[1]=0;window.testPad.buttons[4]={pressed:true,value:1};});
  await page.waitForFunction(()=>window.__hollow.game.cars[0].speed===0);
  await page.evaluate(()=>window.testPad.buttons[4]={pressed:false,value:0});
  expect(await page.evaluate(()=>window.__hollow.game.driven)).toBeGreaterThan(before);
  await page.evaluate(()=>Object.assign(window.__hollow.game.cars[0],{x:540,z:152,yaw:-Math.PI/2,speed:15}));
  await page.keyboard.down('KeyW');await page.keyboard.down('KeyD');await page.keyboard.down('KeyS');
  await page.waitForFunction(()=>window.__hollow.game.cars[0].slip<-.12);
  await expect(page.locator('#stance')).toContainText('DRIFT');
  await page.keyboard.up('KeyS');await page.keyboard.up('KeyD');await page.keyboard.up('KeyW');
  await page.keyboard.down('Space');await page.waitForFunction(()=>window.__hollow.game.cars[0].speed===0);await page.keyboard.up('Space');
  await expect(page.locator('#stance')).not.toContainText('DRIFT');
  await pressPad(page,0);expect(await page.evaluate(()=>window.__hollow.game.driving)).toBeNull();
  expect(await page.evaluate(()=>window.__hollow.view.headlights.visible)).toBe(false);
  expect(errors).toEqual([]);
});
