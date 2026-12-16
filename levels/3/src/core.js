import { NavigationGrid, SpatialIndex } from '../../2/src/navigation.js';
import { handleCar, impactCar, stopCar } from './cars.js';
import { createNight, saveNight, nightInteraction, useNight, updateNight, cases, caseTarget } from './night.js';
import { raceAction } from './kiri-race.js';
import { BOAT_DECK, aboard, boatAction, createBoat, dockFloor, dockWalkBlocked, driveBoat, useBoat } from './boat.js';
import { MAP_SIZE, BOUNDARY, WATER_LEVEL, LIGHTHOUSE, KEEPER, BINOCULAR_PICKUP, SPAWN, FIRE, FIRST_SIGHTING, GRID, GRID_GATE, SWITCH, KEY, ISLAND,
  BUILDINGS, WATERFRONT_PROPS, LANTERN_MARKET, RIDGE_CASTLE, EAST_CAMPUS, EAST_HIGHLANDS, HIGH_SCHOOL, EAST_STREAM, SAKURA_HOUSE, YOKOCHO_MARKET, PINE_SHRINE, CHAPEL_STAIRS, RURAL_SITES,
  CAR_SPAWNS, ENTRANCE_PATHS, streetLampSites, roadGrade, RING_ROAD, TERRACE_ROADS, HILL_ROADS, FOREST_PATH, GRID_ROAD, TOWER_APPROACH, ROADS, TRAILS, heightAt, rawHeight, walkHeightAt as terrainWalkHeight, shoreDistance,
  shorePoint, localPoint, randomGenerator, clamp, distance, segmentDistance, pathDistance } from './geography.js';
import { TOWER_PATH, TOWER_TRAVEL, TOWER_DECK, ROOM_WALLS, ROOM_DOOR, LOOKOUT,
  LANTERN_HEIGHT, LANTERN_DECK, LANTERN_WALLS, LANTERN_LENS, lanternSurface, lanternStairHeight, onLanternDeck,
  towerPosition, towerTravelAt, towerSurface, insideTower, onTowerDeck, insideWatchRoom } from './tower.js';
import { FEEDER_HUT, WORKSHOP_KEY, WORKSHOP, WORKSHOP_DOOR, LAKE_CHAPEL, SHRINE, SHRINE_ENTRY, SHRINE_SCROLL, SHRINE_POOL,
  POOL_EDGE, PAPER_SCROLL, POND_ROCKS, SHRINE_TORII, SHRINE_LANTERNS, FRIEND, RESCUE_FLARE, FRIEND_NOTE, FRIEND_FLARES, KEEPER_MAP, HIDDEN_HOUSE,
  GRID_APPROACH, GARGOYLES, MOONSTONE_POINT, CAGE, CAGE_ROPE, CAGE_POSTS } from './geography.js';
import { RESTORED_SECONDS, FLARE, FLARE_IDS, STORY_FLAGS, storyStage } from './story.js';
import { darkBarrierActive, underCage, trapReserve, finaleInteraction, useFinaleInteraction, moveLens,
  updateFinale, finaleSpawn, finaleObjective, finaleTarget } from './finale.js';
import { townFixtureBlocked } from './residents.js';
import { createTownLife, saveTownLife, townNow, updateTownLife } from './town-life.js';
import { driveTownBike, ensureTownBike, ensureTownBikes, townInteraction, updateTownActivities, useTownInteraction } from './town-activities.js';
export * from './geography.js';
export * from './tower.js';
export * from './boat.js';
export * from './story.js';
export * from './finale.js';
export const STAGES = ['arrival', 'blackout', 'equip', 'scout', 'approach', 'hide', 'forest', 'grid', 'restore', 'complete',
  'feeder-danger','signal','return','shrine','moonstone','reveal-note','house','gargoyles','moonstone-found',
  'trap','purify','repair','lantern','banish','retire','balcony','celebration'];
export const BLACKOUT_DELAY=7, SIGHTING_SECONDS=5, INITIAL_RUSH_SECONDS=12;
export const WALK_SPEED = 3.2;
export const SPEED = { roam: 6, chase: 6, search: 6, rush: 18 };
export const SIGHT_RANGE = 50, SEARCH_SECONDS = 30, SEARCH_RADIUS = 10;
const KEEPER_SEARCH_ENTRY={x:KEEPER.x+1,z:KEEPER.z+4,towerY:40};
const lerp = (a, b, t) => a + (b - a) * t;
export function lakeBlocked(p, radius = 0) {
  const dock = dockWalkBlocked(p, radius);
  if (dock !== null) return dock;
  if (EAST_HIGHLANDS.waterway(p, radius)) return true;
  if (EAST_CAMPUS.waterway(p, radius)) return true;
  const ridgeDry = roadGrade(p.x, p.z).distance < 4.8 ||
    ((d => d >= 5.2 && d <= 11.4)(shoreDistance(p.x, p.z)) && terrainWalkHeight(p.x, p.z) > 6.8);
  if (RIDGE_CASTLE.waterway(p, radius, ridgeDry)) return true;
  if (distance(p, ISLAND) < ISLAND.radius - 1.1 - radius && rawHeight(p.x, p.z) > WATER_LEVEL + 0.35) return false;
  return shoreDistance(p.x, p.z) < 3.5 + radius;
}
export function walkHeightAt(x,z){return dockFloor(x,z)??terrainWalkHeight(x,z);}
export function floorHeight(game) {
  if(aboard(game))return BOAT_DECK;
  if (game.player.towerY != null) return heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + game.player.towerY + .17;
  for (const b of BUILDINGS) if (b.open) {
    const w = b.turn % 2 ? b.d : b.w, d = b.turn % 2 ? b.w : b.d;
    if (Math.abs(game.player.x - b.x) < w / 2 && Math.abs(game.player.z - b.z) < d / 2) return heightAt(b.x, b.z) + .17;
  }
  if(Math.abs(game.player.x-WORKSHOP.x)<WORKSHOP.d/2&&Math.abs(game.player.z-WORKSHOP.z)<WORKSHOP.w/2)
    return heightAt(WORKSHOP.x,WORKSHOP.z)+.17;
  return walkHeightAt(game.player.x, game.player.z);
}
export function playerEye(game) {
  if(game.life?.cycling)return floorHeight(game)+1.44;
  if(game.life?.seatedAt)return floorHeight(game)+.95;
  if(game.driving)return floorHeight(game)+(aboard(game)?1.35:drivenVehicle(game).model.height-.22);
  if (game.hiding) return floorHeight(game) + (game.hiding.type === 'bed' ? 0.3 : 1.45);
  return floorHeight(game) + (game.player.crouching ? 0.95 : 1.7);
}
function box(x, z, w, d, height, y, kind = 'wall') {
  return { x, z, w, d, height, y, type: 'box', kind, solid: true };
}
function buildingBox(building, x, z, w, d, height, kind = 'wall') {
  const p = localPoint(building, x, z), turn = building.turn % 2;
  return box(p.x, p.z, turn ? d : w, turn ? w : d, height, heightAt(building.x, building.z)+(building.elevation||0), kind);
}
export function createWorldData() {
  const obstacles = [], upperObstacles=[], lanternObstacles=[], visibilityObstacles=[], furniture = [], interiors=[], hides = [], trees = [], bushes = [], props = [], random = randomGenerator();
  const entrancePaths=ENTRANCE_PATHS.map(a=>a.path);
  for (const b of [...BUILDINGS,KEEPER]) {
    const solids=b.tower?upperObstacles:obstacles;
    if (!b.open) {
      obstacles.push(buildingBox(b, 0, 0, b.w, b.d, b.floors * 3.6 + 0.6));
    } else {
      if(!b.tower&&b.floors>1){
        const upper=buildingBox(b,0,0,b.w,b.d,(b.floors-1)*3.6+.6,'upper-building');
        upper.y+=3.6;visibilityObstacles.push(upper);
      }
      const gap = 3.4, side = (b.w - gap) / 2;
      if(!b.tower)solids.push(buildingBox(b, -b.w / 2, 0, 0.35, b.d, 3.6), buildingBox(b, b.w / 2, 0, 0.35, b.d, 3.6),
        buildingBox(b, -(gap + side) / 2, b.d / 2, side, 0.35, 3.6),
        buildingBox(b, (gap + side) / 2, b.d / 2, side, 0.35, 3.6));
      if (!b.tower) solids.push(buildingBox(b, 0, -b.d / 2, b.w, 0.35, 3.6));
      if(b.tower){
        solids.push(buildingBox(b,2.5,-2.5,1.6,1,.9,'furniture'));
        solids.push(buildingBox(b,6.2,1,.95,2.8,2.5,'furniture'));
      }else{
        const decorRandom=randomGenerator([...b.id].reduce((seed,ch)=>Math.imul(seed,31)+ch.charCodeAt(0),831));
        const palette=Math.floor(decorRandom()*4),frontDesk=b.w<12||decorRandom()<.5,frontCouch=decorRandom()<.5;
        const desk={x:-b.w/2+1.6,z:(frontDesk?1:-1)*(b.d/2-.85)};
        const couch={x:b.w/2-(frontCouch?2:.75),z:frontCouch?b.d/2-.75:1.2};
        const add=(kind,x,z,w,d,height,turn=0,solid=true,extra={})=>{
          const item={id:`${b.id}-${kind}`,building:b,kind,x,z,w,d,height,turn,palette,...extra};
          interiors.push(item);
          if(solid){
            const sideways=Math.abs(Math.sin(turn))>.5;
            solids.push(buildingBox(b,x,z,sideways?d:w,sideways?w:d,height,'furniture'));
          }
        };
        add('desk',desk.x,desk.z,2,.85,.85,frontDesk?Math.PI:0);
        add('table',1.85,-1.6,1.5,1.15,.82);
        add('chair',1.85,-.55,.65,.65,.95);
        add('couch',couch.x,couch.z,2.9,1.2,1.15,frontCouch?Math.PI:-Math.PI/2);
        add('coffee-table',frontCouch?couch.x:couch.x-1.8,frontCouch?couch.z-1.8:couch.z,1.15,1.3,.48);
        add('kitchen',-1.2,-b.d/2+.7,3.4,1.1,.95);
        add('fridge',1.15,-b.d/2+.8,.9,1.25,2.1);
        add('mirror',b.w/2-2.85,-b.d/2+.22,1.05,.08,1.4,0,false,{y:1.8});
        add('portrait',-b.w/2+1.3,-b.d/2+.23,1.15,.08,1.65,0,false,{y:2.05,art:Math.floor(decorRandom()*6)});
        add('lamp',desk.x+(frontDesk?-.55:.55),desk.z,.35,.35,.6,0,false,{y:.87,oil:true});
        add('pendant',1.85,-1.6,.6,.6,.4,0,false,{y:2.85});
      }
      for (const [type, x, z, w, d] of [['bed', b.tower?-5.7:-b.w / 2 + 3.5, b.tower?1:0, 2.4, 3.1],
        ['wardrobe', b.tower?4.5:b.w / 2 - 1.1, b.tower?5.2:-b.d / 2 + 1.1, 1.6, 1.2]]) {
        const id = `${b.id}-${type}`, item = { id, type, building: b, x, z, w, d, turn:b.tower&&type==='wardrobe'?Math.PI:0 };
        furniture.push(item);
        solids.push(buildingBox(b, x, z, w, d, type === 'bed' ? 0.83 : 2.5, 'furniture'));
        const hidden = localPoint(b,x,z+.1);
        const offsets=[[0,d/2+.75],[0,-d/2-.75],[-w/2-.75,0],[w/2+.75,0]];
        const entries=offsets.map(([dx,dz])=>{
          const entry=localPoint(b,x+dx,z+dz);
          return {...entry,yaw:Math.atan2(hidden.x-entry.x,hidden.z-entry.z)};
        });
        hides.push({ id, type, building: b.id, entry:entries[0],entries,hidden,
          bounds:b,towerY:b.tower?40:null,yaw:entries[item.turn?1:0].yaw });
      }
    }
  }
  const towerY=heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z);
  upperObstacles.push(box(FRIEND_FLARES.x,FRIEND_FLARES.z,1,.7,.6,towerY+40,'furniture'));
  obstacles.push(box(LIGHTHOUSE.x,LIGHTHOUSE.z,14,16,40,towerY,'tower'));
  for(const {x,z,w,d}of TOWER_DECK)
    visibilityObstacles.push(box(LIGHTHOUSE.x+x,LIGHTHOUSE.z+z,w,d,.16,towerY+40,'floor'));
  for(const {x,z,w,d}of ROOM_WALLS)
    upperObstacles.push(box(LIGHTHOUSE.x+x,LIGHTHOUSE.z+z,w,d,4,towerY+40,'watch-room-wall'));
  upperObstacles.push(box(LIGHTHOUSE.x+ROOM_DOOR.x,LIGHTHOUSE.z+ROOM_DOOR.z,
    ROOM_DOOR.w,ROOM_DOOR.d,2.7,towerY+40,'watch-room-door'));
  const lintel=box(LIGHTHOUSE.x,LIGHTHOUSE.z-5,2.8,.35,1.2,towerY+42.8,'door-lintel');
  visibilityObstacles.push(lintel);
  upperObstacles.push(box(LIGHTHOUSE.x+10,LIGHTHOUSE.z-.75,2.8,19.5,8,towerY+40,'lantern-access'));
  for(const p of LANTERN_WALLS){
    lanternObstacles.push(box(LIGHTHOUSE.x+p.x,LIGHTHOUSE.z+p.z,p.w,p.d,3.8,towerY+LANTERN_HEIGHT,'lantern-wall'));
    visibilityObstacles.push(box(LIGHTHOUSE.x+p.x,LIGHTHOUSE.z+p.z,p.w,p.d,1.05,towerY+LANTERN_HEIGHT,'lantern-sill'));
  }
  lanternObstacles.push({x:LANTERN_LENS.x,z:LANTERN_LENS.z,radius:1.1,height:2.6,y:towerY+LANTERN_HEIGHT,type:'circle',solid:true,kind:'lens'});
  for(const p of LANTERN_DECK)visibilityObstacles.push(box(LIGHTHOUSE.x+p.x,LIGHTHOUSE.z+p.z,p.w,p.d,.18,towerY+LANTERN_HEIGHT-.01,'floor'));
  const gridY = heightAt(GRID.x, GRID.z);
  obstacles.push(box(GRID.x - GRID.w / 2, GRID.z, 0.3, GRID.d, 2.7, gridY, 'fence'),
    box(GRID.x + GRID.w / 2, GRID.z, 0.3, GRID.d, 2.7, gridY, 'fence'),
    box(GRID.x, GRID.z - GRID.d / 2, GRID.w, 0.3, 2.7, gridY, 'fence'));
  for (const sign of [-1, 1]) obstacles.push(box(GRID.x + sign * (GRID.w + 3) / 4, GRID_GATE.z,
    (GRID.w - 3) / 2, 0.3, 2.7, gridY, 'fence'));
  const gate = box(GRID_GATE.x, GRID_GATE.z, 3, 0.3, 2.7, gridY, 'gate');
  for (const x of [-6, 0]) obstacles.push(box(GRID.x + x, GRID.z - 2, 3.4, 4.2, 3.5, gridY, 'transformer'));
  obstacles.push(box(SWITCH.x, SWITCH.z - 0.5, 2, 1, 2.3, gridY, 'switchboard'));
  for(const b of [{...FEEDER_HUT,turn:0},WORKSHOP]){
    const gap=2.8,side=(b.w-gap)/2;
    obstacles.push(buildingBox(b,-b.w/2,0,.25,b.d,3.8),buildingBox(b,b.w/2,0,.25,b.d,3.8),
      buildingBox(b,0,-b.d/2,b.w,.25,3.8),buildingBox(b,-(gap+side)/2,b.d/2,side,.25,3.8),
      buildingBox(b,(gap+side)/2,b.d/2,side,.25,3.8),
      buildingBox(b,-b.w/2+1.4,-b.d/2+1.5,2,1,.85,'furniture'),
      buildingBox(b,b.w/2-.85,-b.d/2+1.25,1.2,1.65,1.3,'crate'));
  }
  const workshopDoor=buildingBox(WORKSHOP,0,WORKSHOP.d/2,2.8,.22,2.8,'workshop-door');
  const feederHutDoor=buildingBox({...FEEDER_HUT,turn:0},0,FEEDER_HUT.d/2,2.8,.22,2.9,'feeder-hut-door');
  obstacles.push({x:SHRINE_POOL.x,z:SHRINE_POOL.z,radiusX:4.9,radiusZ:6.4,radius:6.4,
    type:'ellipse',height:.5,y:heightAt(SHRINE.x,SHRINE.z),solid:true,kind:'pool'});
  for(const p of POND_ROCKS)obstacles.push({...p,type:'circle',y:heightAt(SHRINE.x,SHRINE.z),solid:true,kind:'pond-rock'});
  obstacles.push(buildingBox(WORKSHOP,3.8,.3,1.1,1.3,.85,'flare-case'));
  for(const p of GARGOYLES)obstacles.push({...p,radius:1.1,type:'circle',height:4.4,y:heightAt(p.x,p.z),solid:true,kind:'gargoyle'});
  obstacles.push({...MOONSTONE_POINT,radius:.8,type:'circle',height:.7,y:heightAt(MOONSTONE_POINT.x,MOONSTONE_POINT.z),solid:true,kind:'moonstone-plinth'});
  for(const p of CAGE_POSTS)obstacles.push({...p,radius:.23,type:'circle',height:10.4,y:heightAt(FIRE.x,FIRE.z),solid:true,kind:'cage-post'});
  obstacles.push(box(CAGE_ROPE.x-1.6,CAGE_ROPE.z-.3,1.2,1.4,.84,heightAt(FIRE.x,FIRE.z),'winch'));
  obstacles.push(box(SHRINE.x-9,SHRINE.z+8,3.4,3.4,4.2,heightAt(SHRINE.x,SHRINE.z),'statue'));
  const sy=heightAt(SHRINE.x,SHRINE.z);
  obstacles.push(
    box(SHRINE.x-21.0,SHRINE.z,.9,44.0,3.2,sy,'shrine-wall'),
    box(SHRINE.x,SHRINE.z-22.0,42.8,.9,2.4,sy,'shrine-wall'),
    box(SHRINE.x+21.0,SHRINE.z-5.5,.9,33.0,3.2,sy,'shrine-wall'),
    box(SHRINE.x-4.0,SHRINE.z+22.0,34.8,.9,3.2,sy,'shrine-wall'),
    box(SHRINE.x+14.8,SHRINE.z+3.5,5.0,6.0,3.8,sy,'shrine-gazebo'),
    {x:SHRINE.x+13.0,z:SHRINE.z-5.5,radius:.9,height:1.1,y:sy,type:'circle',solid:true,kind:'shrine-basin'},
    {x:SHRINE.x-6.8,z:SHRINE.z-14.5,radius:.55,height:6.5,y:sy,type:'circle',solid:true,kind:'shrine-tree'}
  );
  for(const p of SHRINE_LANTERNS)obstacles.push({...p,radius:.58,height:2.6,y:heightAt(SHRINE.x,SHRINE.z),
    type:'circle',solid:true,kind:'stone-lantern'});
  for(const x of [-3.2,3.2])for(const z of [-5.2,5.2])obstacles.push({x:SHRINE.x-9+x,z:SHRINE.z+8+z,radius:.5,
    height:5,y:heightAt(SHRINE.x,SHRINE.z),type:'circle',solid:true,kind:'shrine-column'});
  for(const gate of SHRINE_TORII)for(const side of [-1,1]){
    const x=gate.x+Math.cos(gate.yaw)*side*2.9,z=gate.z-Math.sin(gate.yaw)*side*2.9;
    obstacles.push({x,z,radius:.4,height:6.4,y:heightAt(x,z),type:'circle',solid:true,kind:'torii'});
  }
  obstacles.push(box(FIRE.x + 3.3, FIRE.z + 1.4, 1.5, 1.1, 1.2, heightAt(FIRE.x, FIRE.z), 'crate'));
  const church=LAKE_CHAPEL,cy=heightAt(church.x,church.z);
  for(const [x,z,w,d]of[[-5.5,0,.4,14],[5.5,0,.4,14],[0,-7,11,.4],[-3.4,7,4.2,.4],[3.4,7,4.2,.4]])
    obstacles.push(box(church.x+x,church.z+z,w,d,7,cy,'chapel-wall'));
  for(const x of [-5.9,5.9])obstacles.push({x:church.x+x,z:church.z+3,radius:2.05,height:14,y:cy,type:'circle',solid:true,kind:'chapel-tower'});
  obstacles.push(...RIDGE_CASTLE.solids,...EAST_CAMPUS.solids,...EAST_HIGHLANDS.solids);
  const hall=RIDGE_CASTLE.hall;
  visibilityObstacles.push(box(hall.x,hall.z,hall.w,hall.d,hall.h-5,RIDGE_CASTLE.level+5,'upper-building'));
  for (let i = 0,grown=0; i < 48000 && grown < 7600; i++) {
    const p = { x: (random() - 0.5) * 1180, z: (random() - 0.5) * 1180 }, shore = shoreDistance(p.x, p.z);
    const moonDistance=POOL_EDGE.z-p.z,moonLane=moonDistance>0&&moonDistance<560
      &&Math.abs(p.x-(POOL_EDGE.x+moonDistance/6))<12+moonDistance*.065
      &&heightAt(p.x,p.z)+40>heightAt(SHRINE.x,SHRINE.z)+1.7+moonDistance*.158;
    if (shore < 173 || pathDistance(p, [FOREST_PATH, GRID_ROAD,TOWER_APPROACH,...entrancePaths]) < 4
      || distance(p, FIRE) < 24 || distance(p, GRID) < 28 || distance(p, LIGHTHOUSE) < 30
      || (distance(p, FIRE) < 90 && segmentDistance(p, LOOKOUT, FIRST_SIGHTING) < 7)
      || (distance(p,FIRE)<130&&segmentDistance(p,LANTERN_LENS,CAGE)<10)
      || (distance(p,GRID)<130&&segmentDistance(p,GRID_GATE,FRIEND)<8)
      || distance(p,SHRINE)<35 || distance(p,WORKSHOP)<13
      || distance(p,YOKOCHO_MARKET.templeTop)<16 || distance(p,YOKOCHO_MARKET.center)<20
      || distance(p,PINE_SHRINE.sanctuary)<14 || pathDistance(p, [...PINE_SHRINE.paths, PINE_SHRINE.topPath, SAKURA_HOUSE.stepPath])<5.5
      || pathDistance(p, [EAST_HIGHLANDS.passRoad])<10.5
      ||moonLane
      || BUILDINGS.some((b) => distance(p, b) < 15)) continue;
    const tree = { ...p, y:heightAt(p.x,p.z), radius: .38 + random() * .43,
      height: 21 + random() * 13, angle: random() * 6.28, dead: random() < .035 };
    grown++;
    if(RIDGE_CASTLE.reserved(p.x,p.z)||EAST_CAMPUS.reserved(p.x,p.z))continue;
    if(RIDGE_CASTLE.autumn(p.x,p.z)&&tree.angle<5.4){tree.autumn=true;tree.height*=.47;}
    trees.push(tree);
    obstacles.push({ ...p, radius: tree.radius, height: tree.height, y: heightAt(p.x, p.z), type: 'circle', solid: true, kind: 'tree' });
  }
  for (let i = 0; i < 650; i++) {
    const p = shorePoint(random() * Math.PI * 2, 176 + random() * 100);
    if(Math.abs(p.x)>590||Math.abs(p.z)>590)continue;
    const radius=1.8+random()*1.1;
    if (pathDistance(p) < radius*1.15+2.8 || pathDistance(p,entrancePaths)<radius*1.15+2.8 ||
      distance(p, FIRE) < 12 || distance(p, GRID) < 25 || distance(p, LIGHTHOUSE) < 22
      ||distance(p,SHRINE)<33||distance(p,WORKSHOP)<13
      ||distance(p,YOKOCHO_MARKET.templeTop)<15||distance(p,PINE_SHRINE.sanctuary)<13
      ||RIDGE_CASTLE.reserved(p.x,p.z)) continue;
    bushes.push({ ...p, radius, height: 1.5 });
  }
  for (let i = 0; i < RING_ROAD.length - 1; i += 5) {
    const a = i / 256 * Math.PI * 2;
    const p = shorePoint(a, 39);
    if (distance(p, LIGHTHOUSE) < 24 || distance(p, GRID) < 25 || pathDistance(p, [FOREST_PATH,...ROADS.slice(3)]) < 9
      || pathDistance(p,entrancePaths)<3 || BUILDINGS.some((b) => distance(p, b) < 10)) continue;
    if(i%2)continue;
    const kind = 'bin';
    const prop = { ...p, kind, w:1.6, d:1.2, height:1.3 };
    props.push(prop); obstacles.push(box(p.x, p.z, prop.w, prop.d, prop.height, heightAt(p.x, p.z), kind));
  }
  for(const p of WATERFRONT_PROPS){
    const cos=Math.abs(Math.cos(p.angle)),sin=Math.abs(Math.sin(p.angle));
    obstacles.push(box(p.x,p.z,p.w*cos+p.d*sin,p.d*cos+p.w*sin,p.height,heightAt(p.x,p.z),p.kind));
  }
  const market=LANTERN_MARKET;
  for(const shop of market.shops){
    obstacles.push(box(shop.x,shop.z,shop.w,shop.d,shop.h,market.deck,'market-shop'));
    const t=shop.counter,p=localPoint(shop,t.x,t.z);
    obstacles.push(box(p.x,p.z,t.w,t.d,1.1,market.deck,'market-counter'));
  }
  for(const [sites,radius,height,kind]of[[market.posts,.3,.75,'quay-post'],[market.trees,.24,4.2,'quay-tree']])
    for(const p of sites)obstacles.push({...p,radius,height,y:market.deck,type:'circle',solid:true,kind});
  for(const s of YOKOCHO_MARKET.shops)
    obstacles.push({...box(s.x,s.z,s.w,s.d,6.4,s.y,'yokocho-shop'),yaw:s.yaw});
  for(const s of YOKOCHO_MARKET.stalls)
    obstacles.push({...box(s.x,s.z,s.w,s.d,3.1,s.y,'yokocho-stall'),yaw:s.yaw});
  for(const g of YOKOCHO_MARKET.torii)for(const side of [-1,1]){
    const p={x:g.x+Math.cos(g.yaw)*side*3.15,z:g.z-Math.sin(g.yaw)*side*3.15};
    obstacles.push({...p,radius:.36,height:6.2,y:heightAt(p.x,p.z),type:'circle',solid:true,kind:'torii'});
  }
  for(const side of [-1,1]){
    const gP=YOKOCHO_MARKET.at(YOKOCHO_MARKET.topD,side*3.25);
    obstacles.push({...gP,radius:.65,height:9,y:YOKOCHO_MARKET.templeTop.y,type:'circle',solid:true,kind:'temple-pillar'});
    const sW=YOKOCHO_MARKET.at(YOKOCHO_MARKET.topD+1.5,side*5.5);
    obstacles.push({...sW,radius:1.4,height:6,y:YOKOCHO_MARKET.templeTop.y,type:'circle',solid:true,kind:'temple-wall'});
  }
  for(const g of [...PINE_SHRINE.torii,PINE_SHRINE.topTorii])for(const side of [-1,1]){
    const p={x:g.x+Math.cos(g.yaw)*side*2.6,z:g.z-Math.sin(g.yaw)*side*2.6};
    obstacles.push({...p,radius:.34,height:5.8,y:heightAt(p.x,p.z),type:'circle',solid:true,kind:'torii'});
  }
  for(const [d0,d1,step] of [[PINE_SHRINE.d0+8,PINE_SHRINE.d1-8,11],[PINE_SHRINE.d1+8,PINE_SHRINE.len-9,10]]){
    for(let d=d0;d<=d1;d+=step)for(const side of [-1,1]){
      const lp=PINE_SHRINE.at(d,side*2.75);
      if(roadGrade(lp.x,lp.z).distance<6.0)continue;
      obstacles.push({...lp,radius:.48,height:2.4,y:heightAt(lp.x,lp.z),type:'circle',solid:true,kind:'stone-lantern'});
    }
  }
  for(const side of [-1,1]){
    const sp=PINE_SHRINE.at(PINE_SHRINE.len+1.5,side*3.2);
    obstacles.push({...sp,radius:.45,height:4.2,y:PINE_SHRINE.sanctuary.y,type:'circle',solid:true,kind:'shrine-column'});
  }
  {
    const back=PINE_SHRINE.at(PINE_SHRINE.len+4.2,0);
    obstacles.push({...box(back.x,back.z,6.8,1.2,4.5,PINE_SHRINE.sanctuary.y,'shrine-back'),yaw:PINE_SHRINE.yaw});
  }
  for(const r of RURAL_SITES){
    obstacles.push({...r,radius:.24,height:8.5,y:r.y,type:'circle',solid:true,kind:'utility-pole'});
    if(r.prop){
      const px=r.x+Math.sin(r.yaw)*1.15,pz=r.z+Math.cos(r.yaw)*1.15;
      obstacles.push({x:px,z:pz,radius:r.prop==='vending'?.75:.48,height:2.1,y:heightAt(px,pz),type:'circle',solid:true,kind:r.prop});
    }
  }
  const roadsideObstacles=obstacles.filter(o=>o.kind!=='tree');
  const streetLamps=streetLampSites().filter(p=>!roadsideObstacles.some(o=>intersects(p,o,p.radius+.45))&&
    distance(p,RIDGE_CASTLE.trail[0])>3.7);
  for(const p of streetLamps)obstacles.push({...p,type:'circle',height:1.25*p.scale,solid:true,kind:'street-lamp'});
  const world = { buildings: BUILDINGS, obstacles, upperObstacles, lanternObstacles, visibilityObstacles, gate, workshopDoor, feederHutDoor, furniture, interiors, hides, trees, bushes, props,
    darkGate:box(GRID_GATE.x,GRID_GATE.z,5.6,3.2,5,gridY,'dark-magic'),
    cage:box(CAGE.x,CAGE.z,CAGE.w,CAGE.d,4.7,heightAt(FIRE.x,FIRE.z),'cage'),
    streetLamps,cars:CAR_SPAWNS.map(car=>({...car})),driving:null };
  world.spatial = new SpatialIndex(obstacles);
  world.navigation = new NavigationGrid((p) => blocked(p, world, 0.82), BOUNDARY);
  for(const h of hides){
    h.entries=h.entries.filter(p=>withinHideRoom(p,h)&&
      !(h.towerY!=null?upperBlocked(p,world):blocked(p,world)));
    h.entry=h.entries[0];
  }
  world.upperNavigation=new NavigationGrid(p=>upperBlocked({x:p.x+LIGHTHOUSE.x,z:p.z+LIGHTHOUSE.z},world,.7),13,.5);
  return world;
}
function intersects(p, o, radius) {
  if(o.type==='ellipse')return Math.hypot((p.x-o.x)/(o.radiusX+radius),(p.z-o.z)/(o.radiusZ+radius))<1;
  if (o.type === 'box') {
    let lx = p.x - o.x, lz = p.z - o.z;
    if (o.yaw) {
      const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
      [lx, lz] = [lx * c - lz * s, lx * s + lz * c];
    }
    const x = Math.max(Math.abs(lx) - o.w / 2, 0), z = Math.max(Math.abs(lz) - o.d / 2, 0);
    return x * x + z * z < radius * radius;
  }
  return distance(p, o) < o.radius + radius;
}
export function upperBlocked(p,world,radius=.34) {
  if(!onTowerDeck(p,radius))return true;
  return (world.upperObstacles||[]).some(o=>(o.kind!=='lantern-access'||!world.lanternOpen)&&intersects(p,o,radius));
}
export function actorFloor(actor) {
  return actor.towerY!=null?heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+.17+actor.towerY:walkHeightAt(actor.x,actor.z);
}
function playerMove(game,dx,dz,world) {
  const p=game.player,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));
  function attempt(next) {
    if(world.darkBarrier&&world.darkGate&&intersects(next,world.darkGate,.34)){game.barrierContact=true;return;}
    if(p.towerY!=null){
      if(p.towerY<.3&&!insideTower(next)&&!blocked(next,world)){
        Object.assign(p,next,{towerY:null});return;
      }
      const step=p.towerY>=39.7?lanternStairHeight(next):null;
      if(step!==null&&!game.lanternOpen)return;
      if(step!==null&&step-p.towerY>.3&&step-p.towerY<1.95)return;
      const y=(game.lanternOpen?lanternSurface(next,p.towerY):null)??towerSurface(next,p.towerY);
      if(y===null)return;
      if(y<.3&&blocked(next,world))return;
      if(y>=LANTERN_HEIGHT-.3&&(!onLanternDeck(next)||world.lanternObstacles.some(o=>intersects(next,o,.34))))return;
      if(y>39.7&&y<LANTERN_HEIGHT-.3&&world.upperObstacles.some(o=>
        (o.kind!=='lantern-access'||!game.lanternOpen)&&o.y+o.height>heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+y+.17&&intersects(next,o,.34)))return;
      Object.assign(p,next,{towerY:y});
    }else if(!blocked(next,world,.34,game.gateOpen)){
      Object.assign(p,next);
      const surface=towerSurface(p,0);
      if(surface!=null)p.towerY=surface;
    }
  }
  for(let i=0;i<steps;i++){
    attempt({x:p.x+dx/steps,z:p.z});attempt({x:p.x,z:p.z+dz/steps});
  }
  const previous=game.place;
  game.place=p.towerY==null?'town':p.towerY>=LANTERN_HEIGHT-.3?'lantern':p.towerY>40.3?'lantern-stairs':p.towerY>=39.7?'lookout':'stairs';game.climb=(p.towerY||0)/40;
  if(previous!=='lookout'&&game.place==='lookout'){
    if(game.stage==='blackout')game.stage=game.hasBinoculars?'scout':'equip';
    if(!game.rescued)game.events.push({type:'summit'});
  }
  if(previous==='town'&&game.place==='stairs')game.events.push({type:'stairs'});
  if(previous!=='town'&&game.place==='town')game.events.push({type:'ground'});
}
export function carPoint(car,x,z) {
  return {x:car.x+x*Math.cos(car.yaw)+z*Math.sin(car.yaw),z:car.z-x*Math.sin(car.yaw)+z*Math.cos(car.yaw)};
}
export function drivenVehicle(game){
  return aboard(game)?game.boat:game.cars.find(car=>car.id===game.driving);
}
function carIntersects(p,car,radius) {
  if(Math.abs(p.x-car.x)>3+radius||Math.abs(p.z-car.z)>3+radius)return false;
  const end=(car.model.length-car.model.width)/2;
  return segmentDistance(p,carPoint(car,0,-end),carPoint(car,0,end))<car.model.width/2+.07+radius;
}
export function blocked(p, world, radius = 0.34, gateOpen = world.gateOpen || false, ignoreCar = world.driving) {
  return !!obstruction(p,world,radius,gateOpen,ignoreCar);
}
function obstruction(p,world,radius,gateOpen,ignoreCar){
  if (!EAST_HIGHLANDS.inBounds(p.x, p.z, radius) || lakeBlocked(p, radius)) return true;
  if (!world.skipTownFixtures && townFixtureBlocked(p, radius)) return true;
  if (!gateOpen && intersects(p, world.gate, radius)) return world.gate;
  if(world.workshopDoor&&!world.workshopOpen&&intersects(p,world.workshopDoor,radius))return world.workshopDoor;
  if(world.feederHutDoor&&!world.feederHutOpen&&intersects(p,world.feederHutDoor,radius))return world.feederHutDoor;
  if(world.darkBarrier&&world.darkGate&&intersects(p,world.darkGate,radius))return world.darkGate;
  if(world.cageClosed&&world.cage&&intersects(p,world.cage,radius))return world.cage;
  for (const o of world.spatial.query(p.x, p.z, radius)) if (intersects(p, o, radius)) return o;
  for(const car of world.cars||[])if(car.id!==ignoreCar&&carIntersects(p,car,radius))return car;
  return false;
}
function refreshNavigation(world,points=[]) {
  const nav=world.navigation;
  if(!nav||!points.length)return;
  for(const p of points){
    if(!p)continue;
    const cx=Math.round((p.x+nav.boundary)/nav.cell),cz=Math.round((p.z+nav.boundary)/nav.cell);
    for(let x=Math.max(0,cx-5);x<=Math.min(nav.size-1,cx+5);x++)
      for(let z=Math.max(0,cz-5);z<=Math.min(nav.size-1,cz+5);z++)
        nav.occupied[z*nav.size+x]=Number(nav.isBlocked(nav.point(z*nav.size+x)));
    for(let x=Math.max(0,cx-6);x<=Math.min(nav.size-1,cx+6);x++)
      for(let z=Math.max(0,cz-6);z<=Math.min(nav.size-1,cz+6);z++){
        const id=z*nav.size+x;nav.checkedEdges[id]=0;nav.clearEdges[id]=0;
      }
  }
}
function bindCars(game,world) {
  if(world.carGame===game)return;
  const before=world.cars||[],oldDriver=world.driving;
  world.cars=game.cars;world.driving=aboard(game)?null:game.driving;world.carGame=game;world.carsMoved=false;
  const changed=[];
  for(const car of game.cars){
    const old=before.find(c=>c.id===car.id);
    if(!old||car.x!==old.x||car.z!==old.z||car.yaw!==old.yaw||(oldDriver===car.id)!==(world.driving===car.id))changed.push(old,car);
  }
  refreshNavigation(world,changed);
}
export function carBlocked(car,world) {
  return !!carContact(car,world);
}
function carContact(car,world){
  const end=(car.model.length-car.model.width)/2,radius=car.model.width/2+.07;
  for(const offset of [-end,0,end]){
    const p=carPoint(car,0,offset);
    if(roadGrade(p.x,p.z).distance>4.7){
      // Follow the shoulder even at bends where there is no physical guardrail.
      const x=roadGrade(p.x-.05,p.z).distance-roadGrade(p.x+.05,p.z).distance;
      const z=roadGrade(p.x,p.z-.05).distance-roadGrade(p.x,p.z+.05).distance;
      const length=Math.hypot(x,z);
      if(!Number.isFinite(length)||length<.001)return true;
      return {x:x/length,z:z/length,offset,shoulder:true};
    }
    if(towerSurface(p,0)!=null)return true;
    const o=obstruction(p,world,radius,world.gateOpen,car.id);
    if(!o)continue;
    if(o===true)return true;
    // Closest point in obstacle space: rounded bumper against a wall, post or parked car.
    const c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0),dx=p.x-o.x,dz=p.z-o.z;
    let x=dx*c-dz*s,z=dx*s+dz*c;
    if(o.model){
      const half=(o.model.length-o.model.width)/2;
      z-=clamp(z,-half,half);
    }else if(o.type==='box'){
      x-=clamp(x,-o.w/2,o.w/2);z-=clamp(z,-o.d/2,o.d/2);
    }else if(o.type==='ellipse'){
      x/=(o.radiusX+radius)**2;z/=(o.radiusZ+radius)**2;
    }
    const length=Math.hypot(x,z);
    if(!length)return true;
    return {x:(x*c+z*s)/length,z:(z*c-x*s)/length,offset,parked:o.model?o:null};
  }
  const a=carPoint(car,0,-2),b=carPoint(car,0,2);
  return Math.abs(walkHeightAt(a.x,a.z)-walkHeightAt(b.x,b.z))>1.8;
}
function clearCarAccess(from,to,car,world) {
  for(let i=1;i<=12;i++){
    const p={x:lerp(from.x,to.x,i/12),z:lerp(from.z,to.z,i/12)};
    if(blocked(p,world,.34,world.gateOpen,car.id)||towerSurface(p,0)!=null)return false;
  }
  return true;
}
export function enterCar(game,car,world) {
  if(game.phase!=='playing'||game.driving||game.hiding||game.player.towerY!=null)return false;
  bindCars(game,world);
  if(!game.cars.includes(car)||distance(game.player,car)>3.6||!clearCarAccess(game.player,car,car,world))return false;
  game.driving=car.id;world.driving=car.id;stopCar(car);
  Object.assign(game.player,{x:car.x,z:car.z,yaw:car.yaw,pitch:0,crouching:false,sprinting:false});
  game.hidden=false;game.flashlight=!game.binoculars&&(!game.life||townNow(game.life).daylight<.55);
  if(!game.life){refreshNavigation(world,[car]);game.enemy.route=[];game.enemy.replan=0;}
  game.events.push({type:'car-enter'});return true;
}
export function leaveCar(game,world) {
  if(game.phase!=='playing')return false;
  const car=game.cars.find(car=>car.id===game.driving);
  if(!car)return false;
  if(Math.hypot(car.speed,car.sideSpeed)>.5){stopCar(car);game.events.push({type:'car-brake'});return false;}
  const exit=[[-1.85,0],[1.85,0],[0,3.2],[0,-3.2]].map(([x,z])=>carPoint(car,x,z))
    .find(p=>!blocked(p,world,.34,game.gateOpen,null)&&clearCarAccess(car,p,car,world));
  if(!exit){game.events.push({type:'car-blocked'});return false;}
  Object.assign(game.player,exit,{moving:false,crouching:false});
  game.driving=world.driving=null;game.flashlight=false;stopCar(car);
  if(!game.life){refreshNavigation(world,[car]);game.enemy.route=[];game.enemy.replan=0;}
  game.events.push({type:'car-exit'});return true;
}
function driveCar(game,input,steering,dt,world) {
  const car=game.cars.find(car=>car.id===game.driving),p=game.player;
  const forward=clamp(input.forward||0,0,1),backward=clamp(input.backward||0,0,1);
  const steps=Math.max(1,Math.ceil(dt*120),Math.ceil((Math.hypot(car.speed,car.sideSpeed)+car.model.acceleration*dt)*dt/.16));
  const step=dt/steps,next={id:car.id,model:car.model};
  let travelled=0;
  for(let i=0;i<steps;i++){
    const slip=car.slip;
    const dy=handleCar(car,forward,backward,steering,input.brake,game.binoculars,game.life?.weather,step)*step;
    if(!car.speed&&!car.sideSpeed)continue;
    const heading=car.yaw+(dy-slip-car.slip)*.5;
    const sin=Math.sin(heading),cos=Math.cos(heading);
    next.yaw=car.yaw+dy;
    next.x=car.x+(cos*car.sideSpeed-sin*car.speed)*step;
    next.z=car.z-(sin*car.sideSpeed+cos*car.speed)*step;
    const hit=carContact(next,world);
    if(hit===true){stopCar(car);break;}
    if(hit){
      impactCar(car,hit,heading,game);
      if(!car.speed&&!car.sideSpeed)break;
      // Spend this substep sliding along the contact instead of losing a frame to every scrape.
      next.yaw=car.yaw;
      next.x=car.x+(cos*car.sideSpeed-sin*car.speed)*step+hit.x*.00001;
      next.z=car.z-(sin*car.sideSpeed+cos*car.speed)*step+hit.z*.00001;
      if(carBlocked(next,world)){stopCar(car);break;}
    }
    travelled+=distance(car,next);car.roll=(car.roll||0)+car.speed*step;
    p.yaw+=next.yaw-car.yaw;
    car.x=next.x;car.z=next.z;car.yaw=next.yaw;
  }
  Object.assign(p,{x:car.x,z:car.z,moving:travelled>.001,crouching:false,sprinting:false});
  p.stamina=clamp(p.stamina+dt*13,0,100);game.driven+=travelled;
  if(travelled)world.carsMoved=true;
}
export function toggleDrivingView(game) {
  if(!game.driving||game.phase!=='playing')return false;
  game.carView=game.carView==='first'?'third':'first';
  return true;
}
export function drivingCamera(game,world) {
  if(!game.driving||game.carView!=='third'||game.binoculars)return null;
  const p=game.player,pitch=clamp(p.pitch,-.8,.65),launch=aboard(game),subject=launch?game.boat:p,reach=launch?13:8;
  const target={x:subject.x,y:floorHeight(game)+1.15,z:subject.z};
  const yaw=launch?p.yaw:p.yaw-drivenVehicle(game).slip*.65;
  const offset={x:Math.sin(yaw)*reach*Math.cos(pitch),y:(launch?4.7:2.5)-Math.sin(pitch)*5,z:Math.cos(yaw)*reach*Math.cos(pitch)};
  const length=Math.hypot(offset.x,offset.y,offset.z),steps=Math.ceil(length/.2);
  let clear=0;
  for(let i=1;i<=steps;i++){
    const t=i/steps,q={x:target.x+offset.x*t,y:target.y+offset.y*t,z:target.z+offset.z*t};
    if(q.y<walkHeightAt(q.x,q.z)+.35||launch&&q.y<(dockFloor(q.x,q.z)??BOAT_DECK)+.35)break;
    const obstacles=[...world.spatial.query(q.x,q.z,.3),...(world.upperObstacles||[]),world.gateOpen?null:world.gate];
    if(obstacles.some(o=>o&&q.y>o.y-.3&&q.y<o.y+o.height+.3&&intersects(q,o,.3)))break;
    if((world.cars||[]).some(car=>car.id!==game.driving&&carIntersects(q,car,.3)&&q.y<heightAt(car.x,car.z)+2))break;
    clear=t;
  }
  return {position:{x:target.x+offset.x*clear,y:target.y+offset.y*clear,z:target.z+offset.z*clear},target};
}
export function move(p, dx, dz, world, radius = 0.34, gateOpen = false) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
  for (let i = 0; i < steps; i++) {
    const x = { x: p.x + dx / steps, z: p.z }, z = { x: p.x, z: p.z + dz / steps };
    if (!blocked(x, world, radius, gateOpen)) p.x = x.x;
    z.x = p.x;
    if (!blocked(z, world, radius, gateOpen)) p.z = z.z;
  }
}
function rayBox(a, b, o, margin) {
  let ax = a.x, az = a.z, bx = b.x, bz = b.z, ox = o.x, oz = o.z;
  if (o.yaw) {
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
    const dax = ax - ox, daz = az - oz, dbx = bx - ox, dbz = bz - oz;
    ax = dax * c - daz * s; az = dax * s + daz * c;
    bx = dbx * c - dbz * s; bz = dbx * s + dbz * c;
    ox = 0; oz = 0;
  }
  let lo = 0, hi = 1;
  for (const [a0, b0, c0, half] of [[ax, bx, ox, o.w / 2 + margin], [az, bz, oz, o.d / 2 + margin]]) {
    const delta = b0 - a0;
    if (Math.abs(delta) < 1e-8) {
      if (a0 < c0 - half || a0 > c0 + half) return null;
    } else {
      const v0 = (c0 - half - a0) / delta, v1 = (c0 + half - a0) / delta;
      lo = Math.max(lo, Math.min(v0, v1)); hi = Math.min(hi, Math.max(v0, v1));
      if (hi < lo) return null;
    }
  }
  return [lo, hi];
}
export function lineOfSight(a, b, world, y0 = heightAt(a.x, a.z) + 2.2, y1 = heightAt(b.x, b.z) + 1.65,
  { crouching = false, cover = false, gateOpen = false } = {}) {
  const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz;
  const parkedCars=(world.cars||[]).filter(car=>car.id!==world.driving).map(car=>({
    ...car,type:'circle',kind:'car',radius:1.1,height:1.05,y:heightAt(car.x,car.z),
  }));
  for (const o of [...world.obstacles,...parkedCars,...(world.upperObstacles||[]),...(world.visibilityObstacles||[]),
    ...(!world.workshopOpen?[world.workshopDoor]:[]),...(!world.feederHutOpen?[world.feederHutDoor]:[]),
    ...(!gateOpen ? [world.gate] : [])]) {
    if(!o)continue;
    if (o.kind === 'fence' || o.kind === 'gate') continue;
    const margin = cover && o.kind === 'tree' ? 0.35 : cover && crouching && ['car', 'bin'].includes(o.kind) ? 0.2 : 0;
    let t;
    if (o.type === 'box') {
      const interval = rayBox(a, b, o, margin);
      if (!interval) continue;
      const low=Math.min(lerp(y0,y1,interval[0]),lerp(y0,y1,interval[1]));
      const high=Math.max(lerp(y0,y1,interval[0]),lerp(y0,y1,interval[1]));
      if(low>o.y+o.height||high<o.y)continue;
      if(interval[1]>.001&&interval[0]<.999)return false;
      continue;
    } else {
      t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (len || 1), 0, 1);
      if (Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) > o.radius + margin) continue;
    }
    if (t > 0.001 && t < 0.999 && o.y + o.height >= lerp(y0, y1, t)&&o.y<=lerp(y0,y1,t)) return false;
  }
  const steps = Math.max(12, Math.ceil(Math.sqrt(len) / 3));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (heightAt(lerp(a.x, b.x, t), lerp(a.z, b.z, t)) + 0.1 > lerp(y0, y1, t)) return false;
  }
  return true;
}
export function ghostCanSee(game, world) {
  const p = game.player, e = game.enemy, d = distance(p, e);
  if (!game.ghostActive || game.hiding || Math.hypot(d,actorFloor(e)-floorHeight(game)) > SIGHT_RANGE || game.hidden) return false;
  if(game.encounter==='done'&&e.mode!=='chase'&&e.mode!=='rush'&&!game.flashlight&&d>4){
    const facing=((p.x-e.x)*Math.cos(e.heading)+(p.z-e.z)*Math.sin(e.heading))/d;
    if(facing<(p.crouching?.48:.12)||p.crouching&&d>26)return false;
  }
  const sx = (p.z - e.z) / (d || 1) * 0.34, sz = -(p.x - e.x) / (d || 1) * 0.34;
  for (const side of [0, -1, 1]) {
    const b = { x: p.x + sx * side, z: p.z + sz * side };
    if (!lineOfSight(e, b, world, actorFloor(e) + 2.2, playerEye(game) - (side ? 0.25 : 0),
      { crouching: p.crouching, cover: true, gateOpen: game.gateOpen })) return false;
  }
  return true;
}
function enemyState() {
  return { ...FIRST_SIGHTING, mode: 'idle', awareness: 0, lostTime: 0, lastSeen: null,
    target: null, route: [], routeGoal: null, replan: 0, stuck: 0, heading: Math.PI/2, speed: 0, timer: 0,
    searchCenter: null, patrolPlan: [], visible: false,towerY:null,stairTravel:null };
}
function roadPatrol(enemy,random){
  const nearest=(points,p)=>points.reduce((best,q,i)=>distance(p,q)<distance(p,points[best])?i:best,0);
  const origin=enemy.towerY!=null?TOWER_PATH[0]:enemy;
  const rings=TERRACE_ROADS.map(path=>path.slice(0,-1));
  const tier=rings.reduce((best,road,i)=>distance(origin,road[nearest(road,origin)])<
    distance(origin,rings[best][nearest(rings[best],origin)])?i:best,0);
  const road=rings[tier],next=rings[(tier+1)%rings.length],start=nearest(road,origin);
  const arc=(ring,from,to)=>{
    const direction=(to-from+ring.length)%ring.length<=ring.length/2?1:-1,result=[ring[from]];
    for(let i=from;i!==to;){i=(i+direction+ring.length)%ring.length;result.push(ring[i]);}
    return result;
  };
  const candidates=HILL_ROADS.map(hill=>{
    const entry=hill.reduce((best,p,i)=>pathDistance(p,[road])<pathDistance(hill[best],[road])?i:best,0);
    const exit=hill.reduce((best,p,i)=>pathDistance(p,[next])<pathDistance(hill[best],[next])?i:best,0);
    const climb=entry<=exit?hill.slice(entry,exit+1):hill.slice(exit,entry+1).toReversed();
    const end=nearest(next,hill[exit]);
    const path=[...arc(road,start,nearest(road,hill[entry])),...climb,next[end]];
    return {path,end,length:path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)};
  }).sort((a,b)=>a.length-b.length);
  const best=candidates[0],direction=random()<.5?-1:1;
  return [...best.path,...arc(next,best.end,(best.end+direction*16+next.length)%next.length).slice(1)];
}
export function createGame(saved = null) {
  const continuation=[2,3].includes(saved?.version)&&isValidSave(saved);
  const checkpoint = ['forest', 'grid', 'restore'].includes(saved?.checkpoint) ? saved.checkpoint : 'blackout';
  const active = continuation||checkpoint !== 'blackout';
  const arrival=!active&&saved?.checkpoint!=='blackout';
  const spawn = continuation?saved.checkpoint==='keeper'?{x:KEEPER.x-1.5,z:KEEPER.z-1}
    :saved.checkpoint==='shrine'?{x:SHRINE_ENTRY.x-1,z:SHRINE_ENTRY.z-2}:{x:GRID.x+4,z:GRID.z+8}
    :checkpoint === 'grid' ? { x: FIRE.x + 3, z: FIRE.z + 7 }
    : checkpoint === 'restore' ? { x: GRID_GATE.x, z: GRID_GATE.z + 3 } : SPAWN;
  const enemy = enemyState();
  if (active) Object.assign(enemy, RING_ROAD[42], { mode: 'roam' });
  const game={ phase: 'playing', stage: arrival?'arrival':checkpoint, checkpoint, player: { ...spawn,
    yaw:active?0:Math.atan2(SPAWN.x-FIRE.x,SPAWN.z-FIRE.z),pitch:active?0:.04,stamina:100,
    crouching: false, sprinting: false, moving: false, exhausted: false,towerY:null }, place: 'town', climb: 0,
    elapsed: 0, grace: active ? 12 : 0, random: randomGenerator(), enemy,
    ghostActive: active, flashlight: false, hasBinoculars:active, binoculars: false, zoom: 4, clueFocus: 0, revealAt: null,
    openingRushSpeed:null,
    hiding: null, hidden: false, threat: 0, key: ['grid', 'restore'].includes(checkpoint),
    gateOpen: checkpoint === 'restore', gridSeen: checkpoint !== 'blackout', power: arrival, restoredAt: null,
    encounter: active ? 'done' : 'dormant', searchRemaining: 30, searchStarted: null, searchRoom: true, survey: null,
    cars:CAR_SPAWNS.map(car=>({...car})),boat:createBoat(),driving:null,driven:0,carView:'first',
    rescued:false,rescueAt:null,rescueLeaving:false,rescueUntil:null,rescueFlare:null,fuseFailedAt:null,
    friendFocus:0,poolRevealAt:null,flareStock:0,pickedFlares:[],flares:[],
    gargoyleTurns:GARGOYLES.map(g=>g.initialTurn),darkExposure:0,barrierContact:false,cleansedAt:null,
    cageRaisedAt:null,capturedAt:null,banishedAt:null,celebrationAt:null,operatingLens:false,beamFocus:0,
    lensYaw:Math.atan2(CAGE.x-LIGHTHOUSE.x,CAGE.z-LIGHTHOUSE.z)+.42,lensPitch:0,
    lampReplies:0,lampFlashUntil:0,crossing:0,
    ...Object.fromEntries(STORY_FLAGS.map(key=>[key,false])),
    night:createNight(saved?.night),noise:0,noisePulse:0,radio:null,radioReady:0,
    events: [], stepClock: 0, walked: 0 };
  if(saved?.version===1&&checkpoint==='restore'){
    game.workshopKey=saved.workshopKey===true;
    game.feederHutOpen=saved.feederHutOpen===true||game.workshopKey;
  }
  if(continuation){
    for(const key of STORY_FLAGS)game[key]=saved.story[key]===true;
    game.broughtHome=game.broughtHome&&game.banished;
    if(game.broughtHome)game.crossing=1;
    if(game.celebrating)game.finalBlackout=true;
    if(game.finalBlackout)game.banished=true;
    if(game.banished)game.moonstonePlaced=true;
    if(game.moonstonePlaced)game.lanternOpen=true;
    if(game.lanternOpen)game.powerStable=true;
    if(game.powerStable)game.ghostTrapped=game.barrierCleared=game.fuseFound=true;
    if(game.ghostTrapped)game.hasMoonstone=game.cageArmed=game.cageLured=true;
    if(game.hasMoonstone)game.gargoylesSolved=true;
    if(game.gargoylesSolved)game.priestNoteRead=true;
    if(game.barrierCleared)game.barrierRaised=game.holyWaterFound=true;
    if(game.priestNoteRead||game.holyWaterFound)game.houseRevealed=true;
    if(game.houseRevealed)game.noteRead=game.scrollRead=game.paperScrollRead=true;
    if(saved.version===2&&game.scrollRead)game.paperScrollRead=true;
    if(game.noteRead)game.friendSeen=true;
    if(game.fuseFound)game.workshopOpen=true;
    if(game.workshopOpen)game.workshopKey=true;
    if(!game.workshopKey&&!game.barrierCleared)game.barrierRaised=game.barrierSeen=false;
    game.gargoyleTurns=GARGOYLES.map((g,i)=>game.gargoylesSolved?0:
      Array.isArray(saved.gargoyleTurns)&&Number.isInteger(saved.gargoyleTurns[i])&&saved.gargoyleTurns[i]>=0&&saved.gargoyleTurns[i]<12?
        saved.gargoyleTurns[i]:g.initialTurn);
    game.pickedFlares=FLARE_IDS.filter(id=>Array.isArray(saved.pickedFlares)&&saved.pickedFlares.includes(id));
    game.flareStock=clamp(Number.isInteger(saved.flareStock)?saved.flareStock:0,0,game.pickedFlares.length);
    game.flares=(Array.isArray(saved.flares)?saved.flares:[]).slice(0,FLARE_IDS.length).filter(f=>
      ['flying','armed','burning'].includes(f?.state)&&f.origin&&
      [f.x,f.y,f.z,f.origin.x,f.origin.y,f.origin.z,f.launchedAt,f.landsAt,f.detonatesAt].every(Number.isFinite)&&
      Math.abs(f.x)<BOUNDARY&&Math.abs(f.z)<BOUNDARY&&f.y>=-20&&f.y<200&&
      f.landsAt>f.launchedAt&&f.detonatesAt>=f.landsAt&&f.detonatesAt<=FLARE.fuse+10&&
      (f.state==='burning'?Number.isFinite(f.burstAt):f.burstAt===null)).map(f=>({...f,origin:{...f.origin},
        cageBait:game.cageArmed&&f.cageBait===true&&underCage({...f,towerY:null})}));
    Object.assign(game,{rescued:true,rescueAt:-180,fuseFailedAt:-180,power:false,key:true,gateOpen:true,feederHutOpen:true,gridSeen:true,
      checkpoint:saved.checkpoint,encounter:'done'});
    if(saved.checkpoint==='keeper'){game.player.towerY=40;game.place='lookout';game.climb=1;}
    const spawn=finaleSpawn(game);
    if(spawn)Object.assign(game.player,spawn);
    game.place=game.player.towerY===LANTERN_HEIGHT?'lantern':game.player.towerY!==null?'lookout':'town';
    game.climb=(game.player.towerY||0)/40;
    game.power=game.powerStable&&!game.finalBlackout;game.ghostActive=!game.ghostTrapped&&!game.banished;
    if(Number.isFinite(saved.lensYaw))game.lensYaw=Math.atan2(Math.sin(saved.lensYaw),Math.cos(saved.lensYaw));
    if(Number.isFinite(saved.lensPitch))game.lensPitch=clamp(saved.lensPitch,-.18,.28);
    if(game.moonstonePlaced&&!game.banished&&saved.lampReplies===2){
      game.lampReplies=2;
      game.crossing=Number.isFinite(saved.crossing)?clamp(saved.crossing,0,.999):0;
    }
    if(game.cageArmed)game.cageRaisedAt=-10;
    if(game.ghostTrapped){
      const captive=saved.captive&&[saved.captive.x,saved.captive.z].every(Number.isFinite)&&underCage({...saved.captive,towerY:null})?saved.captive:CAGE;
      Object.assign(game.enemy,{x:captive.x,z:captive.z,mode:'caged',speed:0,towerY:null,stairTravel:null});
      game.capturedAt=-10;
    }else if(game.cageLured){
      game.enemy.decoy={x:CAGE.x,z:CAGE.z,towerY:null};game.enemy.decoyUntil=180;
    }
    if(game.banished)game.banishedAt=-10;
    if(game.celebrating)game.celebrationAt=0;
    game.stage=storyStage(game);
  }
  return game;
}
export function createTownGame(saved = null) {
  const game = createGame();
  const life = createTownLife(saved);
  game.life = life;
  ensureTownBike(life);
  game.stage = 'town-life';
  game.checkpoint = 'town-life';
  game.ghostActive = false;
  game.enemy.mode = 'retreat';
  game.enemy.visible = false;
  game.power = true;
  game.hasBinoculars = true;
  game.key = true;
  game.gateOpen = true;
  game.workshopKey = true;
  game.workshopOpen = true;
  game.feederHutOpen = true;
  game.lanternOpen = true;
  game.grace = 999999;
  if (saved?.player && Number.isFinite(saved.player.x) && Number.isFinite(saved.player.z)) {
    Object.assign(game.player, {
      x: saved.player.x,
      z: saved.player.z,
      yaw: Number.isFinite(saved.player.yaw) ? saved.player.yaw : 0,
      pitch: Number.isFinite(saved.player.pitch) ? saved.player.pitch : 0,
      towerY: Number.isFinite(saved.player.towerY) ? saved.player.towerY : null,
    });
  } else {
    Object.assign(game.player, { ...SPAWN, yaw: Math.atan2(SPAWN.x, SPAWN.z), pitch: -0.02, towerY: null });
  }
  return game;
}
export function isValidSave(saved){
  return saved?.version===1&&['blackout','forest','grid','restore'].includes(saved.checkpoint)
    ||[2,3].includes(saved?.version)&&['rescue','keeper','shrine',...(saved.version===3?['priest','workshop','trap','feeder','lantern']:[])]
      .includes(saved.checkpoint)&&!!saved.story&&typeof saved.story==='object'&&!Array.isArray(saved.story);
}
export function saveGame(game) {
  if(game.life)return saveTownLife(game);
  if(game.rescued)return{version:3,checkpoint:game.checkpoint,...saveNight(game),story:Object.fromEntries(STORY_FLAGS.map(key=>[key,game[key]])),
    gargoyleTurns:[...game.gargoyleTurns],lensYaw:game.lensYaw,lensPitch:game.lensPitch,
    lampReplies:game.lampReplies,crossing:game.crossing,
    captive:game.ghostTrapped?{x:game.enemy.x,z:game.enemy.z}:null,
    pickedFlares:[...game.pickedFlares],flareStock:game.flareStock,flares:game.flares.filter(f=>f.state!=='spent').map(f=>({
      ...f,origin:{...f.origin},launchedAt:f.launchedAt-game.elapsed,landsAt:f.landsAt-game.elapsed,
      detonatesAt:f.detonatesAt-game.elapsed,burstAt:f.burstAt===null?null:f.burstAt-game.elapsed,
    }))};
  return { version: 1, checkpoint: game.checkpoint,...saveNight(game),...(game.feederHutOpen?{feederHutOpen:true}:{}),
    ...(game.workshopKey?{workshopKey:true}:{}) };
}
export function toggleBinoculars(game) {
  if (game.phase !== 'playing') return false;
  if(!game.hasBinoculars){game.events.push({type:'optics-missing'});return false;}
  game.binoculars = !game.binoculars;
  if (game.binoculars) game.flashlight = false;
  game.events.push({ type: 'binoculars' }); return true;
}
export function changeZoom(game, delta) {
  if (game.binoculars) game.zoom = clamp(game.zoom + delta, 2, 20);
}
export function aimsAt(game, p, y, tolerance = 0.04) {
  const dx = p.x - game.player.x, dz = p.z - game.player.z, horizontal = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(y - playerEye(game), horizontal);
  const difference = Math.atan2(Math.sin(game.player.yaw - yaw), Math.cos(game.player.yaw - yaw));
  return Math.abs(difference) < tolerance && Math.abs(game.player.pitch - pitch) < tolerance;
}
function withinHideRoom(p,spot) {
  if(spot.towerY!=null)return insideWatchRoom(p);
  const b=spot.bounds,w=b.turn%2?b.d:b.w,d=b.turn%2?b.w:b.d;
  return Math.abs(p.x-b.x)<w/2-.2&&Math.abs(p.z-b.z)<d/2-.2;
}
export function hideIn(game, spot) {
  if (game.phase !== 'playing' || game.hiding || game.driving || !spot.entries.length||!withinHideRoom(game.player,spot)
    || (spot.towerY==null?game.player.towerY!=null:game.player.towerY==null||Math.abs(game.player.towerY-spot.towerY)>.3)) return false;
  const entry=spot.entries.reduce((a,b)=>distance(game.player,a)<distance(game.player,b)?a:b);
  if(distance(game.player,entry)>1.65)return false;
  game.hiding = { id: spot.id, type: spot.type, entry: { ...entry },towerY:spot.towerY };
  Object.assign(game.player, spot.hidden, { yaw:spot.type==='wardrobe'?spot.yaw:entry.yaw, pitch: 0, crouching: true, sprinting: false, moving: false });
  game.flashlight = false; game.hidden = true;
  game.events.push({ type: 'hide', kind: spot.type }); return true;
}
export function leaveHide(game, world) {
  if (!game.hiding) return false;
  const exit = game.hiding.entry;
  if (game.hiding.towerY!=null?upperBlocked(exit,world):blocked(exit, world, 0.34, game.gateOpen)) return false;
  Object.assign(game.player, exit, { crouching: false });
  game.hiding = null; game.hidden = false; game.events.push({ type: 'unhide' }); return true;
}
export function interaction(game, world) {
  if (game.phase !== 'playing') return null;
  if(aboard(game))return boatAction(game);
  if(game.driving)return raceAction(game,drivenVehicle(game))||{type:'car-exit',label:'Stop / leave the car'};
  if(game.life&&!game.life.seatedAt&&!game.life.cycling&&!game.life.fishing){
    const launch=boatAction(game);if(launch)return launch;
  }
  if(game.life){
    const townAct=townInteraction(game,townNow(game.life),world,blocked);
    if(townAct)return townAct;
  }
  if (game.hiding) return { type: 'unhide', label: game.hiding.type === 'bed' ? 'Leave cover' : 'Open the wardrobe' };
  const finale=finaleInteraction(game);if(finale)return finale;
  const atKeeper=game.player.towerY!==null&&Math.abs(game.player.towerY-40)<.3&&insideWatchRoom(game.player);
  if(!game.hasBinoculars&&game.stage!=='arrival'&&atKeeper
    &&distance(game.player,BINOCULAR_PICKUP)<2)return {type:'binocular-pickup',label:"Take the keeper's binoculars"};
  if(game.rescued&&atKeeper){
    const paper=distance(game.player,FRIEND_NOTE)<2.1,stock=distance(game.player,FRIEND_FLARES)<1.9;
    if(paper&&(!game.noteRead||!stock))return{type:'note',label:game.noteRead?'Read the letter':'Read the letter on the desk'};
    const remaining=[0,1].filter(id=>!game.pickedFlares.includes(id)).length;
    if(stock&&remaining)return{type:'flare-pickup',label:`Take a flare / ${remaining} remaining`};
    if(distance(game.player,KEEPER_MAP)<2.2)return{type:'keeper-map',label:'Examine the wall survey'};
    if(paper)return{type:'note',label:'Read the letter'};
  }
  const spot = world.hides.find(hide => (hide.towerY==null?game.player.towerY==null:game.player.towerY!==null&&Math.abs(game.player.towerY-hide.towerY)<.3)
    &&withinHideRoom(game.player,hide)&&hide.entries.some(entry=>distance(game.player,entry)<1.65));
  if (spot) return { type: 'hide', spot, label: spot.type === 'bed' ? 'Hide beneath the bed' : 'Step into the wardrobe' };
  if (game.place !== 'town') return null;
  const echo=nightInteraction(game);if(echo)return echo;
  const launch=boatAction(game);if(launch)return launch;
  if(game.feederHutOpen&&game.player.towerY===null&&!game.workshopKey&&distance(game.player,WORKSHOP_KEY)<2.1
    &&Math.abs(game.player.x-FEEDER_HUT.x)<2.7&&Math.abs(game.player.z-FEEDER_HUT.z)<2.2)
    return{type:'workshop-key',label:'Take the electrical workshop key'};
  if(game.rescued){
    if(distance(game.player,WORKSHOP_DOOR)<2.7)return{type:'workshop',label:game.workshopOpen?'Workshop unlocked':
      game.workshopKey?'Unlock the electrical workshop':'Inspect the workshop lock'};
    if(distance(game.player,SHRINE_SCROLL)<2.4)return{type:'scroll',label:'Read the guardian scroll'};
    if(distance(game.player,PAPER_SCROLL)<2.1)return{type:'paper-scroll',label:'Read the rolled scroll beside the pond'};
    if(distance(game.player,POOL_EDGE)<2.6)return{type:'pool',label:game.houseRevealed?'Read the revealed writing':
      game.poolRevealAt!==null?'The ink is returning':game.noteRead&&game.paperScrollRead&&game.scrollRead?'Lay the letter in the moonlit reflection':'Examine the sacred pond'};
  }
  const car=game.cars.find(car=>distance(game.player,car)<3.6&&clearCarAccess(game.player,car,car,world));
  if(car)return {type:'car-enter',car,label:`Drive ${car.model.name}`};
  if (distance(game.player, GRID_GATE) < 3) return { type: 'gate', label: game.gateOpen ? 'Substation access open' : game.key ? 'Unlock the substation gate' : 'Inspect the padlock' };
  if (game.stage === 'forest' && distance(game.player, KEY) < 2.4) return { type: 'key', label: 'Take the utility key' };
  if (game.stage === 'restore' && distance(game.player, SWITCH) < 2.8) return { type: 'power', label: 'Reset the main feeder' };
  return null;
}
export function interact(game, world) {
  if(aboard(game))return useBoat(game,world,blocked);
  const action = interaction(game, world);
  if (!action) return false;
  if(action.type==='echo')return useNight(game,action);
  if(action.type==='boat-enter')return useBoat(game,world,blocked);
  if(game.life&&(action.type.startsWith('town-')||action.type.startsWith('bike-')||action.type.startsWith('fish-')||action.type==='boathouse'))
    return useTownInteraction(game,action,townNow(game.life),world,blocked);
  if(action.type==='finale'){
    if(action.id==='cage-signal'){
      if(game.binoculars)return false;
      return launchFlare(game,{x:CAGE.x,z:CAGE.z,y:walkHeightAt(CAGE.x,CAGE.z)+.16});
    }
    return useFinaleInteraction(game,action);
  }
  if(['note','keeper-map','flare-pickup','workshop-key','workshop','scroll','paper-scroll','pool'].includes(action.type)){
    if(action.type==='note'){
      game.noteRead=game.friendSeen=true;game.checkpoint='keeper';
      game.events.push({type:'document',id:'note'});
    }else if(action.type==='keeper-map'){
      game.mapRead=true;game.checkpoint='keeper';game.events.push({type:'workshop-marked'});
    }else if(action.type==='flare-pickup'){
      game.pickedFlares.push([0,1].find(id=>!game.pickedFlares.includes(id)));game.flareStock++;
      game.events.push({type:'flare-collected'});
    }else if(action.type==='workshop-key'){
      game.workshopKey=true;game.events.push({type:'workshop-key'});
    }else if(action.type==='workshop'){
      if(game.workshopKey){game.workshopOpen=true;game.events.push({type:'workshop-open'});}
      else game.events.push({type:'workshop-locked'});
    }else if(action.type==='scroll'){
      game.scrollRead=true;game.checkpoint='shrine';game.events.push({type:'document',id:'scroll'});
    }else if(action.type==='paper-scroll'){
      game.paperScrollRead=true;game.checkpoint='shrine';game.events.push({type:'document',id:'paper-scroll'});
    }else if(game.houseRevealed)game.events.push({type:'document',id:'note'});
    else if(game.noteRead&&game.paperScrollRead&&game.scrollRead&&game.poolRevealAt===null){
      game.poolRevealAt=game.elapsed;game.events.push({type:'moon-water'});
    }else if(game.poolRevealAt===null)game.events.push({type:'pool-inscription'});
    if(game.rescued)game.stage=storyStage(game);
    game.events.push({type:'checkpoint'});return true;
  }
  if(action.type==='binocular-pickup'){
    game.hasBinoculars=true;game.stage='scout';game.events.push({type:'optics-collected'});return true;
  }
  if(action.type==='car-enter')return enterCar(game,action.car,world);
  if(action.type==='car-exit')return leaveCar(game,world);
  if (action.type === 'hide') return hideIn(game, action.spot);
  if (action.type === 'unhide') return leaveHide(game, world);
  if (action.type === 'gate') {
    game.gridSeen = true;
    if (!game.key) game.events.push({ type: 'locked' });
    else if (!game.gateOpen) {
      game.gateOpen = true; game.stage = game.checkpoint = 'restore';
      game.events.push({ type: 'unlock' });
    }
    return true;
  }
  if (action.type === 'key') {
    game.key = true; game.stage = game.checkpoint = 'grid'; game.events.push({ type: 'key' }); return true;
  }
  if (action.type === 'power') {
    game.power = true; game.stage = 'complete'; game.restoredAt = game.elapsed;
    game.feederHutOpen=true;
    game.ghostActive = false; game.enemy.mode = 'retreat';
    game.events.push({ type: 'power' }); return true;
  }
  return false;
}
function routeGround(enemy, target, speed, dt, world) {
  enemy.replan -= dt;
  if ((!enemy.route.length || !enemy.routeGoal || distance(enemy.routeGoal, target) > 3 || enemy.stuck > 0.6) && enemy.replan <= 0) {
    enemy.route = world.navigation.find(enemy, target);
    enemy.routeGoal = { ...target }; enemy.replan = 0.65; enemy.stuck = 0;
  }
  let remaining = speed * dt;
  while (enemy.route.length && remaining > 0.0001) {
    const p = enemy.route[0], d = distance(enemy, p);
    if (d < 0.0001) { enemy.route.shift(); continue; }
    const amount = Math.min(d, remaining), before = { x: enemy.x, z: enemy.z };
    move(enemy, (p.x - enemy.x) / d * amount, (p.z - enemy.z) / d * amount, world, 0.65, !!world.gateOpen);
    const travelled = distance(before, enemy); remaining -= amount;
    enemy.stuck = travelled < amount * 0.25 ? enemy.stuck + dt : 0;
    if (travelled > 0.001) enemy.heading = Math.atan2(enemy.z - before.z, enemy.x - before.x);
    if (distance(enemy, p) < 0.0001) enemy.route.shift(); else break;
  }
}
function routeUpper(enemy,target,speed,dt,world) {
  const from={x:enemy.x-LIGHTHOUSE.x,z:enemy.z-LIGHTHOUSE.z},to={x:target.x-LIGHTHOUSE.x,z:target.z-LIGHTHOUSE.z};
  if(!enemy.route.length||!enemy.routeGoal||distance(enemy.routeGoal,target)>2){
    enemy.route=world.upperNavigation.find(from,to).map(p=>({x:p.x+LIGHTHOUSE.x,z:p.z+LIGHTHOUSE.z}));
    enemy.routeGoal={...target};
  }
  let remaining=speed*dt;
  while(enemy.route.length&&remaining>0){
    const next=enemy.route[0],d=distance(enemy,next),step=Math.min(remaining,d);
    if(d>.00001){enemy.x+=(next.x-enemy.x)/d*step;enemy.z+=(next.z-enemy.z)/d*step;}
    remaining-=step;
    if(d<=step+.00001)enemy.route.shift();else break;
  }
}
export function routeEnemy(enemy,target,speed,dt,world) {
  const wantsTower=target.towerY!=null;
  if(enemy.stairTravel!=null){
    const goal=wantsTower?(target.towerY>=39.7?TOWER_TRAVEL:towerTravelAt(target)):0;
    const delta=clamp(goal-enemy.stairTravel,-speed*dt,speed*dt);
    enemy.stairTravel+=delta;Object.assign(enemy,towerPosition(enemy.stairTravel));
    if(enemy.stairTravel>=TOWER_TRAVEL-.001){enemy.stairTravel=null;enemy.towerY=40;enemy.route=[];enemy.routeGoal=null;}
    else if(enemy.stairTravel<=.001&&!wantsTower){enemy.stairTravel=null;enemy.towerY=null;enemy.route=[];enemy.routeGoal=null;}
    return;
  }
  if(enemy.towerY>=39.7){
    if(wantsTower&&target.towerY>=39.7)routeUpper(enemy,target,speed,dt,world);
    else{
      routeUpper(enemy,TOWER_PATH.at(-1),speed,dt,world);
      if(distance(enemy,TOWER_PATH.at(-1))<.2){enemy.stairTravel=TOWER_TRAVEL;enemy.route=[];}
    }
  }else if(wantsTower){
    routeGround(enemy,TOWER_PATH[0],speed,dt,world);
    if(distance(enemy,TOWER_PATH[0])<.2){enemy.stairTravel=0;enemy.towerY=0;enemy.route=[];}
  }else routeGround(enemy,target,speed,dt,world);
}
function targetEnemy(enemy, p) { enemy.target = { ...p }; enemy.route = []; enemy.routeGoal = null; enemy.replan = 0; }
function rushSpeed(game,world,ground){
  if(game.openingRushSpeed!==null)return game.openingRushSpeed;
  const top=TOWER_PATH.at(-1);
  ground??=world.navigation.find(FIRST_SIGHTING,TOWER_PATH[0]);
  const from={x:top.x-LIGHTHOUSE.x,z:top.z-LIGHTHOUSE.z};
  const to={x:KEEPER_SEARCH_ENTRY.x-LIGHTHOUSE.x,z:KEEPER_SEARCH_ENTRY.z-LIGHTHOUSE.z};
  const upper=world.upperNavigation.find(from,to);
  const length=(start,path)=>path.reduce((total,p,i)=>total+distance(i?path[i-1]:start,p),0);
  // Budget the complete land, stair and room route, not a straight line across the lake.
  game.openingRushSpeed=Math.max(SPEED.rush,(length(FIRST_SIGHTING,ground)+TOWER_TRAVEL+length(from,upper))/INITIAL_RUSH_SECONDS);
  return game.openingRushSpeed;
}
function beginOpeningRush(game,world){
  const e=game.enemy;
  targetEnemy(e,KEEPER_SEARCH_ENTRY);
  e.route=world.navigation.find(e,TOWER_PATH[0]);e.routeGoal={...TOWER_PATH[0]};e.replan=.65;
  rushSpeed(game,world,e.route);
  e.mode='rush';
}
function randomSearch(game, center, world) {
  for (let i = 0; i < 40; i++) {
    const a = game.random() * Math.PI * 2, r = 2 + game.random() * 8;
    const point = { x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r,towerY:center.towerY??null };
    if (point.towerY!=null?!upperBlocked(point,world,.8):!world.navigation.isBlocked(point)) return point;
  }
  return { ...center };
}
function beginSearch(game) {
  const e = game.enemy;
  e.mode = 'search'; e.timer = SEARCH_SECONDS; e.searchCenter = { ...(e.lastSeen || e) };
  e.target = null; e.route = []; e.patrolPlan = []; e.replan = 0; game.events.push({ type: 'lost' });
}
function catchPlayer(game) {
  const vehicle=drivenVehicle(game);if(vehicle)vehicle.speed=0;
  game.phase = 'dead'; game.binoculars = false; game.threat = 1; game.events.push({ type: 'death' });
}
export function windRadio(game){
  if(game.phase!=='playing'||game.life||game.driving||game.hiding||game.player.towerY!=null||
    game.encounter!=='done'||!game.ghostActive||game.enemy.decoy||game.rescueLeaving||
    game.stage==='feeder-danger'||game.elapsed<game.radioReady)return false;
  const {x,z}=game.player;
  game.radio={x,z,towerY:null,ringAt:game.elapsed+4};
  game.radioReady=game.elapsed+(game.night.done.includes('porter')?15:24);
  game.events.push({type:'echo',text:'Pocket radio set. Four seconds to slip away.',tone:560});
  return true;
}
function listen(game,dt,view,world){
  const e=game.enemy,p=game.player,radio=game.radio;
  const ringing=radio&&game.elapsed>=radio.ringAt;
  const engine=drivenVehicle(game);
  const footfall=p.moving&&!p.crouching?(p.sprinting?32:11):0;
  const motor=engine?Math.min(58,9+Math.abs(engine.speed)*1.7)*(game.night.done.includes('race')?.7:1):0;
  const volume=Math.max(game.noisePulse,motor,footfall);
  game.noisePulse=0;
  game.noise=Math.max(volume,game.noise-dt*60);
  if(ringing){
    game.radio=null;
    game.events.push({type:'radio-ring',point:radio});
  }
  if(view||game.grace>0||!['roam','investigate','search'].includes(e.mode))return;
  const source=ringing?radio:p,range=ringing?(game.night.done.includes('lamps')?95:68):volume;
  if(!range||(!ringing&&game.elapsed<(e.nextListen||0)))return;
  const d=Math.hypot(distance(e,source),actorFloor(e)-actorFloor(source));
  if(d>range||(!ringing&&d>range*.58&&!lineOfSight(e,source,world,actorFloor(e)+2,actorFloor(source)+1)))return;
  if(e.mode!=='investigate')game.events.push({type:'heard'});
  e.mode='investigate';e.timer=ringing?14:7;e.nextListen=game.elapsed+(ringing?3:1.2);
  // Remember the sound, not the moving player. A search never receives their live position.
  e.heard={x:source.x,z:source.z,towerY:source.towerY};
  targetEnemy(e,e.heard);
}
function enemyStep(game, dt, world) {
  if (!game.ghostActive || game.power) return;
  if(storyEnemyStep(game,dt,world))return;
  const e = game.enemy, p = game.player, view = ghostCanSee(game, world);
  e.visible = view;
  if (game.encounter === 'approach' || game.encounter === 'search') {
    const chaseSpeed=game.encounter==='approach'?game.openingRushSpeed:SPEED.chase;
    if (view) {
      if (e.mode !== 'chase') {
        game.events.push({ type: 'spotted' });
        e.route = []; e.routeGoal = null; e.replan = 0;
      }
      e.mode = 'chase'; e.speed = chaseSpeed; e.lostTime = 0;
      e.lastSeen = { x: p.x, z: p.z,towerY:p.towerY }; e.target = { ...e.lastSeen };
      routeEnemy(e, e.target, e.speed, dt, world);
    } else if (e.mode === 'chase') {
      e.lostTime += dt;
      if (e.lostTime > 0.35) {
        game.encounter = 'search'; game.stage = 'hide'; game.searchStarted = game.elapsed;
        game.searchRemaining = SEARCH_SECONDS; game.searchRoom = e.lastSeen.towerY>=39.7;
        e.searchCenter = { ...e.lastSeen }; e.mode = 'search'; e.target = null; e.route = [];
        game.events.push({ type: 'lost' });
      } else routeEnemy(e, e.lastSeen, chaseSpeed, dt, world);
    } else if (game.encounter === 'approach') {
      const entry = KEEPER_SEARCH_ENTRY;
      if (!e.target) targetEnemy(e, entry);
      e.mode = 'rush'; e.speed = game.openingRushSpeed;
      routeEnemy(e, e.target, e.speed, dt, world);
      if (e.towerY>=39.7&&distance(e, entry) < 2) {
        game.encounter = 'search'; game.stage = 'hide'; game.searchStarted = game.elapsed;
        game.searchRemaining = SEARCH_SECONDS; game.searchRoom = true; e.target = null; e.route = [];
        game.events.push({ type: 'search-house' });
      }
    } else {
      e.mode = 'search'; e.speed = SPEED.search;
      const remaining=game.searchRemaining;
      game.searchRemaining = Math.max(0, remaining - dt);
      if(game.searchRoom&&game.hiding?.towerY===40){
        if(remaining>21&&game.searchRemaining<=21)game.events.push({type:'watch-room-hum'});
        if(remaining>9&&game.searchRemaining<=9)game.events.push({type:'watch-room-whisper'});
      }
      if (!e.target || distance(e, e.target) < 1.1) {
        const spots = [{ x: KEEPER.x, z: KEEPER.z + 2,towerY:40 }, { x: KEEPER.x - 1, z: KEEPER.z - 3,towerY:40 },
          { x: KEEPER.x-4, z: KEEPER.z - 2,towerY:40 }, { x: KEEPER.x, z: KEEPER.z + 5,towerY:40 }];
        targetEnemy(e, game.searchRoom ? spots[Math.floor(game.random() * spots.length)]
          : randomSearch(game, e.searchCenter, world));
      }
      routeEnemy(e, e.target, e.speed, dt, world);
      if (game.searchRemaining <= 0 && game.phase === 'playing') {
        game.encounter = 'done'; game.stage = game.checkpoint = 'forest';
        e.mode = 'roam'; e.target = null; e.patrolPlan = [];
        game.events.push({ type: 'departed' });
      }
    }
    if (view && Math.hypot(distance(e,p),actorFloor(e)-floorHeight(game)) < 1.9) catchPlayer(game);
    game.threat = game.hiding ? 0.35 : game.encounter === 'search' ? 0.8 : 0.45;
    return;
  }
  if (e.mode === 'idle') e.mode = 'roam';
  listen(game,dt,view,world);
  const focus=game.binoculars&&game.night.done.includes('negative')?.65:1;
  e.awareness = view && game.grace <= 0
    ? clamp(e.awareness + dt * focus * (game.flashlight || p.sprinting ? 2.5 : p.crouching ? .58 : 1.5), 0, 1)
    : Math.max(0, e.awareness - dt * .8);
  if (e.mode !== 'chase' && view && game.grace <= 0 && (e.awareness >= 1 || e.mode === 'rush')) {
    e.mode = 'chase'; e.awareness = 1; e.lostTime = 0; e.route = []; e.replan = 0;
    game.events.push({ type: 'spotted' });
  }
  if (e.mode === 'chase') {
    if (view) { e.lastSeen = { x: p.x, z: p.z,towerY:p.towerY }; e.target = { ...e.lastSeen }; e.lostTime = 0; }
    else { e.lostTime += dt; if (e.lostTime > 0.35) beginSearch(game); }
  } else if (view&&game.grace<=0) {
    e.heading=Math.atan2(p.z-e.z,p.x-e.x);
    e.speed=0;game.threat=e.awareness*.55;
    if(Math.hypot(distance(e,p),actorFloor(e)-floorHeight(game))<1.9)catchPlayer(game);
    return;
  } else if(e.mode==='investigate'){
    e.timer-=dt;
    if(e.timer<=0||distance(e,e.heard)<1.5){
      e.mode='search';e.timer=10;e.searchCenter=e.heard;e.target=null;e.route=[];
    }
  } else if (e.mode === 'rush') {
    e.timer -= dt;
    if (!e.target || distance(e, e.target) < 2 || e.timer <= 0) beginSearch(game);
  } else if (e.mode === 'search') {
    e.timer -= dt;
    if (e.timer <= 0) { e.mode = 'roam'; e.target = null; e.route = []; game.events.push({ type: 'clear' }); }
    else if (!e.target || distance(e, e.target) < 2) targetEnemy(e, randomSearch(game, e.searchCenter || e, world));
  } else {
    e.mode = 'roam';
    if (!e.target || distance(e, e.target) < 1) {
      if(!e.patrolPlan.length)e.patrolPlan=roadPatrol(e,game.random);
      while(e.patrolPlan.length>1&&distance(e,e.patrolPlan[0])<1)e.patrolPlan.shift();
      targetEnemy(e,e.patrolPlan.shift());
    }
  }
  e.speed = e.mode==='rush'?rushSpeed(game,world):SPEED[e.mode] || SPEED.roam;
  if (e.target) routeEnemy(e, e.target, e.speed, dt, world);
  game.threat = game.hiding ? 0.12 : Math.max(e.awareness * 0.55,
    e.mode === 'chase' ? clamp(1 - distance(e, p) / 110, 0.3, 1) : clamp(1 - distance(e, p) / 28, 0, 0.6));
  if (view && Math.hypot(distance(e,p),actorFloor(e)-floorHeight(game)) < 1.9 && game.grace <= 0) catchPlayer(game);
}
function updateScouting(game, dt, world) {
  if (game.stage === 'scout' && game.place === 'lookout') {
    const focused = game.hasBinoculars&&game.binoculars && game.zoom === 20
      && aimsAt(game, game.enemy, actorFloor(game.enemy)+2.35, .012)
      && lineOfSight(game.player, game.enemy, world, playerEye(game), actorFloor(game.enemy)+2.35);
    game.clueFocus = focused ? game.clueFocus + dt : 0;
    if (game.clueFocus+1e-8 >= SIGHTING_SECONDS) {
      game.stage = 'approach'; game.ghostActive = true; game.encounter = 'approach';
      game.revealAt = game.elapsed; game.flashlight = false;
      game.enemy.lastSeen = { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z };
      beginOpeningRush(game,world);
      game.events.push({ type: 'revealed' });
    }
  }else game.clueFocus=0;
  if (game.binoculars && game.ghostActive
    && aimsAt(game, game.enemy, actorFloor(game.enemy) + 2.3, 0.05)
    && lineOfSight(game.player, game.enemy, world, playerEye(game), actorFloor(game.enemy) + 2.3)) {
    game.survey = { x: game.enemy.x, z: game.enemy.z, time: game.elapsed };
  }
}
export function strobeActive(game){
  return game?.revealAt!=null&&game.elapsed>=game.revealAt&&game.elapsed-game.revealAt<1;
}
export function flareTarget(game,world){
  if(game.phase!=='playing'||game.hiding||game.driving||game.binoculars||game.player.pitch>=-.08)return null;
  const p=game.player,eye=playerEye(game),cos=Math.cos(p.pitch);
  for(let t=.5;t<180;t+=.4){
    const point={x:p.x-Math.sin(p.yaw)*cos*t,z:p.z-Math.cos(p.yaw)*cos*t};
    if(distance(point,p)>FLARE.range)return null;
    const y=walkHeightAt(point.x,point.z)+.16;
    if(eye+Math.sin(p.pitch)*t>y)continue;
    if(distance(point,p)<3||blocked(point,world,.5,game.gateOpen)
      ||!lineOfSight(p,point,world,eye,y+.15,{gateOpen:game.gateOpen}))return null;
    return{...point,y};
  }
  return null;
}
export function throwFlare(game,world){
  if(game.phase!=='playing')return false;
  if(!game.flareStock){game.events.push({type:'flare-empty'});return false;}
  const target=flareTarget(game,world);
  if(!target){game.events.push({type:'flare-invalid'});return false;}
  return launchFlare(game,target);
}
function launchFlare(game,target){
  if(!game.flareStock)return false;
  const cageBait=game.cageArmed&&underCage({...target,towerY:null});
  if(game.flareStock===1&&trapReserve(game)){
    if(!cageBait){game.events.push({type:'flare-reserved'});return false;}
    game.trapSignalUsed=true;
  }
  const origin={x:game.player.x,z:game.player.z,y:playerEye(game)-.15};
  const landsAt=game.elapsed+Math.max(.25,Math.hypot(distance(origin,target),origin.y-target.y)/FLARE.flightSpeed);
  game.flares.push({...target,origin,cageBait,state:'flying',launchedAt:game.elapsed,landsAt,detonatesAt:landsAt+FLARE.fuse,burstAt:null});
  game.flareStock--;game.events.push({type:'flare-thrown'},{type:'checkpoint'});return true;
}
function decoySearch(game,point){
  const e=game.enemy;
  Object.assign(e,{mode:'search',timer:SEARCH_SECONDS,searchCenter:{...point},target:null,route:[],routeGoal:null,
    replan:0,awareness:0,lostTime:0,decoy:null});
}
function rescue(game){
  game.rescued=true;game.rescueAt=game.elapsed;game.rescueLeaving=true;game.rescueUntil=game.elapsed+180;
  game.checkpoint='rescue';game.stage='signal';game.grace=Math.max(game.grace,12);
  game.rescueFlare={state:'burning',...RESCUE_FLARE,y:walkHeightAt(RESCUE_FLARE.x,RESCUE_FLARE.z)+.16,burstAt:game.elapsed};
  game.enemy.mode='decoy';game.enemy.awareness=0;targetEnemy(game.enemy,RESCUE_FLARE);
  game.events.push({type:'flare-rescue'},{type:'checkpoint'});
}
function storyEnemyStep(game,dt,world){
  const e=game.enemy,p=game.player;
  if(game.cageArmed&&game.cageLured&&underCage(e)){
    e.mode='baited';e.speed=0;game.threat=clamp(1-distance(e,p)/25,0,.7);
    if(distance(e,p)<1.9&&p.towerY===null&&game.grace<=0)catchPlayer(game);
    return true;
  }
  if(game.stage==='feeder-danger'){
    const approachingPlayer=distance(p,GRID)<65&&p.towerY==null;
    const goal=approachingPlayer?{x:p.x,z:p.z,towerY:null}:{x:SWITCH.x,z:SWITCH.z+2,towerY:null};
    if(!e.target||distance(e.target,goal)>1)targetEnemy(e,goal);
    e.mode='rush';e.speed=rushSpeed(game,world);
    const approachTime=approachingPlayer?Math.min(dt,Math.max(0,distance(e,p)-6)/e.speed):dt;
    routeEnemy(e,e.target,e.speed,approachTime,world);
    const near=Math.hypot(distance(e,p),actorFloor(e)-floorHeight(game))<=6.5;
    if(near||distance(p,GRID)>=65&&distance(e,goal)<4)rescue(game);
    game.threat=clamp(1-distance(e,p)/100,.3,.95);return true;
  }
  if(game.rescueLeaving){
    e.mode='decoy';e.speed=rushSpeed(game,world);routeEnemy(e,RESCUE_FLARE,e.speed,dt,world);
    game.threat=clamp(1-distance(e,p)/35,0,.4);
    if(e.towerY===null&&distance(e,RESCUE_FLARE)<2||game.elapsed>=game.rescueUntil){
      game.rescueLeaving=false;decoySearch(game,{...e});
    }
    return true;
  }
  if(e.decoy){
    e.mode='decoy';e.speed=rushSpeed(game,world);
    routeEnemy(e,e.decoy,e.speed,dt,world);
    game.threat=clamp(1-distance(e,p)/30,0,.35);
    const trap=game.cageArmed&&game.cageLured&&underCage(e.decoy);
    const arrived=distance(e,e.decoy)<(trap?.5:1.6)&&e.towerY===null;
    if(game.elapsed>=e.decoyUntil||arrived&&game.elapsed>=e.decoyBurnUntil)decoySearch(game,e.decoy);
    if(game.grace<=0&&distance(e,p)<1.9&&ghostCanSee(game,world))catchPlayer(game);
    return true;
  }
  return false;
}
function updateStory(game,dt,world){
  if(game.restoredAt!==null&&game.fuseFailedAt===null&&game.elapsed-game.restoredAt+1e-8>=RESTORED_SECONDS){
    game.power=false;game.fuseFailedAt=game.elapsed;game.ghostActive=true;game.stage='feeder-danger';
    const candidates=GRID_APPROACH.slice(1).flatMap((b,i)=>{
      const a=GRID_APPROACH[i],n=Math.max(1,Math.ceil(distance(a,b)/2));
      return Array.from({length:n},(_,j)=>({x:lerp(a.x,b.x,j/n),z:lerp(a.z,b.z,j/n)}));
    }).filter(p=>distance(p,GRID_GATE)>13&&distance(p,GRID_GATE)<40&&distance(p,game.player)>12
      &&!blocked(p,world,.8,true)).sort((a,b)=>distance(a,GRID_GATE)-distance(b,GRID_GATE));
    const arrival=candidates[0]||{x:GRID_GATE.x,z:GRID_GATE.z+18};
    Object.assign(game.enemy,arrival,{towerY:null,stairTravel:null,target:null,route:[],routeGoal:null,replan:0,
      awareness:0,decoy:null,decoySource:null,mode:'rush'});
    game.events.push({type:'fuse-failed'});
  }
  for(const flare of game.flares){
    if(flare.state==='flying'&&game.elapsed>=flare.landsAt){flare.state='armed';game.events.push({type:'flare-landed'});}
    if(flare.state==='armed'&&game.elapsed>=flare.detonatesAt){
      flare.state='burning';flare.burstAt=flare.detonatesAt;game.events.push({type:'flare-burst'});
    }
    if(flare.state==='burning'&&game.elapsed-flare.burstAt>=FLARE.burn)flare.state='spent';
  }
  const activeFlare=game.flares.findLast(flare=>flare.state==='burning');
  if(activeFlare&&game.rescued&&!game.ghostTrapped&&!game.rescueLeaving&&game.enemy.decoySource!==activeFlare){
    const point={x:activeFlare.x,z:activeFlare.z,towerY:null};
    game.enemy.decoy=point;game.enemy.decoySource=activeFlare;
    game.enemy.decoyBurnUntil=activeFlare.burstAt+FLARE.burn;
    game.enemy.decoyUntil=Math.max(game.enemy.decoyBurnUntil,
      game.elapsed+clamp(distance(game.enemy,point)/rushSpeed(game,world)*3+12,30,240));
    game.enemy.awareness=0;targetEnemy(game.enemy,point);
  }
  if(game.rescueFlare&&game.elapsed-game.rescueFlare.burstAt>=FLARE.burn)game.rescueFlare.state='spent';
  if(game.rescued&&!game.friendSeen){
    const visible=game.binoculars&&game.zoom>=4&&distance(game.player,LIGHTHOUSE)>45
      &&aimsAt(game,FRIEND,actorFloor(FRIEND)+1.55,.014)
      &&lineOfSight(game.player,FRIEND,world,playerEye(game),actorFloor(FRIEND)+1.55);
    game.friendFocus=visible?game.friendFocus+dt:0;
    if(game.friendFocus>=.7){
      game.friendSeen=true;game.stage=storyStage(game);game.events.push({type:'friend-seen'},{type:'checkpoint'});
    }
  }
  if(game.poolRevealAt!==null&&!game.houseRevealed&&game.elapsed-game.poolRevealAt>=3){
    game.houseRevealed=true;game.checkpoint='shrine';game.stage='house';
    game.events.push({type:'house-revealed'},{type:'document',id:'note'},{type:'checkpoint'});
  }
}
export function updateGame(game, input, dt, world) {
  if (game.phase !== 'playing') return;
  bindCars(game,world);
  world.lanternOpen=game.lanternOpen;
  world.townLife=!!game.life;
  if (!!world.gateOpen !== game.gateOpen||!!world.workshopOpen!==game.workshopOpen||!!world.feederHutOpen!==game.feederHutOpen
    ||!!world.darkBarrier!==darkBarrierActive(game)||!!world.cageClosed!==game.ghostTrapped) {
    world.gateOpen = game.gateOpen;world.workshopOpen=game.workshopOpen;world.feederHutOpen=game.feederHutOpen;
    world.darkBarrier=darkBarrierActive(game);world.cageClosed=game.ghostTrapped;
    // Mode switches and story events only change these five obstacle footprints.
    refreshNavigation(world,[world.gate,world.workshopDoor,world.feederHutDoor,world.darkGate,world.cage]);
    game.enemy.route = []; game.enemy.replan = 0;
  }
  dt = clamp(dt, 0, 0.05); game.elapsed += dt; game.grace -= dt;
  const now = game.life ? updateTownLife(game, dt) : null;
  if(game.life)updateTownActivities(game,now,world,blocked);
  if(!game.life&&game.stage==='arrival'&&game.elapsed>=BLACKOUT_DELAY){
    game.stage=game.place==='lookout'?'equip':'blackout';game.power=false;
    game.events.push({type:'blackout'});
  }
  const p = game.player;
  game.barrierContact=false;
  let f = clamp(input.forward || 0, 0, 1) - clamp(input.backward || 0, 0, 1);
  let r = clamp(input.right || 0, 0, 1) - clamp(input.left || 0, 0, 1);
  const amount = Math.hypot(f, r);
  if (amount > 1 && !game.driving && !game.life?.cycling) { f /= amount; r /= amount; }
  p.moving = false; p.sprinting = false;
  if(game.operatingLens){
    moveLens(game,input,dt);p.stamina=clamp(p.stamina+dt*13,0,100);
  }else if(aboard(game)){
    driveBoat(game,f,-r,input.brake,dt);
  }else if(game.life?.cycling){
    driveTownBike(game,{...input,forward:f>0?f:0,backward:f<0?-f:0,left:r<0?-r:0,right:r>0?r:0},dt,world,blocked);
  }else if(game.driving){
    if(!game.night.race||game.elapsed>=game.night.race.start)driveCar(game,input,-r,dt,world);
  } else if (game.life?.seatedAt) {
    p.crouching = true; p.stamina = clamp(p.stamina + dt * 13, 0, 100);
  } else if (game.hiding) {
    p.crouching = true; game.flashlight = false;
  } else {
    p.crouching = !!input.crouch;
    if (p.stamina < 1) p.exhausted = true;
    if (p.stamina > 25) p.exhausted = false;
    p.sprinting = !!input.sprint && amount > 0 && !p.crouching && !p.exhausted && !game.binoculars;
    const speed = game.binoculars ? 0.8 : p.sprinting ? 6.4 : p.crouching ? 1.65 : WALK_SPEED;
    const dx = (Math.cos(p.yaw) * r - Math.sin(p.yaw) * f) * speed * dt;
    const dz = (-Math.cos(p.yaw) * f - Math.sin(p.yaw) * r) * speed * dt;
    const before = { x: p.x, z: p.z };
    playerMove(game,dx,dz,world);
    const travelled = distance(p, before); p.moving = travelled > 0.001; game.walked += travelled;
    if(game.life?.fishing&&travelled>.05)game.life.fishing=null;
    p.stamina = clamp(p.stamina + dt * (p.sprinting ? -12 : p.crouching ? 18 : 13), 0, 100);
    game.stepClock += travelled / (p.crouching ? 1.4 : p.sprinting ? 2.2 : 1.7);
    if (game.stepClock > 1) { game.stepClock %= 1; game.events.push({ type: 'step' }); }
  }
  game.hidden = !!game.hiding || (!game.driving && !game.flashlight && p.crouching && world.bushes.some((b) => distance(p, b) < b.radius));
  if (!game.life) {
    if (!game.gridSeen && distance(p, GRID_GATE) < 20) { game.gridSeen = true; game.events.push({ type: 'grid-seen' }); }
    updateNight(game,dt,world,aimsAt,lineOfSight,playerEye);updateStory(game,dt,world);updateFinale(game,dt,world,lineOfSight);
    if(game.phase==='playing'){updateScouting(game, dt, world);enemyStep(game, dt, world);}
  }
}
export function objective(game) {
  if(game.life)return['Stillwater',''];
  return finaleObjective(game)||{
    arrival: ['The South Ridge', 'Lights across the water. Watch the north shore from Marine Drive.'],
    blackout: ['Blackout', 'Smoke is rising beyond the lake. Climb the outside stairs of South Quay Watchtower for a better view.'],
    equip: ["Forest fire", 'Collect the binoculars from the desk inside the watch room.'],
    scout: ['Inspect the smoke.', 'From the gallery, find the figure beside the fire. Keep her centred at 20x for five seconds.'],
    approach: ['Geisha', 'Lower the binoculars. Hide under the bed or inside the wardrobe in the keeper’s room.'],
    hide: ['Geisha', 'Stay concealed until the footsteps recede.'],
    forest: ['Beyond the far shore.', 'Follow the upper forest trail to the burned clearing. Search the crate beside the fire for the utility key.'],
    grid: ['Restore the town\'s power.', 'Follow the ridge trail east. Use the utility key at the substation gate.'],
    restore: ['Restore the town\'s power.', 'Reset the feeder inside the substation.'],
    complete: ['Power restored', 'The service hut just unlocked. Look inside.'],
    'feeder-danger':['The Geisha is coming','The fuse blew. Get away from the feeder and break her line of sight.'],
    signal:['A Stranger\'s Grace','Look back at the lighthouse gallery from more than 45 metres away. Use at least 4x magnification.'],
    return:['Someone was watching.','Ren knows our childhood signal. Return to the keeper’s room and check the desk.'],
    shrine:['A prayer between the lines.','Take Ren’s letter to the western shrine. Read the record beneath the guardian.'],
    moonstone:['Locate the moonstone.',game.paperScrollRead?'Lay the letter in the moonlight at the edge of the pond.':'Read the second rolled scroll beside the rock pond.'],
    'reveal-note':['Words beneath the surface.','Moonlight is drawing the hidden ink out of the paper.'],
    house:['Locate the moonstone.',`A concealed address points to ${HIDDEN_HOUSE.address}. The house is marked on your map.`],
  }[game.stage];
}
export function objectiveTarget(game){
  if(game.life)return{point:null,label:'STILLWATER'};
  const finale=finaleTarget(game);if(finale)return finale;
  const targets={
    arrival:[SPAWN,'MARINE DRIVE'],blackout:[LIGHTHOUSE,'SOUTH QUAY WATCHTOWER'],
    equip:[BINOCULAR_PICKUP,'BINOCULARS / WATCH ROOM'],scout:[LOOKOUT,'OBSERVATION GALLERY'],
    approach:[KEEPER,"KEEPER'S ROOM / COVER"],hide:[KEEPER,"KEEPER'S ROOM / COVER"],
    forest:[FIRE,'FOREST CLEARING'],grid:[GRID_GATE,'RIDGE SUBSTATION'],
    restore:[SWITCH,'MAIN FEEDER'],complete:[GRID,'FEEDER RESTORED'],
    'feeder-danger':[GRID,'FEEDER FACILITY'],signal:[LIGHTHOUSE,'DISTANT FLARES'],return:[KEEPER,"KEEPER'S ROOM"],
    shrine:[SHRINE_ENTRY,'WESTERN SHRINE'],moonstone:[null,'MOONSTONE / UNKNOWN'],
    'reveal-note':[POOL_EDGE,'SACRED BASIN'],house:[HIDDEN_HOUSE,HIDDEN_HOUSE.address],
  };
  const [point,label]=targets[game.stage];return {point,label};
}
export function sideObjective(game){
  if(game.life||game.fuseFound)return null;
  if(!game.workshopKey&&!game.mapRead)return null;
  return{title:game.workshopOpen?'Find the replacement fuse.':'Find the electrical workshop.',
    detail:game.workshopOpen?'Check the workbench.':game.mapRead?'Location marked on the survey.':'Location unknown. The key to an electrical workshop.',
    point:game.mapRead||game.workshopOpen?WORKSHOP:null,label:'ELECTRICAL WORKSHOP'};
}
export function sideObjectives(game){
  if(game.life)return [];
  const result=[],workshop=sideObjective(game);
  const entry=cases.find(c=>c.id===game.night.pin);
  if(entry)result.push(caseTarget(game,entry));
  if(workshop&&!game.powerStable)result.push(workshop);
  if(game.barrierSeen&&!game.barrierCleared&&game.stage!=='purify')result.push({
    title:'Get Rid of the Dark Magic',detail:game.holyWaterFound?'Holy water can undo the barrier at the feeder gate.':'Find a way to undo the Dark Magic seal',
    point:GRID_GATE,label:'DARK SEAL / FEEDER'});
  if(game.hasMoonstone&&!game.moonstonePlaced&&game.stage!=='lantern')result.push({
    title:'Go to the lighthouse and place the moonstone.',detail:'First cage the Geisha and restore the feeder.',
    point:LIGHTHOUSE,label:'LIGHTHOUSE / FINAL LENS'});
  return result;
}
