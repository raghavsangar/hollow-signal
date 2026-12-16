import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFireworkShow } from '../../2/src/fireworks.js';
import { WORKSHOP, WORKSHOP_FUSE, WORKSHOP_FLARES, HIDDEN_HOUSE, HOLY_WATER, PRIEST_NOTE, GARGOYLES,
  MOON_YAW, MOONSTONE_POINT, CAGE, CAGE_ROPE, CAGE_POSTS, FIRE, GRID_GATE, LIGHTHOUSE, CELEBRATION_SITES,
  heightAt, walkHeightAt, distance, clamp } from './geography.js';
import { LANTERN_HEIGHT, LANTERN_STAIR, LANTERN_DECK, LANTERN_LENS, LANTERN_WHEEL } from './tower.js';
import { celebrationFlares, rescueSignalOn } from './story.js';
import { darkBarrierActive, lanternReady, tenderPosition } from './finale.js';
import { mesh, canvasTexture, signTexture } from './visuals.js';

export function buildFinaleWorld(scene,materials,metal,glowMap,lensMaterial){
  const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,16),sphere=new THREE.SphereGeometry(1,16,12);
  const wood=materials.wood,stone=materials.stone,rock=materials.rock;
  const brass=new THREE.MeshStandardMaterial({color:0xb2985e,metalness:.7,roughness:.4});
  const ivory=new THREE.MeshStandardMaterial({color:0xe6dcc0,roughness:.8});
  const red=new THREE.MeshStandardMaterial({color:0x8c342d,roughness:.8});
  const cord=new THREE.MeshStandardMaterial({color:0x8b795a,roughness:1});
  const dark=new THREE.MeshStandardMaterial({color:0x1b2527,roughness:.65});
  const glow=new THREE.MeshBasicMaterial({color:0xa7dded});
  const jewel=new THREE.MeshStandardMaterial({map:rock.map,color:0xb6d7dc,emissive:0x739eb2,emissiveIntensity:1.6,
    metalness:.3,roughness:.32,flatShading:true});
  function group(name,p,y=heightAt(p.x,p.z)){
    const root=new THREE.Group();root.name=name;root.position.set(p.x,y,p.z);scene.add(root);return root;
  }
  function beam(root,a,b,r=.04,material=metal){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),v=end.clone().sub(start),mid=start.add(end).multiplyScalar(.5);
    const obj=mesh(root,cylinder,material,mid.x,mid.y,mid.z,r,v.length(),r);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return obj;
  }
  function sign(root,text,sub,x,y,z,w,h,rotation=0){
    const obj=mesh(root,new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({
      map:signTexture(text,sub,'#293b3a','#d7c79d',w/h),roughness:.85}),x,y,z);
    obj.rotation.y=rotation;obj.castShadow=false;return obj;
  }
  function batch(root){
    root.updateWorldMatrix(true,true);
    const batches=new Map(),inverse=root.matrixWorld.clone().invert();
    root.traverse(o=>{
      if(!o.isMesh||o.userData.dynamic)return;
      if(!batches.has(o.material))batches.set(o.material,{geometries:[],objects:[]});
      const b=batches.get(o.material),g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      b.geometries.push(g.applyMatrix4(inverse.clone().multiply(o.matrixWorld)));b.objects.push(o);
    });
    for(const [material,b]of batches){
      const geometry=mergeGeometries(b.geometries);b.geometries.forEach(g=>g.dispose());
      if(geometry){mesh(root,geometry,material,0,0,0);b.objects.forEach(o=>o.removeFromParent());}
    }
  }
  function preserve(root){root.traverse(o=>{o.userData.dynamic=true;});}
  function halo(root,color,size,x=0,y=0,z=0){
    const obj=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity:.5,
      depthWrite:false,blending:THREE.AdditiveBlending}));
    obj.position.set(x,y,z);obj.scale.setScalar(size);root.add(obj);return obj;
  }

  const tender=group('mio-tender',tenderPosition(0),0);
  const hull=new THREE.MeshBasicMaterial({color:0x57858a}),trim=new THREE.MeshBasicMaterial({color:0xdfc286});
  mesh(tender,box,hull,0,.36,0,2.25,.64,5.3);
  for(const side of [-1,1]){
    beam(tender,[side*1.15,.72,2.65],[side*1.15,.72,-2.65],.09,trim);
    beam(tender,[side*1.15,.72,-2.65],[0,1.07,-4.25],.09,trim);
    mesh(tender,box,hull,side*.57,.48,-3.43,.12,.73,2).rotation.y=side*.63;
  }
  for(const z of [-1.6,0,1.6])mesh(tender,box,trim,0,.75,z,2.24,.13,.38);
  mesh(tender,cylinder,hull,0,2.3,0,.065,3.2,.065);
  mesh(tender,cylinder,trim,0,4,0,.29,.55,.29);
  mesh(tender,new THREE.ConeGeometry(.45,.32,8),hull,0,4.44,0);
  const child=group('mio',tenderPosition(0),0);
  mesh(child,new THREE.CylinderGeometry(.19,.38,.85,12),glow,0,.43,0);
  mesh(child,sphere,dark,0,1.05,0,.22,.26,.23);
  const mother=group('waiting-at-stream-landing',tenderPosition(1),0);
  mesh(mother,new THREE.CylinderGeometry(.28,.55,1.55,14),hull,0,.79,0);
  mesh(mother,sphere,glow,0,1.76,0,.19,.24,.2);
  mesh(mother,sphere,dark,0,1.85,-.06,.22,.24,.19);
  mesh(mother,sphere,dark,0,2.08,-.12,.15,.14,.16);
  for(const side of [-1,1])beam(mother,[side*.21,1.4,0],[side*.35,.95,.47],.11,hull);
  halo(mother,0xffdc96,4,0,1,0);
  batch(tender);
  const lamp=halo(tender,0xffba50,13,0,4,0);
  lamp.material.fog=false;lamp.material.color.multiplyScalar(3);
  const reflection=halo(tender,0xffb353,1,0,.15,1);
  reflection.scale.set(3,5,1);
  const start=tenderPosition(0),end=tenderPosition(1);
  const unanswered=lamp.clone();
  unanswered.name='unanswered-signal';
  unanswered.position.set(start.x,start.y,start.z);
  scene.add(unanswered);
  tender.rotation.y=Math.atan2(start.x-end.x,start.z-end.z);
  mother.rotation.y=tender.rotation.y;
  mother.position.set(end.x-6,.78,end.z-6);

  const fuse=group('replacement-feeder-fuse',WORKSHOP_FUSE,heightAt(WORKSHOP.x,WORKSHOP.z)+.91);
  mesh(fuse,cylinder,ivory,0,0,0,.065,.37,.065).rotation.z=Math.PI/2;
  for(const x of [-.22,.22])mesh(fuse,cylinder,brass,x,0,0,.07,.08,.07).rotation.z=Math.PI/2;
  mesh(fuse,box,dark,0,.064,0,.13,.012,.06);batch(fuse);
  const supplies=group('workshop-flare-case',WORKSHOP_FLARES,heightAt(WORKSHOP.x,WORKSHOP.z));supplies.rotation.y=WORKSHOP.turn*Math.PI/2;
  mesh(supplies,box,metal,0,.44,0,1.1,.88,1.3);
  mesh(supplies,box,ivory,0,.893,0,.99,.025,1.17);
  sign(supplies,'SIGNAL / 3','EMERGENCY RESERVE',0,.59,.661,.98,.32);
  const shopFlares=[2,3,4].map((id,i)=>{
    const root=new THREE.Group();root.name=`workshop-flare-${id}`;root.position.set((i-1)*.3,1.15,0);supplies.add(root);
    mesh(root,cylinder,red,0,0,0,.075,.46,.075);
    mesh(root,cylinder,ivory,0,-.04,0,.077,.17,.077);
    mesh(root,cylinder,metal,0,.25,0,.08,.045,.08);
    if(id===4)mesh(root,new THREE.TorusGeometry(.09,.015,8,16),brass,0,.14,0).rotation.x=Math.PI/2;
    batch(root);preserve(root);return root;
  });
  batch(supplies);

  const priest=group('priest-house-shrine',HIDDEN_HOUSE);priest.rotation.y=HIDDEN_HOUSE.turn*Math.PI/2;
  const matting=new THREE.MeshStandardMaterial({roughness:1,map:canvasTexture(256,(ctx,s)=>{
    ctx.fillStyle='#85856a';ctx.fillRect(0,0,s,s);ctx.strokeStyle='#b9b08a55';ctx.lineWidth=1;
    for(let i=0;i<s;i+=4){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(s,i);ctx.stroke();}
    ctx.strokeStyle='#384e45';ctx.lineWidth=18;ctx.strokeRect(4,4,s-8,s-8);
  })});
  mesh(priest,box,matting,0,.184,2.3,5.5,.025,3.8);
  const back=-HIDDEN_HOUSE.d/2+.3;
  mesh(priest,box,wood,-1,1.42,back+.23,3.4,.15,.65);
  for(const x of [-2,-1,0]){
    mesh(priest,box,wood,x,2.03,back+.17,.78,1.1,.4);
    mesh(priest,new THREE.ConeGeometry(.68,.4,4),wood,x,2.76,back+.17).rotation.y=Math.PI/4;
    mesh(priest,box,ivory,x,2.05,back+.39,.34,.65,.025);
    for(const y of [1.84,2,2.17])mesh(priest,box,red,x,y,back+.41,.16,.035,.01);
    mesh(priest,cylinder,ivory,x,1.65,back+.48,.075,.24,.075);
  }
  for(let i=0;i<8;i++){
    const x=-2.6+i*.45;
    beam(priest,[x,2.9,back+.45],[x+.45,2.9,back+.45],.03,cord);
    if(i%2===0)for(let j=0;j<3;j++)
      mesh(priest,box,ivory,x+.15+(j%2?.06:0),2.72-j*.12,back+.48,.1,.2,.015).rotation.z=j%2?-.6:.6;
  }
  for(const x of [-HIDDEN_HOUSE.w/2+.3,HIDDEN_HOUSE.w/2-.3]){
    const prayer=sign(priest,'KEEP THE LIGHT','KEEP THE SEAL',x,2.15,1.5,.55,1.5,x<0?Math.PI/2:-Math.PI/2);
    prayer.material.map.anisotropy=4;
  }
  batch(priest);
  const water=group('priest-holy-water',HOLY_WATER,heightAt(HIDDEN_HOUSE.x,HIDDEN_HOUSE.z)+.83);
  const porcelain=new THREE.MeshStandardMaterial({color:0xc2ded9,roughness:.25,metalness:.1});
  mesh(water,new THREE.CylinderGeometry(.13,.16,.28,20),porcelain,0,.15,0);
  mesh(water,new THREE.CylinderGeometry(.065,.13,.12,20),porcelain,0,.35,0);
  mesh(water,cylinder,porcelain,0,.45,0,.065,.12,.065);
  mesh(water,cylinder,wood,0,.525,0,.07,.055,.07);
  mesh(water,box,ivory,0,.2,.155,.14,.15,.014);
  mesh(water,box,red,0,.48,.074,.04,.18,.018);batch(water);
  const priestNote=group('priest-gargoyle-note',PRIEST_NOTE,heightAt(HIDDEN_HOUSE.x,HIDDEN_HOUSE.z)+.85);
  sign(priestNote,'THE THREE WATCHERS','SHOW THEM THE MOON',0,0,0,.48,.64).rotation.x=-Math.PI/2;
  mesh(priestNote,box,red,.14,.012,-.2,.09,.014,.1);batch(priestNote);

  const guardians=GARGOYLES.map(p=>{
    const root=group(`marine-gargoyle-${p.id}`,p);
    mesh(root,cylinder,stone,0,.13,0,1.1,.26,1.1);
    mesh(root,new THREE.CylinderGeometry(.8,1,.65,12),stone,0,.58,0);
    mesh(root,cylinder,stone,0,.99,0,1.05,.17,1.05);
    mesh(root,new THREE.TorusGeometry(1.01,.04,8,48),brass,0,1.09,0).rotation.x=Math.PI/2;
    for(let i=0;i<12;i++){
      const a=MOON_YAW+i*Math.PI/6;
      const notch=mesh(root,box,brass,Math.sin(a)*.94,1.09,Math.cos(a)*.94,.04,.015,.1);notch.rotation.y=a;
    }
    sign(root,'CIVIC GUARDIAN',p.name,0,.62,.94,1.15,.28);
    const turn=new THREE.Group();turn.name=`gargoyle-facing-${p.id}`;turn.position.y=1.1;root.add(turn);
    for(const side of [-1,1]){
      mesh(turn,sphere,rock,side*.44,.2,.52,.36,.19,.55);
      mesh(turn,sphere,rock,side*.5,.67,.02,.4,.59,.38);
      for(let j=0;j<3;j++)mesh(turn,new THREE.ConeGeometry(.065,.26,8),stone,side*.44+(j-1)*.15,.19,1.02).rotation.x=Math.PI/2;
      beam(turn,[side*.6,1.8,-.25],[side*1.6,2.4,-.7],.13,rock);
      const positions=[side*.5,1.65,-.3,side*1.65,2.45,-.72,side*1.38,.95,-.65,
        side*.5,1.65,-.3,side*1.38,.95,-.65,side*.76,.65,-.3];
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,1,1,0,0,0,1,0,0,1],2));geometry.computeVertexNormals();
      const wingMaterial=rock.clone();wingMaterial.side=THREE.DoubleSide;mesh(turn,geometry,wingMaterial,0,0,0);
      for(let j=0;j<3;j++)beam(turn,[side*.55,1.7,-.31],[side*(.8+j*.27),.7+j*.14,-.38-j*.11],.055,stone);
      mesh(turn,new THREE.ConeGeometry(.18,.65,8),rock,side*.35,2.4,.16).rotation.z=side*-.24;
    }
    mesh(turn,sphere,rock,0,1.13,0,.7,.86,.54);
    mesh(turn,sphere,rock,0,1.96,.29,.58,.49,.5);
    mesh(turn,sphere,stone,0,1.78,.74,.4,.23,.39);
    mesh(turn,box,dark,0,1.68,1.02,.58,.06,.04);
    for(const side of [-1,1]){
      mesh(turn,box,rock,side*.27,2.1,.68,.34,.12,.15).rotation.z=side*-.2;
      mesh(turn,sphere,dark,side*.24,1.99,.74,.11,.08,.04);
    }
    batch(turn);preserve(turn);batch(root);
    const eyes=[-1,1].map(side=>mesh(turn,sphere,glow,side*.24,1.99,.782,.065,.04,.013));
    return{root,turn,eyes};
  });
  const altar=group('lighthouse-moonstone-plinth',MOONSTONE_POINT);
  mesh(altar,cylinder,stone,0,.12,0,.8,.24,.8);
  mesh(altar,new THREE.CylinderGeometry(.56,.72,.44,8),stone,0,.46,0);
  for(const side of [-1,1])mesh(altar,new THREE.TorusGeometry(.36,.025,8,32),brass,0,.69+side*.015,0).rotation.x=Math.PI/2;
  batch(altar);
  const moonstone=mesh(altar,new THREE.IcosahedronGeometry(.42,0),jewel,0,1.1,0,1,1.1,1);
  moonstone.name='revealed-moonstone';const moonHalo=halo(altar,0x93d2eb,2.1,0,1.1,0);

  const cageRoot=group('clearing-cage-frame',CAGE,heightAt(FIRE.x,FIRE.z));
  for(const p of CAGE_POSTS){
    mesh(cageRoot,box,wood,p.x-CAGE.x,5.2,p.z-CAGE.z,.43,10.4,.43);
    for(const y of [.4,6.1,10])mesh(cageRoot,box,metal,p.x-CAGE.x,y,p.z-CAGE.z,.46,.13,.46);
  }
  for(const z of [-3,3])mesh(cageRoot,box,wood,0,10.3,z,6.6,.38,.38);
  for(const x of [-3,0,3])mesh(cageRoot,box,wood,x,10.3,0,.38,.38,6.6);
  mesh(cageRoot,new THREE.TorusGeometry(.3,.06,8,24),metal,0,10.15,0);
  const winch={x:CAGE_ROPE.x-CAGE.x-1.6,z:CAGE_ROPE.z-CAGE.z-.3};
  mesh(cageRoot,box,wood,winch.x,.42,winch.z,1.2,.84,1.4);
  for(const x of [-.47,.47])mesh(cageRoot,box,wood,winch.x+x,1.2,winch.z,.13,.8,.2);
  mesh(cageRoot,cylinder,metal,winch.x,1.5,winch.z,.23,.95,.23).rotation.z=Math.PI/2;
  mesh(cageRoot,new THREE.TorusGeometry(.38,.035,8,24),brass,winch.x+.57,1.5,winch.z).rotation.y=Math.PI/2;
  sign(cageRoot,'LIFTING CAGE','RAISE / SIGNAL / CUT',winch.x,.5,winch.z+.72,1.13,.45);
  beam(cageRoot,[winch.x,1.5,winch.z],[-3,10.4,3],.038,cord);
  beam(cageRoot,[-3,10.4,3],[0,10.4,0],.038,cord);batch(cageRoot);
  const cage=new THREE.Group();cage.name='geisha-drop-cage';cageRoot.add(cage);
  for(const side of [-1,1]){
    for(const y of [.18,1.1,3.5,4.6]){
      beam(cage,[-2.6,y,side*2.6],[2.6,y,side*2.6],.065);
      beam(cage,[side*2.6,y,-2.6],[side*2.6,y,2.6],.065);
    }
    for(let x=-2.6;x<=2.61;x+=.65){
      beam(cage,[x,.18,side*2.6],[x,4.6,side*2.6],.045);
      beam(cage,[side*2.6,.18,x],[side*2.6,4.6,x],.045);
      if(side===1)beam(cage,[-2.6,4.6,x],[2.6,4.6,x],.045);
    }
  }
  batch(cage);
  const suspension=beam(cageRoot,[0,10.3,0],[0,10,0],.04,cord);suspension.name='cage-suspension-rope';
  const baitRing=mesh(cageRoot,new THREE.RingGeometry(.5,.57,32),brass,0,.075,0);baitRing.rotation.x=-Math.PI/2;

  const barrier=group('feeder-dark-magic',GRID_GATE,walkHeightAt(GRID_GATE.x,GRID_GATE.z));
  const fumes=Array.from({length:28},(_,i)=>{
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:i<22?0x05080a:0x322c40,
      transparent:true,depthWrite:false,opacity:.65,rotation:i*.7}));
    barrier.add(sprite);return sprite;
  });
  const seal=mesh(barrier,new THREE.TorusGeometry(1.18,.06,8,40),dark,0,1.8,0);
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    beam(barrier,[Math.sin(a)*1.18,1.8+Math.cos(a)*1.18,.01],
      [Math.sin(a+2.7)*1.18,1.8+Math.cos(a+2.7)*1.18,.01],.025,dark);
  }
  const ashGeo=new THREE.BufferGeometry(),ashPositions=new Float32Array(90*3);
  ashGeo.setAttribute('position',new THREE.BufferAttribute(ashPositions,3));
  const ash=new THREE.Points(ashGeo,new THREE.PointsMaterial({map:glowMap,color:0xf5a567,size:.16,
    transparent:true,opacity:1,depthWrite:false,blending:THREE.AdditiveBlending}));
  ash.name='banishment-ash';scene.add(ash);

  const towerFloor=heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z),lantern=group('main-lighthouse-room',LIGHTHOUSE,towerFloor);
  const f=LANTERN_STAIR,length=f.b.z-f.a.z;
  const stairRoot=new THREE.Group();stairRoot.name='upper-lantern-stairs';lantern.add(stairRoot);
  for(let i=0;i<48;i++)mesh(stairRoot,box,materials.concrete,10,f.y0+.17+(i+1)/48*6-.125,
    f.a.z+(i+.5)/48*length,f.width,.25,length/48+.012);
  mesh(stairRoot,box,materials.concrete,10,40.04,-10.35,2.8,.26,1.7);
  for(const side of [-1,1]){
    for(const h of [-.1,1.15])beam(stairRoot,[10+side*1.33,f.y0+h,f.a.z],[10+side*1.33,f.y1+h,f.b.z],h<0?.12:.045);
    for(let i=0;i<=12;i++){
      const t=i/12,y=f.y0+t*6,z=f.a.z+t*length;
      beam(stairRoot,[10+side*1.33,y+.17,z],[10+side*1.33,y+1.15,z],.035);
    }
  }
  for(const p of LANTERN_DECK)mesh(lantern,box,materials.concrete,p.x,LANTERN_HEIGHT+.04,p.z,p.w,.26,p.d);
  for(const z of [9.45,6.55]){
    beam(lantern,[z<7?7:-1.85,LANTERN_HEIGHT+1.2,z],[11.3,LANTERN_HEIGHT+1.2,z],.04);
    for(let x=-1.85;x<=11.3;x+=1.3){
      if(z<7&&x<7)continue;
      beam(lantern,[x,LANTERN_HEIGHT+.17,z],[x,LANTERN_HEIGHT+1.2,z],.035);
    }
  }
  const glass=new THREE.MeshStandardMaterial({color:0x728a8a,transparent:true,opacity:.11,
    metalness:.1,roughness:.12,depthWrite:false,side:THREE.DoubleSide});
  const white=materials.plaster.clone();white.color.set(0xd0c2a3);
  for(const side of [-1,1]){
    mesh(lantern,box,white,side*6,LANTERN_HEIGHT+.6,0,.25,1.2,12);
    mesh(lantern,box,glass,side*6,LANTERN_HEIGHT+2.5,0,.04,2.6,12);
    for(const z of [-6,-3,0,3,6])mesh(lantern,box,brass,side*6,LANTERN_HEIGHT+2,z,.12,4,.12);
  }
  mesh(lantern,box,white,0,LANTERN_HEIGHT+.6,-6,12,1.2,.25);
  mesh(lantern,box,glass,0,LANTERN_HEIGHT+2.5,-6,12,2.6,.04);
  for(const x of [-6,-3,0,3,6])mesh(lantern,box,brass,x,LANTERN_HEIGHT+2,-6,.12,4,.12);
  for(const side of [-1,1]){
    mesh(lantern,box,white,side*3.6,LANTERN_HEIGHT+.6,6,4.8,1.2,.25);
    mesh(lantern,box,glass,side*3.6,LANTERN_HEIGHT+2.5,6,4.8,2.6,.04);
    for(const x of [side*1.2,side*3.6])mesh(lantern,box,brass,x,LANTERN_HEIGHT+2,6,.12,4,.12);
  }
  mesh(lantern,box,wood,0,LANTERN_HEIGHT+3.45,6,2.4,1.1,.23);
  sign(lantern,'MAIN LANTERN','LUNAR ALIGNMENT / KEEP SEALED',0,LANTERN_HEIGHT+3.45,6.14,2.25,.62);
  const roof=materials.roof.clone();roof.color.set(0x536d6b);
  mesh(lantern,new THREE.ConeGeometry(9.4,2.4,4),roof,0,LANTERN_HEIGHT+5.25,0).rotation.y=Math.PI/4;
  mesh(lantern,cylinder,brass,0,LANTERN_HEIGHT+6.6,0,.15,.8,.15);
  mesh(lantern,sphere,brass,0,LANTERN_HEIGHT+7.05,0,.24,.24,.24);
  for(const side of [-1,1]){
    beam(lantern,[-6.3,LANTERN_HEIGHT+4,side*6.3],[6.3,LANTERN_HEIGHT+4,side*6.3],.12,brass);
    beam(lantern,[side*6.3,LANTERN_HEIGHT+4,-6.3],[side*6.3,LANTERN_HEIGHT+4,6.3],.12,brass);
  }
  const door=new THREE.Group();door.name='upper-lantern-door';door.position.set(-1.2,LANTERN_HEIGHT,6);lantern.add(door);
  mesh(door,box,wood,1.2,1.48,0,2.4,2.95,.16);
  mesh(door,box,brass,2.08,1.35,.12,.13,.22,.1);batch(door);preserve(door);
  const access=new THREE.Group();access.name='lantern-access-gate';access.position.set(8.7,40,-10.5);lantern.add(access);
  for(let x=0;x<=2.6;x+=.325)beam(access,[x,.2,0],[x,2.8,0],.045);
  for(const y of [.2,1.4,2.8])beam(access,[0,y,0],[2.6,y,0],.065);
  sign(access,'LANTERN ACCESS','MAINTENANCE LOCK',1.3,2,-.06,2.25,.55,Math.PI);
  batch(access);preserve(access);
  const lock=mesh(lantern,box,red.clone(),11.38,41.45,-10.57,.18,.25,.12);lock.name='lantern-lock';preserve(lock);
  mesh(lantern,cylinder,metal,0,LANTERN_HEIGHT+.55,0,.65,.8,.65);
  mesh(lantern,cylinder,brass,0,LANTERN_HEIGHT+1.15,0,.85,.25,.85);
  mesh(lantern,new THREE.TorusGeometry(.72,.08,8,32),metal,0,LANTERN_HEIGHT+1.34,0).rotation.x=Math.PI/2;
  const wheelPos={x:LANTERN_WHEEL.x-LIGHTHOUSE.x,z:LANTERN_WHEEL.z-LIGHTHOUSE.z};
  mesh(lantern,box,wood,wheelPos.x,LANTERN_HEIGHT+.6,wheelPos.z,.85,1.2,.7);
  const wheel=new THREE.Group();wheel.name='lighthouse-lens-wheel';wheel.position.set(wheelPos.x,LANTERN_HEIGHT+1.45,wheelPos.z+.15);lantern.add(wheel);
  mesh(wheel,new THREE.TorusGeometry(.42,.035,8,32),brass,0,0,0);
  for(const a of [0,Math.PI/3,Math.PI*2/3])beam(wheel,[-Math.cos(a)*.42,-Math.sin(a)*.42,0],[Math.cos(a)*.42,Math.sin(a)*.42,0],.025,brass);
  batch(wheel);preserve(wheel);
  sign(lantern,'BEARING / ELEVATION','A-D / W-S   SHIFT: FINE',wheelPos.x,LANTERN_HEIGHT+.93,wheelPos.z+.36,1.1,.38);
  const lampMaterial=new THREE.MeshStandardMaterial({color:0xd9c699,emissive:0xffd18c,emissiveIntensity:0});
  for(const x of [-4.6,4.6]){
    mesh(lantern,new THREE.CylinderGeometry(.12,.34,.35,16,1,true),metal,x,LANTERN_HEIGHT+3.1,-3.5);
    mesh(lantern,sphere,lampMaterial,x,LANTERN_HEIGHT+2.95,-3.5,.1,.1,.1);
  }
  batch(stairRoot);preserve(stairRoot);batch(lantern);
  const lens=new THREE.Group();lens.name='rotating-fresnel-lens';lens.position.set(0,LANTERN_LENS.y,0);lantern.add(lens);
  for(const x of [-.85,.85])beam(lens,[x,-.85,0],[x,.9,0],.055,brass);
  mesh(lens,new THREE.CylinderGeometry(.8,.8,.4,40),lensMaterial,0,0,0).rotation.x=Math.PI/2;
  for(const r of [.22,.38,.54,.7,.83])mesh(lens,new THREE.TorusGeometry(r,.025,8,48),brass,0,0,.23);
  for(const y of [-.95,.95])beam(lens,[-.85,y,0],[.85,y,0],.06,brass);
  const installedStone=mesh(lens,new THREE.IcosahedronGeometry(.42,0),jewel,0,0,.9);installedStone.name='moonstone-in-lens';
  preserve(installedStone);batch(lens);
  const roomLight=new THREE.PointLight(0xffda9b,0,16,1.8);
  roomLight.position.set(LIGHTHOUSE.x,towerFloor+LANTERN_HEIGHT+3.1,LIGHTHOUSE.z);roomLight.visible=false;scene.add(roomLight);
  const celebrationShows=CELEBRATION_SITES.map((_,i)=>{
    const show=createFireworkShow(scene,glowMap);show.group.name=`shore-celebration-${i}`;show.group.scale.setScalar(2.2);return show;
  });
  function animate(time,game,camera){
    unanswered.visible=!!game?.celebrating&&!game.broughtHome&&rescueSignalOn(time-game.celebrationAt);
    if(unanswered.visible)lamp.material.opacity=1;
    tender.visible=child.visible=!!game?.moonstonePlaced&&(!game.banished||game.broughtHome);
    mother.visible=!!game?.broughtHome;
    if(tender.visible){
      const p=tenderPosition(game.crossing);
      tender.position.set(p.x,.08*Math.sin(time*2),p.z);
      const reunion=game.broughtHome?clamp((time-game.banishedAt)/3,0,1):0;
      child.position.set(p.x+1-reunion*6.6,.79+Math.abs(Math.sin(reunion*18))*.12,p.z+1-reunion*6.6);
      const steady=game.lampReplies===2||game.broughtHome;
      lamp.material.opacity=game.broughtHome?1-reunion:steady||rescueSignalOn(time)?1:.14;
      reflection.material.opacity=lamp.material.opacity*(.44+.09*Math.sin(time*3));
    }
    fuse.visible=!!game?.rescued&&!game.fuseFound;
    shopFlares.forEach((root,i)=>root.visible=!!game?.rescued&&!game.pickedFlares.includes(i+2));
    water.visible=!!game?.rescued&&!game.holyWaterFound;
    for(const [i,g]of guardians.entries()){
      const turn=game?.gargoyleTurns[i]??GARGOYLES[i].initialTurn,target=MOON_YAW+turn*Math.PI/6;
      const delta=Math.atan2(Math.sin(target-g.turn.rotation.y),Math.cos(target-g.turn.rotation.y));
      g.turn.rotation.y+=delta*.16;g.eyes.forEach(eye=>eye.visible=!!game?.priestNoteRead&&turn===0);
    }
    moonstone.visible=moonHalo.visible=!!game?.gargoylesSolved&&!game.hasMoonstone;
    moonstone.rotation.y=time*.3;moonHalo.material.opacity=.4+Math.sin(time*2)*.12;
    cage.visible=!!game?.cageArmed;
    const captured=!!game?.ghostTrapped,fall=captured?Math.max(0,time-game.capturedAt):0;
    cage.position.y=captured?Math.max(.05,5.4-fall*12):5.4*clamp((time-(game?.cageRaisedAt??time))/1.4,0,1);
    if(captured&&fall>.45)cage.rotation.z=Math.sin(fall*24)*Math.exp(-(fall-.45)*6)*.012;
    else cage.rotation.z=0;
    suspension.visible=!!game?.cageArmed&&!captured;baitRing.visible=!!game?.cageArmed;
    suspension.position.y=(10.3+cage.position.y+4.6)/2;suspension.scale.y=10.3-cage.position.y-4.6;
    const cleanse=game?.cleansedAt!=null?time-game.cleansedAt:99;
    barrier.visible=!!game&&(darkBarrierActive(game)||cleanse<2)&&distance(camera.position,GRID_GATE)<190;
    seal.rotation.z=time*.1;
    fumes.forEach((s,i)=>{
      const age=(time*(.21+i%3*.03)+i/28)%1;
      s.position.set(Math.sin(i*2.3+age)*2.1,.2+age*5,Math.cos(i*1.7)*.8);
      s.scale.set(1.4+age*1.7,1.9+age*2.1,1);
      s.material.opacity=Math.sin(age*Math.PI)*.8*(game?.barrierCleared?clamp(1-cleanse/2,0,1):1);
    });
    const burn=game?.banished?time-game.banishedAt:-1;
    ash.visible=burn>=0&&burn<7&&!game.broughtHome;
    if(ash.visible){
      ash.position.set(game.enemy.x,walkHeightAt(game.enemy.x,game.enemy.z),game.enemy.z);
      for(let i=0;i<90;i++){
        const a=i*2.4,r=.2+(i%13)/13+burn*.19;
        ashPositions[i*3]=Math.sin(a+burn*.2)*r;ashPositions[i*3+1]=.5+i%19*.2+burn*.55;
        ashPositions[i*3+2]=Math.cos(a+burn*.2)*r;
      }
      ashGeo.attributes.position.needsUpdate=true;ash.material.opacity=clamp(1-burn/7,0,1);
    }
    access.rotation.y=game?.lanternOpen?-Math.PI/2:0;door.rotation.y=game?.lanternOpen?Math.PI/2:0;
    lock.visible=!game?.lanternOpen;lock.material.color.set(game&&lanternReady(game)?0x699c7e:0x8c342d);
    lens.rotation.set(game?.moonstonePlaced?-(game.lensPitch||0):0,game?.moonstonePlaced?game.lensYaw:time*.12,0,'YXZ');
    installedStone.visible=!!game?.moonstonePlaced;wheel.rotation.z=-(game?.lensYaw||0)*4;
    lampMaterial.emissiveIntensity=game?.power?2:0;
    roomLight.visible=!!game?.power&&roomLight.position.distanceTo(camera.position)<24;
    roomLight.intensity=roomLight.visible?40:0;
    const flares=celebrationFlares(game);
    celebrationShows.forEach((show,i)=>{
      const flare=flares.find(f=>f.id===`celebration-${i}`);
      show.update(flare?{elapsed:time,flare}:null);show.light.visible=!!flare;
    });
  }
  return{animate,fuse,shopFlares,water,priestNote,guardians,moonstone,cage,barrier,lantern,lens,access,door,installedStone,celebrationShows,ash};
}
