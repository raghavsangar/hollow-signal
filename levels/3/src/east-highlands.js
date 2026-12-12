const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=clamp(t);return x*x*(3-2*x);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createEastHighlands(shorePoint,rawHeight){
  const level=68.0; // Flat sunlit highland valley plateau above Stillwater Lake
  const riverY=65.8; // Water level 2.2m below dressed stone embankments

  // ── 1. PLAYABLE BOUNDARY (Extends cleanly eastwards from x=598 to x=1130 inside z=-170..+450) ──
  const EAST_MAX_X=1130;
  function inBounds(x,z,pad=0){
    if(x<-598+pad||Math.abs(z)>598-pad)return false;
    if(x<=598-pad)return true;
    return x<=EAST_MAX_X-pad && z>=-170+pad && z<=450-pad;
  }

  // ── 2. PASS ROAD CONNECTING STILLWATER TERRACE_ROADS[2] -> HIGHLAND TOWNSHIP & FARMLANDS ──
  const r2Hit=shorePoint(0.355,150),r2Y=rawHeight(r2Hit.x,r2Hit.z);
  const passRoad=[
    {...r2Hit,y:r2Y},
    {x:528,z:152,y:53.5},
    {x:572,z:152,y:66.4},
    {x:608,z:152,y:level},
    {x:765,z:152,y:level},
    {x:925,z:148,y:level},
    {x:985,z:142,y:level},
  ];
  const southStreet=[
    {x:608,z:152,y:level},
    {x:640,z:152,y:level},
    {x:640,z:212,y:level},
    {x:765,z:212,y:level},
    {x:925,z:210,y:level},
    {x:985,z:204,y:level},
  ];
  // Straight biking lanes bisecting the golden rice paddies (copilot-image-d4c219.png)
  const farmMainRoad=[
    {x:640,z:212,y:level},{x:640,z:316,y:level},
    {x:955,z:316,y:level},{x:955,z:210,y:level},
  ];
  const farmCrossRoad=[{x:795,z:212,y:level},{x:795,z:405,y:level}];

  // ── 3. UPPER HIGHLAND RIVER (Flows west from distant mountain canyon x=1225 -> East Stream 504,209) ──
  const riverPts=[
    {x:1280,z:145,w:68},{x:1140,z:150,w:48},{x:1050,z:160,w:36},{x:1005,z:166,w:32},
    {x:950,z:170,w:24},{x:925,z:172,w:18},{x:860,z:177,w:17},
    {x:810,z:180,w:16},{x:765,z:180,w:16},{x:700,z:182,w:17},
    {x:640,z:182,w:16},{x:595,z:186,w:14},{x:550,z:196,w:10},
    {x:504,z:209,w:7},
  ].map((p,i,a)=>({...p,y:mix(66.15,65.2,i/(a.length-1))}));

  // ── 4. THREE BRIDGES ACROSS THE UPPER RIVER (copilot-image-d6d6f2, 67a7e8, 333604) ──
  const bridges=[
    {id:'kyoto-west-bridge',name:'Kiri Stone Bridge',x:640,z:182,len:28,width:6.0,arch:1.65,yaw:0,style:'stone'},
    {id:'kyoto-crimson-bridge',name:'Momiji Crimson Bridge',x:765,z:180,len:28,width:4.2,arch:1.85,yaw:0,style:'crimson'},
    {id:'highland-east-bridge',name:'Sakura Horizon Bridge',x:925,z:172,len:30,width:4.4,arch:1.80,yaw:0,style:'timber'},
  ];
  const bridgeLinks=bridges.flatMap(b=>[
    [{x:b.x,z:152,y:level},{x:b.x,z:b.z-b.len/2,y:level}],
    [{x:b.x,z:b.z+b.len/2,y:level},{x:b.x,z:212,y:level}],
  ]);
  const roads=[passRoad,southStreet,farmMainRoad,farmCrossRoad,...bridgeLinks];

  // ── 5. SACRED RIVER TORII GATE + FISHING DECKS (copilot-image-f5ca22, b06db3) ──
  const riverTorii={x:1018,z:165,y:riverY,yaw:-Math.PI/2,span:10.5,height:12.0};
  const fishingDecks=[
    {id:'west-fishing-deck',name:'Kiri Riverside Jetty',x:695,z:174.5,w:5.6,d:5.4,y:66.65,bankZ:168,rampW:2.6,side:1},
    {id:'mid-fishing-deck',name:'Maple Pool Jetty',x:840,z:186.5,w:5.8,d:5.4,y:66.65,bankZ:193,rampW:2.6,side:-1},
    {id:'east-fishing-deck',name:'Torii Overlook Deck',x:968,z:182.5,w:6.2,d:5.6,y:66.65,bankZ:190,rampW:2.8,side:-1},
  ];

  // ── 6. KYOTO-STYLED TOWNHOUSES PACKED ALONG NORTH & SOUTH RIVER PROMENADES (copilot-image-d6d6f2, 67a7e8) ──
  const houses=[];
  const houseNames=[
    'Kiri Tea House','Kamogawa Inn','Momiji Crafts','Kyoto Noodle Parlor',
    'Yatsuhashi Bakery','Cedar Lanterns','Misty Silk Shop','Valley Rice Merchant',
    'Sora Kimono','Tofu & Yuba','Uji Matcha Room','Takayama Pottery',
    'Highland Sake Hall','River Stone Bath','Sakura Confection','Mountain Map Room',
    'Autumn Timber Guild','Shoji Paperworks','Golden Paddy Mill','Koi Garden Villa',
    'Gion Spice Stall','Kamo Soba House','Bamboocraft Guild','Evening Lantern Inn',
  ];
  const northSpecs=[604,619,658,673,688,704,720,736,784,800,816,860].map(x=>[x,141]);
  const southSpecs=[604,619,658,673,688,704,720,736,784,800,816,860].map(x=>[x,221]);
  northSpecs.forEach(([hx,hz],i)=>houses.push({
    id:`kyoto-n-${i}`,x:hx,z:hz,w:12.6,d:9.2,yaw:0,y:level,
    open:i%3===0,copperRoof:i%3===1,name:houseNames[i],
  }));
  southSpecs.forEach(([hx,hz],i)=>houses.push({
    id:`kyoto-s-${i}`,x:hx,z:hz,w:12.6,d:9.2,yaw:Math.PI,y:level,
    open:i%3===1,copperRoof:i%3===2,name:houseNames[i+12],
  }));

  // ── 7. GOLDEN RICE PADDIES / FARMLANDS FOR BIKING (copilot-image-d4c219.png) ──
  const farmlands=[
    {x:716,z:268,w:146,d:84},{x:874,z:268,w:146,d:84},
    {x:716,z:366,w:146,d:88},{x:874,z:366,w:146,d:88},
  ];
  const farmSheds=[
    {id:'farm-shed-w',x:660,z:308,w:7.2,d:5.4,yaw:0,y:level},
    {id:'farm-shed-e',x:880,z:326,w:7.2,d:5.4,yaw:Math.PI,y:level},
  ];

  // ── 8. DENSE SACRED NORTH FOREST & 3 ANCIENT SHIMENAWA SHRINES (copilot-image-e9908b.png) ──
  const forestBox={x0:575,x1:1035,z0:-145,z1:118};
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
  for(const b of bridges){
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
    if(px<460||px>1350||pz<-280||pz>560)return y;
    let h=y;
    if(px>525){
      const eastMask=ease((px-545)/35);
      // Keep plateau level cleanly across x ∈ [570..1240], z ∈ [-165..+455] so distant mountains rise seamlessly beyond x=1205
      const platEdge=Math.max(570-px,px-1250,-165-pz,pz-455);
      const platW=(1-ease(Math.max(0,platEdge)/45))*eastMask;
      h=mix(y,level,platW);
      // Gentle northern forest knoll undulation (flattened cleanly around shrine glades)
      if(pz<120&&px>570&&px<1060){
        const fw=ease((120-pz)/35)*platW;
        const knoll=level+1.2*(1-Math.min(1,pz/120))+Math.sin(px*.022)*Math.cos(pz*.028)*1.1;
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
        if(rv&&rv.d<rv.w/2+6.0){
          const cut=(1-ease(Math.max(0,rv.d-rv.w/2)/4.5))*ease((px-545)/25);
          h=mix(h,rv.y-2.2,cut);
        }
      }
      // Gentle valley borders far outside the road & farmlands
      if(pz>530)h+=(pz-530)*.14*eastMask;
      if(pz<-210)h+=(-210-pz)*.18*eastMask;
    }
    // Smooth wide pass road connecting TERRACE_ROADS[2] -> Highland plateau (x=470..615, z=105..210)
    if(pz>105&&pz<215){
      for(let i=1;i<passRoad.length;i++){
        const a=passRoad[i-1],b=passRoad[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<22.0&&px>=468&&px<=618){
          const rw=(1-ease(Math.max(0,d-4.8)/17.2))*ease((roadDistance-4.5)/2.2);
          h=mix(h,mix(a.y,b.y,t),rw);
        }
      }
    }
    return h;
  }

  function deckHeight(px,pz){
    if(px<580||px>1020||pz<120||pz>235)return -Infinity;
    for(const b of bridges){
      if(Math.abs(px-b.x)<=b.width/2&&Math.abs(pz-b.z)<=b.len/2){
        const u=(pz-b.z)/(b.len/2);
        return level+b.arch*(1-u*u);
      }
    }
    for(const dk of fishingDecks){
      if(Math.abs(px-dk.x)<=dk.w/2&&Math.abs(pz-dk.z)<=dk.d/2)return dk.y;
      const r0=Math.min(dk.z-dk.side*dk.d/2,dk.bankZ),r1=Math.max(dk.z-dk.side*dk.d/2,dk.bankZ);
      if(Math.abs(px-dk.x)<=dk.rampW/2&&pz>=r0&&pz<=r1){
        const t=clamp((pz-dk.bankZ)/((dk.z-dk.side*dk.d/2)-dk.bankZ));
        return mix(level,dk.y,t);
      }
    }
    return -Infinity;
  }

  function waterway(p){
    if(p.x<510||p.x>1140||p.z<125||p.z>230)return false;
    if(deckHeight(p.x,p.z)>riverY)return false;
    const rv=riverSample(p.x,p.z);
    return !!(rv&&rv.d<rv.w/2-.3);
  }

  function roadGrade(px,pz){
    let bestD=Infinity,bestY=level;
    for(const road of roads)for(let i=1;i<road.length;i++){
      const a=road[i-1],b=road[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
      const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
      if(d<bestD){bestD=d;bestY=mix(a.y,b.y,t);}
    }
    for(const b of bridges){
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
    roads,passRoad,southStreet,farmMainRoad,farmCrossRoad,
    riverPts,bridges,riverTorii,fishingDecks,houses,farmlands,farmSheds,
    forestBox,forestShrines,forestPaths,forestTrees,bikeSpawns,
    solids,terrain,deckHeight,waterway,roadGrade,
  };
}
