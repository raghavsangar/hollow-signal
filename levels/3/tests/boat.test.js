import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialIndex } from '../../2/src/navigation.js';
import { BOAT_DOCKS, BOAT_SPEED, HELM, WATER_LEVEL, aboard, blocked, boatBlocked, boatPoint, clamp, createGame,
  createWorldData, distance, drivingCamera, flareTarget, floorHeight, interact, interaction, isValidSave, lakeBlocked,
  LANTERN_MARKET, mooringFor, playerEye, saveGame, shoreDistance, shorePoint, terrainHeight, toggleBinoculars,
  toggleDrivingView, updateGame } from '../src/core.js';

const world=createWorldData(),[quay,stream]=BOAT_DOCKS;
function tick(g,seconds,input={}){
  for(let i=0;i<Math.round(seconds/.05);i++)updateGame(g,input,.05,world);
}
function walk(g,to){
  for(let i=0;i<400&&distance(g.player,to)>.03;i++){
    g.player.yaw=Math.atan2(g.player.x-to.x,g.player.z-to.z);
    tick(g,.05,{forward:Math.min(1,distance(g.player,to)/.16)});
  }
  assert.ok(distance(g.player,to)<.03,'unobstructed walk between shore and pontoon');
}
function steerTo(g,to,radius){
  for(let i=0;i<2600&&distance(g.boat,to)>radius;i++){
    const b=g.boat,angle=Math.atan2(b.x-to.x,b.z-to.z)-b.yaw;
    const rudder=clamp(4*Math.atan2(Math.sin(angle),Math.cos(angle)),-1,1);
    tick(g,.05,{forward:clamp(distance(b,to)/25,.22,1),left:Math.max(0,rudder),right:Math.max(0,-rudder)});
    assert.ok(!boatBlocked(b));
  }
  assert.ok(distance(g.boat,to)<=radius,'reachable by throttle and rudder alone');
}

test('walk from the market to the helm, pilot the crossing both ways and walk ashore at the stream',()=>{
  const g=createGame();Object.assign(g.player,boatPoint(quay,0,2));
  assert.equal(interaction(g,world),null);
  for(const [from,to] of [[quay,stream],[stream,quay]]){
    walk(g,from.board);assert.equal(interaction(g,world)?.type,'boat-enter');assert.ok(interact(g,world));
    assert.ok(aboard(g));assert.ok(distance(g.player,boatPoint(g.boat,HELM.x,HELM.z))<1e-8);
    tick(g,4,{forward:1});
    steerTo(g,boatPoint(to.berth,to.side*2,-45),1.2);
    steerTo(g,boatPoint(to.berth,to.side*2,-1),1.1);
    assert.equal(mooringFor(g.boat),to);assert.equal(interact(g,world),false,'first press stops a moving vessel');
    assert.equal(g.boat.speed,0);assert.ok(aboard(g));assert.ok(interact(g,world));
    assert.equal(g.boat.moored,to.id);assert.equal(aboard(g),false);assert.ok(!blocked(g.player,world));
    assert.ok(floorHeight(g)>WATER_LEVEL+.5);walk(g,boatPoint(to,0,2));
    assert.ok(terrainHeight(g.player.x,g.player.z)>WATER_LEVEL+1);assert.equal(g.player.towerY,null);
    assert.equal(interaction(g,world),null,'cannot board from the shore at a distance');
  }
});

test('a waterborne hull cannot beach, traverse a pier or skiff, or put a passenger into open water',()=>{
  const g=createGame();Object.assign(g.player,quay.board);assert.ok(interact(g,world));
  assert.ok(boatBlocked({...LANTERN_MARKET.boats[1],yaw:0}));
  assert.ok(boatBlocked({...quay.end,yaw:quay.yaw}));assert.ok(!boatBlocked(quay.berth));
  Object.assign(g.boat,shorePoint(0,-18),{yaw:-Math.PI/2});
  tick(g,9,{forward:1});assert.equal(g.boat.speed,0);
  assert.ok(shoreDistance(g.boat.x,g.boat.z)<-6);assert.ok(!boatBlocked(g.boat));
  const bow=boatPoint(g.boat,0,-4.7);assert.ok(terrainHeight(bow.x,bow.z)<WATER_LEVEL);
  const oldX=g.boat.x;tick(g,4,{backward:1});assert.ok(g.boat.x<oldX-4);assert.ok(g.boat.speed<0);
  assert.equal(interact(g,world),false);assert.equal(interact(g,world),false);
  assert.ok(aboard(g));assert.equal(interaction(g,world),null);
  assert.ok(lakeBlocked(g.player));assert.equal(flareTarget(g,world),null);
  Object.assign(g.boat,stream.berth);
  const obstruction={...stream.board,type:'circle',radius:1};
  assert.equal(interact(g,{...world,spatial:new SpatialIndex([obstruction])}),false);
  assert.ok(aboard(g),'do not disembark onto a blocked deck');
  assert.ok(interact(g,world));Object.assign(g.player,boatPoint(stream,0,-stream.rampEnd-.7),{yaw:stream.yaw,pitch:-.36});
  const target=flareTarget(g,world);
  assert.ok(target&&target.y>WATER_LEVEL&&terrainHeight(target.x,target.z)<WATER_LEVEL,'on foot the pontoon, not the lakebed, receives the flare');
});

test('the helm turns with the hull, free look does not steer, and optics brake at a water-relative eye',()=>{
  const g=createGame();Object.assign(g.player,quay.board);assert.ok(interact(g,world));
  g.player.yaw+=.6;tick(g,7,{forward:1});assert.ok(Math.abs(g.boat.speed-BOAT_SPEED)<.01);
  assert.ok(Math.abs(g.boat.yaw-quay.yaw)<1e-8);
  tick(g,1,{forward:1,left:.7});assert.ok(g.boat.yaw>quay.yaw+.1);
  assert.ok(Math.abs((g.player.yaw-g.boat.yaw)-.6)<1e-6);
  assert.ok(playerEye(g)>WATER_LEVEL+1.6&&playerEye(g)<WATER_LEVEL+2.5);
  assert.equal(drivingCamera(g,world),null);assert.ok(toggleDrivingView(g));
  assert.ok(distance(drivingCamera(g,world).position,g.boat)>9);
  g.hasBinoculars=true;assert.ok(toggleBinoculars(g));tick(g,2,{forward:1});
  assert.equal(g.boat.speed,0);assert.equal(drivingCamera(g,world),null);
  assert.ok(toggleBinoculars(g));assert.ok(drivingCamera(g,world));
});

test('v1/v2/v3 story checkpoints saved afloat resume on land with the launch back at the market',()=>{
  for(const saved of [{version:1,checkpoint:'grid'},{version:2,checkpoint:'rescue',story:{}},
    {version:3,checkpoint:'shrine',story:{friendSeen:true,noteRead:true,scrollRead:true},pickedFlares:[0],flareStock:1}]){
    const g=createGame(saved),before=saveGame(g);
    Object.assign(g.player,quay.board);assert.ok(interact(g,world));tick(g,4,{forward:1});
    const checkpoint=saveGame(g);assert.ok(isValidSave(checkpoint));assert.deepEqual(checkpoint,before);
    const restored=createGame(JSON.parse(JSON.stringify(checkpoint)));
    assert.equal(restored.driving,null);assert.ok(!lakeBlocked(restored.player));
    assert.equal(restored.boat.moored,quay.id);assert.equal(distance(restored.boat,quay.berth),0);
    assert.equal(restored.checkpoint,g.checkpoint);assert.equal(restored.flareStock,g.flareStock);
    assert.equal(restored.scrollRead,g.scrollRead);assert.deepEqual(restored.pickedFlares,g.pickedFlares);
  }
});
