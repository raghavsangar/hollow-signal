// The terrain, walk surfaces and scene all use the same surveyed elevations.
export function createRidge(shorePoint,rawHeight){
  const x=-464,z=-448,level=Math.round(rawHeight(x,z))+24,point=(u,v,y=level)=>({x:x+u,z:z+v,y});
  const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const road={...shorePoint(-2.30,150)};road.y=rawHeight(road.x,road.z);
  const trail=[road,...[[119,69],[104,39],[81,33],[62,43],[62,82],[34,92],[5,108],
    [-28,94],[-40,75],[-24,77],[0,66],[0,27],[0,13]].map(([u,v])=>point(u,v))];
  const lengths=[0];for(let i=1;i<trail.length;i++)lengths.push(lengths[i-1]+dist(trail[i-1],trail[i]));
  const end=lengths.at(-2);
  trail.forEach((p,i)=>{p.y=mix(road.y,level,Math.min(1,lengths[i]/end));});
  const bridges=[{name:'Maple Bridge',index:4,width:4.8,arches:3},{name:'Crown Bridge',index:11,width:5.8,arches:3}]
    .map(b=>({...b,a:trail[b.index],b:trail[b.index+1]}));
  const gallery={x:x+24,z:z-13,w:12,d:16,y:level+5.2};
  const stair={a:point(24,15,level+.12),b:point(24,-5,gallery.y),width:4.5,steps:32};
  const upperLanding={...point(31,-14,gallery.y),w:3.4,d:4.1};
  const lookout={...point(31,20,level+14.2),r:3.3};
  const wallStair={a:point(31,-12,gallery.y),b:point(31,17.05,lookout.y),width:3,steps:56};
  const hall={x:x-3,z:z-12,w:25,d:13,h:19};
  const towers=[[-30,-20,4.1,26],[12,-20,4.4,36],[-28,17,3.8,20],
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
  const curtain=(u,v,w,d)=>box(u,v,w,d,2.1,'castle-curtain');
  curtain(0,-25,67,1);curtain(-33,0,1,50);curtain(33,0,1,50);
  for(const [u,w]of[[-30.5,5],[-14,20],[18.5,29]])curtain(u,25,w,1);
  box(-20,-2,7,18,11,'castle-wing');box(-3,-18.5,25,.7,19,'hall-wall');
  for(const u of [-15.5,9.5])box(u,-12,.7,13,19,'hall-wall');
  for(const u of [-10.75,4.75])box(u,-5.5,9.5,.7,19,'hall-wall');
  for(const u of [-5,5])box(u,24,3.1,5,7,'gatehouse');
  function parapets(a,b,width){
    for(const side of [-1,1])solids.push({x:a.x+side*(width/2-.14),z:(a.z+b.z)/2,
      w:.28,d:Math.abs(b.z-a.z),height:1.04,y:Math.min(a.y,b.y),type:'box',solid:true,kind:'bridge-rail'});
  }
  const crossings=[...bridges,stair,wallStair];
  for(const b of crossings)parapets(b.a,b.b,b.width);
  for(const [u,v,w,d]of[[18,-13,.34,16],[30,-18.55,.34,4.9],[30,-8.5,.34,7],[24,-21,12,.34],
    [19.9,-5,3.8,.34],[28.1,-5,3.8,.34],[31.3,-16.05,2.7,.32],[32.5,-14,.32,4.1]])
    box(u,v,w,d,1.05,'gallery-rail',gallery.y);

  const stream=[point(-25,1,level+.21),point(-26,12,level+.15),point(-26,25,level+.08),
    point(-25,29.3,level-.3),point(-24,32,level-14),point(-20,37,level-21),
    ...[[-9,43],[0,47],[23,51],[46,58],[67,66],[87,78]].map(([u,v])=>point(u,v,rawHeight(x+u,z+v)-8.8)),
    ...[[-2.35,167],[-2.353,158.5],[-2.355,150],[-2.348,141],[-2.34,127],[-2.35,110],[-2.357,98.5],[-2.36,90],
      [-2.368,81],[-2.377,69],[-2.383,51],[-2.380,41],[-2.375,32],[-2.365,23],[-2.358,17.5],
      [-2.352,8],[-2.344,3],[-2.34,-5]].map(([a,s])=>{
      const p=shorePoint(a,s);
      if(s===158.5)return {...p,y:rawHeight(shorePoint(-2.355,150).x,shorePoint(-2.355,150).z)-2.25};
      if(s===98.5)return {...p,y:rawHeight(shorePoint(-2.36,90).x,shorePoint(-2.36,90).z)-2.25};
      if(s===41)return {...p,y:rawHeight(shorePoint(-2.375,32).x,shorePoint(-2.375,32).z)-2.35};
      if(s===23)return {...p,y:rawHeight(shorePoint(-2.375,32).x,shorePoint(-2.375,32).z)-2.95};
      if(s===17.5)return {...p,y:4.65};
      return {...p,y:s<0?.035:s===3?.6:s===8?3.5:rawHeight(p.x,p.z)-2.45};
    })];
  for(let i=1;i<stream.length;i++)stream[i].y=Math.min(stream[i].y,stream[i-1].y-.025);
  const cells=new Map(),cell=16;
  function index(a,b,kind,width,blend){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz,r=width+blend;
    const s={a,b,kind,width,blend,dx,dz,len2};
    for(let i=Math.floor((Math.min(a.x,b.x)-r)/cell);i<=Math.floor((Math.max(a.x,b.x)+r)/cell);i++)
      for(let j=Math.floor((Math.min(a.z,b.z)-r)/cell);j<=Math.floor((Math.max(a.z,b.z)+r)/cell);j++){
        const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(s);
      }
  }
  for(let i=0;i<trail.length-1;i++)index(trail[i],trail[i+1],bridges.some(b=>b.index===i)?'span':'trail',2.9,6.6);
  for(let i=0;i<stream.length-1;i++)index(stream[i],stream[i+1],'water',i<3?1.55:2.08,4.6);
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
    let path,water,span;
    for(const s of near(px,pz)||[]){
      const {d,t,y:grade}=sample(s,px,pz);
      if(d>=s.width+s.blend)continue;
      const weight=1-ease((d-s.width)/s.blend);
      if(s.kind==='trail'){if(!path||d<path.d)path={d,y:grade,weight};}
      else if(s.kind==='span'){const endEase=ease(Math.min(t,1-t)/.09);span={y:grade-.26-12*endEase*Math.sin(t*Math.PI),weight};}
      else if(!water||d<water.d)water={d,y:grade-.66,weight};
    }
    if(path)y=mix(y,path.y,path.weight*ease((roadDistance-5.3)/3.3));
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
    if(Math.hypot(px-lookout.x,pz-lookout.z)<=lookout.r)return lookout.y;
    if(Math.abs(px-upperLanding.x)<=upperLanding.w/2&&Math.abs(pz-upperLanding.z)<=upperLanding.d/2)return upperLanding.y;
    if(Math.abs(px-gallery.x)<=gallery.w/2&&Math.abs(pz-gallery.z)<=gallery.d/2)return gallery.y;
    for(const b of crossings){
      const t=(pz-b.a.z)/(b.b.z-b.a.z);
      if(Math.abs(px-b.a.x)<=b.width/2&&t>=0&&t<=1)
        return mix(b.a.y,b.b.y,b.steps?Math.ceil(t*b.steps)/b.steps:t);
    }
    return -Infinity;
  }
  function reserved(px,pz){
    if(edge(px,pz)<11)return true;
    return near(px,pz)?.some(s=>sample(s,px,pz).d<s.width+4.4)??false;
  }
  const autumn=(px,pz)=>Math.hypot((px-x-20)/1.20,pz-z-26)<132;
  return {name:'Highmere Castle',x,z,level,trail,bridges,stair,gallery,upperLanding,wallStair,lookout,hall,towers,solids,stream,
    terrain,deckHeight,reserved,autumn};
}
