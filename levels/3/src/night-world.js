import * as THREE from 'three';
import { frame, piece, batch, lathe } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';
import { distance, walkHeightAt, ISLAND } from './geography.js';
import { lamps, ticket, jetty, darkroom, overlook } from './night.js';
import { circuit, paceCar } from './kiri-race.js';

const box=new THREE.BoxGeometry(),orb=new THREE.SphereGeometry(1,20,14);
const rod=new THREE.CylinderGeometry(1,1,1,12),pi=Math.PI;
const surface=(color,light=.12)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:light,roughness:.78});
const luminous=color=>new THREE.MeshBasicMaterial({color});
function thread(parent,mat,r,...points){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return piece(parent,new THREE.TubeGeometry(curve,12,r,5,false),mat,0,0,0);
}

function porcelain(){
  const map=canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#cec5af';ctx.fillRect(0,0,s,s);
    function shade(x,y,w,h,color){
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    shade(256,200,219,284,'#ffffec');
    for(const sign of [-1,1]){
      shade(256+sign*110,332,52,98,'#201825c9');
      shade(256+sign*57,247,73,60,'#120c1afa');
      shade(256+sign*24,286,20,52,'#4e3945ac');
      shade(256+sign*73,305,44,20,'#b1736c8c');
      for(let i=0;i<7;i++){
        const x=256+sign*(36+i*8);
        shade(x,278+10*Math.sin(i),5,34+i%3*22,'#201728c0');
      }
    }
    shade(256,355,70,84,'#210e1afc');
    shade(256,379,42,64,'#761c28b0');
    for(let i=0;i<42;i++){
      let x=i*111%s,y=i*147%s;
      ctx.strokeStyle=i%4?'#29182c64':'#43182591';ctx.lineWidth=i%3*.35+.55;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let j=0;j<10;j++){x+=Math.sin(i*31+j*27)*12;y+=8;ctx.lineTo(x,y);}
      ctx.stroke();
    }
    for(let i=0;i<8000;i++){
      ctx.fillStyle=i%2?'#fff7db22':'#140e2217';
      ctx.fillRect((Math.sin(i*52)+1)*256,(Math.sin(i*103)+1)*256,2,2);
    }
  });
  const geometry=new THREE.SphereGeometry(1,48,32);
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const socket=Math.exp(-((Math.abs(x)-.42)**2/.064+(y-.05)**2/.026));
    const nose=Math.exp(-(x*x/.018+(y+.07)**2/.12));
    position.setXYZ(i,x*(1+Math.min(0,y)*.33),y,z*(1-.18*socket+.17*nose));
    uv.setXY(i,.5+x*.405,.5+y*.47);
  }
  geometry.computeVertexNormals();
  return [geometry,new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.48})];
}

// The head sits at the same height used by the gallery sighting and the final lens.
export function buildGeisha(root){
  const ivory=surface(0xd7d7c3,.52),ink=surface(0x080711),hair=surface(0x11101c,.36);
  const gold=surface(0xb8864b,.36),cord=surface(0x8d1927,.43),eyes=luminous(0xffebba);
  const damask=canvasTexture(512,(ctx,s)=>{
    const gradient=ctx.createLinearGradient(0,0,0,s);
    gradient.addColorStop(0,'#491b32');gradient.addColorStop(.6,'#231b31');gradient.addColorStop(1,'#080d19');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,s,s);
    for(let i=0;i<48;i++){
      ctx.save();ctx.translate(i*137%s,(i*73+i*i)%s);ctx.rotate(i*.78);
      ctx.fillStyle=i%3?'#e69b693d':'#e5d5af80';
      for(let j=0;j<5;j++){
        ctx.rotate(pi*.4);ctx.beginPath();ctx.ellipse(0,7,3,6,0,0,2*pi);ctx.fill();
      }
      ctx.restore();
    }
    for(let i=0;i<s;i+=2){ctx.fillStyle=`rgba(0,0,0,${.15+.12*Math.sin(i*.16)})`;ctx.fillRect(i,0,2,s);}
  });
  const silk=surface(0xffffff,.64);silk.map=silk.emissiveMap=damask;silk.side=THREE.DoubleSide;
  const body=frame(root),robe=frame(body),head=frame(body,0,0,.11),skirt=frame(root,0,-1.08,0);
  body.name='geisha-spine';head.name='geisha-face';skirt.name='trailing-silk';
  const dress=lathe([[.61,-1.15],[.5,-.83],[.38,-.35],[.275,0],[.25,.14]]);
  const vertices=dress.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),h=vertices.getY(i),a=Math.atan2(x,z);
    const pleat=1+.065*Math.sin(7*a);
    vertices.setXYZ(i,x*pleat,h+(h<-1?.11*Math.sin(5*a):0),z*pleat-h*h*.19);
  }
  dress.computeVertexNormals();piece(skirt,dress,silk,0,0,0);
  for(let i=0;i<12;i++){
    const a=i*pi/6;
    const tail=piece(skirt,box,i%4?hair:cord,.44*Math.sin(a),-.92,.42*Math.cos(a)-.19,.07,.55+.23*Math.sin(i*7),.026);
    tail.rotation.set(.32,a,.11*Math.sin(i));
  }
  batch(skirt);
  piece(robe,orb,silk,0,-.76,0,.39,.51,.255);
  piece(robe,rod,ivory,0,-.29,0,.105,.49,.105);
  piece(robe,rod,cord,0,-1,0,.34,.26,.26);
  piece(robe,rod,gold,0,-1,0,.35,.032,.27);
  for(const sign of [-1,1]){
    piece(robe,box,ivory,sign*.09,-.57,.215,.075,.55,.042).rotation.z=-sign*.62;
    piece(robe,orb,cord,sign*.17,-1,-.28,.21,.2,.1).rotation.z=sign*.4;
  }
  batch(robe);
  const skull=frame(head);
  piece(skull,orb,hair,0,.075,-.082,.304,.413,.282);
  piece(skull,orb,hair,-.05,.38,-.16,.22,.165,.18);
  piece(skull,...porcelain(),0,.016,.03,.247,.337,.22);
  piece(skull,orb,ink,0,-.161,.212,.071,.066,.022);
  piece(skull,rod,gold,0,.316,-.076,.009,.89,.009).rotation.z=1.38;
  for(const sign of [-1,1]){
    const x=sign*.102;
    piece(skull,orb,ink,x,.028,.213,.074,.032,.025).rotation.z=sign*.17;
    piece(skull,orb,eyes,x,.024,.238,.009,.009,.006);
    piece(skull,orb,ink,x,.119,.224,.054,.006,.012).rotation.z=sign*.28;
    thread(skull,ink,.003,[x,.01,.228],[x*1.09,-.052,.222],[x*.97,-.091,.215],[x*1.1,-.144,.186]);
    piece(skull,orb,hair,sign*.241,.01,-.025,.088,.35,.175);
    for(let j=0;j<9;j++){
      const hairX=sign*(.135+j*.016);
      thread(skull,hair,.004+j*.002,[hairX*.5,.305,.08],[hairX,.13,.212],[hairX*1.2,-.23,.163],
        [hairX*1.55,-.49,.245],[hairX*1.21,-.85-j*.061+.12*Math.sin(j*7),.3]);
    }
    piece(skull,orb,cord,sign*.352,.316+sign*.07,-.076,.043,.043,.043);
  }
  thread(skull,hair,.018,[-.19,.28,.09],[-.113,.203,.192],[-.043,.076,.25],[-.087,-.09,.256]);
  const jaw=frame(head,0,-.175,.204);
  piece(jaw,orb,ink,0,0,0,.071,.093,.028);
  piece(jaw,orb,cord,0,-.078,.01,.061,.009,.018);
  batch(skull);
  const arms=[-1,1].map(sign=>{
    const arm=frame(body,sign*.335,-.43,0);
    piece(arm,lathe([[.221,-.84],[.17,-.64],[.125,-.1],[.14,0]]),silk,0,0,0);
    piece(arm,rod,cord,0,-.83,0,.234,.036,.234);
    piece(arm,orb,ivory,0,-.93,.014,.062,.17,.043);
    for(let j=0;j<5;j++){
      const x=(j-2)*.025;
      thread(arm,ivory,.012,[x,-1,0],[x*1.65,-1.11,.025],[x*2.1,-1.26+Math.abs(x)*1.8,.093]);
    }
    batch(arm);return arm;
  });
  return (game,t,motion,burn)=>{
    const e=game.enemy,hunt=['rush','chase','decoy'].includes(e.mode),search=['search','investigate'].includes(e.mode);
    const phase=motion?t*(hunt?9:4):0,breathe=motion?Math.sin(t*2):0;
    const dormant=game.encounter==='dormant',yaw=game.ghostTrapped?Math.atan2(ISLAND.x-e.x,ISLAND.z-e.z):dormant?-.35:pi/2-e.heading;
    const distant=Math.min(1,Math.max(0,(distance(game.player,e)-150)/460));
    root.rotation.y=yaw;root.scale.setScalar((1+.72*distant)*(1-burn*.96));
    root.position.y+=2.35*.72*distant;
    silk.emissiveIntensity=.64+distant*2;
    body.rotation.x=(hunt?.29:.055)+breathe*.027;
    body.rotation.z=.038*Math.sin(phase);
    head.rotation.set(hunt?-.24:.105,dormant?1.1*Math.max(0,1-game.clueFocus/3):search?.69*Math.sin(phase*.67):.12*breathe,
      (e.visible?-.32:.12)+.17*Math.sin(phase*.37)+(game.ghostTrapped?.19*Math.sin(phase*4):0));
    jaw.scale.y=hunt?1.64+.34*Math.sin(phase):.61+.13*breathe;
    skirt.rotation.x=hunt?.35:.07;skirt.rotation.z=.075*Math.sin(phase);
    for(const [i,arm] of arms.entries()){
      const sign=i?1:-1;
      arm.rotation.z=sign*(hunt?.44:.2)+.09*breathe;
      arm.rotation.x=(hunt?-.92:search&&i?-.55:-.12)+sign*.22*Math.cos(phase);
      if(game.ghostTrapped&&i){arm.rotation.x=-1.48+.025*breathe;arm.rotation.z=.05;}
    }
  };
}

function buildRace(root,car){
  const rival=frame(root);rival.name='last-courier';
  const apparition=new THREE.MeshBasicMaterial({color:0x7adad4,transparent:true,opacity:.23,depthWrite:false});
  const lights=luminous(0xff7750),gold=luminous(0xffc170);
  rival.add(car.chassis.clone(),car.distant.clone());
  rival.traverse(o=>{if(o.isMesh)o.material=o.material===car.tails?lights:apparition;});
  const arch=frame(root);arch.name='courier-gate';
  const banner=new THREE.MeshBasicMaterial({map:signTexture('KIRI   /   41','NIGHT COURIER','#142531','#ffdf99',5)});
  piece(arch,box,banner,0,4.7,0,8.6,.85,.1);
  for(const s of [-1,1]){
    piece(arch,box,gold,s*4.25,2.3,0,.09,4.6,.09);
    for(let j=0;j<4;j++)piece(arch,box,gold,s*(3.8-j*.46),.08,0,.28,.06,.42);
  }
  batch(arch);
  return game=>{
    const {race,pin}=game.night;
    arch.visible=pin==='race';rival.visible=!!race;
    if(!arch.visible)return;
    const i=race?.gate||0,p=circuit[i];
    arch.position.set(p.x,walkHeightAt(p.x,p.z),p.z);
    arch.rotation.y=i===3||i===4?Math.PI:i===8||i===9?0:i>=5&&i<=7?pi/2:-pi/2;
    if(!race)return;
    const q=paceCar(game.elapsed-race.start);
    rival.position.set(q.x,walkHeightAt(q.x,q.z)+.1,q.z);rival.rotation.y=q.yaw;
  };
}

export function buildNight(scene,glowMap,car){
  const root=frame(scene);root.name='night-register';
  const animateRace=buildRace(root,car);
  const brass=surface(0xb88846,.4),iron=surface(0x18252a),red=surface(0x852331,.35);
  const teal=luminous(0x96eee0),amber=luminous(0xffc26a),pale=luminous(0xa5d2c6);
  const sites=[];
  function fixture(p,id,i=0){
    const g=frame(root,p.x,walkHeightAt(p.x,p.z),p.z,p.yaw||0),base=frame(g);
    g.name=`night-${id}-${i}`;
    piece(base,rod,iron,0,.59,0,.048,1.18,.048);
    piece(base,rod,brass,0,.04,0,.18,.08,.18);
    if(id==='negative'){
      piece(base,box,brass,0,1.14,0,.72,.08,.5);
      piece(base,box,red,0,1.21,0,.56,.07,.37);
      for(const s of [-1,1])piece(base,box,pale,s*.133,1.26,0,.25,.035,.33).rotation.z=s*.09;
    }else{
      piece(base,box,iron,0,1.28,0,.29,.42,.29);
      piece(base,box,brass,0,1.53,0,.38,.06,.38);
    }
    const name=id==='negative'?'CLASS 41':id==='lamps'?`WINDOW ${i+1}`:'TICKET';
    const label=new THREE.MeshBasicMaterial({map:signTexture(name.toUpperCase(),'STILLWATER','#152628','#ecddbd',3)});
    piece(base,box,label,0,.88,0,.54,.18,.11);
    batch(base);
    const lamp=piece(g,orb,teal,0,1.68,0,.073,.073,.073);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x7ee7cd,depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.position.copy(lamp.position);g.add(glow);
    sites.push({p,g,id,i,lamp,glow});
  }
  fixture(darkroom,'negative');
  lamps.forEach((p,i)=>fixture(p,'lamps',i));
  fixture(ticket,'porter');

  function buildPorter(){
    const g=frame(root),cloth=surface(0x273244,.68);
    g.name='night-porter';
    piece(g,lathe([[.37,.04],[.25,.88],[.33,1.49],[.14,1.59]]),cloth,0,0,0);
    piece(g,orb,iron,0,1.73,0,.18,.235,.17);
    piece(g,rod,cloth,0,1.987,0,.23,.16,.23);
    piece(g,rod,iron,0,1.9,.08,.23,.03,.24);
    for(let i=0;i<5;i++)piece(g,orb,brass,0,1.42-i*.103,.33-i*.014,.02,.02,.02);
    piece(g,box,pale,.39,1.06,.32,.16,.11,.02);
    for(const s of [-1,1]){
      piece(g,orb,teal,s*.07,1.76,.16,.039,.009,.017);
      piece(g,rod,cloth,s*.327,1.23,.089,.092,.62,.091).rotation.x=-.44;
      piece(g,orb,pale,s*.356,.96,.225,.054,.11,.046);
    }
    batch(g);return g;
  }
  const porter=buildPorter();
  const witness=frame(root,jetty.x,walkHeightAt(jetty.x,jetty.z),jetty.z,
    Math.atan2(overlook.x-jetty.x,overlook.z-jetty.z));
  witness.name='extra-face';
  piece(witness,lathe([[.42,0],[.18,1.1],[.32,1.47],[.12,1.53]]),iron,0,0,0);
  piece(witness,orb,pale,0,1.71,0,.165,.212,.16);
  piece(witness,orb,iron,0,1.79,-.065,.19,.19,.17);
  for(const s of [-1,1]){
    piece(witness,orb,iron,s*.066,1.73,.15,.04,.02,.017);
    piece(witness,rod,iron,s*.26,1.36,.13,.079,.47,.079).rotation.x=-.86;
  }
  piece(witness,box,iron,0,1.35,.36,.33,.21,.12);
  piece(witness,rod,teal,0,1.35,.44,.075,.083,.075).rotation.x=pi/2;
  batch(witness);
  const glint=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0xffbc48,depthWrite:false,blending:THREE.AdditiveBlending}));
  glint.position.set(0,1.35,.52);witness.add(glint);
  const radio=piece(root,box,amber,0,0,0,.23,.14,.105);
  return (game,t,motion)=>{
    root.visible=!!game&&!game.life;
    if(!root.visible)return;
    const n=game.night;
    animateRace(game);
    witness.visible=n.negative&&game.binoculars&&distance(game.player,overlook)<6;
    witness.rotation.z=motion&&n.shutter==='open'?.12:0;
    glint.visible=n.shutter==='glint';glint.scale.setScalar(1.8-n.exposure*.7);
    for(const {p,g,id,i,lamp,glow} of sites){
      g.visible=distance(p,game.player)<130&&(!n.done.includes(id)||id==='lamps')&&!(id==='negative'&&n.negative);
      if(!g.visible)continue;
      const on=id!=='lamps'||n.lamps&(1<<i);
      lamp.material=on?id==='lamps'?amber:teal:iron;
      glow.visible=!!on;glow.material.color.copy(lamp.material.color);
      glow.scale.setScalar(1.3+(motion?.21*Math.sin(t*3+i):0));
    }
    porter.visible=!!n.porter;
    if(n.porter){
      const q=n.porter;
      porter.position.set(q.x,walkHeightAt(q.x,q.z)+.11+(motion?Math.sin(t*2.4)*.063:0),q.z);
      porter.rotation.y=-pi/2;
    }
    radio.visible=!!game.radio;
    if(game.radio)radio.position.set(game.radio.x,walkHeightAt(game.radio.x,game.radio.z)+.18,game.radio.z);
  };
}
