import * as THREE from 'three';
import {
  EAST_CAMPUS, EAST_STREAM, HIGH_SCHOOL, SAKURA_HOUSE,
  LANTERN_MARKET, YOKOCHO_MARKET, TERRAIN_STEP, WATER_LEVEL, heightAt, walkHeightAt,
  shorePoint, marketArc, randomGenerator, distance,
} from './geography.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, instances, signTexture } from './visuals.js';

const pi = Math.PI, up = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);

function stairMesh(parent, a, b, width, steps, riserMat, treadMat, railMat) {
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  const g = frame(parent, a.x, a.y, a.z, yaw);
  const run = len / steps, rise = dy / steps, box = new THREE.BoxGeometry(1, 1, 1);
  const slope = Math.hypot(len, dy), pitch = -Math.atan2(dy, len);
  // Continuous deeply grounded stone soffit & end piers (prevents floating corners on steep hillsides)
  const spine = piece(g, box, riserMat, 0, dy / 2 - 3.6, len / 2, width - .12, 7.2, slope + .6);
  spine.rotation.x = pitch;
  piece(g, box, riserMat, 0, -2.65, .25, width - .06, 5.2, 1.1);
  piece(g, box, riserMat, 0, dy - 2.65, len - .25, width - .06, 5.2, 1.1);
  for (let i = 0; i < steps; i++) {
    const zc = (i + .5) * run;
    piece(g, box, treadMat, 0, (i + 1) * rise - .04, zc, width, .10, run + .05);
  }
  if (railMat) {
    for (const sx of [-width / 2 + .12, width / 2 - .12]) {
      for (let t = 0; t <= 1.001; t += .25) {
        piece(g, box, railMat, sx, t * dy + .52, t * len, .07, 1.04, .07);
      }
      const bar = piece(g, box, railMat, sx, dy / 2 + 1.04, len / 2, .07, .07, slope);
      bar.rotation.x = pitch;
    }
  }
}

function greenDirTex(lines) {
  return canvasTexture(512, (ctx, s) => {
    ctx.canvas.height = 256;
    ctx.fillStyle = '#0c5c39'; ctx.fillRect(0, 0, s, 256);
    ctx.strokeStyle = '#f2f7f4'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, s - 20, 236);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 31px sans-serif'; ctx.textAlign = 'left';
    lines.forEach((line, idx) => ctx.fillText(line, 28, 66 + idx * 64, s - 56));
  });
}

export function buildEastCampusWorld(scene, materials, plaster, ribbon, foliageTex) {
  const random = randomGenerator(62917);
  const root = frame(scene);
  root.name = 'stillwater-east-and-campus';
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const sphere = new THREE.SphereGeometry(1, 10, 8), plane = new THREE.PlaneGeometry(1, 1);
  const block = (p, m, x, y, z, w, h, d, c) => piece(p, box, m, x, y, z, w, h, d, c);
  const oval = (p, m, x, y, z, w, h, d, c) => piece(p, sphere, m, x, y, z, w, h, d, c);
  function rod(p, a, b, r, m, c) {
    const dir = v(...b).sub(v(...a)), mid = v(...a).addScaledVector(dir, .5);
    const o = piece(p, cyl, m, mid.x, mid.y, mid.z, r, dir.length(), r, c);
    o.quaternion.setFromUnitVectors(up, dir.normalize());
    return o;
  }

  // ── TEXTURES & MATERIALS ──
  const schoolTileTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ddd6c7'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) for (let x = 0; x < s; x += 32) {
      const n = 208 + ((x * 7 + y * 13) % 18);
      ctx.fillStyle = `rgb(${n},${n - 4},${n - 12})`;
      ctx.fillRect(x + (y % 32 ? 16 : 0) + 1, y + 1, 30, 14);
    }
  });
  schoolTileTex.wrapS = schoolTileTex.wrapT = THREE.RepeatWrapping; schoolTileTex.repeat.set(6, 3);
  const schoolWallMat = new THREE.MeshStandardMaterial({ map: schoolTileTex, roughness: .84 });

  const dirtTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c89b63'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 3 ? '#b5864f44' : '#e0b78044';
      ctx.fillRect(random() * s, random() * s, 2 + random() * 2, 2);
    }
  });
  dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping; dirtTex.repeat.set(8, 5);
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: .95 });

  const courtTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c99357'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      ctx.fillStyle = y % 16 ? '#be864b' : '#d29c60'; ctx.fillRect(0, y, s, 7);
    }
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, s - 28, s - 28);
    ctx.beginPath(); ctx.moveTo(14, s / 2); ctx.lineTo(s - 14, s / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 28, 0, pi * 2); ctx.stroke();
    ctx.strokeRect(s / 2 - 30, 14, 60, 48); ctx.strokeRect(s / 2 - 30, s - 62, 60, 48);
  });
  const courtMat = new THREE.MeshStandardMaterial({ map: courtTex, roughness: .38 });

  const winTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#334d5a'; ctx.fillRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#4f6e7c'); g.addColorStop(.55, '#2b434f'); g.addColorStop(1, '#ffe4a6');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#e7eaeb';
    for (let x = 0; x <= s; x += 64) ctx.fillRect(x - 3, 0, 6, s);
    for (let y = 0; y <= s; y += 64) ctx.fillRect(0, y - 3, s, 6);
  });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const schoolWinMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffcf82, emissiveIntensity: .26, roughness: .22, metalness: .25 });

  const netTex = canvasTexture(128, (ctx, s) => {
    ctx.strokeStyle = '#4e774c'; ctx.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s);
      ctx.moveTo(i, s); ctx.lineTo(i + s, 0); ctx.stroke();
    }
  });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(6, 2);
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, alphaTest: .28, side: THREE.DoubleSide, roughness: .75 });

  const kawaraTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#29313a'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) { ctx.fillStyle = '#3c4652'; ctx.fillRect(x + 2, 0, 10, s); }
    for (let y = 0; y < s; y += 32) { ctx.fillStyle = '#181e24'; ctx.fillRect(0, y, s, 2); }
  });
  kawaraTex.wrapS = kawaraTex.wrapT = THREE.RepeatWrapping; kawaraTex.repeat.set(4, 2);
  const kawaraMat = new THREE.MeshStandardMaterial({ map: kawaraTex, roughness: .58, metalness: .15 });

  const shojiTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ffe2a6'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#362315';
    for (let i = 0; i <= 6; i++) ctx.fillRect(i * (s / 6) - 2, 0, 4, s);
    for (let j = 0; j <= 8; j++) ctx.fillRect(0, j * (s / 8) - 2, s, 4);
  });
  const shojiMat = new THREE.MeshStandardMaterial({ map: shojiTex, emissive: 0xffb14d, emissiveMap: shojiTex, emissiveIntensity: .68, roughness: .65 });

  const waterTex = canvasTexture(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#1f6473'); g.addColorStop(.5, '#3aa2b2'); g.addColorStop(1, '#1f6473');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 3 ? '#ffffff48' : '#7ae2ea38';
      ctx.fillRect(random() * s, random() * s, 3 + random() * 6, 14 + random() * 28);
    }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(1, 10);
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, emissive: 0x164a56, emissiveIntensity: .35, roughness: .16, metalness: .18, transparent: true, opacity: .88 });
  const foamMat = new THREE.MeshStandardMaterial({ map: waterTex, color: 0xe6f8fc, emissive: 0x72c2d1, emissiveIntensity: .38, roughness: .22, transparent: true, opacity: .90 });

  const solid = new THREE.MeshStandardMaterial({ roughness: .84 });
  const slate = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: .65, metalness: .2 });
  const concrete = materials.concrete;
  const cedar = new THREE.MeshStandardMaterial({ color: 0x6f492c, roughness: .78 });
  const warmWood = materials.wood.clone(); warmWood.color.set(0xaa7f55);
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: .62, metalness: .5 });
  const chalkMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: .9 });
  const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xf5a9c0, emissive: 0x4b1d2b, emissiveIntensity: .14, roughness: .85 });
  const deciduousTex = (hue1, hue2, leafCol1, leafCol2) => canvasTexture(256, (ctx, s) => {
    ctx.strokeStyle = '#3b281c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(s / 2, s * .95); ctx.lineTo(s / 2, s * .35);
    ctx.moveTo(s / 2, s * .58); ctx.lineTo(s * .24, s * .32);
    ctx.moveTo(s / 2, s * .52); ctx.lineTo(s * .76, s * .28); ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const a = random() * pi * 2, r = Math.sqrt(random()) * s * .36;
      const x = s / 2 + Math.cos(a) * r * 1.15, y = s * .40 + Math.sin(a) * r * .85;
      ctx.fillStyle = i % 3 ? leafCol1 : leafCol2;
      ctx.beginPath(); ctx.ellipse(x, y, 4 + random() * 6, 3 + random() * 5, a, 0, pi * 2); ctx.fill();
    }
  });
  const sakuraLeafMat = materials.blossom;
  const greenLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex(0, 0, '#446539', '#61824a'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x101c10, emissiveIntensity: .12 });
  const shoeRackTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#755033'; ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      const x = c * (s / 6) + 4, y = r * (s / 6) + 4, cw = s / 6 - 8, ch = s / 6 - 8;
      ctx.fillStyle = '#332114'; ctx.fillRect(x, y, cw, ch);
      if ((r + c) % 3 !== 0) {
        ctx.fillStyle = (r + c) % 2 ? '#eef0f5' : '#4a7ab0';
        ctx.fillRect(x + 4, y + ch - 11, cw * .38, 9);
        ctx.fillRect(x + cw * .54, y + ch - 11, cw * .38, 9);
      }
    }
  });
  const shoeRackMat = new THREE.MeshStandardMaterial({ map: shoeRackTex, roughness: .76 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x628043, roughness: .76 });
  const mossyMat = materials.rock.clone(); mossyMat.color.set(0x636b5c);

  const naturalTree = (p, x, y, z, mat, s = 1) => {
    const g = frame(p, x, y, z); g.scale.setScalar(s);
    piece(g, cyl, materials.bark, 0, 1.4, 0, .20, 2.8, .20);
    for (let i = 0; i < 4; i++) {
      const card = piece(g, plane, mat, 0, 3.6 + (i % 2) * .3, 0, 5.4, 5.4, 1);
      card.rotation.y = i * pi / 4;
    }
  };

  // ── 1. HUGE STILLWATER HIGH SCHOOL + GOLDEN SANDY BEACH + CLEAN ROAD-TO-SCHOOL WALKWAY ──
  const hs = HIGH_SCHOOL;
  // Golden-Yellow Sandy Beach Cove across the full school waterfront (s = 0.6..20.4, zero houses!)
  {
    const sandTex = canvasTexture(256, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#c89e3c'); g.addColorStop(.18, '#e6c360'); g.addColorStop(1, '#f2d579');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? 'rgba(255,244,195,0.16)' : 'rgba(170,128,42,0.10)';
        ctx.fillRect(0, y, s, 2);
      }
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = i % 3 ? 'rgba(255,246,204,0.22)' : 'rgba(165,124,42,0.18)';
        ctx.fillRect(random() * s, random() * s, 1.5, 1.5);
      }
    });
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping; sandTex.repeat.set(16, 4);
    const sandMat = new THREE.MeshStandardMaterial({
      map: sandTex, color: 0xf4d87c, emissive: 0x3b2c0d, emissiveIntensity: .14, roughness: .90,
    });
    const aSegs = 68, sSegs = 18, pos = [], uv = [], idx = [];
    for (let j = 0; j <= sSegs; j++) {
      const sv = .4 + (j / sSegs) * 26.6;
      for (let i = 0; i <= aSegs; i++) {
        const av = hs.beachBay.a0 + (hs.beachBay.a1 - hs.beachBay.a0) * (i / aSegs);
        let pt = shorePoint(av, sv);
        const [lu, lv] = hs.local(pt.x, pt.z);
        if (Math.abs(lu) < 51 && lv < 20.6) {
          pt = hs.world(lu, 20.6);
        }
        const [fu, fv] = hs.local(pt.x, pt.z);
        const underDeckOrRamp = Math.abs(fu) < 7.2 && fv >= 19.5 && fv <= 36.2;
        pos.push(pt.x, heightAt(pt.x, pt.z) + (underDeckOrRamp ? -.35 : .055), pt.z);
        uv.push(i / aSegs, j / sSegs);
      }
    }
    for (let j = 0; j < sSegs; j++) for (let i = 0; i < aSegs; i++) {
      const a = j * (aSegs + 1) + i, b = a + 1, c = a + aSegs + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const sandGeo = new THREE.BufferGeometry();
    sandGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sandGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sandGeo.setIndex(idx); sandGeo.computeVertexNormals();
    const beachMesh = new THREE.Mesh(sandGeo, sandMat);
    beachMesh.name = 'high-school-golden-sand-beach'; beachMesh.receiveShadow = true; beachMesh.castShadow = false;
    root.add(beachMesh);
  }
  const schoolDrive = ribbon([hs.entryPath[0], hs.entryPath[1], hs.entryPath[2]], 12.0, materials.stone, .085);
  schoolDrive.name = 'high-school-park-promenade';
  for (const [idx, wk] of (hs.roadWalkways || []).entries()) {
    const curb = ribbon(wk, 4.5, materials.concrete, .055);
    curb.name = `high-school-walkway-curb-${idx}`;
    const path = ribbon(wk, 3.8, materials.stone, .082);
    path.name = `high-school-road-walkway-${idx}`;
  }
  {
    const wkGroup = frame(root); wkGroup.name = 'high-school-walkway-bollards';
    for (const wk of (hs.roadWalkways || []).slice(0, 2)) {
      for (let i = 1; i < wk.length - 1; i++) {
        const a = wk[i - 1], b = wk[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
        const bx = b.x - (dz / len) * 2.15, bz = b.z + (dx / len) * 2.15, by = heightAt(bx, bz);
        block(wkGroup, materials.stone, bx, by + .28, bz, .26, .58, .26);
        block(wkGroup, shojiMat, bx, by + .62, bz, .20, .18, .20);
      }
    }
    // Beach overlook deck & benches at end of central sand boardwalk spur
    const endP = hs.roadWalkways[2][1], ey = heightAt(endP.x, endP.z);
    const dk = frame(wkGroup, endP.x, ey, endP.z, hs.yaw);
    block(dk, materials.stone, 0, .14, 0, 9.6, .24, 4.2);
    block(dk, warmWood, 0, .28, 0, 9.0, .08, 3.6);
    for (const bx of [-2.8, 2.8]) {
      block(dk, warmWood, bx, .64, -1.1, 2.2, .10, .62);
      block(dk, darkIron, bx - .8, .44, -1.1, .12, .42, .52);
      block(dk, darkIron, bx + .8, .44, -1.1, .12, .42, .52);
      block(dk, materials.stone, bx * 1.4, .44, 1.4, .28, .56, .28);
      block(dk, shojiMat, bx * 1.4, .78, 1.4, .22, .18, .22);
    }
    batch(wkGroup);
  }
  const schoolStairs = frame(root);
  schoolStairs.name = 'stillwater-high-school-stairs';
  stairMesh(schoolStairs, hs.steps.a, hs.steps.b, hs.steps.width, hs.steps.steps, materials.stone, materials.paving, concrete);
  for (const wk of hs.upperWalks) {
    ribbon(wk, 3.6, materials.paving, .05).name = 'school-perimeter-walkway';
  }
  const schoolGroup = frame(root, hs.x, hs.level, hs.z, hs.yaw);
  schoolGroup.name = 'stillwater-high-school';
  // Ceremonial compact granite cheek walls flanking recessed 4.8m entrance staircase (well behind coastal walkway!)
  for (const sx of [-6.45, 6.45]) {
    const dyS = hs.steps.b.y - hs.steps.a.y, runS = 4.8, angS = Math.atan2(dyS, runS);
    const cheek = block(schoolGroup, materials.stone, sx, -dyS / 2 - .25, 22.9, .85, dyS + .8, runS + .4, 0xd4cec2);
    cheek.rotation.x = angS;
    const cap = block(schoolGroup, materials.stone, sx, -dyS / 2 + .22, 22.9, 1.02, .14, runS + .6, 0xeae4d8);
    cap.rotation.x = angS;
  }
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d959b, metalness: .65, roughness: .42 });
  const greenSign = (px, py, pz, yaw, lines, w = 4.6, h = 2.2) => {
    const sg = frame(root, px, py, pz, yaw);
    for (const sx of [-w * .36, w * .36]) piece(sg, cyl, steelMat, sx, 1.92, 0, .11, 4.96, .11);
    const tex = greenDirTex(lines);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, roughness: .42, emissive: 0xffffff, emissiveIntensity: .28 });
    block(sg, steelMat, 0, 3.8, -.06, w + .18, h + .18, .10);
    piece(sg, plane, mat, 0, 3.8, .01, w, h, 1);
    piece(sg, plane, mat, 0, 3.8, -.13, w, h, 1).rotation.y = pi;
  };
  {
    const wb = shorePoint(-1.535, 42), eb = shorePoint(-0.985, 34);
    greenSign(wb.x, heightAt(wb.x, wb.z), wb.z, .25, ['↗ BYPASS TO UPPER RD', '↑ STILLWATER HIGH SCHOOL', '→ EAST TOWN · WATERFRONT']);
    greenSign(eb.x, heightAt(eb.x, eb.z), eb.z, -.25, ['↖ BYPASS TO UPPER RD', '↑ STILLWATER HIGH SCHOOL', '→ PINE SHRINE · CASTLE']);
    const ep = shorePoint(0.372, 159.0);
    greenSign(ep.x, heightAt(ep.x, ep.z), ep.z, .38, ['↗ KIRI HIGHLANDS (霧高原)', '↗ KIRI RAILWAY STATION · PADDIES', '← HIGHMERE CASTLE · TOWN'], 5.4, 2.5);
  }

  // Grand South Main Gatehouse & Brick Guard Booth + Gate Pillars (v = 20.5)
  for (const gx of [-7.0, 7.0]) {
    block(schoolGroup, concrete, gx, 1.55, 20.5, 1.25, 3.1, 1.25, 0x9c8974);
    block(schoolGroup, shojiMat, gx, 3.25, 20.5, .75, .45, .75);
  }
  block(schoolGroup, schoolWallMat, 10.2, 1.45, 20.4, 3.4, 2.9, 2.8);
  block(schoolGroup, schoolWinMat, 8.48, 1.75, 20.4, .08, 1.2, 1.6);
  block(schoolGroup, concrete, 10.2, 3.0, 20.4, 3.9, .24, 3.3);
  const gateSign = new THREE.MeshStandardMaterial({ map: signTexture('STILLWATER HIGH', 'PUBLIC SCHOOL', '#1d2d2c', '#f4e3be', 3.4), roughness: .72 });
  const gsMesh = piece(schoolGroup, plane, gateSign, -7.0, 1.55, 21.2, 2.1, .64, 1);
  gsMesh.name = 'school-gate-plaque';

  // Continuous Compound Boundary Wall (brick plinth + iron security pickets + lighted piers every 6.5m!)
  const wallSeg = (x0, z0, x1, z1, openFn = null) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 6.5));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
      const mx = x0 + (x1 - x0) * tm, mz = z0 + (z1 - z0) * tm;
      if (openFn && openFn(mx, mz)) continue;
      const segL = len / n, yaw = Math.atan2(x1 - x0, z1 - z0);
      const wg = frame(schoolGroup, mx, 0, mz, yaw);
      if (z0 === z1 && Math.abs(mx) > 12) {
        for (let k = -2; k <= 2; k++) {
          const h = 1.18 + .36 * Math.sin(i * 4 + k);
          piece(wg, plane, k === 0 ? materials.flowers : materials.shrub, Math.sign(mz) * .54, h * .44, k * 1.16, 1.93, h).rotation.y = pi / 2 + k * .18;
        }
      }
      block(wg, concrete, 0, .50, 0, .42, 1.0, segL, 0x8e7c6a);
      for (const ry of [1.18, 2.08]) block(wg, darkIron, 0, ry, 0, .14, .08, segL);
      for (let pz = -segL / 2 + .3; pz < segL / 2; pz += .42) block(wg, darkIron, 0, 1.62, pz, .05, .96, .05);
      block(wg, concrete, 0, 1.18, -segL / 2, .64, 2.36, .64, 0x9c8974);
      if (i % 2 === 0) block(wg, shojiMat, 0, 2.52, -segL / 2, .38, .34, .38);
    }
  };
  wallSeg(-47.5, -21.0, -47.5, 20.5);
  wallSeg(50.5, -21.0, 50.5, 20.5);
  wallSeg(-47.5, -21.0, 50.5, -21.0, mx => Math.abs(mx + 45.5) < 2.2 || Math.abs(mx - 49.0) < 2.2);
  wallSeg(-47.5, 20.5, 50.5, 20.5, mx => Math.abs(mx) < 7.2 || Math.abs(mx + 45.5) < 2.2 || Math.abs(mx - 49.0) < 2.2);

  // Huge Campus Apron (102m x 46m) + Expanded Baseball Diamond & Running Track
  block(schoolGroup, concrete, 1.5, -.72, -1.5, 102.0, 1.6, 46.0);
  block(schoolGroup, dirtMat, -1.0, .09, 9.2, 46.0, .06, 17.5);
  for (const [bx, bz] of [[-17.5, 15.6], [-8.5, 15.6], [-8.5, 6.6], [-17.5, 6.6]]) {
    block(schoolGroup, chalkMat, bx, .15, bz, .6, .04, .6);
  }
  rod(schoolGroup, [-17.5, .14, 15.6], [-8.5, .14, 15.6], .09, chalkMat);
  rod(schoolGroup, [-17.5, .14, 15.6], [-17.5, .14, 6.6], .09, chalkMat);
  rod(schoolGroup, [-8.5, .14, 15.6], [-8.5, .14, 6.6], .09, chalkMat);
  rod(schoolGroup, [-17.5, .14, 6.6], [-8.5, .14, 6.6], .09, chalkMat);
  block(schoolGroup, chalkMat, -13.0, .15, 11.1, 1.6, .04, 1.6);

  // Backstop net corner + Floodlights
  const f1 = piece(schoolGroup, plane, netMat, -21.5, 1.95, 10.0, 14.0, 3.8, 1); f1.rotation.y = pi / 2;
  const f2 = piece(schoolGroup, plane, netMat, -15.5, 1.95, 17.2, 12.2, 3.8, 1);
  for (const [px, pz] of [[-21.5, 3.0], [-21.5, 10.0], [-21.5, 17.2], [-15.5, 17.2], [-9.4, 17.2]]) {
    piece(schoolGroup, cyl, darkIron, px, 2.0, pz, .08, 4.0, .08);
  }
  for (const [fx, fz] of [[-21.5, 16.6], [22.0, 16.6]]) {
    piece(schoolGroup, cyl, darkIron, fx, 6.0, fz, .16, 12.0, .16);
    block(schoolGroup, darkIron, fx, 11.9, fz, 2.0, .75, .4);
    block(schoolGroup, shojiMat, fx, 11.9, fz - .22, 1.6, .52, .08);
  }

  // Huge 4-Story Main Academic Building (52m wide: u=-28..+24, v=-22..-5, 17.6m tall!) + Clock Tower Pavilion
  block(schoolGroup, schoolWallMat, -24.0, 8.8, -13.5, .45, 17.6, 17.4);
  block(schoolGroup, schoolWallMat, 24.0, 8.8, -13.5, .45, 17.6, 17.4);
  block(schoolGroup, schoolWallMat, -2.0, 8.8, -22.0, 52.4, 17.6, .45);
  block(schoolGroup, schoolWallMat, -14.65, 8.8, -5.0, 18.7, 17.6, .45);
  block(schoolGroup, schoolWallMat, 14.65, 8.8, -5.0, 18.7, 17.6, .45);
  block(schoolGroup, schoolWallMat, 0, 11.1, -5.0, 10.8, 13.0, .45);
  for (const fy of [2.1, 6.1, 10.4, 14.8]) {
    block(schoolGroup, schoolWinMat, -15.0, fy, -4.74, 16.5, 2.1, .08);
    block(schoolGroup, schoolWinMat, 15.0, fy, -4.74, 16.5, 2.1, .08);
    block(schoolGroup, schoolWinMat, -2.0, fy, -22.25, 48.0, 2.1, .08);
  }
  for (const fy of [6.1, 10.4, 14.8]) block(schoolGroup, schoolWinMat, 0, fy, -4.74, 11.0, 2.1, .08);
  for (let px = -24; px <= 24; px += 8) block(schoolGroup, concrete, px, 8.8, -4.7, .55, 17.6, .55);
  block(schoolGroup, concrete, -2.0, 17.65, -13.5, 53.4, .45, 18.4);
  block(schoolGroup, concrete, 0, 4.4, -13.5, 47.6, .24, 16.8);
  // Central Clock Tower & Gabled Rooftop Pavilion
  block(schoolGroup, schoolWallMat, 0, 19.8, -11.5, 8.6, 4.4, 7.6);
  piece(schoolGroup, cyl, chalkMat, 0, 20.1, -7.62, 1.35, .12, 1.35).rotation.x = pi / 2;
  block(schoolGroup, darkIron, 0, 20.1, -7.54, .12, .9, .06);
  block(schoolGroup, darkIron, .35, 20.1, -7.54, .7, .10, .06);
  block(schoolGroup, kawaraMat, 0, 22.3, -11.5, 9.4, .65, 8.4);

  // Huge 3-Story West Science & Library Wing (u=-42..-24.4, v=-22..+12, 17.6m x 34m x 13.4m tall!)
  block(schoolGroup, schoolWallMat, -42.0, 6.7, -5.0, .45, 13.4, 34.4);
  block(schoolGroup, schoolWallMat, -33.2, 6.7, -22.0, 18.0, 13.4, .45);
  block(schoolGroup, schoolWallMat, -33.2, 6.7, 12.0, 18.0, 13.4, .45);
  block(schoolGroup, schoolWallMat, -24.4, 6.7, 3.5, .45, 13.4, 17.4);
  block(schoolGroup, concrete, -33.2, 13.45, -5.0, 18.8, .4, 35.2);
  for (const fy of [2.1, 6.1, 10.4]) {
    block(schoolGroup, schoolWinMat, -42.26, fy, -5.0, .08, 2.1, 30.0);
    block(schoolGroup, schoolWinMat, -24.16, fy, 3.5, .08, 2.1, 13.5);
    block(schoolGroup, schoolWinMat, -33.2, fy, 12.26, 13.5, 2.1, .08);
  }
  for (let pz = -18; pz <= 10; pz += 7) block(schoolGroup, concrete, -42.2, 6.7, pz, .55, 13.4, .55);

  // Grand Projecting Entrance Hall (Genkan: u=-7.5..+7.5, v=-5..+0.5) + Japanese Shoe Racks (Getabako)!
  block(schoolGroup, schoolWallMat, -7.5, 2.3, -2.25, .4, 4.6, 5.8);
  block(schoolGroup, schoolWallMat, 7.5, 2.3, -2.25, .4, 4.6, 5.8);
  block(schoolGroup, schoolWallMat, -4.9, 2.3, .5, 5.2, 4.6, .4);
  block(schoolGroup, schoolWallMat, 4.9, 2.3, .5, 5.2, 4.6, .4);
  block(schoolGroup, schoolWallMat, 0, 3.9, .5, 4.8, 1.4, .4);
  block(schoolGroup, concrete, 0, 4.75, -2.0, 16.2, .35, 6.8);
  block(schoolGroup, concrete, 0, .09, -2.2, 14.8, .12, 5.4, 0xcac3b3);
  const hsSign = new THREE.MeshStandardMaterial({ map: signTexture('STILLWATER HIGH SCHOOL', 'MAIN ENTRANCE HALL', '#1f3633', '#f6e7c2', 5.0), roughness: .72 });
  piece(schoolGroup, plane, hsSign, 0, 4.15, .74, 5.6, 1.1, 1);
  for (const sx of [-5.6, 5.6]) {
    block(schoolGroup, warmWood, sx, .85, -2.2, 2.5, 1.65, 3.3);
    const face = piece(schoolGroup, plane, shoeRackMat, sx + (sx < 0 ? 1.27 : -1.27), .85, -2.2, 3.2, 1.55, 1);
    face.rotation.y = sx < 0 ? pi / 2 : -pi / 2;
  }
  block(schoolGroup, shojiMat, 0, 4.3, -2.2, 2.8, .12, 3.2);

  // 46m Sunlit Interior Corridor + 3 Large Furnished Classrooms
  const whiteCeilMat = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: .85 });
  block(schoolGroup, warmWood, 0, .10, -13.5, 47.4, .12, 16.8, 0xb88f60);
  block(schoolGroup, whiteCeilMat, 0, 4.28, -13.5, 47.4, .08, 16.8);
  block(schoolGroup, whiteCeilMat, 0, 4.28, -2.2, 14.8, .08, 5.4);
  block(schoolGroup, schoolWallMat, -20.9, 2.2, -10.2, 6.2, 4.4, .32);
  block(schoolGroup, schoolWallMat, -8.0, 2.2, -10.2, 12.6, 4.4, .32);
  block(schoolGroup, schoolWallMat, 8.0, 2.2, -10.2, 12.6, 4.4, .32);
  block(schoolGroup, schoolWallMat, 20.9, 2.2, -10.2, 6.2, 4.4, .32);
  for (const du of [-16, 0, 16]) block(schoolGroup, schoolWallMat, du, 3.65, -10.2, 3.6, 1.5, .32);
  block(schoolGroup, schoolWallMat, -8.0, 2.2, -16.1, .32, 4.4, 11.6);
  block(schoolGroup, schoolWallMat, 8.0, 2.2, -16.1, .32, 4.4, 11.6);
  for (let lu = -20; lu <= 20; lu += 8) block(schoolGroup, shojiMat, lu, 4.22, -7.6, 3.4, .06, .55);
  for (let lu = -21; lu <= -13; lu += 1.0) block(schoolGroup, slate, lu, .95, -5.6, .85, 1.85, .5, 0x7b8c94);
  for (let lu = 13; lu <= 21; lu += 1.0) block(schoolGroup, slate, lu, .95, -5.6, .85, 1.85, .5, 0x7b8c94);
  for (const cu of [-16, 0, 16]) {
    block(schoolGroup, warmWood, cu, 1.95, -21.82, 6.5, 1.72, .08);
    block(schoolGroup, solid, cu, 1.95, -21.74, 6.2, 1.5, .10, 0x224833);
    block(schoolGroup, warmWood, cu, .55, -19.8, 1.8, .9, .8);
    for (const du of [-3.6, 3.6]) for (const dv of [-17.4, -15.8, -14.2]) {
      block(schoolGroup, warmWood, cu + du, .72, dv, 1.8, .07, .62);
      block(schoolGroup, darkIron, cu + du, .36, dv, 1.6, .7, .52);
    }
    block(schoolGroup, shojiMat, cu, 4.18, -16.0, 3.8, .08, 1.2);
  }

  // 3F Walkable Rooftop Terrace Wing behind building (v=-28.5..-22.2, y=+13.4)
  const rY = 13.4;
  block(schoolGroup, concrete, 2.4, rY - .22, -25.35, 49.0, .44, 6.6);
  block(schoolGroup, schoolWallMat, 2.4, rY / 2 - .2, -25.35, 48.2, rY, 6.0);
  for (let wu = -18; wu <= 18; wu += 6) block(schoolGroup, schoolWinMat, wu, rY - 2.4, -28.38, 4.2, 1.5, .08);
  block(schoolGroup, concrete, -22.0, rY + .65, -25.35, .28, 1.3, 6.4);
  block(schoolGroup, concrete, 2.4, rY + .65, -28.4, 48.8, 1.3, .28);
  block(schoolGroup, concrete, 26.7, rY + .65, -25.35, .28, 1.3, 6.4);
  block(schoolGroup, concrete, -.5, rY + .65, -22.3, 43.0, 1.3, .28);
  block(schoolGroup, schoolWallMat, 6.0, rY + 1.4, -25.6, 5.0, 2.8, 2.6);
  block(schoolGroup, slate, 6.0, rY + 2.9, -25.6, 5.4, .24, 2.9);
  for (const tx of [-13.0, -11.0]) {
    block(schoolGroup, concrete, tx, rY + .4, -25.5, 1.5, .8, 2.4);
    block(schoolGroup, solid, tx, rY + 1.6, -25.5, 1.55, 1.7, 2.3, 0xd4ba8a);
  }
  stairMesh(schoolStairs, hs.stair.a, hs.stair.b, hs.stair.width, hs.stair.steps, concrete, concrete, darkIron);
  // Illuminated Upper-to-Lower Campus Pedestrian Stairways (linking TERRACE_ROADS[1] above -> School -> park below!)
  for (const fl of hs.upperFlights) {
    stairMesh(schoolStairs, fl.a, fl.b, fl.width, fl.steps, concrete, concrete, darkIron);
  }
  batch(schoolStairs);

  // Huge Expanded Basketball Gymnasium (u=+28.5..+47.5, v=-18..+10, 19m x 28m x 9.2m tall!) + 2F Skybridge
  block(schoolGroup, courtMat, 38.0, .10, -4.0, 18.6, .08, 27.6);
  block(schoolGroup, schoolWallMat, 47.5, 4.6, -4.0, .45, 9.2, 28.4);
  block(schoolGroup, schoolWallMat, 38.0, 4.6, -18.0, 19.4, 9.2, .45);
  block(schoolGroup, schoolWallMat, 38.0, 4.6, 10.0, 19.4, 9.2, .45);
  block(schoolGroup, schoolWallMat, 28.5, 4.6, -10.2, .45, 9.2, 15.6);
  block(schoolGroup, schoolWallMat, 28.5, 4.6, 5.9, .45, 9.2, 8.2);
  block(schoolGroup, schoolWallMat, 28.5, 6.7, -.3, .45, 5.0, 4.6);
  // 2F Covered Skybridge connecting Main Building to Gymnasium
  block(schoolGroup, schoolWallMat, 26.2, 6.8, -11.5, 4.6, 3.6, 3.4);
  block(schoolGroup, schoolWinMat, 26.2, 6.9, -9.75, 3.8, 1.8, .08);
  for (const gx of [28.25, 47.75]) block(schoolGroup, schoolWinMat, gx, 7.2, -4.0, .08, 1.8, 23.0);
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 9.8, 0, pi, false);
  archShape.absarc(0, 0, 9.45, pi, 0, true);
  const vaultGeo = new THREE.ExtrudeGeometry(archShape, { depth: 29.0, bevelEnabled: false, curveSegments: 18 });
  vaultGeo.translate(0, 0, -14.5);
  const vault = new THREE.Mesh(vaultGeo, kawaraMat);
  vault.position.set(38.0, 9.1, -4.0);
  vault.scale.set(1.03, .44, 1);
  schoolGroup.add(vault);
  const gableFill = new THREE.Shape();
  gableFill.absarc(0, 0, 9.5, 0, pi, false);
  gableFill.closePath();
  const gableCap = new THREE.ExtrudeGeometry(gableFill, { depth: .42, bevelEnabled: false, curveSegments: 18 });
  gableCap.translate(0, 0, -.21);
  for (const gz of [-18.0, 10.0]) {
    const cap = new THREE.Mesh(gableCap, schoolWallMat);
    cap.position.set(38.0, 9.1, gz);
    cap.scale.set(1.0, .44, 1);
    schoolGroup.add(cap);
  }
  for (const hz of [-16.6, 8.6]) {
    const dir = hz < 0 ? 1 : -1;
    piece(schoolGroup, cyl, darkIron, 38.0, 1.9, hz, .12, 3.8, .12);
    block(schoolGroup, chalkMat, 38.0, 3.45, hz + dir * .48, 1.8, 1.1, .08);
    piece(schoolGroup, new THREE.TorusGeometry(.28, .038, 6, 14), solid, 38.0, 3.1, hz + dir * .9, 1, 1, 1, 0xc84c28).rotation.x = pi / 2;
  }
  for (const [cx, cz, m, s] of [[-26, 18.2, greenLeafMat, 1.1], [26, 18.2, greenLeafMat, 1.1], [-44, 17, sakuraLeafMat, 1.15], [46, 16, greenLeafMat, 1.15]]) {
    naturalTree(schoolGroup, cx, 0, cz, m, s);
  }
  batch(schoolGroup);

  // ── 2. MONUMENTAL DEEP CENTRAL GORGE WATERFALL, 3 TIERED ROAD BRIDGES, STAIRWAYS & SAKURA VILLA (copilot-image-1bc989.png!) ──
  const eastGroup = frame(root);
  eastGroup.name = 'east-stream-and-sakura-house';
  const esPts = EAST_STREAM.points;

  // Subdivide steep gorge cascade smoothly so the roaring waterfall pours continuously down the sheer canyon!
  const subPts = [];
  for (let i = 0; i < esPts.length; i++) {
    const p = esPts[i];
    if (i > 0) {
      const a = esPts[i - 1], dy = a.y - p.y;
      if (dy > 1.2) {
        const segs = Math.min(8, Math.ceil(dy / 2.2));
        for (let k = 1; k < segs; k++) {
          const t = k / segs;
          subPts.push({ x: a.x + (p.x - a.x) * t, z: a.z + (p.z - a.z) * t, y: a.y - dy * t, s: a.s + (p.s - a.s) * t });
        }
      }
    }
    subPts.push(p);
  }
  const esPos = [], esUV = [], esIdx = [], esTint = [];
  let esAlong = 0;
  for (let i = 0; i < subPts.length; i++) {
    const p = subPts[i], a = subPts[Math.max(0, i - 1)], b = subPts[Math.min(subPts.length - 1, i + 1)];
    const d = distance(a, b) || 1, nx = (b.z - a.z) / d, nz = (a.x - b.x) / d;
    const width = p.s <= 14 ? 2.4 : (p.s <= 166 && p.s >= 22) ? 7.6 : 4.2;
    if (i) esAlong += Math.hypot(distance(p, a), p.y - a.y);
    const fall = THREE.MathUtils.smoothstep((a.y - b.y) / d, .16, .7);
    for (let j = 0; j <= 16; j++) {
      const side = j / 8 - 1, edge = 1 - .83 * side ** 4;
      const flow = (.65 + .24 * Math.sin(j * 7.1 + p.s * .09) + .11 * Math.cos(j * 3.7)) * fall;
      const lift = Math.sin(j * 4.73 + p.s) * (.035 + flow * .24) * edge;
      esPos.push(p.x + nx * width * side, p.y + lift, p.z + nz * width * side);
      esUV.push(j / 16, esAlong / 7);
      esTint.push(edge * (.13 + flow), edge * (.44 + flow * .75), edge * (.47 + flow * .72));
      if (i && j) {
        const k = i * 17 + j;
        esIdx.push(k - 18, k - 17, k - 1, k - 17, k, k - 1);
      }
    }
  }
  const esGeo = new THREE.BufferGeometry();
  esGeo.setAttribute('position', new THREE.Float32BufferAttribute(esPos, 3));
  esGeo.setAttribute('uv', new THREE.Float32BufferAttribute(esUV, 2));
  esGeo.setAttribute('color', new THREE.Float32BufferAttribute(esTint, 3));
  esGeo.setIndex(esIdx); esGeo.computeVertexNormals();
  const fallStreakTex = canvasTexture(512, (ctx, s) => {
    const rand = randomGenerator(791);
    ctx.fillStyle = '#779598'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * s, y = rand() * s, h = 3 + rand() ** 3 * 151;
      ctx.strokeStyle = i % 4 ? '#ebfffd54' : '#1c515546';
      ctx.lineWidth = .5 + rand() * 3;
      for (const top of [y, y - s]) {
        ctx.beginPath(); ctx.moveTo(x, top);
        ctx.quadraticCurveTo(x + 3, top + h / 2, x - 1, top + h); ctx.stroke();
      }
    }
  });
  fallStreakTex.wrapS = fallStreakTex.wrapT = THREE.RepeatWrapping; fallStreakTex.repeat.set(2, 1);
  const esWaterMat = new THREE.MeshStandardMaterial({
    map: fallStreakTex, bumpMap: fallStreakTex, bumpScale: .055, emissiveMap: fallStreakTex, emissive: 0x426578, emissiveIntensity: .23,
    roughness: .24, metalness: .08, vertexColors: true, side: THREE.DoubleSide,
  });
  const wFlow = new THREE.Mesh(esGeo, esWaterMat);
  wFlow.name = 'east-stream-water'; wFlow.receiveShadow = true;
  eastGroup.add(wFlow);

  // Sheer Canyon Rock Cliffs lining the deep open central gorge (s=170..18)
  {
    const cragPos = [], cragUV = [];
    for (let x = 320; x < 525; x += TERRAIN_STEP) {
      for (let z = 120; z < 235; z += TERRAIN_STEP) {
        if (Math.abs(Math.atan2((z + 1) / .95, x + 1) - 0.41) > 0.036) continue;
        for (const tri of [[[x, z], [x, z + TERRAIN_STEP], [x + TERRAIN_STEP, z]], [[x + TERRAIN_STEP, z], [x, z + TERRAIN_STEP], [x + TERRAIN_STEP, z + TERRAIN_STEP]]]) {
          const pts = tri.map(([xx, zz]) => [xx, heightAt(xx, zz) + .04, zz]), ys = pts.map(q => q[1]);
          if (Math.max(...ys) - Math.min(...ys) < 1.05) continue;
          for (const q of pts) { cragPos.push(...q); cragUV.push((q[0] + q[2] * .7) / 4.2, q[1] / 4.2); }
        }
      }
    }
    if (cragPos.length) {
      const cragGeo = new THREE.BufferGeometry();
      cragGeo.setAttribute('position', new THREE.Float32BufferAttribute(cragPos, 3));
      cragGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cragUV, 2));
      cragGeo.computeVertexNormals();
      const cliff = materials.rock.clone(); cliff.color.set(0x4a5054); cliff.emissive.set(0x18222a); cliff.emissiveIntensity = .34;
      eastGroup.add(new THREE.Mesh(cragGeo, cliff));
    }
  }

  // Churning Plunge Pool Boulders & Mist + Glowing Warm Streetlamps & Bridges across the 3 Road Tiers!
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const mossCapMat = new THREE.MeshStandardMaterial({ color: 0x3b5f2a, roughness: .92 });
  const lanternGlow = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffae42, emissiveIntensity: 1.25, roughness: .35 });
  const gorgeLamp = (p, x, y, z, h = 4.2) => {
    piece(p, cyl, darkIron, x, y + h / 2, z, .09, h, .09);
    block(p, darkIron, x, y + h + .1, z, .46, .12, .46);
    block(p, lanternGlow, x, y + h + .32, z, .36, .46, .36);
    piece(p, new THREE.ConeGeometry(.38, .24, 4), darkIron, x, y + h + .62, z).rotation.y = pi / 4;
  };
  for (let s = 20; s <= 40; s += 3.5) {
    for (const da of [-.016, 0, .016]) {
      if (da === 0 && s > 24) continue;
      const bp = shorePoint(0.41 + da, s);
      piece(eastGroup, rockGeo, mossyMat, bp.x, heightAt(bp.x, bp.z) + .4, bp.z, 1.8, 1.3, 1.8).rotation.set(.2, s, .1);
    }
  }
  for (let i = 1; i < esPts.length - 1; i++) {
    const p = esPts[i], next = esPts[i + 1];
    if (p.s < 22) continue;
    const slope = Math.atan2(p.y - next.y, distance(p, next)), yaw = Math.atan2(next.x - p.x, next.z - p.z);
    const bank = frame(eastGroup, p.x, p.y, p.z, yaw);
    for (const side of [-1, 1]) {
      const x = (p.s > 166 ? 4 : 7) * side;
      piece(bank, rockGeo, mossyMat, x, -.34, 0, 1.83, 1.45, 2.46).rotation.set(slope, .27, .09);
      piece(bank, rockGeo, mossCapMat, x, .64, 0, 1.52, .52, 1.84).rotation.x = slope;
      for (let j = 0; j < 3; j++) piece(bank, plane, materials.shrub, x, 1.6, 0, 2.8, 1.75).rotation.y = j * pi / 3;
      piece(bank, plane, materials.foam, x * .75, .15, .33, 2.6, 3.6).rotation.x = slope - pi / 2;
    }
    if ([32, 90, 150, 136].includes(p.s)) {
      for (let j = -3; j <= 3; j++) {
        const z = 1.4 + Math.cos(j * 4) * .6;
        piece(bank, plane, materials.foam, j * 1.52, .21 - z * Math.tan(slope), z, 3.5, 4.3).rotation.x = slope - pi / 2;
      }
    }
  }

  // Three Grand Arched Concrete & Stone Road Bridges spanning high above the roaring gorge waterfall!
  const emitters = [];
  for (const gb of EAST_STREAM.gorgeBridges) {
    const bg = frame(eastGroup, gb.x, gb.y, gb.z, gb.yaw);
    const deckMat = concrete;
    const segs = 16, archDrop = gb.s === 32 ? 2.4 : 3.2;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const u0 = -1 + t0 * 2, u1 = -1 + t1 * 2;
      const z0 = u0 * (gb.len / 2), z1 = u1 * (gb.len / 2);
      const y0 = (gb.yL + (gb.yR - gb.yL) * t0 - gb.y) + gb.arch * (1 - u0 * u0);
      const y1 = (gb.yL + (gb.yR - gb.yL) * t1 - gb.y) + gb.arch * (1 - u1 * u1);
      const segLen = Math.hypot(z1 - z0, y1 - y0) + .08, pitch = -Math.atan2(y1 - y0, z1 - z0);
      // Roadway structural concrete deck + asphalt road surface + concrete sidewalks spanning cleanly across gorge
      const slab = block(bg, deckMat, 0, (y0 + y1) / 2 - .28, (z0 + z1) / 2, gb.width, .52, segLen);
      slab.rotation.x = pitch;
      const roadSlab = block(bg, materials.asphalt, 0, (y0 + y1) / 2 + .06, (z0 + z1) / 2, 8.6, .14, segLen);
      roadSlab.rotation.x = pitch;
      for (const side of [-1, 1]) {
        const curb = block(bg, concrete, side * 4.8, (y0 + y1) / 2 + .08, (z0 + z1) / 2, 1.0, .18, segLen);
        curb.rotation.x = pitch;
      }
      // Parabolic supporting concrete arch ribs spanning from cliff wall to cliff wall
      const a0 = y0 - gb.arch - archDrop * u0 * u0, a1 = y1 - gb.arch - archDrop * u1 * u1;
      const archSeg = Math.hypot(z1 - z0, a1 - a0) + .1, archPitch = -Math.atan2(a1 - a0, z1 - z0);
      for (const sx of [-gb.width / 2 + .65, gb.width / 2 - .65]) {
        const rib = block(bg, materials.stone, sx, (a0 + a1) / 2 - .45, (z0 + z1) / 2, .95, .85, archSeg);
        rib.rotation.x = archPitch;
      }
      // Illuminated wooden/iron pedestrian guardrails along BOTH outer bridge edges
      for (const side of [-1, 1]) {
        const rx = side * (gb.width / 2 - .16);
        if (i % 2 === 0) block(bg, cedar, rx, (y0 + y1) / 2 + .52, (z0 + z1) / 2, .16, 1.04, .16);
        const rail = block(bg, cedar, rx, (y0 + y1) / 2 + 1.0, (z0 + z1) / 2, .18, .12, segLen);
        rail.rotation.x = pitch;
        const midR = block(bg, darkIron, rx, (y0 + y1) / 2 + .55, (z0 + z1) / 2, .10, .08, segLen);
        midR.rotation.x = pitch;
      }
    }
    // Deeply anchored stone bridge abutment towers & wing walls sealing bridge ends into cliff rock (zero sky gap!)
    for (const [sz, yb] of [[-gb.len / 2 + 1.0, gb.yL - gb.y], [gb.len / 2 - 1.0, gb.yR - gb.y]]) {
      block(bg, materials.stone, 0, yb - 6.8, sz, gb.width + 1.4, 14.0, 3.8);
    }
    for (const sz of [-gb.len * .38, 0, gb.len * .38]) {
      const tb = (sz + gb.len / 2) / gb.len, ub = sz / (gb.len / 2);
      const yu = (gb.yL + (gb.yR - gb.yL) * tb - gb.y) + gb.arch * (1 - ub * ub);
      for (const side of [-1, 1]) gorgeLamp(bg, side * (gb.width / 2 - .35), yu, sz, 4.0);
    }
    emitters.push({ position: new THREE.Vector3(gb.x, gb.y + 4.8, gb.z), fixture: `gorge-bridge-${gb.s}`, color: 0xffb866, intensity: 110, distance: Infinity });
  }

  // Diagonal Illuminated Gorge Staircases & Clean Level Sidewalk Connectors across Lower -> Middle -> Upper Levels!
  for (const wk of EAST_STREAM.gorgeWalks || []) {
    ribbon(wk, 3.4, materials.stone, .05).name = 'gorge-stair-walkway';
  }
  for (const fl of [...EAST_STREAM.waterfall.flights, ...EAST_STREAM.gorgeFlights]) {
    stairMesh(eastGroup, fl.a, fl.b, fl.width, fl.steps, materials.stone, materials.stone, cedar);
    const dx = fl.b.x - fl.a.x, dz = fl.b.z - fl.a.z, d = Math.hypot(dx, dz) || 1;
    const nx = dz / d, nz = -dx / d;
    for (const p of [fl.a, fl.b]) {
      const lx = p.x + nx * 1.95, lz = p.z + nz * 1.95;
      const ly = Math.min(p.y, heightAt(lx, lz)) - .25;
      gorgeLamp(eastGroup, lx, ly, lz, 3.8 + (p.y - ly));
    }
  }
  // Cozy Wooden Garden Gazebo Pavilion on lower-right terrace (copilot-image-1bc989.png bottom-right!)
  {
    const gz = EAST_STREAM.gazebo, gg = frame(eastGroup, gz.x, gz.y, gz.z);
    piece(gg, cyl, materials.stone, 0, -.6, 0, gz.r + .4, 1.4, gz.r + .4);
    piece(gg, cyl, warmWood, 0, .12, 0, gz.r, .16, gz.r);
    for (let i = 0; i < 6; i++) {
      const a = i * pi / 3;
      piece(gg, cyl, cedar, Math.cos(a) * (gz.r - .35), 1.65, Math.sin(a) * (gz.r - .35), .12, 3.1, .12);
    }
    piece(gg, new THREE.ConeGeometry(gz.r + .9, 1.8, 6), kawaraMat, 0, 4.05, 0);
    block(gg, lanternGlow, 0, 2.85, 0, .42, .52, .42);
  }
  // Foreground Promenade Warm Overlook Streetlamp on solid bank pavement (never in water channel!)
  {
    const fgL = shorePoint(0.434, 13.5), fgY = heightAt(fgL.x, fgL.z);
    gorgeLamp(eastGroup, fgL.x, fgY, fgL.z, 4.2);
    emitters.push({ position: new THREE.Vector3(fgL.x, fgY + 4.4, fgL.z), fixture: 'gorge-promenade', color: 0xffb866, intensity: 100, distance: Infinity });
  }
  for (const [a, s, sc] of [[0.365, 22, 1.25], [0.368, 42, 1.15], [0.370, 68, 1.1], [0.448, 24, 1.25], [0.452, 44, 1.15]]) {
    const tp = shorePoint(a, s);
    naturalTree(eastGroup, tp.x, heightAt(tp.x, tp.z), tp.z, sakuraLeafMat, sc);
  }
  // Dense Pine Forest Backdrop crowning the waterfall crest (s=168..194)
  for (let i = 0; i < 38; i++) {
    const da = (i / 37 - .5) * .12, s = 170 + (i % 4) * 6;
    if (Math.abs(da) < .014) continue;
    const fp = shorePoint(0.410 + da, s), fy = heightAt(fp.x, fp.z), fh = 11 + (i % 4) * 2.5;
    piece(eastGroup, cyl, materials.bark, fp.x, fy + fh * .35, fp.z, .22, fh * .7, .22);
    for (let k = 0; k < 3; k++) {
      const c = piece(eastGroup, plane, greenLeafMat, fp.x, fy + fh * (.55 + k * .18), fp.z, 5.2 - k * .8, 5.2 - k * .8, 1);
      c.rotation.y = k * pi / 3 + i;
    }
  }

  // Arched Cedar & Stone Promenade Footbridge carrying non-road Marine Drive Promenade over East Stream mouth (s = 9)
  {
    const pb = EAST_STREAM.promBridge, pg = frame(eastGroup, pb.x, pb.y, pb.z, pb.yaw);
    for (let i = 0; i < 20; i++) {
      const u0 = -1 + i / 10, u1 = u0 + .10, z0 = u0 * (pb.len / 2), z1 = u1 * (pb.len / 2);
      const y0 = pb.arch * (1 - u0 * u0), y1 = pb.arch * (1 - u1 * u1);
      const deck = block(pg, warmWood, 0, (y0 + y1) / 2, (z0 + z1) / 2, pb.width, .20, Math.hypot(z1 - z0, y1 - y0) + .04);
      deck.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    }
    for (const s of [-1, 1]) {
      const rx = s * (pb.width / 2 - .14);
      for (let i = 0; i <= 8; i++) {
        const u = -1 + i / 4, z = u * (pb.len / 2), y = pb.arch * (1 - u * u);
        block(pg, cedar, rx, y + .55, z, .16, 1.1, .16);
        if (i < 8) {
          const uN = -1 + (i + 1) / 4, zN = uN * (pb.len / 2), yN = pb.arch * (1 - uN * uN);
          rod(pg, [rx, y + 1.02, z], [rx, yN + 1.02, zN], .065, cedar);
        }
      }
      block(pg, materials.stone, rx, -3.4, -pb.len / 2 + 1.2, 1.2, 6.8, 3.2);
      block(pg, materials.stone, rx, -3.4, pb.len / 2 - 1.2, 1.2, 6.8, 3.2);
    }
    for (const side of [-1, 1]) {
      block(pg, materials.stone, 0, -5.2, side * 4.4, 18.0, 5.8, 1.4);
    }
  }

  // Arched cedar footbridge (`eastStream.bridge` at s = 49) spanning lower gorge
  const eb = EAST_STREAM.bridge, bg = frame(eastGroup, eb.x, eb.y, eb.z, eb.yaw);
  for (let i = 0; i < 20; i++) {
    const u0 = -1 + i / 10, u1 = u0 + .10, z0 = u0 * (eb.len / 2), z1 = u1 * (eb.len / 2);
    const y0 = eb.arch * (1 - u0 * u0), y1 = eb.arch * (1 - u1 * u1);
    const deck = block(bg, warmWood, 0, (y0 + y1) / 2, (z0 + z1) / 2, eb.width, .18, Math.hypot(z1 - z0, y1 - y0) + .04);
    deck.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
  }
  for (const s of [-1, 1]) {
    const rx = s * (eb.width / 2 - .14);
    for (let i = 0; i <= 6; i++) {
      const u = -1 + i / 3, z = u * (eb.len / 2), y = eb.arch * (1 - u * u);
      block(bg, cedar, rx, y + .55, z, .14, 1.1, .14);
      if (i < 6) {
        const uN = -1 + (i + 1) / 3, zN = uN * (eb.len / 2), yN = eb.arch * (1 - uN * uN);
        rod(bg, [rx, y + 1.0, z], [rx, yN + 1.0, zN], .06, cedar);
      }
    }
    block(bg, materials.stone, rx, -4.5, -eb.len / 2 + .5, 1.0, 9.0, 1.8);
    block(bg, materials.stone, rx, -4.5, eb.len / 2 - .5, 1.0, 9.0, 1.8);
  }
  // Koi Pool near Sakura House & glowing Tōrō lanterns
  const kp = EAST_STREAM.pond;
  const pondL = frame(eastGroup, kp.x, 3.6, kp.z);
  pondL.name = 'sakura-house-koi-pond';
  const koiFish = [];
  for (let k = 0; k < 8; k++) {
    const kf = frame(eastGroup, kp.x, 3.8, kp.z);
    oval(kf, solid, 0, 0, 0, .14, .10, .42, k % 2 ? 0xe8612b : 0xf2ece1);
    koiFish.push({ g: kf, r: 1.5 + (k % 3) * 1.1, a0: k * .9, sp: .42 + (k % 3) * .12 });
  }

  // ── 3. TRADITIONAL TWO-STORY JAPANESE SAKURA HOUSE (`SAKURA_HOUSE`) ──
  const sh = SAKURA_HOUSE;
  const houseGroup = frame(eastGroup, sh.x, sh.level, sh.z, sh.yaw);
  houseGroup.name = 'traditional-sakura-house';
  // Deep granite retaining plinth extending down into slope (never floating!) + cedar engawa & koi jetty
  block(houseGroup, materials.stone, 0, -1.0, -.2, 11.2, 2.5, 9.8);
  block(houseGroup, warmWood, 0, .27, .2, 10.4, .08, 9.2);
  block(houseGroup, warmWood, 0, sh.jetty.y - sh.level, 6.3, 3.6, .16, 3.1);
  for (const sx of [-1.5, 1.5]) block(houseGroup, cedar, sx, sh.jetty.y - sh.level - 1.2, 7.5, .24, 2.4, .24);
  block(houseGroup, plaster, -4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 0, 3.6, -4.4, 9.0, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, -2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 0, 4.8, 2.8, 2.8, 4.4, .35, 0xf2ead9);
  for (const x of [-2.9, 2.9]) {
    block(houseGroup, shojiMat, x, 1.55, 2.98, 2.1, 1.9, .08);
    block(houseGroup, shojiMat, x, 5.1, 2.98, 2.2, 1.6, .08);
  }
  block(houseGroup, shojiMat, 0, 5.1, 2.98, 2.1, 1.6, .08);
  block(houseGroup, solid, 0, .30, -.8, 8.4, .06, 6.8, 0xb2aa7e);
  block(houseGroup, cedar, -2.4, .58, -.5, 1.15, .42, 1.15);
  for (const [cx, cz] of [[-2.4, .4], [-2.4, -1.4]]) block(houseGroup, solid, cx, .38, cz, .55, .08, .55, 0x9b3135);
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]),
    { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(pi / 2);
  for (const [ry, rw, rd, rh] of [[3.5, 12.2, 11.4, 1.2], [7.0, 11.4, 10.6, 2.4]]) {
    piece(houseGroup, gable, plaster, 0, ry, -.8, rw - 1.2, rh * .88, rd - 1.2, 0xf2ead9);
    for (const side of [-1, 1]) {
      const rp = block(houseGroup, kawaraMat, 0, ry + rh * .48, -.8 + side * rd * .25, rw, .24, rd * .58);
      rp.rotation.x = side * .42;
      const eave = block(houseGroup, kawaraMat, 0, ry + .04, -.8 + side * rd * .54, rw + .6, .16, .95);
      eave.rotation.x = side * .12;
    }
    block(houseGroup, kawaraMat, 0, ry + rh * .96, -.8, rw + .4, .30, .42);
  }
  const shSign = new THREE.MeshStandardMaterial({ map: signTexture('SAKURA VILLA', 'EAST GARDEN', '#3a2a1d', '#f5dfb3', 3.6), roughness: .75 });
  piece(houseGroup, plane, shSign, 0, 3.05, 3.05, 2.2, .62, 1);

  for (let i = 1; i < sh.stepPath.length; i++) {
    const a = sh.stepPath[i - 1], b = sh.stepPath[i], n = Math.ceil(distance(a, b) / 1.6);
    for (let j = 0; j < n; j++) {
      const t = j / n, sx = a.x + (b.x - a.x) * t + Math.sin(j * 1.7) * .25, sz = a.z + (b.z - a.z) * t;
      if (Math.hypot(sx - eb.x, sz - eb.z) < eb.len / 2 + 1.0) continue;
      const sy = walkHeightAt(sx, sz);
      piece(eastGroup, cyl, materials.stone, sx, sy + .03, sz, .58 + (j % 2) * .16, .10, .48);
    }
  }
  // Bamboo & Sunlit Canopy strictly on Sakura Villa outer overlook bank (a = 0.448..0.468, never blocking the open gorge!)
  const bambooCaneMat = new THREE.MeshStandardMaterial({ color: 0x4d6833, roughness: .78 });
  const sunLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex(0, 0, '#78a63c', '#b6d14c'), alphaTest: .35, side: THREE.DoubleSide, roughness: .88, emissive: 0x202e10, emissiveIntensity: .14 });
  for (let i = 0; i < 24; i++) {
    const s = 54 + (i / 24) * 26 + (random() - .5) * 1.2;
    const bp = shorePoint(0.458 + (random() - .5) * .012, s), by = heightAt(bp.x, bp.z), bh = 8.5 + (i % 4) * 2.0;
    piece(eastGroup, cyl, bambooCaneMat, bp.x, by + bh / 2, bp.z, .085, bh, .085);
    for (let y = .8; y < bh; y += 1.25) piece(eastGroup, cyl, bambooMat, bp.x, by + y, bp.z, .097, .07, .097);
    piece(eastGroup, plane, materials.shrub, bp.x, by + .48, bp.z, 2.32, 1.55).rotation.y = i;
    const leafC = piece(eastGroup, plane, i % 3 ? greenLeafMat : sunLeafMat, bp.x, by + bh - .5, bp.z, 2.4, 2.6, 1);
    leafC.rotation.set(-.25, i * .9, 0);
  }
  // Real foliage pastel-pink Sakura trees framing Sakura Villa!
  for (const [tu, tv, sc] of [[-7.2, 2.5, 1.25], [6.2, -5.2, 1.35], [-6.5, -5.8, 1.15], [5.8, 5.4, 1.05]]) {
    naturalTree(houseGroup, tu, 0, tv, sakuraLeafMat, sc);
  }
  batch(eastGroup);

  // ── 4. CATENARY HANGING LANTERN STRINGS ACROSS BANKS & MARKETS (visible 3D cables & sockets!) ──
  const festoonGroup = frame(root);
  festoonGroup.name = 'waterfront-market-lantern-strings';
  const paper = canvasTexture(128, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#823925'); g.addColorStop(.5, '#fff3cb'); g.addColorStop(1, '#af5330');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#783c2577';
    for (let y = 0; y < s; y += 8) ctx.fillRect(0, y, s, 1.5);
  });
  const festoonBulbMat = new THREE.MeshStandardMaterial({
    map: paper, emissiveMap: paper, color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: .65, roughness: .74,
  });
  const festoonCableMat = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: .6 });
  const poleInstances = [], bulbInstances = [], capInstances = [], wireInstances = [];
  const addString = (p0, p1, sag = .75, nBulbs = 9, withPoles = true) => {
    const a = v(p0.x, p0.y, p0.z), b = v(p1.x, p1.y, p1.z);
    if (withPoles) {
      for (const p of [a, b]) {
        const gy = walkHeightAt(p.x, p.z);
        poleInstances.push({ x: p.x, y: (p.y + gy) / 2, z: p.z, sx: .075, sy: Math.max(.5, p.y - gy + .15), sz: .075 });
      }
    }
    let prev = a;
    for (let i = 1; i <= nBulbs + 1; i++) {
      const t = i / (nBulbs + 1);
      const cur = a.clone().lerp(b, t);
      cur.y -= 4 * sag * t * (1 - t);
      const seg = cur.clone().sub(prev), len = seg.length();
      if (len > .01) {
        const mid = prev.clone().lerp(cur, .5);
        wireInstances.push({ x: mid.x, y: mid.y, z: mid.z, sx: .022, sy: len, sz: .022,
          q: new THREE.Quaternion().setFromUnitVectors(up, seg.normalize()) });
      }
      if (i <= nBulbs) {
        for (const drop of [.03, .39]) capInstances.push({ x: cur.x, y: cur.y - drop, z: cur.z, sx: .087, sy: .053, sz: .087 });
        bulbInstances.push({ x: cur.x, y: cur.y - .21, z: cur.z, sx: .15, sy: .2, sz: .15 });
      }
      prev = cur;
    }
  };
  // A) Lantern Quay Market promenade festoon strings (along lake wall + across market plaza!)
  for (let i = 0; i < 14; i++) {
    const a0 = LANTERN_MARKET.from + (LANTERN_MARKET.to - LANTERN_MARKET.from) * (i / 14);
    const a1 = LANTERN_MARKET.from + (LANTERN_MARKET.to - LANTERN_MARKET.from) * ((i + 1) / 14);
    const p0 = shorePoint(a0, 3.2), p1 = shorePoint(a1, 3.2);
    const q0 = shorePoint(a0, 12.2), q1 = shorePoint(a1, 12.2);
    const topY = LANTERN_MARKET.deck + 4.35;
    addString({ ...p0, y: topY }, { ...p1, y: topY }, .65, 8, true);
    if (i % 2 === 0) addString({ ...p0, y: topY }, { ...q1, y: topY + .35 }, .85, 9, false);
    addString({ ...q0, y: topY + .35 }, { ...q1, y: topY + .35 }, .55, 7, true);
  }
  // B) Komorebi Yokocho Market zigzag catenary string lights above the damp cobble alley
  const yk = YOKOCHO_MARKET;
  for (let d = 8; d < 46; d += 6) {
    const s = (d / 6) % 2 ? 1 : -1;
    const pL = yk.at(d, -s * 5.2), pR = yk.at(d + 5.5, s * 5.2);
    addString({ ...pL, y: heightAt(pL.x, pL.z) + 4.4 }, { ...pR, y: heightAt(pR.x, pR.z) + 4.4 }, .62, 8, false);
  }
  // C) Lakeside promenade bank festoon strings (stopped cleanly outside promBridge, High School beach bay & Ridge stream mouths!)
  for (const [startA, endA, steps] of [[0.24, 0.375, 4], [0.445, 0.56, 3], [2.04, 2.24, 6], [-0.95, -0.85, 3], [-2.32, -2.23, 3]]) {
    for (let i = 0; i < steps; i++) {
      const a0 = startA + (endA - startA) * (i / steps), a1 = startA + (endA - startA) * ((i + 1) / steps);
      const p0 = shorePoint(a0, 11.1), p1 = shorePoint(a1, 11.1);
      if (marketArc(a0) || marketArc(a1)) continue;
      addString({ ...p0, y: walkHeightAt(p0.x, p0.z) + 4.05 }, { ...p1, y: walkHeightAt(p1.x, p1.z) + 4.05 }, .58, 7, true);
    }
  }
  const cord = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
  instances(festoonGroup, cyl, darkIron, poleInstances, false);
  instances(festoonGroup, cord, festoonCableMat, wireInstances, false);
  instances(festoonGroup, cord, darkIron, capInstances, false);
  instances(festoonGroup, sphere, festoonBulbMat, bulbInstances, false);

  function animate(t, power, game) {
    waterTex.offset.y = -(t * .42) % 1;
    fallStreakTex.offset.y = -(t * .36) % 1;
    for (const k of koiFish) {
      const a = k.a0 + t * k.sp;
      k.g.position.set(kp.x + Math.cos(a) * k.r, 4.4, kp.z + Math.sin(a) * k.r);
      k.g.rotation.y = -a;
    }
    const night = !game?.life ? .85 : game.life.festival ? 1.15 : .55;
    lanternGlow.emissiveIntensity = (.45 + night * .85) * (power ? 1 : .12);
    festoonBulbMat.emissiveIntensity = (.35 + night * .9) * (power ? 1 : .15);
    shojiMat.emissiveIntensity = (.28 + night * .52) * (power ? 1 : .08);
  }

  return { root, schoolGroup, schoolStairs, eastGroup, festoonGroup, emitters, animate };
}
