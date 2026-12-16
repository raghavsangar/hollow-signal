import * as THREE from 'three';

export function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4; return texture;
}
export function signTexture(title, subtitle = '', background = '#233436', ink = '#d9d4b8', aspect = 3) {
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024/aspect);
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle = background; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(i % 7) * 0.012})`;
    ctx.fillRect((i * 181) % w, (i * 41) % h, (i % 97) + 10, 1);
  }
  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(12, h*.08, w-24, h*.84);
  ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = `bold ${h*.34}px Georgia`;
  ctx.fillText(title, w/2, h*.52, w*.9); ctx.font = `${h*.16}px monospace`;
  ctx.fillText(subtitle, w/2, h*.78, w*.9);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
export function glowTexture() {
  return canvasTexture(256, (ctx) => {
    const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 120);
    glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.15, '#ffffffc0');
    glow.addColorStop(0.5, '#ffffff24'); glow.addColorStop(0.85, '#ffffff04'); glow.addColorStop(1, '#ffffff00');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 256, 256);
  });
}
export function foamMaterial(random) {
  const map = canvasTexture(256, (ctx, s) => {
    const mist = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    mist.addColorStop(0, '#e6ffffbb'); mist.addColorStop(.5, '#c0f2f785'); mist.addColorStop(1, '#abe8f000');
    ctx.fillStyle = mist; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1000; i++) {
      const a = random() * Math.PI * 2, r = random() * 119;
      ctx.fillStyle = `rgba(245,255,255,${1 - r / 120})`;
      ctx.beginPath(); ctx.arc(128 + r * Math.sin(a), 128 + r * Math.cos(a), 1 + random() * 4, 0, Math.PI * 2); ctx.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false,
    roughness: .38, side: THREE.DoubleSide, emissive: 0x526b74, emissiveIntensity: .34 });
}
export function isolateFace(image) {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  ctx.scale(768 / 260, 1152 / 390); ctx.translate(-280, -170);
  ctx.beginPath(); ctx.moveTo(317, 202);
  ctx.bezierCurveTo(360, 197, 415, 198, 455, 182); ctx.bezierCurveTo(489, 211, 501, 255, 506, 311);
  ctx.bezierCurveTo(513, 345, 525, 386, 512, 425); ctx.bezierCurveTo(497, 475, 465, 520, 421, 541);
  ctx.bezierCurveTo(380, 529, 346, 477, 326, 439); ctx.bezierCurveTo(304, 399, 301, 355, 293, 320);
  ctx.bezierCurveTo(286, 278, 295, 230, 317, 202); ctx.closePath(); ctx.clip();
  ctx.drawImage(image, 0, 0, 1024, 576);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, url: canvas.toDataURL('image/png') };
}
export function foliageTexture(diffuse, alpha, random) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(alpha, 0, 0, alpha.width * 0.245, alpha.height * 0.45, 0, 0, 512, 1024);
  const mask = ctx.getImageData(0, 0, 512, 1024);
  ctx.drawImage(diffuse, 0, 0, diffuse.width * 0.245, diffuse.height * 0.45, 0, 0, 512, 1024);
  const pixels = ctx.getImageData(0, 0, 512, 1024);
  // The atlas's white padding is not foliage; remove only its edge-connected region.
  const discarded = new Uint8Array(512 * 1024), queue = new Int32Array(discarded.length);
  let head = 0, tail = 0;
  function visit(index) {
    if (!discarded[index] && mask.data[index * 4] > 96) { discarded[index] = 1; queue[tail++] = index; }
  }
  for (let x=0;x<512;x++) { visit(x); visit(1023*512+x); }
  for (let y=0;y<1024;y++) { visit(y*512); visit(y*512+511); }
  while (head<tail) {
    const i=queue[head++],x=i%512,y=Math.floor(i/512);
    if(x>0)visit(i-1);if(x<511)visit(i+1);if(y>0)visit(i-512);if(y<1023)visit(i+512);
  }
  for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = discarded[i/4] ? 0 : mask.data[i];
  ctx.putImageData(pixels, 0, 0);
  return canvasTexture(2048,(context,s)=>{
    context.translate(s/2,s*.96);context.strokeStyle='#62533a';context.lineWidth=7;
    context.beginPath();context.moveTo(0,0);context.quadraticCurveTo(35,-900,0,-1840);context.stroke();
    for(let tier=0;tier<12;tier++)for(const side of [-1,1]){
      const t=tier/12,width=(1-t*.65)*570,y=-140-tier*137;
      context.lineWidth=3;context.beginPath();context.moveTo(0,y);
      context.quadraticCurveTo(side*width*.5,y-50,side*width,y-170);context.stroke();
      for(let j=0;j<5;j++){
        const part=j/5,length=250+random()*150;
        context.save();context.translate(side*width*part,y-part*170);context.rotate(side*(.7+random()*.35));
        context.drawImage(canvas,-length*.24,-length,length*.48,length);context.restore();
      }
    }
    context.drawImage(canvas,-115,-1950,230,460);
  });
}
export function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  if (geometry.type === 'BoxGeometry' && material.map) {
    geometry = geometry.clone();
    const uv = geometry.attributes.uv, normal = geometry.attributes.normal;
    for (let i=0;i<uv.count;i++) {
      const horizontal = Math.abs(normal.getX(i)) > .5 ? sz : sx;
      const vertical = Math.abs(normal.getY(i)) > .5 ? sz : sy;
      uv.setXY(i,uv.getX(i)*horizontal/2,uv.getY(i)*vertical/2);
    }
  }
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z); object.scale.set(sx, sy, sz);
  object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
}
// Split indices only, preserving continuous normals and UVs across tile boundaries.
export function surfaceTiles(parent, source, material, name, span = 200) {
  const tiles = new Map(), pos = source.attributes.position, index = source.index.array;
  const point = new THREE.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    const key = `${Math.floor(pos.getX(index[i]) / span)},${Math.floor(pos.getZ(index[i]) / span)}`;
    if (!tiles.has(key)) tiles.set(key, { indices: [], bounds: new THREE.Box3() });
    const { indices, bounds } = tiles.get(key);
    for (let j = i; j < i + 3; j++) {
      indices.push(index[j]);
      bounds.expandByPoint(point.fromBufferAttribute(pos, index[j]));
    }
  }
  for (const { indices, bounds } of tiles.values()) {
    const geometry = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(source.attributes)) geometry.setAttribute(key, attr);
    geometry.setIndex(indices);
    // Automatic bounds would include every vertex in the shared position buffer.
    geometry.boundingBox = bounds;
    geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const tile = new THREE.Mesh(geometry, material);
    tile.name = name;
    tile.receiveShadow = true;
    parent.add(tile);
  }
}
export function instances(parent, geometry, material, transforms, shadow = true) {
  if (!transforms.length) return null;
  const object = new THREE.InstancedMesh(geometry, material, transforms.length), dummy = new THREE.Object3D();
  transforms.forEach((v, i) => {
    dummy.position.set(v.x, v.y, v.z); dummy.rotation.set(v.rx || 0, v.ry || 0, v.rz || 0);
    if (v.q) dummy.quaternion.copy(v.q);
    dummy.scale.set(v.sx ?? 1, v.sy ?? 1, v.sz ?? 1); dummy.updateMatrix();
    object.setMatrixAt(i, dummy.matrix);
    if (v.color) object.setColorAt(i, new THREE.Color(v.color));
  });
  object.castShadow = shadow; object.receiveShadow = true; object.computeBoundingSphere(); parent.add(object); return object;
}
