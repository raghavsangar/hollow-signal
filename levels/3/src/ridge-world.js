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
  const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,16);
  const ashlar=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#6c6d69';ctx.fillRect(0,0,s,s);
    for(let row=0;row<8;row++)for(let col=-1;col<5;col++){
      const shade=Math.round(92+random()*38);ctx.fillStyle=`rgb(${shade+3},${shade+2},${shade})`;
      ctx.fillRect(col*64+(row%2)*32,row*32+1,62,30);
    }
    for(let i=0;i<2400;i++){ctx.fillStyle=i%2?'#2c303424':'#c8c6bc1c';ctx.fillRect(random()*s,random()*s,2,1);}
  });
  ashlar.wrapS=ashlar.wrapT=THREE.RepeatWrapping;
  const kawaraTex=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#2a3038';ctx.fillRect(0,0,s,s);
    for(let x=0;x<s;x+=16){
      ctx.fillStyle='#3b434e';ctx.fillRect(x+2,0,10,s);
      ctx.fillStyle='#1d2228';ctx.fillRect(x,0,3,s);
    }
    for(let y=0;y<s;y+=32){ctx.fillStyle='#191e24';ctx.fillRect(0,y,s,2);}
  });
  kawaraTex.wrapS=kawaraTex.wrapT=THREE.RepeatWrapping;kawaraTex.repeat.set(4,2);
  const bannerTex=canvasTexture(256,(ctx,s)=>{
    ctx.canvas.height=512;
    ctx.fillStyle='#8d2022';ctx.fillRect(0,0,s,512);
    ctx.strokeStyle='#d6ae58';ctx.lineWidth=6;ctx.strokeRect(10,10,s-20,492);
    ctx.fillStyle='#f6e9d5';
    for(let i=0;i<5;i++){
      const a=i*pi*2/5-pi/2;
      ctx.beginPath();ctx.ellipse(s/2+Math.cos(a)*40,220+Math.sin(a)*40,24,42,a,0,pi*2);ctx.fill();
    }
    ctx.fillStyle='#d6ae58';ctx.beginPath();ctx.arc(s/2,220,14,0,pi*2);ctx.fill();
  });
  const tatamiTex=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#a8a178';ctx.fillRect(0,0,s,s);
    ctx.strokeStyle='#383528';ctx.lineWidth=6;
    ctx.strokeRect(3,3,s-6,s/2-6);ctx.strokeRect(3,s/2+3,s-6,s/2-6);
  });
  tatamiTex.wrapS=tatamiTex.wrapT=THREE.RepeatWrapping;tatamiTex.repeat.set(3,3);
  const screenTex=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#d9b25a';ctx.fillRect(0,0,s,s);
    ctx.strokeStyle='#4e6e44';ctx.lineWidth=10;
    ctx.beginPath();ctx.moveTo(s*.15,s*.9);ctx.quadraticCurveTo(s*.45,s*.45,s*.85,s*.25);ctx.stroke();
    ctx.fillStyle='#3d5c35';
    for(const [cx,cy,rx] of [[.35,.48,38],[.58,.32,45],[.76,.22,34],[.24,.62,28]]){
      ctx.beginPath();ctx.ellipse(cx*s,cy*s,rx,rx*.65,0,0,pi*2);ctx.fill();
    }
  });
  const shojiTex=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#ffe2a8';ctx.fillRect(0,0,s,s);
    ctx.fillStyle='#3a2618';
    for(let i=0;i<=6;i++)ctx.fillRect(i*(s/6)-2,0,4,s);
    for(let j=0;j<=8;j++)ctx.fillRect(0,j*(s/8)-2,s,4);
  });

  const cone=new THREE.ConeGeometry(1,1,16),stone=new THREE.MeshStandardMaterial({map:ashlar,roughness:.92});
  const slate=new THREE.MeshStandardMaterial({map:kawaraTex,roughness:.62,metalness:.14});
  const ivory=plaster.clone();ivory.color.set(0xf0eadc);
  const trim=new THREE.MeshStandardMaterial({color:0x432b1c,roughness:.76});
  const cedar=new THREE.MeshStandardMaterial({color:0x6e482c,roughness:.78});
  const wood=materials.wood,iron=new THREE.MeshStandardMaterial({color:0x232629,roughness:.65});
  const copper=new THREE.MeshStandardMaterial({color:0xad503d,emissive:0x391710,emissiveIntensity:.3,metalness:.16,roughness:.55});
  const gold=new THREE.MeshStandardMaterial({color:0xd9af54,emissive:0x54380c,emissiveIntensity:.28,metalness:.75,roughness:.28});
  const flag=new THREE.MeshStandardMaterial({color:0x962426,roughness:.78,side:THREE.DoubleSide});
  const bannerMat=new THREE.MeshStandardMaterial({map:bannerTex,roughness:.82,side:THREE.DoubleSide});
  const shojiMat=new THREE.MeshStandardMaterial({map:shojiTex,emissive:0xffb250,emissiveMap:shojiTex,emissiveIntensity:.65,roughness:.68});
  const lampGlow=new THREE.MeshStandardMaterial({color:0xffdf9e,emissive:0xffad45,emissiveIntensity:.95,roughness:.45});
  const sakuraMat=new THREE.MeshStandardMaterial({color:0xf3a5bd,emissive:0x4b1d2b,emissiveIntensity:.14,roughness:.85});
  const tatamiMat=new THREE.MeshStandardMaterial({map:tatamiTex,roughness:.9});
  const pineMural=new THREE.MeshStandardMaterial({map:screenTex,roughness:.52});
  const dark=new THREE.MeshStandardMaterial({color:0x252b30,roughness:.45});
  const block=(p,m,x,y,z,w,h,d)=>piece(p,box,m,x,y,z,w,h,d);
  const drum=(p,m,x,y,z,r,h)=>piece(p,cyl,m,x,y,z,r,h,r);
  const gable=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(0,1)]),
    {depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(pi/2);
  const sakuraBlob=new THREE.IcosahedronGeometry(1,1);

  function jpWindow(p,x,y,z,w,h,yaw=0,lit=true){
    const g=frame(p,x,y,z,yaw);
    block(g,trim,0,0,0,w+.22,h+.22,.16);
    block(g,lit?shojiMat:dark,0,0,.04,w,h,.06);
  }
  function sakuraBanner(p,x,y,z,w=.75,h=2.2,yaw=0){
    const g=frame(p,x,y,z,yaw);
    block(g,trim,0,h/2+.04,0,w+.16,.08,.08);
    piece(g,new THREE.PlaneGeometry(w,h),bannerMat,0,0,0);
  }
  function jpRoof(p,x,y,z,w,d,rise,finials=false){
    const g=frame(p,x,y,z);
    // Sweeping four-sided kawara roof + upturned flared eaves + gable accents
    const ew=w+.9,ed=d+.9;
    const runZ=ed/2+.4,lenZ=Math.hypot(runZ,rise);
    for(const side of [-1,1]){
      const r=block(g,slate,0,rise/2,side*runZ/2,ew,.18,lenZ);
      r.rotation.x=side*Math.atan2(rise,runZ);
      // Lower upturned eave lip
      const lip=block(g,slate,0,.06,side*(ed/2+.45),ew+.65,.12,.95);
      lip.rotation.x=side*.12;
      // White triangular gable ornament (chidori-hafu)
      const gb=piece(g,gable,ivory,side*(w*.18),rise*.52,0,w*.34,rise*.58,ed*.55);
      gb.rotation.y=pi/2;
    }
    const runX=ew/2+.3,lenX=Math.hypot(runX,rise);
    for(const side of [-1,1]){
      const r=block(g,slate,side*runX/2,rise/2,0,lenX,.16,ed*.86);
      r.rotation.z=-side*Math.atan2(rise,runX);
    }
    block(g,iron,0,rise+.12,0,w*.68,.26,.34);
    if(finials){
      for(const s of [-1,1]){
        const fin=block(g,gold,s*(w*.34),rise+.52,0,.22,.74,.38);
        fin.rotation.z=-s*.22;
        block(g,gold,s*(w*.37),rise+.86,0,.32,.26,.22);
      }
    }
  }
  function lanternPost(p,x,y,z,h=.55){
    block(p,trim,x,y+h/2,z,.24,h,.24);
    block(p,lampGlow,x,y+h+.18,z,.32,.34,.32);
    block(p,trim,x,y+h+.40,z,.44,.08,.44);
  }
  function sakuraTree(p,x,y,z,s=1){
    const g=frame(p,x,y,z);g.scale.setScalar(s);
    const trunk=piece(g,cyl,trim,0,1.7,0,.24,3.4,.24);trunk.rotation.z=.10;
    for(const [bx,by,bz,rx,rz] of [[.9,3.3,.4,.28,-.45],[-.85,3.5,-.3,-.22,.42],[.1,3.7,-.8,-.45,-.12],[-.3,3.2,.8,.35,.22]]){
      const br=piece(g,cyl,trim,bx,by,bz,.11,2.3,.11);br.rotation.set(rx,0,rz);
    }
    const puff=new THREE.IcosahedronGeometry(1,0);
    for(let k=0;k<12;k++){
      const a=k*2.39,r=1.1+(k%3)*.85;
      piece(g,puff,sakuraMat,Math.cos(a)*r*.95,4.1+(k%4)*.45,Math.sin(a)*r*.95,1.45+(k%3)*.35,.78+(k%2)*.25,1.45+(k%2)*.35);
    }
  }

  // 1. Perimeter Tsukijibei Walls, South Ōtemon Gatehouse, & 5 Tiered Yagura Towers
  for(const s of ridge.solids){
    const x=s.x-ridge.x,z=s.z-ridge.z,h=s.height;
    if(s.kind==='castle-curtain'){
      block(castle,stone,x,.45,z,s.w+.1,.9,s.d+.1);
      block(castle,ivory,x,1.65,z,s.w,1.6,s.d);
      const along=s.w>s.d,n=Math.ceil(Math.max(s.w,s.d)/4.5);
      for(let i=0;i<=n;i++){
        const d=(i/n-.5)*Math.max(s.w,s.d);
        block(castle,trim,along?x+d:x,1.65,along?z:z+d,along?.16:s.d+.06,1.6,along?s.d+.06:.16);
      }
      block(castle,slate,x,2.58,z,s.w+(along?.35:.65),.26,s.d+(along?.65:.35));
    }else if(s.kind==='gatehouse'){
      block(castle,stone,x,1.4,z,s.w+.4,2.8,s.d+.4);
      block(castle,ivory,x,4.6,z,s.w,3.8,s.d);
      jpWindow(castle,x,4.7,z+s.d/2+.05,1.6,1.3,0,true);
      sakuraBanner(castle,x,3.2,z+s.d/2+.16,.85,2.4,0);
      jpRoof(castle,x,6.5,z,s.w+1.2,s.d+1.2,2.1,false);
    }else if(s.kind==='hall-wall'){
      // Keep 1F hall walls crisp white shikkui plaster over an ishigaki stone plinth up to ceiling y=6.3m
      block(castle,stone,x,.55,z,s.w+.16,1.1,s.d+.16);
      block(castle,ivory,x,3.65,z,s.w,5.2,s.d);
      for(const py of [1.15,3.7,6.15])block(castle,trim,x,py,z,s.w+.12,.18,s.d+.12);
      if(s.w>5&&z>-7){
        jpWindow(castle,x-2.2,3.7,z+s.d/2+.05,1.8,1.7,0,true);
        jpWindow(castle,x+2.2,3.7,z+s.d/2+.05,1.8,1.7,0,true);
      }
    }else if(s.kind==='room-wall'){
      const rh=Math.min(5.8,h);
      block(castle,stone,x,.45,z,s.w+.12,.9,s.d+.12);
      block(castle,ivory,x,rh/2+.4,z,s.w,rh-.8,s.d);
      for(const py of [.9,3.4,rh-.05])block(castle,trim,x,py,z,s.w+.08,.14,s.d+.08);
      if(s.d>s.w&&s.d<4&&x>-18){
        jpWindow(castle,x+.32,2.4,z,1.2,1.6,pi/2,true);
      }
    }else if(s.kind==='gallery-rail'){
      const y=s.y-ridge.level,along=s.w>s.d,len=Math.max(s.w,s.d),n=Math.max(2,Math.ceil(len/1.6));
      block(castle,cedar,x,y+.45,z,along?s.w:.16,.14,along?.16:s.d);
      block(castle,trim,x,y+.96,z,along?s.w+.1:.24,.16,along?.24:s.d+.1);
      for(let j=0;j<=n;j++){
        const d=(j/n-.5)*len;
        const px=along?x+d:x,pz=along?z:z+d;
        block(castle,trim,px,y+.54,pz,.18,1.08,.18);
        if(j%3===0&&len>3)block(castle,gold,px,y+1.12,pz,.20,.08,.20);
      }
    }
  }
  // Ōtemon South Gatehouse span over entrance road
  block(castle,trim,0,7.2,24,13.6,2.2,4.4);
  block(castle,ivory,0,7.2,24,13.0,1.9,4.0);
  jpRoof(castle,0,8.3,24,14.6,5.8,3.2,true);
  for(const sx of [-4.2,0,4.2])jpWindow(castle,sx,7.2,26.05,1.5,1.2,0,true);
  for(const sx of [-2.4,2.4]){
    sakuraBanner(castle,sx,4.4,26.15,.95,2.6,0);
    lanternPost(castle,sx*1.5,0,26.5,.45);
  }

  // Japanese Yagura corner watchtowers + East Lookout Rooftop Pavilion (copilot-image-c4a596.png)
  for(const [i,t]of ridge.towers.entries()){
    const g=frame(castle,t.x-ridge.x,0,t.z-ridge.z),{r,h}=t;
    if(t.x===ridge.lookout.x&&t.z===ridge.lookout.z){
      const top=ridge.lookout.y-ridge.level;
      block(g,stone,0,top/2,0,r*1.85,top,r*1.85);
      block(g,cedar,0,top-.12,0,r*1.95,.28,r*1.95);
      for(let j=0;j<16;j++){
        const a=j*pi/8,px=Math.sin(a)*(r-.18),pz=Math.cos(a)*(r-.18);
        if(pz<0&&Math.abs(px)<ridge.wallStair.width/2+.15)continue;
        block(g,trim,px,top+.55,pz,.22,1.1,.22);
        if(j%2===0)block(g,cedar,px,top+.95,pz,.75,.14,.20).rotation.y=a;
      }
      // Rooftop lookout pavilion canopy overhead (open walkways)
      for(const sx of [-1.7,1.7])for(const sz of [-1.7,1.7])block(g,trim,sx,top+1.7,sz,.24,3.4,.24);
      jpRoof(g,0,top+3.4,0,4.6,4.6,1.9,true);
      lanternPost(g,-2.2,top,2.2,.35);lanternPost(g,2.2,top,2.2,.35);
      continue;
    }
    const baseW=r*1.95,baseH=Math.min(5.2,h*.35);
    block(g,stone,0,baseH/2-.2,0,baseW,baseH+.4,baseW);
    let cy=baseH;
    const tiers=h>22?3:2;
    for(let tier=0;tier<tiers;tier++){
      const tw=baseW*(1-tier*.18),th=(h-baseH)/tiers;
      block(g,ivory,0,cy+th/2,0,tw,th,tw);
      for(const sx of [-tw/2,tw/2])for(const sz of [-tw/2,tw/2])block(g,trim,sx,cy+th/2,sz,.26,th,.26);
      for(let side=0;side<4;side++){
        const a=side*pi/2;
        jpWindow(g,Math.sin(a)*(tw/2+.04),cy+th*.5,Math.cos(a)*(tw/2+.04),tw*.45,th*.48,a,true);
      }
      jpRoof(g,0,cy+th-.1,0,tw+.9,tw+.9,tier===tiers-1?2.6:1.4,tier===tiers-1);
      cy+=th+.6;
    }
  }

  // 2. Main Hall (Ōhiroma) + Multi-Tiered Japanese Tenshu Keep + Interior + Dais + Grand Red-Carpeted Staircase
  const {w,d,h}=ridge.hall;
  // Main Hall 1F polished timber floor, crimson carpet runner, Shogunate Dais & Golden Pine Folding Screen
  block(castle,cedar,-3,.06,-12,w,.14,d);
  block(castle,flag,-3,.15,-11.2,4.2,.04,10.8);
  block(castle,trim,-3,.32,-16.4,8.6,.38,3.6);
  block(castle,flag,-3,.53,-16.4,6.4,.04,3.0);
  block(castle,pineMural,-3,2.7,-17.8,7.8,3.9,.18);
  block(castle,trim,-3,2.7,-17.9,8.2,4.2,.14);
  for(const sx of [-11.5,-7.5,-3,1.5,5.5])for(const sz of [-16,-8]){
    drum(castle,trim,sx,3.2,sz,.28,6.4);
    if(sz===-8||sx===-7.5||sx===1.5)sakuraBanner(castle,sx,3.9,sz+.35,.8,2.1,0);
  }
  for(const sx of [-9,-3,3])for(const sz of [-13.5,-9.5]){
    block(castle,trim,sx,5.8,sz,.08,1.0,.08);
    block(castle,lampGlow,sx,5.1,sz,.48,.56,.48);
  }
  // 2F Ceiling beams inside Main Hall + Grand 3-Tiered Tenshu Superstructure soaring cleanly clear of rooftopDeck
  block(castle,trim,-3,6.3,-12,w+.6,.4,d+.6);
  jpRoof(castle,-3,6.4,-11.5,w+1.0,d*.88,1.5,false);
  for(const [ty,tw,td,th,trise,top] of [
    [7.4,22.5,11.0,4.6,2.2,false],
    [12.4,16.5,8.8,4.6,2.1,false],
    [17.4,11.4,7.0,4.3,2.7,true],
  ]){
    block(castle,ivory,-3,ty+th/2,-11.5,tw,th,td);
    for(const sx of [-tw/2,tw/2])for(const sz of [-td/2,td/2])block(castle,trim,-3+sx,ty+th/2,-11.5+sz,.32,th,.32);
    for(let i=-2;i<=2;i++){
      if(Math.abs(i)*3.2>tw*.38)continue;
      jpWindow(castle,-3+i*3.2,ty+th*.48,-11.5+td/2+.04,1.6,1.6,0,true);
      jpWindow(castle,-3+i*3.2,ty+th*.48,-11.5-td/2-.04,1.6,1.6,pi,true);
    }
    sakuraBanner(castle,-3-tw*.28,ty+1.8,-11.5+td/2+.22,.9,2.4,0);
    sakuraBanner(castle,-3+tw*.28,ty+1.8,-11.5+td/2+.22,.9,2.4,0);
    jpRoof(castle,-3,ty+th-.1,-11.5,tw+1.2,td+1.2,trise,top);
  }

  // 3. Enterable West Palace Wing (Samurai Quarters, Meeting Room, Guest Room + Courtyard Engawa Porch)
  {
    const wr=ridge.wingRooms,wx=wr.x-ridge.x,wz=wr.z-ridge.z;
    block(castle,tatamiMat,wx,.09,wz,wr.w-.4,.14,wr.d-.4);
    block(castle,cedar,wx+wr.w/2+.9,.08,wz,2.0,.14,wr.d); // Engawa porch
    for(let z=wz-13;z<=wz+13;z+=3.2)drum(castle,trim,wx+wr.w/2+1.6,2.1,z,.14,4.2);
    const roofEave=block(castle,slate,wx+wr.w/2+1.0,4.4,wz,3.2,.18,wr.d+1.2);roofEave.rotation.z=-.32;
    jpRoof(castle,wx,5.8,wz,wr.w+1.2,wr.d+1.0,2.5,true);
    // Samurai Quarters (v=-15..-5.5 -> z=wz-9.5)
    block(castle,trim,wx-.5,.42,wz-9.5,2.2,.32,1.6);
    for(const [cx,cz] of [[-1.6,0],[1.6,0],[0,-1.2],[0,1.2]])block(castle,flag,wx-.5+cx,.22,wz-9.5+cz,.6,.1,.6);
    lanternPost(castle,wx-3.2,0,wz-13.2,.45);
    block(castle,iron,wx-3.6,.9,wz-7.5,.8,1.8,.8); // Samurai armor display
    block(castle,gold,wx-3.6,1.8,wz-7.5,.45,.45,.45);
    // Meeting / War Room (v=-5.5..+4.0 -> z=wz)
    block(castle,cedar,wx-.5,.62,wz,2.6,.12,5.4);
    block(castle,trim,wx-.5,.32,wz,2.2,.56,4.8);
    block(castle,ivory,wx-.5,.70,wz,1.2,.04,2.2); // Battle map scroll
    for(const sz of [-1.8,0,1.8])for(const sx of [-1.8,1.8])block(castle,flag,wx-.5+sx,.18,wz+sz,.6,.1,.6);
    lanternPost(castle,wx-3.4,0,wz-3.4,.45);
    // Guest Room (v=+4.0..+13.5 -> z=wz+9.5)
    block(castle,trim,wx-1.5,.42,wz+9.5,2.8,.48,3.6); // Futon bed
    block(castle,ivory,wx-1.5,.72,wz+9.5,2.4,.18,3.2);
    block(castle,flag,wx-1.5,.82,wz+10.0,2.3,.12,2.0);
    block(castle,pineMural,wx-4.3,1.8,wz+9.5,.14,3.2,4.0);
    lanternPost(castle,wx-3.4,0,wz+6.2,.45);
  }

  // 4. Courtyard Flagstone Walkways, Courtyard Flowing Canal & Red Torii Bridge (copilot-image-7c2401.png), Stone Lanterns & Sakura Trees
  block(castle,materials.paving,-1,.055,8,44,.11,28);
  {
    const px=ridge.pond.x-ridge.x,pz=ridge.pond.z-ridge.z;
    const mossMat=new THREE.MeshStandardMaterial({color:0x4b6e35,roughness:.92});
    const vermMat=new THREE.MeshStandardMaterial({color:0xc23124,roughness:.68});
    block(castle,stone,px,.10,pz,6.4,.14,14.6);
    block(castle,new THREE.MeshStandardMaterial({color:0x1a464d,roughness:.16,metalness:.30}),px,.20,pz,5.2,.06,13.6);
    // Mossy boulders, clipped emerald mounds & floating lotus blossoms along both banks
    for(let i=-6;i<=6;i+=2)for(const sx of [-2.85,2.85]){
      piece(castle,sakuraBlob,i%4?mossMat:stone,px+sx,.42,pz+i,.65,.42,.75);
      if(i%4===0)piece(castle,sakuraBlob,mossMat,px+sx*1.12,.68,pz+i+1.0,.9,.65,.9);
    }
    for(const [lx,lz,col] of [[-1.1,4.8,0xf6aac2],[1.2,3.9,0xffdf85],[-1.0,-3.6,0xf6aac2],[1.1,-4.2,0xf6aac2]]){
      piece(castle,new THREE.CircleGeometry(.38,8),mossMat,px+lx,.25,pz+lz).rotation.x=-pi/2;
      piece(castle,sakuraBlob,new THREE.MeshBasicMaterial({color:col}),px+lx,.30,pz+lz,.20,.10,.20);
    }
    // Red Torii Arch Bridge across the center of the courtyard canal (copilot-image-7c2401.png)
    for(let i=-6;i<=6;i++){
      const u=i/6,pyB=.24+.52*(1-u*u);
      block(castle,cedar,px,pyB,pz+u*6.4,3.4,.12,1.10);
      if(i%2===0)for(const sx of [-1.58,1.58]){
        block(castle,vermMat,px+sx,pyB+.42,pz+u*6.4,.12,.76,.12);
        block(castle,vermMat,px+sx,pyB+.78,pz+u*6.4,.14,.10,2.2);
      }
    }
    for(const sx of [-2.1,2.1])drum(castle,vermMat,px+sx,2.5,pz,.22,4.4);
    block(castle,vermMat,px,4.1,pz,5.4,.28,.28);
    block(castle,vermMat,px,4.75,pz,6.2,.26,.46);
    block(castle,slate,px,4.95,pz,6.5,.16,.66);
    sakuraTree(castle,px-3.6,0,pz-5.5,.95);
  }
  // Sakura Stream Arched Timber Bridge (copilot-image-5b1cee.png) across the wavy mountain stream
  {
    const sb=ridge.streamBridge,sg=frame(root,sb.x,sb.y,sb.z,sb.yaw);
    for(let i=-8;i<=8;i++){
      const u=i/8,by=sb.arch*(1-u*u);
      block(sg,cedar,0,by,u*(sb.len/2),sb.width,.14,sb.len/16+.05);
      if(i%2===0)for(const sx of [-sb.width/2+.14,sb.width/2-.14]){
        block(sg,trim,sx,by+.48,u*(sb.len/2),.12,.84,.12);
        block(sg,trim,sx,by+.88,u*(sb.len/2),.15,.10,sb.len/8+.12);
      }
      if(i===-4||i===0||i===4){
        for(const sx of [-sb.width*.36,sb.width*.36])block(sg,trim,sx,by-2.2,u*(sb.len/2),.26,4.5,.26);
      }
    }
    sakuraTree(sg,-4.2,-1.0,-sb.len/2-2.2,1.15);
    sakuraTree(sg,4.0,-1.0,sb.len/2+2.4,1.2);
  }
  for(const [sx,sz,sc] of [[-12,19,1.15],[12,18,1.1],[14,4,.95],[-14,-1,.95],[15,-22,1.05],[-22,20,1.05],[25,11,.9]]){
    sakuraTree(castle,sx,0,sz,sc);
  }
  for(const [lx,lz] of [[-4,19],[4,19],[-5,-3],[1,-3],[19,17],[28,17]]){
    lanternPost(castle,lx,0,lz,.55);
  }

  // 5. Castle Rooftop Deck (copilot-image-c4a596.png) + Open Summit Watch Pavilion
  {
    const rd=ridge.rooftopDeck,rx=rd.x-ridge.x,ry=rd.y-ridge.level,rz=rd.z-ridge.z;
    block(castle,cedar,rx,ry-.14,rz,rd.w,.28,rd.d);
    for(const sx of [-18,-10,-2,6,14,22])drum(castle,trim,sx,ry/2,rz,.34,ry);
    // Castle Rooftop Watch Pavilion (open front/sides at y = level+11.2, centered u=-1)
    const rp=frame(castle,-1,ry,rz);
    for(const sx of [-2.4,2.4])for(const sz of [-1.5,1.5])block(rp,trim,sx,1.5,sz,.28,3.0,.28);
    block(rp,ivory,0,1.5,-1.5,4.8,2.7,.22);
    jpWindow(rp,0,1.5,-1.62,2.8,1.5,pi,true);
    jpRoof(rp,0,3.0,0,7.2,5.2,2.4,true);
    lanternPost(castle,-8,ry,rz+2.1,.35);lanternPost(castle,10,ry,rz+2.1,.35);lanternPost(castle,18,ry,rz+2.1,.35);
    sakuraBanner(castle,2,ry-2.2,rz+2.9,.85,2.2,0);
  }

  // 6. Trail, Bridges, Culverts & Staircases (including Grand Red-Carpeted Staircase & Staircase to Rooftop!)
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
  for(const stair of [ridge.stair,ridge.wallStair,ridge.grandStair,ridge.rooftopStair]){
    const isCarpet=stair===ridge.grandStair,isUpper=isCarpet||stair===ridge.rooftopStair;
    const sg=frame(masonry,stair.a.x,stair.a.y,stair.a.z,Math.atan2(stair.b.x-stair.a.x,stair.b.z-stair.a.z));
    const run=distance(stair.a,stair.b),rise=stair.b.y-stair.a.y,base=stair.a.y-ridge.level;
    for(let i=0;i<stair.steps;i++){
      const top=rise*(i+1)/stair.steps,h=isUpper?.45:top+base+.16,d=run/stair.steps+.01;
      piece(sg,box,cedar,0,isUpper?top-.22:(top-base)/2-.08,(i+.5)*run/stair.steps,stair.width,h,d);
      if(isCarpet)piece(sg,box,flag,0,top+.02,(i+.5)*run/stair.steps,stair.width*.56,.05,d+.02);
    }
    for(const side of [-1,1]){
      gradeBlock(sg,trim,side*(stair.width/2-.14),1.04,0,rise,.26,1.02,run);
      // Warm lantern posts at stair landings (copilot-image-c4a596.png)
      for(const [pz,py] of [[0,0],[run,rise]]){
        block(sg,trim,side*(stair.width/2-.14),py+.65,pz,.28,1.3,.28);
        block(sg,lampGlow,side*(stair.width/2-.14),py+1.45,pz,.34,.36,.34);
        block(sg,trim,side*(stair.width/2-.14),py+1.66,pz,.44,.08,.44);
      }
    }
  }
  for(const g of [ridge.gallery,ridge.upperLanding]){
    block(masonry,stone,g.x,(g.y+ridge.level)/2,g.z,g.w,g.y-ridge.level,g.d);
    block(masonry,cedar,g.x,g.y-.07,g.z,g.w+.1,.14,g.d+.1);
  }
  batch(masonry);
  function sign(p,title,sub,yaw=0){
    const g=frame(root,p.x,terrainHeight(p.x,p.z),p.z,yaw);
    block(g,wood,0,1.12,0,.17,2.24,.17);
    const map=signTexture(title,sub,'#2b221a','#f0dcac',3.3);
    piece(g,new THREE.PlaneGeometry(3,.91),new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide}),0,1.91,.1);
  }
  const head=ridge.trail[0];sign({x:head.x-4,z:head.z+1},'SAKURA CASTLE','RIDGE PATH / TWO BRIDGES',.55);
  sign({x:ridge.x+14,z:ridge.z+14},'ROOFTOP STAIRS','UPPER GALLERY & KEEP',.35);
  const cg=frame(root,LAKE_CHAPEL.x,terrainHeight(LAKE_CHAPEL.x,LAKE_CHAPEL.z),LAKE_CHAPEL.z);
  const bulb=lathe([[.03,0],[.78,.03],[1,.2],[1.04,.37],[.94,.56],[.64,.75],[.26,.88],[.075,1]]);
  const windowShape=new THREE.ShapeGeometry(archShape(1,1.9));
  const chapelWin=(p,x,y,z,s,yaw=0,lit=true)=>{
    const g=frame(p,x,y,z,yaw);
    piece(g,windowShape,trim,0,-.08,-.012,s*1.22,s*1.09,1);
    piece(g,windowShape,lit?warmWindows:dark,0,0,.012,s,s,1);
    block(g,stone,0,-.05,.08,s*1.28,.14,.24);
    block(g,trim,0,s*.92,.038,.075,s*1.78,.065);
  };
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
    for(let j=0;j<6;j++){const a=j*pi/3;chapelWin(cg,x+Math.sin(a)*2.07,h-2.55,3+Math.cos(a)*2.07,.72,a,false);}
  }
  for(const x of [-3.5,3.5])chapelWin(cg,x,2.2,7.25,1.03);
  for(const side of [-1,1])for(const z of [-4.7,-1.2,6.2])chapelWin(cg,side*5.73,2.5,z,.86,side*pi/2,z>0);
  for(const x of [-3.3,0,3.3])chapelWin(cg,x,2.3,-7.24,1.05,pi,false);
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
