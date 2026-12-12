import test from 'node:test';
import assert from 'node:assert/strict';
import { NavigationGrid } from '../../2/src/navigation.js';
import { BOUNDARY, SPAWN, blocked, createWorldData, distance, walkHeightAt } from '../src/core.js';
import { boatPoint, dockFloor } from '../src/boat.js';
import { DISTRICT, TOWN_PLACES, residentsAt, shopOpen, townFixtureBlocked, trainAt } from '../src/residents.js';

const now=(hour,extra={})=>({day:2,hour,minuteOfDay:hour*60,season:'summer',weather:'sunny',festival:false,...extra});
const at=(h,extra)=>residentsAt(now(h,extra));
const world=createWorldData();

test('all public stops and discoveries connect to spawn, including the walk out on the actual launch pier',()=>{
  const nav=new NavigationGrid(p=>blocked(p,world,.38)||townFixtureBlocked(p,.38),BOUNDARY);
  for(const [id,p] of Object.entries(TOWN_PLACES)){
    const goal=id==='pier'?boatPoint(DISTRICT.dock,0,.03):p;
    const path=nav.find(SPAWN,goal);
    assert.ok(path.length&&distance(path.at(-1),goal)<.01,'no walking route to '+id);
    if(id==='pier'){path.push(p);assert.ok(dockFloor(p.x,p.z)>0,'anglers are on the real deck, not the lake');}
    let prev=SPAWN;
    for(const q of path){assert.ok(nav.clear(prev,q),id+' crosses a wall, track or water');prev=q;}
    assert.ok(walkHeightAt(p.x,p.z)>0,id+' is not dry');
  }
});

test('a repeating day has opening shifts, classes, a football match, the school train and an evening walk',()=>{
  assert.deepEqual(residentsAt(null),[]);
  assert.equal(at(2).length,0);
  assert.ok(at(5.83).filter(p=>p.role==='fisher'&&p.pose==='fish'&&dockFloor(p.x,p.z)!==null).length>=2);
  for(const [key,hour] of [['bakery',6],['cafe',7],['bookstore',9],['ramen',11]]){
    assert.equal(shopOpen(key,now(hour-1/60)),false);assert.equal(shopOpen(key,now(hour)),true);
    assert.ok(at(hour+.1).some(p=>p.place===key&&p.pose==='serve'));
  }
  assert.equal(shopOpen('bakery',now(15)),false);
  assert.equal(at(10).filter(p=>p.role==='child'&&p.pose==='study').length,3);
  const kicks=at(15.4).filter(p=>p.pose==='football');
  assert.equal(kicks.length,3);assert.ok(kicks.every(p=>p.walking));
  assert.ok(distance(kicks[0],at(15.42).find(p=>p.id===kicks[0].id))>.4);
  assert.ok(at(15.4,{weather:'rainy'}).every(p=>p.pose!=='football'));
  assert.equal(at(16.3).filter(p=>p.role==='child'&&p.place==='station'&&!p.walking).length,3);
  const together=at(18).filter(p=>p.role==='commuter');
  assert.equal(together.length,2);assert.ok(together.every(p=>p.walking&&p.action==='Walking together'));
  assert.ok(distance(...together)>.4&&distance(...together)<1.6);
  assert.ok(at(18.65,{festival:true}).some(p=>p.action==='Watching the lanterns'));
  assert.deepEqual(at(10),at(10),'seeking the clock must reproduce the same residents');
});

test('commutes follow continuous dry lanes; no walking through a school wall, planter, rail car, or fountain',()=>{
  for(const [weather,festival] of [['sunny',false],['rainy',true]]){
    const previous=new Map();
    for(let m=250;m<=1360;m+=.5){
      for(const p of at(m/60,{weather,festival})){
        assert.ok(!blocked(p,world,.40)&&!townFixtureBlocked(p,.40),p.id+' blocked at '+m);
        const q=previous.get(p.id);
        if(q&&m-q.m===.5){
          const d=distance(q.p,p);assert.ok(d<7,p.id+' jumped at '+m);
          if(d>.15){
            for(let s=.27;s<d;s+=.27){
              const t=s/d,pos={x:q.p.x+(p.x-q.p.x)*t,z:q.p.z+(p.z-q.p.z)*t};
              assert.ok(!blocked(pos,world,.34)&&!townFixtureBlocked(pos,.34),p.id+' crossed an obstacle at '+m);
            }
          }
        }
        previous.set(p.id,{p,m});
      }
    }
  }
});

test('the printed train service has a real round trip and discovered places can bring a visitor',()=>{
  const platform=trainAt(now(8+27/60)),departing=trainAt(now(8+34/60)),depot=trainAt(now(8+42/60));
  assert.equal(platform.state,'at the platform');assert.equal(departing.state,'outbound');assert.equal(depot.state,'in the depot');
  assert.ok(distance(platform,departing)>20&&distance(departing,depot)>20);
  assert.ok(distance(trainAt(now(8+57/60)),platform)<.01);
  assert.ok(distance(trainAt(now(23)),depot)<.01);
  assert.ok(at(18).every(p=>p.role!=='visitor'));
  for(const id of ['camp','cave']){
    const visitor=at(18,{finds:[id]}).find(p=>p.role==='visitor');
    assert.ok(visitor.visible&&distance(visitor,TOWN_PLACES[id])<2&&!blocked(visitor,world));
  }
});
