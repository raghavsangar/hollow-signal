import * as THREE from 'three';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture } from './visuals.js';
import { cars } from './cars.js';
import { carPoint, walkHeightAt } from './core.js';

const pi=Math.PI, box=new THREE.BoxGeometry(), disc=new THREE.CylinderGeometry(1,1,1,24);
const rubber=0x14181c, alloy=0xb7bfc0, trim=0x242a30;

// Glass base and roof endpoints as fractions of half-length, followed by roof half-width.
const cabins={
  hatch:    [-.67,-.24,.72,.9,.81],
  wedge:    [-.76,-.08,.29,.7,.73],
  coupe:    [-.55,-.18,.38,.81,.78],
  pickup:   [-.67,-.34,.21,.27,.86],
  longnose: [-.39,-.07,.35,.78,.71],
  liftback: [-.65,-.22,.43,.88,.8],
  roadster: [-.5,-.14,.28,.48,.75],
  fastback: [-.46,-.12,.32,.87,.72],
  muscle:   [-.47,-.14,.34,.76,.77],
  sedan:    [-.58,-.23,.41,.72,.8],
  suv:      [-.65,-.36,.82,.93,.86],
};

function panels(parent,material) {
  const geo=new THREE.BufferGeometry(),points=[];
  const mesh=new THREE.Mesh(geo,material);parent.add(mesh);
  return {
    quad(a,b,c,d){points.push(...a,...b,...c,...a,...c,...d);},
    finish(){
      geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      geo.computeVertexNormals();mesh.castShadow=true;mesh.receiveShadow=true;
    },
  };
}

function buildBody(group,model,lamps,tails,materials) {
  const {body,color,height:h}=model,w=model.width/2,l=model.length/2,axle=model.wheelbase/2;
  const pickup=body==='pickup',truck=pickup||body==='suv',wedge=body==='wedge',sport=h<1.35;
  const r=truck ? .397 : sport ? .312 : .329, sill=truck ? .34 : .19;
  const belt=h*(truck ? .61 : sport ? .65 : .62), nose=belt*(wedge ? .66 : sport ? .8 : .91);
  const [a,b,c,d,rw]=cabins[body],front=a*l,rear=d*l,top=h-.065;
  const paint=new THREE.MeshStandardMaterial({color,metalness:.29,roughness:.27,side:THREE.DoubleSide});
  const skin=panels(group,paint),glass=panels(group,materials.glass);
  const detail=frame(group),block=(x,y,z,sx,sy,sz,tint=trim,mat=materials.solid)=>
    piece(detail,box,mat,x,y,z,sx,sy,sz,tint);
  function beam(p,q,size,tint){
    const v=new THREE.Vector3(...q).sub(new THREE.Vector3(...p));
    const o=block((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,size,size,v.length(),tint);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),v.normalize());
    return o;
  }
  // Sample the wheel openings on both quarter panels and taper the bumpers at the corners.
  const stations=[-l,-l+.055,-l+.15,-l+.29,front,0,rear,l-.29,l-.15,l-.055,l];
  for(const z of [-axle,axle])for(let i=-6;i<=6;i++)stations.push(z+Math.sin(i*pi/12)*(r+.052));
  stations.sort((a,b)=>a-b);
  const section=z=>{
    const end=Math.max(0,1-(l-Math.abs(z))/.44), arch=Math.abs(Math.abs(z)-axle);
    const y=z<front ? THREE.MathUtils.lerp(nose,belt,(z+l)/(front+l)) : belt;
    const lower=arch<=r+.0519 ? r+Math.sqrt((r+.052)**2-arch**2) : sill;
    const x=w*(1-end**2*(wedge ? .21 : .15)+.021*Math.max(0,1-arch/.66));
    return [[x*.94,lower,z],[x*.992,Math.max(y-.215,lower+.013),z],[x,Math.max(y-.11,lower+.024),z],[x*.968,y-.041,z],[x*.89,y,z]];
  };
  let prev;
  for(const z of stations){
    const row=section(z);
    if(prev){
      for(const s of [-1,1]){
        const side=([x,y,z])=>[x*s,y,z];
        for(let i=0;i<row.length-1;i++)skin.quad(side(prev[i]),side(row[i]),side(row[i+1]),side(prev[i+1]));
      }
      const [x,y]=row.at(-1),[px,py,pz]=prev.at(-1);
      if(z<=front||pz>=rear&&!pickup)skin.quad([-px,py,pz],[px,py,pz],[x,y,z],[-x,y,z]);
    }
    if(z===-l||z===l){
      for(let i=0;i<row.length-1;i++){
        const [x,y]=row[i],[nx,ny]=row[i+1];
        skin.quad([-x,y,z],[x,y,z],[nx,ny,z],[-nx,ny,z]);
      }
    }
    prev=row;
  }
  block(0,sill,0,w*1.7,.12,l*1.87,rubber);
  const bottom=w*.89,roof=w*rw;
  for(const s of [-1,1]){
    const A=[s*bottom,belt,front],B=[s*roof,top,b*l],C=[s*roof,top,c*l],D=[s*bottom,belt,rear];
    glass.quad(A,B,C,D);beam(A,B,.073,color);beam(C,D,wedge ? .15 : .105,color);
    beam(B,C,.065,color);beam(A,D,.041,rubber);
    if(!sport)beam([s*bottom,belt,.075],[s*roof,top,.075],.069,rubber);
    if(body!=='roadster'){
      skin.quad(B,[0,h,b*l],[0,h,c*l],C);
      if(truck)block(s*roof*.86,h+.023,(b+c)*l/2,.055,.062,(c-b)*l,alloy);
    }
    block(s*w*.975,sill+.046,0,.077,.103,2*(axle-r-.06),truck?alloy:trim);
    block(s*w*.997,belt-.139,.012,.03,.034,.19,alloy);
    const door=truck||!sport&&body!=='coupe' ? .112 : .54;
    beam([s*w,belt-.11,door],[s*w*.95,sill+.11,door],.012,trim);
    beam([s*w*.95,sill+.11,door],[s*w*.95,sill+.11,-axle+r+.15],.012,trim);
    if(!sport&&body!=='coupe')block(s*w*.997,belt-.139,rear*.69,.03,.034,.19,alloy);
    block(s*w*.965,belt+.033,front+.29,.23,.038,.064);
    block(s*w*1.085,belt+.086,front+.29,.185,.109,.155,color);
    block(s*w*1.085,belt+.086,front+.371,.159,.08,.012,alloy);
    block(s*.39,belt-.21,.31,.54,.64,.17,rubber).rotation.x=-.13;
    block(s*.39,belt+.13,.38,.33,.25,.15,trim);
    if(pickup){
      block(s*w*.895,belt-.17,(rear+l)/2,.14,.34,l-rear,color);
      block(s*w*.89,belt+.015,(rear+l)/2,.16,.04,l-rear,rubber);
    }
    const head=block(s*w*.593,nose-.115,-l-.017,w*(truck ? .44 : .38),truck ? .165 : .066,.045,0xffffff,lamps);
    head.rotation.z=s*(wedge ? .32 : sport ? .14 : .04);
    block(s*w*.593,nose-.115,-l-.006,head.scale.x+.057,head.scale.y+.066,.031,rubber).rotation.z=head.rotation.z;
    const wing=block(s*w*.868,nose-.095,-l+.114,.042,.06,.345,0xffffff,lamps);
    wing.rotation.set(sport ? -.29 : -.13,s*.46,0);
    if(model===cars.gtr||model===cars.miata){
      for(const j of [.44,.72])piece(detail,disc,tails,s*w*j,belt-.147,l+.018,.092,.04,.092).rotation.x=pi/2;
    }else{
      const count=body==='muscle'?3:1;
      for(let i=0;i<count;i++)block(s*w*(pickup ? .78 : .6)+(i-(count-1)/2)*.122,belt-(truck ? .215 : .129),l+.018,
        count>1 ? .076 : truck ? .16 : .49,truck ? .327 : count>1 ? .182 : .092,.055,0xffffff,tails);
    }
    if(sport||model===cars.m4||model===cars.gtr){
      block(s*w*.59,sill+.137,-l-.027,w*.31,.148,.06,rubber);
      if(wedge)block(s*w*.991,belt-.243,.71,.032,.247,.34,trim).rotation.x=-.33;
    }
    const pipe=piece(detail,disc,materials.solid,s*w*.61,sill+.02,l,.072,.18,.072,alloy);pipe.rotation.x=pi/2;
    piece(detail,disc,materials.solid,s*w*.61,sill+.02,l+.093,.054,.01,.054,rubber).rotation.x=pi/2;
  }
  glass.quad([-bottom,belt,front],[bottom,belt,front],[roof,top,b*l],[-roof,top,b*l]);
  glass.quad([-bottom,belt,rear],[bottom,belt,rear],[roof,top,c*l],[-roof,top,c*l]);
  skin.finish();glass.finish();
  block(0,sill,-l+.021,w*1.78,.093,.2,rubber);
  block(0,sill,l-.049,w*1.74,.14,.16,trim);
  block(0,sill+.205,l+.026,.43,.124,.019,0xf1e8d0);
  block(0,sill+.27,l+.031,.45,.019,.022,alloy);
  if(model===cars.m4){
    for(const s of [-1,1]){
      block(s*.174,.52,-l-.025,.326,.48,.046,alloy);
      block(s*.174,.52,-l-.055,.289,.45,.035,rubber);
    }
  }else{
    const height=truck ? .38 : sport ? .135 : .21;
    block(0,sill+height*.5+.1,-l-.02,w*(truck?1.1:.87),height,.055,rubber);
    for(const dy of [-.28,0,.28])block(0,sill+height*(.5+dy)+.1,-l-.054,w*(truck?1:.78),.016,.015,
      model===cars.golf?0xb92222:truck?alloy:0x4b5153);
  }
  if(pickup)block(0,belt-.34,(rear+l)/2,w*1.79,.07,l-rear,rubber);
  if(model===cars.viper||body==='muscle')for(const s of [-1,1]){
    const x=s*.155,tint=model===cars.viper?0xedece2:rubber;
    beam([x,nose+.005,-l],[x,belt+.005,front],.014,tint).scale.x=.208;
    block(x,h-.004,(b+c)*l/2,.208,.015,(c-b)*l,tint);
    block(x,belt+.007,(d+1)*l/2,.208,.015,(1-d)*l,tint);
  }
  if(body==='sedan'||body==='liftback'||model===cars.gtr){
    for(const x of [-.57,.57])block(x,belt+.113,l-.17,.056,.254,.16);
    block(0,belt+.243,l-.17,1.64,.052,.22,body==='sedan'?color:rubber);
  }
  if(wedge)for(let j=0;j<6;j++)block(0,belt+.015,rear+.09+j*.09,1.04,.04,.049,trim);
  if(model===cars.viper)for(const s of [-1,1])for(let j=0;j<4;j++){
    const z=front-.21-j*.112;
    block(s*.476,THREE.MathUtils.lerp(nose,belt,(z+l)/(front+l))+.012,z,.252,.022,.063,rubber);
  }
  if(body==='sedan')block(0,belt-.017,front-.26,.52,.115,.36,color).rotation.x=.17;
  batch(detail);
  return {r,detail,belt};
}

function buildWheels(group,model,r,solid) {
  const wheels=[],distant=frame(group);
  for(const s of [-1,1])for(const end of [-1,1]){
    const pivot=frame(group,s*(model.width/2-.096),r,end*model.wheelbase/2);
    piece(distant,disc,solid,pivot.position.x,r,pivot.position.z,r,.238,r,rubber).rotation.z=pi/2;
    const rim=frame(pivot), face=s*.134;
    for(const [x,size,depth,tint] of [[0,r,.238,rubber],[s*.114,r*.73,.031,alloy],[s*.125,r*.64,.02,trim],[s*.14,r*.18,.03,alloy]]){
      piece(rim,disc,solid,x,0,0,size,depth,size,tint).rotation.z=pi/2;
    }
    for(let j=0;j<5;j++)piece(rim,box,solid,face,0,0,.026,.032,r*1.31,model===cars.wrx?0xc7a35c:alloy).rotation.x=j*pi/5;
    batch(rim);wheels.push({pivot,rim,front:end<0});
  }
  batch(distant);
  return {wheels,distant};
}

const dialMax=200;
function dashboard() {
  return new THREE.MeshBasicMaterial({map:canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#080e14';ctx.fillRect(0,0,s,s);ctx.textAlign='center';
    for(const [cx,rpm] of [[.28,false],[.72,true]]){
      ctx.lineWidth=4;ctx.strokeStyle='#90c9cd';ctx.fillStyle='#e4f9ff';
      ctx.beginPath();ctx.ellipse(cx*s,s*.5,s*.195,s*.425,0,0,pi*2);ctx.stroke();
      const divisions=rpm?8:10;
      for(let i=0;i<=divisions;i++){
        const angle=2.35-i*4.7/divisions;
        ctx.font='bold 22px monospace';
        ctx.fillText(String(rpm?i:i*dialMax/divisions),cx*s-Math.sin(angle)*s*.148,s*.525-Math.cos(angle)*s*.33);
      }
      ctx.font='19px monospace';ctx.fillText(rpm?'RPM x1000':'km/h',cx*s,s*.704);
    }
  })});
}

export function buildCars(scene,fleet) {
  const materials={
    solid:new THREE.MeshStandardMaterial({roughness:.56,metalness:.15}),
    glass:new THREE.MeshStandardMaterial({color:0x527788,transparent:true,opacity:.41,depthWrite:false,roughness:.17,side:THREE.DoubleSide}),
  };
  const gauges=dashboard(),panel=new THREE.PlaneGeometry(.56,.255),ring=new THREE.TorusGeometry(.166,.018,8,32);
  const dashMat=new THREE.MeshStandardMaterial({color:rubber,roughness:.87});
  const pointer=new THREE.MeshBasicMaterial({color:0xff6445}),groups=new Map();
  const shadow=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasTexture(64,(ctx,s)=>{
    const g=ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
    g.addColorStop(0,'#05060aee');g.addColorStop(.65,'#05060aa8');g.addColorStop(1,'#05060a00');
    ctx.fillStyle=g;ctx.fillRect(0,0,s,s);
  })});
  const patch=new THREE.PlaneGeometry(1,1).rotateX(-pi/2);
  for(const car of fleet){
    const group=frame(scene);group.name=car.id;
    piece(group,patch,shadow,0,.075,0,car.model.width*1.48,1,car.model.length*1.37);
    const lamps=new THREE.MeshStandardMaterial({color:0xe4f3fa,emissive:0xffedc8,emissiveIntensity:0});
    const tails=new THREE.MeshStandardMaterial({color:0xbb1514,emissive:0xff1708,emissiveIntensity:.19});
    const chassis=frame(group,0,car.model.cgHeight,0);
    const body=frame(chassis,0,-car.model.cgHeight,0);
    const {r,detail,belt}=buildBody(body,car.model,lamps,tails,materials);
    const {wheels,distant}=buildWheels(group,car.model,r,materials.solid);
    const dash=frame(group,0,car.model.height-.56,-.82);
    piece(dash,box,dashMat,0,-.105,-.08,1.48,.49,.142);
    piece(dash,panel,gauges,0,0,0);
    const needles=[-.1232,.1232].map(x=>{
      const pivot=frame(dash,x,0,.007);
      piece(pivot,box,pointer,0,.043,0,.005,.086,.003);return pivot;
    });
    const wheel=frame(dash,0,-.217,.238);
    piece(wheel,ring,materials.solid,0,0,0,1,1,1,rubber);
    piece(wheel,box,materials.solid,0,0,0,.338,.044,.036,trim);
    piece(wheel,box,materials.solid,0,-.081,0,.04,.169,.032,alloy);
    batch(wheel);
    groups.set(car.id,{group,chassis,lamps,tails,wheels,distant,detail,dash,wheel,needles,r,belt});
  }
  return groups;
}

export function animateCar(model,car,game,camera,headlights) {
  const active=game?.driving===car.id,{group,wheels,r}=model;
  if(model.x!==car.x||model.z!==car.z||model.yaw!==car.yaw){
    const span=car.model.wheelbase,front=carPoint(car,0,-span/2),back=carPoint(car,0,span/2);
    const fy=walkHeightAt(front.x,front.z),by=walkHeightAt(back.x,back.z);
    group.position.set(car.x,(fy+by)/2+.055,car.z);group.rotation.set(Math.atan2(fy-by,span),car.yaw,0,'YXZ');
    model.x=car.x;model.z=car.z;model.yaw=car.yaw;
  }
  const near=active||game?.binoculars||camera.position.distanceToSquared(group.position)<110*110;
  const bump=car.bump,age=bump?game.elapsed-bump.at:Infinity;
  const rock=age<.65?Math.sin(age*22)*Math.exp(-age*7):0;
  model.chassis.rotation.set(active?car.bodyPitch:rock?rock*bump.pitch:0,0,active?car.bodyRoll:rock?rock*bump.roll:0);
  model.detail.visible=!!near;
  model.distant.visible=!near;
  model.dash.visible=active&&game.carView==='first'&&!game.binoculars;
  for(const {pivot,rim,front} of wheels){
    pivot.visible=!!near;
    if(!near)continue;
    if(front)pivot.rotation.y=active?car.steer*.42:0;
    rim.rotation.x=-(car.roll||0)/r;
  }
  model.lamps.emissiveIntensity=active&&game.flashlight?3:0;
  model.tails.emissiveIntensity=active&&car.braking ? 3 : active ? .64 : .19;
  if(!active)return;
  model.wheel.rotation.z=car.steer*1.6;
  model.needles[0].rotation.z=2.35-Math.abs(car.speed)*3.6/dialMax*4.7;
  model.needles[1].rotation.z=2.35-car.revs*4.7;
  const target=carPoint(car,0,-35);
  headlights.position.set(0,model.belt-.115,-car.model.length/2-.16).applyQuaternion(group.quaternion).add(group.position);
  headlights.target.position.set(target.x,walkHeightAt(target.x,target.z)+.6,target.z);
}
