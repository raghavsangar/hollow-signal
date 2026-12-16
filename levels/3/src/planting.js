import * as THREE from 'three';
import { BUILDINGS, ENTRANCE_PATHS, FOREST_PATH, GRID_ROAD, WATERFRONT_PROPS,
  localPoint, randomGenerator, roadGrade, walkHeightAt } from './geography.js';
import { canvasTexture, instances } from './visuals.js';

export function blossomMaterial() {
  const random = randomGenerator(591);
  const map = canvasTexture(768, (ctx, s) => {
    for (let i = 0; i < 64; i++) {
      const a = i * 2.4, r = Math.sqrt(random()) * s * .36;
      const x = s / 2 + Math.sin(a) * r, y = s * .48 + Math.cos(a) * r * .86;
      ctx.strokeStyle = '#4d382e'; ctx.lineWidth = 2 + random() * 5;
      ctx.beginPath(); ctx.moveTo(s * .5, s * .78);
      ctx.quadraticCurveTo(s * .5 + Math.sin(a) * r * .38, y + 80, x, y); ctx.stroke();
      const light = 87 - y / s * 26 + random() * 8;
      for (let j = 0; j < 175; j++) {
        const b = random() * Math.PI * 2, d = Math.sqrt(random()) * 97;
        const dy = Math.cos(b) * d * .79;
        ctx.fillStyle = `hsl(${337 + random() * 23} 71% ${light + random() * 11 - dy * .15}%)`;
        ctx.beginPath(); ctx.ellipse(x + Math.sin(b) * d, y + dy, 3 + random() * 9, 3 + random() * 5, b, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
  return new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: .35, roughness: .9,
    emissive: 0x3b1824, emissiveIntensity: .14 });
}

export function cedarMaterial() {
  const random = randomGenerator(813);
  const map = canvasTexture(512, (ctx, s) => {
    for (let tier = 0; tier < 35; tier++) {
      const t = tier / 35, y = s * (.84 - t * .78);
      for (const side of [-1, 1]) {
        const reach = (.43 - t * .38) * (.76 + random() * .24);
        for (let j = 0; j < 85; j++) {
          const u = random(), x = s * (.5 + u * side * reach);
          const dy = u * s * (.13 - t * .09) - random() * 28;
          ctx.fillStyle = `hsl(${94 + random() * 44} 31% ${17 + random() * 18 + t * 10}%)`;
          ctx.beginPath(); ctx.ellipse(x, y + dy, 7 + random() * 10, 3 + random() * 5, side * .4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  });
  return new THREE.MeshStandardMaterial({ map, alphaTest: .32, side: THREE.DoubleSide, roughness: 1 });
}

// Individual leaves and florets are painted once, then layered on crossing planes.
export function gardenMaterial(flowers) {
  const random = randomGenerator(5402);
  const map = canvasTexture(512, (ctx, size) => {
    function oval(x, y, w, h, angle, color) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(x, y, w, h, angle, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 76; i++) {
      const x = 60 + random() * 392, bend = (random() - .5) * 97;
      const h = (220 + random() * 227) * (1 - .32 * Math.abs(x - 256) / 200);
      ctx.strokeStyle = '#586238'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, size); ctx.lineTo(x + bend, size - h); ctx.stroke();
      for (let j = 0; j < 12; j++) {
        const t = .12 + j * .075, side = j % 2 ? -1 : 1;
        const length = 12 + 19 * random(), a = side * (.3 + random() * .7);
        const px = x + t * bend + side * length * .72, py = size - h * t - length * .55;
        oval(px, py, length, length * .42, -a, `hsl(${83 + random() * 39} 34% ${12 + t * 21 + random() * 15}%)`);
        oval(px, py, length, 1.2, -a, '#d4de904c');
      }
    }
    if (!flowers) return;
    for (let i = 0; i < 13; i++) {
      const x = 56 + i * 33, y = 90 + random() * 210, r = 25 + random() * 25;
      const hue = [214, 256, 333, 348][i % 4];
      for (let j = 0; j < 48; j++) {
        const a = j * 2.4, d = Math.sqrt(random()) * r;
        const px = x + Math.sin(a) * d, py = y + Math.cos(a) * d;
        const color = `hsl(${hue} 54% ${65 + (y - py) * .35 + random() * 16}%)`;
        oval(px, py, 10, 4, a, color); oval(px, py, 4, 10, a, color);
        oval(px, py, 2, 2, 0, '#fff3bd');
      }
    }
  });
  return new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: .38, roughness: .95 });
}

export function plantValley(scene, materials, surfaceHeight) {
  const random = randomGenerator(14821), leaves = [], flowers = [], rocks = [];
  function clump(x, y, z, size, flowering = false) {
    const angle = random() * Math.PI, h = size * (.66 + random() * .38);
    for (let j = 0; j < 3; j++) {
      (flowering ? flowers : leaves).push({ x, z, y: y + h * .34,
        sx: size * 1.46, sy: h, ry: angle + j * Math.PI / 3, rx: (random() - .5) * .45 });
    }
  }
  for (const p of WATERFRONT_PROPS) {
    if (p.kind !== 'planter') continue;
    const y = walkHeightAt(p.x, p.z) + .88;
    for (let i = 0; i < 6; i++) {
      clump(p.x + Math.cos(i * 1.05) * .58, y, p.z + Math.sin(i * 1.05) * .58, .8, i % 2 === 0);
    }
    clump(p.x, y, p.z, 1.14, true);
  }
  for (const b of BUILDINGS) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const p = localPoint(b, side * (2.9 + i * (b.w / 2 - 3) / 5), b.d / 2 + .7 + random() * .7);
        clump(p.x, surfaceHeight(p.x, p.z), p.z, .6 + random() * .66, i % 3 === 0);
      }
    }
  }
  function verge(path, width, woodland) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      for (let d = random() * .7; d < len; d += .46 + random() * .74) {
        for (const side of [-1, 1]) {
          const offset = side * (width * .5 + .57 + random() ** 2 * (woodland ? 3.6 : 1.4));
          const x = a.x + (dx * d + dz * offset) / len, z = a.z + (dz * d - dx * offset) / len;
          if (roadGrade(x, z).distance < 5.9) continue;
          const y = surfaceHeight(x, z), size = .38 + random() * .86;
          clump(x, y, z, size, !woodland && random() < .42);
          if (random() < .27) {
            const r = .13 + random() * .37;
            rocks.push({ x, y: y - .03, z, sx: r * 1.35, sy: r * .8, sz: r, ry: d, rz: side * .3,
              color: random() < .5 ? 0x6c7855 : 0x93958a });
          }
        }
      }
    }
  }
  for (const path of [FOREST_PATH, GRID_ROAD]) verge(path, 4, true);
  for (const access of ENTRANCE_PATHS) verge(access.path, access.width, false);
  const group = new THREE.Group(), card = new THREE.PlaneGeometry(1, 1);
  group.name = 'valley-verges'; scene.add(group);
  instances(group, card, materials.shrub, leaves, false);
  instances(group, card, materials.flowers, flowers, false);
  instances(group, new THREE.DodecahedronGeometry(1), materials.rock, rocks, false);
  return group;
}
