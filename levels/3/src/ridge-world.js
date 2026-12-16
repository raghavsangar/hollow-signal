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
  kawaraTex.wrapS=kawaraTex.wrapT=THREE.RepeatWrapping;kawaraTex.repeat.set(1.5,2);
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
    ctx.fillStyle='#ffdf9e';ctx.fillRect(0,0,s,s);
    ctx.fillStyle='#5c3b24';
    for(let i=0;i<=8;i++)ctx.fillRect(i*(s/8)-2,0,4,s);
    for(let j=0;j<=10;j++)ctx.fillRect(0,j*(s/10)-2,s,4);
  });
  const blossomSprayTex=(c1,c2,c3)=>canvasTexture(128,(ctx,s)=>{
    for(let i=0;i<280;i++){
      const a=random()*2*pi,r=Math.sqrt(random())*s*.44;
      const px=s/2+Math.cos(a)*r,py=s/2+Math.sin(a)*r;
      ctx.fillStyle=i%7===0?c3:(i%3?c1:c2);
      ctx.beginPath();
      ctx.ellipse(px,py,2.6+random()*4.8,2.1+random()*3.6,a,0,2*pi);
      ctx.fill();
    }
  });
  const mapleSprayTex=blossomSprayTex('#b8281c','#8f1912','#e2542b');

  function batteredBox(topW,topD,botW,botD,h,tile=2.8){
    const hwT=topW/2,hdT=topD/2,hwB=botW/2,hdB=botD/2;
    const p=[];const uv=[];
    const quad=(a,b,c,d,uScale,isSide)=>{
      const pts=[a,b,c,a,c,d];
      for(const pt of pts){
        p.push(...pt);
        uv.push((isSide?pt[2]:pt[0])/uScale,pt[1]/uScale);
      }
    };
    quad([-hwB,0,hdB],[hwB,0,hdB],[hwT,h,hdT],[-hwT,h,hdT],tile,false);
    quad([hwB,0,-hdB],[-hwB,0,-hdB],[-hwT,h,-hdT],[hwT,h,-hdT],tile,false);
    quad([hwB,0,hdB],[hwB,0,-hdB],[hwT,h,-hdT],[hwT,h,hdT],tile,true);
    quad([-hwB,0,-hdB],[-hwB,0,hdB],[-hwT,h,hdT],[-hwT,h,-hdT],tile,true);
    quad([-hwT,h,hdT],[hwT,h,hdT],[hwT,h,-hdT],[-hwT,h,-hdT],tile,false);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    return g;
  }

  const cone=new THREE.ConeGeometry(1,1,16),stone=new THREE.MeshStandardMaterial({map:ashlar,roughness:.92});
  const slate=new THREE.MeshStandardMaterial({map:kawaraTex,roughness:.60,metalness:.14});
  const ivory=plaster.clone();ivory.color.set(0xf3eee2);
  const trim=new THREE.MeshStandardMaterial({color:0x362216,roughness:.76});
  const cedar=new THREE.MeshStandardMaterial({color:0x6b4528,roughness:.78});
  const wood=materials.wood,iron=new THREE.MeshStandardMaterial({color:0x212529,roughness:.62});
  const copper=new THREE.MeshStandardMaterial({color:0xad503d,emissive:0x391710,emissiveIntensity:.3,metalness:.16,roughness:.55});
  const gold=new THREE.MeshStandardMaterial({color:0xdcb257,emissive:0x63430e,emissiveIntensity:.32,metalness:.75,roughness:.26});
  const flag=new THREE.MeshStandardMaterial({color:0x962426,roughness:.78,side:THREE.DoubleSide});
  const bannerMat=new THREE.MeshStandardMaterial({map:bannerTex,roughness:.82,side:THREE.DoubleSide});
  const shojiMat=new THREE.MeshStandardMaterial({map:shojiTex,emissive:0xffb85c,emissiveMap:shojiTex,emissiveIntensity:.85,roughness:.62});
  const lampGlow=new THREE.MeshStandardMaterial({color:0xffe4a8,emissive:0xffb14a,emissiveIntensity:1.05,roughness:.40});
  const sakuraCardMat=materials.blossom;
  const mapleCardMat=new THREE.MeshStandardMaterial({map:mapleSprayTex,side:THREE.DoubleSide,alphaTest:.34,roughness:.88});
  const mossStoneTex=canvasTexture(128,(ctx,s)=>{
    ctx.fillStyle='#5c6159';ctx.fillRect(0,0,s,s);
    for(let i=0;i<700;i++){
      ctx.fillStyle=i%3?'#3b592c88':(i%2?'#76787170':'#2b3d2270');
      ctx.beginPath();ctx.arc(random()*s,random()*s,1+random()*4,0,pi*2);ctx.fill();
    }
  });
  const mossMat=new THREE.MeshStandardMaterial({map:mossStoneTex,roughness:.94});
  const lilyMat=new THREE.MeshStandardMaterial({color:0x36642e,roughness:.85});
  const bambooMat=new THREE.MeshStandardMaterial({color:0x58763a,roughness:.62});
  const tatamiMat=new THREE.MeshStandardMaterial({map:tatamiTex,roughness:.9});
  const pineMural=new THREE.MeshStandardMaterial({map:screenTex,roughness:.52});
  const dark=new THREE.MeshStandardMaterial({color:0x252b30,roughness:.45});
  const rockBlob=new THREE.DodecahedronGeometry(1,0);
  const block=(p,m,x,y,z,w,h,d)=>piece(p,box,m,x,y,z,w,h,d);
  const drum=(p,m,x,y,z,r,h)=>piece(p,cyl,m,x,y,z,r,h,r);
  const gable=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(0,1)]),
    {depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const karaCurve=new THREE.Shape();
  karaCurve.moveTo(-.5,0);karaCurve.lineTo(.5,0);
  karaCurve.bezierCurveTo(.32,.14,.22,1.0,0,1.0);
  karaCurve.bezierCurveTo(-.22,1.0,-.32,.14,-.5,0);
  const karahafuGable=new THREE.ExtrudeGeometry(karaCurve,{depth:1,bevelEnabled:false,curveSegments:14}).translate(0,0,-.5);
  const toroCap=batteredBox(.22,.22,1,1,1,1.5);
  const sprayCard=new THREE.PlaneGeometry(1,1);
  // Watertight concave Japanese flared Kawara roof unit [w=1, h=1, d=1] with upturned corner eaves (sori)
  const curvedRoofGeo=(()=>{
    const N=16,pos=[],uv=[],p=(ix,iz)=>{
      const nx=ix/N*2-1,nz=iz/N*2-1,r=Math.max(0,(Math.abs(nx)-.375)/.625,Math.abs(nz));
      const corner=Math.max(0,Math.abs(nx)*Math.abs(nz)-.36)/.64;
      const y=Math.pow(1-r,1.52)+corner*.14*(1-Math.abs(r-.85));
      return [nx*.5,y,nz*.5,nx*1.5,nz*1.5];
    };
    const push=(a,b,c)=>{
      for(const v of[a,b,c]){pos.push(v[0],v[1],v[2]);uv.push(v[3],v[4]);}
    };
    for(let iz=0;iz<N;iz++)for(let ix=0;ix<N;ix++){
      const a=p(ix,iz),b=p(ix+1,iz),c=p(ix+1,iz+1),d=p(ix,iz+1);
      push(a,d,c);push(a,c,b);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    return g;
  })();

  function jpWindow(p,x,y,z,w,h,yaw=0,lit=true){
    const g=frame(p,x,y,z,yaw);
    block(g,trim,0,0,-.02,w+.12,h+.12,.08);
    block(g,lit?shojiMat:dark,0,0,.048,w,h,.04);
    const bars=Math.max(2,Math.round(w*3.2));
    for(let i=1;i<bars;i++)block(g,trim,(i/bars-.5)*w,0,.089,.045,h,.046);
    block(g,trim,0,-h/2-.07,.05,w+.20,.08,.18);
  }
  function sakuraBanner(p,x,y,z,w=.75,h=2.2,yaw=0){
    const g=frame(p,x,y,z,yaw);
    block(g,trim,0,h/2+.04,0,w+.16,.08,.08);
    piece(g,sprayCard,bannerMat,0,0,0,w,h,1);
  }
  function jpRoof(p,x,y,z,w,d,rise,finials=false,karahafu=false){
    const g=frame(p,x,y,z);
    const eave=Math.min(3.2,Math.max(1.8,Math.min(w,d)*.24+1.3));
    const ew=w+eave,ed=d+eave;
    // White shikkui soffit frieze + exposed dark cedar rafters underneath overhanging eaves
    block(g,ivory,0,-.22,0,w+.55,.22,d+.55);
    for(let rx=-w/2-.2;rx<=w/2+.2;rx+=.85)for(const sz of [-1,1])block(g,cedar,rx,-.18,sz*(d/2+.42),.10,.12,.85);
    for(let rz=-d/2-.2;rz<=d/2+.2;rz+=.85)for(const sx of [-1,1])block(g,cedar,sx*(w/2+.42),-.18,rz,.85,.12,.10);
    // Seamless curved Kawara hipped roof shell + thick lower eave fascia rim
    piece(g,curvedRoofGeo,slate,0,0,0,ew,rise,ed);
    block(g,slate,0,-.07,0,ew+.14,.13,ed+.14);
    // Crisp triangular chidori-hafu gable dormers seated cleanly on upper roof face
    if(w>4.4){
      piece(g,gable,ivory,0,rise*.24,0,w*.34,rise*.60,ed*.66);
      piece(g,gable,slate,0,rise*.32,0,w*.37,rise*.60,ed*.64);
    }
    if(karahafu){
      for(const side of [-1,1]){
        piece(g,karahafuGable,ivory,0,.06,side*(ed*.28),w*.34,rise*.52,ed*.27);
        piece(g,karahafuGable,slate,0,.13,side*(ed*.28),w*.37,rise*.52,ed*.255);
        block(g,gold,0,rise*.39,side*(ed*.415),.18,.18,.08);
      }
    }
    block(g,iron,0,rise+.06,0,Math.max(1.4,w*.48),.22,.28);
    if(finials){
      for(const s of [-1,1]){
        const tip=s*Math.max(.7,w*.24);
        const fin=block(g,gold,tip,rise+.4,0,.20,.68,.30);
        fin.rotation.z=-s*.24;
        block(g,gold,tip+s*.10,rise+.74,0,.30,.24,.18);
      }
    }
  }
  function lanternPost(p,x,y,z,h=.55){
    // Traditional carved Japanese granite Tōrō lantern
    block(p,stone,x,y+.12,z,.52,.24,.52);
    drum(p,stone,x,y+.24+h/2,z,.14,h);
    block(p,stone,x,y+h+.26,z,.46,.12,.46);
    block(p,lampGlow,x,y+h+.46,z,.28,.30,.28);
    block(p,trim,x,y+h+.46,z,.32,.04,.32);
    piece(p,toroCap,slate,x,y+h+.62,z,.62,.28,.62);
    block(p,gold,x,y+h+.94,z,.10,.12,.10);
  }
  function sakuraTree(p,x,y,z,s=1,isMaple=false){
    const g=frame(p,x,y,z);g.scale.setScalar(s);
    const trunk=piece(g,cyl,trim,0,1.65,0,.24,3.3,.24);trunk.rotation.z=.11;
    const mat=isMaple?mapleCardMat:sakuraCardMat;
    for(const [bx,by,bz,rx,rz,cr] of [
      [.95,3.2,.35,.28,-.48,2.6],[-.90,3.4,-.30,-.24,.44,2.5],
      [.15,3.7,-.85,-.46,-.12,2.7],[-.35,3.1,.85,.38,.24,2.4],
      [0,4.1,0,.05,-.06,2.8]]){
      if(bx||bz){const br=piece(g,cyl,trim,bx*.55,by-.8,bz*.55,.10,2.2,.10);br.rotation.set(rx,0,rz);}
      for(let j=0;j<4;j++){
        const c=piece(g,sprayCard,mat,bx+(j-1.5)*.18,by+.45+(j%2)*.22,bz+(j%3-1)*.16,cr,cr*.86,1);
        c.rotation.set(-.34+(j%2)*.18,j*pi/4+bx,.14);
      }
    }
  }

  // 1. Perimeter Tsukijibei Walls, South Ōtemon Gatehouse, & 5 Tiered Yagura Towers on Battered Ishigaki Stone Plinths
  for(const s of ridge.solids){
    const x=s.x-ridge.x,z=s.z-ridge.z,h=s.height;
    if(s.kind==='castle-curtain'){
      block(castle,stone,x,.48,z,s.w+.18,.96,s.d+.18);
      block(castle,ivory,x,1.72,z,s.w,1.6,s.d);
      const along=s.w>s.d,n=Math.ceil(Math.max(s.w,s.d)/4.5);
      for(let i=0;i<=n;i++){
        const d=(i/n-.5)*Math.max(s.w,s.d);
        block(castle,trim,along?x+d:x,1.72,along?z:z+d,along?.14:s.w+.05,1.6,along?s.d+.05:.14);
      }
      block(castle,slate,x,2.64,z,s.w+(along?.45:.85),.28,s.d+(along?.85:.45));
    }else if(s.kind==='gatehouse'){
      piece(castle,batteredBox(s.w+.2,s.d+.2,s.w+1.2,s.d+1.2,2.8,2.6),stone,x,0,z);
      block(castle,ivory,x,4.6,z,s.w,3.6,s.d);
      jpWindow(castle,x,4.7,z+s.d/2+.05,1.15,1.05,0,true);
      sakuraBanner(castle,x,3.2,z+s.d/2+.16,.85,2.4,0);
    }else if(s.kind==='hall-wall'){
      block(castle,stone,x,.55,z,s.w+.16,1.1,s.d+.16);
      block(castle,ivory,x,3.65,z,s.w,5.2,s.d);
      for(const py of [1.15,3.7,6.15])block(castle,trim,x,py,z,s.w+.12,.16,s.d+.12);
      if(s.w>5&&z>-7){
        jpWindow(castle,x-2.3,3.7,z+s.d/2+.05,1.5,1.6,0,true);
        jpWindow(castle,x+2.3,3.7,z+s.d/2+.05,1.5,1.6,0,true);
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
  for(const y of [5.8,7.8])block(castle,trim,0,y,24,13.6,.2,4.6);
  block(castle,ivory,0,6.8,24,13.0,1.82,4.2);
  jpRoof(castle,0,7.9,24,14.2,5.6,3.4,true,true);
  for(const sx of [-4.2,0,4.2])jpWindow(castle,sx,6.8,26.15,1.2,1.05,0,true);
  for(const sx of [-2.4,2.4]){
    sakuraBanner(castle,sx,4.4,26.15,.95,2.6,0);
    lanternPost(castle,sx*1.5,0,26.5,.55);
  }

  // Japanese Yagura corner watchtowers with sloped Ishigaki stone bases & graceful tiered Kawara roofs
  for(const [i,t]of ridge.towers.entries()){
    const g=frame(castle,t.x-ridge.x,0,t.z-ridge.z),{r,h}=t;
    if(t.x===ridge.lookout.x&&t.z===ridge.lookout.z){
      const top=ridge.lookout.y-ridge.level;
      piece(g,batteredBox(r*1.82,r*1.82,r*2.28,r*2.28,top,3.0),stone,0,0,0);
      block(g,cedar,0,top-.12,0,r*1.95,.28,r*1.95);
      for(let j=0;j<16;j++){
        const a=j*pi/8,px=Math.sin(a)*(r-.18),pz=Math.cos(a)*(r-.18);
        if(pz<0&&Math.abs(px)<ridge.wallStair.width/2+.15)continue;
        block(g,trim,px,top+.55,pz,.20,1.1,.20);
        if(j%2===0)block(g,cedar,px,top+.95,pz,.75,.14,.20).rotation.y=a;
      }
      for(const sx of [-1.7,1.7])for(const sz of [-1.7,1.7])block(g,trim,sx,top+1.7,sz,.24,3.4,.24);
      jpRoof(g,0,top+3.4,0,4.4,4.4,2.1,true,false);
      lanternPost(g,-2.2,top,2.2,.35);lanternPost(g,2.2,top,2.2,.35);
      continue;
    }
    const baseW=r*1.82,baseH=Math.min(5.6,h*.34);
    piece(g,batteredBox(baseW,baseW,baseW*1.32,baseW*1.32,baseH+.4,2.8),stone,0,-.3,0);
    let cy=baseH;
    const tiers=h>22?3:2;
    for(let tier=0;tier<tiers;tier++){
      const tw=baseW*(1-tier*.18),th=(h-baseH)/tiers;
      block(g,ivory,0,cy+th/2-.35,0,tw,th+.7,tw);
      for(const py of [cy+.1,cy+th-.08])block(g,trim,0,py,0,tw+.12,.14,tw+.12);
      for(const sx of [-tw/2,tw/2])for(const sz of [-tw/2,tw/2])block(g,trim,sx,cy+th/2,sz,.16,th,.16);
      for(let side=0;side<4;side++){
        const a=side*pi/2,wins=tw>5.4?2:1;
        for(let wi=0;wi<wins;wi++){
          const off=wins===1?0:(wi-.5)*(tw*.38);
          const wx=Math.sin(a)*(tw/2+.04)+Math.cos(a)*off,wz=Math.cos(a)*(tw/2+.04)-Math.sin(a)*off;
          jpWindow(g,wx,cy+th*.50,wz,tw*.22,th*.42,a,true);
        }
      }
      jpRoof(g,0,cy+th-.1,0,tw+.35,tw+.35,tier===tiers-1?2.8:1.55,tier===tiers-1,tier===0&&h>22);
      cy+=th+.55;
    }
  }

  // 2. Main Hall (Ōhiroma) + Multi-Tiered Japanese Tenshu Keep + Interior + Dais + Grand Red-Carpeted Staircase
  const {w,d,h}=ridge.hall;
  block(castle,cedar,-3,.06,-12,w,.14,d);
  block(castle,flag,-3,.15,-11.2,4.2,.04,10.8);
  block(castle,trim,-3,.32,-16.4,8.6,.38,3.6);
  block(castle,flag,-3,.53,-16.4,6.4,.04,3.0);
  block(castle,pineMural,-3,2.7,-17.8,7.8,3.9,.18);
  block(castle,trim,-3,2.7,-17.9,8.2,4.2,.14);
  for(const sx of [-11.5,-6.5,.5,5.5])for(const sz of [-16,-8]){
    drum(castle,trim,sx,3.2,sz,.28,6.4);
    if(sz===-8||sx===-6.5||sx===.5)sakuraBanner(castle,sx,3.9,sz+.35,.8,2.1,0);
  }
  for(const sx of [-9,-3,3])for(const sz of [-13.5,-9.5]){
    block(castle,trim,sx,5.8,sz,.08,1.0,.08);
    block(castle,lampGlow,sx,5.1,sz,.48,.56,.48);
  }
  // 2F Ceiling beams inside Main Hall + Grand 3-Tiered Tenshu Superstructure soaring cleanly clear of rooftopDeck
  block(castle,trim,-3,6.3,-12,w+.6,.4,d+.6);
  jpRoof(castle,-3,6.4,-11.5,w+.8,d*.88,2.0,false,true);
  for(const [tier,ty,tw,td,th,trise,top] of [
    [0,7.4,22.8,11.0,5.2,2.7,false],
    [1,13.0,16.8,8.8,5.2,2.5,false],
    [2,18.6,11.4,7.0,5.0,3.4,true],
  ]){
    block(castle,ivory,-3,ty+th/2-.5,-11.5,tw,th+1,td);
    for(const py of [ty+.12,ty+th-.1])block(castle,trim,-3,py,-11.5,tw+.14,.16,td+.14);
    for(const sx of [-tw/2,tw/2])for(const sz of [-td/2,td/2])block(castle,trim,-3+sx,ty+th/2,-11.5+sz,.18,th,.18);
    for(let i=-3;i<=3;i++){
      if(Math.abs(i)*2.7>tw*.38)continue;
      jpWindow(castle,-3+i*2.7,ty+th*.50,-11.5+td/2+.04,1.05,1.25,0,true);
      jpWindow(castle,-3+i*2.7,ty+th*.50,-11.5-td/2-.04,1.05,1.25,pi,true);
    }
    for(const sz of [-td*.22,td*.22])for(const sx of [-1,1]){
      jpWindow(castle,-3+sx*(tw/2+.04),ty+th*.50,-11.5+sz,1.0,1.20,sx*pi/2,true);
    }
    if(top){
      // Ornate Kōran red-lacquered observation gallery balcony wrapping top Tenshu story
      const bm=new THREE.MeshStandardMaterial({color:0xb52922,roughness:.65});
      for(const sz of [-1,1]){
        block(castle,bm,-3,ty+.9, -11.5+sz*(td/2+.42),tw+1.1,.14,.14);
        block(castle,cedar,-3,ty+.14,-11.5+sz*(td/2+.35),tw+1.0,.16,.75);
      }
      for(const sx of [-1,1]){
        block(castle,bm,-3+sx*(tw/2+.42),ty+.9,-11.5,.14,.14,td+1.1);
        block(castle,cedar,-3+sx*(tw/2+.35),ty+.14,-11.5,.75,.16,td+1.0);
      }
    }
    sakuraBanner(castle,-3-tw*.30,ty+1.8,-11.5+td/2+.22,.9,2.4,0);
    sakuraBanner(castle,-3+tw*.30,ty+1.8,-11.5+td/2+.22,.9,2.4,0);
    jpRoof(castle,-3,ty+th-.1,-11.5,tw+.6,td+.6,trise,top,tier===0||top);
  }

  // 3. Enterable West Palace Wing (Samurai Quarters, Meeting Room, Guest Room + Courtyard Engawa Porch)
  {
    const wr=ridge.wingRooms,wx=wr.x-ridge.x,wz=wr.z-ridge.z;
    block(castle,tatamiMat,wx,.09,wz,wr.w-.4,.14,wr.d-.4);
    block(castle,cedar,wx+wr.w/2+.9,.08,wz,2.0,.14,wr.d); // Engawa porch
    for(let z=wz-13;z<=wz+13;z+=3.2){
      drum(castle,trim,wx+wr.w/2+1.6,2.1,z,.14,4.2);
      if(Math.abs(z-wz)<10&&Math.round(z)%6===0){
        sakuraBanner(castle,wx+wr.w/2+1.65,3.2,z,.72,1.8,pi/2);
        block(castle,lampGlow,wx+wr.w/2+1.65,3.8,z+1.2,.30,.36,.30);
      }
    }
    const roofEave=block(castle,slate,wx+wr.w/2+.85,4.62,wz,2.8,.18,wr.d+1.2);roofEave.rotation.z=-.24;
    jpRoof(castle,wx,5.8,wz,wr.w+1.2,wr.d+1.0,2.5,true,false);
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

  // 4. Courtyard Flagstone Walkways + Cascading Rock Waterfall + Bamboo Tsukubai + Arched Red Bridge + Koi & Lotus Pond (copilot-image-1de2a0.png)
  piece(castle,uvBox(39.5,.11,27.5,3.8),materials.paving,1.25,.055,8.25);
  const flowMap=canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#779eaa';ctx.fillRect(0,0,s,s);
    for(let i=0;i<1150;i++){
      ctx.fillStyle=i%5?'#cfddd932':'#edf4ed9e';
      const x=random()*s,y=random()*s,h=2+random()**3*34,w=.6+random()*1.8;
      ctx.fillRect(x,y,w,h);ctx.fillRect(x,y-s,w,h);
    }
  });
  flowMap.wrapS=flowMap.wrapT=THREE.RepeatWrapping;
  const pondFlowMap=flowMap.clone();pondFlowMap.needsUpdate=true;
  const fallFlowMap=flowMap.clone();fallFlowMap.needsUpdate=true;
  const gardenKoi=[];
  {
    const px=ridge.pond.x-ridge.x,pz=ridge.pond.z-ridge.z;
    const vermMat=new THREE.MeshStandardMaterial({color:0xc92a22,roughness:.58});
    const pondFloor=new THREE.MeshStandardMaterial({color:0x0b252a,roughness:.92});
    const pondWater=new THREE.MeshStandardMaterial({map:pondFlowMap,bumpMap:pondFlowMap,bumpScale:.035,emissiveMap:pondFlowMap,emissive:0x1b626c,emissiveIntensity:.24,
      color:0x589485,roughness:.24,metalness:.14,transparent:true,opacity:.64});
    const fallMat=new THREE.MeshStandardMaterial({map:fallFlowMap,emissiveMap:fallFlowMap,emissive:0xdbf8ff,emissiveIntensity:.72,
      color:0xeafaff,roughness:.16,transparent:true,opacity:.94,side:THREE.DoubleSide});
    // Sunken pebble/slate pond basin + translucent rippling koi water flowing North->South toward outflow drain
    block(castle,pondFloor,px,.08,pz,5.8,.09,13.2);
    const waterPlane=piece(castle,new THREE.PlaneGeometry(5.6,12.8),pondWater,px,.24,pz);
    waterPlane.rotation.x=-pi/2;
    // Natural irregular mossy granite boulders around pond edges (excluding E-W arched bridge span at pz)
    for(let iz=-6.2;iz<=6.2;iz+=1.15){
      if(Math.abs(iz)<2.16)continue;
      for(const sx of [-1,1]){
        const rx=px+sx*2.95+Math.sin(iz*2.1)*.20,rz=pz+iz;
        piece(castle,rockBlob,Math.abs(Math.round(iz*2))%3===0?mossMat:stone,rx,.24,rz,.68,.32,.74).rotation.set(iz*.3,iz*.8,.2);
        const h=.62+.18*Math.sin(iz*3+sx);
        for(let k=0;k<3;k++){
          piece(castle,sprayCard,k===0&&iz>0?materials.flowers:materials.shrub,rx+sx*.31,.38+h*.32,rz,1.3,h).rotation.y=iz+k*pi/3;
        }
        if(Math.abs(iz)>2.8&&Math.abs(Math.round(iz*2))%4===0){
          piece(castle,rockBlob,mossMat,rx+sx*.40,.34,rz+.25,.56,.28,.56).rotation.y=iz;
        }
      }
    }
    for(const sz of [-6.4,6.4])for(let ix=-2.4;ix<=2.4;ix+=1.1){
      if(sz>0&&Math.abs(ix)<1.1)continue;
      piece(castle,rockBlob,Math.round(ix*2)%3===0?mossMat:stone,px+ix,.26,pz+sz,.74,.34,.68).rotation.y=ix;
    }
    // Carved stone pond outflow drain portal at south rim aligned directly toward exterior cliff stream culvert!
    piece(castle,stoneArch(1.8,1.15,.55,1.3,0),stone,px+.9,.02,pz+6.1);
    // Cleanly terraced stone waterfall headwall & stepped slate chutes (zero spiky boulders stabbing through water!)
    const wfX=px-1.3,wfZ=pz-4.6;
    // Enclosed mossy stone terrace backing & carved upper spring basin wall
    block(castle,stone,wfX-.3,1.55,wfZ-1.45,3.4,3.1,1.3);
    block(castle,mossMat,wfX-.3,3.15,wfZ-1.45,3.5,.28,1.4);
    block(castle,pondFloor,wfX-.2,2.85,wfZ-.95,2.2,.18,1.1);
    block(castle,pondWater,wfX-.2,2.96,wfZ-.95,2.0,.05,.95);
    // Smooth dark stone terrace ledges strictly behind each water chute
    block(castle,stone,wfX,1.90,wfZ-.75,2.5,.35,1.0);
    block(castle,stone,wfX+.25,1.05,wfZ-.20,2.7,.35,1.0);
    block(castle,stone,wfX+.50,.45,wfZ+.35,2.9,.35,1.0);
    for(const [rx,ry,rz,rw,rh,rd,m] of [
      [-1.7,1.9,-1.0,.75,1.8,.8,mossMat],[1.1,1.7,-1.0,.75,1.5,.8,stone],
      [-1.3,1.0,-.2,.75,1.1,.8,stone],[1.4,1.0,-.1,.75,1.1,.8,mossMat],
      [-1.0,.45,.6,.75,.65,.8,mossMat],[1.7,.45,.6,.75,.65,.8,stone]
    ])piece(castle,rockBlob,m,wfX+rx,ry,wfZ+rz,rw,rh,rd).rotation.y=rx;
    // 3 Continuous curved cascading water ribbons flowing downward over slate lips (no jagged overlaps!)
    for(const [fx,fy,fz,fw,fh,rotX] of [
      [-0.1,2.45,-0.32,1.65,1.15,-.34],
      [0.20,1.52,0.22,1.85,1.10,-.40],
      [0.48,.66,0.78,2.10,1.02,-.48]
    ]){
      const sheet=piece(castle,new THREE.PlaneGeometry(fw,fh),fallMat,wfX+fx,fy,wfZ+fz);
      sheet.rotation.set(rotX,.28,0);
    }
    // Foaming waterfall plunge pool splash ring nestled flush on pond water
    for(let i=-2;i<=2;i++){
      piece(castle,sprayCard,materials.foam,wfX+.52+i*.37,.265,wfZ+1.16+.13*Math.cos(i*2),1.16,1.43).rotation.x=-pi/2;
    }
    // Foreground Bamboo Tsukubai Water Spout & Carved Mossy Basin (left-foreground detail from copilot-image-1de2a0.png)
    const bx=px+2.4,bz=pz+6.4;
    piece(castle,rockBlob,mossMat,bx,.08,bz,1.15,.16,1.08);
    drum(castle,mossMat,bx,.28,bz,.54,.24);
    drum(castle,stone,bx,.40,bz,.46,.22);
    piece(castle,new THREE.CircleGeometry(.34,16),pondWater,bx,.52,bz).rotation.x=-pi/2;
    drum(castle,bambooMat,bx+.62,.70,bz+.42,.08,1.15);
    const spout=piece(castle,cyl,bambooMat,bx+.32,.96,bz+.22,.055,.85,.055);
    spout.rotation.set(0,.52,1.32);
    piece(castle,new THREE.CylinderGeometry(.022,.038,.52,8),fallMat,bx+.04,.72,bz+.02);
    // Graceful Arched Red Lacquered Footbridge (Taiko-bashi, E-W span matching ridge.js deckHeight!)
    for(let i=-10;i<=10;i++){
      const u=i/10,pyB=.14+.72*(1-u*u),bxPos=px+u*4.1;
      block(castle,cedar,bxPos,pyB,pz,.44,.12,3.12);
      block(castle,vermMat,bxPos,pyB+.02,pz+1.52,.44,.14,.14);
      block(castle,vermMat,bxPos,pyB+.02,pz-1.52,.44,.14,.14);
      if(i%2===0)for(const sz of [-1.48,1.48]){
        const postH=Math.abs(i)===10?1.08:.82;
        block(castle,vermMat,bxPos,pyB+postH/2,pz+sz,.14,postH,.14);
        if(Math.abs(i)===10||Math.abs(i)===4||i===0){
          drum(castle,gold,bxPos,pyB+postH+.06,pz+sz,.10,.12);
        }
      }
      if(i<10){
        const u2=(i+1)/10,y2=.14+.72*(1-u2*u2),dx=.41,dy=y2-pyB,seg=Math.hypot(dx,dy),ang=Math.atan2(dy,dx);
        for(const sz of [-1.48,1.48]){
          const topR=block(castle,vermMat,bxPos+dx/2,(pyB+y2)/2+.78,pz+sz,seg+.06,.11,.14);topR.rotation.z=ang;
          const midR=block(castle,vermMat,bxPos+dx/2,(pyB+y2)/2+.42,pz+sz,seg+.06,.07,.10);midR.rotation.z=ang;
        }
      }
    }
    // Glowing Granite Tōrō Lanterns framing the bridge & waterfall banks
    for(const [lx,lz] of [[-4.4,-1.9],[-4.4,1.9],[4.3,-1.9],[4.3,1.9],[-1.6,-6.2],[3.4,5.4]]){
      lanternPost(castle,px+lx,0,pz+lz,.52);
    }
    // Floating Lily Pads & Multi-Petal Pink/Cream Lotus Blossoms
    const padGeo=new THREE.CircleGeometry(.34,12),petalGeo=new THREE.ConeGeometry(.10,.22,5);
    const lotusPink=new THREE.MeshBasicMaterial({color:0xf8b2cb}),lotusWhite=new THREE.MeshBasicMaterial({color:0xfff3eb});
    for(const [lx,lz,hasFlower,isWhite] of [
      [-1.5,-2.6,true,false],[.9,-3.4,true,true],[-.4,-4.2,false,false],[1.6,-2.1,true,false],
      [-1.8,2.8,true,false],[1.2,3.4,true,true],[.1,4.8,true,false],[-.9,5.5,false,false],
      [1.7,5.2,true,false],[-1.2,-5.2,false,false],[1.3,-5.0,true,true],[-2.0,4.2,true,false]
    ]){
      const pad=piece(castle,padGeo,lilyMat,px+lx,.245,pz+lz,1+((lx*3)%1)*.25,1,1);
      pad.rotation.x=-pi/2;
      if(hasFlower){
        const pm=isWhite?lotusWhite:lotusPink;
        for(let k=0;k<5;k++){
          const pa=k*pi*2/5,pet=piece(castle,petalGeo,pm,px+lx+Math.cos(pa)*.07,.28,pz+lz+Math.sin(pa)*.07);
          pet.rotation.set(.45,pa,0);
        }
        piece(castle,rockBlob,gold,px+lx,.30,pz+lz,.06,.05,.06);
      }
    }
    // Overhanging Sakura Tree & Crimson Japanese Maple beside waterfall (zero balloon spheres!)
    sakuraTree(castle,px-4.4,0,pz-6.8,1.05,false);
    sakuraTree(castle,px+3.8,0,pz-5.4,.96,true);
    // 10 Animated Swimming Koi Fish (stay unbatched on root so they swim cleanly under the clear water & red bridge!)
    const koiBody=new THREE.SphereGeometry(1,8,6);
    const koiCols=[0xf25b1d,0xf8efe8,0xf6982b,0xe83b24,0xffba33];
    for(let k=0;k<10;k++){
      const kg=frame(root,ridge.x+px,ridge.level+.12,ridge.z+pz);
      const km=new THREE.MeshBasicMaterial({color:koiCols[k%koiCols.length]});
      piece(kg,koiBody,km,0,0,0,.11,.06,.30);
      const tail=piece(kg,new THREE.PlaneGeometry(.14,.10),km,0,0,-.34);tail.rotation.y=pi/2;
      gardenKoi.push({g:kg,tail,cx:ridge.x+px+(k%2?-.6:.6),cz:ridge.z+pz+(k<5?-3.2:3.6),
        rx:.9+(k%3)*.45,rz:1.7+(k%4)*.4,speed:.42+(k%3)*.16,phase:k*1.37});
    }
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
    const stair=ridge.rooftopStair,opening=stair.b.x-ridge.x,edge=stair.b.z-ridge.z;
    const floor=(left,right,back,front)=>piece(castle,uvBox(right-left,.28,front-back,3.2),wood,
      (left+right)/2,ry-.14,(back+front)/2);
    floor(rx-rd.w/2,rx+rd.w/2,rz-rd.d/2,edge);
    floor(rx-rd.w/2,opening-stair.width/2,edge,rz+rd.d/2);
    floor(opening+stair.width/2,rx+rd.w/2,edge,rz+rd.d/2);
    for(const sx of [-13,-6,1,8,15,22])drum(castle,trim,sx,(ry-.18)/2,rz,.34,ry-.18);
    // Solid stone buttress columns supporting gallery overhang cleanly down to ground level
    for(const [bx,bz] of [[18.5,-5.5],[18.5,-12],[18.5,-20.5]])drum(castle,trim,bx,2.6,bz,.34,5.2);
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
      const top=rise*(i+1)/stair.steps,h=isUpper?.48:top+base+.08,d=run/stair.steps;
      piece(sg,box,isUpper?trim:stone,0,isUpper?top-.24:(top-base)/2-.06,(i+.5)*d,stair.width,h,d);
      piece(sg,box,cedar,0,top-.02,(i+.5)*d,stair.width+.06,.08,d+.02);
      if(isCarpet)piece(sg,box,flag,0,top+.03,(i+.5)*run/stair.steps,stair.width*.56,.05,d+.02);
    }
    for(const side of [-1,1]){
      const sx=side*(stair.width/2-.12);
      // Sloped solid underside stringer beam + crisp open Japanese handrails & vertical balusters (fixes bff418 & 84ddf2!)
      gradeBlock(sg,trim,sx,.04,0,rise,.26,.42,run);
      gradeBlock(sg,cedar,sx,.98,0,rise,.15,.12,run);
      gradeBlock(sg,cedar,sx,.54,0,rise,.10,.08,run);
      for(let i=1;i<stair.steps;i+=2){
        const py=rise*i/stair.steps,pz=run*i/stair.steps;
        block(sg,trim,sx,py+.50,pz,.12,.96,.12);
      }
      // Warm lantern posts at stair landings (copilot-image-c4a596.png)
      for(const [pz,py] of [[0,0],[run,rise]]){
        block(sg,trim,sx,py+.65,pz,.28,1.3,.28);
        block(sg,lampGlow,sx,py+1.45,pz,.34,.36,.34);
        block(sg,trim,sx,py+1.66,pz,.44,.08,.44);
      }
    }
    if(isUpper)gradeBlock(sg,trim,0,-.18,0,rise,stair.width*.65,.48,run);
  }
  for(const g of [ridge.gallery,ridge.upperLanding]){
    const h=g.y-ridge.level-.15;
    piece(masonry,uvBox(g.w,h,g.d),stone,g.x,ridge.level+h/2,g.z);
    piece(masonry,uvBox(g.w,.16,g.d),wood,g.x,g.y-.08,g.z);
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
  const branch=new THREE.CylinderGeometry(.13,1,1,7);
  const bark=materials.bark;
  const foliageMap=canvasTexture(128,(ctx,s)=>{
    for(let i=0;i<260;i++){
      const a=random()*2*pi,r=Math.sqrt(random())*s*.44;
      ctx.fillStyle=i%3?'#ebdca9':'#b4a073';ctx.beginPath();
      ctx.ellipse(s/2+Math.cos(a)*r,s/2+Math.sin(a)*r,2.2+random()*5,1.8+random()*3.2,a,0,2*pi);ctx.fill();
    }
  });
  const sprays=new THREE.MeshStandardMaterial({map:foliageMap,side:THREE.DoubleSide,alphaTest:.36,roughness:1});
  const card=new THREE.PlaneGeometry(1,1),palette=[0xe89e37,0xad4625,0xde7130,0xd4b548,0xba6b2b,0x949647];
  for(const t of trees){
    const g=frame(woods,t.x,t.y,t.z,t.angle),h=t.height,color=palette[Math.floor(random()*palette.length)];
    piece(g,branch,bark,0,h*.36-.5,0,t.radius,h*.72+1,t.radius);
    for(let i=0;i<6;i++){
      const a=i*2.4,arm=(1-i*.12)*h*.19,x=Math.cos(a)*arm,z=Math.sin(a)*arm,y=h*(.52+i*.085);
      const twig=piece(g,branch,bark,x*.47,y-1.1,z*.47,t.radius*.34,Math.hypot(arm,2.4),t.radius*.34);
      twig.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,2.4,z).normalize());
      const r=h*(.17-i*.011);
      for(let j=0;j<4;j++){
        const c=piece(g,card,sprays,x+(j-1.5)*.14,y+.15+(j%2)*.18,z+(j%3-1)*.14,r*3.0,r*2.8,1,color);
        c.rotation.set(-.34+(j%2)*.18,j*pi/4+i,.12);
      }
    }
  }
  batch(woods);
  const rock=materials.rock.clone();rock.color.set(0x888780);
  const outcrops=frame(root);
  for(let i=0;i<74;i++){
    const a=pi*2*i/74,px=ridge.x+Math.cos(a)*(42+random()*4),pz=ridge.z+Math.sin(a)*(36+random()*4);
    if(pathDistance({x:px,z:pz},[ridge.trail,ridge.stream])<10.5)continue;
    const r=1.8+random()*1.8;
    piece(outcrops,rockBlob,rock,px,terrainHeight(px,pz)-r*.92,pz,r*1.45,r*1.35,r).rotation.set(.3,a,.2);
  }
  for(const [bx,bz,by,bw,bh,bd]of[
    [-19.5,27.0,ridge.level-1.2,2.2,2.8,2.2],[-14.2,27.8,ridge.level-1.4,2.2,2.6,2.1],
    [-22.8,32.5,ridge.level-8.0,2.7,5.4,2.6],[-17.5,33.2,ridge.level-8.4,2.6,5.0,2.5],
    [-21.5,35.8,ridge.level-15.5,3.2,4.6,2.8],[-16.8,37.8,ridge.level-19.5,2.5,2.8,2.4]
  ])piece(outcrops,rockBlob,rock,ridge.x+bx,by,ridge.z+bz,bw,bh,bd).rotation.set(.2,bx,.15);
  // Carved stone bluff culvert portal where courtyard pond outflow emerges cleanly down the cliff
  const outPortal=frame(outcrops,ridge.x-16.2,ridge.level-1.85,ridge.z+27.2,Math.atan2(-4.7,4.7));
  piece(outPortal,stoneArch(3.4,2.2,.8,2.6,0),stone,0,0,-1.3);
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
  const water=new THREE.MeshStandardMaterial({map:flowMap,emissiveMap:flowMap,emissive:0x689ba8,emissiveIntensity:.42,
    roughness:.25,metalness:.08,vertexColors:true,side:THREE.DoubleSide});
  const positions=[],uv=[],indices=[],tints=[];let along=0;
  for(const [i,p]of ridge.stream.entries()){
    if(i<2)continue;
    const j=i-2;
    const a=ridge.stream[Math.max(2,i-1)],b=ridge.stream[Math.min(ridge.stream.length-1,i+1)];
    const d=distance(a,b)||1,nx=(b.z-a.z)/d,nz=(a.x-b.x)/d,width=i<4?1.45:2.08;
    if(j)along+=Math.hypot(distance(p,a),p.y-a.y);
    const fall=i>2&&a.y-p.y>distance(a,p)*.6;
    for(const side of [-1,1]){
      positions.push(p.x+nx*width*side,p.y,p.z+nz*width*side);uv.push((side+1)/2,along/3.8);
      tints.push(...(fall?[1,1,1]:[.43,.68,.72]));
    }
    if(j){const n=j*2;indices.push(n-2,n,n-1,n-1,n,n+1);}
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
  const spring=ridge.stream[3],poolMat=new THREE.MeshStandardMaterial({color:0x568b91,roughness:.18,metalness:.27});
  const pool=piece(root,new THREE.CircleGeometry(1,36),poolMat,spring.x,spring.y-.05,spring.z,1.8,2.2,1);pool.rotation.x=-pi/2;
  const lip=ridge.stream[3],foot=ridge.stream[4],drops=new Float32Array(64*3),spray=new THREE.BufferGeometry();
  const positionsAttr=new THREE.BufferAttribute(drops,3);spray.setAttribute('position',positionsAttr);
  const sprayMap=canvasTexture(32,(ctx,s)=>{
    const glow=ctx.createRadialGradient(s/2,s/2,1,s/2,s/2,s/2);
    glow.addColorStop(0,'#ffffff');glow.addColorStop(1,'#ffffff00');ctx.fillStyle=glow;ctx.fillRect(0,0,s,s);
  });
  const sprayCloud=new THREE.Points(spray,new THREE.PointsMaterial({map:sprayMap,size:.22,color:0xc2e4e6,
    transparent:true,opacity:.6,depthWrite:false}));sprayCloud.frustumCulled=false;root.add(sprayCloud);
  return t=>{
    flowMap.offset.y=-(t*.42%1);
    pondFlowMap.offset.y=(t*.18%1);
    fallFlowMap.offset.y=(t*.52%1);
    for(const k of gardenKoi){
      const a=t*k.speed+k.phase,nx=k.cx+Math.cos(a)*k.rx,nz=k.cz+Math.sin(a)*k.rz;
      const dx=-Math.sin(a)*k.rx,dz=Math.cos(a)*k.rz;
      k.g.position.set(nx,ridge.level+.12,nz);
      k.g.rotation.y=Math.atan2(dx,dz);
      k.tail.rotation.y=pi/2+Math.sin(t*7+k.phase)*.35;
    }
    for(let i=0;i<drops.length/3;i++){
      const age=(t*.74+i*.618)%1,spread=Math.sin(i*8.7)*(1.36+age*.40);
      drops[i*3]=lip.x+(foot.x-lip.x)*age+spread;
      drops[i*3+1]=lip.y+(foot.y-lip.y)*age*age+.15;
      drops[i*3+2]=lip.z+(foot.z-lip.z)*age+.21+Math.cos(i)*.19;
    }
    positionsAttr.needsUpdate=true;
  };
}
