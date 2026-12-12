const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=clamp(t);return x*x*(3-2*x);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createEastCampus(shorePoint,rawHeight){
  // ── 1. HUGE STILLWATER HIGH SCHOOL (Northeast lakeside terrace a = -1.18, s = 66) ──
  const sc=shorePoint(-1.18,66),lake=shorePoint(-1.18,0),ring=shorePoint(-1.18,32);
  const syaw=Math.atan2(lake.x-sc.x,lake.z-sc.z),scos=Math.cos(syaw),ssin=Math.sin(syaw);
  const slevel=rawHeight(sc.x,sc.z);
  const sw=(u,v)=>({x:sc.x+u*scos+v*ssin,z:sc.z-u*ssin+v*scos});
  const sl=(px,pz)=>{const dx=px-sc.x,dz=pz-sc.z;return [dx*scos-dz*ssin,dx*ssin+dz*scos];};

  const sSolids=[];
  const sBox=(u,v,w,d,h,y=slevel,kind='school-wall')=>{
    const p=sw(u,v);
    sSolids.push({x:p.x,z:p.z,w,d,yaw:syaw,height:h,y,type:'box',solid:true,kind});
  };
  // Massive 3-Story Main School Wing: u = -24..+24 (48m wide), v = -22..-5 (17m deep), 13.4m tall
  // + Projecting Entrance Hall (Genkan) at u = -7.5..+7.5, v = -5..+0.5 with wide open glass door (u = -2.3..+2.3)!
  sBox(-24,-13.5,.45,17.4,13.4);
  sBox(24,-13.5,.45,17.4,13.4);
  sBox(0,-22,48.4,.45,13.4);
  sBox(-14.65,-5,18.7,.45,13.4);
  sBox(14.65,-5,18.7,.45,13.4);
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
  // Classroom partition walls separating 3 large classrooms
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

  // Huge Enterable Curved-Roof Basketball Gymnasium (u = +28.5..+43.5, v = -18..+4, 15m x 22m!)
  sBox(43.5,-7,.45,22.2,8.2);
  sBox(36.0,-18,15.4,.45,8.2);
  sBox(36.0,4,15.4,.45,8.2);
  sBox(28.5,-11.2,.45,13.6,8.2);
  sBox(28.5,1.9,.45,4.2,8.2);
  sBox(36.0,-16.6,1.4,.7,3.8,slevel,'gym-hoop');
  sBox(36.0,2.6,1.4,.7,3.8,slevel,'gym-hoop');

  // Baseball / Sports Ground backstop net corner & floodlights
  sBox(-26.5,10.0,.25,14.0,3.8,slevel,'school-fence');
  sBox(-20.5,17.2,12.2,.25,3.8,slevel,'school-fence');
  for(const [fu,fv] of [[-25.5,16.6],[22.0,16.6]]){
    const p=sw(fu,fv);
    sSolids.push({x:p.x,z:p.z,radius:.38,height:12.0,y:slevel,type:'circle',solid:true,kind:'school-floodlight'});
  }

  // Smooth Wide Paved Campus Driveway connecting RING_ROAD (v ≈ 33.4) up into courtyard (v = 20.5)
  const ringDist=dist(sc,ring),ringY=rawHeight(ring.x,ring.z);
  const schoolSteps={a:{...sw(0,29.5),y:ringY},b:{...sw(0,20.5),y:slevel},width:12.0,steps:0};
  const schoolEntryPath=[
    {...sw(0,ringDist),y:ringY},
    {...sw(0,29.5),y:ringY},
    {...sw(0,20.5),y:slevel},
    {...sw(0,3.0),y:slevel},
  ];
  const school={name:'Stillwater High School',x:sc.x,z:sc.z,yaw:syaw,level:slevel,world:sw,local:sl,
    stair:schoolStair,rooftopDeck,steps:schoolSteps,entryPath:schoolEntryPath,solids:sSolids,
    center:{...sc,y:slevel},gym:{...sw(36.0,-7),y:slevel}};

  // ── 2. EAST STREAM STEPPED WATERFALL + SAKURA COURTYARD KOI POND (stream itself forms stepped cascades!) ──
  const esSpec=[
    [0.410,194,65.00],[0.410,185,58.60],[0.410,181.5,55.60],[0.410,175.5,55.10],[0.410,172.5,50.80],[0.410,166.5,50.20],[0.410,163.5,46.20],[0.410,159,45.60],[0.410,155.5,39.90],
    [0.407,150,39.20],[0.411,144,37.60],[0.416,136,35.40],[0.419,126,31.65],[0.420,116,28.10],[0.416,106,24.90],
    [0.410,98,21.80],[0.410,96,18.10],[0.410,90,17.45],[0.410,85,17.20],
    [0.410,82,17.05],[0.411,80.3,15.55],[0.412,77.0,15.40],[0.413,75.3,13.85],[0.414,72.0,13.70],[0.415,70.2,12.18],
    [0.415,64,12.14],[0.415,57,12.10],[0.414,49,9.85],
    [0.410,40,8.40],[0.410,38,5.30],[0.410,32,4.85],[0.410,25,4.35],[0.410,16,3.00],[0.410,9,1.80],[0.410,3,.55],[0.410,-6,.04],
  ];
  const esPoints=esSpec.map(([a,s,y])=>({...shorePoint(a,s),a,s,y}));
  for(let i=1;i<esPoints.length;i++)esPoints[i].y=Math.min(esPoints[i].y,esPoints[i-1].y-.025);

  const ebC=shorePoint(0.414,49),ebN=shorePoint(0.41,45),ebP=shorePoint(0.415,54);
  const ebYaw=Math.atan2(ebN.x-ebP.x,ebN.z-ebP.z)+Math.PI/2;
  const eastBridge={x:ebC.x,z:ebC.z,y:rawHeight(ebC.x,ebC.z)+.08,yaw:ebYaw,len:12.6,width:3.4,arch:1.35};
  // Arched Stone & Cedar Footbridge carrying the Lakeside Promenade cleanly over East Stream mouth
  const epC=shorePoint(0.41,9),epA=shorePoint(0.392,9),epB=shorePoint(0.428,9);
  const promBridge={x:epC.x,z:epC.z,y:8.00,yaw:Math.atan2(epB.x-epA.x,epB.z-epA.z),len:11.6,width:5.6,arch:.85};

  // Stepped waterfall overlook stairs beside Tiers 1 & 2 (TERRACE_ROADS[2] -> Upper Gorge)
  const wfBase=shorePoint(0.388,150),wfMid=shorePoint(0.388,166),wfTop=shorePoint(0.388,180);
  const wfFlights=[
    {a:{...wfBase,y:rawHeight(wfBase.x,wfBase.z)},b:{...wfMid,y:48.6},width:3.0,steps:18},
    {a:{...wfMid,y:48.6},b:{...wfTop,y:59.0},width:3.0,steps:20},
  ];

  const hp=shorePoint(0.455,63),pondP=shorePoint(0.415,62),hyaw=Math.atan2(pondP.x-hp.x,pondP.z-hp.z);
  const hcos=Math.cos(hyaw),hsin=Math.sin(hyaw),hlevel=13.85;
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
  for(const [u,v,r] of [[-7.2,2.5,.45],[6.8,-1.5,.48],[-6.5,-5.8,.42],[5.8,5.4,.35]]){
    const p=hw(u,v);
    hSolids.push({x:p.x,z:p.z,radius:r,height:6.5,y:hlevel,type:'circle',solid:true,kind:'sakura-tree'});
  }

  const r1Cross=shorePoint(0.455,90),r0Cross=shorePoint(0.415,32);
  const stepPath=[
    {...r1Cross,y:rawHeight(r1Cross.x,r1Cross.z)},
    {...shorePoint(0.455,80),y:17.2},
    {...hw(0,5.2),y:hlevel},
    {...hw(3.6,7.0),y:13.2},
    {x:eastBridge.x,z:eastBridge.z,y:eastBridge.y},
    {...shorePoint(0.415,39),y:9.2},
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
    jetty:{u0:-1.8,u1:1.8,v0:4.8,v1:7.8,y:12.35},stepPath,courtyardSteps,solids:hSolids};
  const eastStream={name:'East Cascade Stream',points:esPoints,waterfall:{base:wfBase,mid:wfMid,top:wfTop,flights:wfFlights},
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
    const pond=(sA<=72&&sB>=56),mouth=(sA<=38);
    indexSeg(esPoints[i],esPoints[i+1],pond?4.6:mouth?2.0:2.45,pond?5.2:mouth?3.2:4.6);
  }
  const esNear=(px,pz)=>esCells.get(Math.floor(px/cell)+','+Math.floor(pz/cell));

  function terrain(px,pz,y,roadDistance){
    // High School wide flat campus + smooth 16m paved driveway from RING_ROAD (extending past concrete slab v=21.5!)
    if(Math.abs(px-sc.x)<68&&Math.abs(pz-sc.z)<68){
      const [u,v]=sl(px,pz);
      const padEdge=Math.max(-30-u,u-45,-30-v,v-21.5);
      if(padEdge<10){
        const cut=(1-ease(Math.max(0,padEdge)/10))*ease((roadDistance-5.0)/2.8);
        y=mix(y,slevel,cut);
      }
      if(Math.abs(u)<11.5&&v>=19.0&&v<=34.0){
        const t=clamp((29.5-v)/9.5);
        const target=v>29.5?ringY:mix(ringY,slevel,ease(t));
        const w=ease((11.5-Math.abs(u))/3.8)*ease((roadDistance-4.8)/2.4);
        y=mix(y,target,w);
      }
    }
    // East Stream gorge, waterfall rock steps, koi pond & Sakura House terrace
    if(px>290&&px<560&&pz>100&&pz<260){
      const [hu,hv]=hl(px,pz);
      const hEdge=Math.max(Math.abs(hu)-7.5,Math.abs(hv)-6.2);
      if(hEdge<6.5){
        const w=(1-ease(Math.max(0,hEdge)/6.5))*ease((roadDistance-5.2)/2.2);
        y=mix(y,hlevel,w);
      }
      for(let i=1;i<stepPath.length;i++){
        const a=stepPath[i-1],b=stepPath[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<3.4){
          const w=(1-ease((d-1.4)/2.0))*ease((roadDistance-5.3)/2.0);
          y=mix(y,mix(a.y,b.y,t),w);
        }
      }
      for(let i=1;i<courtyardSteps.length;i++){
        const a=courtyardSteps[i-1],b=courtyardSteps[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<3.2){
          const w=(1-ease((d-1.3)/1.9))*ease((roadDistance-5.2)/2.0);
          y=mix(y,mix(a.y,b.y,t),w);
        }
      }
      for(const f of wfFlights){
        const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-f.a.x)*dx+(pz-f.a.z)*dz)/l2),d=Math.hypot(px-f.a.x-t*dx,pz-f.a.z-t*dz);
        if(d<3.8){
          const w=(1-ease((d-1.5)/2.3))*ease((roadDistance-5.4)/2.0);
          y=mix(y,mix(f.a.y,f.b.y,t),w);
        }
      }
      let wSum=0,wWeight=0,wMax=0;
      for(const seg of esNear(px,pz)||[]){
        const t=clamp(((px-seg.a.x)*seg.dx+(pz-seg.a.z)*seg.dz)/seg.len2);
        const d=Math.hypot(px-seg.a.x-t*seg.dx,pz-seg.a.z-t*seg.dz);
        if(d>=seg.width+seg.blend)continue;
        const w=1-ease((d-seg.width)/seg.blend),w2=w*w;
        const gy=mix(seg.a.y,seg.b.y,t)-1.08;
        wSum+=gy*w2;wWeight+=w2;wMax=Math.max(wMax,w);
      }
      if(wWeight>0){
        const cut=ease((roadDistance-5.1)/1.3)*ease((dist({x:px,z:pz},hp)-7.5)/3.0);
        y=mix(y,wSum/wWeight,wMax*cut);
      }
    }
    return y;
  }

  function deckHeight(px,pz){
    if(Math.abs(px-sc.x)<56&&Math.abs(pz-sc.z)<56){
      const [u,v]=sl(px,pz);
      if(u>=rooftopDeck.u0&&u<=rooftopDeck.u1&&v>=rooftopDeck.v0&&v<=rooftopDeck.v1)return rooftopDeck.y;
      const dx=schoolStair.b.x-schoolStair.a.x,dz=schoolStair.b.z-schoolStair.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
      const along=(px-schoolStair.a.x)*ux+(pz-schoolStair.a.z)*uz,across=(px-schoolStair.a.x)*uz-(pz-schoolStair.a.z)*ux,t=along/len;
      if(Math.abs(across)<=schoolStair.width/2&&t>=0&&t<=1)return mix(schoolStair.a.y,schoolStair.b.y,Math.ceil(t*schoolStair.steps)/schoolStair.steps);
      if(u>=-24.2&&u<=24.2&&v>=-22.2&&v<=.8)return slevel+.12;
      if(u>=28.2&&u<=43.8&&v>=-18.2&&v<=4.2)return slevel+.10;
    }
    if(px>310&&px<530&&pz>110&&pz<245){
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
      for(const fl of wfFlights){
        const dx=fl.b.x-fl.a.x,dz=fl.b.z-fl.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
        const along=(px-fl.a.x)*ux+(pz-fl.a.z)*uz,across=(px-fl.a.x)*uz-(pz-fl.a.z)*ux,t=along/len;
        if(Math.abs(across)<=fl.width/2&&t>=0&&t<=1)return mix(fl.a.y,fl.b.y,Math.ceil(t*fl.steps)/fl.steps);
      }
    }
    return -Infinity;
  }

  function reserved(px,pz){
    if(Math.abs(px-sc.x)<52&&Math.abs(pz-sc.z)<52)return true;
    if(px>295&&px<550&&pz>115&&pz<250){
      if(dist({x:px,z:pz},hp)<18||dist({x:px,z:pz},eastBridge)<10||dist({x:px,z:pz},promBridge)<10)return true;
      for(const f of wfFlights){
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

  return {school,eastStream,sakuraHouse,solids:[...sSolids,...hSolids],terrain,deckHeight,reserved};
}
