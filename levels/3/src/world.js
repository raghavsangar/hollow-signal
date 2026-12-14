import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { LIGHTHOUSE, FIRE, FIRST_SIGHTING, KEY, GRID, GRID_GATE, SWITCH, RING_ROAD, PROMENADE, TERRACE_ROADS,
  ROADS, FOREST_PATH, WATER_LEVEL, TERRAIN_SIZE, TERRAIN_STEP, VALLEY_STAIRS, HILL_ROADS, STAIR_PATHS,
  pathDistance, actorFloor, carPoint, CAR_SPEED, roadGrade, heightAt, strobeActive, shorePoint, shoreDistance, randomGenerator, clamp } from './core.js';
import { MARINE_STRETCHES, WATERFRONT_PROPS, LANTERN_MARKET, marketArc, ENTRANCE_PATHS, VALLEY_LANDINGS, STAIR_TREADS, GRID_ROAD, EAST_CAMPUS, LAKE_STRETCH, walkHeightAt, distance } from './geography.js';
import { canvasTexture, signTexture, glowTexture, isolateFace, foliageTexture, mesh, instances } from './visuals.js';
import { buildArchitecture } from './architecture.js';
import { dockFloor } from './boat.js';
import { buildLaunch } from './boat-world.js';
import { buildStreetLighting } from './lighting.js';
import { buildMarket } from './market-world.js';
import { buildRidge } from './ridge-world.js';
import { buildStoryWorld } from './story-world.js';
import { buildTownAtmosphere } from './town-atmosphere.js';
import { buildResidents } from './residents-world.js';
import { buildTownWorld } from './town-world.js';
import { buildRuralWorld } from './rural-world.js';
import { buildEastCampusWorld } from './east-campus-world.js';
import { buildEastHighlandsWorld } from './east-highlands-world.js';
import { townNow } from './town-life.js';
import { batch } from './landmark-mesh.js';

export async function createScene(canvas, data, onProgress = () => {}) {
  const random = randomGenerator(96123), up = new THREE.Vector3(0, 1, 0);
  const box = new THREE.BoxGeometry(1, 1, 1), cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101d29); scene.fog = new THREE.FogExp2(0x18272c, 0.00065);
  const camera = new THREE.PerspectiveCamera(73, innerWidth / innerHeight, 0.06, 6500);
  camera.rotation.order = 'YXZ'; scene.add(camera);
  const loader = new THREE.TextureLoader(), materials = {};
  let loaded = 0;
  async function load(url, color = false) {
    const texture = await loader.loadAsync(url);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    onProgress(++loaded / 36); return texture;
  }
  await Promise.all(['ground', 'bark', 'wood', 'rock', 'concrete', 'asphalt', 'brick', 'plaster', 'roof', 'paving', 'stone'].map(async (name) => {
    const directory = ['asphalt', 'brick', 'plaster', 'roof', 'paving', 'stone'].includes(name) ? 'town' : 'assets';
    const [map, normalMap, roughnessMap] = await Promise.all([
      load(`/${directory}/${name}-color.jpg`, true), load(`/${directory}/${name}-normal.jpg`), load(`/${directory}/${name}-rough.jpg`),
    ]);
    materials[name] = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.92,
      normalScale: new THREE.Vector2(name === 'bark' ? 1.1 : 0.65, name === 'bark' ? 1.1 : 0.65) });
  }));
  const [faceImage, leafColor, leafAlpha] = await Promise.all([
    load('/assets/apparition-reference.jpg', true), load('/assets/pine-color.jpg', true), load('/assets/pine-alpha.jpg'),
  ]);
  const face = isolateFace(faceImage.image); faceImage.dispose();
  const leaf = foliageTexture(leafColor.image, leafAlpha.image, random); leafColor.dispose(); leafAlpha.dispose();
  const glowMap = glowTexture();
  materials.paving.color.set(0xb77b61);
  const metal = new THREE.MeshStandardMaterial({ color: 0x343d3e, roughness: 0.73, metalness: 0.66 });
  const rust = new THREE.MeshStandardMaterial({ map: materials.wood.map, color: 0x594a35, roughness: 0.88, metalness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x29414a, metalness: 0.4, roughness: 0.18 });
  const warmWindows = new THREE.MeshStandardMaterial({ color: 0x303b3c, emissive: 0xffc880, emissiveIntensity: 0, roughness: 0.25 });
  const stucco=canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#dedbd1';ctx.fillRect(0,0,s,s);
    for(let i=0;i<18000;i++){
      ctx.fillStyle=i%3?'#64594c10':'#ffffff32';ctx.fillRect(random()*s,random()*s,1+random()*5,1+random()*5);
    }
    for(let i=0;i<45;i++){ctx.fillStyle='#81726112';ctx.fillRect(random()*s,random()*s,5+random()*30,1+random()*160);}
  });stucco.wrapS=stucco.wrapT=THREE.RepeatWrapping;
  const whitePaint = new THREE.MeshStandardMaterial({ map: stucco, normalMap: materials.plaster.normalMap,
    roughnessMap: materials.plaster.roughnessMap, color: 0xb9b8a5 });
  const moonDir = new THREE.Vector3(300,390,-1800);
  const moonOffset = moonDir.clone().normalize().multiplyScalar(4500);
  const moonlight = new THREE.DirectionalLight(0xabc8e0, 1.7); moonlight.position.copy(moonDir); scene.add(moonlight);
  const hemisphere = new THREE.HemisphereLight(0x829fb9, 0x3e4638, 1.3); scene.add(hemisphere);
  const skyUniforms = { time: { value: 0 }, shoreGlow:{value:0} };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 40, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 dir;uniform float time;uniform float shoreGlow;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      vec2 hash2(vec2 p){return vec2(hash(p+1.7),hash(p+9.3));}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      float starLayer(vec2 uv,float scale,float thresh,float radius,float t){
        vec2 g=uv*scale,id=floor(g),f=fract(g)-(.22+.56*hash2(id));
        float h=hash(id+3.1),on=step(thresh,h),tw=.74+.26*sin(t*(1.4+h*2.3)+h*62.8);
        float d=length(f)/radius;
        return exp(-d*d*4.5)*on*tw*smoothstep(thresh,1.,h);
      }
      void main(){vec3 d=normalize(dir);float h=max(d.y,0.);vec2 p=d.xz/(h+.22)*2.+time*.001;
      float clouds=noise(p)*.5+noise(p*3.1)*.25+noise(p*9.)*.125;
      float cloudCover=smoothstep(.42,.80,clouds)*.68;
      vec3 c=mix(vec3(.065,.11,.15),vec3(.004,.010,.025),pow(max(h,1e-4),.5));
      vec3 ad=abs(d);
      vec2 suv=ad.x>ad.y&&ad.x>ad.z?d.yz/ad.x:ad.y>ad.z?d.xz/ad.y:d.xy/ad.z;
      float fid=ad.x>ad.y&&ad.x>ad.z?(d.x>0.?1.:2.):ad.y>ad.z?(d.y>0.?3.:4.):(d.z>0.?5.:6.);
      vec2 fuv=suv+vec2(fid*13.7,fid*7.1);
      float band=pow(max(0.,1.-abs(dot(d,normalize(vec3(.38,.48,-.78))))*2.2),2.);
      float dust=noise(d.xz*2.8+d.y*1.9)*.60+noise(d.xy*5.4-d.z*3.1)*.40;
      float clearSky=smoothstep(.02,.2,h)*(1.-cloudCover*.85);
      c+=vec3(.055,.085,.17)*band*(.35+.65*dust)*clearSky;
      float s1=starLayer(fuv,230.,.83-band*.05,.16,time);
      float s2=starLayer(fuv+29.,125.,.89-band*.04,.17,time*1.3);
      float s3=starLayer(fuv+57.,64.,.955,.19,time*.9);
      vec3 tint1=mix(vec3(.75,.86,1.),vec3(1.,.91,.76),hash(floor(fuv*125.)));
      c+=(vec3(.8,.9,1.)*s1*.9+tint1*s2*1.5+vec3(1.,.97,.9)*s3*2.4)*clearSky;
      c=mix(c,vec3(.05,.07,.095),cloudCover);
      vec3 dusk=mix(vec3(.095,.12,.19),vec3(.027,.043,.15),smoothstep(0.,.55,h));
      c=mix(c,dusk*(.82+clouds*.32),shoreGlow*.72);gl_FragColor=vec4(c,1.);}`,
  })); scene.add(sky);
  const moonTexture=canvasTexture(1024,(ctx,s)=>{
    ctx.beginPath();ctx.arc(s/2,s/2,s*.485,0,Math.PI*2);ctx.clip();
    const light=ctx.createRadialGradient(s*.38,s*.32,s*.03,s*.45,s*.48,s*.6);
    light.addColorStop(0,'#e1e4ce');light.addColorStop(.7,'#c1cbbd');light.addColorStop(1,'#667d83');
    ctx.fillStyle=light;ctx.fillRect(0,0,s,s);
    for(let i=0;i<1400;i++){
      const x=random()*s,y=random()*s,r=(i<22?30+random()*100:2+random()*18);
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=i<22?'#566a7730':'#4c66771b';ctx.fill();
      ctx.beginPath();ctx.arc(x-r*.08,y+r*.08,r*.85,.15,Math.PI*.95);ctx.strokeStyle='#f0ecce35';ctx.lineWidth=1+ r*.07;ctx.stroke();
    }
  });
  const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:moonTexture,color:0xe9f2ee,fog:false,depthWrite:false}));
  moon.scale.set(506,506,1);moon.name='cratered-moon';scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0x91abb9,
    blending: THREE.AdditiveBlending, opacity: 0.18, depthWrite: false, fog: false }));
  moonGlow.scale.set(1085, 1085, 1); scene.add(moonGlow);
  const terrain = new THREE.PlaneGeometry(TERRAIN_SIZE,TERRAIN_SIZE,TERRAIN_SIZE/TERRAIN_STEP,TERRAIN_SIZE/TERRAIN_STEP).rotateX(-Math.PI / 2);
  const vertices = terrain.attributes.position, tints = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i), y = heightAt(x, z);
    vertices.setY(i, y);
    const a = Math.atan2(z / LAKE_STRETCH, x), s = shoreDistance(x, z);
    const sandBeach = a >= -1.515 && a <= -0.960 && s >= -2 && s <= 28.5;
    const color = new THREE.Color(sandBeach ? 0xe8cb72 : s < 10 ? 0x878a72 : 0x8d9878);
    color.multiplyScalar(0.84 + random() * 0.16); tints.push(color.r, color.g, color.b);
  }
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3)); terrain.computeVertexNormals();
  for (const texture of [materials.ground.map, materials.ground.normalMap, materials.ground.roughnessMap]) texture.repeat.set(310, 310);
  materials.ground.vertexColors = true;
  const ground = mesh(scene, terrain, materials.ground, 0, 0, 0); ground.name = 'town-terrain'; ground.castShadow = false;
  const ridgePositions=[],ridgeUV=[],ridgeIndices=[],alpineIndices=[],ridgeTints=[],sectors=360,rings=64;
  const woods=new THREE.Color(0x43553f),shale=new THREE.Color(0x55564d),granite=new THREE.Color(0x65665e),slope=new THREE.Color();
  const peaks=[[-2120,-990,760,740],[-1700,-1610,1070,890],[-1340,-1850,820,650],[-1040,-2130,960,760],
    [1340,-110,175,420],[1450,155,225,460],[1380,415,195,440],[1610,-40,290,560],[1680,320,315,580],
    [1860,-220,420,1200],[2150,190,490,1450],[1940,680,430,1250]];
  for(let ring=0;ring<=rings;ring++)for(let i=0;i<=sectors;i++){
    const a=i/sectors*Math.PI*2,ang=a>Math.PI?a-Math.PI*2:a,ca=Math.cos(a),sa=Math.sin(a),t=ring/rings;
    const t1=616/Math.max(Math.abs(ca),Math.abs(sa));
    const tEast=ca>.08?Math.min(1205/ca,sa>=0?590/Math.max(sa,1e-4):-255/Math.min(sa,-1e-4)):0;
    const edge=Math.max(t1,tEast),farR=Math.max(3000,edge+1600);
    const r=edge+t*(farR-edge),x=ca*r,z=sa*r;
    const boundaryHeight=heightAt(ca*edge,sa*edge);
    const ezRaw=ca>0?clamp(Math.min((ang+0.42)/0.18,(0.95-ang)/0.18),0,1):0;
    const ez=ezRaw*ezRaw*(3-2*ezRaw);
    const distant=(180+(122-180)*ez)+Math.sin(a*5+t*3)*(1-ez*.5)*35+Math.cos(a*9-t*5)*(1-ez*.5)*22;
    const lift=Math.max(0,...peaks.map(([cx,cz,h,w])=>{
      const d=clamp(1-Math.hypot((x-cx)*(ez?.95:1.13),z-cz)/w,0,1);
      return h*d*d*(3-2*d);
    }));
    const strata=Math.sin(x*.028+z*.016)*Math.cos(z*.035)+(ez?.12:.45)*Math.sin(x*.075-z*.043);
    const ramp=Math.min(1,t*(ez?4.5:3));
    const y=boundaryHeight*(1-ramp)+distant*ramp+lift+strata*Math.min(ez?14:45,lift*(ez?.06:.17));
    if(ez>.5){
      slope.setHex(0x2a4d2c).lerp(new THREE.Color(0x1b3320),clamp(lift/450+strata*.05,0,1)).multiplyScalar(.92+strata*.05);
    }else{
      slope.copy(woods).lerp(shale,clamp((lift-70)/390+strata*.05,0,1))
        .lerp(granite,clamp((lift-360)/550+strata*.06,0,1)).multiplyScalar(.94+strata*.035);
    }
    ridgeTints.push(slope.r,slope.g,slope.b);
    ridgePositions.push(x,y-1,z);ridgeUV.push(x/12,z/12);
    if(ring&&i){const stride=sectors+1,n=ring*stride+i;
      (lift>15||ez>.5?alpineIndices:ridgeIndices).push(n-stride-1,n-1,n-stride,n-stride,n-1,n);}
  }
  const ridgeGeometry=new THREE.BufferGeometry();
  ridgeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(ridgePositions,3));
  ridgeGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(ridgeUV,2));
  ridgeGeometry.setAttribute('color',new THREE.Float32BufferAttribute(ridgeTints,3));
  ridgeGeometry.setIndex(ridgeIndices.concat(alpineIndices));ridgeGeometry.computeVertexNormals();
  ridgeGeometry.addGroup(0,ridgeIndices.length,0);ridgeGeometry.addGroup(ridgeIndices.length,alpineIndices.length,1);
  const ridgeMaterial=materials.rock.clone();ridgeMaterial.vertexColors=true;ridgeMaterial.side=THREE.DoubleSide;
  const mountainSnow={value:0},mountainHaze={color:{value:new THREE.Color(0x52646c)},amount:{value:.32}};
  const alpine=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,
    normalMap:materials.rock.normalMap,normalScale:new THREE.Vector2(.30,.30),emissive:0x10181d,emissiveIntensity:.08,fog:false});
  alpine.onBeforeCompile=shader=>{
    shader.uniforms.mountainSnow=mountainSnow;
    shader.uniforms.hazeColor=mountainHaze.color;
    shader.uniforms.hazeAmount=mountainHaze.amount;
    shader.vertexShader='varying vec4 vMtnSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vMtnSite=vec4(position,normal.y);');
    shader.fragmentShader='uniform float mountainSnow,hazeAmount;\nuniform vec3 hazeColor;\nvarying vec4 vMtnSite;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       float mSnow=mountainSnow*smoothstep(220.,480.,vMtnSite.y)*smoothstep(.04,.42,vMtnSite.w);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.88,.93),mSnow);`)
      .replace('#include <tonemapping_fragment>',
      `float altFade=1.-.24*smoothstep(220.,780.,vMtnSite.y);
       float baseMist=smoothstep(155.,66.,vMtnSite.y)*.55;
       gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeColor,clamp(hazeAmount*altFade+baseMist,0.,.94));
       #include <tonemapping_fragment>`);
  };
  alpine.customProgramCacheKey=()=>'alpine-seasonal-snow-haze';
  mesh(scene,ridgeGeometry,[ridgeMaterial,alpine],0,0,0).castShadow=false;
  function surfaceHeight(x,z) {
    const step=TERRAIN_STEP,stride=TERRAIN_SIZE/step+1;
    const x0=Math.floor(x/step)*step,z0=Math.floor(z/step)*step,u=(x-x0)/step,v=(z-z0)/step;
    if(x0<-TERRAIN_SIZE/2||x0>=TERRAIN_SIZE/2||z0<-TERRAIN_SIZE/2||z0>=TERRAIN_SIZE/2)return heightAt(x,z);
    const i=(x0+TERRAIN_SIZE/2)/step+(z0+TERRAIN_SIZE/2)/step*stride;
    const a=vertices.getY(i),b=vertices.getY(i+1),c=vertices.getY(i+stride),d=vertices.getY(i+stride+1);
    return u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  function ribbon(path, width, material, offset = 0.03) {
    const points=[path[0]];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],count=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.75);
      for(let j=1;j<=count;j++)points.push({x:a.x+(b.x-a.x)*j/count,z:a.z+(b.z-a.z)*j/count});
    }
    const positions = [], uv = [], indices = [];
    const columns=Math.ceil(width/.75),stride=columns+1;let length = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, norm = Math.hypot(dx, dz) || 1;
      if (i) length += Math.hypot(points[i].x - a.x, points[i].z - a.z);
      for (let col=0;col<=columns;col++) {
        const sign=col/columns*2-1;
        const x = points[i].x + dz / norm * width / 2 * sign, z = points[i].z - dx / norm * width / 2 * sign;
        const tile=material===materials.paving?2:4;
        positions.push(x, surfaceHeight(x, z) + offset, z); uv.push(col/columns*width/tile, length/tile);
        if(i&&col){const j=i*stride+col;indices.push(j-stride-1,j-1,j-stride,j-stride,j-1,j);}
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const road = mesh(scene, geometry, material, 0, 0, 0); road.castShadow = false; return road;
  }
  const roadCells=new Map(),roadSamples=new Map();
  for(const path of ROADS)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    for(let x=Math.floor(Math.min(a.x,b.x)-6);x<=Math.ceil(Math.max(a.x,b.x)+6);x++)
      for(let z=Math.floor(Math.min(a.z,b.z)-6);z<=Math.ceil(Math.max(a.z,b.z)+6);z++)
        roadCells.set(`${x},${z}`,[x,z]);
  }
  function roadSample(x,z) {
    const key=`${x},${z}`;
    if(!roadSamples.has(key)){
      const gb=EAST_CAMPUS.bridgeDeck?.(x,z,1.5);
      roadSamples.set(key,{x,z,y:gb?gb.y:surfaceHeight(x,z),d:roadGrade(x,z).distance});
    }
    return roadSamples.get(key);
  }
  function roadSurface(width,material,offset) {
    const positions=[],uv=[],indices=[],ids=new Map(),radius=width/2;
    function vertex(p) {
      const key=`${p.x.toFixed(5)},${p.z.toFixed(5)}`;
      if(!ids.has(key)){
        ids.set(key,positions.length/3);
        positions.push(p.x,p.y+offset,p.z);uv.push(p.x/4,p.z/4);
      }
      return ids.get(key);
    }
    // Clip the whole road network on shared terrain triangles, rather than stacking ribbons at joins.
    for(const [x,z]of roadCells.values()){
      const a=roadSample(x,z),b=roadSample(x+1,z),c=roadSample(x,z+1),d=roadSample(x+1,z+1);
      for(const triangle of [[a,c,b],[b,c,d]]){
        const cx=(triangle[0].x+triangle[1].x+triangle[2].x)/3,cz=(triangle[0].z+triangle[1].z+triangle[2].z)/3;
        if(EAST_CAMPUS.bridgeDeck?.(cx,cz,-0.4))continue;
        const polygon=[];
        for(let i=0;i<3;i++){
          const start=triangle[(i+2)%3],end=triangle[i];
          if((start.d<=radius)!==(end.d<=radius)){
            const t=(radius-start.d)/(end.d-start.d);
            polygon.push({x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t,z:start.z+(end.z-start.z)*t});
          }
          if(end.d<=radius)polygon.push(end);
        }
        if(polygon.length<3)continue;
        const first=vertex(polygon[0]);
        for(let i=1;i<polygon.length-1;i++)indices.push(first,vertex(polygon[i]),vertex(polygon[i+1]));
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const road=mesh(scene,geometry,material,0,0,0);road.castShadow=false;return road;
  }
  roadSurface(10.5,materials.concrete,.075).name='road-shoulder';
  roadSurface(8.5,materials.asphalt,.13).name='town-road';
  roadCells.clear();roadSamples.clear();
  const roadLines = [];
  ribbon(PROMENADE.slice(34, 392), 3.5, materials.concrete, 0.08);
  ribbon(PROMENADE.slice(432).concat(PROMENADE.slice(0, 33)), 3.5, materials.concrete, 0.08);
  const trailMaterial=materials.ground.clone();trailMaterial.vertexColors=false;trailMaterial.color.set(0x88785b);
  for(const key of ['map','normalMap','roughnessMap']){trailMaterial[key]=materials.ground[key].clone();trailMaterial[key].repeat.set(1,1);}
  ribbon(FOREST_PATH, 4, trailMaterial, 0.12);
  ribbon(GRID_ROAD, 4, trailMaterial, 0.12).name='forest-feeder-trail';
  for(const road of [...TERRACE_ROADS,...HILL_ROADS])for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    for(let d=0;d<len;d+=7){
      const p={x:a.x+dx*d/len,z:a.z+dz*d/len},q={x:a.x+dx*Math.min(d+2.8,len)/len,z:a.z+dz*Math.min(d+2.8,len)/len};
      const y0=EAST_CAMPUS.bridgeDeck?.(p.x,p.z,1)?.y??surfaceHeight(p.x,p.z);
      const y1=EAST_CAMPUS.bridgeDeck?.(q.x,q.z,1)?.y??surfaceHeight(q.x,q.z);
      const start=new THREE.Vector3(p.x,y0+.19,p.z);
      const end=new THREE.Vector3(q.x,y1+.19,q.z),v=end.clone().sub(start);
      roadLines.push({x:(start.x+end.x)/2,y:(start.y+end.y)/2,z:(start.z+end.z)/2,sx:.13,sy:.016,sz:v.length(),
        q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),v.normalize())});
    }
  }
  instances(scene, box, new THREE.MeshStandardMaterial({ color: 0xb9b398, roughness: 0.95 }), roadLines, false);
  const treadTransform=t=>({x:t.x,z:t.z,y:t.y-(t.thickness??.24)/2,sx:t.width,sy:t.thickness??.24,sz:t.depth,ry:Math.atan2(t.dx,t.dz)});
  const parapets=[],rails=[],stairs=STAIR_TREADS.filter(t=>t.id.startsWith('valley-stair-')).map(treadTransform);
  const hillRails=[];
  for(const path of HILL_ROADS)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(pathDistance(b,TERRACE_ROADS)<9)continue;
    for(const side of [-1,1]){
      const x=a.x+dz/len*side*5.45,z=a.z-dx/len*side*5.45;
      const xx=b.x+dz/len*side*5.45,zz=b.z-dx/len*side*5.45;
      const y=heightAt(x,z),yy=heightAt(xx,zz),v=new THREE.Vector3(xx-x,yy-y,zz-z);
      hillRails.push({x:(x+xx)/2,y:(y+yy)/2+.95,z:(z+zz)/2,sx:.12,sy:.2,sz:v.length()+.04,
        q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),v.normalize())});
      if(i%2===0)hillRails.push({x,z,y:y+.5,sx:.1,sy:1.05,sz:.1});
    }
  }
  instances(scene,box,metal,hillRails,false).name='hill-road-crash-barriers';
  function stairEdge(a,b){
    const vector=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),length=vector.length();
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),vector.normalize());
    parapets.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:(a.y+b.y)/2+.13,sx:.15,sy:.15,sz:length+.02,q});
    for(const y of [.65,1.05])rails.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:(a.y+b.y)/2+y,sx:.055,sy:.055,sz:length+.02,q});
    for(const p of [a,b])rails.push({...p,y:p.y+.55,sx:.055,sy:1.1,sz:.055});
  }
  for(const s of VALLEY_STAIRS){
    const landings=new Map(VALLEY_LANDINGS.filter(l=>l.stair===s.id&&roadGrade(l.x,l.z).distance>8&&
      l.outline.every(p=>roadGrade(p.x,p.z).distance>7.5)).map(l=>[l.index,l]));
    for(const landing of landings.values()){
      const shape=new THREE.Shape(landing.outline.map(p=>new THREE.Vector2(p.x,-p.z)));
      const geometry=new THREE.ExtrudeGeometry(shape,{depth:.24,bevelEnabled:false}).rotateX(-Math.PI/2);
      geometry.translate(0,landing.y-.16,0);
      const slab=mesh(scene,geometry,materials.stone,0,0,0);slab.name=landing.id;slab.userData.stairLanding=true;slab.castShadow=false;
      for(let i=0;i<landing.outline.length;i++){
        const a=landing.outline[i],b=landing.outline[(i+1)%landing.outline.length],openings=[];
        for(const opening of [landing.entry,landing.exit]){
          const length=distance(opening,landing),ux=(opening.x-landing.x)/length,uz=(opening.z-landing.z)/length;
          const along=p=>(p.x-landing.x)*ux+(p.z-landing.z)*uz;
          const across=p=>(p.x-landing.x)*uz-(p.z-landing.z)*ux,half=s.width/2+.01;
          let from=0,to=1;
          for(const [start,end]of[[along(a),along(b)],[half-across(a),half-across(b)],[half+across(a),half+across(b)]]){
            const slope=end-start;
            if(Math.abs(slope)<1e-8){if(start<0)to=-1;}
            else if(slope>0)from=Math.max(from,-start/slope);
            else to=Math.min(to,-start/slope);
          }
          if(to>from)openings.push([from,to]);
        }
        const point=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:landing.y});
        let from=0;
        // A flight opening can occupy only part of a longer landing edge.
        for(const [start,end]of openings.sort((a,b)=>a[0]-b[0])){
          if(start-from>.001)stairEdge(point(from),point(start));
          from=Math.max(from,end);
        }
        if(1-from>.001)stairEdge(point(from),point(1));
      }
    }
    for(let segment=1;segment<s.path.length;segment++){
      const a=landings.get(segment-1)?.exit||s.path[segment-1],b=landings.get(segment)?.entry||s.path[segment];
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
      const sections=Math.ceil(length/1.5);
      for(let i=0;i<sections;i++)for(const side of [-1,1]){
        const t=i/sections,u=(i+1)/sections,nx=dz/length*side*s.width/2,nz=-dx/length*side*s.width/2;
        const p={x:a.x+dx*t+nx,z:a.z+dz*t+nz,y:heightAt(a.x+dx*t,a.z+dz*t)};
        const q={x:a.x+dx*u+nx,z:a.z+dz*u+nz,y:heightAt(a.x+dx*u,a.z+dz*u)};
        if(roadGrade(p.x,p.z).distance>5.4&&roadGrade(q.x,q.z).distance>5.4)stairEdge(p,q);
      }
    }
  }
  instances(scene,box,materials.stone,parapets,false).name='hillside-stair-parapets';
  instances(scene,box,metal,rails,false).name='valley-guardrails';
  instances(scene,box,materials.stone,stairs,false).name='public-valley-stairs';
  for(const access of ENTRANCE_PATHS){
    const group=new THREE.Group(),treads=STAIR_TREADS.filter(t=>t.id===access.id).map(treadTransform),edges=[];
    const edgeHeight=access.landings?walkHeightAt:heightAt;
    group.name=access.id;group.userData.building=access.building;scene.add(group);
    for(let segment=1;segment<access.path.length;segment++){
      const a=access.path[segment-1],b=access.path[segment],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      const count=Math.max(1,Math.ceil(Math.abs(b.y-a.y)/.16),Math.ceil(len/.3));
      const steep=Math.abs(b.y-a.y)/len>.12,walkway=[];
      const restingLanding=access.landings&&!steep&&segment>1&&segment<access.path.length-1;
      for(let i=0;i<=count;i++){
        const t=i/count,x=a.x+dx*t,z=a.z+dz*t;
        if(roadGrade(x,z).distance<5.4)continue;
        if(!steep){walkway.push({x,z});continue;}
      }
      if(walkway.length>1&&!restingLanding)group.add(ribbon(walkway,access.width,materials.paving,.14));
      if(steep||access.landings&&segment>1&&segment<access.path.length-1){
        const sections=Math.ceil(len/1.5);
        for(let i=0;i<sections;i++)for(const side of [-1,1]){
          const t=i/sections,u=(i+1)/sections,nx=dz/len*side*(access.width/2+.06),nz=-dx/len*side*(access.width/2+.06);
          const x=a.x+dx*t+nx,z=a.z+dz*t+nz,xx=a.x+dx*u+nx,zz=a.z+dz*u+nz;
          if(roadGrade(x,z).distance<5.4)continue;
          const y=edgeHeight(a.x+dx*t,a.z+dz*t),yy=edgeHeight(a.x+dx*u,a.z+dz*u);
          const direction=new THREE.Vector3(xx-x,yy-y,zz-z);
          edges.push({x,z,y:y+.55,sx:.055,sy:1.1,sz:.055},
            {x:(x+xx)/2,z:(z+zz)/2,y:(y+yy)/2+1.05,sx:.065,sy:.065,sz:direction.length()+.04,
              q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),direction.normalize())});
        }
      }
    }
    const steps=instances(group,box,materials.stone,treads,false);if(steps)steps.name='entrance-stair-treads';
    if(!access.id.startsWith('pine-shrine-')&&access.id!=='chapel-approach'){
      const handrails=instances(group,box,metal,edges,false);if(handrails)handrails.name='entrance-handrails';
    }
    group.userData.stairCount=treads.length;
  }
  const waterfront=new THREE.Group();waterfront.name='marine-drive';scene.add(waterfront);
  const shoreRails=[],benchWood=[],benchFrames=[],planters=[],greenery=[],bollards=[];
  for(const [from,to]of MARINE_STRETCHES){
    const spans=from<.41&&to>.41?[[from,.391],[.429,to]]:[[from,to]];
    for(const [a0,a1]of spans){
      const n=Math.max(8,Math.round((a1-a0)*96/(to-from)));
      ribbon(Array.from({length:n+1},(_,i)=>shorePoint(a0+(a1-a0)*i/n,11)),8,materials.paving,.15).name='brick-waterfront-promenade';
    }
    const count=Math.ceil((to-from)*355/2.5);
    for(let i=0;i<=count;i++){
      const a=from+(to-from)*i/count,p=shorePoint(a,6.5),y=heightAt(p.x,p.z);
      if(marketArc(a)||dockFloor(p.x,p.z,1.35)!==null||Math.abs(a-0.41)<0.015)continue;
      shoreRails.push({x:p.x,z:p.z,y:y+.65,sx:.09,sy:1.3,sz:.09});
      if(i<count){
        const next=shorePoint(from+(to-from)*(i+1)/count,6.5),ny=heightAt(next.x,next.z);
        for(const h of [.45,.85,1.3]){
          const v=new THREE.Vector3(next.x-p.x,ny-y,next.z-p.z);
          shoreRails.push({x:(p.x+next.x)/2,z:(p.z+next.z)/2,y:(y+ny)/2+h,sx:.055,sy:v.length(),sz:.055,
            q:new THREE.Quaternion().setFromUnitVectors(up,v.normalize())});
        }
      }
    }
  }
  for(const b of WATERFRONT_PROPS){
    const by=walkHeightAt(b.x,b.z),ry=b.angle;
    if(b.kind==='bench'){
      const add=(list,x,h,z,sx,sy,sz)=>list.push({x:b.x+x*Math.cos(ry)+z*Math.sin(ry),
        z:b.z-x*Math.sin(ry)+z*Math.cos(ry),y:by+h,sx,sy,sz,ry});
      for(let slat=0;slat<5;slat++){
        add(benchWood,0,.52,-.4+slat*.16,2.4,.08,.13);
        add(benchWood,0,.8+slat*.1,-.5,2.4,.075,.09);
      }
      for(const x of [-.9,.9])add(benchFrames,x,.4,0,.09,.8,.85);
    }else if(b.kind==='planter'){
      planters.push({x:b.x,y:by+.45,z:b.z,sx:1,sy:.9,sz:1});
      greenery.push({x:b.x,y:by+1,z:b.z,sx:.7,sy:.5,sz:.7});
    }else if(b.kind==='bollard'){
      bollards.push({x:b.x,y:by+.45,z:b.z,sx:.12,sy:.9,sz:.12});
    }else{
      const g=new THREE.Group();g.position.set(b.x,by,b.z);g.rotation.y=ry;waterfront.add(g);
      if(b.kind==='newsbox'){
        mesh(g,box,rust,0,.7,0,1.5,1.4,.7);
        const newspaper=new THREE.MeshStandardMaterial({map:signTexture('THE SHORE','NORTH FEEDER / OUTAGE','#c4b897','#283435',2.4),roughness:.9});
        mesh(g,new THREE.PlaneGeometry(1.25,.65),newspaper,0,1,.36);
        mesh(g,box,metal,0,.5,.36,1.1,.15,.06);
        mesh(g,box,metal,0,1.45,0,1.7,.1,.9);
      }else{
        for(const x of [-.65,.65])mesh(g,new THREE.TorusGeometry(.35,.035,8,24),metal,x,.38,0);
        const frame=[[[-.65,.38,0],[0,.4,0]],[[0,.4,0],[-.25,1,0]],[[-.25,1,0],[-.65,.38,0]],
          [[-.25,1,0],[.45,1.02,0]],[[.45,1.02,0],[0,.4,0]],[[.45,1.02,0],[.65,.38,0]],
          [[.45,1.02,0],[.4,1.3,0]]];
        for(const [a,b]of frame){
          const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p);
          const tube=mesh(g,cylinder,rust,...p.clone().lerp(q,.5).toArray(),.025,v.length(),.025);
          tube.quaternion.setFromUnitVectors(up,v.normalize());
        }
        mesh(g,box,metal,-.25,1.06,0,.3,.07,.17);
        mesh(g,box,metal,.4,1.3,0,.09,.05,.6);
      }
    }
  }
  const railPaint=whitePaint.clone();railPaint.color.set(0xd8dcd1);
  const flagstones=materials.paving.clone();flagstones.color.set(0xc3b09e);
  ribbon(LANTERN_MARKET.path,15.2,flagstones,.18).name='market-flagstone-quay';
  instances(waterfront,box,railPaint,shoreRails,false);
  instances(waterfront,box,materials.wood,benchWood,false);instances(waterfront,box,metal,benchFrames,false);
  instances(waterfront,cylinder,materials.stone,planters,false);
  instances(waterfront,new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({color:0x52654b,roughness:1}),greenery,false);
  instances(waterfront,cylinder,metal,bollards,false);
  const lakePositions = [0, 0, 0], lakeIndices = [];
  for (let i = 0; i <= 192; i++) {
    const p = shorePoint(i / 192 * Math.PI * 2, 1.5);
    lakePositions.push(p.x, -p.z, 0);
    if (i) lakeIndices.push(0, i + 1, i);
  }
  const lakeGeometry = new THREE.BufferGeometry();
  lakeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lakePositions, 3));
  lakeGeometry.setIndex(lakeIndices); lakeGeometry.computeVertexNormals();
  const normalData = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4;
    normalData[i] = 128 + Math.sin(x * 0.18 + Math.sin(y * 0.09)) * 4;
    normalData[i + 1] = 128 + Math.cos(y * 0.13 + Math.cos(x * 0.07)) * 4;
    normalData[i + 2] = 252; normalData[i + 3] = 255;
  }
  const normals = new THREE.DataTexture(normalData, 256, 256);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping; normals.needsUpdate = true;
  const lake = new Water(lakeGeometry, { textureWidth: 256, textureHeight: 256, waterNormals: normals,
    sunDirection: moonOffset.clone().normalize(), sunColor: 0xcee2ee, waterColor: 0x174340, distortionScale: .45, fog: true });
  lake.name = 'stillwater-lake'; lake.rotation.x = -Math.PI / 2; lake.position.y = WATER_LEVEL; scene.add(lake);
  lake.material.uniforms.size.value = 1.1;
  const stoneEdges = [];
  for (let i = 0; i < 280; i++) {
    const a = i / 280 * Math.PI * 2, ang = a > Math.PI ? a - Math.PI * 2 : a;
    const p = shorePoint(a, 3 + random() * 2);
    const stone={ ...p, y: heightAt(p.x, p.z) - 0.25, sx: 1.1 + random(), sy: 0.7 + random() * 0.5, sz: 1.1 + random(), ry: random() * 6.28 };
    if(!marketArc(a)&&dockFloor(p.x,p.z,1.8)===null&&(ang<-1.52||ang>-0.96))stoneEdges.push(stone);
  }
  instances(scene, new THREE.IcosahedronGeometry(1, 1), materials.rock, stoneEdges, false);
  function label(parent, text, subtitle, x, y, z, w, h, color) {
    const material = new THREE.MeshStandardMaterial({ map: signTexture(text, subtitle, color,undefined,w/h), roughness: 0.8 });
    const sign = mesh(parent, new THREE.PlaneGeometry(w, h), material, x, y, z); sign.castShadow = false; return sign;
  }
  const {furnitureGroups,tower,lensMaterial,beaconSpot,beaconBeam,pickup,animateArchitecture,candleLights,homeLights}=buildArchitecture(scene,data,materials,metal,warmWindows,whitePaint);
  const storyWorld=buildStoryWorld(scene,materials,metal,glowMap,normals,moonOffset,lensMaterial);
  const strobe=new THREE.PointLight(0xdbedff,0,1800,1);strobe.name='lighthouse-strobe';
  strobe.position.copy(beaconSpot.position);strobe.visible=false;scene.add(strobe);
  const strobeHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0xd9edff,
    transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  strobeHalo.name='lighthouse-strobe-halo';strobeHalo.position.copy(strobe.position);strobeHalo.scale.set(85,85,1);
  strobeHalo.visible=false;scene.add(strobeHalo);
  const market=buildMarket(scene,materials,whitePaint,data.streetLamps);
  const animateRidge=buildRidge(scene,materials,whitePaint,warmWindows,data.trees.filter(t=>t.autumn),ribbon);
  const ruralWorld=buildRuralWorld(scene,materials);
  const eastCampusWorld=buildEastCampusWorld(scene,materials,whitePaint,ribbon,leaf);
  const eastHighlandsWorld=buildEastHighlandsWorld(scene,materials,whitePaint,ribbon,leaf,glowMap);
  const {streetLights,lampGroup,animateStreetLighting}=buildStreetLighting(scene,data.streetLamps,materials,glowMap,
    [...market.emitters,...ruralWorld.emitters,...eastCampusWorld.emitters,...eastHighlandsWorld.emitters]);
  const polesMesh=ruralWorld.root.getObjectByName('rural-utility-poles');
  const marketRoot=scene.getObjectByName('lantern-quay-market'),ridgeRoot=scene.getObjectByName('highmere-castle-precinct');
  const forestBranches=[],forestShrubs=[],forestChunks=[];
  let reflectionTime=0,reflectionInterval=0,reflectionView='',previousView='',generation=0,frame=0;
  function limitReflection(surface){
    const draw=surface.onBeforeRender,lastPos=new THREE.Vector3();let last=-Infinity,lastF=-10,seen=-1;
    surface.onBeforeRender=function(r,sc,cam){
      if(cam!==camera)return;
      if(seen===generation&&reflectionTime>=last&&(reflectionTime-last<reflectionInterval||(quality!=='high'&&frame-lastF<2))&&lastPos.distanceToSquared(cam.position)<25)return;
      seen=generation;last=reflectionTime;lastF=frame;lastPos.copy(cam.position);
      draw.call(this,r,sc,cam);
    };
  }
  const origLakeRender=lake.onBeforeRender,prevLights=[],prevCandles=[],prevHomes=[];
  lake.onBeforeRender=function(r,sc,cam){
    const prevLamps=lampGroup.visible,prevPoles=polesMesh?.visible,prevGrid=gridGroup.visible;
    const prevRural=ruralWorld.root.visible,prevEastVal=eastHighlandsWorld.valleyGroup.visible;
    const prevSchool=eastCampusWorld.schoolGroup.visible,prevSchoolSt=eastCampusWorld.schoolStairs.visible,prevFest=eastCampusWorld.festoonGroup.visible;
    const townPropsObj=scene.getObjectByName('town-life-props'),prevTownProps=townPropsObj?.visible;
    for(let i=0;i<streetLights.length;i++){prevLights[i]=streetLights[i].visible;streetLights[i].visible=false;}
    for(let i=0;i<candleLights.length;i++){prevCandles[i]=candleLights[i].visible;candleLights[i].visible=false;}
    for(let i=0;i<homeLights.length;i++){prevHomes[i]=homeLights[i].visible;homeLights[i].visible=false;}
    for(let i=0;i<forestBranches.length;i++)forestBranches[i].visible=false;
    for(let i=0;i<forestShrubs.length;i++)forestShrubs[i].visible=false;
    const prevBoughs=[];
    for(let i=0;i<forestChunks.length;i++){
      const c=forestChunks[i];prevBoughs[i]=c.boughs?.visible;
      if(c.boughs&&c.cx*c.cx+c.cz*c.cz>400*400)c.boughs.visible=false;
    }
    lampGroup.visible=false;gridGroup.visible=false;
    ruralWorld.root.visible=false;eastHighlandsWorld.valleyGroup.visible=false;
    eastCampusWorld.schoolGroup.visible=false;eastCampusWorld.schoolStairs.visible=false;eastCampusWorld.festoonGroup.visible=false;
    if(townPropsObj)townPropsObj.visible=false;
    if(polesMesh)polesMesh.visible=false;
    try{origLakeRender.call(this,r,sc,cam);}
    finally{
      for(let i=0;i<streetLights.length;i++)streetLights[i].visible=prevLights[i];
      for(let i=0;i<candleLights.length;i++)candleLights[i].visible=prevCandles[i];
      for(let i=0;i<homeLights.length;i++)homeLights[i].visible=prevHomes[i];
      for(let i=0;i<forestBranches.length;i++)forestBranches[i].visible=true;
      for(let i=0;i<forestShrubs.length;i++)forestShrubs[i].visible=true;
      for(let i=0;i<forestChunks.length;i++)if(forestChunks[i].boughs)forestChunks[i].boughs.visible=prevBoughs[i];
      lampGroup.visible=prevLamps;gridGroup.visible=prevGrid;
      ruralWorld.root.visible=prevRural;eastHighlandsWorld.valleyGroup.visible=prevEastVal;
      eastCampusWorld.schoolGroup.visible=prevSchool;eastCampusWorld.schoolStairs.visible=prevSchoolSt;eastCampusWorld.festoonGroup.visible=prevFest;
      if(townPropsObj)townPropsObj.visible=prevTownProps;
      if(polesMesh)polesMesh.visible=prevPoles;
    }
  };
  limitReflection(lake);limitReflection(storyWorld.pool);
  scene.traverse(o=>{if(o.isReflector)limitReflection(o);});
  const animateTownAtmosphere=buildTownAtmosphere({scene,camera,sky,moon,moonGlow,moonlight,hemisphere,lake,materials,glowMap,motionEnabled:()=>motion,mountainSnow,mountainHaze});
  const animateResidents=buildResidents(scene,data,materials);
  const townWorld=buildTownWorld(scene,camera,materials,glowMap);
  for(const p of data.props){
    const group=new THREE.Group();group.position.set(p.x,heightAt(p.x,p.z),p.z);scene.add(group);
    mesh(group,box,metal,0,.65,0,p.w,1.3,p.d);
    mesh(group,box,rust,0,1.35,0,p.w+.1,.12,p.d+.1);
  }
  const carGroups=new Map(),tire=new THREE.MeshStandardMaterial({color:0x111618,roughness:.95});
  const carGlass=new THREE.MeshStandardMaterial({color:0x8db0b4,transparent:true,opacity:.12,roughness:.2,side:THREE.DoubleSide,depthWrite:false});
  const tailLight=new THREE.MeshStandardMaterial({color:0x943d32,emissive:0x441108,emissiveIntensity:.3});
  const gaugeMaterial=new THREE.MeshBasicMaterial({map:canvasTexture(512,(ctx,s)=>{
    ctx.fillStyle='#0a1013';ctx.fillRect(0,0,s,s);ctx.strokeStyle='#9eafa2';ctx.fillStyle='#c1cdb5';ctx.lineWidth=3;
    for(const [dial,cx]of[[0,.28],[1,.72]]){
      ctx.beginPath();ctx.ellipse(cx*s,s*.5,s*.16,s*.34,0,0,Math.PI*2);ctx.stroke();
      ctx.textAlign='center';ctx.font='25px monospace';
      const divisions=dial?4:8;
      for(let i=0;i<=divisions;i++){
        const a=2.35-i*4.7/divisions;
        ctx.fillText(String(i*(dial?2:10)),cx*s-Math.sin(a)*s*.12,s*.51-Math.cos(a)*s*.25);
      }
      ctx.font='20px monospace';ctx.fillText(dial?'RPM':'km/h',cx*s,s*.92);
    }
  })});
  const needleMaterial=new THREE.MeshBasicMaterial({color:0xce7654});
  for(const [i,car]of data.cars.entries()){
    const group=new THREE.Group();group.name=car.id;scene.add(group);
    const paint=new THREE.MeshStandardMaterial({color:[0x657c7d,0x88564c,0xa9a48d,0x445265][i%4],roughness:.5,metalness:.45});
    const lamps=new THREE.MeshStandardMaterial({color:0xd9d8b8,emissive:0xffe6b5,emissiveIntensity:0,roughness:.25});
    mesh(group,box,paint,0,.65,0,2.15,.55,4.6);
    for(const z of [-1.65,1.65])mesh(group,box,paint,0,.92,z,2.1,.12,1.3);
    mesh(group,box,metal,0,.92,0,1.9,.1,2);
    mesh(group,box,paint,0,1.82,.05,2,.12,2.2);
    for(const x of [-1,1]){
      for(const z of [-1,1.05])mesh(group,box,paint,x,1.4,z,.1,.8,.12);
      mesh(group,box,paint,x,1.04,0,.1,.12,2.1);
      const sideWindow=mesh(group,new THREE.PlaneGeometry(1.95,.66),carGlass,x,1.43,.05);sideWindow.rotation.y=Math.PI/2;
      mesh(group,box,metal,x*1.12,1.1,-.8,.22,.12,.28);
      for(const z of [-1.45,1.45]){
        const wheel=mesh(group,cylinder,tire,x*1.06,.38,z,.38,.22,.38);wheel.rotation.z=Math.PI/2;
        const hub=mesh(group,cylinder,metal,x*1.18,.38,z,.2,.03,.2);hub.rotation.z=Math.PI/2;
      }
      mesh(group,box,lamps,x*.73,.82,-2.31,.5,.22,.04);
      mesh(group,box,tailLight,x*.73,.82,2.31,.4,.19,.04);
    }
    for(const z of [-1.02,1.07])mesh(group,new THREE.PlaneGeometry(1.85,.65),carGlass,0,1.44,z);
    mesh(group,box,tire,0,1,-.78,1.9,.16,.3);
    mesh(group,box,tire,0,1.18,.7,1.8,.5,.2);
    const wheel=mesh(group,new THREE.TorusGeometry(.2,.028,8,24),metal,0,.98,-.78);wheel.rotation.x=-.3;
    mesh(group,new THREE.PlaneGeometry(.62,.25),gaugeMaterial,0,1.12,-.91);
    const needles=[-.1364,.1364].map(x=>{
      const pivot=new THREE.Group();pivot.position.set(x,1.12,-.895);group.add(pivot);
      mesh(pivot,box,needleMaterial,0,.032,0,.005,.064,.003);return pivot;
    });
    const separate=[wheel,...needles,...group.children.filter(o=>o.material?.transparent)];
    group.remove(...separate);batch(group);for(const part of group.children)part.castShadow=true;
    group.add(...separate);carGroups.set(car.id,{group,lamps,wheel,needles});
  }
  const headlights=new THREE.SpotLight(0xffe6ba,110,85,.48,.6,1.1);
  headlights.visible=false;scene.add(headlights,headlights.target);
  const launch=buildLaunch(scene,materials);
  const fenceTex=canvasTexture(512,(ctx,s)=>{
    ctx.strokeStyle='#7d9191';ctx.lineWidth=3;
    for(let i=-s;i<s*2;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+s,s);ctx.moveTo(i,s);ctx.lineTo(i+s,0);ctx.stroke();}
  });fenceTex.wrapS=fenceTex.wrapT=THREE.RepeatWrapping;fenceTex.repeat.set(8,1);
  const fenceMat=new THREE.MeshStandardMaterial({map:fenceTex,alphaTest:.3,side:THREE.DoubleSide,roughness:.7,metalness:.5});
  const gridGroup=new THREE.Group();gridGroup.name='locked-substation';gridGroup.position.set(GRID.x,heightAt(GRID.x,GRID.z),GRID.z);scene.add(gridGroup);
  mesh(gridGroup,box,materials.concrete,0,.05,0,GRID.w,.15,GRID.d);
  function fence(x,z,width,turn=0,parent=gridGroup){
    const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=turn;parent.add(group);
    const geometry=new THREE.PlaneGeometry(width,2.7),uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*width/GRID.w);
    mesh(group,geometry,fenceMat,0,1.45,0);
    for(const side of [-1,1])mesh(group,cylinder,metal,side*width/2,1.5,0,.055,3,.055);
    const top=mesh(group,cylinder,metal,0,2.85,0,.035,width,.035);top.rotation.z=Math.PI/2;
    return group;
  }
  fence(-GRID.w/2,0,GRID.d,Math.PI/2);fence(GRID.w/2,0,GRID.d,Math.PI/2);fence(0,-GRID.d/2,GRID.w);
  for(const side of [-1,1])fence(side*(GRID.w+3)/4,GRID.d/2,(GRID.w-3)/2);
  const gatePivot=new THREE.Group();gatePivot.position.set(-1.5,0,GRID.d/2);gridGroup.add(gatePivot);
  fence(1.5,0,3,0,gatePivot);gatePivot.name='substation-gate';
  const lock=mesh(gatePivot,box,rust,2.8,1.2,.08,.13,.22,.08);lock.name='grid-padlock';
  label(gridGroup,'STILLWATER POWER','NORTH FEEDER / AUTHORIZED ACCESS',-6,1.8,GRID.d/2+.08,5,1.2,'#705a24');
  const transformers=[];
  for(const x of [-6,0]){
    const group=new THREE.Group();group.position.set(x,0,-2);gridGroup.add(group);
    mesh(group,box,metal,0,1.3,0,3.4,2.6,4.2);
    for(let i=0;i<12;i++)mesh(group,box,rust,-1.75,1.3,-1.8+i*.32,.23,2.3,.08);
    for(const xx of [-.8,.8])for(const zz of [-1,1]){
      mesh(group,cylinder,metal,xx,2.9,zz,.11,.7,.11);
      for(let i=0;i<4;i++)mesh(group,cylinder,whitePaint,xx,2.65+i*.14,zz,.22,.07,.22);
    }
    transformers.push(group);
  }
  const switchboard=mesh(gridGroup,box,metal,7,1.2,-5.5,2,2.3,1);switchboard.name='main-feeder';
  label(gridGroup,'MAIN FEEDER','ISOLATED / RESET CONTROL',7,1.7,-4.98,1.6,.65,'#645a30');
  const leverPivot=new THREE.Group();leverPivot.position.set(7,.85,-4.9);gridGroup.add(leverPivot);
  mesh(leverPivot,cylinder,rust,0,.18,0,.04,.5,.04);
  mesh(leverPivot,box,metal,0,.45,0,.3,.14,.12);
  const indicatorMat=new THREE.MeshBasicMaterial({color:0x722f24});
  const indicator=mesh(gridGroup,new THREE.SphereGeometry(.065,8,6),indicatorMat,7.65,1.05,-4.96);
  gridGroup.remove(gatePivot,leverPivot,indicator);
  batch(gridGroup);
  gridGroup.add(gatePivot,leverPivot,indicator);
  for(const [text,sub,x,z,turn] of [
    ['SOUTH QUAY','WATCHTOWER / OBSERVATION ROOM',LIGHTHOUSE.x+15,LIGHTHOUSE.z+12,0],
    ['NORTH RIDGE','FOREST ACCESS',FOREST_PATH[0].x+3,FOREST_PATH[0].z,0],
    ['SUBSTATION','KEEP CLEAR',GRID.x-15,GRID.z+25,Math.PI/2],
  ]){
    const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);g.rotation.y=turn;scene.add(g);
    mesh(g,cylinder,metal,0,1.3,0,.06,2.6,.06);label(g,text,sub,0,2.15,.04,3.5,1);
  }
  const treeMaterial=new THREE.MeshStandardMaterial({map:leaf,alphaTest:.14,side:THREE.DoubleSide,roughness:1,color:0xb0bca1,
    emissive:0x18251d,emissiveIntensity:.12});
  for(const map of [materials.bark.map,materials.bark.normalMap,materials.bark.roughnessMap])map.repeat.set(2,9);
  const boughGeometry=new THREE.PlaneGeometry(1,1);
  const trunkGeo=new THREE.CylinderGeometry(.08,1,1,6),branchGeo=new THREE.CylinderGeometry(.08,1,1,4);
  for(let gx=0;gx<5;gx++)for(let gz=0;gz<5;gz++){
    const trees=data.trees.filter(t=>!t.autumn&&Math.floor((t.x+600)/240)===gx&&Math.floor((t.z+600)/240)===gz);
    const trunks=[],branches=[],boughs=[];
    for(const t of trees){
      let bottom=t.y;
      for(let i=0;i<12;i++)bottom=Math.min(bottom,heightAt(t.x+Math.cos(i*Math.PI/6)*t.radius,t.z+Math.sin(i*Math.PI/6)*t.radius));
      bottom-=2.2;const top=t.y+t.height;
      trunks.push({x:t.x,y:(bottom+top)/2,z:t.z,sx:t.radius,sy:top-bottom,sz:t.radius,ry:t.angle});
      const tiers=t.dead?[0,1,2,3]:[0,1.5,3,4.5],sides=t.dead?2:3;
      for(const tier of tiers)for(let side=0;side<sides;side++){
        const a=t.angle+side*(Math.PI*2/sides)+tier*2.4,length=(1-tier*.12)*(6.6+t.radius*1.5);
        const direction=new THREE.Vector3(Math.cos(a),-.17+tier*.065,Math.sin(a)).normalize();
        const right=new THREE.Vector3().crossVectors(direction,up).normalize();
        const normal=new THREE.Vector3().crossVectors(right,direction).normalize();
        const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,direction,normal));
        const base=t.y+t.height*(.25+tier*.12),span=t.dead?length*.5:length*.75;
        if(t.dead||tier===0)branches.push({x:t.x+direction.x*span/2,y:base+direction.y*span/2,z:t.z+direction.z*span/2,
          sx:.035+(8-tier)*.008,sy:span,sz:.065,q});
        if(!t.dead)boughs.push({x:t.x+direction.x*length/2,y:base+direction.y*length/2,z:t.z+direction.z*length/2,
          sx:length*1.16,sy:length*1.38,sz:length,q:q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up,(random()-.5)*1.8))});
      }
    }
    const trunk=instances(scene,trunkGeo,materials.bark,trunks,false);if(trunk)trunk.name='town-forest-trunks';
    const br=instances(scene,branchGeo,materials.bark,branches,false);
    if(br){br.name='town-forest-branches';forestBranches.push(br);}
    const boughsMesh=instances(scene,boughGeometry,treeMaterial,boughs,false);
    forestChunks.push({cx:gx*240-480,cz:gz*240-480,trunk,br,boughs:boughsMesh});
  }
  const shrubTexture=canvasTexture(512,(ctx,s)=>{
    for(let stem=0;stem<11;stem++){
      const a=-Math.PI/2+(stem-5)*.23,length=240+random()*190,x0=s/2,y0=s*.97;
      ctx.strokeStyle='#6b7451';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,y0);
      ctx.lineTo(x0+Math.cos(a)*length,y0+Math.sin(a)*length);ctx.stroke();
      for(let t=.12;t<.98;t+=.045)for(const side of [-1,1]){
        const x=x0+Math.cos(a)*length*t,y=y0+Math.sin(a)*length*t,leafLength=Math.sin(t*Math.PI)*36;
        const lx=x+Math.cos(a+side*.9)*leafLength,ly=y+Math.sin(a+side*.9)*leafLength;
        ctx.fillStyle=`hsl(${96+random()*18},24%,${19+random()*18}%)`;ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(lx-5,ly+6,lx,ly);ctx.quadraticCurveTo(lx+5,ly+5,x,y);ctx.fill();
      }
    }
  });
  const shrubMat=new THREE.MeshStandardMaterial({map:shrubTexture,alphaTest:.3,side:THREE.DoubleSide,color:0xb7bd9a,roughness:1});
  const shrubs=instances(scene,new THREE.PlaneGeometry(1,1),shrubMat,data.bushes.flatMap(b=>Array.from({length:5},(_,i)=>({
    x:b.x+Math.cos(i*2.4)*b.radius*.4,y:heightAt(b.x,b.z)+.75,z:b.z+Math.sin(i*2.4)*b.radius*.4,
    sx:b.radius*1.65,sy:1.85,ry:i*2.4
  }))),false);
  if(shrubs){shrubs.name='town-forest-shrubs';forestShrubs.push(shrubs);}
  const fireGroup=new THREE.Group();fireGroup.name='forest-fire';fireGroup.position.set(FIRE.x,heightAt(FIRE.x,FIRE.z),FIRE.z);scene.add(fireGroup);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,l=mesh(fireGroup,cylinder,materials.bark,Math.cos(a)*.5,.3,Math.sin(a)*.5,.23,3.2,.23);
    l.rotation.z=Math.PI/2;l.rotation.y=a;
  }
  const keyCrate=mesh(fireGroup,box,materials.wood,3.3,.6,1.4,1.5,1.2,1.1);keyCrate.name='utility-key-crate';
  label(fireGroup,'NORTH FEEDER','MAINTENANCE CREW / 03',3.3,.7,1.96,1.3,.65);
  const keyGroup=new THREE.Group();keyGroup.name='utility-key';keyGroup.position.set(KEY.x-FIRE.x,1.225,KEY.z-FIRE.z);fireGroup.add(keyGroup);
  const brass=new THREE.MeshStandardMaterial({color:0xb89c62,roughness:.33,metalness:.8,emissive:0x9a6b22,emissiveIntensity:.3});
  const keyRing=mesh(keyGroup,new THREE.TorusGeometry(.11,.025,8,20),brass,0,0,0);keyRing.rotation.x=-Math.PI/2;
  mesh(keyGroup,box,brass,0,0,.23,.045,.045,.3);mesh(keyGroup,box,brass,.05,0,.34,.12,.045,.05);
  const fireLight=new THREE.PointLight(0xff853c,65,45,1.5);fireLight.position.set(FIRE.x,heightAt(FIRE.x,FIRE.z)+3,FIRE.z);scene.add(fireLight);
  const flames=Array.from({length:26},(_,i)=>{
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:i%3===0?0xffe08b:0xff6424,
      blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    fireGroup.add(sprite);return sprite;
  });
  const smokeMap=canvasTexture(256,(ctx,s)=>{
    for(let i=0;i<18;i++){
      const a=i*2.4,x=s/2+Math.cos(a)*s*.19,y=s/2+Math.sin(a)*s*.17,r=s*(.2+i%3*.025);
      const puff=ctx.createRadialGradient(x,y,0,x,y,r);
      puff.addColorStop(0,'#ffffff90');puff.addColorStop(.55,'#ffffff60');puff.addColorStop(1,'#ffffff00');
      ctx.fillStyle=puff;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  const smokeColumn=new THREE.Group();smokeColumn.name='forest-smoke';fireGroup.add(smokeColumn);
  const smoke=Array.from({length:24},(_,i)=>{
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeMap,color:0x9ca7ac,transparent:true,
      opacity:.5,depthWrite:false,rotation:i*.6,fog:false}));
    smokeColumn.add(sprite);return sprite;
  });
  const embers=new THREE.BufferGeometry(),emberPositions=new Float32Array(60*3);
  embers.setAttribute('position',new THREE.BufferAttribute(emberPositions,3));
  const emberCloud=new THREE.Points(embers,new THREE.PointsMaterial({map:glowMap,color:0xffbd63,size:.1,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  fireGroup.add(emberCloud);
  const faceMat=new THREE.MeshBasicMaterial({map:face.texture,transparent:true,alphaTest:.08,side:THREE.DoubleSide,color:0xbcc9c0});
  const monster=new THREE.Group();monster.name='town-geisha';scene.add(monster);
  const mask=mesh(monster,new THREE.PlaneGeometry(2.6,3.9,12,16),faceMat,0,0,0);mask.castShadow=false;
  mask.name='geisha-face';
  const wispTexture=canvasTexture(256,(ctx,s)=>{
    for(let i=0;i<45;i++){
      const t=i/45,x=s*(.5+Math.sin(t*7)*.14),y=s*(.92-t*.85),r=s*(.17*(1-t)+.025);
      const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
      gradient.addColorStop(0,'#ffffff90');gradient.addColorStop(.4,'#ffffff55');gradient.addColorStop(1,'#ffffff00');
      ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  const ghostSmoke=new THREE.Group();ghostSmoke.name='geisha-black-flames';monster.add(ghostSmoke);
  const wisps=Array.from({length:24},(_,i)=>{
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:i<16?wispTexture:glowMap,color:i%3?0x070b10:0x20232b,
      transparent:true,opacity:.75,depthWrite:false,rotation:i*.61,blending:THREE.NormalBlending}));
    ghostSmoke.add(sprite);return sprite;
  });
  const flash=new THREE.SpotLight(0xe0e8d5,90,80,.47,.65,1.2);camera.add(flash);
  flash.position.set(.2,-.12,0);camera.add(flash.target);flash.target.position.set(0,0,-20);
  flash.castShadow=true;flash.shadow.mapSize.set(512,512);flash.shadow.bias=-.0002;flash.shadow.normalBias=.04;
  flash.visible=false;
  const fill=new THREE.PointLight(0xa6c0c3,.9,6,1.4);camera.add(fill);
  const handLamp=new THREE.Group();handLamp.position.set(.42,-.33,-.74);handLamp.scale.setScalar(.8);handLamp.rotation.x=-Math.PI/2;camera.add(handLamp);
  mesh(handLamp,cylinder,metal,0,0,0,.045,.28,.045);
  mesh(handLamp,cylinder,metal,0,.16,0,.075,.08,.075);
  for(let i=0;i<6;i++)mesh(handLamp,cylinder,rust,0,-.1+i*.035,0,.048,.009,.048);
  const binocularModel=new THREE.Group();binocularModel.position.set(0,-.27,-.55);camera.add(binocularModel);
  for(const x of [-.09,.09]){
    const tube=mesh(binocularModel,cylinder,metal,x,0,0,.064,.24,.064);tube.rotation.x=Math.PI/2;
    const lens=mesh(binocularModel,new THREE.CircleGeometry(.058,20),glass,x,0,-.122);lens.rotation.y=Math.PI;
  }
  mesh(binocularModel,box,metal,0,0,0,.19,.04,.08);
  const mist=[];
  for(let i=0;i<28;i++){
    const p=shorePoint(i/28*Math.PI*2,-8),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x6f919b,
      transparent:true,opacity:.07,depthWrite:false}));
    sprite.position.set(p.x,2,p.z);sprite.scale.set(40,4,1);scene.add(sprite);mist.push({sprite,p});
  }
  const renderTarget=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:0});
  const composer=new EffectComposer(renderer,renderTarget);composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.32,.5,1.2);composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);
  let quality='balanced',motion=true,visibility=1;
  function resize(){
    const ratio=quality==='low'?.75:Math.min(devicePixelRatio,quality==='high'?1.25:1);
    renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight);composer.setPixelRatio(ratio);composer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();fxaa.uniforms.resolution.value.set(1/(innerWidth*ratio),1/(innerHeight*ratio));
  }
  function configure(settings){
    quality=settings.quality;motion=settings.motion;visibility=settings.brightness/100;
    renderer.toneMappingExposure=1.12*visibility;flash.castShadow=quality!=='low';bloom.enabled=quality!=='low';
    const sm=quality==='high'?1024:512;
    if(flash.shadow.mapSize.width!==sm){flash.shadow.mapSize.set(sm,sm);flash.shadow.map?.dispose();flash.shadow.map=null;}
    resize();
  }
  addEventListener('resize',resize);resize();
  // Pre-draw weather, snow, lake reflection & light shaders with RenderPass toneMapping & exact Town Life light counts (1+0 and 1+6).
  const prevTarget=renderer.getRenderTarget(),prevTone=renderer.toneMapping;
  const keepLights=new Set([moonlight,hemisphere,fill,...streetLights]);
  const hiddenLights=[];
  scene.traverse(o=>{if(o.isLight&&!keepLights.has(o)&&o.visible){hiddenLights.push(o);o.visible=false;}});
  const warmTarget=new THREE.WebGLRenderTarget(16,16,{type:THREE.HalfFloatType});
  const warmKeep=new Set(['town-terrain','town-road','road-shoulder','brick-waterfront-promenade','market-flagstone-quay','stillwater-lake','highmere-castle-precinct']);
  const warmRender=(townRoot)=>{
    const restore=[];
    for(const ch of scene.children){
      if(ch===camera||ch===sky||ch===townRoot||ch.isLight||warmKeep.has(ch.name)){
        if(ch.name==='highmere-castle-precinct'){
          for(const sub of ch.children)if(sub.name!=='autumn-ridge-woods'){restore.push([sub,sub.visible]);sub.visible=false;}
        }
        continue;
      }
      restore.push([ch,ch.visible]);ch.visible=false;
    }
    const prevCull=[];
    scene.traverse(o=>{if(o.visible&&(o.isMesh||o.isPoints||o.isSprite)){prevCull.push([o,o.frustumCulled]);o.frustumCulled=false;}});
    reflectionTime+=10;camera.position.set(LIGHTHOUSE.x-60,heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+80,LIGHTHOUSE.z+5);
    camera.lookAt(30,40,-180);camera.updateMatrixWorld();
    renderer.setRenderTarget(warmTarget);renderer.render(scene,camera);
    for(const [o,fc] of prevCull)o.frustumCulled=fc;
    for(const [o,v] of restore)o.visible=v;
  };
  renderer.toneMapping=THREE.NoToneMapping;renderer.setRenderTarget(warmTarget);
  for(const l of streetLights)l.visible=false;
  animateTownAtmosphere.prewarm?.(renderer,camera,warmRender);
  renderer.compile(scene,camera);
  for(const l of streetLights)l.visible=true;
  animateTownAtmosphere.prewarm?.(renderer,camera,warmRender);
  headlights.visible=true;flash.visible=true;
  if(candleLights[0])candleLights[0].visible=true;if(homeLights[0])homeLights[0].visible=true;
  renderer.compile(scene,camera);
  headlights.visible=false;flash.visible=false;for(const l of streetLights)l.visible=false;
  if(candleLights[0])candleLights[0].visible=false;if(homeLights[0])homeLights[0].visible=false;
  for(const o of hiddenLights)o.visible=true;
  renderer.toneMapping=prevTone;renderer.setRenderTarget(prevTarget);
  warmTarget.dispose();
  function animate(time,game){
    frame++;const t=game?.elapsed??time,now=townNow(game?.life);
    reflectionTime=time;
    const fast=!!(game?.driving||game?.life?.cycling||game?.player?.sprinting);
    reflectionInterval=fast?1/(quality==='high'?12:quality==='low'?4:6):1/(quality==='high'?20:quality==='low'?6:10);
    reflectionView=game?.driving?`${game.driving}:${game.carView}:${!!game.binoculars}`:game?.life?.cycling?'bike':'foot';
    if(reflectionView!==previousView){generation++;previousView=reflectionView;}
    const wMix=animateTownAtmosphere.mix;
    const power=now
      ?(now.hour>=17.5||now.hour<6.2?clamp(1.15-now.daylight*.65,.35,1):.35*clamp(wMix.rainy+wMix.foggy,0,1))
      :(game?.power?(game.restoredAt===null?1:clamp((t-game.restoredAt)/3,0,1)):0);
    const flashing=strobeActive(game);
    animateArchitecture(t,camera,power);
    pickup.visible=!!game&&!game.hasBinoculars;
    for(const car of game?.cars||data.cars){
      const model=carGroups.get(car.id);
      if(model.x!==car.x||model.z!==car.z||model.yaw!==car.yaw){
        const front=carPoint(car,0,-2),back=carPoint(car,0,2),fy=walkHeightAt(front.x,front.z),by=walkHeightAt(back.x,back.z);
        model.group.position.set(car.x,(fy+by)/2+.05,car.z);model.group.rotation.set(Math.atan2(fy-by,4),car.yaw,0,'YXZ');
        model.x=car.x;model.z=car.z;model.yaw=car.yaw;model.front=front;model.frontY=fy;
      }
      model.lamps.emissiveIntensity=game?.driving===car.id&&game.flashlight?3:0;
      model.needles[0].rotation.z=2.35-Math.abs(car.speed)*3.6/80*4.7;
      model.needles[1].rotation.z=2.35-(game?.driving===car.id ? .15+Math.abs(car.speed)/CAR_SPEED*.65 : 0)*4.7;
      if(game?.driving===car.id){
        const target=carPoint(car,0,-35);
        headlights.position.set(model.front.x,model.frontY+.85,model.front.z);
        headlights.target.position.set(target.x,walkHeightAt(target.x,target.z)+.6,target.z);
      }
    }
    launch.animate(t,game,headlights,motion);
    headlights.visible=!!(game?.driving&&game.flashlight&&!game.binoculars&&game.phase==='playing');
    sky.position.copy(camera.position);skyUniforms.time.value=t;skyUniforms.shoreGlow.value=power;
    moon.position.copy(camera.position).add(moonOffset);moonGlow.position.copy(moon.position);
    scene.fog.density=game?.binoculars ? .0003 : .00065;
    lake.material.uniforms.time.value=t*.35;lake.material.uniforms.eye.value.copy(camera.position);
    warmWindows.emissiveIntensity=power*2.2;animateStreetLighting(camera,power);
    market.animate(t,power,game);
    animateRidge(t);
    lensMaterial.emissiveIntensity=flashing?30:power*4;
    strobe.visible=strobeHalo.visible=flashing;strobe.intensity=flashing?5000:0;
    beaconSpot.visible=!now&&(power>0||flashing);beaconSpot.intensity=flashing?12000:power*2800;
    const a=t*.12,lunar=!!game?.moonstonePlaced;
    const target=flashing?new THREE.Vector3(FIRST_SIGHTING.x,heightAt(FIRST_SIGHTING.x,FIRST_SIGHTING.z)+2.35,FIRST_SIGHTING.z)
      :lunar?beaconSpot.position.clone().add(new THREE.Vector3(Math.sin(game.lensYaw)*Math.cos(game.lensPitch),
        Math.sin(game.lensPitch),Math.cos(game.lensYaw)*Math.cos(game.lensPitch)).multiplyScalar(1100))
        :new THREE.Vector3(LIGHTHOUSE.x+Math.cos(a)*650,15,LIGHTHOUSE.z+Math.sin(a)*650);
    beaconSpot.target.position.copy(target);
    beaconSpot.color.set(lunar?0xc0e7ff:0xffe7b0);beaconSpot.angle=lunar?.01:.16;
    beaconBeam.visible=!now&&(power>0||flashing);beaconBeam.material.opacity=flashing?.18:power*(lunar?.15:.025);
    beaconBeam.material.color.set(lunar?0x9dcfea:0xd9ddb2);beaconBeam.scale.set(lunar?.14:1,1,lunar?.14:1);
    const direction=target.clone().sub(beaconSpot.position).normalize();
    beaconBeam.position.copy(beaconSpot.position).addScaledVector(direction,550);
    beaconBeam.quaternion.setFromUnitVectors(up,direction.clone().negate());
    gatePivot.rotation.y=game?.gateOpen?-Math.PI*.48:0;lock.visible=!game?.gateOpen;
    leverPivot.rotation.x=power?-.8:.8;indicatorMat.color.set(power?0x8ced9c:0x722f24);
    keyGroup.visible=!!game&&!game.key&&['forest','grid','restore'].includes(game.stage);
    fireGroup.visible=fireLight.visible=!!game&&!now&&game.stage!=='arrival';
    flames.forEach((sprite,i)=>{
      const age=(t*(.65+i%3*.1)+i*.21)%1;
      sprite.position.set(Math.sin(i*2.4+age)*(.3+age),.4+age*(4.7+i%4*.4),Math.cos(i*2.4)*(.4+age*.4));
      sprite.scale.set(1.1*(1-age)+.25,2.3*(1-age)+.2,1);sprite.material.opacity=Math.sin(age*Math.PI)*.65;
    });
    smoke.forEach((sprite,i)=>{
      const age=(t*.025+i/24)%1;
      sprite.position.set(-age*12+Math.sin(i)*2,4+age*70,age*3);
      sprite.scale.setScalar(4+age*22);sprite.material.opacity=Math.sin(age*Math.PI)*.5;
    });
    for(let i=0;i<60;i++){
      const age=(t*.27+i/60)%1;
      emberPositions[i*3]=Math.sin(i*2.4)*age*2;emberPositions[i*3+1]=age*8;emberPositions[i*3+2]=Math.cos(i*2.4)*age*2;
    }
    embers.attributes.position.needsUpdate=true;
    fireLight.intensity=55+Math.sin(t*9)*7+Math.sin(t*17)*4;
    const enemy=game?.enemy;
    const burn=game?.banished?clamp((t-game.banishedAt)/2.8,0,1):0;
    monster.visible=!!game&&!now&&(!game.power||game.ghostTrapped)&&burn<1;
    if(enemy){
      monster.position.set(enemy.x+(game.ghostTrapped?Math.sin(t*21)*.08:0),
        actorFloor(enemy)+2.35+Math.sin(t*(game.ghostTrapped?17:2.3))*.14,enemy.z);
      monster.lookAt(camera.position);mask.rotation.z=game.ghostTrapped?Math.sin(t*19)*.12:
        Math.sin(t*.6)*.035+Math.max(0,Math.sin(t*.23))**8*.14;
      faceMat.color.setScalar((game.encounter==='dormant'?1.05:enemy.mode==='chase'?.92:.73)*(1-burn*.96));
      faceMat.opacity=1-burn;
    }
    wisps.forEach((sprite,i)=>{
      const age=(t*(.19+i%4*.025)+i/24)%1,side=i%2?1:-1;
      sprite.position.set(side*(1.15+Math.sin(t*1.7+i)*.22+age*.4),-2+age*5,-.15-Math.sin(i)*.15);
      sprite.scale.set(.6+age*.9,1.5+age*1.6,1);
      sprite.material.rotation=Math.sin(t*.8+i)*.3;
      sprite.material.opacity=Math.sin(age*Math.PI)*(i<16?.85:.32)*(1-burn);
    });
    flash.visible=!!(game?.flashlight&&!game.binoculars&&!game.hiding&&!game.driving&&!game.life?.cycling);flash.intensity=flash.visible?90:0;
    handLamp.visible=!!game&&(!now||!!game.flashlight)&&!game.hiding&&!game.binoculars&&!game.driving&&!game.life?.cycling&&!game.life?.fishing&&!game.life?.seatedAt;
    binocularModel.visible=!!game&&game.binoculars;
    handLamp.rotation.z=motion&&game?.player.moving?Math.sin(t*8)*.025:0;
    for(const [id,group]of furnitureGroups){
      const door=group.getObjectByName('wardrobe-door');
      if(door)door.rotation.y=game?.hiding?.id===id?0:-.6;
    }
    mist.forEach(({sprite,p},i)=>{sprite.position.x=p.x+Math.sin(t*.04+i)*3;sprite.visible=!now&&quality!=='low';});
    storyWorld.animate(t,game,camera);
    animateTownAtmosphere(t,game,now);
    animateResidents(t,game,now);
    townWorld.animate(t,game,now);
    ruralWorld.animate(t,power,game);
    eastCampusWorld.animate(t,power,game);
    eastHighlandsWorld.animate(t,power,game);
    const camX=camera.position.x,camY=camera.position.y,camZ=camera.position.z;
    const inEast=camX>665&&camY<95,inWestCore=camX<340&&camY<85;
    eastHighlandsWorld.valleyGroup.visible=!inWestCore;
    lake.visible=!inEast;waterfront.visible=!inEast;
    if(marketRoot)marketRoot.visible=!inEast;
    if(ridgeRoot)ridgeRoot.visible=!inEast;
    ruralWorld.root.visible=!inEast;
    eastCampusWorld.schoolGroup.visible=!inEast;
    eastCampusWorld.schoolStairs.visible=!inEast;
    eastCampusWorld.festoonGroup.visible=!inEast;
    gridGroup.visible=!inEast;
    townWorld.boathouse.visible=!inEast;
    townWorld.islandGroup.visible=!inEast;
    for(const sh of forestShrubs)sh.visible=!inEast;
    for(const c of forestChunks){
      const d2=(c.cx-camX)*(c.cx-camX)+(c.cz-camZ)*(c.cz-camZ);
      if(c.br)c.br.visible=!inEast&&quality!=='low'&&d2<360*360;
      if(c.boughs)c.boughs.visible=!inEast&&d2<880*880;
      if(c.trunk)c.trunk.visible=!inEast&&d2<920*920;
    }
    composer.render();
  }
  return {scene,camera,renderer,composer,configure,animate,faceURL:face.url,monster,ghostSmoke,lake,ground,fireGroup,tower,gatePivot,materials,streetLights,carGroups,headlights,storyWorld,townWorld};
}
