const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=clamp(t);return x*x*(3-2*x);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createEastCampus(shorePoint,rawHeight){
  // ── 1. HUGE STILLWATER HIGH SCHOOL + COMPOUND BOUNDARY + UPPER-BYPASS & PARK ENTRANCES (a = -1.23, s = 41) ──
  const sc=shorePoint(-1.23,41),lake=shorePoint(-1.23,0);
  const syaw=Math.atan2(lake.x-sc.x,lake.z-sc.z),scos=Math.cos(syaw),ssin=Math.sin(syaw);
  const slevel=rawHeight(sc.x,sc.z);
  const sw=(u,v)=>({x:sc.x+u*scos+v*ssin,z:sc.z-u*ssin+v*scos});
  const sl=(px,pz)=>{const dx=px-sc.x,dz=pz-sc.z;return [dx*scos-dz*ssin,dx*ssin+dz*scos];};

  const sSolids=[];
  const sBox=(u,v,w,d,h,y=slevel,kind='school-wall')=>{
    const p=sw(u,v);
    sSolids.push({x:p.x,z:p.z,w,d,yaw:syaw,height:h,y,type:'box',solid:true,kind});
  };
  // Massive 4-Story Main Academic Wing (u = -28..+24, v = -22..-5, 52m wide x 17m deep x 17.6m tall)
  // + Projecting Entrance Hall (Genkan) at u = -7.5..+7.5, v = -5..+0.5 with wide open glass door!
  sBox(-24,-13.5,.45,17.4,17.6);
  sBox(24,-13.5,.45,17.4,17.6);
  sBox(-2,-22,52.4,.45,17.6);
  sBox(-14.65,-5,18.7,.45,17.6);
  sBox(14.65,-5,18.7,.45,17.6);
  // West Science & Library Wing (L-wing enclosing huge courtyard: u = -42..-24.4, v = -22..+12, 13.4m tall)
  sBox(-42,-5,.45,34.4,13.4);
  sBox(-33.2,-22,18.0,.45,13.4);
  sBox(-33.2,12,18.0,.45,13.4);
  sBox(-24.4,3.5,.45,17.4,13.4);
  // Projecting Entrance Hall (Genkan) side walls & pierced front entrance (open u = -2.3..+2.3, v = +0.5!)
  sBox(-7.5,-2.25,.4,5.8,4.6);
  sBox(7.5,-2.25,.4,5.8,4.6);
  sBox(-4.9,.5,5.2,.4,4.6);
  sBox(4.9,.5,5.2,.4,4.6);
  // Japanese wooden school shoe racks (Getabako) inside Entrance Hall left & right
  sBox(-5.6,-2.2,2.6,3.4,1.65,slevel,'school-shoerack');
  sBox(5.6,-2.2,2.6,3.4,1.65,slevel,'school-shoerack');

  // 46m Sunlit Interior Corridor (u = -23.5..+23.5, v = -10.2..-5.2) with 3 open classroom doorways (u = -16, 0, +16)
  sBox(-20.9,-10.2,6.2,.32,3.8);
  sBox(-8.0,-10.2,12.6,.32,3.8);
  sBox(8.0,-10.2,12.6,.32,3.8);
  sBox(20.9,-10.2,6.2,.32,3.8);
  sBox(-8.0,-16.1,.32,11.6,3.8);
  sBox(8.0,-16.1,.32,11.6,3.8);
  for(const cu of [-16,0,16]){
    for(const du of [-3.6,3.6])sBox(cu+du,-15.8,2.2,4.4,.85,slevel,'furniture');
  }

  // East Exterior Staircase (u = +25.4, v = -2.5..-22.4) climbing to 3F Walkable Rooftop Terrace (v = -28.5..-22.2)
  const rooftopY=slevel+13.4;
  const schoolStair={a:{...sw(25.4,-2.5),y:slevel},b:{...sw(25.4,-22.4),y:rooftopY},width:2.8,steps:56};
  const rooftopDeck={u0:-22,u1:26.8,v0:-28.5,v1:-22.2,y:rooftopY};
  sBox(-22,-25.35,.28,6.4,1.3,rooftopY,'school-rail');
  sBox(2.4,-28.4,48.8,.28,1.3,rooftopY,'school-rail');
  sBox(26.7,-25.35,.28,6.4,1.3,rooftopY,'school-rail');
  sBox(-.5,-22.3,43.0,.28,1.3,rooftopY,'school-rail');
  sBox(-12,-25.5,4.2,2.8,2.6,rooftopY,'school-watertank');
  sBox(6,-25.6,5.0,2.6,2.8,rooftopY,'school-penthouse');
  sBox(23.85,-12.6,.24,19.4,1.2,slevel,'school-stair-rail');
  sBox(26.95,-12.6,.24,19.4,1.2,slevel,'school-stair-rail');

  // Huge Enterable Curved-Roof Basketball Gymnasium (u = +28.5..+47.5, v = -18..+10, 19m x 28m!)
  sBox(47.5,-4,.45,28.4,9.2);
  sBox(38.0,-18,19.4,.45,9.2);
  sBox(38.0,10,19.4,.45,9.2);
  sBox(28.5,-10.2,.45,15.6,9.2);
  sBox(28.5,5.9,.45,8.2,9.2);
  sBox(38.0,-16.6,1.4,.7,3.8,slevel,'gym-hoop');
  sBox(38.0,8.6,1.4,.7,3.8,slevel,'gym-hoop');

  // Proper Campus Boundary Wall wrapping outer perimeter (leaves buildings & schoolStair clear, open at South Main Gate & Upper Walkways!)
  sBox(-47.5,-0.25,.5,41.6,2.2,slevel,'school-boundary');
  sBox(50.5,-0.25,.5,41.6,2.2,slevel,'school-boundary');
  sBox(-27.0,20.5,41.0,.5,2.2,slevel,'school-boundary');
  sBox(28.5,20.5,44.0,.5,2.2,slevel,'school-boundary');

  // Baseball / Sports Ground backstop net corner & floodlights
  sBox(-21.5,10.0,.25,14.0,3.8,slevel,'school-fence');
  sBox(-15.5,17.2,12.2,.25,3.8,slevel,'school-fence');
  for(const [fu,fv] of [[-21.5,16.6],[22.0,16.6]]){
    const p=sw(fu,fv);
    sSolids.push({x:p.x,z:p.z,radius:.38,height:12.0,y:slevel,type:'circle',solid:true,kind:'school-floodlight'});
  }

  // Grand Landscaped Park Entrance Promenade (NO blocking valley road!) + Upper Bypass Road Walkways (TERRACE_ROADS[1] above)
  const parkStart=sw(0,33.5),parkY=rawHeight(parkStart.x,parkStart.z);
  const s90=(p)=>{const a=Math.atan2(p.z/.95,p.x),r=shorePoint(a,90);return {...r,y:rawHeight(r.x,r.z)};};
  const upP=sw(-38.0,-37.5),upR=s90(upP),upY=upR.y;
  const upPE=sw(49.0,-34.2),upRE=s90(upPE),upYE=upRE.y;
  const loPW=sw(-45.5,27.5),loYW=rawHeight(loPW.x,loPW.z);
  const loPE=sw(49.0,27.5),loYE=rawHeight(loPE.x,loPE.z);
  const schoolSteps={a:{...sw(0,25.3),y:parkY},b:{...sw(0,20.5),y:slevel},width:12.0,steps:9};
  const upperFlights=[
    {a:{...sw(-38.0,-23.0),y:slevel},b:{...upP,y:upY},width:3.2,steps:24},
    {a:{...sw(49.0,-15.5),y:slevel},b:{...upPE,y:upYE},width:3.2,steps:24},
    {a:{...sw(-45.5,27.0),y:loYW},b:{...sw(-45.5,19.0),y:slevel},width:3.2,steps:14},
    {a:{...sw(49.0,27.0),y:loYE},b:{...sw(49.0,19.0),y:slevel},width:3.2,steps:14},
  ];
  const upperWalks=[
    [{...sw(-45.5,-23.0),y:slevel},{...sw(-45.5,19.0),y:slevel}],
    [{...sw(-45.5,-23.0),y:slevel},{...sw(-38.0,-23.0),y:slevel}],
    [{...upP,y:upY},upR],
    [{...sw(-45.5,27.0),y:loYW},{...loPW,y:loYW}],
    [{...sw(49.0,-15.5),y:slevel},{...sw(49.0,19.0),y:slevel}],
    [{...upPE,y:upYE},upRE],
    [{...sw(49.0,27.0),y:loYE},{...loPE,y:loYE}],
  ];
  const schoolEntryPath=[
    {...parkStart,y:parkY},
    {...sw(0,32.0),y:parkY},
    {...sw(0,25.3),y:parkY},
    {...sw(0,20.5),y:slevel},
    {...sw(0,3.0),y:slevel},
  ];
  const roadPt=(a,s)=>{const p=shorePoint(a,s);return {...p,y:rawHeight(p.x,p.z)};};
  const westRoadWalk=[
    roadPt(-1.515,32),roadPt(-1.49,25),roadPt(-1.45,18),roadPt(-1.39,12.5),roadPt(-1.31,9.5),{...sw(0,32.0),y:parkY},
  ];
  const eastRoadWalk=[
    roadPt(-0.960,32),roadPt(-0.99,25),roadPt(-1.03,18),roadPt(-1.09,12.5),roadPt(-1.16,9.5),{...sw(0,32.0),y:parkY},
  ];
  const beachSpur=[
    {...sw(0,32.0),y:parkY},{...sw(0,33.8),y:rawHeight(sw(0,33.8).x,sw(0,33.8).z)},
  ];
  const roadWalkways=[westRoadWalk,eastRoadWalk,beachSpur];
  const school={name:'Stillwater High School',x:sc.x,z:sc.z,yaw:syaw,level:slevel,world:sw,local:sl,
    stair:schoolStair,rooftopDeck,steps:schoolSteps,upperFlights,upperWalks,entryPath:schoolEntryPath,
    roadWalkways,beachBay:{a0:-1.505,a1:-0.965},solids:sSolids,
    center:{...sc,y:slevel},gym:{...sw(38.0,-4),y:slevel}};

  // ── 2. MONUMENTAL DEEP CENTRAL GORGE WATERFALL & 3 ARCHED ROAD BRIDGES (copilot-image-1bc989.png!) ──
  const esSpec=[
    [0.410,194,65.00],[0.410,180,56.80],[0.410,166,49.80],[0.410,160,41.50],
    [0.410,150,28.50],[0.410,136,21.00],[0.410,115,15.50],[0.410,90,10.20],
    [0.410,72,6.40],[0.410,56,4.20],[0.410,49,3.40],[0.410,32,2.10],
    [0.410,20,1.60],[0.410,9,1.20],[0.410,3,.55],[0.410,-6,.04],
  ];
  const esPoints=esSpec.map(([a,s,y])=>({...shorePoint(a,s),a,s,y}));
  for(let i=1;i<esPoints.length;i++)esPoints[i].y=Math.min(esPoints[i].y,esPoints[i-1].y-.04);

  // Three Horizontal Arched Road Bridges crossing the deep open central gorge at s = 150, 90, 32
  const gorgeBridges=[150,90,32].map(s=>{
    const p=shorePoint(0.410,s),pL=shorePoint(0.371,s),pR=shorePoint(0.449,s);
    const len=dist(pL,pR),yaw=Math.atan2(pR.x-pL.x,pR.z-pL.z),y=rawHeight(p.x,p.z);
    const yL=rawHeight(pL.x,pL.z),yR=rawHeight(pR.x,pR.z);
    return {s,x:p.x,z:p.z,y,yL,yR,len,width:10.6,yaw,arch:s===32?.75:.45,pL,pR};
  });
  function bridgeDeck(px,pz,margin=0){
    for(const b of gorgeBridges){
      const dx=px-b.x,dz=pz-b.z,c=Math.cos(b.yaw),sn=Math.sin(b.yaw);
      const lx=dx*c-dz*sn,lz=dx*sn+dz*c;
      if(Math.abs(lx)<=b.width/2+margin&&Math.abs(lz)<=b.len/2+margin){
        const t=clamp((lz+b.len/2)/b.len),u=clamp(Math.abs(lz)/(b.len/2));
        return {y:mix(b.yL,b.yR,t)+b.arch*(1-u*u),bridge:b};
      }
    }
    return null;
  }

  const ebC=shorePoint(0.414,49),ebN=shorePoint(0.41,45),ebP=shorePoint(0.415,54);
  const ebYaw=Math.atan2(ebN.x-ebP.x,ebN.z-ebP.z)+Math.PI/2;
  const eastBridge={x:ebC.x,z:ebC.z,y:rawHeight(ebC.x,ebC.z)+.08,yaw:ebYaw,len:22.0,width:3.6,arch:1.65};
  // Arched Stone & Cedar Footbridge carrying the Lakeside Promenade cleanly over East Stream mouth
  const epC=shorePoint(0.41,9),epA=shorePoint(0.392,9),epB=shorePoint(0.428,9);
  const promBridge={x:epC.x,z:epC.z,y:8.00,yaw:Math.atan2(epB.x-epA.x,epB.z-epA.z),len:11.6,width:5.6,arch:.85};

  // Left & Right Diagonal Illuminated Gorge Staircases anchored flush to exact road shoulder heights!
  const roadAt=(a,s)=>rawHeight(shorePoint(a,s).x,shorePoint(a,s).z);
  const ptAt=(a,s,y)=>({...shorePoint(a,s),y:y??roadAt(a,s)});
  const lR0=roadAt(0.369,32),lR1=roadAt(0.369,90),lR2=roadAt(0.369,150);
  const rR0=roadAt(0.451,32),rR1=roadAt(0.451,90),rR2=roadAt(0.451,150);
  const wfBase=ptAt(0.369,155.8,lR2),wfMid=ptAt(0.369,170.0,48.7),wfTop=ptAt(0.369,184.0);
  const wfFlights=[
    {a:wfBase,b:wfMid,width:3.0,steps:18},
    {a:wfMid,b:wfTop,width:3.0,steps:24},
  ];
  const gorgeFlights=[
    // Left flank staircases matching exact Road 0 -> Road 1 -> Road 2 deck heights
    {a:ptAt(0.369,37.8,lR0),b:ptAt(0.369,84.2,lR1),width:3.2,steps:44},
    {a:ptAt(0.369,95.8,lR1),b:ptAt(0.369,144.2,lR2),width:3.2,steps:52},
    // Right flank staircases matching Road 0 -> Gazebo Terrace (s=54) -> Road 1 -> Road 2
    {a:ptAt(0.451,37.8,rR0),b:ptAt(0.451,51.8,12.22),width:3.2,steps:16},
    {a:ptAt(0.451,56.2,12.22),b:ptAt(0.451,84.2,rR1),width:3.2,steps:26},
    {a:ptAt(0.451,95.8,rR1),b:ptAt(0.451,144.2,rR2),width:3.2,steps:52},
  ];
  const gorgeWalks=[
    [ptAt(0.369,32.0,lR0),ptAt(0.369,37.8,lR0)],
    [ptAt(0.369,84.2,lR1),ptAt(0.369,95.8,lR1)],
    [ptAt(0.369,144.2,lR2),ptAt(0.369,155.8,lR2)],
    [ptAt(0.451,32.0,rR0),ptAt(0.451,37.8,rR0)],
    [ptAt(0.451,51.8,12.22),ptAt(0.451,56.2,12.22)],
    [ptAt(0.451,84.2,rR1),ptAt(0.451,95.8,rR1)],
    [ptAt(0.451,144.2,rR2),ptAt(0.451,150.0,rR2)],
  ];
  const gazebo={...shorePoint(0.451,54),y:12.22,r:3.4};

  const hp=shorePoint(0.482,65),pondP=shorePoint(0.415,62),hyaw=Math.atan2(pondP.x-hp.x,pondP.z-hp.z);
  const hcos=Math.cos(hyaw),hsin=Math.sin(hyaw),hlevel=14.15;
  const hw=(u,v)=>({x:hp.x+u*hcos+v*hsin,z:hp.z-u*hsin+v*hcos});
  const hl=(px,pz)=>{const dx=px-hp.x,dz=pz-hp.z;return [dx*hcos-dz*hsin,dx*hsin+dz*hcos];};
  const hSolids=[];
  const hBox=(u,v,w,d,h,y=hlevel,kind='sakura-house-wall')=>{
    const p=hw(u,v);
    hSolids.push({x:p.x,z:p.z,w,d,yaw:hyaw,height:h,y,type:'box',solid:true,kind});
  };
  hBox(-4.4,-.8,.35,7.4,7.4);
  hBox(4.4,-.8,.35,7.4,7.4);
  hBox(0,-4.4,9.0,.35,7.4);
  hBox(-2.9,2.8,3.2,.35,7.4);
  hBox(2.9,2.8,3.2,.35,7.4);
  hBox(-2.4,-.5,1.2,1.2,.9,hlevel,'furniture');
  for(const side of [-1,1]){
    const nx=Math.cos(ebYaw),nz=-Math.sin(ebYaw);
    hSolids.push({x:eastBridge.x+nx*side*(eastBridge.width/2-.14),z:eastBridge.z+nz*side*(eastBridge.width/2-.14),
      w:.28,d:eastBridge.len,yaw:ebYaw,height:1.1,y:eastBridge.y,type:'box',solid:true,kind:'east-bridge-rail'});
    const pnx=Math.cos(promBridge.yaw),pnz=-Math.sin(promBridge.yaw);
    hSolids.push({x:promBridge.x+pnx*side*(promBridge.width/2-.14),z:promBridge.z+pnz*side*(promBridge.width/2-.14),
      w:.28,d:promBridge.len,yaw:promBridge.yaw,height:1.1,y:promBridge.y,type:'box',solid:true,kind:'prom-bridge-rail'});
  }
  for(const [u,v,r] of [[-7.2,2.5,.45],[6.2,-5.2,.48],[-6.5,-5.8,.42],[5.8,5.4,.35]]){
    const p=hw(u,v);
    hSolids.push({x:p.x,z:p.z,radius:r,height:6.5,y:hlevel,type:'circle',solid:true,kind:'sakura-tree'});
  }

  const r1Cross=shorePoint(0.470,90),r0Cross=shorePoint(0.376,32);
  const ebWest={x:eastBridge.x-Math.sin(ebYaw)*12.2,z:eastBridge.z-Math.cos(ebYaw)*12.2};
  const stepPath=[
    {...r1Cross,y:rawHeight(r1Cross.x,r1Cross.z)},
    {...shorePoint(0.462,76),y:17.2},
    {...hw(0,5.2),y:hlevel},
    {...hw(-2.4,8.2),y:13.2},
    {x:eastBridge.x,z:eastBridge.z,y:eastBridge.y},
    {...ebWest,y:rawHeight(ebWest.x,ebWest.z)},
    {...r0Cross,y:rawHeight(r0Cross.x,r0Cross.z)},
  ];
  // Ground-hugging winding bank flagstone path rising alongside the courtyard stepped waterfall (a = 0.391, s = 62..87)
  const courtyardSteps=[
    {...shorePoint(0.391,62),y:rawHeight(shorePoint(0.391,62).x,shorePoint(0.391,62).z)},
    {...shorePoint(0.391,71),y:15.2},
    {...shorePoint(0.391,79),y:17.4},
    {...shorePoint(0.391,87),y:rawHeight(shorePoint(0.391,87).x,shorePoint(0.391,87).z)},
  ];

  const sakuraHouse={name:'Sakura Garden Villa',x:hp.x,z:hp.z,yaw:hyaw,level:hlevel,world:hw,local:hl,
    pond:pondP,pondY:12.1,bridge:eastBridge,veranda:{u0:-5.2,u1:5.2,v0:-4.4,v1:4.8,y:hlevel+.26},
    jetty:{u0:-1.8,u1:1.8,v0:4.8,v1:7.8,y:hlevel+.16},stepPath,courtyardSteps,solids:hSolids};
  for(const b of gorgeBridges){
    const c=Math.cos(b.yaw),sn=Math.sin(b.yaw);
    for(const side of [-1,1]){
      hSolids.push({x:b.x+c*side*(b.width/2-.16),z:b.z-sn*side*(b.width/2-.16),
        w:.32,d:b.len,yaw:b.yaw,height:1.25,y:b.y,type:'box',solid:true,kind:'gorge-bridge-rail'});
    }
  }
  const eastStream={name:'East Cascade Stream',points:esPoints,waterfall:{base:wfBase,mid:wfMid,top:wfTop,flights:wfFlights},
    gorgeBridges,gorgeFlights,gorgeWalks,gazebo,bridgeDeck,
    bridge:eastBridge,promBridge,pond:pondP,pondY:12.1,sakuraHouse,solids:hSolids};

  const esCells=new Map(),cell=16;
  function indexSeg(a,b,width,blend){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz||1,r=width+blend;
    const seg={a,b,dx,dz,len2,width,blend};
    for(let i=Math.floor((Math.min(a.x,b.x)-r)/cell);i<=Math.floor((Math.max(a.x,b.x)+r)/cell);i++)
      for(let j=Math.floor((Math.min(a.z,b.z)-r)/cell);j<=Math.floor((Math.max(a.z,b.z)+r)/cell);j++){
        const k=i+','+j;if(!esCells.has(k))esCells.set(k,[]);esCells.get(k).push(seg);
      }
  }
  for(let i=0;i<esPoints.length-1;i++){
    const sA=esPoints[i].s,sB=esPoints[i+1].s;
    const inGorge=(sA<=166&&sB>=30),mouth=(sA<=22);
    indexSeg(esPoints[i],esPoints[i+1],mouth?2.0:inGorge?7.4:3.2,mouth?2.6:inGorge?3.2:3.6);
  }
  const esNear=(px,pz)=>esCells.get(Math.floor(px/cell)+','+Math.floor(pz/cell));

  function terrain(px,pz,y,roadDistance){
    // Expanded Stillwater High School compound (u=-48..+52, v=-21..+21) + gentle park approach & upper bypass walks
    if(Math.abs(px-sc.x)<96&&Math.abs(pz-sc.z)<96){
      const [u,v]=sl(px,pz);
      const padEdge=Math.max(-49-u,u-53,-22-v,(v-21.5)*2.0);
      if(padEdge<9.5){
        const cut=(1-ease(Math.max(0,padEdge)/9.5))*ease((roadDistance-5.5)/5.5);
        y=mix(y,slevel,cut);
      }
      if(Math.abs(u)<12.5&&v>=19.0&&v<=33.5){
        const t=clamp((25.3-v)/4.8);
        const drop=(Math.abs(u)<6.5&&v>=20.5&&v<=25.3)?.26*(1-Math.abs(t-.5)*1.4):0;
        const target=(v>25.3?parkY:mix(parkY,slevel,ease(t)))-Math.max(0,drop);
        const w=ease((12.5-Math.abs(u))/3.5)*ease((roadDistance-5.2)/3.2);
        y=mix(y,target,w);
      }
      for(const f of upperFlights){
        const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-f.a.x)*dx+(pz-f.a.z)*dz)/l2),d=Math.hypot(px-f.a.x-t*dx,pz-f.a.z-t*dz);
        if(d<4.2){
          const w=(1-ease((d-1.8)/2.4))*ease((roadDistance-5.2)/3.2);
          y=mix(y,mix(f.a.y,f.b.y,t)-.12,w);
        }
      }
    }
    // Smooth walkway grading from both coastal roads across the sandy beach plaza to High School entrance
    if(pz<-270&&px>5&&px<225){
      for(const wk of roadWalkways)for(let i=1;i<wk.length;i++){
        const a=wk[i-1],b=wk[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<4.6){
          const w=(1-ease((d-2.0)/2.6))*ease((roadDistance-4.8)/2.4);
          y=mix(y,mix(a.y,b.y,t),w);
        }
      }
    }
    // Monumental Deep Central Gorge (s=166..18), Waterfall Cliff, Pedestrian Stairways & Sakura House
    if(px>290&&px<565&&pz>95&&pz<275){
      const [hu,hv]=hl(px,pz);
      const hEdge=Math.max(Math.abs(hu)-7.5,Math.abs(hv)-6.2);
      if(hEdge<6.5){
        const w=(1-ease(Math.max(0,hEdge)/6.5))*ease((roadDistance-5.2)/2.2);
        y=mix(y,hlevel,w);
      }
      if(Math.hypot(px-gazebo.x,pz-gazebo.z)<6.2){
        const gw=(1-ease(Math.max(0,Math.hypot(px-gazebo.x,pz-gazebo.z)-3.2)/3.0))*ease((roadDistance-5.2)/2.0);
        y=mix(y,gazebo.y,gw);
      }
      for(let i=1;i<stepPath.length;i++){
        const a=stepPath[i-1],b=stepPath[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<3.4){
          const w=(1-ease((d-1.4)/2.0))*ease((roadDistance-5.3)/2.0);
          y=mix(y,mix(a.y,b.y,t),w);
        }
      }
      for(const f of [...wfFlights,...gorgeFlights]){
        const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-f.a.x)*dx+(pz-f.a.z)*dz)/l2),d=Math.hypot(px-f.a.x-t*dx,pz-f.a.z-t*dz);
        if(d<4.6){
          const w=(1-ease((d-1.9)/2.7))*ease((roadDistance-4.6)/1.6);
          y=mix(y,mix(f.a.y,f.b.y,t)-.18,w);
        }
      }
      let wSum=0,wWeight=0,wMax=0;
      for(const seg of esNear(px,pz)||[]){
        const t=clamp(((px-seg.a.x)*seg.dx+(pz-seg.a.z)*seg.dz)/seg.len2);
        const d=Math.hypot(px-seg.a.x-t*seg.dx,pz-seg.a.z-t*seg.dz);
        if(d>=seg.width+seg.blend)continue;
        const w=1-ease((d-seg.width)/seg.blend),w2=w*w;
        const gy=mix(seg.a.y,seg.b.y,t)-1.15;
        wSum+=gy*w2;wWeight+=w2;wMax=Math.max(wMax,w);
      }
      if(wWeight>0){
        // Deep gorge carves cleanly open directly beneath all 3 horizontal road bridges!
        const ang=Math.atan2(pz/.95,px),sd=Math.hypot(px,pz/.95)-345;
        const inGorgeCanyon=Math.abs(ang-0.41)<0.022&&sd>22&&sd<168;
        const cut=(inGorgeCanyon?1:ease((roadDistance-5.1)/1.3))*ease((dist({x:px,z:pz},hp)-7.5)/3.0);
        y=mix(y,wSum/wWeight,wMax*cut);
      }
    }
    return y;
  }

  function deckHeight(px,pz){
    if(Math.abs(px-sc.x)<78&&Math.abs(pz-sc.z)<78){
      const [u,v]=sl(px,pz);
      if(u>=rooftopDeck.u0&&u<=rooftopDeck.u1&&v>=rooftopDeck.v0&&v<=rooftopDeck.v1)return rooftopDeck.y;
      for(const fl of [schoolSteps,schoolStair,...upperFlights]){
        const fdx=fl.b.x-fl.a.x,fdz=fl.b.z-fl.a.z,flen=Math.hypot(fdx,fdz)||1,fux=fdx/flen,fuz=fdz/flen;
        const fa=(px-fl.a.x)*fux+(pz-fl.a.z)*fuz,fc=(px-fl.a.x)*fuz-(pz-fl.a.z)*fux,ft=fa/flen;
        if(Math.abs(fc)<=fl.width/2&&ft>=0&&ft<=1)return mix(fl.a.y,fl.b.y,Math.ceil(ft*fl.steps)/fl.steps);
      }
      if(u>=-42.2&&u<=24.2&&v>=-22.2&&v<=12.2)return slevel+.12;
      if(u>=28.2&&u<=47.8&&v>=-18.2&&v<=10.2)return slevel+.10;
    }
    if(px>310&&px<555&&pz>100&&pz<265){
      const gb=bridgeDeck(px,pz);
      if(gb)return gb.y;
      const [hu,hv]=hl(px,pz),vr=sakuraHouse.veranda,jt=sakuraHouse.jetty;
      if(hu>=vr.u0&&hu<=vr.u1&&hv>=vr.v0&&hv<=vr.v1)return vr.y;
      if(hu>=jt.u0&&hu<=jt.u1&&hv>=jt.v0&&hv<=jt.v1)return jt.y;
      const bdx=px-eastBridge.x,bdz=pz-eastBridge.z,bc=Math.cos(eastBridge.yaw),bs=Math.sin(eastBridge.yaw);
      const blx=bdx*bc-bdz*bs,blz=bdx*bs+bdz*bc;
      if(Math.abs(blx)<=eastBridge.width/2&&Math.abs(blz)<=eastBridge.len/2){
        const u=blz/(eastBridge.len/2);return eastBridge.y+eastBridge.arch*(1-u*u);
      }
      const pdx=px-promBridge.x,pdz=pz-promBridge.z,pc=Math.cos(promBridge.yaw),ps=Math.sin(promBridge.yaw);
      const plx=pdx*pc-pdz*ps,plz=pdx*ps+pdz*pc;
      if(Math.abs(plx)<=promBridge.width/2&&Math.abs(plz)<=promBridge.len/2){
        const u=plz/(promBridge.len/2);return promBridge.y+promBridge.arch*(1-u*u);
      }
      if(Math.hypot(px-gazebo.x,pz-gazebo.z)<=gazebo.r)return gazebo.y+.12;
      for(const fl of [...wfFlights,...gorgeFlights]){
        const dx=fl.b.x-fl.a.x,dz=fl.b.z-fl.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
        const along=(px-fl.a.x)*ux+(pz-fl.a.z)*uz,across=(px-fl.a.x)*uz-(pz-fl.a.z)*ux,t=along/len;
        if(Math.abs(across)<=fl.width/2&&t>=0&&t<=1)return mix(fl.a.y,fl.b.y,Math.ceil(t*fl.steps)/fl.steps);
      }
    }
    return -Infinity;
  }

  function reserved(px,pz){
    if(Math.abs(px-sc.x)<66&&Math.abs(pz-sc.z)<66)return true;
    if(px>295&&px<565&&pz>100&&pz<265){
      if(dist({x:px,z:pz},hp)<18||dist({x:px,z:pz},eastBridge)<12||dist({x:px,z:pz},promBridge)<10||dist({x:px,z:pz},gazebo)<8)return true;
      for(const f of [...wfFlights,...gorgeFlights]){
        const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,t=clamp(((px-f.a.x)*dx+(pz-f.a.z)*dz)/(dx*dx+dz*dz||1));
        if(Math.hypot(px-f.a.x-t*dx,pz-f.a.z-t*dz)<7.5)return true;
      }
      if(esNear(px,pz)?.some(seg=>{
        const t=clamp(((px-seg.a.x)*seg.dx+(pz-seg.a.z)*seg.dz)/seg.len2);
        return Math.hypot(px-seg.a.x-t*seg.dx,pz-seg.a.z-t*seg.dz)<seg.width+5.5;
      }))return true;
    }
    return false;
  }

  function waterway(p,radius=0){
    if(p.x<312||p.x>522||p.z<124||p.z>224)return false;
    let bestD=Infinity,waterY=-Infinity;
    for(const seg of esNear(p.x,p.z)||[]){
      const t=clamp(((p.x-seg.a.x)*seg.dx+(p.z-seg.a.z)*seg.dz)/seg.len2);
      const d=Math.hypot(p.x-seg.a.x-t*seg.dx,p.z-seg.a.z-t*seg.dz),sAt=mix(seg.a.s,seg.b.s,t);
      const hw=sAt<=14?2.4:(sAt<=166&&sAt>=22)?7.2:4.0;
      if(d-hw<bestD){bestD=d-hw;waterY=mix(seg.a.y,seg.b.y,t);}
    }
    return bestD<radius&&deckHeight(p.x,p.z)<=waterY+.5;
  }

  return {school,eastStream,sakuraHouse,bridgeDeck,solids:[...sSolids,...hSolids],terrain,deckHeight,reserved,waterway};
}
