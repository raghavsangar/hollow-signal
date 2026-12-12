const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=clamp(t);return x*x*(3-2*x);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createEastCampus(shorePoint,rawHeight){
  // ── 1. STILLWATER HIGH SCHOOL (Northeast lakeside terrace a = -1.18, s = 59) ──
  const sc=shorePoint(-1.18,59),lake=shorePoint(-1.18,0),ring=shorePoint(-1.18,32);
  const syaw=Math.atan2(lake.x-sc.x,lake.z-sc.z),scos=Math.cos(syaw),ssin=Math.sin(syaw);
  const slevel=rawHeight(sc.x,sc.z);
  const sw=(u,v)=>({x:sc.x+u*scos+v*ssin,z:sc.z-u*ssin+v*scos});
  const sl=(px,pz)=>{const dx=px-sc.x,dz=pz-sc.z;return [dx*scos-dz*ssin,dx*ssin+dz*scos];};

  const sSolids=[];
  const sBox=(u,v,w,d,h,y=slevel,kind='school-wall')=>{
    const p=sw(u,v);
    sSolids.push({x:p.x,z:p.z,w,d,yaw:syaw,height:h,y,type:'box',solid:true,kind});
  };
  // Main 1F Classroom Wing (u: -20..+8, v: -15.5..-6.5) with 2 front entrances & 2 classroom doors
  sBox(-20,-11,.4,9.2,7.6);
  sBox(8,-11,.4,9.2,7.6);
  sBox(-6,-15.5,28.4,.4,7.6);
  sBox(-16.8,-6.5,6.4,.4,7.6);
  sBox(-5.5,-6.5,9.8,.4,7.6);
  sBox(5.3,-6.5,5.4,.4,7.6);
  // Interior 1F classroom divider walls (openings at u=-12 and u=+1)
  sBox(-16.8,-10.8,6.4,.3,3.5);
  sBox(-5.5,-10.8,9.8,.3,3.5);
  sBox(5.3,-10.8,5.4,.3,3.5);
  sBox(-4,-13.15,.3,4.7,3.5);
  // Classroom desk clusters (clear aisles so player navigates freely inside classrooms)
  for(const cx of [-16.5,-8.5,3.5])sBox(cx,-13.6,2.2,1.6,.9,slevel,'furniture');

  // Walkable Rooftop Wing behind main building (v: -21.5..-16.0, y = slevel + 7.4) & side staircase
  const rooftopY=slevel+7.4;
  const schoolStair={a:{...sw(10.6,-4.2),y:slevel},b:{...sw(10.6,-16.2),y:rooftopY},width:2.8,steps:38};
  const rooftopDeck={u0:-14,u1:12.4,v0:-21.5,v1:-16.0,y:rooftopY};
  sBox(-14,-18.75,.28,5.6,1.25,rooftopY,'school-rail');
  sBox(-.8,-21.4,26.6,.28,1.25,rooftopY,'school-rail');
  sBox(12.35,-18.75,.28,5.6,1.25,rooftopY,'school-rail');
  sBox(-4,-16.1,20.0,.28,1.25,rooftopY,'school-rail');
  sBox(-8.5,-19.0,3.2,2.4,2.4,rooftopY,'school-watertank');
  sBox(2.5,-19.2,4.2,2.2,2.5,rooftopY,'school-penthouse');
  // Stair guardrails (start cleanly past stair foot so diagonal approaches never graze)
  sBox(9.05,-10.5,.24,11.4,1.2,slevel,'school-stair-rail');
  sBox(12.15,-10.5,.24,11.4,1.2,slevel,'school-stair-rail');

  // Enterable Curved-Roof Basketball Gymnasium (u: +13.2..+23.8, v: -14.5..+1.5)
  sBox(23.8,-6.5,.4,16.2,6.8);
  sBox(18.5,-14.5,10.8,.4,6.8);
  sBox(18.5,1.5,10.8,.4,6.8);
  sBox(13.2,-10.1,.4,8.8,6.8); // leaves wide 3.4m doorway at v = -5.7..-2.3
  sBox(13.2,.2,.4,2.8,6.8);
  sBox(18.5,-13.4,1.2,.6,3.6,slevel,'gym-hoop');
  sBox(18.5,.4,1.2,.6,3.6,slevel,'gym-hoop');

  // Baseball / Sports Ground backstop mesh corner & floodlight posts (keeping front open!)
  sBox(-22.2,7.5,.25,13.0,3.6,slevel,'school-fence');
  sBox(-17.4,14.2,9.8,.25,3.6,slevel,'school-fence');
  for(const [fu,fv] of [[-21.2,13.6],[11.5,13.6]]){
    const p=sw(fu,fv);
    sSolids.push({x:p.x,z:p.z,radius:.35,height:11.0,y:slevel,type:'circle',solid:true,kind:'school-floodlight'});
  }

  // Front stairway connecting RING_ROAD (v ≈ 25.9, y=8.0) up into courtyard (v = 15.8, y = slevel)
  const ringDist=dist(sc,ring),ringY=rawHeight(ring.x,ring.z);
  const schoolSteps={a:{...sw(0,20.2),y:ringY},b:{...sw(0,15.6),y:slevel},width:6.2,steps:16};
  const schoolEntryPath=[
    {...sw(0,ringDist),y:ringY},
    {...sw(0,20.2),y:ringY},
    {...sw(0,15.6),y:slevel},
    {...sw(0,12.0),y:slevel},
  ];
  const school={name:'Stillwater High School',x:sc.x,z:sc.z,yaw:syaw,level:slevel,world:sw,local:sl,
    stair:schoolStair,rooftopDeck,steps:schoolSteps,entryPath:schoolEntryPath,solids:sSolids,
    center:{...sc,y:slevel},gym:{...sw(18.5,-6.5),y:slevel}};

  // ── 2. EAST STREAM + 2-TIER STEPPED WATERFALL + TRADITIONAL JAPANESE SAKURA HOUSE ──
  const esSpec=[
    [0.41,192,65.2],[0.41,183,59.8],[0.41,175,58.6],[0.41,169,48.8],
    [0.41,162,48.0],[0.41,156,40.4],
    [0.41,150,39.2], // beneath TERRACE_ROADS[2] (road y=42.22)
    [0.426,138,34.4],[0.386,124,29.6],[0.432,110,24.8],[0.402,99,20.6],
    [0.41,90,18.2],  // beneath TERRACE_ROADS[1] (road y=20.93)
    [0.422,80,15.2],[0.415,70,12.2],[0.415,62,12.15],[0.415,54,12.1],
    [0.404,43,8.9],
    [0.41,32,5.5],   // beneath RING_ROAD (road y=8.00)
    [0.414,21,5.0],[0.412,9,4.65], // beneath PROMENADE (y=8.00)
    [0.41,3,.6],[0.41,-5,.04]
  ];
  const esPoints=esSpec.map(([a,s,y])=>({...shorePoint(a,s),a,s,y}));
  for(let i=1;i<esPoints.length;i++)esPoints[i].y=Math.min(esPoints[i].y,esPoints[i-1].y-.025);

  const ebC=shorePoint(0.415,49),ebN=shorePoint(0.41,45),ebP=shorePoint(0.415,54);
  const ebYaw=Math.atan2(ebN.x-ebP.x,ebN.z-ebP.z)+Math.PI/2;
  const eastBridge={x:ebC.x,z:ebC.z,y:rawHeight(ebC.x,ebC.z)+.12,yaw:ebYaw,len:11.8,width:3.2,arch:1.25};
  // Keep Marine Drive Promenade level at y=8.00m across the East Stream mouth via a flat stone bridge deck
  const epC=shorePoint(0.412,9),epA=shorePoint(0.39,9),epB=shorePoint(0.434,9);
  const promBridge={x:epC.x,z:epC.z,y:8.00,yaw:Math.atan2(epB.x-epA.x,epB.z-epA.z),len:12.0,width:4.4};

  // Stepped waterfall overlook stairs beside Tiers 1 & 2 (TERRACE_ROADS[2] -> Upper Gorge)
  const wfBase=shorePoint(0.388,150),wfMid=shorePoint(0.388,166),wfTop=shorePoint(0.388,180);
  const wfFlights=[
    {a:{...wfBase,y:rawHeight(wfBase.x,wfBase.z)},b:{...wfMid,y:48.8},width:3.0,steps:18},
    {a:{...wfMid,y:48.8},b:{...wfTop,y:59.0},width:3.0,steps:20},
  ];

  // Traditional Two-Story Japanese Sakura House (a = 0.455, s = 63 overlooking koi pond)
  const hp=shorePoint(0.455,63),pondP=shorePoint(0.415,62),hyaw=Math.atan2(pondP.x-hp.x,pondP.z-hp.z);
  const hcos=Math.cos(hyaw),hsin=Math.sin(hyaw),hlevel=13.85;
  const hw=(u,v)=>({x:hp.x+u*hcos+v*hsin,z:hp.z-u*hsin+v*hcos});
  const hl=(px,pz)=>{const dx=px-hp.x,dz=pz-hp.z;return [dx*hcos-dz*hsin,dx*hsin+dz*hcos];};
  const hSolids=[];
  const hBox=(u,v,w,d,h,y=hlevel,kind='sakura-house-wall')=>{
    const p=hw(u,v);
    hSolids.push({x:p.x,z:p.z,w,d,yaw:hyaw,height:h,y,type:'box',solid:true,kind});
  };
  // House footprint u: -4.4..+4.4, v: -4.4..+2.8 (with wide 2.8m shoji doorway at u=0, v=+2.8 onto front engawa!)
  hBox(-4.4,-.8,.35,7.4,7.4);
  hBox(4.4,-.8,.35,7.4,7.4);
  hBox(0,-4.4,9.0,.35,7.4);
  hBox(-2.9,2.8,3.2,.35,7.4);
  hBox(2.9,2.8,3.2,.35,7.4);
  hBox(-2.4,-.5,1.2,1.2,.9,hlevel,'furniture'); // low tea table inside tatami room
  // East Stream bridge rails + Sakura tree trunks
  for(const side of [-1,1]){
    const nx=Math.cos(ebYaw),nz=-Math.sin(ebYaw);
    hSolids.push({x:eastBridge.x+nx*side*(eastBridge.width/2-.14),z:eastBridge.z+nz*side*(eastBridge.width/2-.14),
      w:.28,d:eastBridge.len,yaw:ebYaw,height:1.1,y:eastBridge.y,type:'box',solid:true,kind:'east-bridge-rail'});
  }
  for(const [u,v,r] of [[-7.2,2.5,.45],[6.8,-1.5,.48],[-6.5,-5.8,.42],[5.8,5.4,.35]]){
    const p=hw(u,v);
    hSolids.push({x:p.x,z:p.z,radius:r,height:6.5,y:hlevel,type:'circle',solid:true,kind:'sakura-tree'});
  }

  // Stepping stone garden path from TERRACE_ROADS[1] -> Sakura House -> Koi Pond -> East Bridge -> RING_ROAD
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

  const sakuraHouse={name:'Sakura Garden Villa',x:hp.x,z:hp.z,yaw:hyaw,level:hlevel,world:hw,local:hl,
    pond:pondP,pondY:12.1,bridge:eastBridge,veranda:{u0:-5.2,u1:5.2,v0:-4.4,v1:4.8,y:hlevel+.26},
    jetty:{u0:-1.8,u1:1.8,v0:4.8,v1:7.8,y:12.35},stepPath,solids:hSolids};
  const eastStream={name:'East Cascade Stream',points:esPoints,waterfall:{base:wfBase,mid:wfMid,top:wfTop,flights:wfFlights},
    bridge:eastBridge,promBridge,pond:pondP,pondY:12.1,sakuraHouse,solids:hSolids};

  // Spatial cell index for East Stream channel + road grading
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
    const pond=(i>=13&&i<=15);
    indexSeg(esPoints[i],esPoints[i+1],pond?4.8:2.15,pond?5.5:4.2);
  }
  const esNear=(px,pz)=>esCells.get(Math.floor(px/cell)+','+Math.floor(pz/cell));

  function terrain(px,pz,y,roadDistance){
    // High School campus flat pad + entrance ramp
    if(Math.abs(px-sc.x)<48&&Math.abs(pz-sc.z)<48){
      const [u,v]=sl(px,pz);
      const padEdge=Math.max(Math.abs(u)-24.5,v-16.5,-21.8-v);
      if(padEdge<7){
        const cut=(1-ease(Math.max(0,padEdge)/7))*ease((roadDistance-5.2)/2.5);
        y=mix(y,slevel,cut);
      }
      if(Math.abs(u)<4.8&&v>=15.4&&v<=25.8){
        const t=clamp((20.2-v)/4.6);
        const target=v>20.2?ringY:mix(ringY,slevel,t);
        const w=ease((4.8-Math.abs(u))/1.8)*ease((roadDistance-5.2)/2.0);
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
      let water=null;
      for(const seg of esNear(px,pz)||[]){
        const t=clamp(((px-seg.a.x)*seg.dx+(pz-seg.a.z)*seg.dz)/seg.len2);
        const d=Math.hypot(px-seg.a.x-t*seg.dx,pz-seg.a.z-t*seg.dz);
        if(d>=seg.width+seg.blend)continue;
        const w=1-ease((d-seg.width)/seg.blend),gy=mix(seg.a.y,seg.b.y,t)-.65;
        if(!water||d<water.d)water={d,y:gy,w};
      }
      if(water){
        const cut=ease((roadDistance-5.6)/3.0)*ease((dist({x:px,z:pz},hp)-7.5)/3.5);
        y=mix(y,water.y,water.w*cut);
      }
      // Gentle garden path ramp beside Sakura House
      for(let i=1;i<stepPath.length;i++){
        const a=stepPath[i-1],b=stepPath[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-a.x)*dx+(pz-a.z)*dz)/l2),d=Math.hypot(px-a.x-t*dx,pz-a.z-t*dz);
        if(d<3.4){
          const w=(1-ease((d-1.4)/2.0))*ease((roadDistance-5.3)/2.0);
          y=mix(y,mix(a.y,b.y,t),w);
        }
      }
      // Waterfall side stone path grading
      for(const f of wfFlights){
        const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,l2=dx*dx+dz*dz||1;
        const t=clamp(((px-f.a.x)*dx+(pz-f.a.z)*dz)/l2),d=Math.hypot(px-f.a.x-t*dx,pz-f.a.z-t*dz);
        if(d<3.8){
          const w=(1-ease((d-1.5)/2.3))*ease((roadDistance-5.4)/2.0);
          y=mix(y,mix(f.a.y,f.b.y,t),w);
        }
      }
    }
    return y;
  }

  function deckHeight(px,pz){
    // High School walkable decks & staircases
    if(Math.abs(px-sc.x)<42&&Math.abs(pz-sc.z)<42){
      const [u,v]=sl(px,pz);
      if(u>=rooftopDeck.u0&&u<=rooftopDeck.u1&&v>=rooftopDeck.v0&&v<=rooftopDeck.v1)return rooftopDeck.y;
      for(const fl of [schoolStair,schoolSteps]){
        const dx=fl.b.x-fl.a.x,dz=fl.b.z-fl.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
        const along=(px-fl.a.x)*ux+(pz-fl.a.z)*uz,across=(px-fl.a.x)*uz-(pz-fl.a.z)*ux,t=along/len;
        if(Math.abs(across)<=fl.width/2&&t>=0&&t<=1)return mix(fl.a.y,fl.b.y,Math.ceil(t*fl.steps)/fl.steps);
      }
      if(u>=-20.5&&u<=8.5&&v>=-15.8&&v<=-6.2)return slevel+.12;
      if(u>=13.0&&u<=24.0&&v>=-14.7&&v<=1.7)return slevel+.10;
    }
    // Sakura House veranda / interior tatami floor / pond jetty / East Stream bridge / waterfall stairs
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
      if(Math.abs(pdx*pc-pdz*ps)<=promBridge.width/2&&Math.abs(pdx*ps+pdz*pc)<=promBridge.len/2)
        return promBridge.y;
      for(const fl of wfFlights){
        const dx=fl.b.x-fl.a.x,dz=fl.b.z-fl.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
        const along=(px-fl.a.x)*ux+(pz-fl.a.z)*uz,across=(px-fl.a.x)*uz-(pz-fl.a.z)*ux,t=along/len;
        if(Math.abs(across)<=fl.width/2&&t>=0&&t<=1)return mix(fl.a.y,fl.b.y,Math.ceil(t*fl.steps)/fl.steps);
      }
    }
    return -Infinity;
  }

  function reserved(px,pz){
    if(Math.abs(px-sc.x)<36&&Math.abs(pz-sc.z)<36)return true;
    if(px>295&&px<550&&pz>115&&pz<250){
      if(dist({x:px,z:pz},hp)<18||dist({x:px,z:pz},eastBridge)<10)return true;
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
