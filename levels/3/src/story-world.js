import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFireworkShow } from '../../2/src/fireworks.js';
import { FEEDER_HUT, WORKSHOP_KEY, WORKSHOP, SHRINE, SHRINE_SCROLL, SHRINE_POOL, PAPER_SCROLL, POND_OUTLINE, POND_ROCKS, SHRINE_TORII, SHRINE_LANTERNS,
  FRIEND, FRIEND_NOTE, FRIEND_FLARES, HIDDEN_HOUSE, LIGHTHOUSE, SWITCH, heightAt, localPoint, distance } from './geography.js';
import { flarePosition, FLARE_IDS } from './story.js';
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
  const court=new THREE.Shape([[-21.5,-22.5],[21.5,-22.5],[21.5,12.5],[11.5,22.5],[-21.5,22.5]]
    .map(([x,z])=>new THREE.Vector2(x,-z)));
  mesh(shrine,new THREE.ExtrudeGeometry(court,{depth:.07,bevelEnabled:false}),stone,0,.025,0).rotation.x=-Math.PI/2;
  const inlay=materials.paving.clone();inlay.color.set(0x777e70);
  for(let x=-18;x<=18;x+=3)for(let z=-20;z<=20;z+=3){
    if(Math.hypot((x-1)/8,(z+10)/9.5)<1||x+z>30)continue;
    mesh(shrine,box,inlay,x,.083,z,2.94,.035,2.94);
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
  const pavilion=new THREE.Group();pavilion.name='shrine-pavilion';pavilion.position.set(-9,.12,8);
  pavilion.rotation.y=Math.PI/2;shrine.add(pavilion);
  for(const x of [-5.2,5.2])for(const z of [-3.2,3.2]){
    mesh(pavilion,box,stone,x,.15,z,.85,.3,.85);
    mesh(pavilion,cylinder,vermilion,x,2.6,z,.25,5.1,.25);
    mesh(pavilion,cylinder,brass,x,1.05,z,.28,.1,.28);
  }
  for(const z of [-3.2,3.2])mesh(pavilion,box,vermilion,0,4.75,z,11.3,.45,.35);
  for(const x of [-5.2,5.2])mesh(pavilion,box,vermilion,x,4.75,0,.35,.45,7.2);
  roofShape(pavilion,13.2,10,5);
  roofShape(pavilion,8.6,6.5,7);
  const statue=new THREE.Group();statue.name='shrine-statue';pavilion.add(statue);
  mesh(statue,cylinder,stone,0,.35,0,1.65,.7,1.65);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    mesh(statue,new THREE.SphereGeometry(1,12,8),stone,Math.cos(a)*1.12,.8,Math.sin(a)*1.12,.4,.26,.65).rotation.y=-a;
  }
  mesh(statue,new THREE.SphereGeometry(1,20,16),stone,0,1.5,0,1.05,1.1,.7);
  mesh(statue,new THREE.SphereGeometry(1,20,16),stone,0,2.6,0,.65,.9,.55);
  mesh(statue,new THREE.SphereGeometry(.45,20,16),stone,0,3.5,.12);
  for(const side of [-1,1]){
    beam(statue,[side*.65,2.5,.05],[side*.75,1.8,.6],.22,stone);
    beam(statue,[side*.75,1.8,.6],[side*.18,1.7,.7],.18,stone);
    mesh(statue,box,dark,side*.16,3.55,.53,.16,.035,.016).rotation.z=side*.09;
  }
  mesh(statue,new THREE.ConeGeometry(.6,.7,12),stone,0,4,0);
  const guardianScroll=rolledScroll('guardian-scroll',SHRINE_SCROLL,'THE MOONSTONE','GUARDIAN RECORD');
  const pondScroll=rolledScroll('pond-scroll',PAPER_SCROLL,'LUNAR WATER','THE HIDDEN WORD');
  mesh(statue,new THREE.PlaneGeometry(1.05,1.25),velvet,0,2.25,.72);
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI*2;
    mesh(statue,new THREE.SphereGeometry(.065,10,8),brass,Math.cos(a)*.5,3.06-.18*Math.max(0,Math.sin(a)),Math.sin(a)*.53);
  }
  mesh(pavilion,box,velvet,0,0,2.2,7,.035,1.5);
  for(const x of [-2.7,-2.35,-1.9,1.9,2.35,2.7])candle(pavilion,x,.005,2.2,.35+Math.abs(x)*.12);
  for(const x of [-1.25,0,1.25]){
    mesh(pavilion,new THREE.SphereGeometry(1,16,10),ivory,x,.3,2.2,.27,.12,.27);
    mesh(pavilion,new THREE.SphereGeometry(.12,12,8),ivory,x,.46,2.2);
  }
  for(let i=0;i<18;i++){
    const a=-4.5+i*.5,b=a+.5,ropeY=x=>4.35-.32*(1-(x/4.5)**2);
    beam(pavilion,[a,ropeY(a),2.9],[b,ropeY(b),2.9],.075,ivory);
  }
  for(const x of [-3.6,-2.4,-1.2,0,1.2,2.4,3.6]){
    for(let i=0;i<4;i++)mesh(pavilion,box,ivory,x+(i%2?.09:0),3.9-i*.15,2.94,.13,.25,.018).rotation.z=i%2?-.65:.65;
    if(x===0){
      mesh(pavilion,new THREE.SphereGeometry(.22,16,12),brass,0,3.45,3.02,1,.85,1);
      beam(pavilion,[0,3.3,3.02],[0,1.1,3.02],.035,ivory);
      mesh(pavilion,new THREE.SphereGeometry(.11,12,8),red,0,1.05,3.02);
    }
  }
  for(const p of SHRINE_LANTERNS)lantern(shrine,p.x-SHRINE.x,.1,p.z-SHRINE.z);
  const shrineLights=[[-3,14],[-3,2]].map(([x,z])=>{
    const light=new THREE.PointLight(0xffc080,0,20,2);light.position.set(SHRINE.x+x,shrine.position.y+2,SHRINE.z+z);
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
    for(const [i,text]of['Dear friend,','The Geisha is back.','I cannot go home.','May the kami guide us.'].entries())ctx.fillText(text,45,38+i*28);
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
    supply.visible=rescued;
    pickups.forEach((p,id)=>p.visible=!game?.pickedFlares.includes(id));
    workshopDoor.rotation.y=game?.workshopOpen?-Math.PI*.48:0;lock.visible=!game?.workshopOpen;
    friend.visible=rescued&&!game.noteRead&&distance(camera.position,LIGHTHOUSE)>45;
    friend.rotation.y=Math.atan2(camera.position.x-FRIEND.x,camera.position.z-FRIEND.z);
    arm.rotation.z=-.2+Math.sin(time*4)*.3;
    rim.visible=friend.visible;rim.intensity=friend.visible?7:0;
    pool.visible=distance(camera.position,SHRINE_POOL)<90&&camera.position.y>pool.position.y;
    pool.material.uniforms.time.value=time*.16;pool.material.uniforms.eye.value.copy(camera.position);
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
