// The terrain, walk surfaces and scene all use the same surveyed elevations.
export function createRidge(shorePoint,rawHeight){
  const x=-464,z=-448,level=Math.round(rawHeight(x,z))+24,point=(u,v,y=level)=>({x:x+u,z:z+v,y});
  const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const road={...shorePoint(-2.30,150)};road.y=rawHeight(road.x,road.z);
  const trail=[road,...[[119,69],[104,39],[81,33],[62,43],[62,82],[38,98],[10,112],
    [-18,108],[-32,90],[-16,74],[0,66],[0,27],[0,13]].map(([u,v])=>point(u,v))];
  const lengths=[0];for(let i=1;i<trail.length;i++)lengths.push(lengths[i-1]+dist(trail[i-1],trail[i]));
  const end=lengths.at(-2);
  trail.forEach((p,i)=>{p.y=mix(road.y,level,Math.min(1,lengths[i]/end));});
  const bridges=[{name:'Maple Bridge',index:4,width:4.8,arches:3},{name:'Crown Bridge',index:11,width:5.8,arches:3}]
    .map(b=>({...b,a:trail[b.index],b:trail[b.index+1]}));
  const gallery={x:x+24,z:z-13,w:12,d:16,y:level+5.2};
  const stair={a:point(24,15,level+.12),b:point(24,-5,gallery.y),width:4.5,steps:32};
  const grandStair={a:point(9.5,-9,level+.12),b:point(18.0,-9,gallery.y),width:3.6,steps:20};
  const rooftopDeck={...point(5,-22,level+11.2),w:38,d:5.5};
  const rooftopStair={a:point(21.5,-14.3,gallery.y),b:point(21.5,-21,rooftopDeck.y),width:3.6,steps:25};
  const upperLanding={...point(31,-14,gallery.y),w:3.4,d:4.1};
  const lookout={...point(31,20,level+14.2),r:3.3};
  const wallStair={a:point(31,-12,gallery.y),b:point(31,17.05,lookout.y),width:3,steps:56};
  const hall={x:x-3,z:z-12,w:25,d:13,h:19};
  const wingRooms={x:x-23.5,z:z-1,w:10,d:29,h:10};
  const pond={x:x-11.5,z:z+4.0,w:6.2,d:14.2};
  const towers=[[-30,-20,4.1,26],[29,-21,4.2,24],[-28,17,3.8,20],
    [-9,24,3.1,17],[9,24,3.1,19],[31,20,3.3,17]].map(([u,v,r,h])=>({...point(u,v),r,h}));
  const solids=[],box=(u,v,w,d,h,kind,y=level)=>solids.push({...point(u,v,y),w,d,height:h,type:'box',solid:true,kind});
  for(const t of towers){
    if(t.x===lookout.x&&t.z===lookout.z)continue;
    solids.push({...t,radius:t.r,height:t.h,type:'circle',solid:true,kind:'castle-tower'});
  }
  for(let i=0;i<36;i++){
    const a=2*Math.PI*i/36,dx=Math.sin(a)*lookout.r,dz=Math.cos(a)*lookout.r;
    if(dz<0&&Math.abs(dx)<wallStair.width/2+.15)continue;
    solids.push({x:lookout.x+dx,z:lookout.z+dz,y:level,radius:.35,height:lookout.y-level+1.05,
      type:'circle',solid:true,kind:'lookout-rim'});
  }
  const curtain=(u,v,w,d)=>box(u,v,w,d,2.6,'castle-curtain');
  curtain(0,-25.6,68,1);curtain(-33,0,1,51);curtain(33,0,1,51);
  for(const [u,w]of[[-30.5,5],[-14,20],[18.5,29]])curtain(u,25,w,1);
  // Enterable Japanese West Palace Wing (Samurai Quarters, Meeting Room, Guest Room — 2.6m courtyard veranda at u=-17.2)
  box(-28.5,-1,.7,29,10,'room-wall');
  box(-23.5,-15.5,10,.7,10,'room-wall');box(-23.5,13.5,10,.7,10,'room-wall');
  box(-23.5,-5.5,10,.6,8,'room-wall');box(-23.5,4.0,10,.6,8,'room-wall');
  for(const [v,d]of[[-14,3],[-7.1,3.2],[-3.9,2.8],[2.4,2.8],[5.6,2.8],[11.9,3.2]])box(-18.5,v,.6,d,10,'room-wall');
  // Main Hall walls (open south gate u=-3, and open east arch u=9.5, v=-10.8..-7.2 for Grand Staircase)
  box(-3,-18.5,25,.7,19,'hall-wall');
  box(-15.5,-12,.7,13,19,'hall-wall');
  box(9.5,-14.8,.7,7.6,19,'hall-wall');box(9.5,-6.3,.7,1.8,19,'hall-wall');
  for(const u of [-10.75,4.75])box(u,-5.5,9.5,.7,19,'hall-wall');
  for(const u of [-5,5])box(u,24,3.1,5,7,'gatehouse');
  // Courtyard water-garden pond (u = -14.8..-8.2, v = -3.2..+11.2) with open E-W arched bridge span at v = +2.4..+5.6
  for(const u of [-14.8,-8.2]){
    box(u,-.4,.7,5.2,1.2,'pond-curb');
    box(u,8.4,.7,5.2,1.2,'pond-curb');
  }
  for(const v of [-3.2,11.2])box(-11.5,v,6.8,.7,1.2,'pond-curb');
  for(const s of [-1,1])box(-11.5,4.0+s*1.5,8.2,.24,1.05,'pond-bridge-rail',level+.1);
  function parapets(a,b,width){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=dz/len,nz=-dx/len;
    const w=Math.abs(dx)>.5?Math.abs(dx):.28,d=Math.abs(dz)>.5?Math.abs(dz):.28;
    for(const side of [-1,1])solids.push({x:(a.x+b.x)/2+nx*side*(width/2-.14),z:(a.z+b.z)/2+nz*side*(width/2-.14),
      w,d,height:1.04,y:Math.min(a.y,b.y),type:'box',solid:true,kind:'bridge-rail'});
  }
  const crossings=[...bridges,stair,wallStair,grandStair,rooftopStair];
  for(const b of crossings)parapets(b.a,b.b,b.width);
  for(const [u,v,w,d]of[[18,-15.9,.34,10.2],[18,-6.1,.34,2.2],[30,-18.55,.34,4.9],[30,-8.5,.34,7],
    [18.85,-21,1.7,.34],[26.65,-21,6.7,.34],
    [19.9,-5,3.8,.34],[28.1,-5,3.8,.34],[31.3,-16.05,2.7,.32],[32.5,-14,.32,4.1]])
    box(u,v,w,d,1.05,'gallery-rail',gallery.y);
  for(const [u,v,w,d]of[[-14,-22,.34,5.5],[5,-24.75,38,.34],[24,-22,.34,5.5],[2.75,-19.25,33.5,.34],[23.65,-19.25,.7,.34]])
    box(u,v,w,d,1.05,'gallery-rail',rooftopDeck.y);

  const stream=[point(-11.5,-.5,level+.20),point(-11.5,10.2,level+.14),point(-13.8,24.8,level-.08),
    point(-18.5,29.5,level-.45),point(-21.0,33.0,level-14),point(-18.5,37.0,level-21),
    ...[[-9,43],[0,47],[23,51],[46,58],[67,66],[87,78]].map(([u,v])=>point(u,v,rawHeight(x+u,z+v)-8.8)),
    ...[[-2.35,167],[-2.353,158.5],[-2.355,150],[-2.348,141],[-2.27,126],[-2.41,111],[-2.357,98.5],[-2.36,90],
      [-2.368,81],[-2.42,73],[-2.31,64],[-2.39,47],[-2.375,32],[-2.365,23],[-2.358,17.5],
      [-2.352,8],[-2.344,3],[-2.34,-5]].map(([a,s])=>{
      const p=shorePoint(a,s);
      if(s===158.5)return {...p,y:rawHeight(shorePoint(-2.355,150).x,shorePoint(-2.355,150).z)-2.25};
      if(s===98.5)return {...p,y:rawHeight(shorePoint(-2.36,90).x,shorePoint(-2.36,90).z)-2.25};
      if(s===47)return {...p,y:rawHeight(shorePoint(-2.375,32).x,shorePoint(-2.375,32).z)-.45};
      if(s===23)return {...p,y:rawHeight(shorePoint(-2.375,32).x,shorePoint(-2.375,32).z)-2.95};
      if(s===17.5)return {...p,y:4.65};
      return {...p,y:s<0?.035:s===3?.6:s===8?3.5:rawHeight(p.x,p.z)-2.45};
    })];
  for(let i=1;i<stream.length;i++)stream[i].y=Math.min(stream[i].y,stream[i-1].y-.025);
  const sbCenter=stream[22];
  const sbDir=Math.atan2(stream[23].x-stream[21].x,stream[23].z-stream[21].z)+Math.PI/2;
  const streamBridge={x:sbCenter.x,z:sbCenter.z,y:rawHeight(sbCenter.x,sbCenter.z)+.08,yaw:sbDir,len:15.0,width:3.6,arch:1.55};
  for(const side of [-1,1]){
    const nx=Math.cos(sbDir),nz=-Math.sin(sbDir);
    solids.push({x:streamBridge.x+nx*side*(streamBridge.width/2-.15),z:streamBridge.z+nz*side*(streamBridge.width/2-.15),
      w:.30,d:streamBridge.len,yaw:sbDir,height:1.1,y:streamBridge.y,type:'box',solid:true,kind:'stream-bridge-rail'});
  }
  const cells=new Map(),cell=16;
  function index(a,b,kind,width,blend){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz,r=width+blend;
    const s={a,b,kind,width,blend,dx,dz,len2};
    for(let i=Math.floor((Math.min(a.x,b.x)-r)/cell);i<=Math.floor((Math.max(a.x,b.x)+r)/cell);i++)
      for(let j=Math.floor((Math.min(a.z,b.z)-r)/cell);j<=Math.floor((Math.max(a.z,b.z)+r)/cell);j++){
        const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(s);
      }
  }
  for(let i=0;i<trail.length-1;i++)index(trail[i],trail[i+1],bridges.some(b=>b.index===i)?'span':'trail',3.2,8.5);
  for(let i=3;i<stream.length-1;i++)index(stream[i],stream[i+1],'water',i<4?1.55:2.08,4.6);
  const near=(px,pz)=>cells.get(Math.floor(px/cell)+','+Math.floor(pz/cell));
  function sample(s,px,pz){
    const t=clamp(((px-s.a.x)*s.dx+(pz-s.a.z)*s.dz)/s.len2);
    return {t,d:Math.hypot(px-s.a.x-t*s.dx,pz-s.a.z-t*s.dz),y:mix(s.a.y,s.b.y,t)};
  }
  const edge=(px,pz)=>Math.max(Math.abs(px-x)-34,Math.abs(pz-z)-26);
  function terrain(px,pz,y,roadDistance){
    if(px>x+250||px<x-66||pz>z+245||pz<z-53)return y;
    const bluff=edge(px,pz);
    if(bluff<19)y=mix(y,level,1-ease(bluff/19));
    let pathSum=0,pathWeight=0,pathMax=0,water,span;
    for(const s of near(px,pz)||[]){
      const {d,t,y:grade}=sample(s,px,pz);
      if(d>=s.width+s.blend)continue;
      const weight=1-ease((d-s.width)/s.blend);
      if(s.kind==='trail'){
        const w2=weight*weight;
        pathSum+=grade*w2;pathWeight+=w2;pathMax=Math.max(pathMax,weight);
      }
      else if(s.kind==='span'){const endEase=ease(Math.min(t,1-t)/.09);span={y:grade-.26-12*endEase*Math.sin(t*Math.PI),weight};}
      else if(!water||d<water.d)water={d,y:grade-.66,weight};
    }
    if(pathWeight>0)y=mix(y,pathSum/pathWeight,pathMax*ease((roadDistance-5.3)/3.3));
    if(span)y=Math.min(y,mix(y,span.y,span.weight));
    // Keep the town streets and promenade as dry crossings above the stream.
    if(water){
      let cut=ease((roadDistance-5.6)/3.3);
      if(px>x+155&&pz>z+145){const bank=stream.at(-3);cut*=ease((dist({x:px,z:pz},bank)-4)/3);}
      y=mix(y,water.y,water.weight*cut);
    }
    return y;
  }
  function deckHeight(px,pz){
    // The rooftop flight sits above the gallery footprint. Its treads take precedence.
    for(const b of crossings){
      const dx=b.b.x-b.a.x,dz=b.b.z-b.a.z,len=Math.hypot(dx,dz)||1,ux=dx/len,uz=dz/len;
      const along=(px-b.a.x)*ux+(pz-b.a.z)*uz,across=(px-b.a.x)*uz-(pz-b.a.z)*ux,t=along/len;
      if(Math.abs(across)<=b.width/2&&t>=0&&t<=1)
        return mix(b.a.y,b.b.y,b.steps?Math.ceil(t*b.steps-1e-8)/b.steps:t);
    }
    if(Math.hypot(px-lookout.x,pz-lookout.z)<=lookout.r)return lookout.y;
    if(Math.abs(px-rooftopDeck.x)<=rooftopDeck.w/2&&Math.abs(pz-rooftopDeck.z)<=rooftopDeck.d/2)return rooftopDeck.y;
    if(Math.abs(px-upperLanding.x)<=upperLanding.w/2&&Math.abs(pz-upperLanding.z)<=upperLanding.d/2)return upperLanding.y;
    if(Math.abs(px-gallery.x)<=gallery.w/2&&Math.abs(pz-gallery.z)<=gallery.d/2)return gallery.y;
    if(Math.abs(px-pond.x)<=4.1&&Math.abs(pz-pond.z)<=1.5){
      const u=(px-pond.x)/4.1;return level+.14+.72*(1-u*u);
    }
    const sdx=px-streamBridge.x,sdz=pz-streamBridge.z,sc=Math.cos(streamBridge.yaw),ss=Math.sin(streamBridge.yaw);
    const slx=sdx*sc-sdz*ss,slz=sdx*ss+sdz*sc;
    if(Math.abs(slx)<=streamBridge.width/2&&Math.abs(slz)<=streamBridge.len/2){
      const u=slz/(streamBridge.len/2);return streamBridge.y+streamBridge.arch*(1-u*u);
    }
    return -Infinity;
  }
  function reserved(px,pz){
    if(edge(px,pz)<11||Math.hypot(px-streamBridge.x,pz-streamBridge.z)<10.5)return true;
    return near(px,pz)?.some(s=>sample(s,px,pz).d<s.width+4.4)??false;
  }
  function waterway(p,radius=0,dryCrossing=false){
    if(p.x<x-45||p.x>x+260||p.z<z-25||p.z>z+245)return false;
    if(Math.abs(p.x-pond.x)<pond.w/2-.1+radius&&Math.abs(p.z-pond.z)<pond.d/2-.1+radius)
      return deckHeight(p.x,p.z)<level;
    let bestD=Infinity,waterY=-Infinity;
    for(const s of near(p.x,p.z)||[]){
      if(s.kind!=='water')continue;
      const {d,y}=sample(s,p.x,p.z),hw=s.a===stream[3]?1.55:2.08;
      if(d-hw<bestD){bestD=d-hw;waterY=y;}
    }
    return bestD<radius&&deckHeight(p.x,p.z)<=waterY+.5&&!dryCrossing;
  }
  const autumn=(px,pz)=>Math.hypot((px-x-20)/1.20,pz-z-26)<132;
  return {name:'Highmere Castle',x,z,level,trail,bridges,stair,grandStair,rooftopStair,rooftopDeck,gallery,upperLanding,wallStair,lookout,hall,wingRooms,pond,streamBridge,towers,solids,stream,
    terrain,deckHeight,reserved,waterway,autumn};
}
