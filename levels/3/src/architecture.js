import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BUILDINGS, KEEPER, LIGHTHOUSE, BINOCULAR_PICKUP, WORKSHOP, GRID, SHRINE, FIRE, ROADS,
  FOREST_PATH, GRID_ROAD, PROMENADE, shorePoint, heightAt, randomGenerator } from './geography.js';
import { TOWER_FLIGHTS, TOWER_LANDINGS, TOWER_DECK, ROOM_WALLS, ROOM_DOOR, LANTERN_LENS } from './tower.js';
import { mesh, instances, canvasTexture, signTexture } from './visuals.js';

export function buildArchitecture(scene,data,materials,metal,warmWindows,whitePaint) {
  const box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,10);
  const furnitureGroups=new Map(),houseGroups=[],signs=new Map(),candles=[],candleLights=[],homeLights=[],candleSites=[],homeSites=[],homeMirrors=[];
  const groundCandle=new THREE.PointLight(0xffbd7b,0,11,1.7);groundCandle.visible=false;scene.add(groundCandle);candleLights.push(groundCandle);
  const groundHome=new THREE.PointLight(0xffdda6,0,18,1.7);groundHome.visible=false;scene.add(groundHome);homeLights.push(groundHome);
  const wallMaterials=[0xcda287,0xe0cfab,0x95aaa2,0xc49f93,0xe5ddc5,0x98a7b1,0xa6af90,0xa9725c].map(color=>{
    const material=whitePaint.clone();material.color.set(color);return material;
  });
  const timber=materials.wood.clone();timber.color.set(0x765442);
  const siding=timber.clone();
  siding.map=canvasTexture(512,(ctx,s)=>{
    const rand=randomGenerator(872);
    for(let x=0;x<s;x+=32){
      ctx.fillStyle=`hsl(33 16% ${47+rand()*17}%)`;ctx.fillRect(x,0,32,s);
      for(let j=0;j<110;j++){
        ctx.fillStyle=j%3?'#21150822':'#fff8de25';ctx.fillRect(x+rand()*30,rand()*s,1,rand()*130);
      }
      ctx.fillStyle='#241c17';ctx.fillRect(x,0,3,s);ctx.fillStyle='#dbcbaf';ctx.fillRect(x+3,0,1,s);
    }
  });
  siding.map.wrapS=siding.map.wrapT=THREE.RepeatWrapping;
  const awnings=['#8c4840','#486a6d','#a0864f'].map(color=>new THREE.MeshStandardMaterial({
    map:canvasTexture(256,(ctx,s)=>{ctx.fillStyle='#cec5a8';ctx.fillRect(0,0,s,s);
      ctx.fillStyle=color;for(let x=0;x<s;x+=64)ctx.fillRect(x,0,32,s);}),roughness:1}));
  const slate=materials.roof.clone();slate.color.set(0x55636a);
  const trim=new THREE.MeshStandardMaterial({map:materials.concrete.map,color:0xb6b8ad,roughness:.82});
  const bedcloth=new THREE.MeshStandardMaterial({map:canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#73796b';ctx.fillRect(0,0,s,s);ctx.strokeStyle='#b8b19866';ctx.lineWidth=3;
    for(let i=0;i<s;i+=24){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,s);ctx.moveTo(0,i);ctx.lineTo(s,i);ctx.stroke();}
  }),roughness:1});
  const fabric=[0x90725f,0x597c86,0x79845b,0x875660].map(color=>{
    const material=bedcloth.clone();material.color.set(color);return material;
  });
  const paperMaterial=new THREE.MeshStandardMaterial({color:0xd9ccb1,roughness:1});
  const ceramic=new THREE.MeshStandardMaterial({color:0xc2bca7,roughness:.35});
  const black=new THREE.MeshStandardMaterial({color:0x172020,roughness:.55});
  const pane=new THREE.PlaneGeometry(1,1);
  const windowGlass=new THREE.MeshStandardMaterial({roughness:.23,metalness:.12,map:canvasTexture(512,(ctx,s)=>{
    const sky=ctx.createLinearGradient(0,0,0,s);
    for(const [t,c] of [[0,'#263138'],[.23,'#78949f'],[.58,'#496168'],[1,'#19282b']])sky.addColorStop(t,c);
    ctx.fillStyle=sky;ctx.fillRect(0,0,s,s);
    for(let x=0;x<s;x++){
      const ridge=227+36*Math.sin(x*.024)+18*Math.cos(x*.062)+10*Math.sin(x*.8);
      ctx.fillStyle='#182c2b88';ctx.fillRect(x,ridge,1,s-ridge);
      if(Math.min(x,s-x)<104+6*Math.sin(x*.07)){
        ctx.fillStyle=`rgba(225,216,193,${.35+.16*Math.sin(x*.32)})`;ctx.fillRect(x,14,1,s-31);
      }
    }
    ctx.fillStyle='#1c201f';ctx.fillRect(0,106,s,10);
    for(let x=64;x<s;x+=64)ctx.fillRect(x,0,6,108);
    ctx.strokeStyle='#171a19';ctx.lineWidth=19;ctx.strokeRect(0,0,s,s);
  })});
  windowGlass.name='unlit-dwelling-glass';
  const brass=new THREE.MeshStandardMaterial({color:0x947644,metalness:.75,roughness:.28});
  const oilFlame=new THREE.MeshBasicMaterial({color:0xffbc68});
  const portraits=Array.from({length:6},(_,i)=>new THREE.MeshStandardMaterial({roughness:1,map:canvasTexture(256,(ctx,s)=>{
    const random=randomGenerator(710+i),colors=['#594d49','#405660','#615c44','#704c4b','#4a5647','#4c465a'];
    const gradient=ctx.createRadialGradient(s*.48,s*.36,8,s*.5,s*.5,s*.7);
    gradient.addColorStop(0,colors[i]);gradient.addColorStop(1,'#141b20');ctx.fillStyle=gradient;ctx.fillRect(0,0,s,s);
    ctx.fillStyle=colors[(i+2)%6];ctx.beginPath();ctx.ellipse(s*.5,s*.95,s*.35,s*.36,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#b2957b';ctx.fillRect(s*.44,s*.57,s*.12,s*.14);
    ctx.beginPath();ctx.ellipse(s*.5,s*.4,s*(.17+i%2*.02),s*.25,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#292724';ctx.beginPath();ctx.ellipse(s*.5,s*.22,s*.2,s*.13,0,Math.PI,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#4b3b32';ctx.lineWidth=3;
    for(const x of [.43,.57]){ctx.beginPath();ctx.moveTo(s*(x-.035),s*.39);ctx.lineTo(s*(x+.035),s*.385);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(s*.5,s*.42);ctx.lineTo(s*.47,s*.5);ctx.lineTo(s*.52,s*.5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(s*.44,s*.56);ctx.lineTo(s*.56,s*.56);ctx.stroke();
    if(i%2){ctx.fillStyle='#51433c';ctx.beginPath();ctx.ellipse(s*.5,s*.6,s*.13,s*.08,0,0,Math.PI);ctx.fill();}
    for(let n=0;n<1500;n++){ctx.fillStyle=n%2?'#e4d8b210':'#161a1b12';ctx.fillRect(random()*s,random()*s,1+random()*5,1);}
  })}));
  function sign(parent,text,sub,x,y,z,w,h,ry=0) {
    const key=text+sub+Math.round(w/h);
    if(!signs.has(key))signs.set(key,new THREE.MeshStandardMaterial({map:signTexture(text,sub,undefined,undefined,w/h),roughness:.9}));
    const object=mesh(parent,new THREE.PlaneGeometry(w,h),signs.get(key),x,y,z);
    object.rotation.y=ry;object.castShadow=false;object.receiveShadow=false;return object;
  }
  function beam(parent,a,b,r=.04,material=metal){
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p);
    const object=mesh(parent,cylinder,material,...p.clone().lerp(q,.5).toArray(),r,v.length(),r);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return object;
  }
  function furnish(group,b) {
    if(b.tower){
      mesh(group,box,materials.wood,2.5,.8,-2.5,1.6,.12,1);
      for(const x of [-.65,.65])for(const z of [-.35,.35])mesh(group,box,materials.wood,2.5+x,.43,-2.5+z,.08,.75,.08);
      mesh(group,cylinder,trim,2.95,.98,-2.1,.12,.2,.12);
    }
    for(const item of data.furniture.filter(f=>f.building===b)){
      const f=new THREE.Group();f.name=item.id;f.position.set(item.x,0,item.z);f.rotation.y=item.turn;
      group.add(f);furnitureGroups.set(item.id,f);
      if(item.type==='bed'){
        for(const x of [-1.05,1.05])for(const z of [-1.35,1.35])mesh(f,box,materials.wood,x,.4,z,.15,.8,.15);
        mesh(f,box,materials.wood,0,.63,0,2.4,.13,3.1);
        mesh(f,box,bedcloth,0,.83,0,2.3,.28,3);
        mesh(f,box,materials.wood,0,1,-1.5,2.4,.65,.12);
        mesh(f,box,trim,0,1.04,-.95,1.7,.15,.65);
      }else{
        for(const x of [-.8,.8])mesh(f,box,materials.wood,x,1.3,0,.1,2.6,1.2);
        for(const y of [.15,2.6])mesh(f,box,materials.wood,0,y,0,1.7,.12,1.2);
        mesh(f,box,materials.wood,0,1.3,-.6,1.7,2.6,.1);
        const door=mesh(f,box,materials.wood,-.43,1.3,.7,.7,2.5,.1);
        door.name='wardrobe-door';door.userData.dynamic=true;door.rotation.y=-.6;
        mesh(f,box,materials.wood,.43,1.3,.62,.7,2.5,.1);
      }
    }
  }
  function furnishHome(group,b){
    const room=new THREE.Group();room.name=`interior-${b.id}`;group.add(room);
    for(const item of data.interiors.filter(item=>item.building===b)){
      const f=new THREE.Group();f.name=item.id;f.position.set(item.x,item.y||.17,item.z);f.rotation.y=item.turn;
      f.userData.kind=item.kind;room.add(f);
      const cloth=fabric[item.palette];
      if(['desk','table','coffee-table'].includes(item.kind)){
        const h=item.height-.17;
        mesh(f,box,materials.wood,0,h-.05,0,item.w,.1,item.d);
        for(const x of [-1,1])for(const z of [-1,1])
          mesh(f,box,materials.wood,x*(item.w/2-.12),h/2,z*(item.d/2-.12),.09,h,.09);
        if(item.kind==='desk'){
          mesh(f,box,materials.wood,-.6,h-.16,0,.65,.25,item.d-.08);
          mesh(f,box,brass,-.6,h-.15,item.d/2+.02,.18,.04,.05);
          mesh(f,box,paperMaterial,-.1,h+.015,0,.5,.025,.45);
          for(let i=0;i<3;i++)mesh(f,box,fabric[(item.palette+i)%4],-.65,h+.04+i*.07,-.12,.35,.065,.45);
        }else{
          const plate=mesh(f,cylinder,ceramic,0,h+.025,0,.22,.025,.22);
          plate.name='ceramic-plate';
          mesh(f,cylinder,ceramic,.35,h+.1,.25,.075,.16,.075);
        }
      }else if(item.kind==='chair'){
        mesh(f,box,materials.wood,0,.4,0,.65,.1,.65);
        mesh(f,box,cloth,0,.47,0,.6,.07,.6);
        mesh(f,box,materials.wood,0,.73,.28,.65,.45,.08);
        for(const x of [-.25,.25])for(const z of [-.25,.25])mesh(f,box,materials.wood,x,.2,z,.06,.4,.06);
      }else if(item.kind==='couch'){
        mesh(f,box,materials.wood,0,.2,0,2.8,.22,1.1);
        mesh(f,box,cloth,0,.65,-.48,2.9,.85,.25);
        for(const x of [-1.34,1.34])mesh(f,box,cloth,x,.5,0,.22,.65,1.2);
        for(const x of [-.86,0,.86])mesh(f,box,cloth,x,.42,.05,.79,.25,.94);
        const pillow=mesh(f,box,fabric[(item.palette+2)%4],-.85,.75,-.21,.48,.45,.18);pillow.rotation.z=.2;
        mesh(f,box,bedcloth,.7,.61,.12,.55,.045,.95);
      }else if(item.kind==='kitchen'){
        mesh(f,box,whitePaint,0,.36,0,3.4,.72,1.05);
        mesh(f,box,trim,0,.75,0,3.5,.12,1.13);
        for(const x of [-1.1,0,1.1]){
          mesh(f,box,fabric[(item.palette+1)%4],x,.37,.54,1.02,.64,.04);
          mesh(f,box,brass,x+.34,.56,.58,.04,.16,.04);
        }
        mesh(f,box,metal,-.85,.82,0,.95,.035,.68);
        mesh(f,box,black,-.85,.84,0,.75,.025,.5);
        beam(f,[-.85,.84,-.35],[-.85,1.18,-.35],.035,metal);
        beam(f,[-.85,1.18,-.35],[-.85,1.18,-.05],.035,metal);
        mesh(f,box,black,.9,.82,0,1.05,.05,.85);
        for(const x of [.65,1.15])for(const z of [-.2,.2])mesh(f,cylinder,metal,x,.86,z,.16,.025,.16);
        mesh(f,cylinder,ceramic,.65,.98,-.2,.18,.23,.18);
        for(const x of [-1.1,0,1.1])mesh(f,box,whitePaint,x,1.85,-.22,1.02,.65,.6);
        for(const x of [-1.1,0,1.1])mesh(f,box,brass,x+.35,1.72,.1,.04,.16,.05);
      }else if(item.kind==='fridge'){
        mesh(f,box,ceramic,0,1,0,.9,2,1.2);
        mesh(f,box,trim,0,1.4,.61,.86,.025,.025);
        for(const y of [.95,1.7])mesh(f,box,metal,-.32,y,.66,.05,.35,.06);
        mesh(f,box,paperMaterial,.15,1.55,.635,.22,.3,.012);
      }else if(item.kind==='portrait'||item.kind==='mirror'){
        mesh(f,box,materials.wood,0,0,0,item.w+.18,item.height+.18,.1);
        if(item.kind==='portrait')mesh(f,new THREE.PlaneGeometry(item.w,item.height),portraits[item.art],0,0,.06);
        else{
          const geometry=new THREE.PlaneGeometry(item.w,item.height);
          const mirror=new Reflector(geometry,{textureWidth:384,textureHeight:512,clipBias:.003,color:0xa7b0a7,multisample:0});
          mirror.name=`${b.id}-live-mirror`;mirror.position.z=.06;mirror.userData.dynamic=true;mirror.visible=false;f.add(mirror);
          const fallback=mesh(f,geometry,new THREE.MeshStandardMaterial({color:0x526265,metalness:.8,roughness:.2}),0,0,.06);
          fallback.userData.dynamic=true;homeMirrors.push({mirror,fallback,building:b});
        }
      }else if(item.kind==='lamp'){
        mesh(f,cylinder,brass,0,.035,0,.16,.07,.16);
        mesh(f,cylinder,brass,0,.17,0,.07,.25,.07);
        const flame=mesh(f,new THREE.SphereGeometry(1,8,6),oilFlame,0,.34,0,.035,.12,.035);
        flame.userData.dynamic=true;candles.push(flame);
        for(const x of [-.12,.12])beam(f,[x,.07,0],[x,.5,0],.02,brass);
        mesh(f,new THREE.ConeGeometry(.19,.12,12),brass,0,.53,0);
        const marker=new THREE.Object3D();marker.position.y=.36;f.add(marker);candleSites.push(marker);
      }else if(item.kind==='pendant'){
        beam(f,[0,0,0],[0,.6,0],.015);
        mesh(f,new THREE.CylinderGeometry(.13,.33,.28,12,1,true),cloth,0,0,0);
        mesh(f,new THREE.SphereGeometry(.09,10,8),warmWindows,0,-.08,0);
        const marker=new THREE.Object3D();marker.position.y=-.22;f.add(marker);homeSites.push(marker);
      }
    }
    const palette=data.interiors.find(item=>item.building===b).palette;
    mesh(room,box,fabric[palette],1.2,.19,.3,3.7,.025,4.6);
    for(const side of [-1,1])mesh(room,box,materials.wood,side*(b.w/2-.2),.36,0,.08,.4,b.d-.4);
    mesh(room,box,materials.wood,0,.36,-b.d/2+.2,b.w-.4,.4,.08);
  }
  function window(parent,x,y,z,ry=0,w=2,h=1.7){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g);
    mesh(g,box,timber,0,0,-.06,w+.22,h+.22,.31);
    mesh(g,pane,windowGlass,0,0,.105,w,h);
    mesh(g,box,metal,0,0,.12,.055,h,.04);
    mesh(g,box,trim,0,-h/2-.16,.12,w+.35,.14,.4);
  }
  for(const b of BUILDINGS){
    const g=new THREE.Group();g.name=`building-${b.id}`;g.position.set(b.x,heightAt(b.x,b.z),b.z);
    g.rotation.y=b.turn*Math.PI/2;scene.add(g);houseGroups.push(g);
    const wall=wallMaterials[b.color],H=b.floors*3.6,front=b.d/2+(b.open ? .175 : 0);
    mesh(g,box,materials.concrete,0,-.4,0,b.w+.6,.9,b.d+.6);
    if(b.open){
      mesh(g,box,materials.wood,0,.08,0,b.w,.16,b.d);
      mesh(g,box,trim,0,3.65,0,b.w,.2,b.d);
      for(const side of [-1,1])mesh(g,box,wall,side*b.w/2,H/2,0,.35,H,b.d);
      mesh(g,box,wall,0,H/2,-b.d/2,b.w,H,.35);
      const side=(b.w-3.4)/2;
      for(const direction of [-1,1])mesh(g,box,wall,direction*(3.4+side)/2,H/2,b.d/2,side,H,.35);
      mesh(g,box,wall,0,(H+2.7)/2,b.d/2,3.4,H-2.7,.35);
      const door=mesh(g,box,materials.wood,-2.35,1.35,b.d/2+1.2,.12,2.7,2.3);door.name='open-house-door';
      sign(g,'RESIDENTS ENTRANCE','SOUTH SHORE / KEEP CLEAR',0,3.05,b.d/2+.24,3.4,.5);
      furnish(g,b);
      furnishHome(g,b);
    }else{
      mesh(g,box,wall,0,H/2,0,b.w,H,b.d);
      mesh(g,box,siding,0,1.4,front+.06,1.62,2.8,.16);
      mesh(g,box,brass,.55,1.23,front+.19,.055,.43,.08);
      mesh(g,box,metal,0,.76,front+.15,1.58,.085,.04);
    }
    const jamb=b.open?1.8:.93;
    for(const side of [-1,1]){
      mesh(g,box,timber,side*jamb,1.4,front+.12,.16,2.8,.26);
      mesh(g,box,timber,side*(b.w/2-.08),H/2,front+.035,.23,H,.24);
      mesh(g,box,siding,side*(b.w/2+jamb)/2,.49,front+.04,b.w/2-jamb,.93,.1);
      mesh(g,box,timber,side*(b.w/2+jamb)/2,.96,front+.08,b.w/2-jamb,.09,.16);
    }
    mesh(g,box,timber,0,2.75,front+.14,jamb*2+.18,.11,.24);
    if(!b.shop){
      const span=b.color%2?b.w+.65:jamb*2+1.45;
      mesh(g,box,timber,0,3.41,front+.52,span,.15,1.12).rotation.x=.16;
      mesh(g,box,slate,0,3.51,front+.53,span+.18,.1,1.25).rotation.x=.16;
    }
    for(let floor=0;floor<b.floors;floor++){
      const y=1.95+floor*3.6;
      if(floor||!b.shop)for(const x of [-b.w*.32,b.w*.32])window(g,x,y,b.d/2+.2);
      for(const side of [-1,1])for(const z of [-b.d*.28,b.d*.28])window(g,side*(b.w/2+.2),y,z,side*Math.PI/2,1.6,1.8);
      if(floor)mesh(g,box,timber,0,floor*3.6,0,b.w+.46,.18,b.d+.46);
    }
    if(b.flatRoof){
      mesh(g,box,trim,0,H+.1,0,b.w+.65,.28,b.d+.65);
      for(const side of [-1,1]){
        mesh(g,box,wall,side*b.w/2,H+.65,0,.25,1.1,b.d);
        mesh(g,box,wall,0,H+.65,side*b.d/2,b.w,1.1,.25);
      }
      mesh(g,box,metal,b.w*.25,H+.8,-1,2.5,1.3,1.6);
      for(let i=0;i<5;i++)mesh(g,box,trim,b.w*.25,H+.65+i*.15,-.17,2.2,.04,.05);
    }else{
      const slope=Math.atan2(2.4,b.w/2+.5),length=Math.hypot(b.w/2+.5,2.4);
      for(const side of [-1,1]){
        const r=mesh(g,box,b.color%3?slate:materials.roof,side*(b.w/4+.25),H+1.25,0,length,.18,b.d+1.4);
        r.rotation.z=-side*slope;
        mesh(g,box,timber,side*(b.w/4+.25),H+1.16,b.d/2+.68,length,.25,.16).rotation.z=-side*slope;
        mesh(g,box,metal,side*(b.w/2+.49),H-.03,0,.17,.17,b.d+1.44);
        const gable=new THREE.BufferGeometry();
        gable.setAttribute('position',new THREE.Float32BufferAttribute([-b.w/2,0,0,b.w/2,0,0,0,2.4,0],3));
        gable.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,b.w/2,0,b.w/4,1.2],2));
        gable.setIndex([0,1,2]);
        gable.computeVertexNormals();
        const end=mesh(g,gable,wall,0,H+.05,side*b.d/2);end.rotation.y=side<0?Math.PI:0;
      }
      mesh(g,box,slate,0,H+2.53,0,.36,.28,b.d+1.68);
      for(const x of [-b.w*.23,0,b.w*.23]){
        const h=2.4*(1-Math.abs(x)*2/b.w);
        mesh(g,box,timber,x,H+h/2,b.d/2+.08,.18,h,.2);
      }
      mesh(g,box,materials.brick,b.w*.2,H+1.4,-b.d*.25,.8,2.6,.8);
    }
    mesh(g,box,timber,0,H+.1,b.d/2+.3,b.w+.6,.35,.6);
    if(b.shop){
      sign(g,b.name,'STILLWATER / SHORE DISTRICT',0,3.05,b.d/2+.45,b.w-.5,.8);
      for(const side of [-1,1])window(g,side*b.w*.29,1.3,b.d/2+.24,0,b.w*.37,2);
      const awning=mesh(g,box,awnings[b.color%3],0,2.6,b.d/2+1,b.w+.5,.12,2.2);awning.rotation.x=.1;
      mesh(g,box,awnings[b.color%3],0,2.4,b.d/2+2.05,b.w+.5,.35,.08);
      sign(g,b.color%2?'LAST SCREENING / 21:30':'CLOSED UNTIL MORNING','STILLWATER',-b.w*.32,1.3,b.d/2+.31,1.4,.85);
    }else if(b.color%2===0){
      mesh(g,box,trim,0,3.65,b.d/2+.8,b.w*.65,.2,1.7);
      for(const x of [-b.w*.32,b.w*.32])beam(g,[x,3.8,b.d/2+1.6],[x,4.7,b.d/2+1.6],.04);
      beam(g,[-b.w*.32,4.7,b.d/2+1.6],[b.w*.32,4.7,b.d/2+1.6]);
      for(let x=-b.w*.3;x<b.w*.32;x+=.5)beam(g,[x,3.8,b.d/2+1.6],[x,4.7,b.d/2+1.6],.025);
    }
    for(const side of [-1,1])beam(g,[side*(b.w/2+.12),.2,b.d/2-.1],[side*(b.w/2+.12),H,b.d/2-.1],.055);
    for(const x of [-b.w*.32,b.w*.32]){
      if(b.color%3)for(const side of [-1,1])mesh(g,box,siding,x+side*1.35,5.55,b.d/2+.3,.52,1.85,.13);
      mesh(g,box,timber,x,4.4,b.d/2+.55,2,.32,.7);
      mesh(g,pane,materials.flowers,x,4.82,b.d/2+.65,2.2,.82);
    }
    const ac=mesh(g,box,trim,b.w/2+.4,3.1,-b.d*.15,.7,.9,1.3);
    for(let j=0;j<5;j++)mesh(g,box,metal,ac.position.x+.36,2.8+j*.14,ac.position.z,.03,.035,1.1);
    if(b.flatRoof){
      mesh(g,cylinder,metal,-b.w*.25,H+1.4,-b.d*.25,1.05,2.4,1.05);
      beam(g,[b.w*.3,H+.2,b.d*.2],[b.w*.3,H+4,b.d*.2],.03);
      for(let j=0;j<3;j++)beam(g,[b.w*.3-.7,H+3+j*.25,b.d*.2],[b.w*.3+.7,H+3+j*.25,b.d*.2],.02);
    }
    sign(g,`QUAY ${b.tier+1}`,'STILLWATER',b.w/2-.9,2.1,b.d/2+.22,1.3,.6);
  }
  const tower=new THREE.Group();tower.name='square-watchtower';tower.position.set(LIGHTHOUSE.x,heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z),LIGHTHOUSE.z);scene.add(tower);
  houseGroups.push(tower);
  const wall=wallMaterials[4],H=LIGHTHOUSE.height;
  mesh(tower,box,materials.concrete,0,-.35,0,15,.9,17);
  mesh(tower,box,wall,0,H/2,0,14,H,16);
  for(const side of [-1,1]){
    for(const z of [-8,8])mesh(tower,box,materials.stone,side*7,H/2,z,.65,H,.65);
  }
  sign(tower,'SOUTH QUAY / 1908','OBSERVATION GALLERY / FRONT STAIRS',0,3.5,-8.28,7,1.3,Math.PI);
  beam(tower,[-6.3,0,-13.3],[-6.3,2.5,-13.3],.06);
  sign(tower,'GALLERY ENTRANCE','FOLLOW THE HANDRAIL',-6.3,2.1,-13.36,2.3,.7,Math.PI);
  mesh(tower,box,materials.wood,0,1.35,8.12,2.5,2.7,.18);
  sign(tower,'SERVICE ACCESS','KEEP LOCKED',0,1.7,8.24,1.6,.6);
  const lifeRing=mesh(tower,new THREE.TorusGeometry(.7,.16,10,24),wallMaterials[0],-4.8,1.8,8.4);
  lifeRing.rotation.z=.3;
  for(let y=5;y<H;y+=5){
    for(const side of [-1,1]){
      mesh(tower,box,trim,side*7.16,y,0,.3,.28,16.5);
      mesh(tower,box,trim,0,y,side*8.16,14.5,.28,.3);
      window(tower,side*7.28,y-2.1,0,side*Math.PI/2,1.3,2.7);
    }
  }
  const steps=[];
  for(const f of TOWER_FLIGHTS){
    const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,len=Math.hypot(dx,dz),ry=Math.atan2(dx,dz),nx=dz/len,nz=-dx/len;
    for(let i=0;i<30;i++)steps.push({x:f.a.x+dx*(i+.5)/30,y:.17+f.y0+(i+1)/30*5-.12,
      z:f.a.z+dz*(i+.5)/30,sx:f.width,sy:.24,sz:len/30+.025,ry});
    for(const side of [-1,1]){
      for(const h of [-.1,.7,1.2])beam(tower,[f.a.x+nx*side*1.55,f.y0+h,f.a.z+nz*side*1.55],
        [f.b.x+nx*side*1.55,f.y1+h,f.b.z+nz*side*1.55],h<0?.12:.045);
      for(let i=0;i<=6;i++){
        const t=i/6,x=f.a.x+dx*t+nx*side*1.55,z=f.a.z+dz*t+nz*side*1.55;
        beam(tower,[x,f.y0+t*5+.2,z],[x,f.y0+t*5+1.2,z],.028);
      }
    }
  }
  const treads=instances(tower,box,materials.concrete,steps);treads.name='exterior-stair-treads';
  for(const p of TOWER_LANDINGS){
    mesh(tower,box,materials.concrete,p.x,p.y+.04,p.z,p.w,.26,p.d);
    if(p.y){
      beam(tower,[p.x,p.y-2.6,p.z*.7],[p.x,p.y-.15,p.z],.12);
      beam(tower,[p.x*.7,p.y-2.6,p.z],[p.x,p.y-.15,p.z],.12);
    }
    for(const [a,b]of[
      [[p.x+Math.sign(p.x)*1.8,p.z-1.8],[p.x+Math.sign(p.x)*1.8,p.z+1.8]],
      [[p.x-1.8,p.z+Math.sign(p.z)*1.8],[p.x+1.8,p.z+Math.sign(p.z)*1.8]],
    ]){
      if(!p.y&&p.z<0&&a[1]===b[1])continue;
      beam(tower,[a[0],p.y+1.2,a[1]],[b[0],p.y+1.2,b[1]],.045);
      for(const q of [a,b])beam(tower,[q[0],p.y+.15,q[1]],[q[0],p.y+1.2,q[1]],.04);
    }
  }
  const gallery=new THREE.Group();gallery.name='scouting-gallery';gallery.position.y=H;tower.add(gallery);
  for(const p of TOWER_DECK)mesh(gallery,box,materials.wood,p.x,.08,p.z,p.w,.16,p.d);
  for(const side of [-1,1]){
    const x=side<0?-8.1:11.7;
    beam(gallery,[x,.25,-9],[x,.25,9],.1);
    for(let z=-9;z<=9;z+=2.6)beam(gallery,[x,.2,z],[x,1.2,z],.045);
    beam(gallery,[x,1.2,-9],[x,1.2,9],.045);
    for(const z of [-12.7,12.7])beam(gallery,[side*11.7,0,z],[side*11.7,4.3,z],.09);
  }
  for(const z of [-12.7,12.7]){
    for(let x=-11.5;x<=11.5;x+=1)beam(gallery,[x,.2,z],[x,1.2,z],.03);
    beam(gallery,[-11.7,1.2,z],[11.7,1.2,z],.06);
  }
  const room=new THREE.Group();room.name='upstairs-watch-room';room.position.set(0,0,1);gallery.add(room);
  for(const p of ROOM_WALLS){
    mesh(gallery,box,wall,p.x,2.1,p.z,p.w,4.2,p.d);
    mesh(gallery,box,materials.wood,p.x,.35,p.z,p.w+.04,.5,p.d+.04);
  }
  mesh(gallery,box,wall,0,3.5,-5,2.8,1.4,.35);
  for(const x of [-1.4,1.4])mesh(gallery,box,materials.wood,x,1.5,-5,.14,2.8,.5);
  mesh(gallery,box,materials.wood,ROOM_DOOR.x,1.52,ROOM_DOOR.z,ROOM_DOOR.w,2.7,ROOM_DOOR.d);
  mesh(gallery,box,metal,ROOM_DOOR.x-.18,1.45,-2.5,.16,.12,.15);
  mesh(gallery,box,materials.wood,0,3.35,-5.25,2.8,.85,.1);
  const roomSign=sign(gallery,'KEEPER / NIGHT WATCH','PLEASE CLOSE THE DOOR',0,3.35,-5.315,2.6,.65,Math.PI);
  roomSign.name='keeper-room-sign';roomSign.userData.dynamic=true;
  sign(gallery,'NORTH RIDGE / STILLWATER','OBSERVATION GALLERY',-4,1.1,-11.7,3.5,.6);
  for(const [material,y,halfW,halfD]of[[materials.wood,4.35,12,13],[slate,4.6,12.3,13.3]]){
    for(const p of [
      {x:(-halfW+8.25)/2,z:0,w:halfW+8.25,d:halfD*2},
      {x:(11.75+halfW)/2,z:0,w:halfW-11.75,d:halfD*2},
      {x:10,z:(-halfD-9.8)/2,w:3.5,d:halfD-9.8},
      {x:10,z:(halfD+10.7)/2,w:3.5,d:halfD-10.7},
    ])mesh(gallery,box,material,p.x,y,p.z,p.w,.25,p.d);
  }
  furnish(room,KEEPER);furnitureGroups.get('watch-room-bed').name='watch-room-bed';
  const paper=new THREE.MeshStandardMaterial({color:0xd6c6a0,roughness:1});
  const bookColors=[0x674840,0x354e53,0x77734e,0x9b7856].map(color=>new THREE.MeshStandardMaterial({color,roughness:.9}));
  mesh(room,box,bedcloth,-.6,.19,1,6,.035,5);
  mesh(room,box,materials.wood,6.65,1.35,1,.08,2.5,2.8);
  for(const z of [-.4,2.4])mesh(room,box,materials.wood,6.2,1.35,z,.95,2.5,.08);
  for(const y of [.2,.9,1.6,2.5]){
    mesh(room,box,materials.wood,6.2,y,1,.95,.1,2.8);
    if(y<2)for(let i=0;i<11;i++)mesh(room,box,bookColors[i%4],6.1,y+.3,-.15+i*.23,.65,.5,.15);
  }
  mesh(room,box,materials.wood,2.5,.46,-.9,.7,.12,.7);
  mesh(room,box,materials.wood,2.5,.9,-.6,.7,.9,.09);
  for(const x of [-.28,.28])for(const z of [-.28,.28])mesh(room,box,materials.wood,2.5+x,.24,-.9+z,.06,.45,.06);
  mesh(room,box,paper,2.3,.885,-2.5,.55,.035,.7);
  for(let i=0;i<3;i++)mesh(room,box,bookColors[i],2.95,.9+i*.07,-2.6,.4,.06,.55);
  mesh(room,box,materials.wood,-3.9,2.3,-5.66,3.5,1.5,.08);
  const logBoard=sign(room,'GOOD THINGS','TAKE TIME',-3.9,2.3,-5.605,3.3,1.3);
  logBoard.name='keeper-log-board';logBoard.userData.dynamic=true;
  const mapTexture=canvasTexture(1536,(ctx,s)=>{
    ctx.scale(s/1024,s/1024);ctx.fillStyle='#c9bb96';ctx.fillRect(0,0,1024,1024);
    const random=randomGenerator(2703),point=p=>({x:390+p.x*.51,y:510+p.z*.51});
    for(let i=0;i<8000;i++){ctx.fillStyle=i%2?'#453d2810':'#fff1c80c';ctx.fillRect(random()*1024,random()*1024,2,2);}
    ctx.strokeStyle='#544d3766';ctx.lineWidth=2;ctx.strokeRect(20,20,984,984);
    ctx.fillStyle='#293c3b';ctx.font='bold 36px Georgia';ctx.textAlign='center';
    ctx.fillText('STILLWATER / KEEPER\'S SHORE SURVEY',512,72);
    ctx.font='16px monospace';ctx.fillText('SERVICE ROUTES / NIGHT WATCH COPY / DO NOT REMOVE',512,104);
    function path(points,color,width=2,fill=false){
      ctx.beginPath();points.forEach((p,i)=>{const q=point(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});
      if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}else{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
    }
    for(let offset=45;offset<265;offset+=35)
      path(Array.from({length:129},(_,i)=>shorePoint(i/128*Math.PI*2,offset)),'#66704744',1);
    path(Array.from({length:129},(_,i)=>shorePoint(i/128*Math.PI*2)),'#698688',1,true);
    for(const road of ROADS)path(road,'#655c46',3);
    path(PROMENADE,'#9b5b40',2);
    for(const road of [FOREST_PATH,GRID_ROAD])path(road,'#7a7152',2);
    for(const b of BUILDINGS){const p=point(b);ctx.fillStyle=b.open?'#886a48':'#596851';ctx.fillRect(p.x-2,p.y-2,4,4);}
    ctx.fillStyle='#324e55';ctx.font='italic 25px Georgia';ctx.fillText('Stillwater Lake',390,495);
    ctx.font='14px monospace';ctx.fillText('NO NIGHT CROSSINGS',390,522);
    function callout(p,label,detail,x,y,color='#523c30'){
      const q=point(p);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,q.y,7,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(x-9,y+7);ctx.lineTo(x+200,y+7);ctx.stroke();
      ctx.textAlign='left';ctx.fillStyle=color;ctx.font='bold 19px monospace';ctx.fillText(label,x,y);
      ctx.font='italic 16px Georgia';ctx.fillText(detail,x,y+29);
    }
    callout(WORKSHOP,'ELECTRICAL WORKSHOP','Kasai / Mid-Valley',715,687);
    callout(GRID,'NORTH FEEDER','Ridge utility plot',705,231);
    callout(SHRINE,'WESTERN SHRINE','Tsukimori precinct',40,163);
    callout(LIGHTHOUSE,'SOUTH QUAY WATCH','Municipal night watch',130,868);
    callout(FIRE,'RIDGE CLEARING','Forest track',418,162);
    ctx.textAlign='left';ctx.fillStyle='#4b4c37';ctx.font='italic 18px Georgia';
    for(const [text,x,y]of[
      ['Old paving ends uphill.',710,406],['Survey copy / South Quay.',710,443],
      ['Storm drains inspected.',710,480],['Former tram alignment.',710,753],
      ['Marine Drive / seawall repairs.',512,879],['Bench locations approximate.',512,915],
    ])ctx.fillText(text,x,y);
    ctx.strokeStyle='#523c30';ctx.lineWidth=2;
    ctx.font='bold 23px monospace';ctx.fillStyle='#293c3b';ctx.fillText('N',60,266);
    ctx.beginPath();ctx.moveTo(67,330);ctx.lineTo(67,278);ctx.lineTo(60,292);ctx.moveTo(67,278);ctx.lineTo(74,292);ctx.stroke();
    ctx.font='14px monospace';ctx.fillText('DARK BLOCKS: HOUSES / RED: WATERFRONT / BROWN: SERVICE ROADS',55,969);
  });
  mesh(room,box,materials.wood,-.5,2.3,5.66,4.2,3,.08);
  const chart=mesh(room,new THREE.PlaneGeometry(4,2.8),new THREE.MeshStandardMaterial({map:mapTexture,roughness:1}),-.5,2.3,5.605);
  chart.rotation.y=Math.PI;chart.castShadow=false;chart.receiveShadow=false;
  chart.name='keeper-survey-board';chart.userData.dynamic=true;
  const pickup=new THREE.Group();pickup.name='watch-room-binoculars';
  pickup.position.set(BINOCULAR_PICKUP.x-KEEPER.x,.99,BINOCULAR_PICKUP.z-KEEPER.z);
  pickup.rotation.y=Math.PI/4;room.add(pickup);
  const opticalGlass=new THREE.MeshStandardMaterial({color:0x54818a,metalness:.7,roughness:.18});
  for(const x of [-.11,.11]){
    const tube=mesh(pickup,cylinder,black,x,0,0,.085,.35,.085);tube.rotation.x=Math.PI/2;
    const lens=mesh(pickup,new THREE.CircleGeometry(.07,16),opticalGlass,x,0,-.18);lens.rotation.y=Math.PI;
    mesh(pickup,box,metal,x,.025,.18,.1,.1,.06);
  }
  mesh(pickup,box,metal,0,0,0,.23,.05,.1);
  pickup.traverse(o=>{o.userData.dynamic=true;});
  for(const [i,x,z]of[[0,-1,1.5],[1,3,-2]]){
    const fixture=new THREE.Group();fixture.name=`keeper-electric-lamp-${i}`;fixture.position.set(x,3.4,z);room.add(fixture);
    beam(fixture,[0,0,0],[0,.8,0],.02);
    mesh(fixture,new THREE.CylinderGeometry(.15,.38,.32,16,1,true),metal,0,0,0);
    mesh(fixture,new THREE.SphereGeometry(.11,12,8),warmWindows,0,-.1,0);
    const light=new THREE.PointLight(0xffdda6,0,18,1.7);light.position.y=-.26;light.visible=false;fixture.add(light);homeLights.push(light);
  }
  const clock=mesh(room,new THREE.CircleGeometry(.38,24),paper,4.5,3.1,-5.8);
  mesh(room,box,metal,4.5,3.2,-5.77,.035,.24,.02);
  mesh(room,box,metal,4.61,3.09,-5.77,.25,.03,.02);
  clock.name='keeper-clock';
  const candleMaterial=new THREE.MeshBasicMaterial({color:0xffcc79});
  for(const [x,y,z]of[[1.9,.92,-2.8],[6.1,2.58,1.8],[-4.7,.25,-4.5]]){
    mesh(room,cylinder,metal,x,y,z,.17,.07,.17);
    mesh(room,cylinder,paper,x,y+.17,z,.07,.3,.07);
    const flame=mesh(room,new THREE.SphereGeometry(1,8,6),candleMaterial,x,y+.42,z,.045,.12,.045);
    flame.userData.dynamic=true;candles.push(flame);
    const light=new THREE.PointLight(0xffb05c,9,13,1.7);light.position.set(x,y+.5,z);room.add(light);candleLights.push(light);
  }
  for(const x of [-6.4,6.4]){
    mesh(room,box,bedcloth,x,2.8,-5.74,.65,2.8,.08);
    beam(room,[x-.35,4.1,-5.75],[x+.35,4.1,-5.75],.035);
  }
  const lensMaterial=new THREE.MeshStandardMaterial({color:0x9cb2aa,emissive:0xffe6ad,emissiveIntensity:0,roughness:.2});
  const beaconSpot=new THREE.SpotLight(0xffe7b0,0,1500,.16,.75,1);
  beaconSpot.position.set(LANTERN_LENS.x,tower.position.y+LANTERN_LENS.y,LANTERN_LENS.z);scene.add(beaconSpot,beaconSpot.target);
  const beaconBeam=mesh(scene,new THREE.ConeGeometry(60,1100,32,1,true),new THREE.MeshBasicMaterial({
    color:0xd9ddb2,transparent:true,opacity:.025,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}),0,0,0);
  beaconBeam.visible=false;beaconBeam.castShadow=false;beaconBeam.name='restored-lighthouse-beam';
  scene.updateMatrixWorld(true);
  const batches=new Map(),posTmp=new THREE.Vector3();
  for(const l of candleLights){l.getWorldPosition(posTmp);l.userData.wx=posTmp.x;l.userData.wy=posTmp.y;l.userData.wz=posTmp.z;}
  for(const l of homeLights){l.getWorldPosition(posTmp);l.userData.wx=posTmp.x;l.userData.wy=posTmp.y;l.userData.wz=posTmp.z;}
  const groundCandleSites=candleSites.map(m=>{m.getWorldPosition(posTmp);return {wx:posTmp.x,wy:posTmp.y,wz:posTmp.z};});
  const groundHomeSites=homeSites.map(m=>{m.getWorldPosition(posTmp);return {wx:posTmp.x,wy:posTmp.y,wz:posTmp.z};});
  for(const item of homeMirrors){item.mirror.getWorldPosition(posTmp);item.wx=posTmp.x;item.wy=posTmp.y;item.wz=posTmp.z;}
  for(const g of houseGroups){
    g.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.userData.dynamic)return;
      const key=`${Math.floor(g.position.x/800)},${Math.floor(g.position.z/800)},${o.material.uuid}`;
      if(!batches.has(key))batches.set(key,{material:o.material,geometries:[],objects:[]});
      const batch=batches.get(key);batch.geometries.push(o.geometry.clone().applyMatrix4(o.matrixWorld));batch.objects.push(o);
    });
  }
  for(const {material,geometries,objects}of batches.values()){
    const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
    if(!geometry)continue;
    const merged=mesh(scene,geometry,material,0,0,0);merged.name='urban-block-batch';
    merged.castShadow=false;
    objects.forEach(o=>o.removeFromParent());
  }
  function animateArchitecture(t,camera,power=0){
    const cx=camera.position.x,cy=camera.position.y,cz=camera.position.z;
    candles.forEach((flame,i)=>{flame.scale.y=.12+Math.sin(t*11+i)*.025;flame.rotation.z=Math.sin(t*7+i)*.15;});
    for(let i=1;i<candleLights.length;i++){
      const light=candleLights[i],dx=light.userData.wx-cx,dy=light.userData.wy-cy,dz=light.userData.wz-cz;
      const on=cy>30&&dx*dx+dy*dy+dz*dz<324;
      light.visible=on;if(on)light.intensity=8+Math.sin(t*9+i)*1.2+Math.sin(t*17)*.6;
    }
    let nearC=null,nearCD2=144;
    for(const s of groundCandleSites){
      const dx=s.wx-cx,dy=s.wy-cy,dz=s.wz-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2<nearCD2){nearCD2=d2;nearC=s;}
    }
    groundCandle.visible=!!nearC;
    if(nearC){groundCandle.position.set(nearC.wx,nearC.wy,nearC.wz);groundCandle.intensity=8+Math.sin(t*9)*1.2;}
    for(let i=1;i<homeLights.length;i++){
      const light=homeLights[i],dx=light.userData.wx-cx,dy=light.userData.wy-cy,dz=light.userData.wz-cz;
      const on=power>0&&cy>30&&dx*dx+dy*dy+dz*dz<324;
      light.visible=on;if(on)light.intensity=50*power;
    }
    let nearH=null,nearHD2=196;
    if(power>0)for(const s of groundHomeSites){
      const dx=s.wx-cx,dy=s.wy-cy,dz=s.wz-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2<nearHD2){nearHD2=d2;nearH=s;}
    }
    groundHome.visible=!!nearH;
    if(nearH){groundHome.position.set(nearH.wx,nearH.wy,nearH.wz);groundHome.intensity=50*power;}
    let active=null,nearest=324;
    for(const item of homeMirrors){
      const dx=item.wx-cx,dy=item.wy-cy,dz=item.wz-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2<nearest){active=item;nearest=d2;}
    }
    for(const item of homeMirrors){item.mirror.visible=item===active;item.fallback.visible=item!==active;}
  }
  return {furnitureGroups,tower,lensMaterial,beaconSpot,beaconBeam,pickup,animateArchitecture,candleLights,homeLights};
}
