import { BUILDINGS, FIRE, HOUSE_ACCESS, LAKE_STRETCH, PINE_SHRINE, POOL_EDGE, RIDGE_CASTLE, VALLEY_STAIRS, YOKOCHO_MARKET,
  distance, localPoint, shorePoint } from './geography.js';
import { BOAT_DOCKS, boatPoint } from './boat.js';

const xy=(x,z)=>({x,z}), pi=Math.PI;
const building=id=>BUILDINGS.find(b=>b.id===id);
const bakery=building('block-0-35'), school=building('block-0-31'), home=building('block-1-34');
const hideout=building('block-0-41'), arcade=building('block-0-39'), dock=BOAT_DOCKS[0];
const front=(b,x,out)=>localPoint(b,x,b.d/2+out);
const shop=(key,name,b,x,width,paint,ink)=>({key,name,b,x,width,paint,ink});
export const SHOP_HOURS={cafe:[7,18],bakery:[6,15],ramen:[11,22],bookstore:[9,19]};
export const SHOPS=[
  shop('cafe','Reed & Saucer',bakery,-3.85,7.3,0x52827a,'#304f49'),
  shop('bakery','First Light Bakery',bakery,3.85,7.3,0xc58254,'#65432e'),
  shop('ramen','Steam Window',building('block-0-29'),0,10.8,0xb95d50,'#683b35'),
  shop('bookstore','Quay Bookshop',building('block-0-27'),0,13.4,0x647897,'#364c62'),
];
const minutes=now=>Number.isFinite(now.hour)?now.hour*60:now.minuteOfDay;
export function shopOpen(key,now){
  if(!now||!SHOP_HOURS[key])return false;
  const [open,close]=SHOP_HOURS[key],m=minutes(now);
  return m>=open*60&&m<close*60;
}

// The old single-car shuttle follows the level, inland shoulder of the quay road.
export const railPoint=(u,across=0)=>shorePoint(1.706-.214*u,39.3+across);
const west=.115,east=.885;
export function trainAt(now){
  const m=minutes(now),cycle=((m%30)+30)%30;
  const ease=t=>t*t*(3-2*t);
  let u=east,state='in the depot';
  if(m>=346&&m<360){u=east+(west-east)*ease(Math.min(1,(m-346)/8));state=m<354?'arriving':'at the platform';}
  if(m>=360&&m<1298){
    if(cycle<8){u=west+(east-west)*ease(cycle/8);state='outbound';}
    else if(cycle<16){u=east;state='in the depot';}
    else if(cycle<24){u=east+(west-east)*ease((cycle-16)/8);state='arriving';}
    else{u=west;state='at the platform';}
  }
  const p=railPoint(u),q=railPoint(u+.001);
  return {...p,yaw:Math.atan2(q.x-p.x,q.z-p.z),state};
}

export const DISTRICT={school,home,hideout,arcade,dock,
  fountain:xy(-88.8,327.3),pitch:xy(-12.2,365.1),tunnel:xy(26.5,362.7),
  cave:shorePoint(1.08,15.5),platform:railPoint(west,3.55),
};
const place=(name,{x,z})=>({name,x,z});
export const TOWN_PLACES={
  ...Object.fromEntries(SHOPS.map(s=>[s.key,place(s.name,front(s.b,s.x,2.7))])),
  school:place('South Quay School',front(school,-4,2.0)),
  station:place('Stillwater Halt',DISTRICT.platform),
  square:place('Clockwater Square',xy(-92.2,326.8)),
  homes:place('Willow Lane Homes',front(home,0,1.15)),
  pier:place('Lantern Fishing Pier',boatPoint(dock,.1,-15.5)),
  shrine:place('Willow Shrine',POOL_EDGE),
  beach:place('Shell Pocket Beach',shorePoint(1.425,7.6)),
  hideout:place('Lantern Club Hideout',localPoint(hideout,.1,hideout.d/2-1.75)),
  camp:place('Ember Clearing Camp',xy(FIRE.x-1.7,FIRE.z+3.5)),
  cave:place('Sea Glass Grotto',DISTRICT.cave),
  tunnel:place('Porters’ Passage',DISTRICT.tunnel),
  rooftop:place('Highmere Roof Garden',RIDGE_CASTLE.gallery),
  arcade:place('Orpheum Penny Arcade',front(arcade,1.3,3.3)),
  yokocho:place('Komorebi Yokocho',YOKOCHO_MARKET.center),
  temple:place('Komorebi Temple',YOKOCHO_MARKET.templeTop),
  pineshrine:place('Pine Cedar Shrine',PINE_SHRINE.sanctuary),
};

// These optional Town Life-only footprints enclose major fixtures, not the public interaction points.
const caveYaw=Math.atan2(-DISTRICT.cave.x,-DISTRICT.cave.z),caveCos=Math.cos(caveYaw),caveSin=Math.sin(caveYaw);
const caveBoxes=[[-3,0,1.55,5.55],[3,0,1.55,5.55],[0,-2.55,6,1.05]];
const fixtures=[
  [DISTRICT.fountain,1.77], ...SHOPS.map(s=>[front(s.b,s.x,.78),s.width-.75,1.15]),
  [xy(DISTRICT.tunnel.x,DISTRICT.tunnel.z-1.68),8.65,.32],
  [xy(DISTRICT.tunnel.x,DISTRICT.tunnel.z+1.68),8.65,.32],
];
export const RAIL=Array.from({length:25},(_,i)=>railPoint(i/24));
export function townFixtureBlocked(p,r=.34){
  if(distance(p,DISTRICT.cave)<7){
    const dx=p.x-DISTRICT.cave.x,dz=p.z-DISTRICT.cave.z;
    const lx=dx*caveCos-dz*caveSin,lz=dx*caveSin+dz*caveCos;
    for(const [cx,cz,w,d] of caveBoxes){
      if(Math.hypot(Math.max(0,Math.abs(lx-cx)-w/2),Math.max(0,Math.abs(lz-cz)-d/2))<r)return true;
    }
  }
  if(p.x< -124||p.x>65||p.z<316||p.z>373)return false;
  for(const [q,a,b] of fixtures){
    if(b===undefined?distance(p,q)<a+r:
      Math.hypot(Math.max(0,Math.abs(p.x-q.x)-a/2),Math.max(0,Math.abs(p.z-q.z)-b/2))<r)return true;
  }
  if(p.x<RAIL[0].x-2||p.x>RAIL.at(-1).x+2)return false;
  for(let i=1;i<RAIL.length;i++){
    const a=RAIL[i-1],b=RAIL[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t)<1.17+r)return true;
  }
  return false;
}

const positions=new Map(),edges=new Map(),journeys=new Map();
function node(id,p,place,yaw=0){positions.set(id,{...p,place,yaw});edges.set(id,[]);}
function road(from,to,via=[]){
  const points=[positions.get(from),...via,positions.get(to)];
  const length=points.slice(1).reduce((n,p,i)=>n+distance(points[i],p),0);
  edges.get(from).push({to,via,length});edges.get(to).push({to:from,via:via.toReversed(),length});
}
function line(...ids){for(let i=1;i<ids.length;i++)road(ids[i-1],ids[i]);}
function journey(from,to){
  const key=from+':'+to;
  if(journeys.has(key))return journeys.get(key);
  const costs=new Map([[from,0]]),previous=new Map(),queue=new Set([from]);
  while(queue.size){
    let id;for(const n of queue)if(id===undefined||costs.get(n)<costs.get(id))id=n;
    queue.delete(id);if(id===to)break;
    for(const edge of edges.get(id)){
      const cost=costs.get(id)+edge.length;
      if(cost<(costs.get(edge.to)??Infinity)){
        costs.set(edge.to,cost);previous.set(edge.to,{id,edge});queue.add(edge.to);
      }
    }
  }
  const back=[];
  for(let id=to;id!==from;){const prev=previous.get(id);back.push(prev);id=prev.id;}
  const points=[positions.get(from)];
  for(const {edge} of back.reverse())points.push(...edge.via,positions.get(edge.to));
  const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
  const result={points,lengths,length:lengths.at(-1)};
  journeys.set(key,result);return result;
}
function onRoute(r,d,lane){
  let i=1;while(i<r.lengths.length-1&&r.lengths[i]<d)i++;
  const a=r.points[i-1],b=r.points[i],len=distance(a,b)||1,t=(d-r.lengths[i-1])/len;
  const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,side=lane*Math.min(1,d,r.length-d);
  return {x:a.x+(b.x-a.x)*t+dz*side,z:a.z+(b.z-a.z)*t-dx*side,yaw:Math.atan2(dx,dz)};
}

for(const s of SHOPS){
  node(s.key,TOWN_PLACES[s.key],s.key,0);
  node('staff-'+s.key,front(s.b,s.x+s.width*.32,1.96),s.key,pi);
  node('door-'+s.key,front(s.b,s.x+s.width*.46,2.38),'homes',pi);
  line(s.key,'staff-'+s.key,'door-'+s.key);
}
const cafe=SHOPS[0];
for(const side of [-1,1]){
  const id=side<0?'tea1':'tea2';
  node(id,front(cafe.b,cafe.x-1.6+side*.82,3.98),'cafe',side*pi/2);
  road('cafe',id);
}
node('home',localPoint(home,0,home.d/2-.7),'homes',0);
node('steps',TOWN_PLACES.homes,'homes',0);
node('flowers',front(home,-4.55,2.08),'homes',pi);
node('flowers2',front(home,4.3,2.1),'homes',pi);
const stair=VALLEY_STAIRS.find(s=>s.id==='valley-stair-2-0');
node('high',stair.b,'homes');node('low',stair.a,'square');
const entry=HOUSE_ACCESS.find(a=>a.building===home.id).path;
line('home','steps','flowers');road('steps','flowers2');
road('steps','high',[entry[1],entry[0]]);road('high','low',stair.path.slice(1,-1).reverse());
node('square',TOWN_PLACES.square,'square',1.45);
node('clockside',xy(-89.5,330.55),'square',pi);
node('eastseat',xy(-85.45,328),'square',-1.65);
node('southseat',xy(-87.25,324.15),'square',-.3);
node('bench',xy(DISTRICT.fountain.x-4.9,DISTRICT.fountain.z+.9),'square',pi/2);
road('square','bench');
for(const [a,b] of [['square','clockside'],['clockside','eastseat'],['eastseat','southseat'],['southseat','square']]){
  const c=DISTRICT.fountain,pa=positions.get(a),pb=positions.get(b);
  const dx=(pa.x+pb.x)/2-c.x,dz=(pa.z+pb.z)/2-c.z,len=Math.hypot(dx,dz);
  road(a,b,[xy(c.x+dx/len*3.55,c.z+dz/len*3.55)]);
}
node('cross',xy(-99.3,335.1),'square');line('square','cross','bakery');road('cross','cafe');
node('harborHome',localPoint(hideout,0,hideout.d/2-.68),'homes',pi);
const sideEntry=HOUSE_ACCESS.find(a=>a.building===hideout.id).path;
const angle=p=>Math.atan2(p.z/LAKE_STRETCH,p.x);
road('harborHome','cross',[...sideEntry.slice(0,3).reverse(),...Array.from({length:15},(_,i)=>
  shorePoint(angle(sideEntry[0])+(angle(positions.get('cross'))-angle(sideEntry[0]))*(i+1)/15,32))]);
node('junction',xy(-69.8,334),'square');line('eastseat','junction','low');
node('quay',shorePoint(1.798,10),'pier',pi);
road('southseat','quay',[xy(-84.85,321.3)]);
for(const [id,end] of [['netshed',1.754],['esplanade',1.864]]){
  node(id,shorePoint(end,10),'pier',pi);
  road('quay',id,Array.from({length:5},(_,i)=>shorePoint(1.798+(end-1.798)*(i+1)/6,10)));
}
node('dockland',boatPoint(dock,0,.12),'pier',pi);
road('quay','dockland',Array.from({length:10},(_,i)=>shorePoint(1.793-(1.793-dock.angle)*i/9,10)));
node('pier',TOWN_PLACES.pier,'pier',1.38);
node('rod1',boatPoint(dock,.25,-17.35),'pier',1.35);
node('rod2',boatPoint(dock,.2,-20.45),'pier',2.45);
line('dockland','pier','rod1','rod2');
node('yards',xy(-58.1,346.7),'station');
node('westgate',xy(-54.1,352.9),'station');
road('low','yards');road('yards','westgate',[xy(-58,351.8)]);
node('station',TOWN_PLACES.station,'station',pi);
node('station2',railPoint(.16,3.65),'station',pi);
node('station3',railPoint(.084,4.35),'station',pi);
node('station4',railPoint(.19,4.1),'station',pi);
node('porter',railPoint(.05,3.8),'station',pi);
node('date',railPoint(.218,3.62),'station',pi);
node('pairclock',xy(-86.1,330.7),'square',pi*.83);
node('lakeside',shorePoint(1.803,10),'pier',pi);
road('date','station4');road('eastseat','pairclock');road('quay','lakeside');
road('station3','porter');
line('westgate','station3','station','station2','station4');
node('school',TOWN_PLACES.school,'school',pi);
road('station4','school',[railPoint(.257,4.0)]);
node('sidegate',xy(-20.1,357.5),'school',0);
line('school','sidegate');
node('lesson1',xy(-20.35,361.1),'school',-pi/2);
node('lesson2',xy(-19.15,362),'school',-pi/2);
node('lesson3',xy(-19.4,363.05),'school',-pi/2);
node('teacher',xy(-21.05,360),'school',1.23);
for(let i=1;i<=3;i++)road('sidegate','lesson'+i);
road('sidegate','teacher');
for(let i=0;i<3;i++){
  const p=DISTRICT.pitch;node('play'+i,xy(p.x+(i-1)*3.1,p.z+(i===1?.9:-.8)),'school',i? -pi/2:pi/2);
  road('sidegate','play'+i,[xy(-17.8,361)]);
}
node('eastgate',railPoint(.85,3.65),'station');road('sidegate','eastgate',[railPoint(.58,3.8)]);
road('eastgate','ramen');road('eastgate','bookstore',[xy(40,356.5)]);
node('passage',TOWN_PLACES.tunnel,'tunnel',pi/2);road('eastgate','passage',[xy(31.95,359),xy(31.95,362.7)]);
node('depotcross',xy(40.9,346.8),'beach');road('eastgate','depotcross',[xy(40.3,355.4)]);
node('beach',TOWN_PLACES.beach,'beach',pi);road('depotcross','beach',[xy(44,338.7),xy(49,330)]);

const person=(id,name,role,coat,hair,skin,extra={})=>({id,name,role,coat,hair,skin,...extra});
export const RESIDENTS=[
  person('emi','Emi','baker',0xd6ac78,0x55403a,0xb87e59,{hat:'baker'}),
  person('ines','Ines','barista',0x648e7d,0x302a2b,0xa77455,{bun:true}),
  person('jun','Jun','cook',0x95584f,0x34302c,0xcf9469,{hat:'wrap'}),
  person('nell','Nell','bookseller',0x667c9c,0x8e6d54,0xc78d72,{glasses:true}),
  person('ivo','Ivo','fisher',0x778389,0x645953,0x9a6f53,{hat:'cap',pairLane:.42}),
  person('mae','Mae','fisher',0xc08b56,0x463331,0xc58a5d,{hat:'cap',pairLane:-.42}),
  person('hana','Hana','elder',0x917394,0xd5ccbb,0xb58165,{bun:true,scale:.94}),
  person('sol','Sol','elder',0x828668,0xb2aaa0,0x9f775e,{glasses:true,scale:.98}),
  person('mira','Mira','teacher',0x638d8d,0x503c2f,0xb3805e,{glasses:true}),
  person('tavi','Tavi','child',0x747fa5,0x332c29,0xb27b58,{scale:.72,child:0}),
  person('luz','Luz','child',0xce9460,0x59402f,0xc7946b,{scale:.69,child:1,bun:true}),
  person('pip','Pip','child',0x76a89b,0x794731,0xd8a27e,{scale:.76,child:2}),
  person('ash','Ash','porter',0x485c71,0x51463c,0x9b7052,{hat:'porter'}),
  person('lea','Lea','commuter',0xa56f81,0x473b32,0xc39779,{lane:.41,bun:true}),
  person('kit','Kit','commuter',0x68868c,0x5f4540,0xab7b58,{lane:-.41}),
  person('orin','Orin','visitor',0xb98253,0x614d43,0xc08a67,{hat:'cap'}),
];
const at=(m,stop,action,pose='idle')=>({m,stop,action,pose});
const returnHome=m=>at(m,'home','Heading indoors');
const tables=new Map();
function schedules(wet,festival){
  const key=Number(wet)+2*Number(festival);if(tables.has(key))return tables.get(key);
  const sheets=new Map(),gather=(time,where)=>at(time,where,'Watching the lanterns','watch');
  for(const [id,shop,open,close,work] of [
    ['emi','bakery',6,15,'Selling fresh bread'],['ines','cafe',7,18,'Pouring coffee'],
    ['jun','ramen',11,22,'Serving ramen'],['nell','bookstore',9,19,'Recommending books'],
  ]){
    const counter='staff-'+shop,label=shop==='ramen'?'ramen window':shop;
    const s=[returnHome(open*60-50),at(open*60-10,counter,'Opening the '+label,'serve'),
      at(open*60,counter,work,'serve'),at(close*60,counter,'Closing the '+label,'pack')];
    if(id==='emi')s.push(at(935,'eastseat','Taking a break'),festival?gather(1100,'southseat'):at(1005,'flowers2','Visiting Willow Lane'));
    if(id==='ines')s.push(festival?gather(1112,'eastseat'):at(1112,'station','Waiting for the train'));
    if(id==='nell'&&festival)s.push(gather(1175,'clockside'));
    s.push(returnHome((id==='emi'?(festival?1210:1040):id==='ines'?(festival?1230:1160):close*60+65)));
    sheets.set(id,s);
  }
  const offDuty=[at(1092,'netshed','Meeting after work'),at(1131,'esplanade','Watching the sunset together','watch')];
  sheets.set('ivo',[returnHome(259),at(309,'rod2','Fishing at the pier','fish'),at(576,'quay','Mending a net','pack'),
    at(679,'tea1','Having coffee','sit'),at(828,'rod2','Fishing at the pier','fish'),...offDuty,returnHome(1210)]);
  sheets.set('mae',[returnHome(285),at(342,'rod1','Fishing at the pier','fish'),at(643,'bakery','Buying bread'),
    at(666,'clockside','Checking the fish basket','pack'),at(713,'quay','Watching the boats'),
    at(780,'steps','Sorting the morning catch','pack'),at(977,'rod1','Fishing at the pier','fish'),...offDuty,returnHome(1212)]);
  sheets.set('hana',[at(397,'flowers','Checking the seedlings','water'),at(455,'flowers2',wet?'Sheltering the flowers':'Watering flowers','water'),
    at(542,'bench','Meeting an old friend','sit'),at(648,'bakery','Choosing a loaf'),at(670,'tea2','Sharing tea','sit'),
    at(755,'bench','Resting by the fountain','sit'),
    at(993,'flowers','Tending the window boxes','water'),...(festival?[gather(1105,'southseat')]:[]),returnHome(festival?1220:1090)]);
  sheets.set('sol',[returnHome(439),at(530,'clockside','Feeding the sparrows','feed'),at(615,'southseat','Talking with Hana'),
    at(733,'bookstore','Reading a new book','read'),at(923,'clockside','Watching the square','watch'),
    ...(festival?[gather(1090,'clockside')]:[]),returnHome(festival?1215:1040)]);
  sheets.set('mira',[returnHome(415),at(473,'teacher','Opening the classroom'),at(510,'teacher','Teaching a lesson','teach'),
    at(720,'school','On lunch duty'),at(769,'teacher','Teaching a lesson','teach'),at(930,'school','Locking up school'),
    at(980,'station4','Waiting for the train'),returnHome(1095)]);
  for(let i=0;i<3;i++){
    const lesson='lesson'+(i+1),play='play'+i,match=m=>at(m,play,'Playing football','football');
    sheets.set(['tavi','luz','pip'][i],[returnHome(444+i*2),at(496+i,lesson,'Unpacking a school bag','pack'),
      at(510,lesson,'Studying at school','study'),wet?at(724,lesson,'Drawing in the classroom','read'):match(724),
      at(768,lesson,'Studying at school','study'),wet?at(911+i,lesson,'Reading under cover','read'):match(911+i),
      at(970+i,['station2','station3','station4'][i],'Waiting for the school train','watch'),
      ...(festival?[gather(1097+i,['eastseat','clockside','square'][i])]:[]),returnHome((festival?1207:1032)+i*4)]);
  }
  sheets.set('ash',[at(335,'porter','Unlocking the station'),at(356,'porter','Checking the timetable','read'),
    at(555,'station4','Flagging the shuttle','signal'),at(692,'ramen','Eating lunch'),at(762,'station3','Checking tickets','serve'),
    at(952,'porter','Meeting the school train','signal'),at(1120,'porter','Flagging the shuttle','signal'),
    at(1306,'porter','Closing the station'),returnHome(1358)]);
  for(const [i,id] of ['lea','kit'].entries()){
    const waiting=i?'station2':'station',meeting=i?'station4':'station3';
    sheets.set(id,[returnHome(409+i*3),at(463+i,waiting,'Catching the morning train'),at(478+i,meeting,'Boarding the shuttle'),
      // Commuters spend the working day beyond the modeled line.
      at(480,meeting,'Away at work','away'),at(1044,'date','Meeting at the station'),
      at(1093,'pairclock','Walking together','watch'),
      festival?gather(1133,'lakeside'):at(1133,'lakeside','Watching the lake together','watch'),returnHome(1257+i*2)]);
  }
  const doors={emi:'door-bakery',jun:'door-ramen',nell:'door-bookstore',mae:'harborHome',sol:'harborHome',pip:'door-ramen',kit:'harborHome'};
  for(const [id,rows] of sheets){
    if(rows[0].action==='Heading indoors')rows[0].action='Leaving home';
    for(const row of rows)if(row.stop==='home'&&doors[id])row.stop=doors[id];
  }
  tables.set(key,sheets);return sheets;
}
function ballRun(i,m){
  const a=(m%6)/6*2*pi+i*2*pi/3;
  return {x:Math.sin(a)*1.7,z:Math.sin(a*2)*.79,yaw:Math.atan2(Math.cos(a)*1.7,Math.cos(2*a)*1.58)};
}
export function residentsAt(now){
  if(!now)return [];
  const m=minutes(now),wet=/rain|storm|shower|snow/i.test(now.weather),sheets=schedules(wet,!!now.festival),active=[];
  for(const p of RESIDENTS){
    const person={id:p.id,name:p.name,role:p.role,visible:true,walking:false};
    if(p.id==='orin'){
      const finds=now.finds||[],known=['camp','cave'].filter(k=>finds.includes(k));
      if(known.length&&m>=990&&m<1240){
        const k=known[Math.abs(Math.trunc(now.day||0))%known.length],q=TOWN_PLACES[k];
        active.push({...person,x:q.x+1.1,z:q.z+.25,yaw:-1.55,place:k,action:'Sketching the shore',pose:'read'});
      }
      continue;
    }
    const rows=sheets.get(p.id);
    if(m<rows[0].m||m>=rows.at(-1).m)continue;
    let i=0;while(i+1<rows.length&&rows[i+1].m<=m)i++;
    const a=rows[i],b=rows[i+1],spot=positions.get(a.stop),to=positions.get(b.stop);
    if(a.pose==='away')continue;
    const r=journey(a.stop,b.stop),speed=p.role==='elder'?2.15:p.role==='child'?3.3:2.8;
    const span=Math.min(r.length/speed,(b.m-a.m)*.86),depart=b.m-span;
    const eveningPier=!!p.pairLane&&(a.stop==='netshed'||a.stop==='esplanade');
    if(span>0&&m>=depart){
      const together=p.role==='commuter'&&(a.stop==='date'||a.stop==='pairclock')||a.stop==='netshed';
      const action=together?'Walking together':'Walking to '+TOWN_PLACES[to.place].name;
      active.push({...person,...onRoute(r,Math.min(r.length,(m-depart)/span*r.length),eveningPier?p.pairLane:p.lane||0),
        walking:true,place:to.place,action,pose:'walk'});continue;
    }
    if(a.action==='Leaving home')continue;
    let {x,z,yaw}=spot;
    if(eveningPier||p.role==='commuter'&&a.m>=1044){
      const offset=eveningPier?p.pairLane:p.lane;x+=Math.cos(yaw)*offset;z-=Math.sin(yaw)*offset;
    }
    if(a.pose==='football'){
      const d=ballRun(p.child,m),ramp=Math.min(1,(m-a.m)/.7,(depart-m)/.7);
      x+=d.x*ramp;z+=d.z*ramp;yaw=d.yaw;person.walking=true;
    }
    const betweenTrains=a.pose==='signal'&&m%30>=2&&m%30<23;
    active.push({...person,x,z,yaw,place:spot.place,action:betweenTrains?'Checking the timetable':a.action,pose:betweenTrains?'read':a.pose});
  }
  return active;
}
