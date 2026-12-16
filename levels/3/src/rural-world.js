import * as THREE from 'three';
import {
  CHAPEL_STAIRS, PINE_SHRINE, RURAL_SITES, SHRINE_APPROACH, YOKOCHO_MARKET,
  distance, heightAt, randomGenerator, roadGrade, walkHeightAt,
} from './geography.js';
import { frame, piece, batch, lathe } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';

const pi = Math.PI, up = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildRuralWorld(scene, materials) {
  const random = randomGenerator(48271);
  const root = frame(scene);
  root.name = 'rural-japan-world';
  const staticGroup = frame(root);
  staticGroup.name = 'rural-japan-architecture';

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const sphere = new THREE.SphereGeometry(1, 10, 8);
  const cone = new THREE.ConeGeometry(1, 1, 12);
  const lanternRoof = new THREE.ConeGeometry(.68, .44, 4);
  const plane = new THREE.PlaneGeometry(1, 1);

  const cedar = materials.wood.clone(); cedar.color.set(0x5d412e);
  const warmWood = materials.wood.clone(); warmWood.color.set(0x8e6443);
  const slate = materials.roof.clone(); slate.color.set(0x3a4650);
  const mossyStone = materials.stone.clone(); mossyStone.color.set(0x6e7869);
  const stone = materials.stone.clone(); stone.color.set(0x8c8a7f);
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x262a2c, roughness: 0.65, metalness: 0.55 });
  const vermilion = new THREE.MeshStandardMaterial({ color: 0xb93c2a, roughness: 0.72 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.95 });
  const foliage = new THREE.MeshStandardMaterial({ color: 0x455f3d, roughness: 0.92 });
  const solid = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  const silkLathe = lathe([[.075,-.41],[.12,-.32],[.225,-.16],[.317,.015],[.33,.12],[.285,.23],[.17,.33],[.085,.36]]);

  // Damp slate flagstone alley texture (wet cobble sheen matching rain-lit yokocho reference)
  const cobbleTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#3c4347'; ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
      const x = (c + (r % 2) * 0.5) * (s / 4) - (r % 2 ? s / 8 : 0), y = r * (s / 8);
      const shade = 58 + ((r * 13 + c * 29) % 24);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
      ctx.fillRect(x + 2, y + 2, s / 4 - 4, s / 8 - 4);
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff12' : '#15191c22';
      ctx.fillRect(random() * s, random() * s, 2, 2);
    }
  });
  cobbleTex.wrapS = cobbleTex.wrapT = THREE.RepeatWrapping;
  cobbleTex.repeat.set(3, 14);
  const wetCobble = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    normalMap: materials.paving.normalMap,
    roughness: 0.24,
    metalness: 0.16,
    color: 0xaab4ba,
  });

  // Shoji lattice grid texture — glowing warm amber with crisp dark cedar muntins
  const shojiTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ffcb7e'; ctx.fillRect(0, 0, s, s);
    const g = ctx.createRadialGradient(s * 0.5, s * 0.55, 10, s * 0.5, s * 0.5, s * 0.65);
    g.addColorStop(0, '#ffe8b5'); g.addColorStop(1, '#d98f46');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#332218';
    for (let i = 0; i <= 6; i++) ctx.fillRect(i * (s / 6) - 2, 0, 5, s);
    for (let j = 0; j <= 8; j++) ctx.fillRect(0, j * (s / 8) - 2, s, 4);
  });
  const shojiMat = new THREE.MeshStandardMaterial({
    map: shojiTex,
    emissive: 0xffab52,
    emissiveMap: shojiTex,
    emissiveIntensity: 0,
    roughness: 0.72,
  });

  // Dim saturated paper lanterns so colors express richly
  const lanternColors = [0xd63329, 0xe87d1e, 0xd43b78, 0xe0aa2b, 0x25a397];
  const lanternMats = lanternColors.map(hex => new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0,
    roughness: 0.85,
  }));
  const warmBulb = new THREE.MeshStandardMaterial({
    color: 0xffe0a3, emissive: 0xffb857, emissiveIntensity: 0, roughness: 0.4,
  });
  const shrineCrimson = new THREE.MeshStandardMaterial({
    color: 0xc43125, emissive: 0xe23828, emissiveIntensity: 0, roughness: 0.7,
  });
  const vendingGlow = new THREE.MeshStandardMaterial({
    color: 0xcbe8e6, emissive: 0x7fd1c9, emissiveIntensity: 0, roughness: 0.4,
  });

  const block = (p, m, x, y, z, w, h, d, c) => piece(p, box, m, x, y, z, w, h, d, c);
  const oval = (p, m, x, y, z, w, h, d, c) => piece(p, sphere, m, x, y, z, w, h, d, c);
  function rod(p, a, b, r, m = cedar, c) {
    const dir = v(...b).sub(v(...a)), mid = v(...a).addScaledVector(dir, 0.5);
    const o = piece(p, cyl, m, mid.x, mid.y, mid.z, r, dir.length(), r, c);
    o.quaternion.setFromUnitVectors(up, dir.normalize());
    return o;
  }
  function card(p, title, sub, x, y, z, w, h, ry = 0, bg = '#2b241d', fg = '#f2dfb8') {
    const mat = new THREE.MeshStandardMaterial({
      map: signTexture(title, sub, bg, fg, w / h), roughness: 0.76,
    });
    const o = piece(p, plane, mat, x, y, z, w, h, 1);
    o.rotation.y = ry;
    return o;
  }
  function chochin(p, x, y, z, size, colorIdx) {
    rod(p, [x, y + size * 0.44, z], [x, y + size * 0.28, z], 0.012, darkIron);
    piece(p, silkLathe, lanternMats[colorIdx % lanternMats.length], x, y, z, size, size, size);
    for (const dy of [-0.39, 0.34]) piece(p, cyl, darkIron, x, y + dy * size, z, 0.1 * size, 0.05 * size, 0.1 * size);
  }
  function torii(parent, x, y, z, yaw, width, height, mat = vermilion, trimMat = slate) {
    const g = frame(parent, x, y, z, yaw);
    const half = width / 2, r = width * 0.055;
    for (const s of [-1, 1]) {
      piece(g, cyl, stone, s * half, 0.25, 0, r * 1.45, 0.55, r * 1.45);
      piece(g, cyl, mat, s * half, height * 0.52, 0, r, height, r);
    }
    block(g, mat, 0, height * 0.80, 0, width + r * 3.8, r * 1.15, r * 1.05);
    block(g, mat, 0, height * 0.96, 0, width + r * 5.2, r * 1.25, r * 1.55);
    block(g, trimMat, 0, height * 1.03, 0, width + r * 5.8, r * 0.75, r * 1.9);
    for (const s of [-1, 1]) {
      const tip = block(g, trimMat, s * (half + r * 2.8), height * 1.06, 0, r * 2.1, r * 0.65, r * 1.9);
      tip.rotation.z = s * 0.24;
    }
    card(g, 'KOMOREBI', 'SHRINE PATH', 0, height * 0.88, r * 0.72, r * 2.2, r * 1.4, 0, '#2a221c', '#f3dfb4');
    return g;
  }
  function stoneLantern(parent, x, y, z, glowMat = shrineCrimson, scale = 1) {
    const g = frame(parent, x, y, z);
    g.scale.setScalar(scale);
    block(g, mossyStone, 0, 0.15, 0, 0.86, 0.30, 0.86);
    piece(g, cyl, mossyStone, 0, 0.72, 0, 0.20, 0.96, 0.20);
    block(g, mossyStone, 0, 1.24, 0, 0.74, 0.16, 0.74);
    block(g, glowMat, 0, 1.54, 0, 0.42, 0.44, 0.42);
    for (const dx of [-0.24, 0.24]) for (const dz of [-0.24, 0.24]) {
      block(g, mossyStone, dx, 1.54, dz, 0.10, 0.48, 0.10);
    }
    piece(g, lanternRoof, mossyStone, 0, 1.95, 0).rotation.y = pi / 4;
    piece(g, sphere, mossyStone, 0, 2.22, 0, 0.11, 0.12, 0.11);
  }
  function noboriBanner(parent, x, y, z, yaw, title, sub, color = '#ece2cc', inkHex = '#2c2520') {
    const g = frame(parent, x, y, z, yaw);
    rod(g, [0, 0, 0], [0, 4.2, 0], 0.038, warmWood);
    rod(g, [0, 4.05, 0], [0.85, 4.05, 0], 0.025, warmWood);
    const tex = canvasTexture(256, (ctx, s) => {
      const h = s * 2;
      ctx.canvas.height = h;
      ctx.fillStyle = color; ctx.fillRect(0, 0, s, h);
      ctx.strokeStyle = inkHex; ctx.lineWidth = 4; ctx.strokeRect(10, 10, s - 20, h - 20);
      ctx.fillStyle = inkHex; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const chars = title.replace(/\s+/g, '').slice(0, 8).split('');
      ctx.font = 'bold 44px Georgia';
      chars.forEach((ch, i) => ctx.fillText(ch, s / 2, 76 + i * 48));
      ctx.font = 'bold 20px monospace';
      ctx.fillText(sub.slice(0, 12), s / 2, h - 38);
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide });
    piece(g, plane, mat, 0.45, 2.55, 0, 0.80, 2.8, 1);
  }

  // ── 1. KOMOREBI YOKOCHO (Wet-cobble Japanese alley + 8 two-story Machiya shophouses) ──
  const yk = YOKOCHO_MARKET;
  const emitters = [];
  for (const d of [11, 19, 27, 36, 44]) {
    const ep = yk.at(d, 0);
    emitters.push({ position: v(ep.x, walkHeightAt(ep.x, ep.z) + 3.8, ep.z), fixture: `yokocho-${d}`, color: 0xffa754, intensity: 44 });
  }
  const alley = frame(staticGroup);
  alley.name = 'komorebi-yokocho';
  // Graded damp cobble surface along the yokocho alley (d = 6.5 .. 34.5)
  const alleySteps = 12;
  for (let i = 0; i < alleySteps; i++) {
    const d0 = 6.5 + (28 * i) / alleySteps, d1 = 6.5 + (28 * (i + 1)) / alleySteps;
    const p0 = yk.at(d0), p1 = yk.at(d1);
    const y0 = heightAt(p0.x, p0.z), y1 = heightAt(p1.x, p1.z);
    const len = distance(p0, p1), slope = Math.atan2(y1 - y0, len);
    const slab = block(alley, wetCobble, (p0.x + p1.x) / 2, (y0 + y1) / 2 + 0.06, (p0.z + p1.z) / 2, 7.6, 0.12, Math.hypot(len, y1 - y0) + 0.08);
    slab.rotation.order = 'YXZ';
    slab.rotation.y = yk.yaw;
    slab.rotation.x = slope;
  }

  for (const [idx, s] of yk.shops.entries()) {
    const g = frame(alley, s.x, s.y, s.z, s.yaw);
    const f = s.d / 2;
    // Main two-story cedar machiya shell
    block(g, cedar, 0, 3.1, -0.15, s.w, 6.2, s.d - 0.3);
    // Warm glowing shoji panels 1F + 2F (front +Z faces into the alley)
    block(g, shojiMat, 0, 1.55, f - 0.18, s.w - 0.9, 2.3, 0.12);
    block(g, shojiMat, 0, 4.45, f - 0.18, s.w - 0.8, 1.75, 0.12);
    // Vertical koushi timber lattice bars across 1F storefront
    for (let x = -s.w * 0.42; x <= s.w * 0.42; x += 0.32) {
      block(g, cedar, x, 1.55, f - 0.10, 0.065, 2.35, 0.09);
    }
    // Timber pillars & horizontal framing
    for (const x of [-s.w * 0.46, 0, s.w * 0.46]) block(g, cedar, x, 3.1, f - 0.05, 0.20, 6.2, 0.22);
    for (const y of [0.2, 2.85, 3.35, 5.65]) block(g, cedar, 0, y, f - 0.06, s.w + 0.15, 0.20, 0.25);
    // Overhanging 1F tiled hisashi eave + 2F pitched roof
    const eave = block(g, slate, 0, 3.05, f + 0.55, s.w + 0.5, 0.14, 1.45);
    eave.rotation.x = 0.22;
    for (const side of [-1, 1]) {
      const roof = block(g, slate, 0, 6.45, side * (s.d * 0.28), s.w + 0.8, 0.18, s.d * 0.65);
      roof.rotation.x = side * 0.34;
    }
    block(g, darkIron, 0, 6.85, 0, s.w + 0.9, 0.22, 0.28);
    // 2F planter balcony + trailing greenery (from copilot-image-2d0261.png right eave)
    if (idx % 2 === 1) {
      block(g, warmWood, 0, 3.45, f + 0.42, s.w * 0.72, 0.35, 0.65);
      for (let k = -2; k <= 2; k++) {
        piece(g, plane, k % 2 ? materials.shrub : materials.flowers, k * .72, 3.84, f + .64, 1.23, .87).rotation.y = k * .19;
        piece(g, plane, materials.shrub, k * .72, 3.39, f + .82, .86, k % 2 ? 1.04 : .62).rotation.z = pi;
      }
    }
    // Shop signboard, wooden A-frame menu board, potted hydrangeas, hanging chochin lantern
    card(g, s.name.toUpperCase(), s.kind.toUpperCase(), 0, 2.58, f + 0.18, 2.3, 0.52, 0, '#2a1f1a', '#f7dfb2');
    chochin(g, -s.w * 0.34, 2.25, f + 0.65, 0.76, idx);
    chochin(g, s.w * 0.34, 4.35, f + 0.55, 0.62, idx + 2);
    // A-frame menu stand on alternate shops
    if (idx % 2 === 0) {
      const signG = frame(g, -s.w * 0.26, 0, f + 0.62, 0.25);
      for (const tilt of [-0.18, 0.18]) {
        const leg = block(signG, warmWood, 0, 0.46, tilt * 0.6, 0.58, 0.92, 0.05);
        leg.rotation.x = tilt;
      }
      card(signG, s.name.toUpperCase(), 'OPEN', 0, 0.52, 0.16, 0.48, 0.58, 0, '#2e2721', '#f3e5c4');
    }
    // Potted hydrangea / shrub in terracotta pot by door
    const px = s.w * 0.36;
    piece(g, cyl, solid, px, 0.22, f + 0.48, 0.26, 0.44, 0.26, 0x9b543b);
    piece(g, cyl, solid, px, .4, f + .48, .29, .1, .29, 0xb96d49);
    for (let k = 0; k < 3; k++) piece(g, plane, materials.flowers, px, .73, f + .48, 1, .76).rotation.y = k * pi / 3;
  }

  // Criss-crossing overhead bulb garlands across Komorebi Yokocho
  for (let i = 0; i < 6; i++) {
    const d0 = 9.5 + i * 4.2, d1 = d0 + 2.4;
    const a = v(yk.at(d0, -3.9).x, lerpY(yk, d0) + 4.4, yk.at(d0, -3.9).z);
    const b = v(yk.at(d1, 3.9).x, lerpY(yk, d1) + 4.4, yk.at(d1, 3.9).z);
    for (let j = 0; j < 7; j++) {
      const t0 = j / 7, t1 = (j + 1) / 7;
      const p0 = a.clone().lerp(b, t0); p0.y -= 0.48 * 4 * t0 * (1 - t0);
      const p1 = a.clone().lerp(b, t1); p1.y -= 0.48 * 4 * t1 * (1 - t1);
      rod(alley, p0.toArray(), p1.toArray(), 0.014, darkIron);
      if (j > 0) piece(alley, sphere, warmBulb, p0.x, p0.y - 0.08, p0.z, 0.068, 0.085, 0.068);
    }
  }

  // ── 2. TORII STALL STEPS (copilot-image-6bf2d0.png — Vermilion Torii, Nobori Banners, Colorful Yatai Stalls) ──
  // Lake-view balustrade & terrace at top of Yokocho alley (d = 34.0)
  for (const s of [-1, 1]) {
    const bp = yk.at(34.0, s * 4.5);
    const by = heightAt(bp.x, bp.z);
    const bg = frame(alley, bp.x, by, bp.z, yk.yaw);
    block(bg, stone, 0, 0.52, 0, 3.2, 1.04, 0.36);
    block(bg, mossyStone, 0, 1.08, 0, 3.4, 0.14, 0.44);
  }
  const mainTorii = yk.torii[0];
  torii(alley, mainTorii.x, walkHeightAt(mainTorii.x, mainTorii.z), mainTorii.z, mainTorii.yaw, 6.3, 5.7, vermilion, darkIron);
  for (const [s, label] of [[-1, 'MATSURI'], [1, 'STILLWATER']]) {
    const np = yk.at(34.4, s * 4.8);
    noboriBanner(alley, np.x, walkHeightAt(np.x, np.z), np.z, yk.yaw + (s > 0 ? -0.15 : 0.15), label, 'KOMOREBI');
  }
  for (const [idx, st] of yk.stalls.entries()) {
    const g = frame(alley, st.x, walkHeightAt(st.x, st.z), st.z, st.yaw);
    const f = st.d / 2;
    // Wooden stall legs & counter
    for (const x of [-st.w * 0.45, st.w * 0.45]) for (const z of [-f * 0.82, f * 0.82]) {
      block(g, warmWood, x, 1.15, z, 0.12, 2.3, 0.12);
    }
    block(g, warmWood, 0, 0.52, f * 0.55, st.w - 0.15, 0.96, 0.72);
    block(g, ropeMat, 0, 1.03, f * 0.55, st.w - 0.06, 0.08, 0.82);
    block(g, solid, 0, 0.48, -f * 0.72, st.w - 0.2, 0.96, 0.12, st.color);
    // Colorful pitched festival canopy (striped accent matching copilot-image-6bf2d0.png)
    const roof = block(g, solid, 0, 2.42, 0.15, st.w + 0.35, 0.12, st.d + 0.85, st.color);
    roof.rotation.x = 0.26;
    block(g, solid, 0, 2.18, f + 0.48, st.w + 0.35, 0.24, 0.08, idx % 2 ? 0xf2dfb8 : st.color);
    card(g, st.name.toUpperCase(), 'YATAI STALL', 0, 2.02, f + 0.52, st.w * 0.72, 0.44, 0, '#271e1a', '#ffebc2');
    for (let j = -1; j <= 1; j++) chochin(g, j * (st.w * 0.32), 1.88, f + 0.62, 0.48, idx + j + 2);
    // Wares on counter (ramen bowls, masks, dango trays)
    for (let j = -1; j <= 1; j++) {
      piece(g, cyl, solid, j * 0.88, 1.13, f * 0.55, 0.18, 0.12, 0.18, idx % 2 ? 0xe6d6b8 : 0xc6553d);
    }
  }

  // ── 3. GRAND KOMOREBI TEMPLE STAIRWAY & ROMON GATE (copilot-image-b2fc04.png) ──
  for (let i = 1; i < yk.torii.length; i++) {
    const t = yk.torii[i];
    torii(alley, t.x, walkHeightAt(t.x, t.z), t.z, t.yaw, 6.2, 5.4, vermilion, darkIron);
  }
  // Auxiliary side vermilion torii on mossy plinth overlooking the mid-landing (like copilot-image-b2fc04.png left)
  {
    const midSide = yk.at(yk.d1 + 18, -5.2);
    const my = walkHeightAt(midSide.x, midSide.z);
    block(alley, mossyStone, midSide.x, my - 1.15, midSide.z, 3.8, 3.4, 3.8);
    torii(alley, midSide.x, my + 0.55, midSide.z, yk.yaw + pi * 0.38, 3.0, 3.5, vermilion, slate);
  }
  // Framing cedar trees & mossy rocks flanking the grand temple stairway
  for (let d = 66; d <= yk.topD - 12; d += 14) for (const s of [-1, 1]) {
    const tp = yk.at(d, s * 6.5), ty = heightAt(tp.x, tp.z);
    if (roadGrade(tp.x, tp.z).distance < 6.5) continue;
    piece(alley, cyl, materials.bark, tp.x, ty + 4.8, tp.z, 0.34, 10.5, 0.34);
    for (let tier = 0; tier < 3; tier++) {
      piece(alley, cone, foliage, tp.x, ty + 6.4 + tier * 2.2, tp.z, 2.7 - tier * 0.55, 3.2, 2.7 - tier * 0.55);
    }
  }
  // Stone lanterns + low stone curbs along the grand temple ascent
  for (let d = 64; d <= yk.topD - 10; d += 12) for (const s of [-1, 1]) {
    const lp = yk.at(d, s * 3.15);
    if (roadGrade(lp.x, lp.z).distance < 6.0) continue;
    stoneLantern(alley, lp.x, walkHeightAt(lp.x, lp.z), lp.z, warmBulb, 0.92);
  }
  // Two-story wooden Temple Gate (Romon) at yk.templeTop (y = 54m)
  {
    const top = yk.templeTop, tg = frame(alley, top.x, top.y, top.z, yk.yaw);
    block(tg, stone, 0, 0.12, 0, 14.5, 0.28, 11.5);
    for (const sx of [-3.25, 3.25]) for (const sz of [-1.6, 1.6]) {
      piece(tg, cyl, vermilion, sx, 3.2, sz, 0.46, 6.4, 0.46);
      piece(tg, cyl, stone, sx, 0.42, sz, 0.66, 0.5, 0.66);
    }
    for (const sx of [-5.5, 5.5]) block(tg, cedar, sx, 2.8, 0, 3.2, 5.6, 3.8);
    // Lower & upper flared slate roofs
    for (const [ry, w, d] of [[5.2, 13.5, 6.6], [8.5, 11.4, 5.4]]) {
      block(tg, warmWood, 0, ry - 0.6, 0, w - 1.2, 1.0, d - 1.0);
      for (const s of [-1, 1]) {
        const r = block(tg, slate, 0, ry + 0.45, s * (d * 0.27), w, 0.22, d * 0.66);
        r.rotation.x = s * 0.34;
      }
      block(tg, darkIron, 0, ry + 1.0, 0, w + 0.4, 0.24, 0.36);
    }
    piece(tg, cyl, solid, 0, 10.2, 0, 0.18, 1.4, 0.18, 0xc7a354);
    // Braided shimenawa rope across gate arch
    rod(tg, [-2.9, 4.1, -1.6], [2.9, 4.1, -1.6], 0.18, ropeMat);
    card(tg, 'KOMOREBI TEMPLE', 'SUMMIT LOOKOUT', 0, 6.1, 2.55, 3.8, 0.85, 0, '#261e19', '#f6e1ad');
  }

  // Add inviting forest-shrine entrance ensemble (copilot-image-b7642d.png: bamboo candles, wood post lanterns, overhanging foliage & garlands)
  function entranceEnsemble(parent, p, yaw, span = 3.6) {
    const g = frame(parent, p.x, walkHeightAt(p.x, p.z), p.z, yaw);
    for (const s of [-1, 1]) {
      // Vermilion wooden post lantern (tōrō) flanking entrance
      const lx = s * span;
      piece(g, cyl, vermilion, lx, 0.9, 0.4, 0.08, 1.8, 0.08);
      block(g, vermilion, lx, 1.82, 0.4, 0.46, 0.06, 0.46);
      block(g, shojiMat, lx, 2.08, 0.4, 0.36, 0.44, 0.36);
      for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) block(g, vermilion, lx + sx, 2.08, 0.4 + sz, 0.04, 0.46, 0.04);
      piece(g, new THREE.ConeGeometry(0.42, 0.28, 4), darkIron, lx, 2.44, 0.4).rotation.y = pi / 4;
      // Take-akari bamboo candle tube cluster beside mossy boulders
      oval(g, mossyStone, s * (span - 0.55), 0.25, -0.35, 0.65, 0.42, 0.55);
      for (let b = 0; b < 7; b++) {
        const bx = s * (span - 0.8 + (b % 3) * 0.34), bz = -0.15 + Math.floor(b / 3) * 0.32;
        const bh = 0.32 + ((b * 37) % 10) * 0.085;
        piece(g, cyl, solid, bx, bh / 2, bz, 0.042, bh, 0.042, 0x6f7c4c);
        piece(g, cyl, warmBulb, bx, bh + 0.02, bz, 0.036, 0.05, 0.036);
      }
      // Overhanging leafy maple/cedar bough canopy high above the Torii
      piece(g, cyl, materials.bark, s * (span + 1.4), 3.4, -0.4, 0.32, 6.8, 0.32);
      for (let k = 0; k < 3; k++) {
        oval(g, foliage, s * (span - 0.3 - k * 1.1), 5.8 + (k % 2) * 0.5, -0.2 + k * 0.3, 2.1, 1.1, 1.9);
      }
    }
    // Warm string of hanging lanterns curving gently above the steps
    for (let j = -4; j <= 4; j++) {
      const u = j / 4, y = 4.3 - 0.38 * (1 - u * u);
      chochin(g, u * (span * 0.85), y, 0.45, 0.46, Math.abs(j));
    }
  }

  // ── 4. PINE CEDAR FOREST SHRINE STAIRWAY & TOP-ROAD CONNECTION ──
  const ps = PINE_SHRINE;
  const cedarGroup = frame(staticGroup);
  cedarGroup.name = 'pine-cedar-shrine';
  for (let i = 0; i < ps.torii.length; i++) {
    const t = ps.torii[i];
    torii(cedarGroup, t.x, walkHeightAt(t.x, t.z), t.z, t.yaw, 5.2, 5.0, i === 0 ? vermilion : i < 2 ? mossyStone : vermilion, darkIron);
  }
  if (ps.topTorii) {
    torii(cedarGroup, ps.topTorii.x, walkHeightAt(ps.topTorii.x, ps.topTorii.z), ps.topTorii.z, ps.topTorii.yaw, 5.2, 5.0, vermilion, darkIron);
    entranceEnsemble(cedarGroup, ps.topTorii, ps.topTorii.yaw, 3.2);
  }
  entranceEnsemble(cedarGroup, ps.torii[0], ps.torii[0].yaw, 3.2);
  entranceEnsemble(cedarGroup, yk.torii[1], yk.torii[1].yaw, 3.6);
  // Glowing red-amber mossy stone lanterns + weathered stone curbstones flanking the steps
  for (const [d0, d1, step] of [[ps.d0 + 8, ps.d1 - 8, 11], [ps.d1 + 8, ps.len - 9, 10]]) {
    for (let d = d0; d <= d1; d += step) for (const s of [-1, 1]) {
      const lp = ps.at(d, s * 2.75);
      if (roadGrade(lp.x, lp.z).distance < 6.0) continue;
      stoneLantern(cedarGroup, lp.x, walkHeightAt(lp.x, lp.z), lp.z, shrineCrimson, 1.0);
      emitters.push({ position: v(lp.x, walkHeightAt(lp.x, lp.z) + 1.54, lp.z),
        fixture: `cedar-${d}-${s}`, color: 0xff8c48, intensity: 13 });
    }
    for (let d = d0 - 2; d <= d1; d += 3.5) for (const s of [-1, 1]) {
      const cp = ps.at(d, s * 2.22), np = ps.at(d + 3.5, s * 2.22);
      if (roadGrade(cp.x, cp.z).distance < 5.6 || roadGrade(np.x, np.z).distance < 5.6) continue;
      const y0 = walkHeightAt(cp.x, cp.z), y1 = walkHeightAt(np.x, np.z);
      const curb = block(cedarGroup, mossyStone, (cp.x + np.x) / 2, (y0 + y1) / 2 + 0.16, (cp.z + np.z) / 2,
        0.34, 0.36, Math.hypot(distance(cp, np), y1 - y0) + 0.08);
      curb.rotation.order = 'YXZ';
      curb.rotation.y = ps.yaw;
      curb.rotation.x = Math.atan2(y1 - y0, distance(cp, np));
    }
  }
  for (let d = ps.len + 4; d <= ps.d2 - 10; d += 9) for (const s of [-1, 1]) {
    const lp = ps.at(d, 5.2 + s * 2.45);
    if (roadGrade(lp.x, lp.z).distance < 5.8) continue;
    stoneLantern(cedarGroup, lp.x, walkHeightAt(lp.x, lp.z), lp.z, shrineCrimson, 0.95);
  }
  // Sacred ancient cedar trunks with braided white shimenawa ropes & hanging crimson prayer tags + flanking cedar grove
  for (let d = ps.d0 + 9; d <= ps.len - 8; d += 9.5) for (const s of [-1, 1]) {
    const cp = ps.at(d, s * 5.2), cy = heightAt(cp.x, cp.z);
    if (roadGrade(cp.x, cp.z).distance < 6.5) continue;
    piece(cedarGroup, cyl, materials.bark, cp.x, cy + 5.8, cp.z, 0.42, 12.2, 0.42);
    for (let tier = 0; tier < 4; tier++) {
      piece(cedarGroup, cone, foliage, cp.x, cy + 7.2 + tier * 2.1, cp.z, 2.9 - tier * 0.5, 3.3, 2.9 - tier * 0.5);
    }
    oval(cedarGroup, mossyStone, cp.x - s * 1.1, cy + 0.3, cp.z, 0.85, 0.52, 0.85);
  }
  for (const [d, s, rScale] of [[ps.d0 + 14, -1, 1.2], [ps.d0 + 28, 1, 1.35], [ps.d1 + 14, -1, 1.15], [ps.d1 + 26, 1, 1.25]]) {
    const tp = ps.at(d, s * 4.5), ty = heightAt(tp.x, tp.z);
    const tg = frame(cedarGroup, tp.x, ty, tp.z);
    piece(tg, cyl, materials.bark, 0, 7.5, 0, 0.72 * rScale, 15.5, 0.72 * rScale);
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4, r = 1.1 + .32 * Math.sin(j * 3.7);
      const dx = Math.cos(a) * r, dz = Math.sin(a) * r;
      const py = heightAt(tp.x + dx, tp.z + dz) - ty;
      rod(tg, [dx * .34, 1.27, dz * .34], [dx, py, dz], .19, materials.bark);
      oval(tg, mossyStone, dx, py, dz, .58, .31, .52);
      piece(tg, plane, materials.shrub, dx, py + .4, dz, 1.35, 1).rotation.y = a;
    }
    for (let j = 0; j < 4; j++) {
      piece(tg, cone, foliage, Math.sin(j * 1.9) * 0.4, 8.8 + j * 2.1, Math.cos(j * 1.9) * 0.4,
        3.4 * rScale - j * 0.55, 3.6, 3.4 * rScale - j * 0.55);
    }
    piece(tg, new THREE.TorusGeometry(0.84 * rScale, 0.12, 8, 20), ropeMat, 0, 2.35, 0).rotation.x = pi / 2;
    for (let j = 0; j < 4; j++) {
      const a = j * pi / 2;
      block(tg, ropeMat, Math.cos(a) * 0.86 * rScale, 2.02, Math.sin(a) * 0.86 * rScale, 0.14, 0.36, 0.03);
    }
    const nb = ps.at(d - 2, s * 3.1);
    noboriBanner(cedarGroup, nb.x, walkHeightAt(nb.x, nb.z), nb.z, ps.yaw, 'PINECEDAR', 'SACRED GROVE', '#31443a', '#f5e1ba');
  }
  // Wooden Cedar Forest Shrine Pavilion at summit (open +Z facing downhill stairs, solid sanctuary wall -Z uphill)
  {
    const top = ps.sanctuary, sg = frame(cedarGroup, top.x, top.y, top.z, ps.yaw);
    block(sg, stone, 0, 0.14, -1.8, 9.6, 0.28, 8.4);
    for (const sx of [-3.2, 3.2]) for (const sz of [1.2, -1.5]) piece(sg, cyl, warmWood, sx, 2.1, sz, 0.26, 4.2, 0.26);
    block(sg, warmWood, 0, 2.25, -4.2, 6.8, 4.2, 0.8);
    for (const side of [-1, 1]) {
      block(sg, shojiMat, side * 1.94, 1.94, -3.76, 2.3, 2.8, .08);
      for (const h of [.54, 3.38]) block(sg, cedar, side * 1.94, h, -3.65, 2.54, .14, .18);
      block(sg, cedar, side * .7, 1.95, -3.66, .18, 3.17, .18);
      for (const h of [.56, 3.48]) piece(sg, cyl, darkIron, side * 3.2, h, 1.2, .29, .17, .29);
      piece(sg, cyl, cedar, side * 2.45, 3.54, 1.32, .028, .9, .028);
      piece(sg, silkLathe, shrineCrimson, side * 2.45, 2.85, 1.32, .84, 1.05, .84);
      emitters.push({ position: sg.localToWorld(v(side * 2.45, 2.85, 1.32)),
        fixture: `cedar-porch-${side}`, color: 0xffb45d, intensity: 29 });
      for (const h of [2.42, 3.24]) piece(sg, cyl, darkIron, side * 2.45, h, 1.32, .12, .08, .12);
    }
    block(sg, cedar, 0, 3.86, 1.2, 8.15, .25, .4);
    for (let x = -3.9; x <= 3.91; x += .39) block(sg, warmWood, x, 3.96, 1.64, .14, .2, 1.53).rotation.x = .38;
    block(sg, warmWood, 0, 0.55, -0.3, 1.4, 0.75, 0.85); // wooden offering box
    piece(sg, sphere, solid, 0, 3.2, 0.35, 0.24, 0.22, 0.24, 0xc7a254); // bronze bell
    rod(sg, [0, 3.0, 0.35], [0, 1.25, 0.35], 0.04, ropeMat);
    for (const s of [-1, 1]) {
      const r = block(sg, slate, 0, 4.7, -1.8 + s * 1.9, 8.6, 0.20, 4.5);
      r.rotation.x = s * 0.38;
    }
    block(sg, darkIron, 0, 5.55, -1.8, 8.8, 0.22, 0.28);
    card(sg, 'PINE CEDAR SHRINE', 'STILLWATER FOREST', 0, 3.7, 0.65, 3.2, 0.62, 0, '#28211b', '#f2dcb1');
  }
  // Add warm red-amber lanterns & inviting entrance ensemble to Western Shrine & Lakeshore Chapel steps
  entranceEnsemble(cedarGroup, SHRINE_APPROACH[2], Math.atan2(SHRINE_APPROACH[1].x - SHRINE_APPROACH[3].x, SHRINE_APPROACH[1].z - SHRINE_APPROACH[3].z), 3.6);
  for (const gate of [SHRINE_APPROACH[2], SHRINE_APPROACH[6], SHRINE_APPROACH[10]]) {
    stoneLantern(cedarGroup, gate.x - 3.9, walkHeightAt(gate.x - 3.9, gate.z), gate.z, shrineCrimson, 0.95);
    stoneLantern(cedarGroup, gate.x + 3.9, walkHeightAt(gate.x + 3.9, gate.z), gate.z, shrineCrimson, 0.95);
  }
  for (const s of [-1, 1]) {
    const cx = CHAPEL_STAIRS[1].x + s * 2.4, cz = CHAPEL_STAIRS[1].z;
    stoneLantern(cedarGroup, cx, walkHeightAt(cx, cz), cz, warmBulb, 0.9);
  }

  // ── 5. RURAL JAPAN UTILITY POLES, OVERHEAD WIRES, POSTBOXES, VENDING MACHINES ──
  const polesGroup = frame(staticGroup);
  polesGroup.name = 'rural-utility-poles';
  let prevPole = null;
  for (const r of RURAL_SITES) {
    const pg = frame(polesGroup, r.x, r.y, r.z, r.yaw);
    piece(pg, cyl, cedar, 0, 4.15, 0, 0.16, 8.95, 0.16);
    block(pg, darkIron, 0, 7.8, 0, 1.8, 0.10, 0.10);
    block(pg, darkIron, 0, 7.1, 0, 1.3, 0.08, 0.08);
    for (const s of [-0.75, 0, 0.75]) piece(pg, cyl, solid, s, 7.92, 0, 0.05, 0.14, 0.05, 0xd8dfd9);
    // Cylindrical pole transformer on alternate poles
    if (r.mirror) {
      piece(pg, cyl, darkIron, -0.35, 6.2, 0, 0.24, 0.65, 0.24);
      // Orange-rimmed convex roadside curve mirror
      piece(pg, cyl, solid, 0.34, 2.85, 0.1, 0.42, 0.08, 0.42, 0xd9602b).rotation.x = pi / 2;
      piece(pg, cyl, solid, 0.34, 2.85, 0.15, 0.34, 0.05, 0.34, 0xbfd4da).rotation.x = pi / 2;
    }
    if (r.prop) {
      const px = r.x + Math.sin(r.yaw) * 1.15, pz = r.z + Math.cos(r.yaw) * 1.15;
      const py = heightAt(px, pz);
      const pr = frame(polesGroup, px, py, pz, r.yaw);
      if (r.prop === 'postbox') {
        piece(pr, cyl, solid, 0, 0.45, 0, 0.14, 0.9, 0.14, 0x3b4447);
        block(pr, solid, 0, 1.15, 0, 0.44, 0.64, 0.44, 0xc73428);
        block(pr, solid, 0, 1.48, 0, 0.50, 0.08, 0.50, 0xd94436);
      } else if (r.prop === 'vending') {
        block(pr, solid, 0, 0.98, 0, 1.05, 1.96, 0.74, 0xdcdad0);
        block(pr, vendingGlow, 0, 1.24, 0.38, 0.88, 0.86, 0.04);
        block(pr, solid, 0, 0.42, 0.38, 0.84, 0.32, 0.05, 0x364449);
        for (let k = -2; k <= 2; k++) block(pr, solid, k * 0.15, 1.24, 0.41, 0.08, 0.18, 0.02, k % 2 ? 0xc74038 : 0x2b7e86);
      } else {
        for (const s of [-0.65, 0.65]) block(pr, warmWood, s, 0.72, 0, 0.09, 2.15, 0.09);
        block(pr, warmWood, 0, 1.35, 0, 1.45, 0.85, 0.08);
        card(pr, 'STILLWATER', 'TOWN NOTICE', 0, 1.35, 0.05, 1.3, 0.68, 0, '#2e3e38', '#f0e2c2');
      }
    }
    if (prevPole && distance(prevPole, r) < 42) {
      const yA = prevPole.y + 7.8, yB = r.y + 7.8;
      for (const s of [-0.65, 0.65]) {
        const ax = prevPole.x + Math.cos(prevPole.yaw) * s, az = prevPole.z - Math.sin(prevPole.yaw) * s;
        const bx = r.x + Math.cos(r.yaw) * s, bz = r.z - Math.sin(r.yaw) * s;
        const pA = v(ax, yA, az), pB = v(bx, yB, bz);
        for (let j = 0; j < 4; j++) {
          const t0 = j / 4, t1 = (j + 1) / 4;
          const q0 = pA.clone().lerp(pB, t0); q0.y -= 0.75 * 4 * t0 * (1 - t0);
          const q1 = pA.clone().lerp(pB, t1); q1.y -= 0.75 * 4 * t1 * (1 - t1);
          rod(polesGroup, q0.toArray(), q1.toArray(), 0.015, darkIron);
        }
      }
    }
    prevPole = r;
  }

  batch(alley);
  batch(cedarGroup);
  batch(polesGroup);

  // ── 6. ANIMATED MARKET & SHRINE VISITORS (Dynamic, lightweight jointed figures) ──
  const crowd = frame(root);
  crowd.name = 'rural-market-visitors';
  const visitors = [];
  function makeVisitor(coat, hat = false, prop = null) {
    const g = frame(crowd);
    const legs = [], arms = [], skin = 0xc59270;
    for (const s of [-1, 1]) {
      const leg = frame(g, s * 0.10, 0.75, 0), arm = frame(g, s * 0.20, 1.34, 0);
      rod(leg, [0, 0, 0], [0, -0.70, 0], 0.08, darkIron);
      rod(arm, [0, 0, 0], [0, -0.45, 0.05], 0.06, solid, coat);
      oval(arm, solid, 0, -0.48, 0.06, 0.05, 0.06, 0.05, skin);
      legs.push(leg); arms.push(arm);
    }
    block(g, solid, 0, 1.06, 0, 0.34, 0.64, 0.22, coat);
    oval(g, solid, 0, 1.58, 0, 0.12, 0.15, 0.11, skin);
    oval(g, solid, 0, 1.66, -0.02, 0.13, 0.09, 0.12, 0x262422);
    if (hat) piece(g, cone, solid, 0, 1.76, 0, 0.25, 0.14, 0.25, 0xd8c390);
    if (prop) block(g, solid, 0.24, 0.85, 0.08, 0.16, 0.22, 0.12, 0xd6ae68);
    return { g, legs, arms };
  }
  const walkerDefs = [
    { d0: 9, d1: 31, s: -1.1, rate: 0.08, phase: 0.2, coat: 0x62808c, hat: false, bag: true },
    { d0: 12, d1: 33, s: 1.2, rate: 0.065, phase: 2.1, coat: 0xa66b78, hat: true, bag: false },
    { d0: 36, d1: 49, s: -0.9, rate: 0.05, phase: 1.0, coat: 0xc29356, hat: false, bag: true },
    { d0: 38, d1: 50, s: 1.0, rate: 0.045, phase: 3.4, coat: 0x568274, hat: true, bag: false },
  ];
  for (const w of walkerDefs) visitors.push({ ...w, rig: makeVisitor(w.coat, w.hat, w.bag) });
  const stallKeepers = [yk.stalls[0], yk.stalls[1], yk.stalls[3]].map((st, i) => {
    const p = { x: st.x - Math.sin(st.yaw) * 0.4, z: st.z - Math.cos(st.yaw) * 0.4 };
    const rig = makeVisitor([0x9c453a, 0x3b6e75, 0x456384][i], true, false);
    rig.g.position.set(p.x, walkHeightAt(p.x, p.z), p.z);
    rig.g.rotation.y = st.yaw;
    return rig;
  });

  function animate(t, power, game) {
    const life = game?.life;
    const hour = life ? (((life.minuteOfDay % 1440) + 1440) % 1440) / 60 : null;
    const evening = hour === null ? power > 0.1 : (hour >= 17.5 || hour < 6.2 || !!life?.festival);
    const lanternGlow = hour === null ? power * 0.36 : evening ? 0.36 : 0.06;
    const shojiGlow = hour === null ? power * 0.55 : evening ? 0.58 : 0.12;
    for (const m of lanternMats) m.emissiveIntensity = lanternGlow;
    shojiMat.emissiveIntensity = shojiGlow;
    warmBulb.emissiveIntensity = hour === null ? power * 0.72 : evening ? 0.78 : 0.08;
    shrineCrimson.emissiveIntensity = hour === null ? (power > 0 ? 0.48 : 0.32) : evening ? 0.52 : 0.22;
    vendingGlow.emissiveIntensity = hour === null ? power * 0.38 : evening ? 0.42 : 0.10;

    const showPeople = hour === null ? power > 0.05 : (hour >= 7 && hour < 22);
    crowd.visible = showPeople;
    if (!showPeople) return;
    for (const w of visitors) {
      const u = 0.5 + 0.5 * Math.sin(t * w.rate + w.phase);
      const d = w.d0 + (w.d1 - w.d0) * u;
      const p = yk.at(d, w.s);
      const dir = Math.cos(t * w.rate + w.phase) >= 0 ? 1 : -1;
      w.rig.g.position.set(p.x, walkHeightAt(p.x, p.z), p.z);
      w.rig.g.rotation.y = yk.yaw + (dir > 0 ? pi : 0);
      const swing = Math.sin(t * 4.5 + w.phase) * 0.42;
      w.rig.legs[0].rotation.x = swing; w.rig.legs[1].rotation.x = -swing;
      w.rig.arms[0].rotation.x = -swing * 0.7; w.rig.arms[1].rotation.x = swing * 0.7;
    }
    for (const [i, k] of stallKeepers.entries()) {
      k.arms[1].rotation.x = -0.35 + Math.sin(t * 2.2 + i) * 0.15;
    }
  }

  return { root, emitters, animate };
}

function lerpY(yk, d) {
  const p = yk.at(d);
  return walkHeightAt(p.x, p.z);
}
