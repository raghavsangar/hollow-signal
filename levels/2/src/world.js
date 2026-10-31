import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import { createAtmosphere } from './atmosphere.js';
import { createFireworkShow } from './fireworks.js';
import { BEACON, HUTS, SHRINE, OLD_HUT, RELICS, BRIDGES, FLARE, ROOFTOP_FLARES, WATER_LEVEL, riverX, riverWidth, bridgeHeight,
  beaconAngle, terrainHeightAt, heightAt, pathDistance, randomGenerator, clamp } from './core.js';

const random = randomGenerator(48193);
const dummy = new THREE.Object3D();
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
const circleGeometry = new THREE.CircleGeometry(1, 24);
const color = new THREE.Color();
const temp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function pineTexture(diffuse, alpha) {
  const twig = document.createElement('canvas'); twig.width = 480; twig.height = 900;
  const ctx = twig.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(alpha, 0, 0, alpha.width * 0.245, alpha.height * 0.45, 0, 0, 480, 900);
  const mask = ctx.getImageData(0, 0, 480, 900);
  ctx.drawImage(diffuse, 0, 0, diffuse.width * 0.245, diffuse.height * 0.45, 0, 0, 480, 900);
  const image = ctx.getImageData(0, 0, 480, 900);
  for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = mask.data[i];
  ctx.putImageData(image, 0, 0);
  return canvasTexture(2048, (context, size) => {
    context.translate(size / 2, size * 0.95);
    context.strokeStyle = '#64543a'; context.lineWidth = 11;
    context.beginPath(); context.moveTo(0, 0); context.bezierCurveTo(-40, -500, 60, -900, -20, -1450); context.stroke();
    for (let tier = 0; tier < 13; tier++) {
      const t = tier / 13;
      const width = Math.sin((t * 0.75 + 0.13) * Math.PI) * (1 - t * 0.5) * 650;
      for (const sign of [-1, 1]) {
        const by = -140 - tier * 102 + random() * 60;
        const bx = Math.sin(tier) * 36;
        context.strokeStyle = '#655840'; context.lineWidth = 4;
        context.beginPath(); context.moveTo(bx, by); context.quadraticCurveTo(sign * width * 0.65, by - 25, sign * width, by - 190); context.stroke();
        for (let j = 0; j < 5; j++) {
          const part = j / 5;
          context.save(); context.translate(bx + sign * width * part, by - part * part * 170);
          context.rotate(sign * (0.6 + random() * 0.5));
          const length = 240 + random() * 240;
          context.drawImage(twig, -length * 0.27, -length, length * 0.54, length);
          context.restore();
        }
      }
    }
    context.drawImage(twig, -140, -1870, 280, 525);
  });
}
function fernTexture() {
  return canvasTexture(512, (ctx, s) => {
    for (let stem = 0; stem < 10; stem++) {
      const angle = -Math.PI / 2 + (stem - 4.5) * 0.22;
      const length = 200 + random() * 210;
      const origin = { x: s / 2, y: s * 0.98 };
      const ex = origin.x + Math.cos(angle) * length, ey = origin.y + Math.sin(angle) * length;
      ctx.strokeStyle = '#687452'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(ex, ey); ctx.stroke();
      for (let t = 0.14; t < 0.96; t += 0.055) {
        const x = origin.x + (ex - origin.x) * t, y = origin.y + (ey - origin.y) * t;
        const leaf = Math.sin(t * Math.PI) * 34;
        for (const sign of [-1, 1]) {
          const a = angle + sign * 0.95;
          const lx = x + Math.cos(a) * leaf, ly = y + Math.sin(a) * leaf;
          ctx.fillStyle = `hsl(${93 + random() * 20},${16 + random() * 15}%,${18 + random() * 20}%)`;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(lx - 6, ly + 8, lx, ly);
          ctx.quadraticCurveTo(lx + 7, ly + 7, x, y); ctx.fill();
        }
      }
    }
  });
}
function fogTexture() {
  return canvasTexture(256, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#c2d5cb40'); grad.addColorStop(0.35, '#aabdb528'); grad.addColorStop(1, '#aabdb500');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, s, s);
  });
}
function labelTexture(text, subtitle = '') {
  return canvasTexture(512, (ctx) => {
    ctx.fillStyle = '#252b24'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = `rgba(180,173,140,${random() * 0.07})`;
      ctx.fillRect(random() * 512, random() * 512, random() * 8, 1);
    }
    ctx.strokeStyle = '#aba17a'; ctx.lineWidth = 3; ctx.strokeRect(25, 115, 462, 270);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ddd3ac'; ctx.font = '32px Georgia'; ctx.fillText(text, 256, 235);
    ctx.font = '16px monospace'; ctx.fillText(subtitle, 256, 285);
  });
}
function isolateFace(image) {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  ctx.scale(768 / 260, 1152 / 390); ctx.translate(-280, -170);
  ctx.beginPath(); ctx.moveTo(317, 202);
  ctx.bezierCurveTo(360, 197, 415, 198, 455, 182);
  ctx.bezierCurveTo(489, 211, 501, 255, 506, 311);
  ctx.bezierCurveTo(513, 345, 525, 386, 512, 425);
  ctx.bezierCurveTo(497, 475, 465, 520, 421, 541);
  ctx.bezierCurveTo(380, 529, 346, 477, 326, 439);
  ctx.bezierCurveTo(304, 399, 301, 355, 293, 320);
  ctx.bezierCurveTo(286, 278, 295, 230, 317, 202); ctx.closePath(); ctx.clip();
  ctx.drawImage(image, 0, 0, 1024, 576);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, url: canvas.toDataURL('image/png') };
}
function object(geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, parent) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent?.add(mesh); return mesh;
}
function instanced(geometry, material, transforms, parent, shadow = true, tint = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((v, i) => {
    dummy.position.set(v.x, v.y, v.z);
    dummy.rotation.set(v.rx || 0, v.ry || 0, v.rz || 0);
    if (v.q) dummy.quaternion.copy(v.q);
    dummy.scale.set(v.sx ?? 1, v.sy ?? 1, v.sz ?? 1);
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    if (tint) { color.setHSL(0.24 + random() * 0.05, 0.11, 0.55 + random() * 0.35); mesh.setColorAt(i, color); }
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  mesh.computeBoundingSphere(); parent.add(mesh); return mesh;
}

function shrineRoofGeometry() {
  const vertices = [], uv = [], indices = [];
  const tiers = [[5.1, 5.9, 4], [4.5, 5.3, 3.8], [1.35, 1.65, 5.25], [0.2, 0.9, 5.55]];
  for (const [x, z, y] of tiers) for (const [sx, sz] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
    vertices.push(x * sx, y, z * sz);
    uv.push(x * sx / 10.2 + 0.5, z * sz / 11.8 + 0.5);
  }
  for (let tier = 0; tier < tiers.length - 1; tier++) for (let side = 0; side < 4; side++) {
    const a = tier * 4 + side, b = tier * 4 + (side + 1) % 4;
    indices.push(a, b, b + 4, a, b + 4, a + 4);
  }
  indices.push(12, 13, 14, 12, 14, 15);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export async function createScene(canvas, data, onProgress) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1b2b2c, 0.0105);
  const camera = new THREE.PerspectiveCamera(73, innerWidth / innerHeight, 0.08, 700);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const loader = new THREE.TextureLoader();
  let count = 0;
  const load = async (url, srgb = false) => {
    const texture = await loader.loadAsync(`/assets/${url}`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    onProgress(++count / 19);
    return texture;
  };
  const materials = {};
  await Promise.all(['ground', 'bark', 'wood', 'rock', 'concrete'].map(async (name) => {
    const [map, normalMap, roughnessMap] = await Promise.all([
      load(`${name}-color.jpg`, true), load(`${name}-normal.jpg`), load(`${name}-rough.jpg`),
    ]);
    materials[name] = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.95,
      normalScale: new THREE.Vector2(name === 'bark' ? 1.4 : 0.8, name === 'bark' ? 1.4 : 0.8) });
  }));
  const sourceFace = await load('apparition-reference.jpg', true);
  const face = isolateFace(sourceFace.image); sourceFace.dispose();
  const [pineColor, pineAlpha, pineNormal] = await Promise.all([
    load('pine-color.jpg', true), load('pine-alpha.jpg'), load('pine-normal.jpg'),
  ]);

  scene.add(new THREE.HemisphereLight(0x99b9c9, 0x323d2b, 0.95));
  const moonlight = new THREE.DirectionalLight(0x9ab8cd, 1.2);
  moonlight.position.set(-80, 110, -70);
  scene.add(moonlight);
  const skyUniforms = { time: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vWorld; void main(){vWorld=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vWorld;uniform float time;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(vWorld);float h=max(d.y,0.);
      vec3 c=mix(vec3(.075,.125,.14),vec3(.005,.014,.028),pow(h,.45));
      vec2 uv=d.xz/(h+.18)*1.6+time*.001;
      float cloud=noise(uv)*.5+noise(uv*2.7)*.25+noise(uv*7.1)*.125;
      c=mix(c,vec3(.055,.078,.084),smoothstep(.3,.72,cloud)*.8);
      gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6.7, 32, 24), new THREE.MeshBasicMaterial({ color: 0xd9e4d3, fog: false }));
  const moonOffset = new THREE.Vector3(-130, 170, -370);
  moon.position.copy(moonOffset); scene.add(moon);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTexture(), color: 0xc3dece, transparent: true, opacity: 0.85, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.copy(moon.position); glow.scale.set(105, 105, 1); scene.add(glow);

  const terrain = new THREE.PlaneGeometry(560, 560, 250, 250);
  terrain.rotateX(-Math.PI / 2);
  const positions = terrain.attributes.position, colors = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i, terrainHeightAt(x, z));
    const path = 1 - clamp((pathDistance(x, z) - 1) / 2.8, 0, 1);
    color.set(0xb0b6a2).lerp(new THREE.Color(0x8a7a60), path * 0.78);
    color.multiplyScalar(0.85 + random() * 0.15); colors.push(color.r, color.g, color.b);
  }
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  for (const map of [materials.ground.map, materials.ground.normalMap, materials.ground.roughnessMap]) map.repeat.set(140, 140);
  materials.ground.vertexColors = true;
  const ground = new THREE.Mesh(terrain, materials.ground); ground.name = 'forest-ground';
  ground.receiveShadow = true; scene.add(ground);
  const groundSegments = terrain.parameters.widthSegments, groundStep = terrain.parameters.width / groundSegments;
  const groundHalf = terrain.parameters.width / 2, groundStride = groundSegments + 1;
  function groundSurfaceAt(x, z) {
    const column = clamp(Math.floor((x + groundHalf) / groundStep), 0, groundSegments - 1);
    const row = clamp(Math.floor((z + groundHalf) / groundStep), 0, groundSegments - 1);
    const a = row * groundStride + column, b = a + groundStride, d = a + 1, c = b + 1;
    const u = (x - positions.getX(a)) / (positions.getX(d) - positions.getX(a));
    const v = (z - positions.getZ(a)) / (positions.getZ(b) - positions.getZ(a));
    return u + v <= 1
      ? positions.getY(a) * (1 - u - v) + positions.getY(d) * u + positions.getY(b) * v
      : positions.getY(c) * (u + v - 1) + positions.getY(b) * (1 - u) + positions.getY(d) * (1 - v);
  }
  function groundFooting(x, z, radius) {
    let bottom = Infinity, top = groundSurfaceAt(x, z);
    // Every point on a terrain triangle is above its lowest vertex.
    const minX = Math.floor((x - radius + groundHalf) / groundStep);
    const maxX = Math.ceil((x + radius + groundHalf) / groundStep);
    const minZ = Math.floor((z - radius + groundHalf) / groundStep);
    const maxZ = Math.ceil((z + radius + groundHalf) / groundStep);
    for (let row = minZ; row <= maxZ; row++) for (let column = minX; column <= maxX; column++) {
      bottom = Math.min(bottom, positions.getY(clamp(row, 0, groundSegments) * groundStride + clamp(column, 0, groundSegments)));
    }
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16;
      top = Math.max(top, groundSurfaceAt(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius));
    }
    return { bottom: bottom - 0.15, top: top + 0.035 };
  }
  const waterVertices = [], waterIndices = [];
  for (let i = 0; i <= 280; i++) {
    const z = -280 + i * 2, center = riverX(z), width = riverWidth(z) + 2.2;
    waterVertices.push(center - width, -z, 0, center + width, -z, 0);
    if (i < 280) { const j = i * 2; waterIndices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  }
  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(waterVertices, 3));
  waterGeometry.setIndex(waterIndices); waterGeometry.computeVertexNormals();
  const normalData = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4, a = x / 256 * Math.PI * 2, b = y / 256 * Math.PI * 2;
    normalData[i] = 128 + Math.sin(a * 7 + Math.sin(b * 3)) * 17 + Math.cos(a * 19 + b * 11) * 7;
    normalData[i + 1] = 128 + Math.cos(b * 9 + Math.sin(a * 2)) * 17;
    normalData[i + 2] = 252; normalData[i + 3] = 255;
  }
  const waterNormal = new THREE.DataTexture(normalData, 256, 256);
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.magFilter = waterNormal.minFilter = THREE.LinearFilter; waterNormal.needsUpdate = true;
  const river = new Water(waterGeometry, { textureWidth: 768, textureHeight: 768, waterNormals: waterNormal,
    sunDirection: moon.position.clone().normalize(), sunColor: 0xd7e9ef, waterColor: 0x071c21,
    distortionScale: 1.25, fog: true });
  river.name = 'Blackwater river';
  river.rotation.x = -Math.PI / 2; river.position.y = WATER_LEVEL;
  river.material.uniforms.size.value = 3.5;
  river.material.fragmentShader = river.material.fragmentShader.replace('pow( direction, shiny )', 'pow( direction, shiny * 0.55 )');
  river.material.uniforms.hauntPosition = { value: new THREE.Vector2() };
  river.material.uniforms.hauntStrength = { value: 0 };
  river.material.fragmentShader = `uniform vec2 hauntPosition; uniform float hauntStrength;\n${river.material.fragmentShader}`
    .replace('vec3 scatter =', `reflectance = max(reflectance,
      hauntStrength * (1.0-smoothstep(1.8,4.5,length(worldPosition.xz-hauntPosition))));
      vec3 scatter =`);
  scene.add(river);
  for (const map of [materials.bark.map, materials.bark.normalMap, materials.bark.roughnessMap]) map.repeat.set(2, 9);
  for (const map of [materials.wood.map, materials.wood.normalMap, materials.wood.roughnessMap]) map.repeat.set(2, 2);
  for (const map of [materials.concrete.map, materials.concrete.normalMap, materials.concrete.roughnessMap]) map.repeat.set(2, 5);

  const pine = pineTexture(pineColor.image, pineAlpha.image), fern = fernTexture();
  pineColor.dispose(); pineAlpha.dispose(); pineNormal.dispose();
  const leaves = new THREE.MeshStandardMaterial({ map: pine, alphaTest: 0.27, side: THREE.DoubleSide,
    roughness: 1, color: 0xb5c4a4, emissive: 0x1d2b1d, emissiveIntensity: 0.18 });
  const fernMaterial = new THREE.MeshStandardMaterial({ map: fern, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1, color: 0x98a68c });
  const trunkGeometry = new THREE.CylinderGeometry(0.08, 1, 1, 16, 8);
  const branchGeometry = new THREE.CylinderGeometry(0.08, 1, 1, 6, 1);
  const trunkPosition = trunkGeometry.attributes.position;
  for (let i = 0; i < trunkPosition.count; i++) {
    const y = trunkPosition.getY(i), bend = (y + 0.5) ** 2;
    trunkPosition.setX(i, trunkPosition.getX(i) + Math.sin(y * 6) * bend * 0.15);
    trunkPosition.setZ(i, trunkPosition.getZ(i) + Math.cos(y * 8) * bend * 0.11);
  }
  trunkGeometry.computeVertexNormals();
  const leafGeometry = new THREE.PlaneGeometry(1, 1);
  const boughGeometry = new THREE.PlaneGeometry(1, 1, 4, 2);
  const boughPositions = boughGeometry.attributes.position;
  for (let i = 0; i < boughPositions.count; i++) {
    const x = boughPositions.getX(i), y = boughPositions.getY(i);
    boughPositions.setZ(i, -x * x * 0.7 + Math.sin(y * 4) * 0.035);
  }
  boughGeometry.computeVertexNormals();
  // Spatial batches retain frustum culling without one draw call per tree.
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
    const trees = data.trees.filter((t) => Math.floor((t.x + 250) / 100) === gx + 2
      && Math.floor((t.z + 250) / 100) === gz + 2);
    const trunks = [], branches = [], crowns = [], ferns = [];
    for (const t of trees) {
      const y = heightAt(t.x, t.z);
      const bottom = Math.min(y, groundFooting(t.x, t.z, t.radius).bottom), top = y + t.height;
      trunks.push({ x: t.x, y: (bottom + top) / 2, z: t.z, sx: t.radius, sy: top - bottom, sz: t.radius, ry: t.angle });
      for (let tier = 0; tier < 8; tier++) {
        const h = t.height * (0.31 + tier * 0.085);
        const length = (1 - tier * 0.11) * (4.4 + t.seed * 2.7);
        for (let side = 0; side < (t.dead ? 2 : 5); side++) {
          const a = t.angle + side * Math.PI * 0.4 + tier * 2.4;
          const slope = -0.17 + tier * 0.07 + (random() - 0.5) * 0.25;
          const direction = new THREE.Vector3(Math.cos(a), slope, Math.sin(a)).normalize();
          const right = new THREE.Vector3().crossVectors(direction, UP).normalize();
          const normal = new THREE.Vector3().crossVectors(right, direction).normalize();
          const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, direction, normal));
          q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, (random() - 0.5) * 0.8));
          const branchLength = t.dead ? length * 0.55 : length * 0.8;
          branches.push({ x: t.x + direction.x * branchLength / 2, y: y + h + direction.y * branchLength / 2,
            z: t.z + direction.z * branchLength / 2, sx: 0.035 + (8 - tier) * 0.009, sy: branchLength, sz: 0.07, q });
          if (!t.dead) crowns.push({ x: t.x + direction.x * length / 2, y: y + h + direction.y * length / 2 + (random() - 0.5) * 0.8,
            z: t.z + direction.z * length / 2, sx: length * (0.8 + random() * 0.25), sy: length * (1.1 + random() * 0.35), sz: length, q });
        }
      }
    }
    for (const b of data.bushes.filter((t) => Math.floor((t.x + 250) / 100) === gx + 2
      && Math.floor((t.z + 250) / 100) === gz + 2)) {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4;
        ferns.push({ x: b.x + Math.cos(a) * b.radius * 0.45, y: heightAt(b.x, b.z) + b.height * 0.5,
          z: b.z + Math.sin(a) * b.radius * 0.45, sx: b.radius * 1.5, sy: b.height, ry: a });
      }
    }
    // Low understory fern clusters break up empty ground between large bushes.
    for (let i = 0; i < 320; i++) {
      const x = gx * 100 + (random() - 0.5) * 100, z = gz * 100 + (random() - 0.5) * 100;
      if (Math.abs(x - riverX(z)) < riverWidth(z) + 2.5
        || BRIDGES.some((b) => Math.abs(x - b.x) < b.length / 2 + 3 && Math.abs(z - b.z) < b.width / 2 + 2)
        || pathDistance(x, z) < 2 || HUTS.some((h) => Math.hypot(x - h.x, z - h.z) < 10)
        || Math.hypot(x - OLD_HUT.x, z - OLD_HUT.z) < 13
        || Math.hypot(x - BEACON.x, z - BEACON.z) < 13) continue;
      const scale = 0.4 + random() * 0.8;
      for (let a = 0; a < 3; a++) ferns.push({ x, y: heightAt(x, z) + scale * 0.5, z, sx: scale * 1.6, sy: scale, ry: a * Math.PI / 3 });
    }
    if (trunks.length) {
      const mesh = instanced(trunkGeometry, materials.bark, trunks, scene, true, true);
      mesh.name = 'grounded-forest-trunks'; mesh.userData.trees = trees;
    }
    if (branches.length) instanced(branchGeometry, materials.bark, branches, scene);
    if (crowns.length) instanced(boughGeometry, leaves, crowns, scene, true, true);
    if (ferns.length) instanced(leafGeometry, fernMaterial, ferns, scene, false, true);
  }
  const rockGeometry = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  for (let i = 0; i < rockGeometry.attributes.position.count; i++) {
    temp.fromBufferAttribute(rockGeometry.attributes.position, i);
    temp.multiplyScalar(0.9 + Math.sin(temp.x * 7 + temp.z * 3) * Math.cos(temp.y * 5) * 0.12);
    rockGeometry.attributes.position.setXYZ(i, temp.x, temp.y, temp.z);
  }
  rockGeometry.computeVertexNormals();
  const forestRocks = instanced(rockGeometry, materials.rock, data.rocks.map((r) => ({ x: r.x, z: r.z,
    y: heightAt(r.x, r.z) + r.height * 0.25, sx: r.radius, sy: r.height, sz: r.radius * 0.86, ry: r.angle })), scene);
  instanced(cylinderGeometry, materials.bark, data.logs.map((l) => ({ x: l.x, y: heightAt(l.x, l.z) + 0.65,
    z: l.z, sx: 0.7, sy: l.w, sz: 0.7, rz: Math.PI / 2 })), scene);
  const endGrain = canvasTexture(256, (ctx) => {
    ctx.fillStyle = '#817357'; ctx.fillRect(0, 0, 256, 256); ctx.translate(128, 128);
    for (let r = 8; r < 130; r += 4 + random() * 6) {
      ctx.strokeStyle = `rgba(35,29,20,${0.1 + random() * 0.3})`;
      ctx.lineWidth = 1 + random() * 2; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.96, 0.1, 0, Math.PI * 2); ctx.stroke();
    }
  });
  const ends = [];
  for (const l of data.logs) for (const s of [-1, 1]) ends.push({ x: l.x + s * (l.w / 2 + 0.01),
    y: heightAt(l.x, l.z) + 0.65, z: l.z, sx: 0.68, sy: 0.68, ry: s * Math.PI / 2 });
  instanced(circleGeometry, new THREE.MeshStandardMaterial({ map: endGrain, roughness: 1 }), ends, scene);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x323a36, metalness: 0.76, roughness: 0.53 });
  const rust = new THREE.MeshStandardMaterial({ map: materials.wood.map, color: 0x48423b, roughness: 0.9, metalness: 0.2 });
  const lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) });
  const bridgeMaterial = materials.wood.clone(); bridgeMaterial.color.set(0x92998a);
  const archStone = materials.rock.clone(); archStone.color.set(0x929a81);
  const archBlocks = [];
  const planks = [], posts = [], nails = [], foundations = [];
  for (const b of BRIDGES) {
    if (b.style === 'arch') {
      const arch = new THREE.Group(); arch.name = `stone-arch-${b.name}`; arch.userData.bridge = b;
      arch.position.set(b.x, 0, b.z); scene.add(arch);
      const profile = new THREE.Shape(), segments = 32;
      for (let i = 0; i <= segments; i++) {
        const x = -b.length / 2 + b.length * i / segments, y = bridgeHeight(b, b.x + x);
        if (i === 0) profile.moveTo(x, y); else profile.lineTo(x, y);
      }
      for (let i = segments; i >= 0; i--) {
        const x = -b.length / 2 + b.length * i / segments;
        profile.lineTo(x, bridgeHeight(b, b.x + x) - 0.65);
      }
      profile.closePath();
      const span = new THREE.ExtrudeGeometry(profile, { depth: b.width, bevelEnabled: false });
      span.translate(0, 0, -b.width / 2);
      object(span, archStone, 0, 0, 0, 1, 1, 1, arch).name = 'arched-stone-deck';
      for (const side of [-1, 1]) {
        archBlocks.push({ x: b.x + side * b.length / 2, y: WATER_LEVEL - 0.05, z: b.z,
          sx: 1.5, sy: 3.3, sz: b.width + 0.6 });
        for (let i = 0; i < 22; i++) {
          const x = b.x - b.length / 2 + i + 0.5, y = bridgeHeight(b, x);
          const slope = Math.atan2(bridgeHeight(b, x + 0.5) - bridgeHeight(b, x - 0.5), 1);
          archBlocks.push({ x, y: y + 0.4, z: b.z + side * b.width / 2,
            sx: 0.96, sy: 0.76, sz: 0.32, rz: slope });
          archBlocks.push({ x, y: y - 0.34, z: b.z + side * (b.width / 2 + 0.04),
            sx: 0.96, sy: 0.58, sz: 0.14, rz: slope });
        }
      }
    } else {
      for (let i = 0; i < 88; i++) {
        const x = b.x - b.length / 2 + (i + 0.5) * 0.5;
        const y = bridgeHeight(b, x);
        planks.push({ x, y: y - 0.12, z: b.z, sx: 0.47, sy: 0.24, sz: b.width, rx: (random() - 0.5) * 0.018 });
        for (const side of [-1, 1]) nails.push({ x, y: y + 0.005, z: b.z + side * 2.5, sx: 0.035, sy: 0.018, sz: 0.035 });
      }
      for (const side of [-1, 1]) {
        const ropePoints = [];
        for (let i = 0; i <= 22; i++) {
          const x = b.x - 22 + i * 2, y = bridgeHeight(b, x);
          ropePoints.push(new THREE.Vector3(x, y + 1.1 - (i % 2) * 0.13, b.z + side * 3.2));
          if (i % 2 === 0) posts.push({ x, y: y + 0.53, z: b.z + side * 3.2, sx: 0.15, sy: 1.3, sz: 0.15, rz: (random() - 0.5) * 0.08 });
          if (i % 5 === 0) foundations.push({ x, y: WATER_LEVEL - 0.3, z: b.z + side * 2.7, sx: 0.4, sy: 4.5, sz: 0.4 });
        }
        object(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePoints), 110, 0.045, 6, false), rust, 0, 0, 0, 1, 1, 1, scene);
      }
    }
    const sign = object(new THREE.PlaneGeometry(2.2, 1.25), new THREE.MeshStandardMaterial({
      map: labelTexture(b.name.toUpperCase(), b.style === 'arch' ? 'OLD STONE / MIND YOUR STEP' : '1891 / CROSS AT YOUR OWN RISK') }),
    b.x + b.length / 2 + 1, bridgeHeight(b, b.x + b.length / 2) + 1.3, b.z + b.width / 2 + 0.2, 1, 1, 1, scene);
    sign.rotation.y = Math.PI / 2;
  }
  instanced(boxGeometry, bridgeMaterial, planks, scene);
  instanced(boxGeometry, materials.wood, posts, scene);
  instanced(cylinderGeometry, darkMetal, nails, scene, false);
  instanced(boxGeometry, materials.wood, foundations, scene);
  instanced(boxGeometry, archStone, archBlocks, scene, true, true);
  const bankStones = [];
  for (let z = -245; z < 245; z += 5) for (const side of [-1, 1]) {
    if (BRIDGES.some((b) => Math.abs(z - b.z) < 7)) continue;
    const x = riverX(z) + side * (riverWidth(z) + 2.5 + random() * 2);
    bankStones.push({ x, y: terrainHeightAt(x, z) - 0.1, z, sx: 0.5 + random() * 0.6,
      sy: 0.3 + random() * 0.25, sz: 0.7 + random() * 0.7, ry: random() * 6.28 });
  }
  instanced(rockGeometry, materials.rock, bankStones, scene, false);
  const warmLights = [], shrineDetails = [];
  const shrineWood = materials.wood.clone(); shrineWood.color.set(0x865547);
  const shrineStone = materials.concrete.clone(); shrineStone.color.set(0x8c9685);
  const shrineRoof = materials.wood.clone(); shrineRoof.color.set(0x596568); shrineRoof.side = THREE.DoubleSide;
  const roofGeometry = shrineRoofGeometry();
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: 0x9d8a60, roughness: 1 });
  const wardMaterial = new THREE.MeshBasicMaterial({ color: 0xb5a16b });
  const lanternMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.85, 0.35) });
  const paperMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1,
    map: canvasTexture(256, (ctx) => {
      ctx.fillStyle = '#d7cba6'; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#753b30'; ctx.lineWidth = 6; ctx.strokeRect(32, 18, 192, 220);
      ctx.strokeStyle = '#34362c'; ctx.lineWidth = 9;
      for (let y = 55; y < 220; y += 42) {
        ctx.beginPath(); ctx.moveTo(75, y); ctx.lineTo(175, y + 8);
        ctx.moveTo(128, y - 10); ctx.lineTo(114, y + 24);
        ctx.moveTo(92, y + 22); ctx.lineTo(160, y + 17); ctx.stroke();
      }
    }) });
  for (const hut of HUTS) {
    const group = new THREE.Group(); group.name = `shrine-${hut.number}`;
    group.position.set(hut.x, heightAt(hut.x, hut.z), hut.z); scene.add(group);
    const papers = [], lantern = lanternMaterial.clone();
    object(boxGeometry, shrineStone, 0, -0.05, 0, 8.6, 0.22, 10.2, group);
    object(roofGeometry, shrineRoof, 0, 0, 0, 1, 1, 1, group);
    object(boxGeometry, darkMetal, 0, 5.59, 0, 0.48, 0.16, 2.1, group);
    for (const x of [-SHRINE.halfWidth, SHRINE.halfWidth]) for (const z of [-SHRINE.halfDepth, SHRINE.halfDepth]) {
      object(boxGeometry, shrineStone, x, 0.14, z, SHRINE.pillarWidth, 0.28, SHRINE.pillarWidth, group);
      object(boxGeometry, shrineWood, x, 2.05, z, 0.5, 3.7, 0.5, group);
      object(boxGeometry, shrineWood, x, 3.62, z, 0.94, 0.22, 0.94, group);
      const lx = x - Math.sign(x) * 0.55, lz = z - Math.sign(z) * 0.55;
      object(cylinderGeometry, darkMetal, lx, 3, lz, 0.025, 0.5, 0.025, group);
      object(cylinderGeometry, lantern, lx, 2.55, lz, 0.18, 0.56, 0.18, group);
      for (const y of [2.26, 2.84]) object(cylinderGeometry, darkMetal, lx, y, lz, 0.21, 0.06, 0.21, group);
      const rib = [new THREE.Vector3(Math.sign(x) * 5.1, 4.03, Math.sign(z) * 5.9),
        new THREE.Vector3(Math.sign(x) * 4.5, 3.83, Math.sign(z) * 5.3),
        new THREE.Vector3(Math.sign(x) * 1.35, 5.28, Math.sign(z) * 1.65),
        new THREE.Vector3(Math.sign(x) * 0.2, 5.58, Math.sign(z) * 0.9)];
      object(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 24, 0.07, 6, false), darkMetal, 0, 0, 0, 1, 1, 1, group);
    }
    const plaqueMaterial = new THREE.MeshStandardMaterial({ map: labelTexture(`SHRINE ${hut.number}`, 'THE WARD HOLDS HERE') });
    for (let side = 0; side < 4; side++) {
      const facade = new THREE.Group(); facade.rotation.y = side * Math.PI / 2; group.add(facade);
      const half = side % 2 ? SHRINE.halfDepth : SHRINE.halfWidth;
      const depth = side % 2 ? SHRINE.halfWidth : SHRINE.halfDepth;
      object(boxGeometry, shrineWood, 0, 3.65, depth, half * 2 + 0.7, 0.3, 0.28, facade);
      object(boxGeometry, wardMaterial, 0, 0.075, depth, half * 2, 0.025, 0.045, facade);
      const rope = [new THREE.Vector3(-half + 0.25, 3.3, depth),
        new THREE.Vector3(0, 2.95, depth), new THREE.Vector3(half - 0.25, 3.3, depth)];
      object(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), 24, 0.045, 6, false),
        ropeMaterial, 0, 0, 0, 1, 1, 1, facade);
      for (const x of [-0.65, -0.25, 0.25, 0.65]) {
        const paper = object(new THREE.PlaneGeometry(0.17, 0.45).translate(0, -0.225, 0), paperMaterial,
          x * half, 3.095 + x * x * 0.2, depth, 1, 1, 1, facade);
        paper.rotation.z = x * 0.18;
        paper.userData.restAngle = paper.rotation.z; papers.push(paper);
      }
      object(new THREE.PlaneGeometry(2.1, 0.65), plaqueMaterial,
        0, 3.49, depth + 0.16, 1, 1, 1, facade);
    }
    const seal = object(new THREE.RingGeometry(1, 1.04, 48), wardMaterial, 0, 0.075, 0, 1, 1, 1, group);
    seal.rotation.x = -Math.PI / 2;
    object(cylinderGeometry, ropeMaterial, 0, 3.58, 0, 0.035, 0.7, 0.035, group);
    const bell = new THREE.Group(); bell.position.y = 3.45; group.add(bell);
    object(new THREE.CylinderGeometry(0.19, 0.32, 0.4, 20, 1, true), darkMetal, 0, -0.37, 0, 1, 1, 1, bell);
    object(new THREE.SphereGeometry(0.06, 8, 6), darkMetal, 0, -0.53, 0, 1, 1, 1, bell);
    const light = new THREE.PointLight(0xffbd73, 22, 18, 1.6);
    light.position.set(hut.x, group.position.y + 3, hut.z); scene.add(light); warmLights.push(light);
    shrineDetails.push({ group, papers, bell, lantern, light });
  }

  const oldHut = new THREE.Group(); oldHut.name = 'old-flare-hut';
  oldHut.position.set(OLD_HUT.x, heightAt(OLD_HUT.x, OLD_HUT.z), OLD_HUT.z); scene.add(oldHut);
  const oldWood = materials.wood.clone(); oldWood.color.set(0x655f4e); oldWood.side = THREE.DoubleSide;
  const { halfWidth: hw, halfDepth: hd, doorWidth: dw, height: hutHeight } = OLD_HUT;
  object(boxGeometry, materials.rock, 0, -0.08, 0, hw * 2 + 0.3, 0.16, hd * 2 + 0.3, oldHut);
  object(boxGeometry, oldWood, 0, hutHeight / 2, -hd, hw * 2, hutHeight, 0.28, oldHut);
  for (const side of [-1, 1]) {
    object(boxGeometry, oldWood, side * hw, hutHeight / 2, 0, 0.28, hutHeight, hd * 2, oldHut);
    object(boxGeometry, oldWood, side * (hw + dw / 2) / 2, hutHeight / 2, hd,
      hw - dw / 2, hutHeight, 0.28, oldHut);
    object(boxGeometry, darkMetal, side * dw / 2, 1.6, hd + 0.16, 0.1, 3.2, 0.08, oldHut);
    const roof = object(boxGeometry, oldWood, side * 2.45, 4, 0, 5.2, 0.18, 9.1, oldHut);
    roof.rotation.z = -side * Math.atan2(1.6, 4.9);
    const gable = new THREE.Shape();
    gable.moveTo(-hw, hutHeight); gable.lineTo(0, 4.8); gable.lineTo(hw, hutHeight); gable.closePath();
    object(new THREE.ShapeGeometry(gable), oldWood, 0, 0, side * hd, 1, 1, 1, oldHut);
  }
  object(boxGeometry, oldWood, 0, 3.01, hd, dw, 0.38, 0.3, oldHut);
  object(boxGeometry, darkMetal, 0, 4.84, 0, 0.22, 0.16, 9.3, oldHut);
  object(boxGeometry, darkMetal, 2.9, 1.9, hd + 0.16, 1.3, 1.1, 0.04, oldHut);
  for (let i = 0; i < 4; i++) {
    const shutter = object(boxGeometry, oldWood, 2.9, 1.5 + i * 0.26, hd + 0.21, 1.35, 0.19, 0.08, oldHut);
    shutter.rotation.z = (i - 1.5) * 0.025;
  }
  const looseDoor = object(boxGeometry, oldWood, -hw + 0.4, 1.3, hd + 0.45, 1.7, 2.6, 0.12, oldHut);
  looseDoor.rotation.z = 0.13; looseDoor.rotation.y = -0.2;
  const messageMap = canvasTexture(1024, (ctx) => {
    const words = OLD_HUT.message.split(' '), lastWord = words.pop();
    ctx.fillStyle = '#d5c6a1'; ctx.textAlign = 'center'; ctx.font = 'italic 112px Georgia';
    ctx.fillText(words.join(' '), 512, 445); ctx.font = 'italic 144px Georgia'; ctx.fillText(lastWord, 512, 625);
    ctx.strokeStyle = '#a0825755'; ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      ctx.beginPath(); ctx.moveTo(150 + i * 47, 675); ctx.lineTo(155 + i * 47, 685 + i % 4 * 13); ctx.stroke();
    }
  });
  const wallMessage = object(new THREE.PlaneGeometry(6.6, 2.1),
    new THREE.MeshStandardMaterial({ map: messageMap, transparent: true, depthWrite: false, roughness: 1 }),
    0, 1.95, -hd + 0.151, 1, 1, 1, oldHut);
  wallMessage.name = 'fireworks-message'; wallMessage.userData.text = OLD_HUT.message;
  const routeSigns = new THREE.Group(); routeSigns.name = 'trail-signs'; scene.add(routeSigns);
  for (const [x, z, title, detail] of [
    [-4, 176, '<< BRIDGE TRAIL', 'LIGHTHOUSE / TWO CROSSINGS'],
    [6, 185, 'RIDGE TRAIL >>', 'LONG WAY / NO RIVER'],
    [OLD_HUT.x + 5.5, OLD_HUT.z + 7, 'OLD STORE HUT', 'NO WARD / NO SANCTUARY'],
  ]) {
    const y = heightAt(x, z);
    object(boxGeometry, oldWood, x, y + 0.8, z, 0.12, 1.6, 0.12, routeSigns);
    object(new THREE.PlaneGeometry(2.8, 1.3), new THREE.MeshStandardMaterial({ map: labelTexture(title, detail), side: THREE.DoubleSide }),
      x, y + 1.6, z, 1, 1, 1, routeSigns);
  }

  const tower = new THREE.Group(); tower.position.set(BEACON.x, heightAt(BEACON.x, BEACON.z), BEACON.z); scene.add(tower);
  const towerMaterial = materials.concrete.clone(); towerMaterial.color.set(0xa6b2aa); towerMaterial.side = THREE.DoubleSide;
  const wallGeometry = new THREE.CylinderGeometry(4.3, 5.2, 38, 48, 1, true, 0.27, Math.PI * 2 - 0.54);
  object(wallGeometry, towerMaterial, 0, 19, 0, 1, 1, 1, tower);
  // The door cut-out faces south; upper segments bridge it above head height.
  object(new THREE.CylinderGeometry(4.3, 5.12, 34, 12, 1, true, -0.27, 0.54), towerMaterial, 0, 21, 0, 1, 1, 1, tower);
  object(cylinderGeometry, materials.concrete, 0, 0.1, 0, 5.6, 0.2, 5.6, tower);
  object(cylinderGeometry, darkMetal, 0, 20.5, 0, 0.23, 41, 0.23, tower);
  const door = object(boxGeometry, materials.wood, 0, 1.9, 5.12, 2.6, 3.8, 0.2, tower);
  object(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshStandardMaterial({ map: labelTexture('BLACKWATER', 'KEEPER STATION / 1891') }),
    0, 5.2, 5.23, 1, 1, 1, tower);
  object(cylinderGeometry, lampMaterial, -1.7, 3.1, 5.25, 0.1, 0.32, 0.1, tower);
  const entranceLight = new THREE.PointLight(0xffbe7a, 18, 15, 1.6); entranceLight.position.set(-1.7, 3.1, 6); tower.add(entranceLight);
  const steps = [], railing = [], railPoints = [];
  for (let i = 0; i <= 224; i++) {
    const t = i / 224, angle = Math.PI / 2 + t * Math.PI * 2 * BEACON.turns;
    steps.push({ x: Math.cos(angle) * 3.25, y: 0.16 + t * BEACON.height, z: Math.sin(angle) * 3.25,
      sx: 1.65, sy: 0.16, sz: 0.6, ry: -angle });
    if (i % 3 === 0) railing.push({ x: Math.cos(angle) * 2.45, y: 0.7 + t * BEACON.height,
      z: Math.sin(angle) * 2.45, sx: 0.035, sy: 1.2, sz: 0.035 });
    railPoints.push(new THREE.Vector3(Math.cos(angle) * 2.45, 1.3 + t * BEACON.height, Math.sin(angle) * 2.45));
  }
  instanced(boxGeometry, darkMetal, steps, tower);
  instanced(cylinderGeometry, darkMetal, railing, tower);
  object(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPoints), 450, 0.04, 5, false), darkMetal, 0, 0, 0, 1, 1, 1, tower);
  for (let i = 1; i < 7; i++) {
    const a = i * 3.2;
    const light = new THREE.PointLight(0xb9cbbb, 7, 10, 1.5);
    light.position.set(Math.cos(a) * 4, i * 5.7, Math.sin(a) * 4); tower.add(light);
    object(cylinderGeometry, lampMaterial, light.position.x, light.position.y, light.position.z, 0.06, 0.3, 0.06, tower);
  }
  const galleryFloor = object(new THREE.RingGeometry(4.3, 5.5, 64), towerMaterial, 0, 38, 0, 1, 1, 1, tower);
  galleryFloor.rotation.x = -Math.PI / 2;
  object(cylinderGeometry, darkMetal, 0, 42.2, 0, 5.2, 0.3, 5.2, tower);
  object(cylinderGeometry, darkMetal, 0, 46.5, 0, 4.9, 0.35, 4.9, tower);
  object(new THREE.ConeGeometry(5.5, 2, 48), darkMetal, 0, 47.6, 0, 1, 1, 1, tower);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    object(cylinderGeometry, darkMetal, Math.cos(a) * 4.7, 40.2, Math.sin(a) * 4.7, 0.045, 4.2, 0.045, tower);
    if (i % 2 === 0) object(cylinderGeometry, darkMetal, Math.cos(a) * 4.4, 44.5, Math.sin(a) * 4.4, 0.1, 4, 0.1, tower);
  }
  for (const y of [39.2, 41.1, 43.3]) {
    const ring = object(new THREE.TorusGeometry(4.7, 0.045, 6, 64), darkMetal, 0, y, 0, 1, 1, 1, tower); ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    object(cylinderGeometry, darkMetal, Math.cos(a) * 4.7, 42.8, Math.sin(a) * 4.7, 0.035, 1.15, 0.035, tower);
  }
  const lens = object(new THREE.SphereGeometry(1.4, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 3.1, 1.9), fog: false }),
    0, 44.5, 0, 1, 1.3, 1, tower);
  for (let i = -4; i <= 4; i++) {
    const ring = object(new THREE.TorusGeometry(1.35 - Math.abs(i) * 0.05, 0.045, 8, 40), darkMetal, 0, 44.5 + i * 0.28, 0, 1, 1, 1, tower);
    ring.rotation.x = Math.PI / 2;
  }
  const beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTexture(), color: 0xffe6a2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  beaconGlow.position.set(0, 44.5, 0); beaconGlow.scale.set(42, 42, 1); tower.add(beaconGlow);
  const beamPivot = new THREE.Group(); beamPivot.position.set(0, 44.5, 0); tower.add(beamPivot);
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vNormal=normalMatrix*normal;vView=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;void main(){float edge=pow(abs(dot(normalize(vNormal),normalize(vView))),1.5);float a=pow(vUv.y,1.7)*edge*.075;gl_FragColor=vec4(.8,.87,.7,a);}',
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(54, 600, 48, 1, true), beamMaterial);
  beam.rotation.z = Math.PI / 2; beam.position.x = 300; beamPivot.add(beam);
  beamPivot.rotation.z = -0.11;
  const beaconSpot = new THREE.SpotLight(0xe4e9bf, 2400, 650, 0.15, 0.9, 1);
  beaconSpot.position.copy(lens.getWorldPosition(temp)); beaconSpot.target.position.set(300, 15, -206);
  scene.add(beaconSpot, beaconSpot.target);

  const relics = [], relicLights = [];
  const brass = new THREE.MeshStandardMaterial({ color: 0xb69b53, metalness: 0.8, roughness: 0.32,
    emissive: 0x9c6a22, emissiveIntensity: 0.12 });
  RELICS.forEach((r, i) => {
    const footing = groundFooting(r.x, r.z, 0.68), base = footing.top;
    const group = new THREE.Group(); group.name = `relic-site-${i}`; group.position.set(r.x, base, r.z); scene.add(group);
    const pedestalHeight = base + 0.96 - footing.bottom;
    const pedestal = object(cylinderGeometry, materials.rock, 0, 0.96 - pedestalHeight / 2, 0,
      0.65, pedestalHeight, 0.65, group);
    pedestal.name = 'grounded-relic-plinth';
    const relic = new THREE.Group(); relic.position.y = 1.6; group.add(relic);
    object(new THREE.TorusGeometry(0.28, 0.065, 12, 32), brass, 0, 0, 0, 1, 1, 1, relic);
    object(new THREE.OctahedronGeometry(0.17, 1), brass, 0, 0, 0, 1, 1.65, 1, relic);
    object(boxGeometry, brass, 0, -0.4, 0, 0.045, 0.45, 0.06, relic);
    const light = new THREE.PointLight(0xf4c777, 7, 9, 1.5); light.position.set(0, 1.7, 0); group.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTexture(), color: 0xffda87, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.y = 1.7; halo.scale.set(2.5, 3, 1); relic.add(halo);
    relics.push(relic); relicLights.push(light);
    for (let n = 0; n < 7; n++) {
      const angle = n * Math.PI * 2 / 7;
      const x = Math.cos(angle) * 2.3, z = Math.sin(angle) * 2.3;
      const stone = object(rockGeometry, materials.rock, x, groundSurfaceAt(r.x + x, r.z + z) - base + 0.2, z,
        0.35, 0.45, 0.3, group);
      stone.name = 'grounded-offering-stone';
      stone.rotation.y = n;
    }
    const plaque = object(new THREE.PlaneGeometry(0.55, 0.55), new THREE.MeshStandardMaterial({ map: labelTexture(r.symbol, 'REMEMBER') }),
      0, 0.55, 0.655, 1, 1, 1, group); plaque.castShadow = false;
  });

  const flarePaint = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.35,
    map: canvasTexture(512, (ctx) => {
      ctx.fillStyle = '#872d20'; ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#b7a46d'; ctx.fillRect(0, 65, 512, 35); ctx.fillRect(0, 410, 512, 35);
      ctx.fillStyle = '#d9cdb1'; ctx.fillRect(55, 150, 402, 210);
      ctx.fillStyle = '#442b25'; ctx.textAlign = 'center'; ctx.font = 'bold 42px monospace';
      ctx.fillText('FLARE', 256, 225); ctx.font = '26px monospace'; ctx.fillText('15 SEC', 256, 285);
      for (let i = 0; i < 700; i++) {
        ctx.fillStyle = '#171d1720'; ctx.fillRect(random() * 512, random() * 512, random() * 30, 2);
      }
    }) });
  const flareGlowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.65, 0.12) });
  const flareMap = fogTexture();
  function popper(parent) {
    const group = new THREE.Group(); parent.add(group);
    const body = object(cylinderGeometry, flarePaint, 0, 0, 0, 0.075, 0.32, 0.075, group);
    body.rotation.y = Math.PI;
    for (const y of [-0.17, 0.17]) object(cylinderGeometry, darkMetal, 0, y, 0, 0.083, 0.025, 0.083, group);
    object(cylinderGeometry, ropeMaterial, 0, 0.2, 0, 0.009, 0.06, 0.009, group);
    return group;
  }
  const rooftopStash = new THREE.Group(); rooftopStash.name = 'rooftop-flare-stash';
  rooftopStash.position.set(ROOFTOP_FLARES.x - BEACON.x, BEACON.height + 0.35, ROOFTOP_FLARES.z - BEACON.z);
  tower.add(rooftopStash);
  object(boxGeometry, materials.wood, 0, 0.32, 0, 1.1, 0.64, 0.7, rooftopStash);
  object(new THREE.PlaneGeometry(0.95, 0.38),
    new THREE.MeshStandardMaterial({ map: labelTexture('KEEPER\'S RESERVE', 'FIVE FLARES / MAP TARGETING') }),
    0, 0.34, 0.355, 1, 1, 1, rooftopStash);
  const reservePoppers = Array.from({ length: ROOFTOP_FLARES.count }, (_, i) => {
    const device = popper(rooftopStash); device.name = 'rooftop-reserve-popper';
    device.position.set((i - 2) * 0.18, 0.81, 0); return device;
  });
  const flareBase = heightAt(FLARE.x, FLARE.z);
  object(boxGeometry, materials.wood, FLARE.x, flareBase + 0.35, FLARE.z, 1, 0.7, 0.8, scene);
  object(new THREE.PlaneGeometry(0.9, 0.5),
    new THREE.MeshStandardMaterial({ map: labelTexture('FLARE POPPER', '15 SECOND DELAY / ONE USE') }),
    FLARE.x, flareBase + 0.4, FLARE.z + 0.405, 1, 1, 1, scene);
  const flarePickup = popper(scene); flarePickup.name = 'flare-pickup';
  flarePickup.position.set(FLARE.x, flareBase + 0.89, FLARE.z);
  const pickupLight = new THREE.PointLight(0xffbb78, 4, 7, 1.5);
  pickupLight.position.set(FLARE.x, flareBase + 1.2, FLARE.z); scene.add(pickupLight);
  const heldFlare = popper(camera); heldFlare.name = 'flare-held';
  heldFlare.position.set(-0.25, -0.24, -0.5); heldFlare.rotation.x = -0.4;
  heldFlare.traverse((o) => { o.castShadow = false; });
  const flareDevice = popper(scene); flareDevice.name = 'flare-projectile';
  const fuseGlow = object(new THREE.SphereGeometry(0.02, 8, 6), flareGlowMaterial, 0, 0.23, 0, 1, 1, 1, flareDevice);
  const flareMarker = object(new THREE.RingGeometry(0.35, 0.42, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xe7bd7d, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    0, 0, 0, 1, 1, 1, scene);
  flareMarker.name = 'flare-aim';
  let lastFlareAim = null;
  const trail = new THREE.Group(); scene.add(trail);
  for (let i = 0; i < 6; i++) object(new THREE.SphereGeometry(0.025, 6, 4), flareGlowMaterial, 0, 0, 0, 1, 1, 1, trail);
  const flareBurst = new THREE.Group(); flareBurst.name = 'flare-burst'; scene.add(flareBurst);
  const flareLight = new THREE.PointLight(0xff5e2a, 0, 45, 1.4); flareLight.position.y = 0.8; flareBurst.add(flareLight);
  const flareGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareMap, color: 0xff6535,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  flareGlow.position.y = 0.5; flareBurst.add(flareGlow);
  const sparks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), flareGlowMaterial, 80);
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sparks.frustumCulled = false; flareBurst.add(sparks);
  const smoke = Array.from({ length: 7 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareMap, color: 0xb77b66,
      transparent: true, depthWrite: false, opacity: 0.6, rotation: i * 0.8 }));
    flareBurst.add(sprite); return sprite;
  });
  const fireworks = createFireworkShow(scene, flareMap);
  const rooftopEffects = Array.from({ length: ROOFTOP_FLARES.count }, (_, i) => {
    const device = popper(scene); device.name = `rooftop-flare-${i}`;
    const fuse = object(new THREE.SphereGeometry(0.025, 8, 6), flareGlowMaterial, 0, 0.23, 0, 1, 1, 1, device);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareMap, color: 0xff7544,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.name = `rooftop-flare-glow-${i}`; scene.add(glow);
    const smoke = Array.from({ length: 3 }, (_, n) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareMap, color: 0xb77b66,
        transparent: true, depthWrite: false, rotation: n * 0.8 }));
      scene.add(sprite); return sprite;
    });
    const show = createFireworkShow(scene, flareMap); show.group.name = `rooftop-fireworks-${i}`;
    // All six shows share the brightest burst's scene light, not six extra forest lights.
    show.light.removeFromParent();
    return { device, fuse, glow, smoke, show };
  });
  function animateFlare(game) {
    fireworks.update(game);
    reservePoppers.forEach((device, i) => { device.visible = i < (game?.rooftopFlares.stock ?? ROOFTOP_FLARES.count); });
    rooftopEffects.forEach(({ device, fuse, glow, smoke, show }, i) => {
      const flare = game?.rooftopFlares.placed[i];
      const active = flare && ['armed', 'burning'].includes(flare.state);
      device.visible = !!active;
      const burning = active && flare.state === 'burning';
      glow.visible = !!burning; smoke.forEach((sprite) => { sprite.visible = !!burning; });
      let display = flare;
      if (active) {
        const bridge = BRIDGES.some((b) => Math.abs(flare.x - b.x) <= b.length / 2 && Math.abs(flare.z - b.z) < b.width / 2);
        const y = bridge ? flare.y : groundSurfaceAt(flare.x, flare.z) + 0.2;
        display = { ...flare, y };
        device.position.set(flare.x, y, flare.z);
        fuse.scale.setScalar(1.3 + Math.max(0, Math.sin(game.elapsed * (flare.detonatesAt - game.elapsed < 3 ? 12 : 6))));
        if (burning) {
          const age = game.elapsed - flare.burstAt, fade = clamp((FLARE.burn - age) / 2, 0, 1);
          glow.position.set(flare.x, y + 0.4, flare.z); glow.scale.setScalar(age < 0.3 ? 11 : 5);
          glow.material.opacity = fade;
          smoke.forEach((sprite, n) => {
            const t = (age + n * 1.2) % 4;
            sprite.position.set(flare.x + t * 0.2, y + 0.5 + t * 1.4, flare.z + Math.sin(n * 2.4) * t * 0.3);
            sprite.scale.setScalar(1.5 + t * 1.2); sprite.material.opacity = Math.sin(t / 4 * Math.PI) * 0.7 * fade;
          });
        }
      }
      show.update(display ? { flare: display, elapsed: game.elapsed } : null);
      if (show.light.intensity > fireworks.light.intensity) {
        fireworks.light.intensity = show.light.intensity;
        fireworks.light.position.copy(show.light.position); fireworks.light.color.copy(show.light.color);
      }
    });
    const f = game?.flare, now = game?.elapsed || 0;
    flarePickup.visible = !f || f.state === 'available';
    pickupLight.visible = flarePickup.visible && pickupLight.position.distanceTo(camera.position) < 40;
    heldFlare.visible = (f?.state === 'held' && game.phase === 'playing')
      || (game?.phase === 'lantern' && game.rooftopFlares.remaining > 0);
    flareDevice.visible = !!f && ['flying', 'armed', 'burning'].includes(f.state);
    trail.visible = f?.state === 'flying';
    flareMarker.visible = heldFlare.visible && !!game.flareAim;
    if (flareMarker.visible && game.flareAim !== lastFlareAim) {
      const aim = game.flareAim, vertices = flareMarker.geometry.attributes.position;
      flareMarker.position.set(aim.x, aim.y, aim.z);
      for (let i = 0; i < vertices.count; i++) {
        vertices.setY(i, heightAt(aim.x + vertices.getX(i), aim.z + vertices.getZ(i)) - aim.y + 0.06);
      }
      vertices.needsUpdate = true; flareMarker.geometry.computeBoundingSphere(); lastFlareAim = aim;
    }
    if (flareDevice.visible) {
      flareDevice.position.set(f.x, f.y, f.z); flareDevice.rotation.set(0, 0, 0);
      if (f.state === 'flying') {
        const t = clamp((now - f.launchedAt) / (f.landsAt - f.launchedAt), 0, 1);
        const origin = new THREE.Vector3(f.origin.x, f.origin.y, f.origin.z);
        const landing = new THREE.Vector3(f.x, f.y, f.z);
        flareDevice.position.lerpVectors(origin, landing, t);
        flareDevice.quaternion.setFromUnitVectors(UP, temp.copy(landing).sub(origin).normalize());
        trail.children.forEach((dot, i) => {
          dot.position.lerpVectors(origin, landing, clamp(t - i * 0.018, 0, 1));
          dot.scale.setScalar(1 - i * 0.13);
        });
      }
      const blink = Math.sin(now * (f.detonatesAt - now < 3 ? 12 : 6));
      fuseGlow.visible = f.state !== 'flying'; fuseGlow.scale.setScalar(1.3 + Math.max(0, blink));
    }
    flareBurst.visible = f?.state === 'burning';
    if (!flareBurst.visible) { flareLight.intensity = 0; return; }
    flareBurst.position.set(f.x, f.y, f.z);
    const age = now - f.burstAt, fade = clamp((FLARE.burn - age) / 2, 0, 1);
    flareLight.intensity = (age < 0.18 ? 95 : 28 + Math.sin(age * 5) * 3) * fade;
    flareGlow.scale.setScalar(age < 0.3 ? 11 : 5 + Math.sin(age * 4) * 0.3);
    flareGlow.material.opacity = fade;
    for (let i = 0; i < 80; i++) {
      const t = i < 48 ? age : (age + i * 0.07) % 1.4;
      const angle = i * 2.39996, speed = i < 48 ? 2 + i % 7 * 0.6 : 0.5;
      const y = 0.2 + (3 + i % 5 * 0.5) * t - 4.9 * t * t;
      dummy.position.set(Math.cos(angle) * speed * t, Math.max(0, y), Math.sin(angle) * speed * t);
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(y > 0 ? fade : 0); dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
    smoke.forEach((sprite, i) => {
      const t = (age + i * 0.6) % 4;
      sprite.position.set(Math.sin(i * 2.4) * t * 0.3 + t * 0.2, 0.5 + t * 1.4, Math.cos(i * 2.4) * t * 0.3);
      sprite.scale.setScalar(1.5 + t * 1.2);
      sprite.material.opacity = Math.sin(t / 4 * Math.PI) * 0.7 * fade;
    });
  }

  const faceMaterial = new THREE.MeshBasicMaterial({ map: face.texture, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, color: 0xabb9b0 });
  const faceUniforms = { ghostTime: { value: 0 }, ghostGaze: { value: 0 } };
  const monster = new THREE.Group();
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.9, 16, 20), faceMaterial); monster.add(mask);
  mask.name = 'living-face';
  faceMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, faceUniforms);
    faceMaterial.userData.shader = shader;
    shader.vertexShader = `uniform float ghostTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float jaw = (1.0-smoothstep(-0.5,0.15,position.y)) * (1.0-smoothstep(0.5,1.2,abs(position.x)));
      transformed.y -= jaw * (0.025 + sin(ghostTime*8.1)*0.014) * (0.5+0.5*sin(ghostTime*0.7));
      transformed.z += jaw * sin(ghostTime*1.1)*0.018;`);
    shader.fragmentShader = `uniform float ghostGaze;\n${shader.fragmentShader}`.replace('#include <map_fragment>',
      `vec2 faceUv = vMapUv;
      vec2 leftEye = (faceUv-vec2(0.23,0.72))/vec2(0.085,0.035);
      vec2 rightEye = (faceUv-vec2(0.69,0.765))/vec2(0.085,0.035);
      float eyes = max(1.0-smoothstep(0.25,1.0,length(leftEye)),1.0-smoothstep(0.25,1.0,length(rightEye)));
      faceUv.x += eyes * ghostGaze * 0.009;
      diffuseColor *= texture2D(map,faceUv);`);
  };
  scene.add(monster);
  const atmosphere = createAtmosphere({ scene, camera, data, materials, faceTexture: face.texture,
    shrines: shrineDetails, tower, towerMaterial, forestRocks });

  const mist = [], mistMap = fogTexture();
  for (let i = 0; i < 65; i++) {
    const x = (random() - 0.5) * 490, z = (random() - 0.5) * 490;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, color: 0x8ba9a5, transparent: true, opacity: 0.25, depthWrite: false }));
    sprite.position.set(x, heightAt(x, z) + 1.1, z);
    sprite.scale.set(38 + random() * 40, 4 + random() * 7, 1); scene.add(sprite);
    mist.push({ sprite, x, z, offset: random() * 7 });
  }
  const dustGeometry = new THREE.BufferGeometry(), dust = new Float32Array(360 * 3);
  for (let i = 0; i < dust.length; i += 3) { dust[i] = (random() - 0.5) * 65; dust[i + 1] = random() * 12; dust[i + 2] = (random() - 0.5) * 65; }
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ size: 0.035, color: 0xb5c4ba, transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(motes);

  const flashlight = new THREE.SpotLight(0xe5e5ce, 95, 66, 0.46, 0.62, 1.2);
  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(1024, 1024);
  flashlight.shadow.camera.near = 0.25;
  flashlight.shadow.camera.far = 66;
  flashlight.shadow.bias = -0.00015; flashlight.shadow.normalBias = 0.04;
  camera.add(flashlight); flashlight.position.set(0.22, -0.16, -0.05);
  camera.add(flashlight.target); flashlight.target.position.set(0, -0.04, -15);
  const bounce = new THREE.PointLight(0xaab8b8, 0.8, 7, 1.5); camera.add(bounce);
  const handLamp = new THREE.Group(); handLamp.position.set(0.29, -0.25, -0.56); handLamp.scale.setScalar(0.7); handLamp.rotation.x = -Math.PI / 2; camera.add(handLamp);
  const lampRubber = new THREE.MeshBasicMaterial({ map: materials.bark.map, color: 0x181f1f });
  const lampRim = new THREE.MeshBasicMaterial({ color: 0x303a39 });
  object(cylinderGeometry, lampRubber, 0, 0, 0, 0.055, 0.28, 0.055, handLamp);
  object(cylinderGeometry, lampRim, 0, 0.14, 0, 0.075, 0.1, 0.075, handLamp);
  const bulb = object(circleGeometry, new THREE.MeshBasicMaterial({ color: 0xced4bd }), 0, 0.195, 0, 0.06, 0.06, 1, handLamp);
  bulb.rotation.x = -Math.PI / 2;
  handLamp.traverse((o) => { o.castShadow = false; });

  const gate = new THREE.Group(); gate.position.set(0, heightAt(0, 193), 193); scene.add(gate);
  for (const sign of [-1, 1]) {
    object(boxGeometry, materials.wood, sign * 4, 2.3, 0, 0.5, 4.6, 0.5, gate);
    for (let i = 0; i < 6; i++) {
      object(boxGeometry, materials.wood, sign * (6 + i * 2), 0.9, 0, 0.2, 1.8, 0.2, gate);
      object(boxGeometry, materials.wood, sign * (6 + i * 2), 1.2, 0, 2.2, 0.16, 0.16, gate);
    }
  }
  object(boxGeometry, materials.wood, 0, 4.2, 0, 8.7, 0.8, 0.4, gate);
  const entranceSign = object(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshStandardMaterial({ map: labelTexture('BLACKWATER RESERVE', 'NO ENTRY AFTER DARK') }),
    0, 4.2, 0.22, 1, 1, 1, gate); entranceSign.castShadow = false;

  const renderTarget = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType });
  // FXAA avoids incomplete multisampled HDR resolves on some Windows ANGLE drivers.
  renderTarget.samples = 0;
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.65, 1.15);
  composer.addPass(bloom); composer.addPass(new OutputPass());
  const antialias = new ShaderPass(FXAAShader); composer.addPass(antialias);
  let quality = 'balanced', cameraMotion = true, scares = true, reflectionFrame = 0, reflectedScare = false;
  const reflectRiver = river.onBeforeRender;
  river.onBeforeRender = function (renderer, scene, renderingCamera) {
    const interval = quality === 'high' ? 1 : quality === 'low' ? 6 : 3;
    const active = atmosphere.reflectionActive;
    if (reflectionFrame++ % interval === 0 || active !== reflectedScare) {
      // The apparition participates only in Water's mirrored render, never the main view.
      atmosphere.reflection.visible = active;
      try { reflectRiver.call(this, renderer, scene, renderingCamera); }
      finally { atmosphere.reflection.visible = false; }
      reflectedScare = active;
    }
  };

  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    const ratio = quality === 'high' ? Math.min(devicePixelRatio, 1.75) : quality === 'low' ? 0.75 : Math.min(devicePixelRatio, 1.25);
    renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
    composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
    antialias.uniforms.resolution.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio));
  }
  addEventListener('resize', resize); resize();
  function configure(settings) {
    quality = settings.quality;
    cameraMotion = settings.motion;
    scares = settings.scares;
    renderer.toneMappingExposure = 1.1 * settings.brightness / 100;
    flashlight.castShadow = quality !== 'low';
    bloom.enabled = quality !== 'low';
    resize();
  }
  function animate(time, game) {
    animateFlare(game);
    // Keep the entire sky inside the far plane from every position in the reserve.
    sky.position.copy(camera.position);
    moon.position.copy(camera.position).add(moonOffset);
    glow.position.copy(moon.position);
    const lanternDistance = beaconGlow.getWorldPosition(temp).distanceTo(camera.position);
    beaconGlow.material.opacity = clamp((lanternDistance - 6) / 18, 0.015, 1);
    skyUniforms.time.value = time;
    const a = beaconAngle(game ? game.elapsed : time);
    beamPivot.rotation.y = a;
    beaconSpot.target.position.set(BEACON.x + Math.cos(a) * 300,
      heightAt(BEACON.x, BEACON.z) + 11.5, BEACON.z - Math.sin(a) * 300);
    river.material.uniforms.time.value = time * 0.5;
    river.material.uniforms.eye.value.copy(camera.position);
    for (const { sprite, x, z, offset } of mist) {
      sprite.position.x = x + Math.sin(time * 0.025 + offset) * 8;
      sprite.position.z = z + Math.cos(time * 0.02 + offset) * 5;
    }
    for (let i = 0; i < relics.length; i++) {
      relics[i].visible = !game?.found.has(i);
      relicLights[i].intensity = game?.found.has(i) ? 0 : 7 + Math.sin(time * 2 + i) * 0.5;
      relics[i].rotation.y = time * 0.65 + i;
      relics[i].position.y = 1.6 + Math.sin(time * 1.8 + i) * 0.08;
    }
    if (game) {
      const e = game.enemy;
      const faceTime = game.elapsed;
      monster.visible = game.phase !== 'won' && game.phase !== 'climbing';
      monster.position.set(e.x, heightAt(e.x, e.z) + 2.3 + Math.sin(faceTime * 2.3) * 0.18, e.z);
      monster.lookAt(camera.position);
      const tilt = Math.max(0, Math.sin(faceTime * 0.32)) ** 4;
      mask.rotation.z = Math.sin(faceTime * 0.8) * 0.04 + tilt * 0.2 * Math.sin(faceTime * 0.13);
      mask.rotation.y = Math.sin(faceTime * 0.32 - 0.5) * 0.045;
      faceUniforms.ghostTime.value = faceTime;
      faceUniforms.ghostGaze.value = Math.sin(faceTime * 0.32 + 0.6);
      const scale = 1 + Math.sin(faceTime * 7) * (e.mode === 'chase' ? 0.015 : 0.004);
      mask.scale.set(scale, 1 / scale, 1);
      faceMaterial.color.setScalar(e.mode === 'chase' ? 0.82 : 0.64);
      flashlight.intensity = game.flashlight ? 95 * (1 - game.threat * Math.max(0, Math.sin(time * 31)) * 0.12) : 0;
      handLamp.visible = ['playing', 'climbing', 'lantern'].includes(game.phase);
      handLamp.rotation.z = cameraMotion && game.player.moving ? Math.sin(time * 8) * 0.03 : 0;
      door.visible = game.found.size < RELICS.length;
    } else {
      monster.visible = false; handLamp.visible = false; flashlight.intensity = 36;
      door.visible = true;
    }
    motes.position.set(camera.position.x, heightAt(camera.position.x, camera.position.z), camera.position.z);
    motes.rotation.y = time * 0.009;
    // Only the nearest local lights need to contribute to each forest frame.
    const inTower = ['climbing', 'lantern', 'won'].includes(game?.phase);
    tower.traverse((o) => { if (o.isPointLight && o !== entranceLight) o.visible = inTower; });
    for (const light of warmLights) light.visible = light.position.distanceTo(camera.position) < 65;
    for (let i = 0; i < relicLights.length; i++) relicLights[i].visible = relicLights[i].getWorldPosition(temp).distanceTo(camera.position) < 40;
    atmosphere.update(game, time, quality, scares);
    river.material.uniforms.hauntPosition.value.copy(atmosphere.reflectionSurface);
    river.material.uniforms.hauntStrength.value = atmosphere.reflection.material.opacity * 0.9;
    composer.render();
  }
  return { renderer, scene, camera, composer, animate, configure, faceURL: face.url, materials, monster, river, beamPivot, atmosphere };
}
