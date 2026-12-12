import * as THREE from 'three';
import { RIDGE_CASTLE as ridge, LAKE_CHAPEL, TERRAIN_STEP, terrainHeight, randomGenerator, distance, pathDistance } from './geography.js';
import { frame, piece, batch, lathe } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';

const pi=Math.PI;
function archShape(w,h,bottom=0){
  const s=new THREE.Shape(),r=w/2;
  s.moveTo(-r,bottom);s.lineTo(r,bottom);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,pi,false);s.closePath();return s;
}
function stoneArch(span,height,side,depth,slope=0){
  const shape=new THREE.Shape(),r=span/2,k=height-r;
  shape.moveTo(-r-side,-3.5);shape.lineTo(-r,-3.5);shape.lineTo(-r,k);
  shape.absarc(0,k,r,pi,0,true);shape.lineTo(r,-3.5);shape.lineTo(r+side,-3.5);
  shape.lineTo(r+side,height+side+(r+side)*slope);
  shape.lineTo(-r-side,height+side-(r+side)*slope);
  shape.closePath();
  const geom=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16});
  const uv=geom.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/3.2,uv.getY(i)/3.2);
  return geom;
}
function uvBox(w,h,d,tile=3.0){
  const g=new THREE.BoxGeometry(w,h,d),pos=g.attributes.position,norm=g.attributes.normal,uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const nx=Math.abs(norm.getX(i)),ny=Math.abs(norm.getY(i));
    if(nx>.5)uv.setXY(i,z/tile,y/tile);
    else if(ny>.5)uv.setXY(i,x/tile,z/tile);
    else uv.setXY(i,x/tile,y/tile);
  }
  return g;
}
export function buildRidge(scene,materials,plaster,warmWindows,trees,ribbon){
  const root=frame(scene),castle=frame(root,ridge.x,ridge.level,ridge.z),random=randomGenerator(84014);
  root.name='highmere-castle-precinct';
  const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,24);
  const ashlar=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#827d73';ctx.fillRect(0,0,s,s);
    for(let row=0;row<8;row++)for(let col=-1;col<5;col++){
      const shade=Math.round(172+random()*34);ctx.fillStyle=`rgb(${shade+5},${shade},${shade-11})`;
      ctx.fillRect(col*64+(row%2)*32,row*32+1,63,30);
    }
    for(let i=0;i<3200;i++){ctx.fillStyle=i%2?'#383c4218':'#fff1c628';ctx.fillRect(random()*s,random()*s,2,1);}
  });
  ashlar.wrapS=ashlar.wrapT=THREE.RepeatWrapping;
  const cone=new THREE.ConeGeometry(1,1,24),stone=new THREE.MeshStandardMaterial({map:ashlar,roughness:.92});
  const slate=new THREE.MeshStandardMaterial({color:0x465469,normalMap:materials.roof.normalMap,roughness:.76});
  const ivory=plaster.clone();ivory.color.set(0xffecc9);
  const trim=new THREE.MeshStandardMaterial({color:0xd9c8a9,roughness:.8});
  const wood=materials.wood,iron=new THREE.MeshStandardMaterial({color:0x363738,roughness:.65});
  const copper=new THREE.MeshStandardMaterial({color:0xad503d,emissive:0x391710,emissiveIntensity:.3,metalness:.16,roughness:.55});
  const gold=new THREE.MeshStandardMaterial({color:0xc2a366,metalness:.48,roughness:.5});
  const flag=new THREE.MeshStandardMaterial({color:0x943e3c,side:THREE.DoubleSide});
  const block=(p,m,x,y,z,w,h,d)=>piece(p,box,m,x,y,z,w,h,d);
  const drum=(p,m,x,y,z,r,h)=>piece(p,cyl,m,x,y,z,r,h,r);
  const windowShape=new THREE.ShapeGeometry(archShape(1,1.9));
  const dark=new THREE.MeshStandardMaterial({color:0x323d46,roughness:.36});
  const window=(p,x,y,z,s,yaw=0,lit=true)=>{
    const g=frame(p,x,y,z,yaw);
    piece(g,windowShape,trim,0,-.08,-.012,s*1.22,s*1.09,1);
    piece(g,windowShape,lit?warmWindows:dark,0,0,.012,s,s,1);
    block(g,stone,0,-.05,.08,s*1.28,.14,.24);
    block(g,trim,0,s*.92,.038,.075,s*1.78,.065);
  };
  const gable=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(0,1)]),
    {depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(pi/2);
  function roof(p,x,y,z,w,d,rise){
    const g=frame(p,x,y,z);piece(g,gable,ivory,0,0,0,w,rise,d);
    const run=d/2+.34,len=Math.hypot(run,rise);
    for(const side of [-1,1])block(g,slate,0,rise/2,side*run/2,w+.7,.25,len+.15).rotation.x=side*Math.atan2(rise,run);
    block(g,iron,0,rise+.07,0,w+.8,.19,.28);
  }
  function spire(p,x,y,z,r,h){
    piece(p,cone,slate,x,y+h/2,z,r,h,r);drum(p,trim,x,y-.12,z,r*1.01,.26);
    drum(p,gold,x,y+h+.39,z,.065,.95);
  }
  for(const s of ridge.solids){
    const x=s.x-ridge.x,z=s.z-ridge.z,h=s.height;
    if(['castle-curtain','gatehouse','hall-wall','castle-wing'].includes(s.kind)){
      block(castle,s.kind==='gatehouse'?stone:ivory,x,h/2-.16,z,s.w,h+.32,s.d);
      if(s.kind==='castle-curtain'){
        block(castle,trim,x,h,z,s.w+.15,.23,s.d+.15);
        const along=s.w>s.d,n=Math.ceil(Math.max(s.w,s.d)/2.2);
        for(let i=0;i<n;i++)block(castle,ivory,x+(along?(i+.5-n/2)*s.w/n:0),h+.39,
          z+(along?0:(i+.5-n/2)*s.d/n),along?1.06:s.w,.68,along?s.d:1.06);
      }
    }else if(s.kind==='gallery-rail'){
      const y=s.y-ridge.level,n=Math.ceil(Math.max(s.w,s.d)/.82),along=s.w>s.d;
      for(const top of [.11,.98])block(castle,trim,x,y+top,z,s.w+.05,.17,s.d+.05);
      for(let j=0;j<n;j++)
        drum(castle,trim,x+(along?(j+.5-n/2)*s.w/n:0),y+.54,z+(along?0:(j+.5-n/2)*s.d/n),.10,.80);
    }
  }
  const {w,d,h}=ridge.hall;
  block(castle,ivory,-3,(h+5.4)/2,-5.5,7,h-5.4,.74);
  piece(castle,stoneArch(6,5,.55,.72),stone,-3,0,-5.85);
  block(castle,stone,-3,5.51,-12,w,.27,d);
  block(castle,stone,-3,.075,-12,w,.15,d);
  block(castle,flag,-3,.16,-11,3.8,.025,11);
  for(const z of [-8.4,-12.1,-15.8])piece(castle,stoneArch(9.8,5.28,.28,.32),stone,-3,0,z);
  for(const y of [6.1,12.2,18.75])block(castle,trim,-3,y,-12,w+.54,.31,d+.54);
  roof(castle,-3,19,-12,25.6,14,9);
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=-13.6+i*3.03,z=-12+side*6.92,yaw=side===1?0:pi;
    for(const y of [7.6,13.3])window(castle,x,y,z,1.26,yaw,i%3!==1);
    if(i%2===0){
      const dormer=frame(castle,x,19.1,-12+side*5.58);
      block(dormer,ivory,0,.93,0,1.88,1.88,2.1);
      const g=frame(dormer,0,1.85,0,pi/2);roof(g,0,0,0,2.35,2.1,1.65);
      window(dormer,0,.35,side*1.08,.73,yaw,false);
    }
  }
  for(const side of [-1,1])for(let i=0;i<3;i++)
    window(castle,-3+side*12.88,11.4,-16+i*4,1.38,side*pi/2);
  const gate=stoneArch(6.6,6.0,.62,4.9);
  piece(castle,gate,ivory,0,0,21.55);block(castle,ivory,0,8.35,24,14.4,3.6,5.05);
  roof(castle,0,10.14,24,14.4,5.35,4.6);
  for(const x of [-4.6,0,4.6])window(castle,x,7.1,26.57,1.05);
  roof(castle,-20,11,-2,7.4,18.2,5.4);
  for(const z of [-8,-3,2,6])window(castle,-16.43,5.0,z,1.14,pi/2);
  for(const [i,t]of ridge.towers.entries()){
    const g=frame(castle,t.x-ridge.x,0,t.z-ridge.z),{r,h}=t;
    if(t.x===ridge.lookout.x&&t.z===ridge.lookout.z){
      const top=ridge.lookout.y-ridge.level;
      drum(g,ivory,0,top/2,0,r,top);drum(g,stone,0,top-.24,0,r+.18,.48);
      for(let j=0;j<20;j++){
        const a=j*pi/10,x=Math.sin(a)*r,z=Math.cos(a)*r;
        if(z<0&&Math.abs(x)<ridge.wallStair.width/2+.15)continue;
        block(g,ivory,x,top+.32,z,1.08,.64,.42).rotation.y=a;
        if(j%2===0)block(g,trim,x,top+.83,z,.66,.42,.49).rotation.y=a;
      }
      continue;
    }
    drum(g,ivory,0,h/2-.2,0,r,h+.4);
    for(const y of [1.1,h*.46,h-5.2,h-1.6])drum(g,trim,0,y,0,r*1.055,.33);
    for(let n=0;n<12;n++){
      const a=n*pi/6,bracket=block(g,stone,Math.sin(a)*r,h-4.85,Math.cos(a)*r,.47,1.2,.6);
      bracket.rotation.y=a;
    }
    drum(g,ivory,0,h-2.95,0,r*1.12,3.55);
    for(let n=0;n<8;n++){
      const a=n*pi/4;
      window(g,Math.sin(a)*r*1.13,h-4.1,Math.cos(a)*r*1.13,i===1?1.03:.78,a,n%3!==0);
      if(n%2===0)window(g,Math.sin(a)*r*1.015,h*.54,Math.cos(a)*r*1.015,.72,a,false);
    }
    spire(g,0,h-1.05,0,r*1.29,i===1?16:r*2.35);
  }
  for(const x of [-14.6,8.6])for(const z of [-18.1,-5.9]){
    drum(castle,ivory,x,17,z,1.12,8);spire(castle,x,21,z,1.45,5.6);
  }
  block(castle,materials.paving,-1,.064,8,35,.128,22);
  for(const [i,p]of ridge.trail.slice(1).entries()){
    if(!ridge.bridges.some(b=>b.index===i))ribbon([ridge.trail[i],p],4.6,materials.stone,.145).name='highmere-ridge-path';
  }
  const gradeBlock=(g,mat,x,top,start,end,w,thick,len,geo=box)=>{
    const angle=Math.atan2(end-start,len),len3=Math.hypot(len,end-start);
    const o=piece(g,geo,mat,x,top+(end-start)/2-(thick/2)*Math.cos(angle),len/2,geo===box?w:1,geo===box?thick:1,geo===box?len3:1);
    o.rotation.x=-angle;
    return o;
  };
  const masonry=frame(root);
  for(const bridge of ridge.bridges){
    const {a,b,width,arches}=bridge,len=distance(a,b),rise=b.y-a.y,span=len/arches,slope=rise/len;
    const len3=Math.hypot(len,rise);
    const g=frame(masonry,a.x,a.y,a.z,Math.atan2(b.x-a.x,b.z-a.z));
    gradeBlock(g,materials.stone,0,0,0,rise,width,.58,len,uvBox(width,.58,len3,3.2));
    // Smooth stone threshold aprons tying both ends flush into the trail surface
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    for(const [endZ,baseY,dir] of [[0,0,-1],[len,rise,1]]){
      const outerY=terrainHeight(a.x+dx*(endZ+dir*1.4),a.z+dz*(endZ+dir*1.4))+.13-a.y;
      const apronLen=1.5,dy=dir<0?baseY-outerY:outerY-baseY,ang=Math.atan2(dy,apronLen);
      const ap=piece(g,uvBox(width,.34,Math.hypot(apronLen,dy),3.0),materials.stone,0,(baseY+outerY)/2-.17*Math.cos(ang),endZ+dir*apronLen/2);
      ap.rotation.x=-ang;
    }
    const wallGeo=uvBox(.36,.95,len3,3.0);
    for(const side of [-1,1]){
      gradeBlock(g,stone,side*(width/2-.14),.92,0,rise,.36,.95,len,wallGeo);
      gradeBlock(g,trim,side*(width/2-.14),1.04,0,rise,.5,.18,len);
    }
    const archH=span*.71,archSide=.62,archGeo=stoneArch(span-1.18,archH,archSide,width-.52,slope);
    for(let j=0;j<arches;j++){
      const mid=(j+.5)*span,y=rise*(j+.5)/arches;
      const shell=piece(g,archGeo,stone,(width-.52)/2,y-archH-archSide-.25,mid);shell.rotation.y=-pi/2;
      for(const side of [-1,1]){
        const rad=(span-1.18)/2,p=frame(g,side*(width/2-.22),y-archSide-.25-rad,mid,-pi/2);
        for(let k=0;k<11;k++){
          const angle=(k+.5)*pi/11;
          block(p,trim,Math.cos(angle)*(rad+.14),Math.sin(angle)*(rad+.14),0,.46,.31,.16).rotation.z=angle;
        }
      }
    }
    const pierGeo=uvBox(width-.45,18.0,1.22,3.0);
    for(let j=0;j<=arches;j++){
      const y=rise*j/arches;
      piece(g,pierGeo,stone,0,y-9.52,j*span);
      for(const side of [-1,1])block(g,trim,side*(width/2-.14),y+.58,j*span,.62,1.18,.68);
    }
  }
  for(const stair of [ridge.stair,ridge.wallStair]){
    const sg=frame(masonry,stair.a.x,stair.a.y,stair.a.z,Math.atan2(stair.b.x-stair.a.x,stair.b.z-stair.a.z));
    const run=distance(stair.a,stair.b),rise=stair.b.y-stair.a.y,base=stair.a.y-ridge.level;
    for(let i=0;i<stair.steps;i++){
      const top=rise*(i+1)/stair.steps,h=top+base+.16,d=run/stair.steps+.01;
      piece(sg,uvBox(stair.width,h,d,2.8),stone,0,(top-base)/2-.08,(i+.5)*run/stair.steps);
    }
    for(const side of [-1,1])gradeBlock(sg,trim,side*(stair.width/2-.14),1.04,0,rise,.29,1.02,run);
  }
  for(const g of [ridge.gallery,ridge.upperLanding])
    block(masonry,stone,g.x,(g.y+ridge.level)/2,g.z,g.w,g.y-ridge.level,g.d);
  batch(masonry);
  function sign(p,title,sub,yaw=0){
    const g=frame(root,p.x,terrainHeight(p.x,p.z),p.z,yaw);
    block(g,wood,0,1.12,0,.17,2.24,.17);
    const map=signTexture(title,sub,'#35392e','#e7d4a0',3.3);
    piece(g,new THREE.PlaneGeometry(3,.91),new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide}),0,1.91,.1);
  }
  const head=ridge.trail[0];sign({x:head.x-4,z:head.z+1},'HIGHMERE CASTLE','RIDGE PATH / TWO BRIDGES',.55);
  sign({x:ridge.x+14,z:ridge.z+14},'LAKE GALLERY','EAST STAIR / SCENIC OVERLOOK',.35);
  const cg=frame(root,LAKE_CHAPEL.x,terrainHeight(LAKE_CHAPEL.x,LAKE_CHAPEL.z),LAKE_CHAPEL.z);
  const bulb=lathe([[.03,0],[.78,.03],[1,.2],[1.04,.37],[.94,.56],[.64,.75],[.26,.88],[.075,1]]);
  for(const [x,z,w,d]of[[-5.5,0,.4,14],[5.5,0,.4,14],[0,-7,11,.4],[-3.4,7,4.2,.4],[3.4,7,4.2,.4]])
    block(cg,ivory,x,3.38,z,w,7.24,d);
  block(cg,ivory,0,5.44,7,2.7,3.12,.4);
  for(const [x,z,w,d]of[[-5.5,0,.62,14.4],[5.5,0,.62,14.4],[0,-7,11.4,.62],[0,7,11.4,.62]])
    block(cg,trim,x,6.83,z,w,.3,d);
  piece(cg,stoneArch(2.6,3.9,.18,.48),trim,0,0,6.8);
  block(cg,stone,0,.08,0,11,.16,14);
  for(const z of [-3.6,2.4])piece(cg,bulb,copper,0,6.91,z,5.6,5.9,4.6);
  for(const [i,x]of [-5.9,5.9].entries()){
    const h=i?12.2:14.2;drum(cg,ivory,x,h/2,3,2.05,h);drum(cg,trim,x,h-.18,3,2.18,.44);
    piece(cg,bulb,copper,x,h,3,2.38,4.12,2.38);drum(cg,gold,x,h+4.46,3,.06,1.1);
    for(let j=0;j<6;j++){const a=j*pi/3;window(cg,x+Math.sin(a)*2.07,h-2.55,3+Math.cos(a)*2.07,.72,a,false);}
  }
  for(const x of [-3.5,3.5])window(cg,x,2.2,7.25,1.03);
  for(const side of [-1,1])for(const z of [-4.7,-1.2,6.2])window(cg,side*5.73,2.5,z,.86,side*pi/2,z>0);
  for(const x of [-3.3,0,3.3])window(cg,x,2.3,-7.24,1.05,pi,false);
  batch(castle);batch(cg);

  const woods=frame(root);woods.name='autumn-ridge-woods';
  const branch=new THREE.CylinderGeometry(.13,1,1,7),crown=new THREE.IcosahedronGeometry(1,1);
  const foliage=new THREE.MeshStandardMaterial({roughness:1,flatShading:true});
  const bark=materials.bark;
  const foliageMap=canvasTexture(128,(ctx,s)=>{
    for(let i=0;i<240;i++){
      const a=random()*2*pi,r=Math.sqrt(random())*s*.43;
      ctx.fillStyle=i%3?'#ebdca9':'#ab9a71';ctx.beginPath();
      ctx.ellipse(s/2+Math.cos(a)*r,s/2+Math.sin(a)*r,2+random()*5,1.7+random()*3,a,0,2*pi);ctx.fill();
    }
  });
  const sprays=new THREE.MeshStandardMaterial({map:foliageMap,side:THREE.DoubleSide,alphaTest:.38,roughness:1});
  const card=new THREE.PlaneGeometry(1,1),palette=[0xe89e37,0xad4625,0xde7130,0xd4b548,0xba6b2b,0x949647];
  for(const t of trees){
    const g=frame(woods,t.x,t.y,t.z,t.angle),h=t.height,color=palette[Math.floor(random()*palette.length)];
    piece(g,branch,bark,0,h*.36-.5,0,t.radius,h*.72+1,t.radius);
    for(let i=0;i<6;i++){
      const a=i*2.4,arm=(1-i*.12)*h*.19,x=Math.cos(a)*arm,z=Math.sin(a)*arm,y=h*(.52+i*.085);
      const twig=piece(g,branch,bark,x*.47,y-1.1,z*.47,t.radius*.34,Math.hypot(arm,2.4),t.radius*.34);
      twig.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,2.4,z).normalize());
      const r=h*(.17-i*.011);piece(g,crown,foliage,x,y,z,r,r*1.07,r,color);
      for(let j=0;j<3;j++){
        const c=piece(g,card,sprays,x,y+.12,z,r*2.75,r*2.7,1,color);
        c.rotation.set(-.31,j*pi/3+i,.12);
      }
    }
  }
  batch(woods);
  const rock=materials.rock.clone();rock.color.set(0x94928b);
  const outcrops=frame(root);
  for(let i=0;i<74;i++){
    const a=pi*2*i/74,px=ridge.x+Math.cos(a)*(41+random()*4),pz=ridge.z+Math.sin(a)*(35+random()*4);
    if(pathDistance({x:px,z:pz},[ridge.trail,ridge.stream])<7)continue;
    const r=2+random()*2;
    piece(outcrops,crown,rock,px,terrainHeight(px,pz)-r*.7,pz,r*1.5,r*1.6,r).rotation.y=a;
  }
  batch(outcrops);
  // Skin exposed rock on the actual terrain triangles so the waterfall bank cannot float off the bluff.
  const cragPos=[],cragUV=[],step=TERRAIN_STEP;
  for(let x=ridge.x-54;x<ridge.x+54;x+=step)for(let z=ridge.z-48;z<ridge.z+50;z+=step){
    for(const tri of [[[x,z],[x,z+step],[x+step,z]],[[x+step,z],[x,z+step],[x+step,z+step]]]){
      const pts=tri.map(([xx,zz])=>[xx,terrainHeight(xx,zz)+.035,zz]),ys=pts.map(p=>p[1]);
      if(Math.max(...ys)-Math.min(...ys)<1.04)continue;
      for(const p of pts){cragPos.push(...p);cragUV.push((p[0]+p[2]*.74)/3.7,p[1]/3.7);}
    }
  }
  const bluff=new THREE.BufferGeometry();bluff.setAttribute('position',new THREE.Float32BufferAttribute(cragPos,3));
  bluff.setAttribute('uv',new THREE.Float32BufferAttribute(cragUV,2));bluff.computeVertexNormals();
  const cliff=materials.rock.clone();cliff.emissive.set(0x34414b);cliff.emissiveIntensity=.48;
  piece(root,bluff,cliff,0,0,0);
  const flowMap=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#779eaa';ctx.fillRect(0,0,s,s);
    for(let i=0;i<1150;i++){
      ctx.fillStyle=i%5?'#cfddd932':'#edf4ed9e';
      const x=random()*s,y=random()*s,h=2+random()**3*34,w=.6+random()*1.8;
      ctx.fillRect(x,y,w,h);ctx.fillRect(x,y-s,w,h);
    }
  });
  flowMap.wrapS=flowMap.wrapT=THREE.RepeatWrapping;
  const water=new THREE.MeshStandardMaterial({map:flowMap,emissiveMap:flowMap,emissive:0x689ba8,emissiveIntensity:.42,
    roughness:.25,metalness:.08,vertexColors:true,side:THREE.DoubleSide});
  const positions=[],uv=[],indices=[],tints=[];let along=0;
  for(const [i,p]of ridge.stream.entries()){
    const a=ridge.stream[Math.max(0,i-1)],b=ridge.stream[Math.min(ridge.stream.length-1,i+1)];
    const d=distance(a,b)||1,nx=(b.z-a.z)/d,nz=(a.x-b.x)/d,width=i<3?1.55:2.08;
    if(i)along+=Math.hypot(distance(p,a),p.y-a.y);
    const fall=i>0&&a.y-p.y>distance(a,p)*.6;
    for(const side of [-1,1]){
      positions.push(p.x+nx*width*side,p.y,p.z+nz*width*side);uv.push((side+1)/2,along/3.8);
      tints.push(...(fall?[1,1,1]:[.43,.68,.72]));
    }
    if(i){const n=i*2;indices.push(n-2,n,n-1,n-1,n,n+1);}
  }
  const channel=new THREE.BufferGeometry();channel.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  channel.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));channel.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  channel.setIndex(indices);channel.computeVertexNormals();
  const brook=piece(root,channel,water,0,0,0);brook.name='spring-to-lake-cascade';
  const drains=frame(root),cSpan=4.7,cH=2.35,cWall=.72,cDepth=2.6;
  const portal=stoneArch(cSpan,cH,cWall,cDepth,0);
  const voidMat=new THREE.MeshStandardMaterial({color:0x070b0e,roughness:.98,side:THREE.DoubleSide});
  const tunnelCap=new THREE.ShapeGeometry(archShape(cSpan-.04,cH-.02,-.6));
  const wingGeo=uvBox(.55,3.7,2.9,2.4);
  const sillGeo=uvBox(cSpan+.6,.6,1.2,2.4);
  function addCulvert(px,pz,py,yaw){
    const roadTop=terrainHeight(px-Math.sin(yaw)*2.5,pz-Math.cos(yaw)*2.5);
    const maxHead=Math.min(cH+cWall,Math.max(1.55,roadTop-py+.24));
    const sy=maxHead/(cH+cWall);
    const g=frame(drains,px,py-.36,pz,yaw);
    piece(g,portal,stone,0,0,-cDepth+.35,1,sy,1);
    piece(g,tunnelCap,voidMat,0,0,.26,1,sy,1);
    piece(g,sillGeo,stone,0,-.12,.15);
    block(g,trim,0,(cH+cWall)*sy+.10,0,cSpan+cWall*2+.22,.22,.78);
    for(const s of [-1,1]){
      const wing=piece(g,wingGeo,stone,s*(cSpan/2+.65),.28*sy,1.3,1,sy,1);
      wing.rotation.y=s*.32;
    }
  }
  let wasUnder=false,entryPt=null;
  for(let i=12;i<ridge.stream.length;i++){
    const a=ridge.stream[i-1],b=ridge.stream[i],length=distance(a,b),count=Math.ceil(length/.35);
    for(let j=1;j<=count;j++){
      const t=j/count,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t;
      const under=terrainHeight(x,z)>=y-.08;
      if(under&&!wasUnder)entryPt={x,z,y,yaw:Math.atan2(a.x-b.x,a.z-b.z)};
      if(!under&&wasUnder&&entryPt){
        addCulvert(entryPt.x,entryPt.z,entryPt.y,entryPt.yaw);
        addCulvert(x,z,y,Math.atan2(b.x-a.x,b.z-a.z));
        entryPt=null;
      }
      wasUnder=under;
    }
  }
  batch(drains);
  const spring=ridge.stream[0],poolMat=new THREE.MeshStandardMaterial({color:0x568b91,roughness:.18,metalness:.27});
  const pool=piece(root,new THREE.CircleGeometry(1,36),poolMat,spring.x,spring.y,spring.z,2.8,3.5,1);pool.rotation.x=-pi/2;
  const lip=ridge.stream[3],foot=ridge.stream[4],drops=new Float32Array(64*3),spray=new THREE.BufferGeometry();
  const positionsAttr=new THREE.BufferAttribute(drops,3);spray.setAttribute('position',positionsAttr);
  const sprayMap=canvasTexture(32,(ctx,s)=>{
    const glow=ctx.createRadialGradient(s/2,s/2,1,s/2,s/2,s/2);
    glow.addColorStop(0,'#ffffff');glow.addColorStop(1,'#ffffff00');ctx.fillStyle=glow;ctx.fillRect(0,0,s,s);
  });
  const sprayCloud=new THREE.Points(spray,new THREE.PointsMaterial({map:sprayMap,size:.22,color:0xc2e4e6,
    transparent:true,opacity:.6,depthWrite:false}));sprayCloud.frustumCulled=false;root.add(sprayCloud);
  return t=>{
    flowMap.offset.y=-(t*.33%1);
    for(let i=0;i<drops.length/3;i++){
      const age=(t*.74+i*.618)%1,spread=Math.sin(i*8.7)*(1.36+age*.40);
      drops[i*3]=lip.x+(foot.x-lip.x)*age+spread;
      drops[i*3+1]=lip.y+(foot.y-lip.y)*age*age+.15;
      drops[i*3+2]=lip.z+(foot.z-lip.z)*age+.21+Math.cos(i)*.19;
    }
    positionsAttr.needsUpdate=true;
  };
}
