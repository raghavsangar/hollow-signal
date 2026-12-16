import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFireworkShow } from '../../2/src/fireworks.js';
import { FEEDER_HUT, WORKSHOP_KEY, WORKSHOP, SHRINE, SHRINE_SCROLL, SHRINE_POOL, PAPER_SCROLL, POND_OUTLINE, POND_ROCKS, SHRINE_TORII, SHRINE_LANTERNS,
  FRIEND, FRIEND_NOTE, FRIEND_FLARES, HIDDEN_HOUSE, LIGHTHOUSE, SWITCH, heightAt, localPoint, distance } from './geography.js';
import { flarePosition, FLARE_IDS, rescueSignalOn } from './story.js';
import { mesh, canvasTexture, signTexture } from './visuals.js';
import { buildFinaleWorld } from './finale-world.js';

export function buildStoryWorld(scene,materials,metal,glowMap,normals,moonOffset,lensMaterial){
  const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,16);
  const wood=materials.wood,stone=materials.stone,roof=materials.roof.clone();
  roof.color.set(0x3e5554);
  const vermilion=wood.clone();vermilion.color.set(0xc15b3c);
  const dark=new THREE.MeshStandardMaterial({color:0x151b1c,roughness:.8});
  const brass=new THREE.MeshStandardMaterial({color:0x9b8654,roughness:.45,metalness:.65});
  const red=new THREE.MeshStandardMaterial({color:0x9c3429,roughness:.65});
  const ivory=new THREE.MeshStandardMaterial({color:0xe0d5b5,roughness:.9});
  const amber=new THREE.MeshStandardMaterial({color:0xe1b572,emissive:0xffb657,emissiveIntensity:1.6});
  const velvet=new THREE.MeshStandardMaterial({roughness:1,map:canvasTexture(512,(ctx,s)=>{
    const fill=ctx.createLinearGradient(0,0,s,s);fill.addColorStop(0,'#3b1222');fill.addColorStop(.5,'#8e3143');fill.addColorStop(1,'#481123');
    ctx.fillStyle=fill;ctx.fillRect(0,0,s,s);ctx.strokeStyle='#c1a05c';ctx.lineWidth=7;
    ctx.strokeRect(17,17,s-34,s-34);ctx.lineWidth=2;ctx.strokeRect(30,30,s-60,s-60);
    for(let i=40;i<s-40;i+=22){ctx.fillStyle='#be985c';ctx.fillRect(i,20,7,5);ctx.fillRect(i,s-25,7,5);}
    ctx.globalAlpha=.08;ctx.strokeStyle='#e3b4a1';ctx.lineWidth=1;
    for(let i=0;i<s;i+=3){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+20,s);ctx.stroke();}
  })});
  const groups=[];
  function group(name,p,y=heightAt(p.x,p.z)){
    const root=new THREE.Group();root.name=name;root.position.set(p.x,y,p.z);scene.add(root);return root;
  }
  function board(parent,title,sub,x,y,z,w,h,color='#233c3b'){
    const mat=new THREE.MeshStandardMaterial({map:signTexture(title,sub,color,'#dacba5',w/h),roughness:.9});
    const obj=mesh(parent,new THREE.PlaneGeometry(w,h),mat,x,y,z);obj.castShadow=false;return obj;
  }
  function beam(parent,a,b,r,material=wood){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),v=end.clone().sub(start),mid=start.add(end).multiplyScalar(.5);
    const obj=mesh(parent,cylinder,material,mid.x,mid.y,mid.z,r,v.length(),r);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return obj;
  }
  function lantern(parent,x,y,z){
    mesh(parent,box,stone,x,y+.14,z,1.1,.28,1.1);
    mesh(parent,cylinder,stone,x,y+.75,z,.24,1.2,.24);
    mesh(parent,box,stone,x,y+1.4,z,.9,.16,.9);
    mesh(parent,box,amber,x,y+1.71,z,.5,.5,.5);
    for(const dx of [-.32,.32])for(const dz of [-.32,.32])mesh(parent,box,stone,x+dx,y+1.72,z+dz,.12,.65,.12);
    mesh(parent,new THREE.ConeGeometry(.85,.55,4),stone,x,y+2.2,z).rotation.y=Math.PI/4;
    mesh(parent,new THREE.SphereGeometry(.12,12,8),stone,x,y+2.55,z);
  }
  function candle(parent,x,y,z,h=.42){
    mesh(parent,cylinder,brass,x,y+.04,z,.13,.06,.13);
    mesh(parent,cylinder,ivory,x,y+h/2+.07,z,.055,h,.055);
    mesh(parent,new THREE.SphereGeometry(1,8,6),amber,x,y+h+.13,z,.036,.1,.036);
  }
  function rolledScroll(name,p,title,sub){
    const root=new THREE.Group();root.name=name;root.position.set(p.x-SHRINE.x,.12,p.z-SHRINE.z);shrine.add(root);
    mesh(root,box,velvet,0,0,0,2.5,.025,1.9);
    const sheet=board(root,title,sub,0,.055,0,.72,.92,'#bba985');sheet.rotation.x=-Math.PI/2;
    for(const z of [-.47,.47]){
      const roll=mesh(root,cylinder,ivory,0,.13,z,.09,.86,.09);roll.rotation.z=Math.PI/2;
      for(const x of [-.46,.46])mesh(root,new THREE.SphereGeometry(.065,10,8),brass,x,.13,z);
    }
    candle(root,-.83,.003,.12,.45);candle(root,.83,.003,.12,.45);
    root.traverse(o=>{o.userData.dynamic=true;});return root;
  }
  function roofShape(parent,w,d,y){
    const positions=[],uv=[],indices=[];
    for(let i=0;i<=24;i++)for(const z of [-d/2,d/2]){
      const x=(i/24-.5)*w,t=Math.abs(x)/(w/2);
      positions.push(x,y+1.8*(1-t)+.65*t**5,z);uv.push(i/6,z/d+.5);
    }
    for(let i=0;i<24;i++){const j=i*2;indices.push(j,j+2,j+1,j+1,j+2,j+3);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const mat=roof.clone();mat.side=THREE.DoubleSide;mesh(parent,geo,mat,0,0,0);
    for(const z of [-d/2,d/2])for(let i=0;i<12;i++){
      const x0=(i/12-.5)*w,x1=((i+1)/12-.5)*w;
      const h=x=>y+1.8*(1-Math.abs(x)/(w/2))+.65*(Math.abs(x)/(w/2))**5;
      beam(parent,[x0,h(x0),z],[x1,h(x1),z],.13,dark);
    }
    beam(parent,[0,y+1.86,-d/2-.2],[0,y+1.86,d/2+.2],.18,brass);
  }
  function room(p,name,workshop=false){
    const root=group(name,p);root.rotation.y=(p.turn||0)*Math.PI/2;groups.push(root);
    const paint=materials.plaster.clone();paint.color.set(workshop?0x688582:0x8c8069);
    const gap=2.8,side=(p.w-gap)/2;
    mesh(root,box,materials.concrete,0,.06,0,p.w+.3,.12,p.d+.3);
    for(const x of [-p.w/2,p.w/2])mesh(root,box,paint,x,1.9,0,.25,3.8,p.d);
    mesh(root,box,paint,0,1.9,-p.d/2,p.w,3.8,.25);
    for(const x of [-(gap+side)/2,(gap+side)/2])mesh(root,box,paint,x,1.9,p.d/2,side,3.8,.25);
    mesh(root,box,paint,0,3.3,p.d/2,gap,1,.25);
    mesh(root,box,roof,0,3.98,0,p.w+.8,.22,p.d+.8);
    for(let i=0;i<Math.ceil(p.w*3);i++)mesh(root,box,metal,-p.w/2+i/3,4.11,0,.035,.045,p.d+.8);
    board(root,workshop?'KASAI ELECTRICAL':'SERVICE HUT',workshop?'HARDWARE / REPAIRS':'NORTH FEEDER',0,3.24,p.d/2+.14,Math.min(p.w-1,6),.65);
    mesh(root,box,wood,-p.w/2+1.4,.78,-p.d/2+1.5,2,.12,1);
    for(const x of [-p.w/2+.6,-p.w/2+2.2])for(const z of [-p.d/2+1.15,-p.d/2+1.85])
      mesh(root,box,metal,x,.4,z,.08,.8,.08);
    for(let i=0;i<4;i++)mesh(root,box,wood,p.w/2-.85,.35+i%2*.65,-p.d/2+.8+Math.floor(i/2)*.9,1.2,.6,.75);
    const lamp=mesh(root,new THREE.SphereGeometry(.12,12,8),amber,-p.w/2+.6,2.1,p.d/2-1);
    mesh(root,box,metal,lamp.position.x,2.3,lamp.position.z,.4,.06,.35);
    if(workshop){
      board(root,'TOOLS / ELECTRICAL','REPAIRS BY APPOINTMENT',0,2.4,-p.d/2+.14,4,1.2);
      for(let i=0;i<6;i++)beam(root,[-2+i*.7,1.5,-p.d/2+.25],[-2+i*.7,2.1,-p.d/2+.25],.035,metal);
      for(let i=0;i<3;i++)mesh(root,new THREE.TorusGeometry(.35,.07,8,24),dark,p.w/2-.23,1.6+i*.6,-.6).rotation.y=Math.PI/2;
    }
    return root;
  }
  const hut=room({...FEEDER_HUT,turn:0},'feeder-service-hut');
  const hutDoor=new THREE.Group();hutDoor.name='feeder-hut-door';hutDoor.position.set(-1.4,0,FEEDER_HUT.d/2+.02);
  hut.add(hutDoor);
  mesh(hutDoor,box,wood,1.4,1.45,0,2.8,2.9,.13);
  mesh(hutDoor,box,brass,2.4,1.25,.12,.13,.22,.07);
  board(hutDoor,'SERVICE ACCESS','FEEDER INTERLOCK',1.4,2.1,.08,1.7,.45);
  hutDoor.traverse(o=>{o.userData.dynamic=true;});
  const workshop=room(WORKSHOP,'electrical-workshop',true);
  const workshopDoor=new THREE.Group();workshopDoor.name='workshop-door';workshopDoor.position.set(-1.4,0,WORKSHOP.d/2+.02);
  workshop.add(workshopDoor);
  mesh(workshopDoor,box,metal,1.4,1.45,0,2.8,2.9,.13);
  const lock=mesh(workshopDoor,box,brass,2.4,1.25,.12,.13,.22,.07);
  board(workshopDoor,'CLOSED','KASAI',1.4,2.1,.08,1.2,.45);
  workshopDoor.traverse(o=>{o.userData.dynamic=true;});
  const key=group('workshop-key',WORKSHOP_KEY,heightAt(FEEDER_HUT.x,FEEDER_HUT.z)+.86);
  key.rotation.x=-Math.PI/2;
  mesh(key,new THREE.TorusGeometry(.065,.012,8,20),brass,0,.07,0);
  mesh(key,box,brass,0,-.055,0,.025,.17,.018);
  for(const y of [-.1,-.05])mesh(key,box,brass,.025,y,0,.06,.025,.018);
  board(key,'KASAI','ELECTRICAL',.19,.06,.01,.23,.15,'#4e4734');

  const shrine=group('western-shrine',SHRINE);groups.push(shrine);
  const gravelMat=new THREE.MeshStandardMaterial({roughness:.95,map:canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#a8aba1';ctx.fillRect(0,0,s,s);
    for(let y=0;y<s;y+=16){ctx.fillStyle='#8c9085';ctx.fillRect(0,y,s,2);}
    for(let i=0;i<1800;i++){ctx.fillStyle=i%2?'#d6d8d028':'#686c6322';ctx.fillRect(Math.random()*s,Math.random()*s,2,2);}
  })});
  const turfMat=new THREE.MeshStandardMaterial({color:0x4b6b3f,roughness:.95});
  const cedarDark=wood.clone();cedarDark.color.set(0x4d3423);
  const plasterWall=materials.plaster.clone();plasterWall.color.set(0xd9d4c4);
  const shojiScreen=new THREE.MeshStandardMaterial({
    emissive:0xffb858,emissiveIntensity:1.15,roughness:.65,
    map:canvasTexture(256,(ctx,s)=>{
      ctx.fillStyle='#ffe2aa';ctx.fillRect(0,0,s,s);
      ctx.fillStyle='#4a301e';
      for(let i=0;i<=6;i++)ctx.fillRect(i*(s/6)-2,0,4,s);
      for(let j=0;j<=8;j++)ctx.fillRect(0,j*(s/8)-2,s,4);
    })
  });
  const goldMat=new THREE.MeshStandardMaterial({color:0xd8aa4b,emissive:0x5e3b0c,emissiveIntensity:.35,metalness:.75,roughness:.28});
  const sakuraBloom=new THREE.MeshStandardMaterial({color:0xf2a7bd,emissive:0x4a1c29,emissiveIntensity:.14,roughness:.85});
  const foliageLeaf=new THREE.MeshStandardMaterial({color:0x3f6137,roughness:.92});
  const cushionMat=new THREE.MeshStandardMaterial({color:0x7e766b,roughness:.88});

  // Base zen gravel courtyard & moss garden beds
  const court=new THREE.Shape([[-21.5,-22.5],[21.5,-22.5],[21.5,12.5],[11.5,22.5],[-21.5,22.5]]
    .map(([x,z])=>new THREE.Vector2(x,-z)));
  mesh(shrine,new THREE.ExtrudeGeometry(court,{depth:.06,bevelEnabled:false}),gravelMat,0,.025,0).rotation.x=-Math.PI/2;
  const paver=materials.stone.clone();paver.color.set(0x8e8f85);
  const curb=materials.stone.clone();curb.color.set(0x63665d);
  function paveWalk(ax,az,bx,bz,w=2.8){
    const len=Math.hypot(bx-ax,bz-az),steps=Math.max(2,Math.round(len/1.4)),yaw=Math.atan2(bx-ax,bz-az);
    for(let i=0;i<=steps;i++){
      const t=i/steps,px=ax+(bx-ax)*t,pz=az+(bz-az)*t;
      const slab=mesh(shrine,box,paver,px,.085,pz,w,.05,1.26);slab.rotation.y=yaw;
      for(const s of [-1,1]){
        const ed=mesh(shrine,box,curb,px+Math.cos(yaw)*s*(w/2+.16),.075,pz-Math.sin(yaw)*s*(w/2+.16),.24,.06,1.34);
        ed.rotation.y=yaw;
      }
    }
  }
  // Symmetrical stone-paver garden walkways linking entry, sanctuary, sacred pond, scroll & tea gazebo
  paveWalk(18,16,4,8,3.0);
  paveWalk(4,8,-5,8,3.2);
  paveWalk(1,6,0,-1.6,2.8);
  paveWalk(0,-1.6,8.7,-4.3,2.3);
  paveWalk(4,8,12,3.5,2.2);
  // Moss garden beds
  for(const [mx,mz,mw,md] of [[-12,-2,7.5,8.5],[12.5,-12.5,8.5,10],[12.5,10.5,8,5.5],[-13.5,-17.5,6.5,5.5]]){
    mesh(shrine,new THREE.IcosahedronGeometry(1,1),turfMat,mx,.05,mz,mw/2,.18,md/2);
  }
  // Low wooden & warm shoji Andon path lanterns (matching copilot-image-dc9fb6.png)
  function andon(x,z){
    mesh(shrine,box,curb,x,.07,z,.46,.14,.46);
    mesh(shrine,box,amber,x,.32,z,.30,.36,.30);
    for(const dx of [-.16,.16])for(const dz of [-.16,.16])mesh(shrine,box,cedarDark,x+dx,.32,z+dz,.05,.40,.05);
    mesh(shrine,box,cedarDark,x,.53,z,.40,.05,.40);
  }
  for(const [ax,az] of [[12.5,14.8],[14.2,11.6],[6.2,10.2],[6.2,5.8],[2.2,9.8],[2.2,6.2],
    [-2.1,3.2],[2.1,3.2],[-2.1,.2],[2.1,.2],[4.2,-1.2],[6.8,-5.5]])andon(ax,az);

  // Enclosing Tsukijibei Japanese temple wall (lower 2.2m on north edge so moonlight stays crisp)
  function templeWall(ax,az,bx,bz,h=2.8){
    const len=Math.hypot(bx-ax,bz-az),cx=(ax+bx)/2,cz=(az+bz)/2,yaw=Math.atan2(bx-ax,bz-az);
    const wg=new THREE.Group();wg.position.set(cx,0,cz);wg.rotation.y=yaw;shrine.add(wg);
    mesh(wg,box,curb,0,.22,0,.62,.44,len);
    mesh(wg,box,plasterWall,0,h/2+.22,0,.44,h-.44,len);
    for(let z=-len/2+1.2;z<=len/2-1.2;z+=4.2)mesh(wg,box,cedarDark,0,h/2+.22,z,.50,h-.4,0.16);
    for(const s of [-1,1]){
      const cap=mesh(wg,box,roof,s*.24,h+.08,0,.56,.10,len+.2);cap.rotation.z=-s*.36;
    }
    mesh(wg,box,dark,0,h+.22,0,.18,.12,len+.2);
  }
  templeWall(-21,-22,-21,22,2.8);
  templeWall(-21,-22,21,-22,2.15);
  templeWall(21,-22,21,11,2.8);
  templeWall(-21,22,13.4,22,2.8);

  // Flanking sanctuary bamboo groves, sculpted niwaki pines, boulders & blooming Sakura over pond
  for(let i=0;i<22;i++){
    const a=i/22*Math.PI*2;
    const bx=i<11?-19.2+Math.sin(i*1.7)*.7:19.2-Math.sin(i*2.1)*.7;
    const bz=-19+(i%11)*3.4;
    if(bx>0&&bz>9)continue;
    mesh(shrine,cylinder,foliageLeaf,bx,2.4,bz,.09,4.8,.09);
  }
  for(const [tx,tz,s] of [[-12,-1.5,1.0],[10.5,-13.5,1.15],[15.5,-9.5,.95],[-14.5,16.5,1.1]]){
    mesh(shrine,cylinder,cedarDark,tx,.9*s,tz,.14*s,1.8*s,.14*s);
    for(let j=0;j<3;j++)mesh(shrine,new THREE.IcosahedronGeometry(.85*s,1),foliageLeaf,
      tx+Math.cos(j*2.1)*.6*s,1.7*s+j*.45*s,tz+Math.sin(j*2.1)*.6*s,1.25,.55,1.25);
  }
  // Radiant Sakura cherry tree overhanging northwest corner of sacred pond
  {
    const sk=new THREE.Group();sk.position.set(-6.8,0,-14.5);shrine.add(sk);
    beam(sk,[0,0,0],[.9,3.2,.8],.30,cedarDark);
    beam(sk,[.7,2.4,.6],[2.8,4.1,1.6],.16,cedarDark);
    beam(sk,[.6,2.8,.4],[-1.4,4.4,-.6],.15,cedarDark);
    for(const [cx,cy,cz,r] of [[1.4,4.2,1.2,2.1],[3.1,4.3,1.8,1.7],[-.8,4.6,-.4,1.9],[.6,5.0,.5,1.8],[2.4,3.7,2.6,1.4]]){
      mesh(sk,new THREE.IcosahedronGeometry(r,1),sakuraBloom,cx,cy,cz,1.2,.68,1.2);
    }
  }

  for(const gate of SHRINE_TORII){
    const torii=group('shrine-torii',gate,gate.y+.09);torii.rotation.y=gate.yaw;groups.push(torii);
    for(const x of [-2.9,2.9]){
      mesh(torii,cylinder,stone,x,.13,0,.55,.3,.55);
      mesh(torii,cylinder,dark,x,.7,0,.38,1.2,.38);
      mesh(torii,cylinder,vermilion,x,3.25,0,.31,5.3,.31);
      mesh(torii,cylinder,brass,x,5.45,0,.34,.12,.34);
    }
    mesh(torii,box,vermilion,0,4.9,0,7.5,.38,.38);
    mesh(torii,box,vermilion,0,5.95,0,8.4,.36,.72);
    for(const x of [-3.8,3.8])mesh(torii,box,dark,x,6.21,0,1.2,.18,.86).rotation.z=Math.sign(x)*.13;
    mesh(torii,box,dark,0,6.15,0,7.2,.18,.86);
    board(torii,'TSUKIMORI','WESTERN SHRINE',0,5.48,.24,1.2,.72,'#382d22');
    beam(torii,[-2.7,4.4,.3],[2.7,4.4,.3],.065,ivory);
    for(const x of [-1.6,-.6,.6,1.6])mesh(torii,box,ivory,x,4.12,.33,.13,.44,.03).rotation.z=.28;
  }

  // Grand Japanese Sanctuary Pavilion (copilot-image-dc9fb6.png)
  const pavilion=new THREE.Group();pavilion.name='shrine-pavilion';pavilion.position.set(-9,.12,8);
  pavilion.rotation.y=Math.PI/2;shrine.add(pavilion);
  // Granite terrace plinth & 3 entrance steps (kept clear of SHRINE_SCROLL at local z=+4.0)
  mesh(pavilion,box,curb,0,.22,-.15,11.6,.44,6.4);
  for(let st=0;st<3;st++)mesh(pavilion,box,paver,0,.07+st*.12,3.45-st*.40,5.6,.14,.42);
  for(const x of [-5.2,5.2])for(const z of [-2.8,2.6]){
    mesh(pavilion,box,stone,x,.50,z,.85,.24,.85);
    mesh(pavilion,cylinder,cedarDark,x,2.8,z,.26,4.7,.26);
    mesh(pavilion,cylinder,brass,x,1.05,z,.29,.1,.29);
  }
  for(const x of [-2.5,2.5]){
    mesh(pavilion,cylinder,cedarDark,x,2.8,2.6,.22,4.7,.22);
    mesh(pavilion,cylinder,cedarDark,x,2.8,-2.8,.22,4.7,.22);
  }
  // Wooden perimeter kōran handrail (open front center steps)
  for(const x of [-4.0,4.0])mesh(pavilion,box,cedarDark,x,.95,2.6,2.4,.12,.14);
  for(const s of [-1,1])mesh(pavilion,box,cedarDark,s*5.2,.95,-.1,.14,.12,5.4);
  mesh(pavilion,box,cedarDark,0,.95,-2.8,10.5,.12,.14);
  // Backlit golden lattice Shoji altar backdrop behind statue
  mesh(pavilion,box,cedarDark,0,2.55,-2.2,9.2,4.2,.18);
  mesh(pavilion,box,shojiScreen,0,2.55,-2.08,8.4,3.8,.06);
  for(const z of [-2.8,2.6])mesh(pavilion,box,cedarDark,0,4.9,z,11.4,.42,.34);
  for(const x of [-5.2,5.2])mesh(pavilion,box,cedarDark,x,4.9,0,.34,.42,6.4);
  roofShape(pavilion,13.6,9.2,5.1);
  roofShape(pavilion,9.0,6.0,7.1);
  mesh(pavilion,new THREE.SphereGeometry(.28,12,10),goldMat,0,9.18,0);
  // Twin hanging warm eaves lanterns
  for(const x of [-3.9,3.9]){
    beam(pavilion,[x,4.85,2.85],[x,4.35,2.85],.03,cedarDark);
    mesh(pavilion,box,amber,x,4.08,2.85,.46,.56,.46);
    mesh(pavilion,box,cedarDark,x,4.38,2.85,.58,.08,.58);
  }
  const statue=new THREE.Group();statue.name='shrine-statue';statue.position.set(0,.44,-.3);pavilion.add(statue);
  mesh(statue,cylinder,stone,0,.35,0,1.65,.7,1.65);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    mesh(statue,new THREE.SphereGeometry(1,12,8),goldMat,Math.cos(a)*1.12,.8,Math.sin(a)*1.12,.4,.26,.65).rotation.y=-a;
  }
  mesh(statue,new THREE.SphereGeometry(1,20,16),goldMat,0,1.5,0,1.05,1.1,.7);
  mesh(statue,new THREE.SphereGeometry(1,20,16),goldMat,0,2.6,0,.65,.9,.55);
  mesh(statue,new THREE.SphereGeometry(.45,20,16),goldMat,0,3.5,.12);
  for(const side of [-1,1]){
    beam(statue,[side*.65,2.5,.05],[side*.75,1.8,.6],.22,goldMat);
    beam(statue,[side*.75,1.8,.6],[side*.18,1.7,.7],.18,goldMat);
    mesh(statue,box,dark,side*.16,3.55,.53,.16,.035,.016).rotation.z=side*.09;
  }
  mesh(statue,new THREE.ConeGeometry(.6,.7,12),goldMat,0,4,0);
  const guardianScroll=rolledScroll('guardian-scroll',SHRINE_SCROLL,'THE MOONSTONE','GUARDIAN RECORD');
  const pondScroll=rolledScroll('pond-scroll',PAPER_SCROLL,'LUNAR WATER','THE HIDDEN WORD');
  mesh(statue,new THREE.PlaneGeometry(1.05,1.25),velvet,0,2.25,.72);
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI*2;
    mesh(statue,new THREE.SphereGeometry(.065,10,8),brass,Math.cos(a)*.5,3.06-.18*Math.max(0,Math.sin(a)),Math.sin(a)*.53);
  }
  mesh(pavilion,box,velvet,0,.45,2.0,6.6,.035,1.3);
  for(const x of [-2.7,-2.35,-1.9,1.9,2.35,2.7])candle(pavilion,x,.46,2.0,.35+Math.abs(x)*.12);
  for(const x of [-1.25,0,1.25]){
    mesh(pavilion,new THREE.SphereGeometry(1,16,10),ivory,x,.74,2.0,.27,.12,.27);
    mesh(pavilion,new THREE.SphereGeometry(.12,12,8),ivory,x,.90,2.0);
  }
  for(let i=0;i<18;i++){
    const a=-4.5+i*.5,b=a+.5,ropeY=x=>4.5-.32*(1-(x/4.5)**2);
    beam(pavilion,[a,ropeY(a),2.65],[b,ropeY(b),2.65],.075,ivory);
  }
  for(const x of [-3.6,-2.4,-1.2,0,1.2,2.4,3.6]){
    for(let i=0;i<4;i++)mesh(pavilion,box,ivory,x+(i%2?.09:0),4.05-i*.15,2.7,.13,.25,.018).rotation.z=i%2?-.65:.65;
    if(x===0){
      mesh(pavilion,new THREE.SphereGeometry(.22,16,12),brass,0,3.6,2.78,1,.85,1);
      beam(pavilion,[0,3.45,2.78],[0,1.45,2.78],.035,ivory);
      mesh(pavilion,new THREE.SphereGeometry(.11,12,8),red,0,1.4,2.78);
    }
  }
  // Right-side Garden Tea/Rest Gazebo (azumaya) + Tsukubai stone water basin (copilot-image-dc9fb6.png)
  {
    const gz=new THREE.Group();gz.position.set(14.8,0,3.5);shrine.add(gz);
    mesh(gz,box,curb,0,.14,0,4.8,.28,5.8);
    mesh(gz,box,cedarDark,0,.38,0,4.2,.18,5.2);
    mesh(gz,box,cushionMat,.3,.54,0,2.2,.14,4.2);
    for(const sx of [-1.9,1.9])for(const sz of [-2.4,2.4])mesh(gz,cylinder,cedarDark,sx,1.65,sz,.14,2.8,.14);
    roofShape(gz,5.8,6.6,3.05);
    beam(gz,[0,3.05,0],[0,2.35,0],.03,cedarDark);
    mesh(gz,box,amber,0,2.18,0,.44,.48,.44);
    // Tsukubai carved stone basin + bamboo water spout
    const ts=new THREE.Group();ts.position.set(13.0,0,-5.5);shrine.add(ts);
    mesh(ts,cylinder,curb,0,.42,0,.78,.84,.78);
    mesh(ts,cylinder,new THREE.MeshStandardMaterial({color:0x1b4549,roughness:.2,metalness:.2}),0,.86,0,.55,.04,.55);
    beam(ts,[.75,0,-.3],[.75,1.25,-.3],.06,foliageLeaf);
    beam(ts,[.75,1.15,-.3],[.15,1.02,-.05],.05,foliageLeaf);
  }

  for(const p of SHRINE_LANTERNS)lantern(shrine,p.x-SHRINE.x,.1,p.z-SHRINE.z);
  const shrineLights=[[-3,14],[-3,2],[6,4]].map(([x,z])=>{
    const light=new THREE.PointLight(0xffc080,0,24,2);light.position.set(SHRINE.x+x,shrine.position.y+2.5,SHRINE.z+z);
    light.visible=false;scene.add(light);return light;
  });
  for(const x of [-17,17])for(let i=0;i<6;i++)mesh(shrine,box,wood,x,2.6,-5+i*.38,.7,.45,.06).rotation.z=Math.sin(i)*.08;
  for(const x of [-18,18]){
    beam(shrine,[x,0,-9],[x,3.6,-9],.07);
    beam(shrine,[x-.7,3.4,-9],[x+.7,3.4,-9],.05);
  }
  const py=heightAt(SHRINE.x,SHRINE.z),poolRoot=group('sacred-rock-pond',SHRINE_POOL,py);groups.push(poolRoot);
  const pondShape=scale=>new THREE.Shape(POND_OUTLINE.map(p=>new THREE.Vector2(p.x*scale,-p.z*scale)));
  mesh(poolRoot,new THREE.ShapeGeometry(pondShape(1.25)),materials.ground,0,.12,0).rotation.x=-Math.PI/2;
  mesh(poolRoot,new THREE.ShapeGeometry(pondShape(1)),dark,0,.17,0).rotation.x=-Math.PI/2;
  const moss=materials.rock.clone();moss.color.set(0x596653);
  for(const [i,p]of POND_ROCKS.entries()){
    const rock=mesh(poolRoot,new THREE.IcosahedronGeometry(1,1),i%3?materials.rock:moss,
      p.x-SHRINE_POOL.x,p.height/2+.1,p.z-SHRINE_POOL.z,p.radius,p.height*.65,p.radius*.9);
    rock.rotation.set(.14*Math.sin(i),p.turn,.13*Math.cos(i));
    if(i%3===0)mesh(poolRoot,new THREE.IcosahedronGeometry(1,0),moss,
      (p.x-SHRINE_POOL.x)*1.12,.2,(p.z-SHRINE_POOL.z)*1.12,.3,.2,.4);
  }
  // Rockery waterfall & arched cedar footbridge over rear cove (clear of z=+2.1 reflection)
  for(const [rx,ry,rz,s] of [[-4.8,1.2,-4.2,1.6],[-4.2,1.9,-5.0,1.3],[-5.4,.8,-3.5,1.2]]){
    mesh(poolRoot,new THREE.IcosahedronGeometry(s,1),moss,rx,ry,rz,1,.75,1);
  }
  const fallMat=new THREE.MeshBasicMaterial({color:0xb8e6ee,transparent:true,opacity:.65,side:THREE.DoubleSide});
  const fall=mesh(poolRoot,new THREE.PlaneGeometry(1.15,2.1),fallMat,-4.4,1.25,-4.0);
  fall.rotation.set(-.35,.6,0);
  for(let i=-4;i<=4;i++){
    const u=i/4,pyB=.58+.42*(1-u*u);
    mesh(poolRoot,box,cedarDark,u*3.6,pyB,-5.3,.98,.11,1.7);
    if(i%2===0)for(const sz of [-.75,.75]){
      mesh(poolRoot,box,cedarDark,u*3.6,pyB+.42,-5.3+sz,.10,.76,.10);
      mesh(poolRoot,box,cedarDark,u*3.6,pyB+.78,-5.3+sz,1.88,.09,.12);
    }
  }
  for(const [lx,lz] of [[-2.4,-2.5],[2.3,-3.1],[-2.8,.8],[2.6,-.4],[1.8,-4.0]]){
    mesh(poolRoot,new THREE.CircleGeometry(.34,10),foliageLeaf,lx,.465,lz).rotation.x=-Math.PI/2;
    mesh(poolRoot,new THREE.IcosahedronGeometry(.11,0),sakuraBloom,lx+.08,.50,lz);
  }
  const shrineKoi=[];
  for(let i=0;i<4;i++){
    const k=mesh(poolRoot,new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:i%2?0xf06b2e:0xf5e9cf}),0,.32,-1.5,.11,.08,.28);
    k.userData.dynamic=true;shrineKoi.push({mesh:k,phase:i*1.6,rx:1.8+i*.35,rz:2.2});
  }
  const pool=new Water(new THREE.ShapeGeometry(pondShape(1)),{textureWidth:512,textureHeight:512,waterNormals:normals,
    sunDirection:moonOffset.clone().normalize(),sunColor:0xe7eeff,waterColor:0x173e43,distortionScale:.12,fog:true});
  pool.name='shrine-moon-pool';pool.rotation.x=-Math.PI/2;pool.position.set(SHRINE_POOL.x,py+.44,SHRINE_POOL.z);scene.add(pool);
  pool.material.uniforms.size.value=.45;
  const wetPaper=mesh(scene,new THREE.PlaneGeometry(.55,1.3),ivory,SHRINE_POOL.x,py+.465,SHRINE_POOL.z+2.1);
  wetPaper.name='letter-in-moon-reflection';wetPaper.rotation.x=-Math.PI/2;wetPaper.visible=false;
  const revealGlow=new THREE.PointLight(0xb9dbef,0,8,2);revealGlow.position.set(SHRINE_POOL.x,py+1,SHRINE_POOL.z+2.1);
  revealGlow.visible=false;scene.add(revealGlow);
  const paperMap=canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#ddcfad';ctx.fillRect(0,0,s,s);ctx.fillStyle='#4b4d45';ctx.font='italic 22px Georgia';
    for(const [i,text]of['I fired the flare. Sorry about your ears.','Forty-one tickets. One folded into a boat.','Two short flashes, then a long one.','                                            Ren'].entries())ctx.fillText(text,45,38+i*28);
    ctx.strokeStyle='#9e8d6a33';for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(0,150+i*64);ctx.lineTo(s,148+i*64);ctx.stroke();}
  });
  wetPaper.material=new THREE.MeshStandardMaterial({map:paperMap,roughness:.5,color:0xc2d5d9});
  const inkMap=canvasTexture(512,(ctx)=>{
    ctx.fillStyle='#15394b';ctx.font='bold 30px Georgia';ctx.textAlign='center';
    ctx.fillText('17 WILLOW',256,320);ctx.fillText('LANE',256,358);
    ctx.strokeStyle='#15394b';ctx.lineWidth=4;ctx.strokeRect(197,405,118,60);
    ctx.beginPath();ctx.moveTo(185,405);ctx.lineTo(256,375);ctx.lineTo(327,405);ctx.stroke();
  });
  const ink=mesh(wetPaper,new THREE.PlaneGeometry(.5,1.3),new THREE.MeshBasicMaterial({
    map:inkMap,transparent:true,opacity:0,depthWrite:false}),0,0,.003);
  ink.name='lunar-hidden-ink';ink.castShadow=false;
  const sheet=new THREE.PlaneGeometry(.5,1.3,1,16);sheet.rotateX(-Math.PI/2);
  const positions=sheet.attributes.position;
  for(let i=0;i<positions.count;i++){const z=positions.getZ(i);if(z>.38){positions.setY(i,-(z-.38)*1.8);positions.setZ(i,.38+(z-.38)*.25);}}
  sheet.computeVertexNormals();
  const towerFloor=heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+40;
  const shoes=group('mios-shoes',{x:FRIEND_NOTE.x+.63,z:FRIEND_NOTE.z},towerFloor+.91);
  for(const x of [-.077,.077]){
    mesh(shoes,box,dark,x,.013,0,.12,.026,.24);
    mesh(shoes,new THREE.SphereGeometry(1,12,8),red,x,.054,0,.064,.047,.13);
    mesh(shoes,new THREE.SphereGeometry(1,12,8),dark,x,.088,-.042,.041,.014,.058);
    mesh(shoes,box,ivory,x,.097,.018,.106,.01,.021);
  }
  groups.push(shoes);
  const letter=mesh(scene,sheet,new THREE.MeshStandardMaterial({map:paperMap,side:THREE.DoubleSide,roughness:1}),
    FRIEND_NOTE.x,towerFloor+.91,FRIEND_NOTE.z);
  letter.name='friends-long-letter';letter.visible=false;
  const supply=group('friends-flare-case',FRIEND_FLARES,towerFloor);groups.push(supply);
  mesh(supply,box,wood,0,.38,0,1,.42,.7);
  mesh(supply,box,ivory,0,.605,0,.88,.03,.55);
  const pickups=[0,1].map(id=>{
    const root=new THREE.Group();root.name=`friend-flare-${id}`;root.position.set(id*.4-.2,.86,0);supply.add(root);
    mesh(root,cylinder,red,0,0,0,.065,.45,.065);
    mesh(root,cylinder,ivory,0,-.04,0,.067,.16,.067);
    mesh(root,cylinder,metal,0,.24,0,.07,.045,.07);
    root.traverse(o=>{o.userData.dynamic=true;});return root;
  });
  const friend=group('waving-friend',FRIEND,towerFloor+.17);
  const coat=new THREE.MeshStandardMaterial({color:0x29302c,roughness:.95});
  for(const x of [-.12,.12])mesh(friend,cylinder,dark,x,.4,0,.09,.8,.09);
  mesh(friend,new THREE.CapsuleGeometry(.23,.48,6,12),coat,0,1.12,0,1.2,1,1);
  mesh(friend,new THREE.SphereGeometry(.15,16,12),dark,0,1.72,0);
  beam(friend,[-.27,1.4,0],[-.35,.95,.02],.085,coat);
  const arm=new THREE.Group();arm.position.set(.25,1.4,0);friend.add(arm);
  beam(arm,[0,0,0],[.25,.3,0],.085,coat);beam(arm,[.25,.3,0],[.24,.65,.02],.075,coat);
  mesh(arm,new THREE.SphereGeometry(.075,12,8),ivory,.24,.68,.02);
  const handSignal=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0xffc172,depthWrite:false,
    blending:THREE.AdditiveBlending,fog:false}));
  handSignal.position.set(.24,.68,.08);handSignal.scale.setScalar(2.4);arm.add(handSignal);
  const rim=new THREE.PointLight(0xe5be80,0,6,2);rim.position.set(FRIEND.x-1,towerFloor+2.5,FRIEND.z+1);rim.visible=false;scene.add(rim);
  const address=localPoint(HIDDEN_HOUSE,0,HIDDEN_HOUSE.d/2+.23);
  const plaque=board(scene,HIDDEN_HOUSE.address,'PRIVATE RESIDENCE',address.x,heightAt(HIDDEN_HOUSE.x,HIDDEN_HOUSE.z)+3.1,address.z,2.3,.38);
  plaque.rotation.y=HIDDEN_HOUSE.turn*Math.PI/2;
  const flash=new THREE.PointLight(0xffc777,0,16,1.5);flash.name='feeder-fuse-flash';
  flash.position.set(SWITCH.x,heightAt(SWITCH.x,SWITCH.z)+2,SWITCH.z+.8);flash.visible=false;scene.add(flash);
  const smoke=new THREE.Group();smoke.name='burned-fuse-smoke';smoke.position.copy(flash.position);scene.add(smoke);
  const puffs=Array.from({length:8},(_,i)=>{
    const p=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x4a4741,transparent:true,opacity:.2,depthWrite:false,rotation:i}));
    smoke.add(p);return p;
  });
  const shows=Array.from({length:FLARE_IDS.length+1},()=>createFireworkShow(scene,glowMap));
  shows[0].group.scale.setScalar(2.5);
  const rescueSignal=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,
    color:new THREE.Color(0xffb66c).multiplyScalar(5),transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,fog:false}));
  rescueSignal.name='lighthouse-rescue-signal';rescueSignal.scale.set(4,4,1);shows[0].group.add(rescueSignal);
  const devices=FLARE_IDS.map(()=>{
    const root=new THREE.Group();root.name='deployed-flare';scene.add(root);
    mesh(root,cylinder,red,0,.1,0,.07,.25,.07);
    const ember=mesh(root,new THREE.SphereGeometry(.045,8,6),amber,0,.25,0);return{root,ember};
  });
  const finale=buildFinaleWorld(scene,materials,metal,glowMap,lensMaterial);
  scene.updateMatrixWorld(true);
  for(const root of groups){
    const batches=new Map(),inverse=root.matrixWorld.clone().invert();
    root.traverse(o=>{
      if(!o.isMesh||o.userData.dynamic)return;
      const key=o.material.uuid;
      if(!batches.has(key))batches.set(key,{material:o.material,geometries:[],objects:[]});
      const batch=batches.get(key),geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      batch.geometries.push(geometry.applyMatrix4(inverse.clone().multiply(o.matrixWorld)));batch.objects.push(o);
    });
    for(const {material,geometries,objects}of batches.values()){
      const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
      if(!geometry)continue;
      mesh(root,geometry,material,0,0,0);objects.forEach(o=>o.removeFromParent());
    }
  }
  function animate(time,game,camera){
    const rescued=!!game?.rescued;
    key.visible=!!game&&!game.workshopKey;
    hutDoor.rotation.y=game?.feederHutOpen?Math.PI/2:0;
    letter.visible=rescued;
    shoes.visible=!!game&&!game.life&&!game.broughtHome&&distance(camera.position,LIGHTHOUSE)<65;
    supply.visible=rescued;
    pickups.forEach((p,id)=>p.visible=!game?.pickedFlares.includes(id));
    workshopDoor.rotation.y=game?.workshopOpen?-Math.PI*.48:0;lock.visible=!game?.workshopOpen;
    friend.visible=rescued&&!game.noteRead&&distance(camera.position,LIGHTHOUSE)>45;
    friend.rotation.y=Math.atan2(camera.position.x-FRIEND.x,camera.position.z-FRIEND.z);
    arm.rotation.z=-.2+Math.sin(time*4)*.3;
    handSignal.visible=rescueSignalOn(time);
    rim.visible=friend.visible;rim.intensity=friend.visible?7:0;
    pool.visible=distance(camera.position,SHRINE_POOL)<90&&camera.position.y>pool.position.y;
    pool.material.uniforms.time.value=time*.16;pool.material.uniforms.eye.value.copy(camera.position);
    if(pool.visible)for(const k of shrineKoi){
      const a=time*.45+k.phase;
      k.mesh.position.set(Math.cos(a)*k.rx,.32,-1.5+Math.sin(a)*k.rz);
      k.mesh.rotation.y=-a;
    }
    shrineLights.forEach(light=>{light.visible=distance(camera.position,SHRINE)<70;light.intensity=light.visible?32:0;});
    const revealing=game?.poolRevealAt!==null&&game?.poolRevealAt!==undefined;
    wetPaper.visible=!!(revealing&&time-game.poolRevealAt<8);
    ink.material.opacity=revealing?Math.max(0,Math.min(1,(time-game.poolRevealAt-.7)/2)):0;
    revealGlow.visible=wetPaper.visible;revealGlow.intensity=wetPaper.visible?Math.sin(Math.min(1,(time-game.poolRevealAt)/3)*Math.PI/2)*6:0;
    const age=game?.fuseFailedAt===null||game?.fuseFailedAt===undefined?99:time-game.fuseFailedAt;
    flash.visible=age>=0&&age<.7;flash.intensity=flash.visible?55*(1-age/.7):0;
    smoke.visible=age>=0&&age<10;
    puffs.forEach((p,i)=>{
      const rise=(age*.7+i*.36)%5;p.position.set(Math.sin(i)*rise*.25,rise,.1);p.scale.setScalar(.3+rise*.6);
      p.material.opacity=Math.max(0,1-age/10)*.45*(1-rise/5);
    });
    const flares=[game?.rescueFlare,...(game?.flares||[])];
    shows.forEach((show,i)=>{
      const flare=flares[i],burning=flare?.state==='burning';
      show.group.visible=burning;
      show.light.visible=burning;
      if(burning)show.update({elapsed:time,flare});
    });
    const signalAge=game?.rescueFlare?time-game.rescueFlare.burstAt:-1;
    rescueSignal.visible=signalAge>=0&&signalAge<12;
    rescueSignal.position.set(Math.sin(signalAge*.3)*2,32*Math.min(1,Math.max(0,signalAge/1.15))-Math.max(0,signalAge-1.15)*.7,0);
    rescueSignal.material.opacity=Math.min(1,Math.max(0,(12-signalAge)/2));
    devices.forEach(({root,ember},i)=>{
      const f=game?.flares[i];root.visible=!!f&&f.state!=='spent';
      if(!f)return;
      const p=f.state==='flying'?flarePosition(f,time):f;
      root.position.set(p.x,p.y,p.z);root.rotation.z=f.state==='flying'?time*8:0;
      ember.visible=f.state!=='flying';ember.scale.setScalar(.7+Math.sin(time*12)*.2);
    });
    finale.animate(time,game,camera);
  }
  return{animate,pool,friend,letter,workshopDoor,hutDoor,key,shows,guardianScroll,pondScroll,finale};
}
