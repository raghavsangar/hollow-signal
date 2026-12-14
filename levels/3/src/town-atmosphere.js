import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFireworkShow } from '../../2/src/fireworks.js';
import { BUILDINGS, ISLAND, LAKE_STRETCH, LANTERN_MARKET, WATERFRONT_PROPS, WATER_LEVEL, clamp, distance,
  localPoint, marineAngle, marketArc, randomGenerator, roadGrade, segmentDistance, shoreDistance, shorePoint, walkHeightAt } from './geography.js';
import { ALL_DOCKS, aboard, dockFloor } from './boat.js';
import { FESTIVAL_PERIOD, FESTIVAL_SITE, festivalEvening, townIndoors } from './town-ambience.js';

const TAU = Math.PI * 2, ink = new THREE.Color(), dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
const color = hex => new THREE.Color(hex);
const cloudCover = { sunny: .12, windy: .39, rainy: .91, foggy: .78, snowy: .86 };
const paint = { night: color(0x101d38), blue: color(0x4b99d5), violet: color(0x71628d), lead: color(0x738999),
  dark: color(0x273953), pale: color(0xc5e7ee), apricot: color(0xffad6c), grey: color(0xc4ced0),
  moon: color(0xb7cef1), noon: color(0xfff0ce), gold: color(0xffac5d), overcast: color(0xdce9ee),
  deep: color(0x183e48), jade: color(0x387e82), still: color(0x546d74) };

function townSky() {
  const uniforms = { topColor: { value: color(0) }, horizon: { value: color(0) }, sunTint: { value: color(0) },
    sun: { value: new THREE.Vector3() }, light: { value: 1 }, dusk: { value: 0 }, cloud: { value: 0 },
    stars: { value: 0 }, clock: { value: 0 } };
  return new THREE.ShaderMaterial({ name: 'town-almanac-sky', side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray;
      uniform vec3 topColor,horizon,sun,sunTint;
      uniform float light,dusk,cloud,stars,clock;
      float hash(vec2 p){return fract(sin(dot(p,vec2(125.1,317.7)))*43758.5453);}
      vec2 hash2(vec2 p){return vec2(hash(p+2.1),hash(p+8.7));}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float starLayer(vec2 uv,float scale,float thresh,float radius,float t){
        vec2 g=uv*scale,id=floor(g),f=fract(g)-(.20+.60*hash2(id));
        float h=hash(id+5.3),on=step(thresh,h),tw=.74+.26*sin(t*(1.2+h*2.1)+h*62.8);
        float d=length(f)/radius;
        return exp(-d*d*4.5)*on*tw*smoothstep(thresh,1.,h);
      }
      void main(){
        vec3 d=normalize(ray);float h=max(0.,d.y),sunDot=clamp(dot(d,sun),-1.,1.);
        vec2 p=d.xz/(h+.19)*2.1+vec2(clock*.013,clock*.004);
        float bank=noise(p)*.57+noise(p*2.7)*.29+noise(p*7.1)*.14;
        float cloudMask=smoothstep(.72-cloud*.47,.87-cloud*.32,bank)*(.24+.73*cloud);
        vec3 sky=mix(horizon,topColor,smoothstep(0.,.86,pow(max(h,1e-4),.65)));
        sky+=sunTint*pow(max(sunDot,0.),6.)*dusk*(1.-h)*.48;
        vec3 ad=abs(d);
        vec2 suv=ad.x>ad.y&&ad.x>ad.z?d.yz/ad.x:ad.y>ad.z?d.xz/ad.y:d.xy/ad.z;
        float fid=ad.x>ad.y&&ad.x>ad.z?(d.x>0.?1.:2.):ad.y>ad.z?(d.y>0.?3.:4.):(d.z>0.?5.:6.);
        vec2 fuv=suv+vec2(fid*13.7,fid*7.1);
        float band=pow(max(0.,1.-abs(dot(d,normalize(vec3(.38,.48,-.78))))*2.1),2.1);
        float dust=noise(d.xz*2.8+d.y*1.9)*.58+noise(d.xy*5.4-d.z*3.1)*.42;
        float starMask=stars*smoothstep(.02,.18,h)*(1.-cloudMask*.85);
        sky+=vec3(.075,.115,.22)*band*(.35+.65*dust)*starMask;
        float s1=starLayer(fuv,235.,.82-band*.055,.16,clock);
        float s2=starLayer(fuv+31.,125.,.885-band*.04,.17,clock*1.3);
        float s3=starLayer(fuv+67.,62.,.95,.19,clock*.85);
        vec3 tint=mix(vec3(.72,.85,1.),vec3(1.,.90,.72),hash(floor(fuv*125.)));
        sky+=(vec3(.82,.91,1.)*s1*.95+tint*s2*1.6+vec3(1.,.96,.88)*s3*2.6)*starMask;
        vec3 clouds=mix(sky*.72,horizon*(.88+.20*bank),light*.83);
        sky=mix(sky,clouds,cloudMask);
        float above=smoothstep(-.06,.025,sun.y)*(1.-cloudMask)*clamp(1.2-cloud,0.,1.);
        float disc=smoothstep(.99962,.99979,sunDot);
        sky+=sunTint*above*(disc*3.1+.44*pow(max(sunDot,0.),120.)+.11*pow(max(sunDot,0.),14.));
        gl_FragColor=vec4(sky,1.);
      }`,
  });
}

function pool(parent, name, geometry, material, capacity, moving = true) {
  const o = new THREE.InstancedMesh(geometry, material, capacity); o.name = name;
  if (moving) { o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; }
  o.count = 0; parent.add(o); return o;
}
function stamp(o, i, x, y, z, sx, sy, sz, yaw = 0, pitch = 0, roll = 0) {
  dummy.position.set(x, y, z); dummy.rotation.set(pitch, yaw, roll, 'YXZ'); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
  o.setMatrixAt(i, dummy.matrix);
}
function finish(o, count) {
  o.count = count; o.visible = count > 0;
  if (count) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
}

// One camera-local, world-anchored particle volume. Its fixed instance buffer covers every
// airborne season/weather effect; the clock and a few uniforms are the only per-frame uploads.
function makeAir(parent, random) {
  const plane = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry().copy(plane);
  const capacity = 520, seeds = new Float32Array(capacity * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const uniforms = { clock: { value: 0 }, kind: { value: 0 }, gust: { value: 0 }, autumn: { value: 0 },
    intensity: { value: 1 }, floorY: { value: 0 }, eye: { value: new THREE.Vector3() }, brightness: { value: 1 } };
  const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed;uniform float clock,kind,gust,floorY;uniform vec3 eye;
      varying vec2 uv0;varying float shade,fade;
      void main(){
        bool rain=kind<.5,snow=kind>.5&&kind<1.5,flies=kind>3.5;
        vec3 box=vec3(34.,flies?3.5:19.,34.); float t=clock*(.78+seed.w*.4),phase=seed.z*50.+t;
        float wind=rain?1.9:snow?.73:1.45+gust*2.6;
        vec3 offset=vec3(t*wind+sin(phase*.94)*(rain?.06:.62),-t*(rain?13.:snow?.83:.66),t*wind*.22+cos(phase)*.61);
        if(flies)offset=vec3(sin(t*.37+seed.x*45.)*1.1,sin(phase*.64)*.7,cos(t*.41+seed.y*42.)*1.3);
        vec3 center=vec3(eye.x,flies?floorY+1.85:eye.y+3.,eye.z);
        vec3 rel=mod(seed.xyz*box+offset-center+box*.5,box)-box*.5;
        if(flies)rel.y=(seed.y-.5)*2.9+offset.y;
        vec4 mv=viewMatrix*vec4(center+rel,1.);
        vec2 size=rain?vec2(.025,.67):snow?vec2(.085):flies?vec2(.19):vec2(.105,.18);
        float a=rain?-.14:flies?0.:phase*(snow?.48:1.65);
        vec2 corner=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*size*(.72+seed.x*.65));
        mv.xy+=corner;gl_Position=projectionMatrix*mv;uv0=uv;shade=seed.x;
        fade=(1.-smoothstep(.74,1.,max(abs(rel.x),abs(rel.z))/17.))*(flies?.4+.6*sin(phase*.82)*sin(phase*.82):1.);
      }`,
    fragmentShader: `uniform float kind,brightness,autumn,intensity;varying vec2 uv0;varying float shade,fade;
      void main(){vec2 p=(uv0-.5)*2.;float a=1.-smoothstep(.35,1.,dot(p,p));
        vec3 c=kind<.5?vec3(.60,.80,.92):kind<1.5?vec3(.88,.96,1.):
          kind<2.5?mix(vec3(1.,.51,.63),vec3(1.,.87,.88),shade):kind<3.5?
          mix(mix(vec3(.18,.36,.10),vec3(.46,.59,.19),shade),mix(vec3(.32,.23,.055),vec3(.95,.36,.065),shade),autumn):vec3(1.55,1.72,.24);
        float alpha=a*fade*intensity*(kind<.5?.52:.94);if(alpha<.025)discard;
        gl_FragColor=vec4(c*(kind>3.5?1.:brightness),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const particles = new THREE.Mesh(geometry, material); particles.name = 'town-airborne-weather';
  particles.frustumCulled = false; parent.add(particles);
  return (t, game, now, camera, motion, indoors, w) => {
    const rainW = w ? w.rainy : (now.weather === 'rainy' ? 1 : 0);
    const snowW = w ? w.snowy + (now.season === 'winter' ? w.windy : 0) : (now.weather === 'snowy' || (now.weather === 'windy' && now.season === 'winter') ? 1 : 0);
    const windW = w ? w.windy : (now.weather === 'windy' ? 1 : 0);
    const p = game.player, onLand = (shoreDistance(p.x, p.z) > 0 || distance(p, ISLAND) < ISLAND.radius) && p.towerY == null;
    const flies = now.season === 'summer' && now.daylight < .53 && onLand && windW < .4;
    const petals = now.season === 'spring' && onLand, leaves = (now.season === 'autumn' || windW > .15) && onLand;
    const which = rainW > .04 ? 0 : snowW > .04 ? 1 : flies ? 4 : petals ? 2 : leaves ? 3 : -1;
    const mixAlpha = which === 0 ? rainW : which === 1 ? clamp(snowW, 0, 1) : clamp(1 - Math.max(rainW, snowW), 0, 1);
    particles.visible = !indoors && which >= 0 && mixAlpha > .025 && (motion || which < 2);
    if (!particles.visible) return;
    geometry.instanceCount = (motion ? [520, 380, 110, 82, 73] : [94, 72])[which];
    uniforms.kind.value = which; uniforms.eye.value.copy(camera.position);
    uniforms.intensity.value = mixAlpha;
    uniforms.floorY.value = camera.position.y - (p.crouching ? .95 : 1.7);
    uniforms.brightness.value = .32 + now.daylight * .68;
    uniforms.clock.value = t * (motion ? 1 : .48); uniforms.gust.value = windW;
    uniforms.autumn.value = now.season === 'autumn' ? 1 : 0;
  };
}

function makeMist(parent, glowMap, random) {
  const material = new THREE.MeshBasicMaterial({ map: glowMap, color: 0xb9cfd4, transparent: true,
    depthWrite: false, opacity: .20, side: THREE.DoubleSide });
  const sites = Array.from({ length: 28 }, (_, i) => ({ ...shorePoint(i / 28 * TAU, -13 - random() * 43),
    w: 31 + random() * 48, h: 2.4 + random() * 2.5 }));
  const banks = pool(parent, 'town-morning-mist', new THREE.PlaneGeometry(1, 1), material, sites.length);
  return (t, now, camera, motion, w) => {
    const dawn = Math.max(0, 1 - Math.abs(now.hour - 6.45) / 3.2);
    const foggy = w ? w.foggy : (now.weather === 'foggy' ? 1 : 0);
    const alpha = dawn * .25 + foggy * .34;
    banks.visible = alpha > .018;
    if (!banks.visible) return;
    material.opacity = alpha; material.color.copy(paint.grey).lerp(paint.apricot, dawn * .19);
    sites.forEach((s, i) => {
      const x = s.x + (motion ? Math.sin(t * .038 + i) * 3 : 0);
      stamp(banks, i, x, WATER_LEVEL + s.h * .57, s.z, s.w, s.h, 1,
        Math.atan2(camera.position.x - x, camera.position.z - s.z));
    });
    finish(banks, sites.length);
  };
}

function coloredModel(parts) {
  const geometries = parts.map(([source, hex, x, y, z, w = 1, h = 1, d = 1, pitch = 0, yaw = 0, roll = 0]) => {
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.deleteAttribute('uv');
    dummy.position.set(x, y, z); dummy.rotation.set(pitch, yaw, roll, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    const count = g.attributes.position.count, colors = new Float32Array(count * 3); ink.setHex(hex);
    for (let i = 0; i < count; i++) ink.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); return g;
  });
  const result = mergeGeometries(geometries);
  geometries.forEach(g => g.dispose()); return result;
}
function triangles(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.computeVertexNormals(); return g;
}
function lakeModels() {
  const oval = new THREE.SphereGeometry(1, 10, 7), box = new THREE.BoxGeometry(1, 1, 1);
  const duck = chick => coloredModel([
    [oval, chick ? 0xb99c58 : 0x9b8169, 0, .13, 0, .29, .23, .53],
    [oval, chick ? 0xe7c779 : 0x275144, 0, .42, .35, .218, .225, .22],
    [oval, 0xe6a43d, 0, .375, .555, .118, .046, .159],
    ...[-1, 1].flatMap(s => [[oval, chick ? 0xc3a465 : 0x485c68, s * .215, .20, -.09, .092, .15, .37, -.16],
      [oval, 0x202727, s * .174, .465, .454, .033, .035, .031]]),
    [oval, chick ? 0xbd9f58 : 0x4d4a47, 0, .225, -.42, .16, .095, .22, .37],
  ]);
  const tail = triangles([[0, .02, -.28], [0, .25, -.63], [0, -.18, -.62]]);
  const fin = triangles([[0, .1, -.09], [0, .32, -.18], [0, .10, .19]]);
  const fish = coloredModel([[oval, 0x9cbbb2, 0, 0, .05, .13, .18, .46], [tail, 0x577979, 0, 0, 0],
    [fin, 0x547b79, 0, 0, 0], ...[-1, 1].map(s => [oval, 0x253d40, s * .098, .048, .32, .03, .03, .03])]);
  function skiff(sail) {
    const sections = [[-3.1, .50, .55], [-2.27, .92, .48], [-.72, 1.12, .48], [1.32, 1.02, .51], [2.4, .71, .66], [3.23, .05, .82]];
    const hull = [], deck = [], stripe = [];
    for (let i = 1; i < sections.length; i++) {
      const [z0, w0, y0] = sections[i - 1], [z1, w1, y1] = sections[i];
      for (const s of [-1, 1]) {
        const a = [s * w0, y0, z0], b = [s * w1, y1, z1],
          c = [s * w0 * .58, -.20, z0], d = [s * w1 * .58, -.20, z1];
        hull.push(a, b, d, a, d, c);
        const u = [a[0] * .957, y0 - .085, z0], v = [b[0] * .957, y1 - .085, z1];
        stripe.push(a, b, v, a, v, u);
      }
      deck.push([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]);
    }
    hull.push([-.5,.55,-3.1],[.5,.55,-3.1],[.28,-.20,-3.1],[-.5,.55,-3.1],[.28,-.20,-3.1],[-.28,-.20,-3.1]);
    const parts = [[triangles(hull), sail ? 0x407979 : 0x994e3a, 0, 0, 0],
      [triangles(deck), 0x9b744c, 0, 0, 0], [triangles(stripe), 0xf1dfae, 0, .01, 0],
      [oval, 0x634b36, 0, .49, -.48, .82, .09, 1.36], [box, 0xd3a878, 0, .62, -.88, 1.65, .12, .29]];
    if (sail) {
      const mast = new THREE.CylinderGeometry(.047, .067, 5.2, 8);
      parts.push([mast, 0xb29367, 0, 3.06, .48],
        [triangles([[.03,5.55,.47],[.16,1.08,-1.96],[.58,2.38,-.47],[.03,5.55,.47],[.58,2.38,-.47],[.03,1.15,.42],
          [.16,1.08,-1.96],[.03,1.15,.42],[.58,2.38,-.47]]), 0xf4ddae, 0, 0, 0],
        [triangles([[-.03,4.76,.55],[-.09,1.02,2.81],[-.20,1.05,.81]]), 0xd77d57, 0, 0, 0]);
    } else {
      for (const s of [-1, 1]) parts.push([box, 0xd4b68c, s * .91, .85, -.30, .055, .065, 2.85, 0, s * .83],
        [oval, 0xb28755, s * 1.92, .82, .61, .19, .05, .49, 0, s * .83]);
      parts.push([oval, 0x556e75, 0, .95, -.78, .23, .42, .19], [oval, 0xcaa88b, 0, 1.44, -.78, .15, .2, .15]);
    }
    return coloredModel(parts);
  }
  return { drake: duck(false), chick: duck(true), fish, sail: skiff(true), row: skiff(false) };
}

// Each route stays in a cove rather than cutting across the launch crossing or the central island.
const boatRoutes = [[1.28, -78, .145, 15, .031], [2.76, -71, .124, 17, -.034], [-.50, -88, .18, 19, .026]];
const duckCoves = [1.81, 1.48, -.54, -2.13, .33, 2.76], fishCoves = [1.79, 1.54, 1.89, -.54, .33, -2.37, 2.71, .72];
function patrol(angle, depth, width, reach, phase) {
  return shorePoint(angle + Math.sin(phase) * width, depth + Math.cos(phase) * reach);
}
function makeLakeLife(parent, random) {
  const models = lakeModels(), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
  const adults = pool(parent, 'town-duck-flocks', models.drake, material, duckCoves.length);
  const chicks = pool(parent, 'town-ducklings', models.chick, material, duckCoves.length * 4);
  const fish = pool(parent, 'town-jumping-fish', models.fish, material, fishCoves.length);
  const sail = pool(parent, 'town-sailboats', models.sail, material, 2), row = pool(parent, 'town-rowboats', models.row, material, 1);
  const ring = new THREE.RingGeometry(.87, 1, 22).rotateX(-Math.PI / 2);
  const sheen = new THREE.MeshBasicMaterial({ color: 0xb3d6d3, transparent: true, opacity: .43, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const wakes = pool(parent, 'town-lake-wakes', ring, sheen, 36);
  const rain = pool(parent, 'town-rain-ripples', ring, sheen, 80);
  const drops = Array.from({ length: 80 }, () => ({ dx: (random() - .5) * 62, dz: (random() - .5) * 62,
    phase: random(), rate: .61 + random() * .88, scale: .35 + random() * .78 }));
  let cell = '', near = [];
  function ripple(mesh, i, p, yaw, w, l, alpha, y = WATER_LEVEL + .055) {
    stamp(mesh, i, p.x, y, p.z, w, 1, l, yaw); mesh.setColorAt(i, ink.setScalar(alpha));
  }
  return (t, game, now, camera, motion, w) => {
    let nw = 0, nf = 0, nr = 0;
    const windW = w ? w.windy : (now.weather === 'windy' ? 1 : 0);
    const rainW = w ? w.rainy : (now.weather === 'rainy' ? 1 : 0);
    const snowW = w ? w.snowy : (now.weather === 'snowy' ? 1 : 0);
    for (const [i, angle] of duckCoves.entries()) {
      const depth = now.season === 'winter' ? -28 : -12.8 + 2.8 * windW;
      const phase = t * .044 + i * 1.7, width = .014 + .026 * now.daylight, range = 1.35 + 2.45 * now.daylight;
      const p = patrol(angle, depth, width, range, phase), q = patrol(angle, depth, width, range, phase + .016);
      const yaw = Math.atan2(q.x - p.x, q.z - p.z), sn = Math.sin(yaw), cs = Math.cos(yaw);
      const bob = motion ? Math.sin(t * 2.3 + i) * .027 : 0;
      stamp(adults, i, p.x, WATER_LEVEL + bob, p.z, 1, 1, 1, yaw, bob);
      for (let j = 0; j < 4; j++) {
        const back = 1.18 + j * .63, side = (j % 2 ? -1 : 1) * (.44 + .17 * j) + .17 * Math.sin(phase * 3 + j);
        const s = .60 + .04 * (j % 2);
        stamp(chicks, i * 4 + j, p.x - sn * back + cs * side, WATER_LEVEL - bob * .62, p.z - cs * back - sn * side,
          s, s, s, yaw + .13 * Math.sin(phase * 2.8 + j));
      }
      ripple(wakes, nw++, { x: p.x - sn * .44, z: p.z - cs * .44 }, yaw, .43, .95, .63);
    }
    const feeding = (now.hour > 5 && now.hour < 9) || (now.hour >= 16 && now.hour < 20);
    const fishPeriod = now.season === 'winter' || now.daylight < .18 ? 17.4 : feeding || rainW > .4 ? 7.8 : 9.6;
    for (const [i, angle] of fishCoves.entries()) {
      const time = (t + i * 3.73) % (fishPeriod + i * .32);
      if (time > 3.1) continue;
      const p = shorePoint(angle, -19 - i % 4 * 3), yaw = -angle + i;
      const f = Math.min(1, time / 1.25), x = p.x + Math.sin(yaw) * f * 2.9, z = p.z + Math.cos(yaw) * f * 2.9;
      if (f < 1) {
        const h = Math.sin(f * Math.PI) * 1.46;
        stamp(fish, nf++, x, WATER_LEVEL + h - .18, z, 1, 1, 1, yaw,
          -Math.atan2(Math.cos(f * Math.PI) * 1.46 * Math.PI, 2.9));
      } else {
        const a = (time - 1.25) / 1.85;
        ripple(wakes, nw++, { x, z }, yaw, .15 + a * 1.05, .19 + a * 1.16, 1 - a);
      }
    }
    const outing = (.09 + .91 * now.daylight) * (1 - .56 * clamp(rainW + snowW, 0, 1));
    for (const [i, [angle, depth, width, reach, rate]] of boatRoutes.entries()) {
      const phase = i * 2.5 + t * rate, lane = depth + 19 * (1 - outing);
      const p = patrol(angle, lane, width * outing, reach * outing, phase);
      const q = patrol(angle, lane, width * outing, reach * outing, phase + rate * .2), yaw = Math.atan2(q.x - p.x, q.z - p.z);
      const playerBoat = game.boat;
      if (playerBoat) {
        const dx = p.x - playerBoat.x, dz = p.z - playerBoat.z, d = Math.hypot(dx, dz);
        if (d < 12) { const n = Math.max(.001, d); p.x += (d ? dx / n : 1) * (12 - d); p.z += dz / n * (12 - d); }
      }
      stamp(i === 1 ? row : sail, i === 2 ? 1 : 0, p.x, WATER_LEVEL + (motion ? Math.sin(t * 1.5 + i) * .048 : 0),
        p.z, 1, 1, 1, yaw, 0, motion ? Math.sin(t * .81 + i) * .035 : 0);
      for (let j = 0; j < 2; j++) {
        const a = (t * .38 + j * .5 + i * .3) % 1, back = 2.6 + a * 4.1;
        ripple(wakes, nw++, { x: p.x - Math.sin(yaw) * back, z: p.z - Math.cos(yaw) * back },
          yaw, 1.05 + a * 1.1, 1.8 + a * 1.8, .70 * (1 - a) * outing);
      }
    }
    finish(adults, duckCoves.length); finish(chicks, duckCoves.length * 4); finish(fish, nf);
    finish(sail, 2); finish(row, 1); finish(wakes, nw);
    if (rainW > .04) {
      const cx = Math.floor(camera.position.x / 12) * 12, cz = Math.floor(camera.position.z / 12) * 12;
      if (cell !== cx + ',' + cz) {
        cell = cx + ',' + cz; near = [];
        const shore = shoreDistance(cx, cz), lake = shore > -14 ? shorePoint(Math.atan2(cz / LAKE_STRETCH, cx), -20) : { x: cx, z: cz };
        for (const [i, d] of drops.entries()) {
          const land = i % 3 === 0, x = (land ? cx : lake.x) + d.dx, z = (land ? cz : lake.z) + d.dz;
          if (shoreDistance(x, z) < -3 && Math.hypot(x - ISLAND.x, z - ISLAND.z) > ISLAND.radius + 3) near.push({ ...d, x, z, y: WATER_LEVEL + .044 });
          else if (land && roadGrade(x, z).distance < 4.2) near.push({ ...d, x, z, y: walkHeightAt(x, z) + .149 });
        }
      }
      for (const p of near) {
        if (!motion && nr >= 16) break;
        const a = (p.phase + t * p.rate) % 1, r = (.05 + .74 * a) * p.scale;
        ripple(rain, nr++, p, 0, r, r, (1 - a) * .82 * rainW, p.y);
      }
    }
    finish(rain, nr);
  };
}

function snowSkins(scene) {
  const surfaces = new Set(['town-terrain', 'town-road', 'road-shoulder', 'brick-waterfront-promenade', 'market-flagstone-quay']);
  const list = [], skins = new Map();
  scene.traverse(o => {
    if (!o.isMesh || !surfaces.has(o.name)) return;
    const base = o.material;
    if (!skins.has(base)) {
      const m = base.clone(), amount = o.name === 'town-road' ? '.52' : '.92';
      m.name = 'town-snow-' + o.name;
      m.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec4 snowSite;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n snowSite=vec4(position,normal.y);');
        shader.fragmentShader = 'varying vec4 snowSite;\n' + shader.fragmentShader.replace('#include <color_fragment>',
          `#include <color_fragment>
           float drift=.71+.13*sin(snowSite.x*.41+sin(snowSite.z*.68))+.11*sin(snowSite.z*.91+snowSite.x*.28);
           float cover=${amount}*drift*smoothstep(.42,.91,snowSite.w)*smoothstep(-.2,.65,snowSite.y);
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.86,.92)*(.83+.17*drift),cover);`);
      };
      m.customProgramCacheKey = () => 'town-snow-' + amount;
      skins.set(base, m);
    }
    list.push([o, base, skins.get(base)]);
  });
  return on => { for (const [o, base, snow] of list) o.material = on ? snow : base; };
}
function iceFloeGeometry(random) {
  const positions = [], colors = [], channels = ALL_DOCKS.flatMap((a, i) => ALL_DOCKS.slice(i + 1).map(b => [a.berth, b.berth]));
  for (let i = 0; i < 165; i++) {
    const a = (i + random() * .48) / 165 * TAU, r = 2.3 + random() * 4.7;
    const p = shorePoint(a, -6.5 - random() * 9.5), rim = [];
    for (let j = 0; j < 7; j++) {
      const u = j / 7 * TAU, across = Math.cos(u) * (1.3 + random() * 1.35), along = Math.sin(u) * r;
      rim.push({ x: p.x + Math.cos(a) * across - Math.sin(a) * along, z: p.z + Math.sin(a) * across + Math.cos(a) * along });
    }
    if (rim.some(q => channels.some(([a, b]) => segmentDistance(q, a, b) < 31) ||
      ALL_DOCKS.some(d => distance(q, d.berth) < 36) || LANTERN_MARKET.boats.some(b => distance(q, b) < 11))) continue;
    ink.setHex(i % 3 === 0 ? 0xb9d8df : 0xd4e7e8);
    for (let j = 0; j < rim.length; j++) {
      for (const q of [p, rim[(j + 1) % rim.length], rim[j]]) {
        positions.push(q.x, WATER_LEVEL + (q === p ? .105 : .063), q.z);
        const k = q === p ? 1 : .85; colors.push(ink.r * k, ink.g * k, ink.b * k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals(); return g;
}
function printHeight(x, z) {
  const y = walkHeightAt(x, z), grade = roadGrade(x, z).distance, shore = shoreDistance(x, z);
  if (grade < 4.3) return y + .146;
  if (grade < 5.3) return y + .088;
  const a = Math.atan2(z / LAKE_STRETCH, x);
  if (shore > 6 && shore < 16 && marineAngle(a)) return y + (marketArc(a) ? .194 : .165);
  return y + .026;
}
function seasonalWoods(scene) {
  const boughs = [], wind = { value: 0 }, clock = { value: 0 };
  const spring = [0xe8c0cb, 0x92ac75, 0x779e6c, 0xb7bf82, 0xf0ced5], summer = [0x71915e, 0x4e835d, 0x819560, 0x5c9062];
  scene.getObjectByName('autumn-ridge-woods')?.traverse(o => {
    if (!o.isInstancedMesh || !o.instanceColor) return;
    const base = o.material, breeze = base.clone(), autumn = o.instanceColor;
    breeze.onBeforeCompile = shader => {
      shader.uniforms.townWind = wind; shader.uniforms.townClock = clock;
      shader.vertexShader = 'uniform float townWind,townClock;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float phase=instanceMatrix[3].x*.24+instanceMatrix[3].z*.18;
         transformed.x+=townWind*(sin(townClock*1.52+phase)+.42*sin(townClock*3.1+phase))*(.12+max(0.,position.y)*.18);`);
    };
    breeze.customProgramCacheKey = () => 'town-deciduous-breeze';
    function tint(palette) {
      const attr = autumn.clone(), perTree = o.geometry.type === 'PlaneGeometry' ? 18 : 6;
      for (let i = 0; i < attr.count; i++) {
        ink.setHex(palette[Math.floor(i / perTree) % palette.length]).multiplyScalar(.86 + .14 * ((i * 17) % 9) / 8);
        attr.setXYZ(i, ink.r, ink.g, ink.b);
      }
      return attr;
    }
    boughs.push({ o, base, breeze, visible: o.visible, colors: { autumn, spring: tint(spring), summer: tint(summer) } });
  });
  let season = null;
  return (now, t, motion) => {
    const next = now?.season ?? null; clock.value = t;
    wind.value = motion ? now?.weather === 'windy' ? .92 : .16 : 0;
    if (season === next) return;
    for (const { o, base, breeze, visible, colors } of boughs) {
      o.visible = visible && next !== 'winter'; o.material = next ? breeze : base;
      o.instanceColor = colors[next] ?? colors.autumn;
    }
    season = next;
  };
}
function makeSeasons(parent, scene, random) {
  const skins = snowSkins(scene), woods = seasonalWoods(scene);
  const snow = new THREE.MeshStandardMaterial({ color: 0xe7f0f2, roughness: .83 });
  const caps = pool(parent, 'town-snowy-rooflines', new THREE.BoxGeometry(1, 1, 1), snow, BUILDINGS.length * 2, false);
  let nc = 0;
  for (const b of BUILDINGS) {
    const yaw = b.turn * Math.PI / 2, y = b.groundY + b.floors * 3.6;
    if (b.flatRoof) stamp(caps, nc++, b.x, y + .285, b.z, b.w - .27, .16, b.d - .27, yaw);
    else for (const side of [-1, 1]) {
      const p = localPoint(b, side * (b.w / 4 + .25), 0);
      stamp(caps, nc++, p.x, y + 1.395, p.z, Math.hypot(b.w / 2 + .5, 2.4), .13, b.d + 1.38,
        yaw, 0, -side * Math.atan2(2.4, b.w / 2 + .5));
    }
  }
  finish(caps, nc); caps.computeBoundingSphere();
  const ice = new THREE.Mesh(iceFloeGeometry(random), new THREE.MeshStandardMaterial({ vertexColors: true,
    roughness: .28, metalness: .11, side: THREE.DoubleSide }));
  ice.name = 'town-shore-ice'; parent.add(ice);

  const rim = [[-.28,.06,.36],[-.37,.17,.69],[-.18,.19,.91],[0,.13,.80],[.17,.19,.91],[.36,.16,.67],[.28,.06,.36]];
  const petal = triangles(rim.slice(1).flatMap((q, i) => [[0,0,.02], rim[i], q])), bloom = [];
  for (let j = 0; j < 5; j++) {
    const a = j * TAU / 5;
    bloom.push([petal, j % 2 ? 0xffc7d7 : 0xf29dbb, 0, .07, 0, 1, 1, 1, 0, a]);
  }
  bloom.push([new THREE.CylinderGeometry(.22, .14, .14, 6), 0xffdc98, 0, .14, 0]);
  const beds = WATERFRONT_PROPS.filter(p => p.kind === 'planter');
  const flowers = pool(parent, 'town-spring-blossoms', coloredModel(bloom), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    beds.length * 10 + LANTERN_MARKET.trees.length * 52, false);
  let nb = 0;
  for (const p of [...beds, ...LANTERN_MARKET.trees]) {
    const tree = !p.kind, y = tree ? LANTERN_MARKET.deck + 2.35 : walkHeightAt(p.x, p.z) + 1.08;
    for (let j = 0; j < (tree ? 52 : 10); j++) {
      const a = random() * TAU, r = Math.sqrt(random()) * (tree ? 1.48 : .65), s = .095 + random() * .09;
      stamp(flowers, nb++, p.x + Math.cos(a) * r, y + (tree ? random() * 1.6 : random() * .29),
        p.z + Math.sin(a) * r, s, s, s, a, tree ? (random() - .5) * 2.8 : random() * .8);
    }
  }
  finish(flowers, nb); flowers.computeBoundingSphere();

  const sole = new THREE.Shape();
  sole.moveTo(-.081, -.13); sole.quadraticCurveTo(-.1, -.175, 0, -.18); sole.quadraticCurveTo(.091, -.18, .082, -.095);
  sole.quadraticCurveTo(.05, -.018, .086, .055); sole.quadraticCurveTo(.12, .195, .009, .20);
  sole.quadraticCurveTo(-.107, .19, -.087, .055); sole.quadraticCurveTo(-.065, -.024, -.081, -.13);
  const prints = pool(parent, 'town-snow-footprints', new THREE.ShapeGeometry(sole, 5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x8298a7, side: THREE.DoubleSide, transparent: true, opacity: .73, depthWrite: false }), 48);
  let tracks = [], previous = null, foot = 0, snowOn = null, day = null;
  function reset() { skins(false); woods(null, 0, false); snowOn = null; tracks = []; previous = null; foot = 0; finish(prints, 0); }
  function update(t, game, now, indoors, motion) {
    woods(now, t, motion);
    const cover = now.season === 'winter' || now.weather === 'snowy', p = game.player;
    if (cover !== snowOn) { skins(cover); snowOn = cover; tracks = []; previous = null; }
    if (day !== now.day) { tracks = []; previous = null; day = now.day; }
    caps.visible = cover; ice.visible = now.season === 'winter'; flowers.visible = now.season === 'spring' && !cover;
    const outside = cover && !indoors && !game.driving && !game.life?.cycling && p.towerY == null && dockFloor(p.x, p.z) === null;
    if (outside) {
      const d = previous ? distance(p, previous) : 0;
      if (previous && d >= (p.sprinting ? 1.02 : .70) && d < 4.5 && p.moving) {
        const yaw = Math.atan2(previous.x - p.x, previous.z - p.z), side = foot++ % 2 ? -.125 : .125;
        const x = p.x + Math.cos(yaw) * side, z = p.z - Math.sin(yaw) * side;
        const gx = (walkHeightAt(x + .13, z) - walkHeightAt(x - .13, z)) / .26;
        const gz = (walkHeightAt(x, z + .13) - walkHeightAt(x, z - .13)) / .26;
        tracks.push({ x, z, y: printHeight(x, z), yaw: yaw + side * .47, t,
          pitch: -Math.atan(gx * Math.sin(yaw) + gz * Math.cos(yaw)), roll: Math.atan(gx * Math.cos(yaw) - gz * Math.sin(yaw)) });
        if (tracks.length > 48) tracks.shift();
        previous = { x: p.x, z: p.z };
      } else if (!previous || d >= 4.5 || !p.moving) previous = { x: p.x, z: p.z };
    } else previous = null;
    while (tracks.length && t - tracks[0].t > 65) tracks.shift();
    tracks.forEach((s, i) => {
      const size = clamp((65 - (t - s.t)) / 9, .02, 1);
      stamp(prints, i, s.x, s.y, s.z, size, 1, size, s.yaw, s.pitch, s.roll);
    });
    finish(prints, tracks.length);
  }
  return { update, reset, skins, woods };
}

export function buildTownAtmosphere({ scene, camera, sky, moon, moonGlow, moonlight, hemisphere, lake, materials, glowMap,
  motionEnabled = () => true, mountainSnow = null, mountainHaze = null }) {
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const water = lake.material.uniforms;
  const wTypes = ['sunny', 'rainy', 'foggy', 'windy', 'snowy'];
  const wState = { sunny: 1, rainy: 0, foggy: 0, windy: 0, snowy: 0 };
  let town = null, saved = null, previousGame = null, wet = -1, lastT = 0, cloudClock = 0;
  function build() {
    const root = new THREE.Group(), random = randomGenerator(30523);
    root.name = 'town-atmosphere';
    const lunar = moon.clone(), halo = moonGlow.clone();
    lunar.material = moon.material.clone(); halo.material = moonGlow.material.clone();
    lunar.name = 'town-moon'; halo.name = 'town-moon-halo'; root.add(lunar, halo);
    return { root, lunar, halo, sky: townSky(), fog: new THREE.FogExp2(0, .001), lightDir: new THREE.Vector3(),
      moonDir: new THREE.Vector3(), mist: makeMist(root, glowMap, random), air: makeAir(root, random),
      lakeLife: makeLakeLife(root, random), seasons: makeSeasons(root, scene, random), show: null };
  }
  function setWet(amount) {
    if (Math.abs(wet - amount) < .004) return;
    for (const [m, original, rough, metal] of saved.paving) {
      m.color.copy(original).multiplyScalar(1 - .43 * amount);
      m.roughness = rough + (Math.min(rough, .19) - rough) * amount;
      m.metalness = metal + (Math.max(metal, .19) - metal) * amount;
    }
    wet = amount;
  }
  function resetWeather(weather) {
    for (const k of wTypes) wState[k] = k === weather ? 1 : 0;
  }
  function enter(game, now, t) {
    if (!town) town = build();
    const paving = [...new Set([materials.asphalt, materials.paving, scene.getObjectByName('market-flagstone-quay')?.material].filter(Boolean))];
    saved = { sky: sky.material, fog: scene.fog, background: scene.background, moon: moon.visible, glow: moonGlow.visible,
      keyColor: moonlight.color.clone(), keyPosition: moonlight.position.clone(), keyIntensity: moonlight.intensity,
      ambient: hemisphere.color.clone(), ground: hemisphere.groundColor.clone(), fillIntensity: hemisphere.intensity,
      waterColor: water.waterColor.value.clone(), sunColor: water.sunColor.value.clone(),
      sunDirection: water.sunDirection.value.clone(), ripple: water.distortionScale.value,
      paving: paving.map(m => [m, m.color.clone(), m.roughness, m.metalness]) };
    sky.material = town.sky; scene.fog = town.fog; scene.background = town.fog.color;
    moon.visible = moonGlow.visible = false; scene.add(town.root); previousGame = game; wet = -1;
    resetWeather(now.weather); lastT = t; cloudClock = t;
  }
  function exit() {
    if (!saved) return;
    town.seasons.reset(); setWet(0);
    if (mountainSnow) mountainSnow.value = 0;
    if (mountainHaze) { mountainHaze.color.value.setHex(0x52646c); mountainHaze.amount.value = .32; }
    town.root.removeFromParent();
    sky.material = saved.sky; scene.fog = saved.fog; scene.background = saved.background;
    moon.visible = saved.moon; moonGlow.visible = saved.glow;
    moonlight.color.copy(saved.keyColor); moonlight.position.copy(saved.keyPosition); moonlight.intensity = saved.keyIntensity;
    hemisphere.color.copy(saved.ambient); hemisphere.groundColor.copy(saved.ground); hemisphere.intensity = saved.fillIntensity;
    water.waterColor.value.copy(saved.waterColor); water.sunColor.value.copy(saved.sunColor);
    water.sunDirection.value.copy(saved.sunDirection); water.distortionScale.value = saved.ripple;
    saved = null; previousGame = null;
  }
  function updateTownAtmo(t, game, now) {
    if (!now) { exit(); return; }
    if (saved && game !== previousGame) exit();
    if (!saved) enter(game, now, t);
    const dt = clamp(t - lastT, 0, 1.5); lastT = t;
    const alpha = 1 - Math.exp(-dt * 2.2);
    for (const k of wTypes) wState[k] += ((k === now.weather ? 1 : 0) - wState[k]) * alpha;
    const w = wState;
    const u = town.sky.uniforms, day = now.daylight;
    const cloud = .12 * w.sunny + .39 * w.windy + .91 * w.rainy + .78 * w.foggy + .86 * w.snowy;
    const dusk = now.dusk * (1 - cloud * .55);
    const a = (now.hour - 6) * TAU / 24, tilt = now.season === 'summer' ? .115 : now.season === 'winter' ? -.13 : 0;
    const sun = u.sun.value.set(Math.cos(a), .86 * Math.sin(a) + tilt, -.49 - .16 * Math.sin(a)).normalize();
    u.topColor.value.copy(paint.night).lerp(paint.blue, day).lerp(paint.violet, dusk * .70).lerp(paint.lead, day * cloud * .79);
    u.horizon.value.copy(paint.dark).lerp(paint.pale, day).lerp(paint.apricot, dusk * .96).lerp(paint.grey, day * cloud * .84);
    u.sunTint.value.copy(paint.noon).lerp(paint.gold, dusk); u.dusk.value = dusk; u.cloud.value = cloud;
    u.light.value = day; u.stars.value = clamp((1 - day * .95) ** 1.35 * (1 - cloud * .55) * (1 - now.dusk * .45), 0, 1);
    const motion = motionEnabled() && !media?.matches;
    cloudClock += dt * (motion ? 1 + 1.8 * w.windy : .15); u.clock.value = cloudClock;
    const nightSpan = clamp((now.hour >= 17 ? now.hour - 17 : now.hour + 7) / 14, 0, 1);
    const lunar = town.moonDir.set(
      0.32 * Math.cos(nightSpan * Math.PI),
      0.13 + 0.19 * Math.sin(nightSpan * Math.PI),
      -0.94
    ).normalize();
    town.lunar.visible = town.halo.visible = lunar.y > -.03 && day < .68;
    if (town.lunar.visible) {
      town.lunar.position.copy(camera.position).addScaledVector(lunar, 4500); town.halo.position.copy(town.lunar.position);
      town.lunar.material.opacity = clamp((1 - day * 0.72) * (1 - 0.65 * cloud), 0.14, 1);
      town.halo.material.opacity = .24 * town.lunar.material.opacity;
    }
    const solar = THREE.MathUtils.smoothstep(sun.y, -.24, -.035), dir = town.lightDir.copy(lunar).lerp(sun, solar);
    dir.z -= Math.sin(solar * Math.PI) * .8; dir.y = Math.max(.085, dir.y); dir.normalize();
    moonlight.position.copy(moonlight.target.position).addScaledVector(dir, 1800);
    moonlight.color.copy(paint.moon).lerp(paint.noon, day).lerp(paint.gold, dusk * solar).lerp(paint.overcast, cloud * day * .64);
    moonlight.intensity = (.62 + day * 2.58 + dusk * solar * .69) * (1 - cloud * .62);
    hemisphere.color.copy(paint.moon).lerp(paint.pale, day).lerp(u.horizon.value, dusk * .30);
    hemisphere.groundColor.setHex(now.season === 'winter' ? 0xb5c4c9 : now.season === 'autumn' ? 0x81694d : 0x7d8965);
    hemisphere.intensity = .84 + day * 1.14;
    town.fog.color.copy(u.horizon.value);
    const morning = Math.max(0, 1 - Math.abs(now.hour - 6.4) / 3.2);
    town.fog.density = (.0044 * w.foggy + .00215 * w.rainy + .00265 * w.snowy + .00092 * w.windy + .00063 * w.sunny +
      morning * .00078) * (game.binoculars ? .72 : 1);
    water.sunDirection.value.copy(dir); water.sunColor.value.copy(moonlight.color).multiplyScalar(.62 + day * .7 + dusk * .47);
    water.waterColor.value.copy(paint.deep).lerp(paint.jade, day).lerp(paint.still, cloud * .63);
    water.distortionScale.value = 2.7 * w.windy + 1.65 * w.rainy + (now.season === 'winter' ? .34 : .68) * (w.sunny + w.foggy + w.snowy);
    setWet(w.rainy);
    if (mountainSnow) {
      const targetSnow = clamp((now.season === 'winter' ? .88 : 0) + w.snowy * .92, 0, 1);
      mountainSnow.value += (targetSnow - mountainSnow.value) * alpha;
    }
    if (mountainHaze) {
      mountainHaze.color.value.copy(u.horizon.value);
      mountainHaze.amount.value = clamp(.28 + .58 * w.foggy + .44 * w.rainy + .56 * w.snowy + .14 * w.windy, .24, .92);
    }
    const indoors = townIndoors(game) || (game.driving && !aboard(game));
    town.mist(t, now, camera, motion, w); town.air(t, game, now, camera, motion, indoors, w);
    town.seasons.update(t, game, now, indoors, motion); town.lakeLife(t, game, now, camera, motion, w);
    if (motion && festivalEvening(now)) {
      if (!town.show) {
        town.show = createFireworkShow(town.root, glowMap); town.show.group.name = 'town-festival-fireworks';
        town.show.light.removeFromParent();
      }
      town.show.group.visible = true;
      const age = t % FESTIVAL_PERIOD;
      town.show.update({ elapsed: age, flare: { state: age < 12 ? 'burning' : 'spent', x: FESTIVAL_SITE.x,
        y: WATER_LEVEL, z: FESTIVAL_SITE.z, burstAt: 0 } });
    } else if (town.show) town.show.group.visible = false;
  }
  updateTownAtmo.mix = wState;
  updateTownAtmo.prewarm = (renderer, cam, renderWarm = null) => {
    if (!town) town = build();
    if (!town.show) {
      town.show = createFireworkShow(town.root, glowMap);
      town.show.group.name = 'town-festival-fireworks';
      town.show.light.removeFromParent();
    }
    const prevSky = sky.material, prevFog = scene.fog, prevBg = scene.background;
    const prevMoon = moon.visible, prevGlow = moonGlow.visible;
    const names = ['town-airborne-weather', 'town-morning-mist', 'town-rain-ripples', 'town-lake-wakes',
      'town-snowy-rooflines', 'town-shore-ice', 'town-spring-blossoms', 'town-snow-footprints'];
    const vis = names.map(n => { const m = town.root.getObjectByName(n); return [m, m?.visible, m?.count]; });
    sky.material = town.sky; scene.fog = town.fog; scene.background = town.fog.color;
    moon.visible = moonGlow.visible = false;
    scene.add(town.root);
    town.show.group.visible = true;
    for (const [m] of vis) if (m) { m.visible = true; if ('count' in m && m.count === 0) m.count = 1; }
    town.seasons.skins(true);
    town.seasons.woods({ season: 'summer', weather: 'windy' }, 0, true);
    if (renderWarm) renderWarm(town.root); else renderer.compile(scene, cam);
    town.seasons.reset();
    if (renderWarm) renderWarm(town.root); else renderer.compile(scene, cam);
    town.show.group.visible = false;
    for (const [m, v, c] of vis) if (m) { m.visible = !!v; if ('count' in m) m.count = c; }
    town.root.removeFromParent();
    sky.material = prevSky; scene.fog = prevFog; scene.background = prevBg;
    moon.visible = prevMoon; moonGlow.visible = prevGlow;
  };
  return updateTownAtmo;
}
