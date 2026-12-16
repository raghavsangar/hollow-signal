import * as THREE from 'three';
import { heightAt, randomGenerator } from './geography.js';
import { frame, piece, batch, lathe } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';

const pi = Math.PI;

function riverStone(random, rock) {
  const map = canvasTexture(1024, (ctx, s) => {
    ctx.fillStyle = '#393832'; ctx.fillRect(0, 0, s, s);
    // Offset courses of irregular granite, stained darker at the waterline.
    for (let j = 0; j < 5; j++) {
      for (let i = -1; i < 8; i++) {
        const x = (i + (j % 2) * .5) * 128, y = j * 205;
        const cut = 12 + random() * 26;
        ctx.beginPath();
        ctx.moveTo(x + cut, y + 4); ctx.lineTo(x + 113, y + 4);
        ctx.lineTo(x + 126, y + cut); ctx.lineTo(x + 124, y + 196 - cut);
        ctx.lineTo(x + 103, y + 200); ctx.lineTo(x + 10, y + 198);
        ctx.lineTo(x + 2, y + 170); ctx.lineTo(x + 3, y + cut);
        ctx.closePath();
        ctx.fillStyle = `hsl(${34 + random() * 22} 6% ${40 + random() * 22}%)`;
        ctx.fill(); ctx.strokeStyle = '#dad7c666'; ctx.lineWidth = 4; ctx.stroke();
      }
    }
    const moss = ctx.createLinearGradient(0, 0, 0, s);
    moss.addColorStop(0, '#201e1d00'); moss.addColorStop(.57, '#47553344');
    moss.addColorStop(.79, '#213216dd'); moss.addColorStop(1, '#1b231b');
    ctx.fillStyle = moss; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 35000; i++) {
      ctx.fillStyle = i % 2 ? '#efe6cf31' : '#191b1566';
      ctx.fillRect(random() * s, random() * s, random() * 5, random() * 7);
    }
  });
  return new THREE.MeshStandardMaterial({ map, normalMap: rock.normalMap, roughness: .92 });
}

// Each side of the tiled hip roof flares up at the corners and flattens at the eaves.
function gateRoof() {
  const positions = [], uv = [], indices = [];
  for (let side = 0; side < 4; side++) {
    for (let row = 0; row <= 8; row++) {
      const t = row / 8, w = 1 - .49 * t, d = 1 - t;
      for (let col = 0; col <= 32; col++) {
        const u = col / 16 - 1, n = positions.length / 3;
        const x = side % 2 ? w : u * w, z = side % 2 ? -u * d : d;
        const sign = side < 2 ? 1 : -1;
        positions.push(x * sign, t ** 1.65 + .31 * (1 - t) * u ** 6, z * sign);
        uv.push((side % 2 ? .48 : 1.8) * (u + 1) * (side % 2 ? d : w), t);
        if (row && col) indices.push(n - 34, n - 33, n, n - 34, n, n - 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

export function buildEastTown({
  root, eh, materials, block, rod, cyl, plane, solid, iron, creamWall, koushiMat,
  darkRoofMat, darkTimber, cedar, lampGlow, steelPost, stripeMat, riverMat,
}) {
  const random = randomGenerator(81036), { level, riverY } = eh;
  const stone = riverStone(random, materials.rock);
  const concrete = materials.concrete.clone(); concrete.color.set(0xc0bdb4);
  const glass = new THREE.MeshStandardMaterial({ color: 0x556262, roughness: .26, metalness: .28 });
  const timber = materials.wood.clone(); timber.color.set(0x847267);
  const leaf = new THREE.DodecahedronGeometry(1, 0);
  const crown = canvasTexture(1024, (ctx, s) => {
    for (let i = 0; i < 150; i++) {
      const a = random() * pi * 2, r = Math.sqrt(random()) * s * (.34 + .05 * Math.sin(a * 8));
      const cx = s / 2 + Math.cos(a) * r, cy = s / 2 + Math.sin(a) * r;
      const light = 11 + random() * 13 + 14 * (1 - cy / s);
      for (let j = 0; j < 170; j++) {
        const angle = random() * pi * 2, dist = Math.sqrt(random()) * 94;
        const x = cx + Math.cos(angle) * dist, y = cy + Math.sin(angle) * dist;
        ctx.fillStyle = `hsl(${76 + random() * 40} 33% ${light + random() * 12 + (cy - y) * .074}%)`;
        ctx.beginPath(); ctx.ellipse(x, y, 4 + random() * 12, 2 + random() * 4, angle, 0, 2 * pi); ctx.fill();
      }
    }
  });
  const green = new THREE.MeshStandardMaterial({ map: crown, alphaTest: .4, side: THREE.DoubleSide, roughness: .95 });
  const shade = new THREE.MeshBasicMaterial({
    map: canvasTexture(128, (ctx, s) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#14181195'); g.addColorStop(.62, '#14181161'); g.addColorStop(1, '#14181100');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    }), transparent: true, depthWrite: false,
  });
  const shadow = (g, x, z, w, d) => {
    piece(g, plane, shade, x, .052, z, w, d).rotation.x = -pi / 2;
  };
  function shrub(g, x, y, z, size, flowers = false) {
    for (let i = 0; i < 5; i++) {
      const card = piece(g, plane, green, x, y + size * .52, z, size * 2.8, size * 1.86);
      card.rotation.set(-.14 - .29 * i, i * pi / 2.6 + x, .08);
    }
    if (flowers) for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = size * Math.sqrt(random()) * .82;
      piece(g, leaf, solid, x + r * Math.cos(a), y + size * 1.15 - r * .38, z + r * Math.sin(a),
        .12, .1, .12, [0x9797dd, 0xdfb9cf, 0xbacdf7][i % 3]);
    }
  }
  function tree(g, x, y, z, s, lean = 0) {
    const trunk = frame(g, x, y, z); trunk.scale.setScalar(s);
    rod(trunk, [0, -.6, 0], [0, 4.5, lean], .19, materials.bark);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, dx = Math.cos(a) * 2.2, dz = lean + Math.sin(a) * 2.1, dy = 4.2 + i * .54;
      rod(trunk, [0, 2 + i * .4, lean * .6], [dx, dy, dz], .087, materials.bark);
      for (let j = 0; j < 3; j++) {
        const card = piece(trunk, plane, green, dx, dy + .55, dz, 5.8, 3.9);
        card.rotation.set(-.25 - j * .48, a + j * pi / 3, .16);
      }
    }
  }
  function plaque(g, x, y, z, w, h, title, sub, bg, ink, yaw = 0) {
    const map = signTexture(title, sub, bg, ink, w / h);
    piece(g, plane, new THREE.MeshStandardMaterial({ map }), x, y, z, w, h).rotation.y = yaw;
  }

  const banks = frame(root); banks.name = 'kiri-stone-canal';
  for (const side of [-1, 1]) {
    const steps = eh.bankSteps.filter(st => st.side === side);
    const docks = eh.fishingDecks.filter(dk => dk.side === -side && dk.x < 937);
    const openings = [...steps.map(st => [st.x, st.w]), ...docks.map(dk => [dk.x, dk.w])];
    const breaks = new Set([598, 937, ...eh.riverPts.map(p => p.x).filter(x => x > 598 && x < 937)]);
    for (let x = 602; x < 937; x += 4) breaks.add(x);
    for (const [x, w] of [...openings, ...eh.bridges.map(b => [b.x, b.width + .4])]) {
      breaks.add(x - w / 2); breaks.add(x + w / 2);
    }
    const cuts = [...breaks].sort((a, b) => a - b);
    const edge = x => { const r = eh.riverAt(x); return r.z + side * r.w / 2; };
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1], b = cuts[i], x = (a + b) / 2, dz = edge(b) - edge(a);
      const w = Math.hypot(b - a, dz), g = frame(banks, x, level, edge(x), -Math.atan2(dz, b - a));
      const opening = openings.find(([cx, width]) => Math.abs(x - cx) < width / 2);
      const dock = docks.find(dk => dk.x === opening?.[0]);
      const setback = dock ? Math.abs(dock.bankZ - edge(dock.x)) : opening ? 3.6 : 0;
      block(g, concrete, 0, -.14, side * (3 + setback / 2), w + .03, .28, 6 - setback);
      if (opening) continue;
      block(g, stone, 0, -1.14, side * .36, w + .025, 2.2, .8).rotation.x = -side * .12;
      block(g, concrete, 0, -.03, side * .32, w + .015, .2, .78);
      if (eh.bridges.some(br => Math.abs(x - br.x) < br.width / 2 + .2)) continue;
      if (eh.bridges.some(br => Math.abs(x - br.x) < 16) || (side === 1 && x > 735 && x < 851)) {
        for (const h of [.28, .94]) block(g, iron, 0, h, side * .22, w, .077, .085);
        const count = Math.ceil(w / .21);
        for (let j = 0; j < count; j++) {
          const post = j % 9 === 0, size = post ? .095 : .028;
          block(g, iron, w * (j / count - .5), .51, side * .22, size, post ? 1.02 : .82, size);
        }
      } else if (Math.abs(x - eh.waterwheel.x) > 5 && random() < .58) {
        for (let j = 0; j < w; j += 1.05) shrub(g, j - w / 2 + .4, 0, side * .78, .55 + random() * .58, random() < .24);
      }
    }
    for (const st of steps) {
      const g = frame(banks, st.x, level, st.z);
      for (let j = 0; j < 9; j++) {
        const top = (riverY + .18 - level) * (1 - (j + .5) / 9);
        block(g, concrete, 0, top - .15, side * (j + .5) * st.run / 9, st.w, .3, st.run / 9 + .02);
      }
      for (const s of [-1, 1]) block(g, stone, s * st.w / 2, -.87, side * st.run / 2, .24, 1.76, st.run);
    }
    for (const dk of docks) {
      const w = (dk.w - dk.rampW) / 2;
      const reach = Math.abs(dk.bankZ - edge(dk.x));
      for (const s of [-1, 1]) block(banks, stone, dk.x + s * (dk.rampW + w) / 2, level - 1,
        edge(dk.x) + side * (reach + 1) / 2, w, 2, reach - 1);
    }
  }
  const torii = frame(banks, 646, level, 171);
  for (const s of [-1, 1]) {
    piece(torii, cyl, concrete, s * 2.1, 1.98, 0, .23, 4.1, .23).rotation.z = s * .045;
    piece(torii, cyl, stone, s * 2.18, .31, 0, .36, .62, .36);
    block(torii, concrete, s * 1.55, 4.22, 0, 3.14, .26, .48).rotation.z = s * .055;
    block(torii, iron, s * 1.55, 4.4, 0, 3.18, .07, .52).rotation.z = s * .055;
    rod(torii, [0, 2.63, 0], [s * 2, 3.1, 0], .04, cedar);
  }
  block(torii, concrete, 0, 3.3, 0, 5.35, .25, .32);
  block(torii, stone, 0, 3.78, 0, .71, .97, .54);
  for (let i = -2; i <= 2; i++) block(torii, stripeMat, i * .63, 2.52 + Math.abs(i) * .14, 0, .13, .3, .04).rotation.z = .24;
  const post = frame(banks, eh.postbox.x, level, eh.postbox.z, pi / 2);
  piece(post, lathe([[0, 0], [.32, 0], [.32, .12], [.27, .17], [.27, .86], [.31, .88], [.31, .94],
    [.28, .96], [.28, 1.4], [.33, 1.43], [.33, 1.5], [.24, 1.57], [0, 1.61]]), solid, 0, 0, 0, 1, 1, 1, 0xc03925);
  block(post, solid, 0, 1.31, .28, .34, .058, .07, 0x231b18);
  block(post, solid, 0, .52, .26, .32, .39, .08, 0xa82d1a);
  plaque(post, 0, 1.13, .3, .35, .23, '郵 便', 'POST', '#b33321', '#fff8e3');
  plaque(post, 0, .78, .29, .3, .1, '取集時刻', '09:00   16:30', '#f3eee1', '#18222a');
  block(post, concrete, 0, .02, 0, 2.45, .09, 1.82);
  for (const s of [-1, 1]) {
    const bed = frame(post, 0, 0, 0, s < 0 ? pi : 0);
    block(bed, concrete, 3.1, .12, -.63, 4, .24, 1.5);
    for (const x of [1.15, 3.15, 5.15]) {
      piece(bed, cyl, iron, x, .53, 0, .077, 1.06, .077);
      piece(bed, leaf, iron, x, 1.06, 0, .095, .095, .095);
    }
    for (const y of [.44, .68, .92]) rod(bed, [1.15, y, 0], [5.15, y, 0], .036, iron);
    for (let j = 0; j < 5; j++) shrub(bed, 1.5 + j * .8, .18, -.72, .68, j === 3);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    if (s < 0) shrub(torii, -1.7, 0, 1.2 + i * .82, .68, i === 1);
    else shrub(torii, 2.96 + i * .86, 0, 1.2, .78, i === 1);
  }
  const notice = frame(banks, 644.3, level, 176, -.8);
  block(notice, timber, 0, 1, 0, .14, 2, .14);
  block(notice, timber, 0, 1.86, 0, 1.9, .83, .12);
  plaque(notice, 0, 1.86, .065, 1.86, .79, '霧の里　湧水の道', 'KIRI  ·  SPRING WATER WALK', '#a58a67', '#39291d');
  for (const s of [-1, 1]) block(notice, timber, s * .52, 2.37, 0, 1.1, .09, .44).rotation.z = -s * .18;
  for (const x of [628, 650, 676, 726, 755, 774, 830, 872, 916, 934]) {
    const r = eh.riverAt(x);
    tree(banks, x, level, r.z - r.w / 2 - 2.3, .82 + random() * .45);
  }
  batch(banks);

  const homes = frame(root); homes.name = 'kiri-waterside-homes';
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([
    new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1),
  ]), { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  for (const [i, h] of [...eh.canalHomes, ...eh.farmHomes, ...eh.vistaHomes].entries()) {
    const house = frame(homes, h.x, h.y, h.z, h.yaw);
    const tall = i % 4 === 1 || i % 5 === 3, wall = i % 3 === 1 ? creamWall : koushiMat;
    const height = tall ? 5.85 : 3.42, front = h.d / 2;
    shadow(house, 0, 0, h.w * 1.7, h.d * 1.86);
    block(house, concrete, 0, .22, 0, h.w + .14, .44, h.d + .14);
    block(house, wall, 0, (height + .36) / 2, 0, h.w, height - .36, h.d);
    const across = i % 3 === 0, roof = frame(house, 0, height, 0, across ? pi / 2 : 0);
    const w = across ? h.d : h.w, d = across ? h.w : h.d;
    piece(roof, gable, timber, 0, -.02, 0, w, 1.86, d);
    for (const side of [-1, 1]) {
      const a = Math.atan2(1.88, w / 2);
      const slope = frame(roof, side * (w / 4 + .27), .85, 0);
      slope.rotation.z = -side * a;
      block(slope, darkRoofMat, 0, 0, 0, d + 1.36, .17, (w / 2 + .64) / Math.cos(a)).rotation.y = side * pi / 2;
      block(roof, darkTimber, side * (w / 2 + .47), -.27, 0, .22, .27, d + 1.4);
      block(house, darkTimber, 0, height - .25, side * front, h.w + .25, .22, .2);
      for (const x of [-.46, -.17, .17, .46]) block(house, darkTimber, x * h.w, height / 2, side * front, .16, height, .22);
      for (const y of tall ? [1.82, 4.38] : [1.82]) {
        for (const x of [-.318, .318]) {
          block(house, darkTimber, x * h.w, y, side * (front + .045), 2.74, 1.71, .15);
          block(house, glass, x * h.w, y, side * (front + .14), 2.56, 1.54, .06);
          for (let j = -3; j <= 3; j++) block(house, darkTimber, x * h.w + j * .36, y, side * (front + .2), .045, 1.58, .05);
        }
      }
      block(house, timber, 0, 1.5, side * (front + .06), 2.55, 2.76, .15);
      for (let j = -8; j <= 8; j++) block(house, darkTimber, j * .14, 1.59, side * (front + .16), .058, 2.43, .06);
      block(house, darkRoofMat, 0, 2.99, side * (front + .51), h.w + .24, .13, 1.15).rotation.x = side * .25;
      rod(house, [-h.w / 2, 2.84, side * (front + 1.03)], [h.w / 2, 2.84, side * (front + 1.03)], .06, iron);
      rod(house, [-h.w * .47, .14, side * (front + .26)], [-h.w * .47, height, side * (front + .26)], .065, iron);
      for (const y of [.49, 2.86]) block(house, timber, side * h.w / 2, y, 0, .12, .14, h.d);
      for (let j = -2; j <= 2; j++) block(house, darkTimber, side * h.w / 2, 1.67, j * h.d * .23, .15, 2.36, .105);
    }
    rod(roof, [0, 1.94, -d / 2 - .78], [0, 1.94, d / 2 + .78], .16, iron);
    for (let j = 0; j < 4; j++) shrub(house, -4.8 + j * .94, 0, -front - 1, .61 + random() * .52, j === 1);
    if (i % 3 === 1) tree(house, 4, 0, -front - 1.3, .55);
    if (h.gardenZ) {
      const setback = Math.abs(h.z - h.gardenZ) - front;
      for (const s of [-1, 1]) {
        block(house, stone, s * 3.55, .36, front + setback, 3.65, .72, .44);
        block(house, concrete, s * 3.55, .75, front + setback, 3.72, .09, .5);
        for (let j = -1; j <= 1; j++) shrub(house, s * 3.55 + j, .6, front + setback - .34, .79 + random() * .39, i % 4 === 0);
      }
      block(house, concrete, 0, .032, front + setback / 2, 2.95, .04, setback);
      if (setback > 4) tree(house, 3.56, 0, front + setback - 2.2, .72);
    }
  }
  for (const h of eh.houses) {
    const g = frame(homes, h.x, h.y, h.z, h.yaw);
    shadow(g, 0, h.d / 2, h.w * 1.62, 5.5);
    for (const x of [-5.4, 5.4]) {
      block(g, concrete, x, .26, h.d / 2 + .62, 1.25, .5, .78);
      shrub(g, x, .48, h.d / 2 + .62, .66, x < 0);
    }
  }
  for (let x = 600; x < 1010; x += 4 + random() * 9) {
    tree(homes, x, level, 452 + random() * 15, .58 + random() * .87);
  }
  for (let z = 363; z < 535; z += 5) tree(homes, 602 + random() * 9, level, z, 1.4 + random());
  batch(homes);

  const mill = frame(root, eh.waterwheel.x, riverY, eh.waterwheel.z);
  mill.name = 'kiri-waterwheel';
  const supports = frame(mill), wheel = frame(mill, 0, 1.58, 0);
  for (const s of [-1, 1]) {
    block(supports, concrete, 0, .37, s * .95, .64, 1.65, .38);
    block(supports, timber, 0, 1.37, s * .95, .32, .96, .32);
    for (const dir of [-1, 1]) rod(supports, [dir * 1.22, .02, s * .95], [0, 1.55, s * .95], .107, timber);
  }
  rod(supports, [0, 1.58, -1.4], [0, 1.58, 1.4], .15, iron);
  for (let i = 0; i < 20; i++) {
    const blade = frame(wheel); blade.rotation.z = i * pi / 10;
    block(blade, timber, 0, 1.64, 0, .1, .46, 1.5).rotation.z = .24;
    for (const s of [-1, 1]) {
      block(blade, timber, 0, 1.65, s * .7, .56, .21, .12);
      if (i % 2 === 0) block(blade, timber, 0, .87, s * .7, .13, 1.7, .11);
      rod(blade, [0, 1.65, s * .74], [0, 1.65, s * .8], .047, iron);
    }
  }
  batch(supports); batch(wheel);

  const springs = frame(root); springs.name = 'kiri-artesian-springs';
  const bowl = lathe([[0, 0], [.52, 0], [.48, .26], [.77, .48], [.77, .58], [.68, .59], [.6, .4], [0, .4]]);
  const flow = lathe([[.05, 0], [.09, .54], [.135, .65], [.18, .63], [.22, .52], [.32, .02]]);
  const cascade = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#6890986b'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 3 ? '#e3f6ff65' : '#3b626676';
      ctx.fillRect(random() * s, random() * s, 1 + random() * 4, 6 + random() * 39);
    }
  });
  cascade.wrapT = THREE.RepeatWrapping;
  const spray = new THREE.MeshStandardMaterial({ map: cascade, transparent: true, opacity: .76, side: THREE.DoubleSide, roughness: .13, depthWrite: false });
  const jets = frame(root), ripples = frame(root);
  const ring = new THREE.TorusGeometry(.43, .012, 5, 36).rotateX(pi / 2);
  for (const [x, z] of eh.springs) {
    const pool = frame(springs, x, level, z);
    block(pool, concrete, 0, .12, 0, 2.4, .24, 1.8);
    block(pool, riverMat, 0, .25, 0, 2.18, .04, 1.6);
    for (const s of [-1, 1]) {
      block(pool, stone, 0, .18, s * .86, 2.4, .34, .14);
      block(pool, stone, s * 1.14, .18, 0, .14, .34, 1.8);
      shrub(pool, s * .95, .23, .42, .39, s > 0);
    }
    piece(pool, bowl, stone, 0, .24, 0);
    piece(pool, cyl, iron, 0, .99, 0, .095, .4, .095);
    piece(pool, cyl, riverMat, 0, .804, 0, .69, .02, .69);
    piece(jets, flow, spray, x, level + .81, z);
    piece(ripples, ring, spray, x, level + .825, z);
    for (let j = 0; j < 12; j++) {
      const a = j * pi / 6;
      piece(jets, leaf, spray, x + .29 * Math.sin(a), level + .86, z + .29 * Math.cos(a), .045, .08 + random() * .09, .045);
    }
  }
  batch(springs); batch(jets); batch(ripples);

  const lane = frame(root); lane.name = 'kiri-wooded-approach';
  const { verge } = eh;
  for (const { side, points } of eh.passRails) {
    let prev;
    for (const { x, z } of points) {
      const y = heightAt(x, z);
      if (prev) for (const dy of [.36, .77]) rod(lane, [prev.x, prev.y + dy, prev.z], [x, y + dy, z], .06, timber);
      prev = { x, y, z };
      block(lane, timber, x, y + .36, z, .13, 1.04, .13);
      if (side === 1 && [534, 564, 587].some(lantern => Math.abs(x - lantern) < 2)) continue;
      shrub(lane, x, y, z + side * 1.24, 1 + random() * .85);
      if (random() < .52) tree(lane, x, y, z + side * 2.3, 1.32 + random() * .52, -side * 2.72);
    }
  }
  for (const x of [534, 564, 587]) {
    const z = 152 + verge + .55;
    const g = frame(lane, x, heightAt(x, z), z, pi);
    for (const s of [-1, 1]) {
      block(g, cedar, s * .92, 1.33, 0, .115, 3, .115);
      block(g, darkRoofMat, 0, 2.99, s * .47, 2.65, .12, 1.11).rotation.x = s * .43;
      piece(g, cyl, lampGlow, s * .56, 2.21, .13, .21, .72, .21);
      for (const y of [1.85, 2.58]) block(g, iron, s * .56, y, .13, .32, .075, .32);
    }
    block(g, timber, 0, 2.69, 0, 2.2, .2, .18);
    plaque(g, 0, 1.32, .08, 1.76, .69, '川 床', 'KIRI  ·  RIVERSIDE', '#ede6d2', '#202429');
  }
  batch(lane);

  const wires = frame(root); wires.name = 'kiri-overhead-lines';
  const cables = [];
  function utilityRun(points, height) {
    let last;
    for (const [x, z] of points) {
      const y = heightAt(x, z) + height;
      rod(wires, [x, y - height - .5, z], [x, y + .5, z], .126, concrete);
      for (const dy of [0, -1.25]) block(wires, iron, x, y + dy, z, .09, .12, 2.6);
      for (const offset of [-1.1, -.4, .4, 1.1]) {
        const dy = Math.abs(offset) < 1 ? -1.04 : .21;
        piece(wires, cyl, creamWall, x, y + dy - .09, z + offset, .068, .24, .068);
        if (!last) continue;
        let start = [last.x, last.y + dy, last.z + offset];
        for (let i = 1; i <= 8; i++) {
          const t = i / 8, end = [last.x + (x - last.x) * t, last.y + (y - last.y) * t + dy - 3.8 * t * (1 - t), last.z + (z - last.z) * t + offset];
          cables.push(...start, ...end); start = end;
        }
      }
      last = { x, y, z };
    }
  }
  utilityRun([502, 531, 564, 598, 630, 663, 700, 737, 772, 805, 839, 874, 909, 944, 976, 1007, 1046, 1083]
    .map(x => [x, (x < 608 ? 152 - verge - .8 : 147.8) + Math.max(0, 528 - x) * .341 - THREE.MathUtils.clamp((x - 765) / 40, 0, 4) - Math.max(0, x - 985) * .21]), 9.6);
  utilityRun([604, 633, 666, 699, 735, 760, 790, 823, 856, 888, 918, 950, 984, 1018, 1052, 1090].map(x => {
    const r = eh.riverAt(x);
    return [x, r.z + r.w / 2 + 2.9];
  }), 8.4);
  utilityRun(Array.from({ length: 12 }, (_, i) => [632 + i * 32, 415]), 8.8);
  for (const x of [610, 673, 742, 810, 876, 941]) {
    const g = frame(wires, x, level, 415);
    block(g, cedar, 0, 1, 0, .12, 2, .12);
    tree(g, 2, 0, 2, .87);
  }
  const signal = frame(wires, 931, level, 144, -pi / 2);
  piece(signal, cyl, steelPost, 0, 3, 0, .11, 6, .11);
  block(signal, iron, 2, 5.7, 0, 4.2, .13, .13);
  block(signal, iron, 3.8, 5.29, 0, 1.66, .6, .35);
  const go = new THREE.MeshStandardMaterial({ color: 0x39ffbb, emissive: 0x00ee88, emissiveIntensity: 2 });
  for (let i = 0; i < 3; i++) rod(signal, [3.26 + i * .54, 5.29, .17], [3.26 + i * .54, 5.29, .23], .19, i ? glass : go);
  batch(wires);
  // Subpixel cylinders break into dashes against the sky at street level.
  const runs = new THREE.BufferGeometry();
  runs.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  wires.add(new THREE.LineSegments(runs, new THREE.LineBasicMaterial({ color: 0x323638, transparent: true, opacity: .68 })));

  const gate = frame(root, eh.shrineGate.x, level, eh.shrineGate.z);
  gate.name = 'kiri-shrine-gate';
  const roofGeo = gateRoof(), tiles = darkRoofMat.clone();
  tiles.side = THREE.DoubleSide; tiles.map = tiles.map.clone(); tiles.map.wrapS = THREE.RepeatWrapping;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) block(gate, concrete, 0, .08 + i * .16, s * (4.75 - i * .5), 14, .16, .51);
    for (const x of [3.24, 6.45]) for (const z of [-2, 2]) {
      piece(gate, cyl, concrete, x * s, 1, z, .57, .45, .57);
      piece(gate, cyl, timber, x * s, 3.36, z, .43, 4.7, .43);
      for (const y of [1.26, 4.92, 5.44]) piece(gate, cyl, iron, x * s, y, z, .46, .17, .46);
    }
    block(gate, koushiMat, s * 4.85, 3.18, 0, 3.22, 4.76, 3.35);
    block(gate, stone, s * 10, .82, 3.25, 6, 1.66, 1);
    for (let j = 0; j <= 12; j++) block(gate, concrete, s * (7 + j * .5), 2.12, 3.25, .18, 1.1, .2);
    block(gate, concrete, s * 10, 2.67, 3.25, 6.3, .17, .37);
    block(gate, concrete, s * 7.42, 2.52, 3.25, .76, 5.04, .79);
    block(gate, concrete, s * 7.42, 5.06, 3.25, 1.14, .22, 1.14);
    block(gate, lampGlow, s * 7.42, 5.55, 3.25, .68, .78, .68);
    piece(gate, new THREE.ConeGeometry(1, .62, 4), concrete, s * 7.42, 6.2, 3.25).rotation.y = pi / 4;
    tree(gate, s * 11.8, 0, -.7, 1.44);
  }
  block(gate, stone, 0, .4, 0, 14, .8, 5);
  block(gate, koushiMat, 0, 8.38, 0, 11.5, 4.6, 5.4);
  for (const [y, width, depth] of [[6.4, 10.5, 5.4], [11, 9.4, 5]]) {
    piece(gate, roofGeo, tiles, 0, y, 0, width, 2.75, depth);
    rod(gate, [-width * .55, y + 2.74, 0], [width * .55, y + 2.74, 0], .22, iron);
    for (const s of [-1, 1]) {
      for (const dy of [-1.2, -.65, -.18]) block(gate, darkTimber, 0, y + dy, s * 2.72, width * 1.56, .32, .39);
      for (let i = -18; i <= 18; i++) {
        const u = i / 18, x = u * width, lift = .85 * u ** 6;
        block(gate, timber, x, y + lift - .15, s * (depth - .85), .19, .24, 1.85).rotation.x = s * .11;
        rod(gate, [x, y + lift, s * (depth - .24)], [x, y + lift, s * depth], .108, iron);
        if (i % 3 === 0) for (let j = 0; j < 3; j++)
          block(gate, darkTimber, x * .71, y - .95 + j * .29, s * (2.96 + j * .4), .37 + j * .19, .29, .97);
      }
    }
  }
  plaque(gate, 0, 9.1, 3.1, 2.4, 1.14, '霧 山 寺', 'KIRISAN', '#2d2119', '#dbc391');
  for (let i = -7; i <= 7; i++) {
    block(gate, darkTimber, i * .77, 9.09, 2.77, .13, 1.86, .19);
    block(gate, timber, i * .87, 8.53, 3.03, .12, 1.02, .12);
  }
  block(gate, timber, 0, 8.99, 3.05, 12.6, .13, .15);
  block(gate, concrete, 0, .016, 9.08, 7.6, .1, 8.16);
  for (let i = -3; i <= 3; i++) block(gate, stripeMat, i * .84, .075, 11.3, .46, .035, 2.05);
  const stop = canvasTexture(256, (ctx, s) => {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(128, 232); ctx.closePath();
    ctx.fillStyle = '#ba2428'; ctx.fill(); ctx.strokeStyle = 'white'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = 'white'; ctx.textAlign = 'center'; ctx.font = 'bold 40px sans-serif';
    ctx.fillText('止まれ', 128, 60); ctx.font = 'bold 30px sans-serif'; ctx.fillText('STOP', 128, 99);
  });
  piece(gate, cyl, steelPost, -3.5, 1.53, 10, .058, 3.06, .058);
  piece(gate, plane, new THREE.MeshStandardMaterial({ map: stop, alphaTest: .45 }), -3.5, 2.82, 10.08, 1.1, 1.1);
  batch(gate);

  return t => {
    wheel.rotation.z = -t * .39;
    cascade.offset.y = (t * 1.4) % 1;
    jets.position.y = .029 * Math.sin(t * 8) + .016 * Math.cos(t * 13);
    ripples.position.y = .016 * Math.sin(t * 5);
  };
}
