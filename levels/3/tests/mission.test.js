import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/core.js';
import { lamps, ticket, jetty, darkroom, overlook } from '../src/night.js';
import { journalEntry } from '../src/story-guide.js';
import { racePath, raceLimit } from '../src/kiri-race.js';
import { NavigationGrid, SpatialIndex } from '../../2/src/navigation.js';
import { GHOST_SPEED } from '../../2/src/core.js';

const world=c.createWorldData();
function tick(g,seconds,input={},w=world){
  for(let i=0;i<Math.round(seconds/.05);i++)c.updateGame(g,input,.05,w);
}
function walk(g,path){
  for(const p of path){
    let n=0;
    while(c.distance(g.player,p)>.025&&n++<2000){
      g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
      tick(g,.05,{forward:Math.min(1,c.distance(g.player,p)/.16)});
    }
    assert.ok(n<2000,`walk blocked at ${JSON.stringify(p)}; player=${JSON.stringify(g.player)}`);
  }
}
function lookout(){
  const g=c.createGame({checkpoint:'blackout'});g.place='lookout';g.climb=1;g.stage='equip';
  Object.assign(g.player,{x:c.BINOCULAR_PICKUP.x-1.3,z:c.BINOCULAR_PICKUP.z,towerY:40});
  assert.ok(c.interact(g,world));
  Object.assign(g.player,c.LOOKOUT,{towerY:40});return g;
}
function aim(g,p,y=c.heightAt(p.x,p.z)+2.4){
  g.player.yaw=Math.atan2(g.player.x-p.x,g.player.z-p.z);
  g.player.pitch=Math.atan2(y-c.playerEye(g),c.distance(g.player,p));
}
function encounter(){
  const g=lookout();c.toggleBinoculars(g);c.changeZoom(g,16);aim(g,g.enemy,c.actorFloor(g.enemy)+2.35);tick(g,5);
  assert.equal(g.stage,'approach');return g;
}
function emptyWorld(obstacles=[]){
  const w={obstacles,upperObstacles:[],upperNavigation:world.upperNavigation,bushes:[],gate:{x:590,z:590,w:3,d:.3,type:'box'},
    spatial:new SpatialIndex(obstacles),gateOpen:false};
  w.navigation=new NavigationGrid(p=>c.blocked(p,w,.82),c.BOUNDARY);return w;
}
function dryPair(g){
  Object.assign(g.player,{x:500,z:130,towerY:null});Object.assign(g.enemy,{x:500,z:100,towerY:null});
  g.place='town';g.grace=0;return g;
}

test('natural hillside roads, hairpins, public stairs and forest connect the large lake mission',()=>{
  assert.ok(c.distance(c.shorePoint(0),c.shorePoint(Math.PI))>650);
  assert.ok(c.BUILDINGS.length>150&&c.BUILDINGS.every(b=>b.floors>=2));
  assert.ok(world.trees.length>7000);
  assert.ok(world.trees.every(t=>c.distance(t,c.FIRE)>=24));
  assert.ok(world.trees.filter(t=>c.distance(t,c.FIRE)<90).length>80);
  assert.equal(c.blocked({x:0,z:0},world),true);
  for(const [a,b]of[[c.SPAWN,c.TOWER_PATH[0]],[c.FIRE,c.TOWER_PATH[0]],[c.SPAWN,c.FOREST_PATH[0]]]){
    const route=world.navigation.find(a,b);assert.ok(route.length);
    assert.ok(c.distance(route.at(-1),b)<.01);
    let last=a;for(const p of route){assert.ok(world.navigation.clear(last,p));last=p;}
  }
  for(const road of [...c.TERRACE_ROADS,...c.HILL_ROADS])for(const p of road)assert.equal(c.blocked(p,world),false);
  for(const s of c.VALLEY_STAIRS){
    const g=c.createGame();Object.assign(g.player,s.a);walk(g,s.path);
    const top=c.floorHeight(g);assert.ok(Math.abs(top-c.walkHeightAt(s.b.x,s.b.z))<.02);
    walk(g,s.path.toReversed());assert.ok(Math.abs(c.floorHeight(g)-c.walkHeightAt(s.a.x,s.a.z))<.02);
    assert.ok(top-c.floorHeight(g)>4,'stairs join distinct road elevations');
  }
  for(const a of [.4,1.4,2.4,-2.4])for(let s=40;s<170;s++){
    const p=c.shorePoint(a,s),q=c.shorePoint(a,s+1);
    assert.ok(Math.abs(c.rawHeight(p.x,p.z)-c.rawHeight(q.x,q.z))<.8,'no ring cliffs');
  }
  for(const road of c.HILL_ROADS){
    let turns=0;
    for(let i=2;i<road.length;i++){
      const a=road[i-2],b=road[i-1],p=road[i];
      turns+=Math.abs(Math.atan2((b.x-a.x)*(p.z-b.z)-(b.z-a.z)*(p.x-b.x),
        (b.x-a.x)*(p.x-b.x)+(b.z-a.z)*(p.z-b.z)));
    }
    assert.ok(turns>Math.PI*1.5,'roads include two genuine hairpin bends');
  }
  for(const [from,to]of c.MARINE_STRETCHES)for(const offset of [7,11,15]){
    const p=c.shorePoint((from+to)/2,offset);
    assert.ok(Math.abs(c.heightAt(p.x,p.z)-8)<.001,'waterfront paving is level across its width');
    assert.equal(c.blocked(p,world),false,'the waterfront leaves a clear walking strip');
  }
  for(const p of c.WATERFRONT_PROPS)assert.equal(c.blocked(p,world),true);
});

test('the market is a continuous walk from Marine Drive, with solid stalls and water beyond the quay',()=>{
  const m=c.LANTERN_MARKET,g=c.createGame();g.stage='complete';
  walk(g,[...Array.from({length:12},(_,i)=>c.shorePoint(1.82+(m.to-1.82)*(i+1)/12,10)),...m.path.toReversed()]);
  assert.ok(c.distance(g.player,m.path[0])<.03);
  for(const p of m.path)assert.ok(Math.abs(c.walkHeightAt(p.x,p.z)-m.deck)<.15);
  for(const s of m.shops){
    const t=s.counter;
    assert.ok(c.blocked(s,world)&&c.blocked(c.localPoint(s,t.x,t.z),world));
    assert.equal(c.blocked(c.localPoint(s,t.x,t.z+t.d/2+.65),world),false,'counter can be approached');
  }
  for(const p of m.boats)assert.ok(c.lakeBlocked(p));
});

test('castle stairs support the player on each visible tread, including above the gallery',()=>{
  const r=c.RIDGE_CASTLE;
  for(const stair of [r.stair,r.wallStair,r.grandStair,r.rooftopStair]){
    const {a,b,steps}=stair;
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
      assert.ok(!c.blocked({x,z},world));
      assert.ok(Math.abs(c.walkHeightAt(x,z)-(a.y+(b.y-a.y)*(i+1)/steps))<.03,`tread ${i} at ${x},${z}`);
    }
  }
});

test('the ridge road reaches both bridges, the great hall and the lake gallery on foot and back',()=>{
  const r=c.RIDGE_CASTLE,g=c.createGame();g.stage='complete';Object.assign(g.player,r.trail[0]);
  walk(g,r.trail.slice(1));
  const court=r.trail.at(-1),door={x:r.hall.x,z:r.hall.z+r.hall.d/2+1},approach={x:r.stair.a.x,z:r.stair.a.z+3};
  walk(g,[door,r.hall,door,court,approach,r.stair.a,r.stair.b,r.gallery]);
  assert.ok(Math.abs(c.floorHeight(g)-r.gallery.y)<.03);
  walk(g,[r.upperLanding,r.wallStair.a,r.wallStair.b,r.lookout]);
  assert.ok(Math.abs(c.floorHeight(g)-r.lookout.y)<.03);
  walk(g,[r.wallStair.b,r.wallStair.a,r.upperLanding,r.gallery]);
  for(const b of r.bridges){
    const x=b.a.x,z=(b.a.z+b.b.z)/2,h=c.walkHeightAt(x,z);
    assert.ok(Math.abs(h-(b.a.y+b.b.y)/2)<.05&&h>c.terrainHeight(x,z)+3,b.name);
    assert.ok(c.blocked({x:x+b.width/2-.14,z},world),'cannot step through the bridge rail');
  }
  // Walk back to courtyard, inspect Japanese Castle West Wing rooms, Main Hall -> Grand Staircase -> Gallery -> Castle Rooftop
  walk(g,[r.stair.b,r.stair.a,approach,court]);
  const samuraiRoom={x:r.x-23.5,z:r.z-10.5},meetingRoom={x:r.x-23.5,z:r.z-.75},guestRoom={x:r.x-23.5,z:r.z+8.75};
  const porch={x:r.x-17.1,z:r.z+13.8};
  walk(g,[porch]);
  for(const room of [guestRoom,meetingRoom,samuraiRoom]){
    const entry={x:r.x-17.1,z:room.z};
    walk(g,[entry,room,entry]);
  }
  walk(g,[porch,court,door,r.hall,r.grandStair.a,r.grandStair.b,r.gallery,r.rooftopStair.a,r.rooftopStair.b,{x:r.x+21.5,z:r.z-22.5},{x:r.x+8,z:r.z-22.5}]);
  assert.ok(Math.abs(c.floorHeight(g)-r.rooftopDeck.y)<.03);
  walk(g,[{x:r.x+21.5,z:r.z-22.5},r.rooftopStair.b,r.rooftopStair.a,r.gallery,r.stair.b,r.stair.a,approach,court,...r.trail.toReversed().slice(1)]);
  assert.ok(c.distance(g.player,r.trail[0])<.03);
  // Also verify Sakura Stream Bridge is walkable across the wavy stream
  const sb=r.streamBridge,sc=Math.cos(sb.yaw),ss=Math.sin(sb.yaw);
  Object.assign(g.player,{x:sb.x-ss*(sb.len/2-.3),z:sb.z-sc*(sb.len/2-.3)});
  walk(g,[{x:sb.x,z:sb.z},{x:sb.x+ss*(sb.len/2-.3),z:sb.z+sc*(sb.len/2-.3)}]);
  assert.ok(r.stream.every((p,i)=>!i||p.y<r.stream[i-1].y));
  assert.ok(c.shoreDistance(r.stream.at(-1).x,r.stream.at(-1).z)<0&&r.stream.at(-1).y<.1);
});

test('ornamental lamps cover the waterfront and every road tier without obstructing access',()=>{
  const lamps=world.streetLamps;
  for(const [prefix,count]of[['marine',c.MARINE_STRETCHES.length],['terrace',c.TERRACE_ROADS.length],['hairpin',c.HILL_ROADS.length]])
    for(let i=0;i<count;i++)assert.ok(lamps.filter(l=>l.route===`${prefix}-${i}`).length>=4,`unlit route ${prefix}-${i}`);
  for(const lamp of lamps){
    assert.ok(c.pathDistance(lamp,c.ROADS)-lamp.radius>4.5,`lamp intrudes onto asphalt: ${lamp.id}`);
    assert.ok(c.ENTRANCE_PATHS.every(a=>c.pathDistance(lamp,[a.path])>a.width/2+lamp.radius+.5),lamp.id);
    assert.ok(c.VALLEY_STAIRS.every(s=>c.pathDistance(lamp,[s.path])>s.width/2+lamp.radius+.5),lamp.id);
    assert.ok(c.blocked(lamp,world),`walk-through post: ${lamp.id}`);
    for(const x of [-.42,0,.42])for(const z of [-.42,0,.42]){
      const ground=c.terrainHeight(lamp.x+x*lamp.scale,lamp.z+z*lamp.scale);
      assert.ok(lamp.bottom<ground&&lamp.y>ground,`unsupported foundation: ${lamp.id}`);
    }
  }
  for(const path of c.ROADS)for(const p of path)
    assert.ok(Math.min(...lamps.map(l=>c.distance(p,l)))<80,'long unlit stretch of town road');
  for(const [from,to]of c.MARINE_STRETCHES)for(let a=from+.02;a<to-.02;a+=.025){
    const p=c.shorePoint(a,11);
    assert.equal(c.blocked(p,world),false,'lamp blocks the promenade walking strip');
  }
});

test('unbuilt road sections have widely spaced lamps while town blocks and Marine Drive stay lit',()=>{
  const sparse=world.streetLamps.filter(l=>l.route==='terrace-2'&&
    Math.atan2(l.z/c.LAKE_STRETCH,l.x)>-2.05&&Math.atan2(l.z/c.LAKE_STRETCH,l.x)<-1.55);
  assert.ok(sparse.length>=2&&sparse.length<=4,'the empty north ridge is not lit like a dense shopping street');
  for(let i=1;i<sparse.length;i++)assert.ok(c.distance(sparse[i-1],sparse[i])>65,'sparse ridge lamps are too close');
  const urban=world.streetLamps.filter(l=>l.kind==='street'&&
    c.BUILDINGS.filter(b=>c.distance(b,l)<45&&Math.abs(b.groundY-c.heightAt(l.x,l.z))<9).length>=3);
  assert.ok(urban.some(a=>urban.some(b=>a!==b&&a.route===b.route&&c.distance(a,b)<35)),'built-up streets keep closer lighting');
  for(let i=0;i<c.MARINE_STRETCHES.length;i++){
    const lamps=world.streetLamps.filter(l=>l.route===`marine-${i}`);
    for(let j=1;j<lamps.length;j++)assert.ok(c.distance(lamps[j-1],lamps[j])<20,'the promenade rhythm is unchanged');
  }
  assert.ok(world.streetLamps.some(l=>c.distance(l,c.GRID_APPROACH[0])<20),'the feeder stair entrance remains lit');
});

test('square tower stairs are freely walked both ways without E or forced camera turns',()=>{
  const g=c.createGame();Object.assign(g.player,c.TOWER_ENTRY);
  assert.equal(c.interaction(g,world),null);
  walk(g,[...c.TOWER_PATH,...c.CORRIDOR_PATH]);
  assert.equal(g.place,'lookout');assert.equal(g.stage,'equip');
  assert.ok(c.playerEye(g)>c.heightAt(c.LIGHTHOUSE.x,c.LIGHTHOUSE.z)+41);
  g.player.yaw=.75;tick(g,.1);assert.equal(g.player.yaw,.75);
  walk(g,[...c.CORRIDOR_PATH.toReversed(),...c.TOWER_PATH.toReversed(),c.TOWER_ENTRY]);
  assert.equal(g.place,'town');assert.equal(g.player.towerY,null);
  for(const p of c.TOWER_PATH)assert.ok(Math.abs(p.x-c.LIGHTHOUSE.x)>=9||Math.abs(p.z-c.LIGHTHOUSE.z)>=10);
});

test('every unobstructed furniture side allows hiding, optics and returning to the chosen entry',()=>{
  for(const spot of world.hides)for(const entry of spot.entries){
    const g=c.createGame({checkpoint:'forest'});
    Object.assign(g.player,entry,{towerY:spot.towerY});g.place=spot.towerY!=null?'lookout':'town';
    assert.equal(spot.towerY!=null?c.upperBlocked(entry,world):c.blocked(entry,world),false,spot.id);
    g.flashlight=g.binoculars=true;
    assert.equal(c.interaction(g,world)?.type,'hide',spot.id);
    assert.ok(c.interact(g,world));tick(g,.1,{forward:1,sprint:true});
    assert.equal(g.hidden,true);assert.equal(g.flashlight,false);assert.equal(g.binoculars,true);
    assert.equal(c.ghostCanSee(g,world),false);assert.equal(c.toggleBinoculars(g),true);
    assert.equal(g.binoculars,false);assert.equal(c.toggleBinoculars(g),true);
    assert.ok(c.leaveHide(g,world),spot.id);assert.ok(c.distance(g.player,entry)<.001);
  }
  const spot=world.hides.find(h=>h.id==='watch-room-bed'),g=c.createGame();
  Object.assign(g.player,spot.entry);assert.equal(c.hideIn(g,spot),false);
  assert.equal(spot.entries.length,3);
  assert.equal(world.hides.find(h=>h.id==='watch-room-wardrobe').entries.length,3);
});

test('the gallery leads through a doorway into a separate room, never through its walls',()=>{
  const g=lookout(),bed=world.hides.find(h=>h.id==='watch-room-bed');
  assert.equal(c.upperBlocked({x:c.LIGHTHOUSE.x-4,z:c.LIGHTHOUSE.z-5},world),true);
  assert.equal(c.upperBlocked({x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-5},world),false);
  walk(g,[{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-7},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+4.3},bed.entry]);
  assert.ok(c.hideIn(g,bed));assert.ok(c.leaveHide(g,world));
  Object.assign(g.player,{x:bed.hidden.x,z:bed.hidden.z+6});
  assert.equal(c.hideIn(g,bed),false);
});

test('open urban interiors are flat and all ground-floor hiding entries are reachable',()=>{
  const nav=new NavigationGrid(p=>c.blocked(p,world,.34),c.BOUNDARY);
  for(const b of c.BUILDINGS.filter(b=>b.open)){
    const y=c.heightAt(b.x,b.z);
    for(const x of [-b.w*.4,0,b.w*.4])for(const z of [-b.d*.4,0,b.d*.4]){
      const p=c.localPoint(b,x,z);assert.ok(Math.abs(c.heightAt(p.x,p.z)-y)<.001,b.id);
      for(const vx of [Math.floor(p.x/2)*2,Math.ceil(p.x/2)*2])for(const vz of [Math.floor(p.z/2)*2,Math.ceil(p.z/2)*2])
        assert.ok(Math.abs(c.heightAt(vx,vz)-y)<.001,b.id);
    }
    const door=c.localPoint(b,0,b.d/2+2);
    for(const h of world.hides.filter(h=>h.building===b.id))for(const entry of h.entries){
      const route=nav.find(door,entry);assert.ok(route.length&&c.distance(route.at(-1),entry)<.01,h.id);
    }
  }
});

test('every accessible house has a graded, walkable street-to-door connection and furnished hiding routes',()=>{
  assert.equal(c.HOUSE_ACCESS.length,c.BUILDINGS.filter(b=>b.open).length);
  const nav=new NavigationGrid(p=>c.blocked(p,world,.34),c.BOUNDARY);
  for(const access of c.HOUSE_ACCESS){
    const b=c.BUILDINGS.find(b=>b.id===access.building),g=c.createGame();
    assert.ok(c.pathDistance(access.path[0],c.ROADS)<.01,access.id);
    assert.ok(access.path.every(p=>Math.abs(p.x-access.path[0].x)<.001)||
      access.path.every(p=>Math.abs(p.z-access.path[0].z)<.001),'house stairs run straight into the doorway');
    Object.assign(g.player,access.path[0]);walk(g,access.path);
    assert.ok(c.distance(g.player,c.localPoint(b,0,b.d/2-.6))<.03,access.id);
    for(let i=1;i<access.path.length;i++){
      const a=access.path[i-1],end=access.path[i],n=Math.ceil(c.distance(a,end)/.1);
      let y=c.heightAt(a.x,a.z);
      for(let j=1;j<=n;j++){
        const x=a.x+(end.x-a.x)*j/n,z=a.z+(end.z-a.z)*j/n,next=c.heightAt(x,z);
        assert.ok(Math.abs(next-y)<.15,`${access.id} has an abrupt entrance step at ${x},${z}: ${next-y}`);y=next;
      }
    }
    const items=world.interiors.filter(item=>item.building===b);
    for(const kind of ['desk','table','couch','mirror','kitchen','fridge','lamp','portrait'])
      assert.ok(items.some(item=>item.kind===kind),`${b.id}: ${kind}`);
    for(const h of world.hides.filter(h=>h.building===b.id)){
      assert.ok(h.entries.length>=2,h.id);
      if(h.type==='bed')assert.equal(h.entries.length,4,h.id);
      for(const entry of h.entries){
        const route=nav.find(g.player,entry);
        assert.ok(route.length&&c.distance(route.at(-1),entry)<.01,h.id);
      }
    }
  }
  assert.ok(new Set(world.interiors.filter(item=>item.kind==='couch').map(item=>`${item.turn}/${item.palette}`)).size>=4);
});

test('the watchtower stays off both streets and its front approach joins the exterior staircase',()=>{
  const w={...world,cars:[]};
  for(const road of c.TERRACE_ROADS)for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i],len=c.distance(a,b);
    if(c.distance(a,c.LIGHTHOUSE)>60)continue;
    for(let d=0;d<len;d+=.5)for(const side of [-4,0,4]){
      const p={x:a.x+(b.x-a.x)*d/len+(b.z-a.z)*side/len,z:a.z+(b.z-a.z)*d/len-(b.x-a.x)*side/len};
      assert.equal(c.blocked(p,w),false,`tower blocks the street at ${JSON.stringify(p)}`);
      assert.equal(c.towerSurface(p,0),null,'tower stairs must not enter the traffic lanes');
    }
  }
  const g=c.createGame();Object.assign(g.player,c.TOWER_APPROACH[0]);
  walk(g,[...c.TOWER_APPROACH,...c.TOWER_PATH,...c.CORRIDOR_PATH]);
  assert.equal(g.stage,'equip');assert.equal(g.place,'lookout');
  assert.ok(c.TOWER_ENTRY.z<c.LIGHTHOUSE.z);
  assert.ok(c.TOWER_APPROACH.every(p=>Math.abs(p.x-c.TOWER_ENTRY.x)<.001),'the tower approach is straight');
});

test('public staircase bends have level landings joining both flight ends',()=>{
  let count=0;
  for(const landing of c.VALLEY_LANDINGS){
    if(!landing.outline.every(p=>c.roadGrade(p.x,p.z).distance>7.5))continue;
    for(const p of [landing,landing.entry,landing.exit,...landing.outline]){
      assert.ok(Math.abs(c.heightAt(p.x,p.z)-landing.y)<.01,`${landing.id} is not level`);
      assert.equal(c.blocked(p,world),false,landing.id);
    }
    count++;
  }
  assert.ok(count>=20);
});

test('stair treads support standing and crouched players instead of burying them in the hillside',()=>{
  const g=c.createGame({checkpoint:'blackout'});
  for(const t of c.STAIR_TREADS)for(const side of [-.35,0,.35]){
    Object.assign(g.player,{x:t.x+t.dz*t.width*side,z:t.z-t.dx*t.width*side,crouching:true});
    assert.ok(c.floorHeight(g)>=t.y-.001,`${t.id}: player below the rendered tread`);
    assert.ok(c.playerEye(g)>=t.y+.949,`${t.id}: crouched view inside the stair`);
    assert.ok(c.terrainHeight(g.player.x,g.player.z)<=t.y+.001,`${t.id}: terrain covers the tread`);
  }
  for(const f of c.VALLEY_FLIGHTS)
    assert.ok(Math.abs(f.b.y-f.a.y)/c.distance(f.a,f.b)<.65,'public flights have a consistent climb, not a cliff at the road');
});

test('the forest feeder is off the town roads, level with the clearing and reached through its gate',()=>{
  assert.ok(c.distance(c.GRID,c.FIRE)>=200&&c.distance(c.GRID,c.FIRE)<=300);
  assert.ok(c.shoreDistance(c.GRID.x,c.GRID.z)>173);
  assert.ok(Math.abs(c.heightAt(c.GRID.x,c.GRID.z)-c.heightAt(c.FIRE.x,c.FIRE.z))<.01);
  for(const x of [-c.GRID.w/2,0,c.GRID.w/2])for(const z of [-c.GRID.d/2,0,c.GRID.d/2])
    assert.ok(c.pathDistance({x:c.GRID.x+x,z:c.GRID.z+z},c.ROADS)>25);
  const g=c.createGame({checkpoint:'forest'});g.ghostActive=false;
  Object.assign(g.player,c.FIRE);
  walk(g,[...c.GRID_ROAD.slice(1,-1),{x:c.GRID_GATE.x,z:c.GRID_GATE.z+2}]);
  assert.equal(c.interaction(g,world)?.type,'gate');assert.equal(g.gateOpen,false);
});

test('feeder stairs join the upper road to the locked front gate with level supported landings',()=>{
  const path=c.GRID_APPROACH,access=c.ENTRANCE_PATHS.find(a=>a.id==='feeder-road-approach');
  assert.equal(access.path,path);
  assert.ok(c.pathDistance(path[0],[c.TERRACE_ROADS[2]])<.001);
  assert.ok(c.distance(path.at(-1),c.GRID_GATE)<.001);
  for(let i=1;i<path.length;i++)assert.ok(Math.abs(path[i].y-path[i-1].y)/c.distance(path[i],path[i-1])<.62);
  const landings=c.STAIR_TREADS.filter(t=>t.id===access.id&&t.landing);
  const treads=c.STAIR_TREADS.filter(t=>t.id===access.id);
  for(let i=1;i<treads.length;i++)assert.ok(Math.abs(treads[i].y-treads[i-1].y)<.4,'a landing creates an oversized step');
  assert.equal(landings.length,4);
  for(const t of landings)for(const d of [-.6,0,.6])
    assert.ok(Math.abs(c.walkHeightAt(t.x+t.dx*d,t.z+t.dz*d)-t.y)<.001,'resting landing is not level');
  const g=c.createGame({checkpoint:'forest'});g.ghostActive=false;
  const outside={x:c.GRID_GATE.x,z:c.GRID_GATE.z+2};
  Object.assign(g.player,path[0]);walk(g,[...path.slice(1,-1),outside]);
  assert.equal(c.interaction(g,world)?.type,'gate');
  c.interact(g,world);assert.equal(g.gateOpen,false,'road access must not bypass the missing key');
  walk(g,path.slice(0,-1).toReversed());
  g.key=true;g.stage='grid';walk(g,[...path.slice(1,-1),outside]);
  assert.ok(c.interact(g,world));assert.equal(g.gateOpen,true);
  walk(g,[c.GRID_GATE,{x:c.GRID_GATE.x,z:c.GRID_GATE.z-2},{x:c.SWITCH.x,z:c.SWITCH.z+2}]);
  assert.equal(c.interaction(g,world)?.type,'power');
});

test('waterfront arrival has power, then loses it once and directs the unequipped player to the tower',()=>{
  const g=c.createGame();
  assert.equal(g.stage,'arrival');assert.equal(g.power,true);
  assert.ok(Math.abs(c.shoreDistance(g.player.x,g.player.z)-11)<.01);
  assert.equal(c.toggleBinoculars(g),false);assert.equal(g.binoculars,false);
  tick(g,c.BLACKOUT_DELAY-.1);assert.equal(g.power,true);assert.equal(g.phase,'playing');
  tick(g,.15);assert.equal(g.stage,'blackout');assert.equal(g.power,false);
  assert.equal(c.objectiveTarget(g).point,c.LIGHTHOUSE);
  assert.match(c.objectiveTarget(g).label,/WATCHTOWER/);
  tick(g,20);assert.equal(g.phase,'playing');assert.equal(g.events.filter(e=>e.type==='blackout').length,1);
  assert.equal(c.createGame(c.saveGame(g)).stage,'blackout');
});

test('field glasses must be picked up inside the upstairs room before they can be used',()=>{
  const g=c.createGame({checkpoint:'blackout'}),p={x:c.BINOCULAR_PICKUP.x-1.3,z:c.BINOCULAR_PICKUP.z};
  Object.assign(g.player,p);
  assert.notEqual(c.interaction(g,world)?.type,'binocular-pickup');assert.equal(c.toggleBinoculars(g),false);
  Object.assign(g.player,{towerY:40});g.place='lookout';g.stage='equip';
  assert.equal(c.upperBlocked(g.player,world),false);
  assert.equal(c.interaction(g,world)?.type,'binocular-pickup');
  assert.ok(c.interact(g,world));assert.equal(g.hasBinoculars,true);assert.equal(g.stage,'scout');
  assert.notEqual(c.interaction(g,world)?.type,'binocular-pickup');
  assert.ok(c.toggleBinoculars(g));
  for(const checkpoint of ['forest','grid','restore'])assert.equal(c.createGame({checkpoint}).hasBinoculars,true);
});

test('the 20x ghost sighting requires five uninterrupted seconds and fires one one-second tower strobe',()=>{
  const g=lookout(),point=g.enemy,pointY=c.actorFloor(point)+2.35;
  aim(g,point,pointY);tick(g,6);assert.equal(g.stage,'scout');
  c.toggleBinoculars(g);c.changeZoom(g,15);tick(g,6);assert.equal(g.stage,'scout');
  c.changeZoom(g,1);tick(g,3);assert.ok(g.clueFocus>2.9);
  g.player.yaw+=.15;tick(g,.05);assert.equal(g.clueFocus,0);
  aim(g,point,pointY);tick(g,4.9);assert.equal(g.stage,'scout');tick(g,.1);
  assert.equal(g.stage,'approach');assert.equal(g.flashlight,false);assert.equal(g.binoculars,true);
  assert.equal(g.enemy.mode,'rush');assert.equal(c.strobeActive(g),true);assert.equal(g.power,false);
  assert.equal(g.events.filter(e=>e.type==='revealed').length,1);
  tick(g,.85);assert.equal(c.strobeActive(g),true);
  tick(g,.2);assert.equal(c.strobeActive(g),false);
  assert.equal(g.events.filter(e=>e.type==='revealed').length,1);
  assert.deepEqual(c.saveGame(g),{version:1,checkpoint:'blackout'});
});

test('the first rush physically reaches the keeper room in twelve seconds, searches for thirty, then walks down',()=>{
  const g=encounter(),bed=world.hides.find(h=>h.id==='watch-room-bed');
  Object.assign(g.player,bed.entry);assert.ok(c.hideIn(g,bed));
  let seconds=0,last={...g.enemy},climbing=false;
  while(g.encounter==='approach'&&seconds<12.5){
    tick(g,.05);seconds+=.05;
    assert.equal(c.lakeBlocked(g.enemy),false);
    if(g.enemy.towerY!=null||last.towerY!=null)
      assert.ok(Math.hypot(c.distance(g.enemy,last),c.actorFloor(g.enemy)-c.actorFloor(last))
        <=Math.max(last.speed,g.enemy.speed)*.05+.2,'tower motion stays within the actual movement budget');
    climbing ||= g.enemy.towerY>0&&g.enemy.towerY<39;
    last={...g.enemy};
  }
  assert.ok(seconds>=11.5&&seconds<=12.5,`initial arrival took ${seconds.toFixed(2)} seconds`);
  assert.ok(climbing);assert.equal(g.encounter,'search');assert.equal(g.enemy.towerY,40);
  tick(g,29.8);assert.equal(g.encounter,'search');assert.equal(g.phase,'playing');
  assert.deepEqual(g.events.map(e=>e.type).filter(type=>type.startsWith('watch-room-')),['watch-room-hum','watch-room-whisper']);
  tick(g,.25);assert.equal(g.encounter,'done');assert.equal(g.checkpoint,'forest');
  assert.equal(g.stage,'forest');
  assert.equal(c.objectiveTarget(g).point,c.FIRE);
  assert.equal(c.createGame(c.saveGame(g)).stage,'forest');
  tick(g,90);assert.equal(g.enemy.towerY,null);assert.equal(g.phase,'playing');
  assert.ok(c.leaveHide(g,world));
});

function useAt(g,point,id){
  Object.assign(g.player,{x:point.x,z:point.z});
  assert.equal(c.interaction(g,world)?.id,id);
  assert.ok(c.interact(g,world));
}

test('older detour saves go straight to the clearing without losing independent investigations',()=>{
  for(const chapter of ['dead-air','roll-call','paper-crane','postmark','archive']){
    const g=c.createGame({version:1,checkpoint:'forest',night:{chapter,pin:'relay',done:['porter','gates']}});
    assert.equal(g.stage,'forest');assert.equal(g.night.pin,null);
    assert.deepEqual(g.night.done,['porter']);
    Object.assign(g.player,c.KEY);assert.equal(c.interaction(g,world).type,'key');
    c.interact(g,world);assert.equal(c.objectiveTarget(g).point,c.GRID_GATE);
  }
});

test('the journal gives context at each checkpoint without revealing the letter too soon',()=>{
  const g=c.createGame();
  for(const stage of c.STAGES){
    g.stage=stage;
    assert.ok(journalEntry(g,false).story,stage);
    if(['arrival','blackout','forest','grid'].includes(stage))assert.doesNotMatch(journalEntry(g,false).story,/Mio|forty-one/);
  }
});

test('the photographer catches a staring player; dodge her shutter and look back to expose the negative',()=>{
  let g=c.createGame({checkpoint:'forest'});
  useAt(g,darkroom,'negative');g=c.createGame(c.saveGame(g));
  assert.equal(c.sideObjectives(g)[0].point,overlook);
  Object.assign(g.player,overlook);aim(g,jetty,c.walkHeightAt(jetty.x,jetty.z)+1.7);
  c.toggleBinoculars(g);tick(g,2.5);
  assert.equal(g.binoculars,false);assert.deepEqual(g.night.done,[]);
  c.toggleBinoculars(g);tick(g,1);assert.equal(g.night.shutter,'glint');
  c.toggleBinoculars(g);tick(g,1.5);assert.equal(g.night.shutter,'open');
  c.toggleBinoculars(g);tick(g,.1);
  assert.deepEqual(g.night.done,['negative']);
});

test('Kiri courier countdown, ordered gates, missed deadline and replay use the driven car',()=>{
  const g=c.createGame(),car=g.cars.find(car=>car.id==='kiri-car');
  Object.assign(car,racePath[0]);Object.assign(g.player,c.carPoint(car,-1.85,0));
  assert.ok(c.enterCar(g,car,world));
  assert.equal(c.interaction(g,world).type,'car-exit');
  g.night.pin='race';
  assert.equal(c.interaction(g,world).id,'race');c.interact(g,world);
  tick(g,2.9,{forward:1});assert.equal(g.driven,0);
  tick(g,.2);assert.equal(g.night.race.gate,1);
  g.elapsed+=raceLimit;tick(g,.05);assert.equal(g.night.race,null);
  assert.equal(g.night.best,null);
  assert.ok(c.interact(g,world));tick(g,3);
  let segment=1;
  for(let frame=0;frame<raceLimit*20&&g.night.race;frame++){
    while(segment<racePath.length-1&&c.segmentProgress(car,racePath[segment-1],racePath[segment])>.99)segment++;
    const next=racePath[segment],after=racePath[segment+1],d=c.distance(car,next);
    const lead=after?Math.max(0,8-d)/c.distance(next,after):0;
    const target=lead?{x:next.x+(after.x-next.x)*lead,z:next.z+(after.z-next.z)*lead}:next;
    const delta=Math.atan2(car.x-target.x,car.z-target.z)-car.yaw;
    const steer=c.clamp(Math.atan2(Math.sin(delta),Math.cos(delta))*2,-1,1);
    const speed=d<23?8:20;
    c.updateGame(g,{forward:speed/car.model.topSpeed,brake:car.speed>speed+1,
      left:Math.max(0,steer),right:Math.max(0,-steer)},.05,world);
  }
  assert.deepEqual(g.night.done,['race'],`segment ${segment} at ${car.x}, ${car.z}`);
  assert.ok(g.driven>650&&g.night.best>0&&g.night.best<raceLimit);
  const resumed=c.createGame(c.saveGame(g));
  assert.equal(resumed.night.best,g.night.best);assert.equal(resumed.night.race,null);
});

test('the castle pattern persists independently of the main story',()=>{
  let g=c.createGame({checkpoint:'forest'});g.ghostActive=false;
  useAt(g,lamps[0],'lamps');
  g=c.createGame(c.saveGame(g));
  assert.equal(g.night.pin,'lamps');
  useAt(g,lamps[2],'lamps');useAt(g,lamps[4],'lamps');
  assert.equal(g.night.pin,null);
  g=c.createGame(c.saveGame(g));
  assert.equal(g.stage,'forest');assert.deepEqual(g.night.done,['lamps']);
});

test('the porter freezes under observation; his ticket shortens the radio cooldown',()=>{
  const g=c.createGame({checkpoint:'forest'});g.player.yaw=-Math.PI/2;
  useAt(g,ticket,'porter');const start=g.night.porter.x;
  tick(g,1);assert.equal(g.night.porter.x,start);
  g.player.yaw=0;tick(g,5.2);
  g.player.yaw=-Math.PI/2;useAt(g,ticket,'porter');
  assert.equal(g.night.porter,null);
  assert.ok(c.windRadio(g));assert.equal(g.radioReady-g.elapsed,15);
});

test('patrols notice a torch behind them, hear sprinting, and lose quiet crouched players',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld();
  assert.ok(c.ghostCanSee(g,w));
  g.player.crouching=true;assert.equal(c.ghostCanSee(g,w),false);
  g.player.crouching=false;g.enemy.heading=-Math.PI/2;
  assert.equal(c.ghostCanSee(g,w),false);
  g.flashlight=true;assert.ok(c.ghostCanSee(g,w));g.flashlight=false;
  g.enemy.target={x:500,z:80,towerY:null};
  tick(g,.05,{forward:1,crouch:true},w);assert.equal(g.noise,0);assert.equal(g.enemy.mode,'roam');
  tick(g,.05,{forward:1,sprint:true},w);
  assert.equal(g.enemy.mode,'investigate');assert.ok(g.events.some(e=>e.type==='heard'));
  assert.equal(g.enemy.heard.z,g.player.z);
});

test('the delayed radio draws a search to its original position, not the player',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld();
  g.enemy.target={x:500,z:160,towerY:null};
  assert.ok(c.windRadio(g));assert.equal(c.windRadio(g),false);
  g.player.z=190;tick(g,3.95,{},w);
  assert.equal(g.enemy.mode,'roam');
  tick(g,.1,{},w);
  assert.equal(g.radio,null);assert.equal(g.enemy.mode,'investigate');
  tick(g,1,{},w);assert.equal(g.enemy.mode,'search');
  assert.deepEqual(g.enemy.searchCenter,{x:500,z:130,towerY:null});
  assert.equal(g.events.filter(e=>e.type==='radio-ring').length,1);
});

test('remaining exposed upstairs is caught by actual approach, not a timer',()=>{
  const g=encounter();tick(g,11.4);assert.equal(g.phase,'playing');tick(g,1.1);
  assert.equal(g.phase,'dead');assert.equal(g.checkpoint,'blackout');
  assert.ok(g.elapsed-g.revealAt>=11.5&&g.elapsed-g.revealAt<=12.5);
  assert.ok(Math.hypot(c.distance(g.enemy,g.player),c.actorFloor(g.enemy)-c.floorHeight(g))<1.9);
});

test('the fast opening leaves time to walk into cover and keeps the same arrival window at different frame rates',()=>{
  const bed=world.hides.find(h=>h.id==='watch-room-bed');
  for(const dt of [1/30,1/60,1/120]){
    const g=encounter();c.toggleBinoculars(g);
    walk(g,[{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z-3},bed.entry]);
    assert.equal(g.phase,'playing');assert.ok(c.hideIn(g,bed));
    while(g.encounter==='approach'&&g.elapsed-g.revealAt<12.5)c.updateGame(g,{},dt,world);
    assert.equal(g.encounter,'search');assert.equal(g.phase,'playing');
    assert.ok(g.searchStarted-g.revealAt>=11.5&&g.searchStarted-g.revealAt<=12.5,`arrival at timestep ${dt}`);
    c.updateGame(g,{},dt,world);
    assert.equal(g.enemy.speed,c.SPEED.search,'the supernatural opening speed must end with the approach');
  }
});

test('solid watch-room floor blocks sight between storeys',()=>{
  const g=lookout();g.ghostActive=true;
  Object.assign(g.enemy,{x:g.player.x,z:g.player.z,towerY:0});
  assert.equal(c.ghostCanSee(g,world),false);
  g.enemy.towerY=40;g.enemy.x+=3;
  assert.equal(c.ghostCanSee(g,world),true);
});

test('sighting interrupts the initial rush and losing sight searches the last known place',()=>{
  const g=dryPair(encounter()),w=emptyWorld();g.enemy.route=[];g.enemy.replan=0;
  tick(g,.05,{},w);assert.equal(g.enemy.mode,'chase');
  assert.deepEqual(g.enemy.lastSeen,{x:500,z:130,towerY:null});
  g.hiding={id:'cover',type:'bed',entry:{x:500,z:130}};
  tick(g,.5,{},w);assert.equal(g.encounter,'search');assert.ok(g.searchRemaining>29);
  tick(g,30,{},w);assert.equal(g.encounter,'done');assert.equal(g.phase,'playing');
});

test('normal pursuit sees stationary players at fifty metres, then searches within ten metres for thirty seconds',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld();
  assert.equal(c.ghostCanSee(g,w),true);
  g.player.z=151;assert.equal(c.ghostCanSee(g,w),false);g.player.z=130;
  tick(g,.75,{},w);assert.equal(g.enemy.mode,'chase');
  const seen={...g.enemy.lastSeen};g.hiding={id:'cover',type:'wardrobe',entry:{x:510,z:140}};
  Object.assign(g.player,{x:510,z:140});tick(g,.5,{},w);
  assert.equal(g.enemy.mode,'search');assert.deepEqual(g.enemy.searchCenter,seen);
  assert.ok(c.distance(g.enemy.target,seen)<=10.001);
  tick(g,28,{},w);assert.equal(g.enemy.mode,'search');assert.deepEqual(g.enemy.lastSeen,seen);
  tick(g,2.1,{},w);assert.equal(g.enemy.mode,'roam');
});

test('walls and trees block sight; exposed torch defeats crouched foliage concealment',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),y=c.heightAt(500,115);
  for(const o of [{x:500,z:115,w:5,d:1,type:'box',height:6,y,kind:'wall'},
    {x:500,z:115,radius:.8,type:'circle',height:20,y,kind:'tree'}])assert.equal(c.ghostCanSee(g,emptyWorld([o])),false);
  const w=emptyWorld();w.bushes=[{x:500,z:130,radius:2}];tick(g,.05,{crouch:true},w);
  assert.equal(g.hidden,true);g.flashlight=true;tick(g,.05,{crouch:true},w);
  assert.equal(g.hidden,false);assert.equal(c.ghostCanSee(g,w),true);
  const raised=emptyWorld([{x:500,z:115,w:5,d:1,type:'box',height:6,y:y+30,kind:'wall'}]);
  assert.equal(c.ghostCanSee(g,raised),true,'upper furniture must not obstruct lower sightlines');
});

test('later rush interrupts on fresh sight; patrols follow streets instead of cutting through water',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld();
  Object.assign(g.enemy,{mode:'rush',target:{x:530,z:180},timer:30});
  tick(g,.05,{},w);assert.equal(g.enemy.mode,'chase');
  const patrol=c.createGame({checkpoint:'grid'});patrol.grace=1000;
  const tiers=new Set();let last={...patrol.enemy};
  for(let i=0;i<900;i++){
    tick(patrol,.5);assert.ok(c.pathDistance(patrol.enemy,c.ROADS)<5);
    assert.ok(c.distance(patrol.enemy,last)<3.1,'patrol never teleports between elevations');last={...patrol.enemy};
    c.TERRACE_ROADS.forEach((road,tier)=>{if(c.pathDistance(patrol.enemy,[road])<4)tiers.add(tier);});
  }
  assert.deepEqual([...tiers].sort(),[0,1,2]);
});

test('binocular sightings record only visible positions',()=>{
  const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld();
  Object.assign(g.player,c.RING_ROAD[0]);Object.assign(g.enemy,c.RING_ROAD[8]);
  g.grace=100;g.binoculars=true;aim(g,g.enemy,c.actorFloor(g.enemy)+2.3);
  assert.ok(c.distance(g.player,g.enemy)>50);
  tick(g,.05,{},w);assert.ok(g.survey);const last={...g.survey};
  g.player.yaw+=1;tick(g,1,{},w);assert.deepEqual(g.survey,last);
  const midpoint={x:(g.player.x+g.enemy.x)/2,z:(g.player.z+g.enemy.z)/2};
  const covered=emptyWorld([{...midpoint,w:15,d:1,height:30,y:c.heightAt(midpoint.x,midpoint.z),kind:'wall',type:'box'}]);
  aim(g,g.enemy,c.actorFloor(g.enemy)+2.3);tick(g,.1,{},covered);assert.deepEqual(g.survey,last);
});

test('optics remain usable on stairs, during pursuit and throughout the first search',()=>{
  for(const [encounter,place,towerY]of[['approach','stairs',12],['search','lookout',40],['done','town',null]]){
    const g=c.createGame({checkpoint:'forest'});
    g.encounter=encounter;g.place=place;g.player.towerY=towerY;g.enemy.mode='chase';
    assert.ok(c.toggleBinoculars(g));c.changeZoom(g,3);assert.equal(g.zoom,7);
    assert.ok(c.toggleBinoculars(g));assert.equal(g.binoculars,false);
  }
});

test('key, gate and feeder enforce mission order and restore the town',()=>{
  const g=c.createGame();Object.assign(g.player,c.KEY);assert.equal(c.interaction(g,world),null);
  Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});assert.equal(c.interaction(g,world),null);
  Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+2});c.interact(g,world);
  assert.equal(g.gateOpen,false);assert.equal(c.blocked(c.GRID_GATE,world),true);
  g.stage=g.checkpoint='forest';Object.assign(g.player,c.KEY);c.interact(g,world);
  assert.equal(g.key,true);assert.equal(g.checkpoint,'grid');
  Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+2});c.interact(g,world);tick(g,.05);
  assert.equal(g.stage,'restore');assert.equal(c.blocked(c.GRID_GATE,world),false);
  const approach={x:c.SWITCH.x,z:c.SWITCH.z+1.5},route=world.navigation.find(g.player,approach);
  assert.ok(c.distance(route.at(-1),approach)<.01);Object.assign(g.player,approach);c.interact(g,world);
  assert.equal(g.power,true);assert.equal(g.ghostActive,false);
  tick(g,9.95);assert.equal(g.phase,'playing');assert.equal(g.power,true);
  tick(g,.05);assert.equal(g.power,false);assert.equal(g.stage,'feeder-danger');assert.equal(g.phase,'playing');
  assert.equal(g.events.filter(e=>e.type==='fuse-failed').length,1);
  tick(c.createGame(),.05);assert.equal(c.blocked(c.GRID_GATE,world),true);
});

function continued(story={},checkpoint='rescue'){
  return c.createGame({version:2,checkpoint,story});
}
test('fuse failure moves the ghost near the feeder once, then rescues the player before the physical rush catches them',()=>{
  const openingSpeed=encounter().openingRushSpeed;
  const g=c.createGame({checkpoint:'restore'});
  Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});
  Object.assign(g.enemy,c.RING_ROAD[42],{towerY:null});
  tick(g,.05);assert.ok(c.interact(g,world));tick(g,9.95);assert.equal(g.power,true);
  const distant={...g.enemy};assert.ok(c.distance(distant,c.GRID)>100);
  tick(g,.05);assert.equal(g.power,false);
  assert.equal(g.enemy.speed,openingSpeed);
  assert.ok(c.distance(g.enemy,c.GRID_GATE)<40);assert.ok(c.distance(distant,g.enemy)>60);
  let steps=0;
  while(!g.rescued&&steps++<600){
    const before={...g.enemy};tick(g,.05);
    assert.ok(c.distance(before,g.enemy)<=openingSpeed*.05+.001,'only the scripted arrival may reposition the ghost');
    assert.equal(g.phase,'playing');
  }
  assert.ok(g.rescued,'the ghost must reach the accessible facility');
  const near=Math.hypot(c.distance(g.enemy,g.player),c.actorFloor(g.enemy)-c.floorHeight(g));
  assert.ok(near>1.9&&near<=6.5,`rescue distance ${near}`);
  assert.equal(g.rescueFlare.state,'burning');
  assert.equal(g.enemy.target.towerY,null,'the rescue target must be on the road, not the gallery');
  assert.equal(c.distance(g.rescueFlare,c.RESCUE_FLARE),0);
  assert.equal(g.rescueFlare.y,c.walkHeightAt(c.RESCUE_FLARE.x,c.RESCUE_FLARE.z)+.16);
  assert.ok(c.pathDistance(c.RESCUE_FLARE,[c.RING_ROAD])<.1,'fireworks launch from the road in front of the lighthouse');
  assert.equal(c.blocked(c.RESCUE_FLARE,world,.8),false);
  steps=0;
  while(g.rescueLeaving&&steps++<1200){
    const before={...g.enemy};tick(g,.05);
    assert.equal(g.enemy.speed,openingSpeed,'the rescue fireworks retain the opening rush speed');
    assert.ok(c.distance(before,g.enemy)<=openingSpeed*.05+.001,'the road approach must remain physical');
    assert.equal(g.enemy.towerY,null,'the ghost must not climb the lighthouse for these fireworks');
    assert.equal(g.enemy.stairTravel,null);
  }
  assert.ok(steps<1200,'the ghost must reach the launch point without falling back to the rescue timeout');
  assert.ok(c.distance(g.enemy,c.RESCUE_FLARE)<2);
  assert.equal(g.enemy.mode,'search');assert.equal(g.enemy.searchCenter.towerY,null);
  tick(g,20);assert.equal(g.enemy.mode,'search');assert.equal(g.enemy.towerY,null);
  assert.ok(c.distance(g.enemy,c.RESCUE_FLARE)<12);
  assert.equal(g.phase,'playing');assert.equal(g.events.filter(e=>e.type==='flare-rescue').length,1);
  assert.equal(g.events.some(e=>e.type==='win'),false);
});

test('resetting the feeder unlocks the hut before the blackout, and its open door and key survive checkpoints',()=>{
  const g=c.createGame({checkpoint:'restore'});g.ghostActive=false;
  const door={x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+c.FEEDER_HUT.d/2};
  tick(g,.05);assert.equal(c.blocked(door,world),true);
  Object.assign(g.player,{x:door.x,z:door.z+1.2,yaw:0});tick(g,1,{forward:1});
  assert.ok(g.player.z>door.z+.3,'the closed hut door must physically stop entry');
  Object.assign(g.player,{x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8});
  assert.notEqual(c.interaction(g,world)?.type,'workshop-key');
  Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});assert.ok(c.interact(g,world));tick(g,.05);
  assert.equal(g.feederHutOpen,true);assert.equal(c.blocked(door,world),false);
  assert.equal(c.createGame(c.saveGame(g)).feederHutOpen,true,'opening the door persists before collecting anything');
  Object.assign(g.player,{x:c.FEEDER_HUT.x-3.05,z:c.WORKSHOP_KEY.z});
  assert.notEqual(c.interaction(g,world)?.type,'workshop-key','the key cannot be taken through the hut wall');
  Object.assign(g.player,{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4});
  walk(g,[{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},
    {x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8}]);
  assert.equal(c.interaction(g,world)?.type,'workshop-key');assert.ok(c.interact(g,world));
  assert.equal(g.workshopKey,true);assert.equal(g.stage,'complete');assert.equal(g.rescued,false);
  assert.notEqual(g.restoredAt,null);assert.equal(g.fuseFailedAt,null);assert.equal(c.sideObjective(g).point,null);
  const saved=c.saveGame(g);assert.equal(c.isValidSave(saved),true);
  const resumed=c.createGame(saved);
  assert.equal(resumed.workshopKey,true);assert.equal(resumed.feederHutOpen,true);
  assert.equal(resumed.stage,'restore');assert.equal(resumed.rescued,false);
  assert.equal(resumed.restoredAt,null);
  Object.assign(resumed.player,g.player);
  assert.notEqual(c.interaction(resumed,world)?.type,'workshop-key');
  Object.assign(resumed.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});
  assert.equal(c.interaction(resumed,world)?.type,'power');c.interact(resumed,world);
  assert.equal(resumed.power,true);assert.equal(resumed.workshopKey,true);
  tick(resumed,12);assert.equal(resumed.rescued,true);assert.equal(resumed.workshopKey,true);assert.equal(resumed.feederHutOpen,true);
  assert.equal(c.createGame(c.saveGame(resumed)).workshopKey,true);
});

test('ordinary and resumed firecracker distractions use the opening rush speed without teleporting',()=>{
  const openingSpeed=encounter().openingRushSpeed,g=continued({noteRead:true});
  g.flares=[{...c.CAGE,y:c.walkHeightAt(c.CAGE.x,c.CAGE.z)+.16,origin:{...c.CAGE,y:80},
    launchedAt:-16,landsAt:-15,detonatesAt:0,burstAt:0,state:'burning'}];
  for(const game of [g,c.createGame(c.saveGame(g))]){
    const before={...game.enemy};tick(game,.05);
    assert.equal(game.enemy.mode,'decoy');assert.equal(game.enemy.speed,openingSpeed);
    assert.ok(c.distance(before,game.enemy)>c.SPEED.rush*.05);
    assert.ok(c.distance(before,game.enemy)<=openingSpeed*.05+.001);
  }
});

test('the waving friend needs a visible binocular sighting, not naked-eye aim or an obstructed view',()=>{
  const g=continued();aim(g,c.FRIEND,c.actorFloor(c.FRIEND)+1.55);
  tick(g,1);assert.equal(g.friendSeen,false);
  c.toggleBinoculars(g);g.zoom=20;
  const middle={x:(g.player.x+c.FRIEND.x)/2,z:(g.player.z+c.FRIEND.z)/2};
  const blockedView={...world,obstacles:[...world.obstacles,{...middle,type:'box',w:8,d:8,y:0,height:200}]};
  tick(g,1,{},blockedView);assert.equal(g.friendSeen,false);
  tick(g,.75);assert.equal(g.friendSeen,true);assert.equal(g.stage,'return');
  assert.equal(g.binoculars,true);
});

test('hut key, keeper letter, two individual flares and map support either discovery order without refilling',()=>{
  const g=continued();g.ghostActive=false;
  walk(g,[{x:c.GRID.x,z:c.GRID.z+10},{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4},
    {x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},{x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8}]);
  assert.equal(c.interaction(g,world)?.type,'workshop-key');c.interact(g,world);
  assert.equal(c.sideObjective(g).point,null);assert.equal(g.workshopKey,true);
  Object.assign(g.player,{x:c.FRIEND_NOTE.x-1.2,z:c.FRIEND_NOTE.z,towerY:40});g.place='lookout';
  assert.equal(c.interaction(g,world)?.type,'note');c.interact(g,world);
  assert.equal(g.noteRead,true);assert.equal(g.friendSeen,true);assert.equal(g.stage,'shrine');
  Object.assign(g.player,{x:c.FRIEND_FLARES.x-.65,z:c.FRIEND_FLARES.z+1});
  c.interact(g,world);assert.equal(g.flareStock,1);c.interact(g,world);assert.equal(g.flareStock,2);
  c.interact(g,world);assert.equal(g.flareStock,2);
  Object.assign(g.player,{x:c.KEEPER_MAP.x,z:c.KEEPER_MAP.z-1});
  assert.equal(c.interaction(g,world)?.type,'keeper-map');c.interact(g,world);
  assert.deepEqual(c.sideObjective(g).point,c.WORKSHOP);
  const resumed=c.createGame(c.saveGame(g));assert.equal(resumed.flareStock,2);assert.deepEqual(resumed.pickedFlares,[0,1]);
  Object.assign(resumed.player,{x:c.FRIEND_FLARES.x-.65,z:c.FRIEND_FLARES.z+1});c.interact(resumed,world);
  assert.equal(resumed.flareStock,2);
  const mapFirst=continued({},'keeper');
  Object.assign(mapFirst.player,{x:c.KEEPER_MAP.x,z:c.KEEPER_MAP.z-1});c.interact(mapFirst,world);
  assert.equal(mapFirst.workshopKey,false);assert.deepEqual(c.sideObjective(mapFirst).point,c.WORKSHOP);
  Object.assign(mapFirst.player,{x:c.WORKSHOP_DOOR.x-1.4,z:c.WORKSHOP_DOOR.z,towerY:null});mapFirst.place='town';tick(mapFirst,.05);
  c.interact(mapFirst,world);assert.equal(mapFirst.workshopOpen,false);
  mapFirst.workshopKey=true;c.interact(mapFirst,world);tick(mapFirst,.05);
  assert.equal(mapFirst.workshopOpen,true);assert.equal(c.blocked(c.WORKSHOP_DOOR,world),false);
  walk(mapFirst,[{x:c.WORKSHOP.x,z:c.WORKSHOP.z}]);
});

test('the western shrine stairs are physically supported and its moon-facing pool reveals only the carried letter',()=>{
  const g=continued({noteRead:true},'keeper');g.ghostActive=false;g.place='town';g.player.towerY=null;
  Object.assign(g.player,c.SHRINE_APPROACH[0]);
  let previous=c.floorHeight(g);
  for(const end of c.SHRINE_APPROACH.slice(1)){
    let n=0;
    while(c.distance(g.player,end)>.025&&n++<1000){
      g.player.yaw=Math.atan2(g.player.x-end.x,g.player.z-end.z);
      tick(g,.05,{forward:Math.min(1,c.distance(g.player,end)/.16)});
      const y=c.floorHeight(g);assert.ok(Math.abs(y-previous)<.4,`oversized shrine riser ${y-previous}`);previous=y;
    }
    assert.ok(n<1000,'blocked shrine stair');
  }
  assert.ok(c.floorHeight(g)-c.heightAt(c.SHRINE_APPROACH[0].x,c.SHRINE_APPROACH[0].z)>30);
  Object.assign(g.player,c.POOL_EDGE);c.interact(g,world);assert.equal(g.houseRevealed,false);
  Object.assign(g.player,c.SHRINE_SCROLL);c.interact(g,world);
  assert.equal(g.stage,'moonstone');assert.equal(c.objectiveTarget(g).point,null);
  assert.equal(g.paperScrollRead,false);
  assert.equal(c.documentText('scroll',g).inscription,undefined);
  Object.assign(g.player,c.PAPER_SCROLL);c.interact(g,world);
  assert.equal(g.paperScrollRead,true);
  assert.equal(c.documentText('paper-scroll',g).inscription,c.POOL_INSCRIPTION);
  g.noteRead=false;Object.assign(g.player,c.POOL_EDGE);c.interact(g,world);tick(g,4);
  assert.equal(g.houseRevealed,false);
  g.noteRead=true;c.interact(g,world);tick(g,2.95);assert.equal(g.houseRevealed,false);
  tick(g,.1);assert.equal(g.houseRevealed,true);assert.deepEqual(c.objectiveTarget(g).point,c.HIDDEN_HOUSE);
  const saved=c.saveGame(g),resumed=c.createGame(saved);
  assert.equal(resumed.houseRevealed,true);assert.equal(resumed.stage,'house');
  assert.equal(c.blocked(resumed.player,world,.34,true),false);
  assert.ok(c.BUILDINGS.find(b=>b.id===c.HIDDEN_HOUSE.id)?.open);
  Object.assign(g.player,c.HIDDEN_HOUSE);tick(g,10);assert.equal(g.phase,'playing');
  for(let d=3;d<240;d+=3){
    const p={x:c.SHRINE_POOL.x+d/6,z:c.SHRINE_POOL.z-d};
    assert.ok(c.heightAt(p.x,p.z)<c.heightAt(c.SHRINE.x,c.SHRINE.z)+.44+d*390/1800,'terrain blocks the reflected moon');
  }
});

test('player flares reject invalid throws, fuse after landing, distract away from the player, and persist without duplication',()=>{
  const g=continued({noteRead:true}),w=emptyWorld();
  g.pickedFlares=[0,1];g.flareStock=2;g.grace=999;
  Object.assign(g.player,c.RING_ROAD[0],{yaw:0,pitch:0});
  assert.equal(c.throwFlare(g,w),false);assert.equal(g.flareStock,2);
  aim(g,{x:g.player.x,z:g.player.z-12},c.heightAt(g.player.x,g.player.z-12)+.16);
  g.binoculars=true;assert.equal(c.throwFlare(g,w),false);g.binoculars=false;
  assert.ok(c.throwFlare(g,w));assert.equal(g.flareStock,1);
  const flare=g.flares[0];tick(g,Math.floor((flare.landsAt-.05)/.05)*.05,{},w);
  assert.equal(flare.state,'flying');tick(g,.1,{},w);assert.equal(flare.state,'armed');
  assert.equal(flare.detonatesAt-flare.landsAt,15);
  const saved=c.saveGame(g),resumed=c.createGame(saved);
  assert.equal(resumed.flareStock,1);assert.equal(resumed.flares[0].state,'armed');
  assert.ok(Math.abs(resumed.flares[0].detonatesAt-(flare.detonatesAt-g.elapsed))<.001);
  tick(g,15,{},w);assert.equal(flare.state,'burning');
  assert.ok(c.distance(g.enemy.decoy,flare)<.01);assert.ok(c.distance(g.enemy.decoy,g.player)>3);
  const burningResume=c.createGame(c.saveGame(g));tick(burningResume,.05,{},w);
  assert.ok(c.distance(burningResume.enemy.decoy,flare)<.01,'a restored burning flare must still distract the ghost');
  assert.ok(burningResume.enemy.decoyBurnUntil>0&&burningResume.enemy.decoyBurnUntil<=12);
  assert.ok(burningResume.enemy.decoyUntil>=burningResume.enemy.decoyBurnUntil,'a distant flare receives enough travel time');
  tick(g,12,{},w);assert.equal(flare.state,'spent');
  let arrival=0;while(g.enemy.mode==='decoy'&&arrival++<4800)tick(g,.05,{},w);
  assert.ok(arrival<4800,'the distant rush must reach the flare after its fireworks fade');
  assert.equal(g.enemy.mode,'search');
  assert.ok(c.distance(g.enemy.searchCenter,flare)<.01);
  assert.ok(c.throwFlare(g,w));assert.equal(g.flareStock,0);
  assert.equal(c.throwFlare(g,w),false);
  const spent=c.createGame(c.saveGame(g));assert.equal(spent.flareStock,0);assert.deepEqual(spent.pickedFlares,[0,1]);
});

test('checkpoint saves preserve mission progress without unsafe coordinates or artifacts',()=>{
  const invalid=c.createGame({checkpoint:'complete',player:{x:0,z:0},power:true,key:true,found:[0,1]});
  assert.equal(invalid.stage,'arrival');assert.equal(invalid.key,false);assert.equal('found' in invalid,false);
  for(const checkpoint of ['blackout','forest','grid','restore']){
    const g=c.createGame({checkpoint});assert.deepEqual(c.saveGame(g),{version:1,checkpoint});
    assert.equal(c.blocked(g.player,world,.34,g.gateOpen),false);
    assert.equal(g.key,['grid','restore'].includes(checkpoint));assert.equal(g.gateOpen,checkpoint==='restore');
  }
  const damaged=c.createGame({version:2,checkpoint:'rescue',story:{},pickedFlares:17,flareStock:2,
    flares:[null,{state:'burning',origin:{},burstAt:null}]});
  assert.equal(damaged.flareStock,0);assert.deepEqual(damaged.flares,[]);
  assert.equal(damaged.stage,'signal');
});

function finale(story={},checkpoint='rescue'){
  return c.createGame({version:3,checkpoint,story});
}
test('feeder vegetation clears the full visible shrub footprint and the pond has irregular rock banks',()=>{
  const approach=c.ENTRANCE_PATHS.find(p=>p.id==='feeder-road-approach');
  for(const bush of world.bushes)
    assert.ok(c.pathDistance(bush,[c.GRID_APPROACH])-bush.radius*1.15>approach.width/2+.05);
  assert.ok(c.POND_ROCKS.length>=20);
  assert.equal(c.blocked(c.POOL_EDGE,world),false);
  assert.equal(c.blocked(c.PAPER_SCROLL,world),false);
  assert.equal(c.blocked(c.SHRINE_POOL,world),true);
  assert.equal(c.documentText('priest-note',{}).body,c.PRIEST_CLUE,'the cryptic note must not become a walkthrough');
});
test('the mid-valley workshop holds one fuse and three separate non-refilling flares',()=>{
  const g=finale({noteRead:true,workshopKey:true});g.ghostActive=false;
  Object.assign(g.player,c.localPoint(c.WORKSHOP,0,c.WORKSHOP.d/2+1.5));tick(g,.05);
  c.interact(g,world);assert.equal(g.workshopOpen,true);
  walk(g,[c.localPoint(c.WORKSHOP,0,2),c.localPoint(c.WORKSHOP,-3,-1.3)]);
  assert.equal(c.interaction(g,world)?.id,'fuse');c.interact(g,world);assert.equal(g.fuseFound,true);
  assert.notEqual(c.interaction(g,world)?.id,'fuse');
  walk(g,[c.localPoint(c.WORKSHOP,0,0),c.localPoint(c.WORKSHOP,2.4,.3)]);
  for(let i=0;i<3;i++){assert.equal(c.interaction(g,world)?.id,'workshop-flare');c.interact(g,world);}
  assert.deepEqual(g.pickedFlares,[2,3,4]);assert.equal(g.flareStock,3);assert.equal(c.trapReserve(g),true);
  c.interact(g,world);assert.equal(g.flareStock,3);
  const resumed=c.createGame(c.saveGame(g));
  assert.equal(resumed.fuseFound,true);assert.equal(resumed.flareStock,3);assert.deepEqual(resumed.pickedFlares,[2,3,4]);
  assert.equal(c.blocked(resumed.player,world),false);
});
test('a missed workshop key keeps the feeder open, including saves made with the old early seal',()=>{
  const g=finale();g.ghostActive=false;tick(g,.05);
  walk(g,[{x:c.GRID.x,z:c.GRID.z+10},{x:c.GRID_GATE.x,z:c.GRID_GATE.z+6}]);tick(g,.05);
  assert.equal(g.workshopKey,false);assert.equal(g.barrierRaised,false);assert.equal(g.barrierSeen,false);
  assert.equal(c.blocked(c.GRID_GATE,world),false);assert.equal(g.darkExposure,0);
  assert.equal(c.sideObjectives(g).some(o=>o.title==='Get Rid of the Dark Magic'),false);
  assert.equal(c.darkBarrierActive({...g,barrierRaised:true}),false);
  const saved=c.saveGame(g);saved.story.barrierRaised=saved.story.barrierSeen=true;
  for(const version of [2,3]){
    const resumed=c.createGame({...saved,version});
    assert.equal(resumed.barrierRaised,false);assert.equal(resumed.barrierSeen,false);
    assert.equal(resumed.workshopKey,false);
    const cleansed=c.createGame({...saved,version,story:{...saved.story,barrierCleared:true}});
    assert.equal(cleansed.barrierCleared,true,'an already-cleansed gate must stay cleansed');
  }
  const resumed=c.createGame(saved);resumed.ghostActive=false;
  Object.assign(resumed.player,g.player);tick(resumed,.05);
  walk(resumed,[{x:c.GRID.x,z:c.GRID.z+10},{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4},
    {x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},{x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8}]);
  assert.equal(c.interaction(resumed,world)?.type,'workshop-key');c.interact(resumed,world);tick(resumed,.05);
  assert.equal(resumed.workshopKey,true);assert.equal(resumed.barrierRaised,false);
  assert.equal(c.blocked(c.GRID_GATE,world),false,'collecting the key must still leave a safe exit');
  walk(resumed,[{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4},
    {x:c.GRID.x,z:c.GRID.z+10},{x:c.GRID_GATE.x,z:c.GRID_GATE.z+6}]);tick(resumed,.05);
  assert.equal(resumed.barrierRaised,true);assert.equal(c.blocked(c.GRID_GATE,world),true);
  assert.equal(resumed.phase,'playing');assert.equal(resumed.darkExposure,0);
});
test('after key pickup the dark seal allows an initial exit, blocks reentry and is lethal only after its warning',()=>{
  const g=finale({workshopKey:true});g.ghostActive=false;tick(g,.05);
  assert.equal(g.barrierRaised,false);
  walk(g,[{x:c.GRID.x,z:c.GRID.z+10},{x:c.GRID_GATE.x,z:c.GRID_GATE.z+6}]);tick(g,.05);
  assert.equal(g.barrierRaised,true);assert.equal(g.phase,'playing');assert.equal(g.darkExposure,0);
  assert.ok(c.blocked(c.GRID_GATE,world));assert.ok(c.sideObjectives(g).some(o=>o.title==='Get Rid of the Dark Magic'));
  g.player.yaw=0;tick(g,2.5,{forward:1});
  assert.equal(g.phase,'playing');assert.ok(g.player.z>c.GRID_GATE.z+1.8);assert.equal(g.barrierSeen,true);
  tick(g,2,{forward:1});assert.equal(g.phase,'dead');assert.equal(g.deathCause,'smoke');
  const resumed=c.createGame(c.saveGame(g));tick(resumed,.05);
  assert.ok(resumed.player.z>c.GRID_GATE.z+4);assert.equal(c.blocked(resumed.player,world),false);
  resumed.holyWaterFound=true;Object.assign(resumed.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+4});
  assert.equal(c.interaction(resumed,world)?.id,'cleanse');c.interact(resumed,world);tick(resumed,.05);
  assert.equal(resumed.barrierCleared,true);assert.equal(c.blocked(c.GRID_GATE,world),false);
  resumed.ghostActive=false;
  walk(resumed,[{x:c.GRID.x,z:c.GRID.z+10},{x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+3.4},
    {x:c.FEEDER_HUT.x,z:c.FEEDER_HUT.z+1.3},{x:c.WORKSHOP_KEY.x+1.2,z:c.WORKSHOP_KEY.z+.8}]);
  assert.notEqual(c.interaction(resumed,world)?.type,'workshop-key');
  assert.equal(resumed.workshopKey,true);assert.equal(c.darkBarrierActive(resumed),false);
});
test('the priest dwelling supplies holy water and the cryptic clue, and all three gargoyles must face the moon',()=>{
  const g=finale({houseRevealed:true},'priest');g.ghostActive=false;tick(g,.05);
  walk(g,[c.localPoint(c.HIDDEN_HOUSE,0,4),c.localPoint(c.HIDDEN_HOUSE,.2,-1.6)]);
  assert.equal(c.interaction(g,world)?.id,'holy-water');c.interact(g,world);
  assert.equal(g.holyWaterFound,true);assert.equal(c.interaction(g,world)?.id,'priest-note');c.interact(g,world);
  assert.equal(g.priestNoteRead,true);assert.equal(g.stage,'gargoyles');
  for(const [i,guardian]of c.GARGOYLES.entries()){
    Object.assign(g.player,{x:guardian.x+2.3,z:guardian.z});tick(g,.05);
    assert.equal(c.blocked(g.player,world),false);
    while(g.gargoyleTurns[i]!==0)c.interact(g,world);
    assert.equal(g.gargoylesSolved,i===2);
  }
  assert.equal(g.hasMoonstone,false);assert.equal(g.stage,'moonstone-found');
  assert.deepEqual(c.objectiveTarget(g).point,c.MOONSTONE_POINT);
  const before=[...g.gargoyleTurns];c.interact(g,world);assert.deepEqual(g.gargoyleTurns,before);
  Object.assign(g.player,{x:c.MOONSTONE_POINT.x+1.6,z:c.MOONSTONE_POINT.z});tick(g,.05);
  assert.equal(c.interaction(g,world)?.id,'moonstone');c.interact(g,world);
  assert.equal(g.hasMoonstone,true);assert.equal(g.stage,'trap');
  assert.ok(c.sideObjectives(g).some(o=>o.title.includes('place the moonstone')));
  const resumed=c.createGame(c.saveGame(g));assert.equal(resumed.hasMoonstone,true);assert.deepEqual(resumed.gargoyleTurns,[0,0,0]);
});
test('a prepared cage reserves the last flare, lures the ghost physically, and waits for a manual rope cut',()=>{
  const g=finale({hasMoonstone:true});g.ghostActive=false;g.grace=999;
  g.pickedFlares=[0,1,2,3,4];g.flareStock=1;
  Object.assign(g.player,c.CAGE_ROPE);tick(g,.05);
  aim(g,{x:g.player.x,z:g.player.z+8},c.walkHeightAt(g.player.x,g.player.z+8)+.16);
  assert.equal(c.throwFlare(g,world),false);assert.equal(g.flareStock,1);
  assert.equal(c.interaction(g,world)?.id,'cage-set');c.interact(g,world);
  Object.assign(g.enemy,{x:c.CAGE.x,z:c.CAGE.z,towerY:null});
  assert.notEqual(c.interaction(g,world)?.id,'cage-cut','the cage still needs a flare');
  Object.assign(g.enemy,c.FOREST_PATH[0],{towerY:null,route:[],routeGoal:null,replan:0});
  assert.equal(c.interaction(g,world)?.id,'cage-signal');c.interact(g,world);
  assert.equal(g.flareStock,0);assert.equal(g.trapSignalUsed,true);assert.equal(g.flares[0].cageBait,true);
  tick(g,16);assert.equal(g.cageLured,true);g.ghostActive=true;
  let ticks=0;
  while(!c.underCage(g.enemy)&&ticks++<2400){
    const before={...g.enemy};tick(g,.05);
    assert.ok(c.distance(before,g.enemy)<=g.openingRushSpeed*.05+.001,'the flare must not teleport its pursuer');
  }
  assert.ok(ticks<2400,'the pursuer must reach the bait');
  assert.equal(g.ghostTrapped,false);tick(g,20);
  assert.ok(c.underCage(g.enemy),'investigating the fire leaves time to pull the rope even with no spare flares');
  assert.equal(c.interaction(g,world)?.id,'cage-cut');c.interact(g,world);
  assert.equal(g.ghostTrapped,true);assert.equal(g.ghostActive,false);assert.ok(g.events.some(e=>e.type==='cage-caught'));
  const resumed=c.createGame(c.saveGame(g)),position={...resumed.enemy};tick(resumed,30);
  assert.equal(resumed.ghostTrapped,true);assert.equal(c.distance(position,resumed.enemy),0);
});
test('holy water, capture and the replacement fuse gate permanent power without repeating the ten-second failure',()=>{
  const g=finale({hasMoonstone:true,fuseFound:true,holyWaterFound:true,barrierRaised:true});g.ghostActive=false;
  Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});tick(g,.05);c.interact(g,world);
  assert.equal(g.powerStable,false);assert.ok(g.events.some(e=>e.type==='repair-unsafe'));
  g.ghostTrapped=true;c.interact(g,world);assert.equal(g.powerStable,false);
  Object.assign(g.player,{x:c.GRID_GATE.x,z:c.GRID_GATE.z+4});c.interact(g,world);tick(g,.05);
  assert.equal(g.barrierCleared,true);
  Object.assign(g.player,{x:c.SWITCH.x,z:c.SWITCH.z+1.5});c.interact(g,world);
  assert.equal(g.powerStable,true);assert.equal(g.power,true);assert.equal(c.lanternReady(g),true);
  tick(g,20);assert.equal(g.power,true);assert.equal(g.phase,'playing');
  assert.equal(g.events.some(e=>e.type==='fuse-failed'),false);
});
test('the upper straight stair starts at the facing front gallery and its south landing enters the locked lantern room',()=>{
  const locked=finale({noteRead:true},'keeper');locked.ghostActive=false;
  Object.assign(locked.player,c.LANTERN_ENTRY,{yaw:Math.PI});tick(locked,.05);
  c.interact(locked,world);assert.equal(locked.lanternOpen,false);
  tick(locked,2,{forward:1});assert.equal(locked.player.towerY,40);assert.ok(locked.player.z<c.LIGHTHOUSE.z-10.5);
  const g=finale({hasMoonstone:true,powerStable:true},'keeper');
  Object.assign(g.player,c.LANTERN_ENTRY);tick(g,.05);c.interact(g,world);assert.equal(g.lanternOpen,true);
  const path=[{x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z-9.5},
    {x:c.LIGHTHOUSE.x+10,z:c.LIGHTHOUSE.z+8},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+8},
    {x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+4.5},{x:c.LIGHTHOUSE.x,z:c.LIGHTHOUSE.z+2.2}];
  walk(g,path);assert.ok(Math.abs(g.player.towerY-46)<.001);assert.equal(g.place,'lantern');
  assert.equal(c.interaction(g,world)?.id,'moonstone-install');c.interact(g,world);assert.equal(g.moonstonePlaced,true);
  Object.assign(g.player,{x:c.FRIEND_NOTE.x-1.2,z:c.FRIEND_NOTE.z});
  assert.notEqual(c.interaction(g,world)?.type,'note','items in the keeper room cannot be reached through its ceiling');
  Object.assign(g.player,path.at(-1));walk(g,path.toReversed());walk(g,[c.LANTERN_ENTRY]);
  assert.ok(Math.abs(g.player.towerY-40)<.001);
});
test('two deliberate replies and a tracked crossing bring Mio home without any side quests',()=>{
  let g=finale({moonstonePlaced:true},'lantern');
  g.operatingLens=true;
  c.signalTender(g);assert.equal(g.lampReplies,0);
  const start=c.lensAim(g,c.tenderPosition(0));
  g.lensYaw=start.yaw;g.lensPitch=start.pitch;
  c.signalTender(g);c.signalTender(g);assert.equal(g.lampReplies,1);
  tick(g,.5);c.signalTender(g);tick(g,2);
  const stopped=g.crossing;assert.ok(stopped>0&&stopped<.2);
  tick(g,2);assert.equal(g.crossing,stopped);
  g=c.createGame(c.saveGame(g));assert.equal(g.crossing,stopped);
  tick(g,.5);assert.equal(g.crossing,stopped);g.operatingLens=true;
  for(let i=0;i<400&&!g.banished;i++){
    const {yaw,pitch}=c.tenderBearing(g),point=c.tenderPosition(g.crossing);
    assert.ok(c.lineOfSight(start.origin,point,world,start.origin.y,point.y,{gateOpen:true}));
    tick(g,.05,{left:yaw>0?1:0,right:yaw<0?1:0,forward:pitch>0?1:0,backward:pitch<0?1:0});
  }
  assert.equal(g.broughtHome,true);assert.equal(g.stage,'retire');
  assert.equal(g.events.filter(e=>e.type==='landed').length,1);
  assert.equal(c.createGame(c.saveGame(g)).broughtHome,true);
});

test('five continuous seconds of unobstructed lunar contact banish her, then only the bed ends the celebration',()=>{
  const g=finale({moonstonePlaced:true},'lantern'),aim=c.lensAim(g);
  g.lensYaw=aim.yaw;g.lensPitch=aim.pitch;tick(g,4.9);assert.equal(g.banished,false);
  assert.ok(g.beamFocus>4.8,'the actual lighthouse-to-cage sightline must be clear');
  g.lensYaw+=.04;tick(g,.05);assert.equal(g.beamFocus,0);
  g.lensYaw=aim.yaw;
  const middle={x:(aim.origin.x+aim.target.x)/2,z:(aim.origin.z+aim.target.z)/2};
  const occluded={...world,obstacles:[...world.obstacles,{...middle,type:'box',w:10,d:10,y:0,height:200}]};
  tick(g,.5,{},occluded);assert.equal(g.beamFocus,0);
  tick(g,4.95);assert.equal(g.banished,false);tick(g,.05);assert.equal(g.banished,true);
  assert.equal(g.stage,'retire');assert.equal(g.power,true);assert.equal(g.phase,'playing');
  tick(g,20);assert.equal(g.phase,'playing');
  Object.assign(g.player,{x:c.KEEPER.x-1.5,z:c.KEEPER.z-1,towerY:40});tick(g,.05);
  assert.equal(g.finalBlackout,true);assert.equal(g.power,false);assert.equal(g.ghostActive,false);assert.equal(g.stage,'balcony');
  const bed=world.hides.find(h=>h.id==='watch-room-bed');
  Object.assign(g.player,bed.entry);c.interact(g,world);assert.equal(g.phase,'playing');assert.equal(g.hiding,null);
  Object.assign(g.player,c.LOOKOUT);tick(g,.05);assert.equal(g.celebrating,true);
  tick(g,48);assert.ok(c.celebrationFlares(g).length>=2);assert.equal(g.phase,'playing');assert.equal(g.power,false);
  const saved=c.saveGame(g),resumed=c.createGame(saved);
  assert.equal(resumed.celebrating,true);assert.equal(resumed.banished,true);assert.equal(resumed.ghostActive,false);
  Object.assign(g.player,bed.entry);assert.equal(c.interaction(g,world)?.id,'finish');
  c.interact(g,world);assert.equal(g.phase,'won');assert.equal(g.events.filter(e=>e.type==='win').length,1);
});
test('the final fireworks repeat from all three Marine Drives and never start before the celebration',()=>{
  const g=finale({celebrating:true},'keeper');
  for(const elapsed of [6,66,906]){
    g.elapsed=elapsed;
    const flares=c.celebrationFlares(g);
    assert.equal(flares.length,6);
    assert.deepEqual([...new Set(flares.map(f=>f.drive))],c.GARGOYLES.map(site=>site.name));
    for(const drive of c.GARGOYLES){
      const launches=flares.filter(f=>f.drive===drive.name);
      assert.equal(launches.length,2);
      for(const f of launches){
        assert.ok(c.distance(f,drive)<30,'launches must remain on their own Marine Drive');
        assert.ok(c.pathDistance(f,[c.PROMENADE])<.1,'fireworks launch from the promenade');
        assert.ok(g.elapsed-f.burstAt<c.FLARE.burn);
      }
    }
    assert.equal(g.phase,'playing');
  }
  assert.deepEqual(c.celebrationFlares({...g,celebrating:false}),[]);
});
test('all five active signals and older story checkpoints survive save migration without unsafe upper-floor spawns',()=>{
  const g=finale({hasMoonstone:true,cageArmed:true});g.ghostActive=false;
  g.pickedFlares=[0,1,2,3,4];g.flareStock=5;Object.assign(g.player,c.CAGE_ROPE);tick(g,.05);
  aim(g,c.CAGE,c.walkHeightAt(c.CAGE.x,c.CAGE.z)+.16);
  for(let i=0;i<5;i++)assert.ok(c.throwFlare(g,world));
  const saved=c.saveGame(g);assert.equal(saved.version,3);assert.equal(saved.flares.length,5);
  const resumed=c.createGame(saved);assert.equal(resumed.flares.length,5);assert.equal(resumed.flareStock,0);
  assert.deepEqual(resumed.pickedFlares,[0,1,2,3,4]);
  const old=continued({scrollRead:true,noteRead:true},'shrine');assert.equal(old.paperScrollRead,true);
  const inconsistent=finale({},'lantern');assert.equal(inconsistent.player.towerY,40);assert.equal(inconsistent.lanternOpen,false);
  assert.equal(c.isValidSave({version:3,checkpoint:'lantern',story:[]}),false);
});

test('binocular magnification reaches 20x, clamps at both limits and survives lowering the optics',()=>{
  const g=lookout();c.toggleBinoculars(g);
  for(let i=0;i<16;i++)c.changeZoom(g,1);
  assert.equal(g.zoom,20);c.changeZoom(g,1);assert.equal(g.zoom,20);
  c.toggleBinoculars(g);c.changeZoom(g,-1);assert.equal(g.zoom,20);
  c.toggleBinoculars(g);c.changeZoom(g,-1);assert.equal(g.zoom,19);
  c.changeZoom(g,-100);assert.equal(g.zoom,2);
  c.changeZoom(g,-1);assert.equal(g.zoom,2);
});

test('the Punto holds 80 km/h, brakes for optics, exits safely and is not a hiding place',()=>{
  const g=c.createGame(),car=g.cars[0];Object.assign(g.player,c.carPoint(car,-1.85,0));
  g.hasBinoculars=true;
  assert.ok(c.enterCar(g,car,world));const start={...car};
  tick(g,3,{forward:1});
  assert.ok(c.distance(start,car)>30);assert.ok(Math.abs(car.speed*3.6-80)<.001);
  tick(g,.3,{forward:1});assert.ok(Math.abs(car.speed*3.6-80)<.001);
  assert.equal(g.player.stamina,100);
  const yaw=car.yaw;tick(g,.2,{forward:1,left:.5});assert.notEqual(car.yaw,yaw);
  assert.ok(c.toggleBinoculars(g));tick(g,1.6,{forward:1});assert.equal(car.speed,0);
  assert.equal(g.binoculars,true);
  c.toggleBinoculars(g);tick(g,1.5,{backward:1});assert.equal(car.speed,-4);
  tick(g,.5,{brake:true});assert.equal(car.speed,0);
  g.ghostActive=true;g.grace=0;g.encounter='done';
  Object.assign(g.enemy,c.carPoint(car,0,-8),{towerY:null,mode:'chase',lastSeen:{...g.player}});
  assert.equal(c.ghostCanSee(g,world),true);
  assert.equal(c.hideIn(g,world.hides[0]),false);
  assert.ok(c.leaveCar(g,world));assert.equal(g.driving,null);
  assert.equal(c.blocked(g.player,world),false);assert.equal(c.blocked(car,world),true);
  const resumed=c.createGame(c.saveGame(g));assert.equal(resumed.driving,null);
  assert.deepEqual(resumed.cars,c.CAR_SPAWNS);
});

test('every parked car is accessible and rare models have just one location',()=>{
  const g=c.createTownGame(),counts=new Map();
  for(const car of g.cars){
    counts.set(car.model.name,(counts.get(car.model.name)||0)+1);
    Object.assign(g.player,c.carPoint(car,-1.85,0));
    assert.equal(c.interaction(g,world)?.label,`Drive ${car.model.name}`);
    assert.ok(c.enterCar(g,car,world),car.id);
    assert.ok(!c.carBlocked(car,world),car.id);
    tick(g,.3,{forward:1});
    assert.ok(car.speed>0,car.id);
    tick(g,.4,{brake:true});
    assert.ok(c.leaveCar(g,world),car.id);
  }
  assert.equal(counts.size,13);
  assert.deepEqual([...counts].filter(([,n])=>n===1).map(([name])=>name).sort(),['BMW M4 Competition','Lamborghini Gallardo']);
});

test('S initiates a slide under power and releasing it restores grip',()=>{
  function launch(name){
    const g=c.createTownGame(),car=g.cars.find(v=>v.model.name===name);
    Object.assign(car,{x:610,z:152,yaw:-Math.PI/2});
    Object.assign(g.player,c.carPoint(car,-1.85,0));
    assert.ok(c.enterCar(g,car,world));
    tick(g,1,{forward:1});
    return {g,car};
  }
  const truck=launch('Toyota Hilux'),{g,car}=launch('Lamborghini Gallardo');
  assert.ok(car.speed>truck.car.speed*1.5);
  const before=car.speed;tick(g,.2);
  assert.ok(car.speed<before&&car.speed>before*.9);
  const {yaw,z,speed}=car;tick(g,.2,{forward:1,left:1,backward:1});
  assert.ok(car.yaw>yaw&&car.slip>.15&&car.speed>speed);
  assert.ok(car.z<=z+.001,'entering a slide should not deflect the car against the turn');
  const slip=car.slip;
  tick(g,.2,{});
  assert.ok(Math.abs(car.slip)<slip*.5);
});

test('S drifts only in a turn, hard braking stays planted and S can reverse after stopping',()=>{
  function drive(input){
    const g=c.createTownGame(),car=g.cars[0];
    Object.assign(car,{x:535,z:152,yaw:-Math.PI/2});
    Object.assign(g.player,c.carPoint(car,-1.85,0));
    assert.ok(c.enterCar(g,car,world));
    car.speed=17;tick(g,.2,input);
    return {g,car};
  }
  const slide=drive({backward:1,right:1}).car;
  assert.ok(slide.slip<-.18&&slide.bodyRoll>0&&slide.bodyPitch<0);
  const hard=drive({brake:true,right:1}).car;
  assert.ok(hard.speed<slide.speed&&Math.abs(hard.slip)<Math.abs(slide.slip)*.5);
  const {g,car}=drive({backward:1});
  assert.equal(car.slip,0);
  tick(g,.8,{backward:1});assert.equal(car.speed,0);
  tick(g,1,{backward:1});assert.ok(car.speed<0);
});

test('road junctions and asphalt edges have continuous grades, not steps across hillside cuts',()=>{
  let worst={grade:0};
  for(const path of c.ROADS)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],length=c.distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
    for(let d=0;d<length;d+=1)for(const side of [-4,0,4]){
      const x=a.x+dx*d+dz*side,z=a.z+dz*d-dx*side;
      const h=(xx,zz)=>c.EAST_CAMPUS.bridgeDeck(xx,zz,.5)?.y??c.heightAt(xx,zz);
      const grade=Math.abs(h(x+dx,z+dz)-h(x,z));
      if(grade>worst.grade)worst={grade,x,z};
    }
  }
  assert.ok(worst.grade<.4,`worst 1m road elevation change: ${JSON.stringify(worst)}`);
});

test('cars physically drive every complete hairpin connector without clipping or stalling',()=>{
  for(const path of c.HILL_ROADS){
    const g=c.createGame(),car=g.cars[0];Object.assign(car,path[0],{yaw:Math.atan2(path[0].x-path[1].x,path[0].z-path[1].z)});
    Object.assign(g.player,c.carPoint(car,-1.85,0));assert.ok(c.enterCar(g,car,world));
    let segment=1,frames=0;
    while(c.distance(car,path.at(-1))>3&&frames++<3500){
      while(segment<path.length-1&&c.segmentProgress(car,path[segment-1],path[segment])>.97)segment++;
      let a=path[segment-1],b=path[segment],t=c.segmentProgress(car,a,b);
      let target={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},ahead=6,j=segment;
      while(ahead>0&&j<path.length){
        const remaining=c.distance(target,path[j]);
        if(remaining>ahead){const r=ahead/remaining;target={x:target.x+(path[j].x-target.x)*r,z:target.z+(path[j].z-target.z)*r};break;}
        ahead-=remaining;target=path[j++];
      }
      const heading=Math.atan2(car.x-target.x,car.z-target.z);
      const error=Math.atan2(Math.sin(heading-car.yaw),Math.cos(heading-car.yaw));
      const steer=c.clamp(error*2,-1,1);
      c.updateGame(g,{forward:.7,left:Math.max(0,steer),right:Math.max(0,-steer)},.05,world);
      assert.equal(c.carBlocked(car,world),false);
    }
    assert.ok(frames<3500,`car stuck on connector near ${car.x},${car.z}; segment ${segment}`);
    assert.ok(g.driven>250);
    car.speed=0;assert.ok(c.leaveCar(g,world));
  }
});

test('a head-on impact rebounds from a parked car without clipping or repeated impacts',()=>{
  const g=c.createTownGame(),[car,parked]=g.cars;
  Object.assign(car,{x:540,z:152,yaw:-Math.PI/2});
  Object.assign(parked,{x:546,z:152,yaw:Math.PI/2});
  Object.assign(g.player,c.carPoint(car,-1.85,0));
  assert.ok(c.enterCar(g,car,world));
  car.speed=20;tick(g,.1);
  assert.ok(car.speed<0&&car.speed>-4&&car.bodyPitch<0);
  assert.ok(!c.carBlocked(car,world));
  const x=car.x;tick(g,.3);
  assert.ok(car.x<x&&g.player.x===car.x);
  assert.equal(g.events.filter(e=>e.type==='car-impact').length,1);
});

test('a glancing impact carries the car along a rotated wall and lets it steer clear',()=>{
  const wall={x:552,z:155,w:.3,d:45,yaw:Math.PI/2,type:'box'};
  const w={...world,spatial:new SpatialIndex([wall])},g=c.createTownGame(),car=g.cars[0];
  Object.assign(car,{x:540,z:152,yaw:-Math.PI/2-.37});
  Object.assign(g.player,c.carPoint(car,-1.85,0));
  assert.ok(c.enterCar(g,car,w));
  car.speed=20;
  for(let i=0;i<15;i++){
    c.updateGame(g,{},.05,w);
    assert.ok(!c.carBlocked(car,w)&&car.z<wall.z);
  }
  assert.ok(car.x>550&&car.speed>5&&car.speed<20);
  assert.equal(g.events.filter(e=>e.type==='car-impact').length,1);
  const z=car.z;tick(g,.5,{left:1,forward:1},w);
  assert.ok(car.z<z&&!c.carBlocked(car,w));
});

test('vehicle collision stops at walls, water and stairs, and obstructed doors cannot teleport the player',()=>{
  const g=c.createGame(),car=g.cars[0],wallPoint=c.carPoint(car,0,-6);
  const wall={...wallPoint,w:2,d:2,type:'box',height:4,y:c.heightAt(wallPoint.x,wallPoint.z),kind:'wall'};
  const w=emptyWorld([wall]);Object.assign(g.player,c.carPoint(car,-1.85,0));assert.ok(c.enterCar(g,car,w));
  const start={...car};tick(g,4,{forward:1},w);assert.equal(car.speed,0);assert.ok(c.distance(start,car)<5);
  assert.equal(c.carBlocked({...car,x:0,z:0},w),true);
  assert.equal(c.carBlocked({...car,...c.TOWER_PATH[0]},w),true);
  const exits=[[-1.85,0],[1.85,0],[0,3.2],[0,-3.2]].map(([x,z])=>({
    ...c.carPoint(car,x,z),w:1.6,d:1.6,height:3,type:'box',kind:'wall',y:c.heightAt(car.x,car.z),
  }));
  w.spatial=new SpatialIndex(exits);w.obstacles=exits;
  assert.equal(c.leaveCar(g,w),false);assert.equal(g.driving,car.id);
  w.spatial=new SpatialIndex([]);w.obstacles=[];assert.ok(c.leaveCar(g,w));
});

test('driving views switch freely, third-person avoids obstructions, and optics keep the driver eye position',()=>{
  const g=c.createGame(),car=g.cars[0],w=emptyWorld();
  g.hasBinoculars=true;
  assert.equal(c.toggleDrivingView(g),false);
  Object.assign(g.player,c.carPoint(car,-1.85,0));assert.ok(c.enterCar(g,car,w));
  assert.equal(c.drivingCamera(g,w),null);assert.ok(c.toggleDrivingView(g));
  const rig=c.drivingCamera(g,w);assert.ok(c.distance(rig.position,car)>6);
  const behind=c.carPoint(car,0,4),wall={...behind,w:2,d:2,height:8,y:c.heightAt(behind.x,behind.z),type:'box'};
  w.spatial=new SpatialIndex([wall]);
  const clipped=c.drivingCamera(g,w);assert.ok(c.distance(clipped.position,car)<3.5);
  assert.ok(c.toggleBinoculars(g));assert.equal(c.drivingCamera(g,w),null);
  assert.equal(g.carView,'third');assert.ok(c.toggleBinoculars(g));assert.ok(c.drivingCamera(g,w));
  assert.ok(c.toggleDrivingView(g));assert.equal(c.drivingCamera(g,w),null);
});

test('the town ghost covers 2.5x Level 2 normal distance without slowing when it acquires a chase',()=>{
  for(const mode of ['roam','search']){
    const g=dryPair(c.createGame({checkpoint:'forest'})),w=emptyWorld(),start={...g.enemy};
    g.grace=100;g.enemy.mode=mode;g.enemy.target={x:500,z:125};g.enemy.patrolUntil=1000;g.enemy.timer=30;
    tick(g,1,{},w);
    assert.ok(Math.abs(c.distance(start,g.enemy)-GHOST_SPEED.roam*2.5)<.02);
    g.grace=0;g.enemy.mode='rush';tick(g,.05,{},w);
    assert.equal(g.enemy.mode,'chase');assert.ok(g.enemy.speed>=GHOST_SPEED.roam*2.5);
  }
});
