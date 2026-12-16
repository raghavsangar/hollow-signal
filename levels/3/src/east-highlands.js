const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=clamp(t);return x*x*(3-2*x);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createEastHighlands(shorePoint,rawHeight){
  const level=68.0; // Flat sunlit highland valley plateau above Stillwater Lake
  const riverY=66.45;

  // ── 1. PLAYABLE BOUNDARY (Extends cleanly eastwards from x=598 to x=1130 inside z=-170..+450) ──
  const EAST_MAX_X=1130;
  function inBounds(x,z,pad=0){
    if(x<-598+pad||Math.abs(z)>598-pad)return false;
    if(x<=598-pad)return true;
    return x<=EAST_MAX_X-pad && z>=-170+pad && z<=450-pad;
  }

  // ── 2. PASS ROAD CONNECTING STILLWATER TERRACE_ROADS[2] -> HIGHLAND TOWNSHIP & FARMLANDS ──
  const r2Hit=shorePoint(0.355,150),r2Y=rawHeight(r2Hit.x,r2Hit.z);
  const passWidth=8.4;
  const passRoad=[
    {...r2Hit,y:r2Y},
    {x:528,z:152,y:53.5},
    {x:572,z:152,y:66.4},
    {x:608,z:152,y:level},
    {x:765,z:152,y:level},
    {x:925,z:148,y:level},
    {x:985,z:148,y:level},
  ];
  const southStreet=[
    {x:608,z:152,y:level},
    {x:640,z:152,y:level},
    {x:640,z:212,y:level},
    {x:765,z:212,y:level},
    {x:925,z:210,y:level},
    {x:985,z:204,y:level},
  ];
  // Biking lanes bisecting the paddies
  const farmMainRoad=[
    {x:640,z:212,y:level},{x:640,z:316,y:level},
    {x:955,z:316,y:level},{x:955,z:210,y:level},
  ];
  const farmCrossRoad=[{x:795,z:212,y:level},{x:795,z:405,y:level}];

  // ── 3. UPPER HIGHLAND RIVER (Flows west from calm emerald vista basin x=1280 -> East Stream 504,209) ──
  const riverPts=[
    {x:1280,z:154,w:68},{x:1160,z:156,w:46},{x:1072,z:158,w:36},{x:1005,z:166,w:30},
    {x:950,z:170,w:22},{x:925,z:172,w:11},{x:860,z:177,w:9},
    {x:810,z:180,w:7},{x:765,z:180,w:6},{x:700,z:182,w:6.5},
    {x:640,z:182,w:5.4},{x:595,z:186,w:6},{x:550,z:196,w:10},
    {x:504,z:209,w:7},
  ].map(p=>({...p,y:riverY-1.25*ease((595-p.x)/91)}));
  function riverAt(x){
    const i=riverPts.findIndex(p=>p.x<=x);
    if(i<=0)return riverPts[i===0?0:riverPts.length-1];
    const a=riverPts[i-1],b=riverPts[i],t=(x-a.x)/(b.x-a.x);
    return {x,z:mix(a.z,b.z,t),w:mix(a.w,b.w,t),y:mix(a.y,b.y,t)};
  }
  const bankSteps=[[646,-1],[670,1],[738,-1],[781,1],[820,-1],[902,1]].map(([x,side])=>{
    const r=riverAt(x);
    return {x,z:r.z+side*r.w/2,side,w:3.2,run:3.6};
  });

  // ── 4. THREE KYOTO BRIDGES + EAST SAKURA HORIZON VISTA BRIDGE (copilot-image-3b513c.png) ──
  const crossing=(id,name,x,z,len,width)=>({id,name,x,z,len,width,arch:1.08*len/28,yaw:0,style:'stone'});
  const bridges=[
    crossing('kyoto-west-bridge','Kiri Stone Bridge',640,182,28,6),
    crossing('kyoto-crimson-bridge','Momiji Bridge',765,180,28,4.2),
    crossing('highland-east-bridge','Gion Bridge',925,172,30,4.4),
  ];
  const vistaBridge=crossing('sakura-vista-bridge','Sakura Horizon Bridge',1072,158,42,4.6);
  const allBridges=[...bridges,vistaBridge];
  const bridgeLinks=[
    ...bridges.flatMap(b=>[
      [{x:b.x,z:152,y:level},{x:b.x,z:b.z-b.len/2,y:level}],
      [{x:b.x,z:b.z+b.len/2,y:level},{x:b.x,z:212,y:level}],
    ]),
    [{x:985,z:148,y:level},{x:1072,z:130,y:level},{x:1072,z:vistaBridge.z-vistaBridge.len/2,y:level}],
    [{x:985,z:204,y:level},{x:1072,z:192,y:level},{x:1072,z:vistaBridge.z+vistaBridge.len/2,y:level}],
  ];
  const stationRoad=[
    {x:795,z:246.5,y:level},{x:845,z:246.5,y:level},{x:845,z:239.2,y:level},
  ];
  const stationTownLink=[
    {x:845,z:212.0,y:level},{x:845,z:227.6,y:level},
  ];
  const roads=[passRoad,southStreet,farmMainRoad,farmCrossRoad,stationRoad,stationTownLink,...bridgeLinks];

  // ── 5. SACRED RIVER TORII GATE + FISHING DECKS (copilot-image-f5ca22, b06db3) ──
  const riverTorii={x:1006,z:166,y:riverY,yaw:-Math.PI/2,span:10.5,height:12.0};
  const fishingDecks=[
    {id:'west-fishing-deck',name:'Kiri Riverside Jetty',x:695,z:179.6,w:5.6,d:3.6,y:67,bankZ:174,rampW:2.6,side:1},
    {id:'mid-fishing-deck',name:'Maple Pool Jetty',x:840,z:181.5,w:5.8,d:4.2,y:67,bankZ:185.9,rampW:2.6,side:-1},
    {id:'east-fishing-deck',name:'Torii Overlook Deck',x:968,z:180,w:6.2,d:5.6,y:67,bankZ:185.6,rampW:2.8,side:-1},
  ];

  // ── 6. KYOTO-STYLED TOWNHOUSES + DEDICATED KIRI SHOPPING ALLEY (Shōtengai, copilot-image-1f85bf.png) ──
  const houses=[];
  const houseNames=[
    'Kiri Tea House','Kamogawa Inn','Momiji Crafts','Kyoto Noodle Parlor',
    'Yatsuhashi Bakery','Cedar Lanterns','Misty Silk Shop','Valley Rice Merchant',
    'Sora Kimono','Tofu & Yuba','Uji Matcha Room','Takayama Pottery',
    'Highland Sake Hall','River Stone Bath','Sakura Confection','Mountain Map Room',
    'Autumn Timber Guild','Shoji Paperworks','Golden Paddy Mill','Koi Garden Villa',
    'Gion Spice Stall','Kamo Soba House','Bamboocraft Guild','Evening Lantern Inn',
  ];
  const northSpecs=[604,619,658,673,688,704,720,731,784,800,822,860].map(x=>[x,141]);
  const southSpecs=[604,619,658,673,688,704,720,731,746,782,805,892].map(x=>[x,221]);
  northSpecs.forEach(([hx,hz],i)=>houses.push({
    id:`kyoto-n-${i}`,x:hx,z:hz,w:12.6,d:9.2,yaw:0,y:level,
    open:i%3===0,copperRoof:i%3===1,name:houseNames[i],
  }));
  southSpecs.forEach(([hx,hz],i)=>houses.push({
    id:`kyoto-s-${i}`,x:hx,z:hz,w:12.6,d:9.2,yaw:Math.PI,y:level,
    open:i%3===1,copperRoof:i%3===2,name:houseNames[i+12],
  }));
  const canalHomes=[
    ...[606,619,659,672,685,704,718,732,782,796,810,851,865,879,893].map(x=>[x,-1]),
    ...[607,621,659,681,695,709,723,737,794,808,822,867,881,895,909].map(x=>[x,1]),
  ].map(([x,side],i)=>{
    const r=riverAt(x),d=8+i%3*.6;
    const z=r.z+side*(r.w/2+4.4+d/2);
    const gardenZ=side<0?Math.min(156,z-d/2-1.4):208;
    return {x,z,y:level,w:10.6+i%3*.45,d,yaw:side<0?Math.PI:0,gardenZ};
  });
  const springs=[[613,147.1],[666,147.4],[713,214.9],[792,146.9],[808,214.9],[851.5,146.8],[885,214.9]];
  const waterwheel={x:683,z:riverAt(683).z-2.15};
  const shrineGate={x:924.2,z:132,y:level};
  const postbox={x:635.9,z:166.8};
  const vistaHomes=[946,962,979,995,1012,1028,1054,1074,1091,1110].map((x,i)=>({
    x,z:136-Math.max(0,x-985)*.21-i%3,y:level,w:10+i%3,d:9,yaw:0,
  }));

  const shoppingAlley={
    x0:742,x1:838,z:123.5,width:4.8,
    links:[[{x:743,z:152,y:level},{x:743,z:123.5,y:level}],[{x:837,z:152,y:level},{x:837,z:123.5,y:level}]],
    shops:[
      ...[754,768,782,796,810,824].map((x,i)=>({id:`shop-n-${i}`,x,z:117.2,w:12.4,d:8.2,yaw:0,y:level,
        name:['Kiri Books','Matcha Crafts','Washi Prints','Cedar Fans','Kyoto Ceramics','Sora Lanterns'][i]})),
      ...[754,768,782,796,810,824].map((x,i)=>({id:`shop-s-${i}`,x,z:129.8,w:12.4,d:8.2,yaw:Math.PI,y:level,
        name:['Momiji Sweets','Indigo Textiles','Mountain Teas','Omiyage Gifts','Woodblock Art','Tofu Kitchen'][i]})),
    ],
  };

  // ── 7. KIRI RAILWAY STATION & SCENIC HIGHLAND RAIL CORRIDOR (copilot-image-7032ce.png) ──
  const station={
    name:'Kiri Highlands Station',
    trackZ:237.0,x0:575,x1:1138,
    platX0:814,platX1:876,
    northPlat:{x:845,z:230.8,w:62,d:5.2,y:level+.85},
    stairs:{x0:841.0,x1:849.0,z0:235.0,z1:233.4,y0:level,y1:level+.85},
    northStairs:{x0:841.0,x1:849.0,z0:226.4,z1:228.2,y0:level,y1:level+.85},
    ramp:{x0:806,x1:814,z0:229.0,z1:232.6,y0:level,y1:level+.85},
    train:{x:819,z:235.6,cars:2,carLen:17.2,w:2.9},
    crossings:[640,795,845,955],
    road:stationRoad,
  };

  // ── 8. GOLDEN RICE PADDIES & EMBEDDED FARMLAND COTTAGE LANE (copilot-image-d2f526.png) ──
  const farmlands=[
    {x:716,z:279,w:142,d:58},{x:874,z:279,w:142,d:58},
    {x:716,z:365,w:142,d:84},{x:874,z:332,w:142,d:20},{x:874,z:396,w:142,d:28},
  ];
  const cottageLane={
    path:[{x:795,z:358,y:level},{x:832,z:355.5,y:level},{x:875,z:360.5,y:level},{x:915,z:356,y:level},{x:955,z:358,y:level}],
    cottages:[
      {id:'farm-cottage-1',x:824,z:346.8,w:9.6,d:7.6,yaw:0,y:level},
      {id:'farm-cottage-2',x:862,z:348.5,w:10.2,d:7.8,yaw:0,y:level},
      {id:'farm-cottage-3',x:904,z:346.6,w:9.8,d:7.6,yaw:0,y:level},
      {id:'farm-cottage-4',x:828,z:368.5,w:9.6,d:7.6,yaw:Math.PI,y:level},
      {id:'farm-cottage-5',x:874,z:371.2,w:10.4,d:7.8,yaw:Math.PI,y:level},
      {id:'farm-cottage-6',x:918,z:368.0,w:9.8,d:7.6,yaw:Math.PI,y:level},
    ],
  };
  const farmSheds=[
    {id:'farm-shed-w',x:660,z:304,w:7.2,d:5.4,yaw:0,y:level},
  ];
  const farmHomes=[650,667,682,703,732,749,766,813,828,861,894,911,930,945].map((x,i)=>({
    x,z:423+(i*13%11),y:level,w:9+i%3,d:8,yaw:Math.PI,
  }));

  // ── 9. DENSE SACRED NORTH FOREST & 3 ANCIENT SHIMENAWA SHRINES (copilot-image-e9908b.png) ──
  const forestBox={x0:575,x1:1035,z0:-145,z1:106};
  const forestShrines=[
    {id:'forest-shrine-west',name:'Moss Cedar Sanctuary',x:655,z:42,yaw:0,y:level+.8,tree:{x:666,z:32,r:1.7}},
    {id:'forest-shrine-mid',name:'Ancient Goshinboku Shrine',x:785,z:-28,yaw:0.22,y:level+1.4,tree:{x:774,z:-36,r:1.95}},
    {id:'forest-shrine-east',name:'Mist Ridge Shrine',x:920,z:36,yaw:-0.18,y:level+.9,tree:{x:931,z:26,r:1.75}},
  ];
  const forestPaths=[
    [{x:640,z:152,y:level},{x:648,z:95,y:level+.4},{x:655,z:50,y:level+.8}],
    [{x:655,z:42,y:level+.8},{x:718,z:6,y:level+1.1},{x:785,z:-20,y:level+1.4}],
    [{x:785,z:-28,y:level+1.4},{x:855,z:6,y:level+1.1},{x:920,z:44,y:level+.9},{x:925,z:148,y:level}],
  ];

  // ── 9. COLLISION SOLIDS (Houses, bridges, fishing decks, shrine halls, sacred trees, farm sheds) ──
  const solids=[];
  const addBox=(x,z,w,d,h,y,kind,yaw=0)=>solids.push({x,z,w,d,yaw,height:h,y,type:'box',solid:true,kind});
  const verge=passWidth/2+.55;
  const passRails=[-1,1].map(side=>{
    const points=[];
    for(let x=497;x<600;x+=2.5){
      const z=152+Math.max(0,528-x)*.341+side*verge,prev=points.at(-1);
      if(prev){
        const dx=x-prev.x,dz=z-prev.z;
        addBox(x-dx/2,z-dz/2,Math.hypot(dx,dz),.13,.88,roadGrade(x-dx/2,z-dz/2).y,'pass-rail',Math.atan2(-dz,dx));
      }
      points.push({x,z});
    }
    return {side,points};
  });
  for(const b of allBridges){
    for(const side of [-1,1])addBox(b.x+side*(b.width/2-.16),b.z,.32,b.len,1.2,level,'highland-bridge-rail');
  }
  for(const h of houses){
    if(!h.open){
      addBox(h.x,h.z,h.w,h.d,7.4,h.y,'kyoto-house');
    }else{
      const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
      const lw=(u,v)=>({x:h.x+u*c+v*s,z:h.z-u*s+v*c});
      for(const [u,v,w,d] of [[-h.w/2,0,.35,h.d],[h.w/2,0,.35,h.d],[0,-h.d/2,h.w,.35],
        [-3.4,h.d/2,4.8,.35],[3.4,h.d/2,4.8,.35]]){
        const p=lw(u,v);addBox(p.x,p.z,w,d,6.8,h.y,'kyoto-house-wall',h.yaw);
      }
      const tbl=lw(-2.4,-1.0);addBox(tbl.x,tbl.z,1.5,1.2,.8,h.y,'furniture',h.yaw);
    }
  }
  for(const sh of farmSheds)addBox(sh.x,sh.z,sh.w,sh.d,4.2,sh.y,'farm-shed',sh.yaw);
  for(const h of [...canalHomes,...farmHomes,...vistaHomes]){
    addBox(h.x,h.z,h.w,h.d,6,h.y,'village-house');
    if(h.gardenZ)for(const side of [-1,1])addBox(h.x+side*3.55,h.gardenZ,3.65,.44,.8,h.y,'garden-wall');
  }
  for(const [x,z] of springs)addBox(x,z,2.4,1.8,1,level,'spring-basin');
  for(const side of [-1,1]){
    addBox(shrineGate.x+side*5,shrineGate.z,4,5,12,level,'shrine-gate');
    addBox(shrineGate.x+side*10,shrineGate.z+3.25,6,1,2.7,level,'shrine-wall');
    addBox(646+side*2.1,171,.44,.44,4,level,'stone-torii');
  }
  addBox(postbox.x,postbox.z,.65,.65,1.5,level,'postbox');
  addBox(waterwheel.x,waterwheel.z,4.2,2.9,4,riverY,'mill-wheel');
  for(const sp of shoppingAlley.shops)addBox(sp.x,sp.z,sp.w,sp.d,6.4,sp.y,'kyoto-shop',sp.yaw);
  for(const ct of cottageLane.cottages)addBox(ct.x,ct.z,ct.w,ct.d,5.8,ct.y,'farm-cottage',ct.yaw);
  // Railway station two-story concourse walls & parked KiHa train (center x=841..849 open on BOTH track & town sides!)
  addBox(station.northPlat.x-10.5,station.northPlat.z-1.9,13.0,.5,6.2,station.northPlat.y,'station-hall');
  addBox(station.northPlat.x+10.5,station.northPlat.z-1.9,13.0,.5,6.2,station.northPlat.y,'station-hall');
  addBox(station.northPlat.x-10.5,station.northPlat.z-2.5,13.0,.5,6.2,station.northPlat.y,'station-hall');
  addBox(station.northPlat.x+10.5,station.northPlat.z-2.5,13.0,.5,6.2,station.northPlat.y,'station-hall');
  addBox(station.train.x,station.train.z,station.train.cars*station.train.carLen+.6,station.train.w,4.2,level,'highland-train');
  for(const dk of fishingDecks){
    for(const s of [-1,1])addBox(dk.x+s*(dk.w/2-.12),dk.z,.24,dk.d,1.1,dk.y,'fishing-deck-rail');
    addBox(dk.x,dk.z+dk.side*(dk.d/2-.12),dk.w,.24,1.1,dk.y,'fishing-deck-rail');
  }
  for(const fs of forestShrines){
    addBox(fs.x,fs.z-1.8,4.2,3.4,4.4,fs.y,'forest-shrine',fs.yaw);
    solids.push({x:fs.tree.x,z:fs.tree.z,radius:fs.tree.r,height:26,y:fs.y-1,type:'circle',solid:true,kind:'goshinboku'});
  }
  for(const s of [-1,1]){
    solids.push({x:riverTorii.x,z:riverTorii.z+s*(riverTorii.span/2),radius:.55,height:riverTorii.height,y:riverY-2,type:'circle',solid:true,kind:'river-torii'});
  }

  // ── 10. FOREST TREE PLACEMENT (Dense north woods ~580 trees avoiding paths, houses, river & shrines) ──
  const forestTrees=[];
  let seed=891247;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const segDist=(px,pz,a,b)=>{
    const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
    const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2);
    return Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
  };
  const pathClear=(px,pz,paths,minD)=>{
    for(const p of paths)for(let i=1;i<p.length;i++)if(segDist(px,pz,p[i-1],p[i])<minD)return false;
    return true;
  };
  for(let i=0;i<2400&&forestTrees.length<540;i++){
    const tx=mix(forestBox.x0,forestBox.x1,rnd()),tz=mix(forestBox.z0,forestBox.z1,rnd());
    if(!pathClear(tx,tz,forestPaths,6.5))continue;
    if(forestShrines.some(fs=>Math.hypot(tx-fs.x,tz-fs.z)<11||Math.hypot(tx-fs.tree.x,tz-fs.tree.z)<7.5))continue;
    if(houses.some(h=>Math.hypot(tx-h.x,tz-h.z)<12))continue;
    const r=.42+rnd()*.45,h=22+rnd()*14;
    forestTrees.push({x:tx,z:tz,radius:r,height:h,angle:rnd()*6.28});
    solids.push({x:tx,z:tz,radius:r,height:h,y:level,type:'circle',solid:true,kind:'highland-tree'});
  }

  // ── 11. HEIGHT & TERRAIN BLENDING ──
  function riverSample(px,pz){
    let best=null;
    for(let i=1;i<riverPts.length;i++){
      const a=riverPts[i-1],b=riverPts[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
      const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2);
      const d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz),w=mix(a.w,b.w,t),y=mix(a.y,b.y,t);
      if(!best||d-w/2<best.edge)best={d,w,y,edge:d-w/2};
    }
    return best;
  }

  function terrain(px,pz,y,roadDistance){
    if(px<460||px>1350||pz<-280||pz>620)return y;
    let h=y;
    if(px>525){
      const eastMask=ease((px-568)/28);
      // Carry the fields to the ridge mesh rather than raising a cliff behind the farmhouses.
      const platEdge=Math.max(570-px,px-1250,-165-pz,pz-590);
      const platW=(1-ease(Math.max(0,platEdge)/45))*eastMask;
      h=mix(y,level,platW);
      // Gentle northern forest knoll undulation (flattened cleanly around shrine glades)
      if(pz<108&&px>570&&px<1060){
        const fw=ease((108-pz)/32)*platW;
        const knoll=level+1.2*(1-Math.min(1,pz/108))+Math.sin(px*.022)*Math.cos(pz*.028)*1.1;
        h=mix(h,knoll,fw);
      }
      // Flatten forest shrine clearings & paths smoothly over 20m radius
      for(const fs of forestShrines){
        const d=Math.hypot(px-fs.x,pz-fs.z);
        if(d<22)h=mix(h,fs.y,1-ease(Math.max(0,d-9)/13));
      }
      for(const fp of forestPaths)for(let i=1;i<fp.length;i++){
        const a=fp[i-1],b=fp[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<7)h=mix(h,mix(a.y,b.y,t),1-ease(Math.max(0,d-2.6)/4.4));
      }
      // Carve Upper Highland River channel cleanly below dressed stone embankments all the way through canyon
      if(pz>90&&pz<245&&px<1250){
        const rv=riverSample(px,pz);
        if(rv&&rv.edge<6){
          const masonry=ease((px-585)/13)*(1-ease((px-937)/18));
          const cut=(1-ease((rv.edge-1.5*masonry)/mix(4.5,2,masonry)))*ease((px-545)/25);
          h=mix(h,rv.y-2.2,cut);
        }
      }
      // Gentle valley borders far outside the road & farmlands
      if(pz>480)h+=(pz-480)*.04*eastMask;
      if(pz<-210)h+=(-210-pz)*.18*eastMask;
    }
    // Smooth wide pass road connecting TERRACE_ROADS[2] -> Highland plateau (x=470..615, z=105..210)
    if(pz>105&&pz<215&&px>=474&&px<=618){
      let closest=Infinity,passY=h;
      for(let i=1;i<passRoad.length;i++){
        const a=passRoad[i-1],b=passRoad[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<closest){closest=d;passY=mix(a.y,b.y,t);}
      }
      // Both terrain grids need a full cell of level shoulder beyond the asphalt.
      const shoulder=passWidth/2+2.6;
      const blend=ease((px-484)/12)*(1-ease((px-590)/16));
      const weight=mix(ease((roadDistance-4)/4.2),1,blend)*(1-ease((closest-shoulder)/(25-shoulder)));
      h=mix(h,passY,weight);
    }
    return h;
  }

  function deckHeight(px,pz,includeBank=true){
    if(px<580||px>1110||pz<120||pz>250)return -Infinity;
    const gateZ=Math.abs(pz-shrineGate.z);
    if(Math.abs(px-shrineGate.x)<7&&gateZ<5)return level+Math.min(.8,(5-gateZ)*.32);
    for(const b of allBridges){
      if(Math.abs(px-b.x)<=b.width/2&&Math.abs(pz-b.z)<=b.len/2){
        const u=(pz-b.z)/(b.len/2);
        return level+b.arch*(1-u*u);
      }
    }
    if(Math.abs(px-station.northPlat.x)<=station.northPlat.w/2&&Math.abs(pz-station.northPlat.z)<=station.northPlat.d/2){
      return station.northPlat.y;
    }
    if(px>=station.stairs.x0&&px<=station.stairs.x1&&pz>=station.stairs.z1&&pz<=station.stairs.z0){
      return mix(station.stairs.y0,station.stairs.y1,(station.stairs.z0-pz)/(station.stairs.z0-station.stairs.z1));
    }
    if(px>=station.northStairs.x0&&px<=station.northStairs.x1&&pz>=station.northStairs.z0&&pz<=station.northStairs.z1){
      return mix(station.northStairs.y0,station.northStairs.y1,(pz-station.northStairs.z0)/(station.northStairs.z1-station.northStairs.z0));
    }
    if(px>=station.ramp.x0&&px<=station.ramp.x1&&pz>=station.ramp.z0&&pz<=station.ramp.z1){
      return mix(station.ramp.y0,station.ramp.y1,(px-station.ramp.x0)/(station.ramp.x1-station.ramp.x0));
    }
    for(const dk of fishingDecks){
      if(Math.abs(px-dk.x)<=dk.w/2&&Math.abs(pz-dk.z)<=dk.d/2)return dk.y;
      const r0=Math.min(dk.z-dk.side*dk.d/2,dk.bankZ),r1=Math.max(dk.z-dk.side*dk.d/2,dk.bankZ);
      if(Math.abs(px-dk.x)<=dk.rampW/2&&pz>=r0&&pz<=r1){
        const t=clamp((pz-dk.bankZ)/((dk.z-dk.side*dk.d/2)-dk.bankZ));
        return mix(level,dk.y,t);
      }
    }
    // The masonry caps and inset treads span the excavated terrain mesh.
    if(includeBank&&px>=598&&px<=937&&pz>=155&&pz<=200){
      const r=riverAt(px),edge=Math.abs(pz-r.z)-r.w/2;
      if(edge>=0&&edge<6){
        for(const st of bankSteps){
          if(Math.abs(px-st.x)<st.w/2&&st.side*(pz-r.z)>0&&edge<st.run)
            return mix(riverY+.18,level,edge/st.run);
        }
        return level;
      }
    }
    return -Infinity;
  }

  function waterway(p,radius=0){
    if(p.x<510||p.x>1140||p.z<125||p.z>230)return false;
    if(deckHeight(p.x,p.z,false)>riverY)return false;
    const rv=riverSample(p.x,p.z);
    return !!(rv&&rv.d<rv.w/2-.2+radius);
  }

  function roadGrade(px,pz){
    let bestD=Infinity,bestY=level;
    for(const road of roads)for(let i=1;i<road.length;i++){
      const a=road[i-1],b=road[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
      const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
      if(d<bestD){bestD=d;bestY=mix(a.y,b.y,t);}
    }
    for(const b of allBridges){
      const d=Math.abs(px-b.x);
      if(Math.abs(pz-b.z)<=b.len/2&&d<bestD){bestD=d;bestY=deckHeight(b.x,pz);}
    }
    return {distance:bestD,y:bestY};
  }

  const bikeSpawns=[
    {x:632,z:158,yaw:Math.PI/2},
    {x:648,z:226,yaw:Math.PI},
    {x:795,z:310,yaw:-Math.PI/2},
    {x:920,z:144,yaw:0},
  ];

  return {
    name:'Kiri Highlands',EAST_MAX_X,level,riverY,inBounds,
    roads,passRoad,passWidth,verge,passRails,southStreet,farmMainRoad,farmCrossRoad,
    riverPts,riverAt,bankSteps,bridges,vistaBridge,allBridges,riverTorii,fishingDecks,houses,shoppingAlley,station,farmlands,cottageLane,farmSheds,
    canalHomes,farmHomes,vistaHomes,springs,waterwheel,shrineGate,postbox,
    forestBox,forestShrines,forestPaths,forestTrees,bikeSpawns,
    solids,terrain,deckHeight,waterway,roadGrade,
  };
}
