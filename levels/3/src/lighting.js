import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { instances } from './visuals.js';

export function buildStreetLighting(scene,sites,materials,glowMap,accentEmitters=[]){
  const group=new THREE.Group();group.name='ornamental-street-lighting';scene.add(group);
  const iron=new THREE.MeshStandardMaterial({color:0x202929,metalness:.7,roughness:.5,
    normalMap:materials.concrete.normalMap,normalScale:new THREE.Vector2(.12,.12)});
  const bronze=new THREE.MeshStandardMaterial({color:0x70634b,metalness:.7,roughness:.5});
  const glass=new THREE.MeshStandardMaterial({color:0xd9dfd4,emissive:0xffe6c6,
    emissiveIntensity:0,roughness:.32,metalness:.03});
  const globeGeometry=new THREE.SphereGeometry(1,10,7),globes=[],emitters=[],foundations=[];
  function lathe(profile){
    return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),10);
  }
  function tube(points,radius){
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),8,radius,4,false);
  }
  function merged(parts){
    const geometry=mergeGeometries(parts);parts.forEach(p=>p.dispose());return geometry;
  }
  for(const kind of ['promenade','street']){
    const parts=[],trim=[],heads=kind==='promenade'?[[0,4.23]]:[[-.85,4.15],[.85,4.15]];
    parts.push(lathe([[.32,0],[.32,.1],[.27,.15],[.27,.23],[.21,.3],[.2,.72],[.15,.91],
      [.15,1.05],[.21,1.09],[.21,1.16],[.14,1.2],[.105,1.4],[.078,3.47],
      [.12,3.53],[.12,3.64],[.27,3.7],[.29,3.76],[.24,3.8],[.12,3.83]]));
    parts.push(new THREE.BoxGeometry(.64,.1,.64).translate(0,.05,0));
    for(let i=0;i<6;i++){
      const angle=i/6*Math.PI*2;
      parts.push(new THREE.CylinderGeometry(.009,.013,1.95,4).translate(Math.cos(angle)*.095,2.38,Math.sin(angle)*.095));
    }
    for(let i=0;i<4;i++){
      const scroll=tube([[.2,.23,0],[.33,.4,0],[.28,.6,0],[.16,.72,0],[.13,.91,0],[.23,1.01,0],[.25,.91,0]],.028);
      parts.push(scroll.rotateY(i*Math.PI/2));
    }
    for(const [radius,y]of[[.265,.23],[.205,1.13],[.12,3.6],[.28,3.76]])
      trim.push(new THREE.TorusGeometry(radius,.012,4,10).rotateX(Math.PI/2).translate(0,y,0));
    if(kind==='street'){
      for(const side of [-1,1]){
        parts.push(tube([[0,3.45,0],[side*.25,3.28,0],[side*.65,3.4,0],[side*.85,3.75,0]],.045));
        parts.push(tube([[side*.05,3.72,0],[side*.4,3.64,0],[side*.5,3.5,0],[side*.34,3.46,0],[side*.31,3.55,0]],.024));
      }
      parts.push(lathe([[.12,3.8],[.13,3.88],[.06,3.94],[.06,4.02],[0,4.16]]));
    }
    for(const [x,y]of heads){
      parts.push(lathe([[0,0],[.16,0],[.28,.07],[.28,.11],[.14,.16]]).translate(x,y-.51,0));
      parts.push(lathe([[.18,0],[.19,.04],[.12,.08],[.09,.15],[.065,.19],[.065,.24],[0,.3]]).translate(x,y+.35,0));
      parts.push(new THREE.TorusGeometry(.334,.016,4,10).rotateX(Math.PI/2).translate(x,y,0));
      for(const angle of [0,Math.PI/2])
        parts.push(new THREE.TorusGeometry(.334,.012,4,10).scale(1,1.2,1).rotateY(angle).translate(x,y,0));
    }
    const positions=sites.filter(p=>p.kind===kind).map(p=>({x:p.x,y:p.y,z:p.z,ry:p.yaw,sx:p.scale,sy:p.scale,sz:p.scale}));
    instances(group,merged(parts),iron,positions,false).name=`${kind}-lamp-posts`;
    instances(group,merged(trim),bronze,positions,false).name=`${kind}-lamp-trim`;
    for(const p of sites.filter(p=>p.kind===kind)){
      foundations.push({x:p.x,y:(p.bottom+p.y)/2,z:p.z,sx:.84*p.scale,sy:p.y-p.bottom,sz:.84*p.scale});
      for(const [x,y]of heads){
        const position=new THREE.Vector3(p.x+Math.cos(p.yaw)*x*p.scale,p.y+y*p.scale,p.z-Math.sin(p.yaw)*x*p.scale);
        globes.push({x:position.x,y:position.y,z:position.z,sx:.33*p.scale,sy:.4*p.scale,sz:.33*p.scale});
        emitters.push({position,fixture:p.id,kind,distance:Infinity});
      }
    }
  }
  instances(group,new THREE.BoxGeometry(1,1,1),materials.stone,foundations,false).name='street-lamp-foundations';
  const bulbs=instances(group,globeGeometry,glass,globes,false);bulbs.name='street-lamp-globes';bulbs.receiveShadow=false;
  const haloGeometry=new THREE.BufferGeometry();
  haloGeometry.setAttribute('position',new THREE.Float32BufferAttribute(emitters.flatMap(e=>e.position.toArray()),3));
  const halos=new THREE.Points(haloGeometry,new THREE.PointsMaterial({map:glowMap,color:0xffe4bc,
    size:2.1,transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending}));
  halos.name='street-lamp-halos';halos.visible=false;group.add(halos);
  emitters.push(...accentEmitters);
  // Keep the powered light count fixed as the camera moves so shaders never recompile mid-drive.
  const streetLights=Array.from({length:6},(_,i)=>{
    const light=new THREE.PointLight(0xffdfb1,0,27,1.7);
    light.name=`street-light-${i}`;light.visible=false;scene.add(light);return light;
  });
  const lastSortPos=new THREE.Vector3(1e9,1e9,1e9);let wasPowered=false;
  function animateStreetLighting(camera,power){
    glass.emissiveIntensity=power*3.2;halos.visible=power>0;halos.material.opacity=power*.2;
    const powered=power>0;
    if(powered&&(!wasPowered||lastSortPos.distanceToSquared(camera.position)>2.25)){
      lastSortPos.copy(camera.position);
      for(const e of emitters)e.distance=e.position.distanceToSquared(camera.position);
      emitters.sort((a,b)=>a.distance-b.distance);
    }
    wasPowered=powered;
    for(const [i,light]of streetLights.entries()){
      const e=emitters[i],active=powered&&e&&e.distance<75*75;
      light.visible=powered;
      light.intensity=active?power*(e.intensity??(e.kind==='promenade'?85:65)):0;
      light.userData.fixture=active?e.fixture:null;
      if(active){light.position.copy(e.position);light.color.setHex(e.color??0xffdfb1);}
    }
  }
  return {streetLights,lampGroup:group,animateStreetLighting};
}
