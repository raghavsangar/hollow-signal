import * as THREE from 'three';
import { heightAt, randomGenerator } from './geography.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, instances, signTexture } from './visuals.js';

const pi = Math.PI;

export function buildEastHighlandScenes({
  root, eh, materials, ribbon, block, rod,
  cedar, darkTimber, darkRoofMat, creamWall, shojiMat, lampGlow, vermilion, goldMat,
  sakuraLeafMat, redLeafMat, treeOrn, emitters = [],
}) {
  const random = randomGenerator(77419);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const plane = new THREE.PlaneGeometry(1, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);

  // ── 1. MIYANOSHITA-STYLE TWO-STORY KIRI RAILWAY STATION, LEVEL CROSSING & KIHA TRAIN (copilot-image-7032ce.png) ──
  const stGroup = frame(root);
  stGroup.name = 'kiri-railway-station';
  const st = eh.station;
  const trackZs = [st.trackZ - 1.4, st.trackZ + 1.4];
  const ballastMat = materials.stone.clone(); ballastMat.color.set(0x63655f);
  const ballastRibbon = ribbon([{ x: st.x0, z: st.trackZ }, { x: st.x1, z: st.trackZ }], 7.2, ballastMat, .04);
  ballastRibbon.name = 'highland-rail-ballast';

  const tieMat = new THREE.MeshStandardMaterial({ color: 0x35261b, roughness: .92 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ac, roughness: .32, metalness: .76 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x676f76, roughness: .48, metalness: .62 });
  const concMat = materials.concrete.clone(); concMat.color.set(0xbabbb3);
  const glowLamp = new THREE.MeshStandardMaterial({ color: 0xffefc9, emissive: 0xffbf66, emissiveIntensity: .95, roughness: .35 });
  const signWhiteMat = (title, sub, jr = false) => {
    const tex = canvasTexture(512, (ctx, s) => {
      ctx.canvas.height = 160;
      ctx.fillStyle = '#ddd7c8'; ctx.fillRect(0, 0, s, 160);
      ctx.strokeStyle = '#1b2224'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, s - 8, 152);
      if (jr) {
        ctx.fillStyle = '#0c753a'; ctx.fillRect(22, 34, 66, 52);
        ctx.fillStyle = '#f2f2ee'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('JR', 55, 72);
      }
      ctx.fillStyle = '#111618'; ctx.font = 'bold 54px serif'; ctx.textAlign = 'center';
      ctx.fillText(title, s / 2 + (jr ? 24 : 0), 82);
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(sub, s / 2 + (jr ? 24 : 0), 128);
    });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: .52 });
  };
  const windowPaneMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#36271b'; ctx.fillRect(0, 0, s, s);
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#443528'); g.addColorStop(.55, '#8c6134'); g.addColorStop(1, '#d89b56');
      ctx.fillStyle = g;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        ctx.fillRect(c * 64 + 4, r * 85 + 4, 56, 77);
      }
    }),
    emissive: 0xffa84c, emissiveIntensity: .28, roughness: .28, metalness: .18,
  });
  const vendTex = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#d9dfe2'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#1b3d54'; ctx.fillRect(10, 12, s - 20, 74);
    const cols = ['#d94136', '#3282c8', '#3ba154', '#e5b23a', '#e8eef2'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      ctx.fillStyle = cols[(r + c) % cols.length];
      ctx.fillRect(16 + c * 16, 18 + r * 22, 11, 16);
    }
    ctx.fillStyle = '#24292e'; ctx.fillRect(18, 96, s - 36, 18);
  });
  const vendMat = new THREE.MeshStandardMaterial({ map: vendTex, emissiveMap: vendTex, emissive: 0xffffff, emissiveIntensity: .22, roughness: .35 });

  // Double Railway Tracks (wooden ties + 4 steel rails + level crossings at x=640, 795, 845, 955)
  const ties = [];
  for (const tz of trackZs) {
    for (let x = st.x0 + 1; x <= st.x1 - 1; x += .75) {
      if (st.crossings.some(cx => Math.abs(x - cx) < (cx === 845 ? 4.8 : 3.6))) continue;
      ties.push({ x, y: eh.level + .08, z: tz, sx: .22, sy: .10, sz: 2.2, ry: 0 });
    }
    for (const rz of [-.54, .54]) {
      block(stGroup, railMat, (st.x0 + st.x1) / 2, eh.level + .14, tz + rz, st.x1 - st.x0, .09, .08);
    }
  }
  // Keep the sleepers out of batch(), which bakes ordinary meshes only.
  instances(root, box, tieMat, ties, false);
  for (let x = st.x0 + 2; x < st.x1; x += 1.4) {
    if (st.crossings.some(cx => Math.abs(x - cx) < 6) || Math.abs(x - 845) < 31) continue;
    for (const side of [-1, 1]) {
      const z = st.trackZ + side * (3.9 + .35 * Math.sin(x));
      const h = .88 + .37 * Math.cos(x * .34);
      piece(stGroup, plane, x % 7 < 1.5 ? materials.flowers : materials.shrub,
        x, heightAt(x,z) + h * .37, z, 2.34, h).rotation.y = Math.sin(x) * .62;
    }
  }

  const hazardMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(128, (ctx, s) => {
      ctx.fillStyle = '#e4bc32'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#1b1d20';
      for (let y = -s; y < s * 2; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y + 28); ctx.lineTo(s, y + 42); ctx.lineTo(0, y + 14); ctx.fill();
      }
    }),
    roughness: .65,
  });
  const redSignalMat = new THREE.MeshStandardMaterial({ color: 0xe62922, emissive: 0xd92218, emissiveIntensity: .85 });
  for (const cx of st.crossings) {
    const hw = cx === 845 ? 4.4 : 3.8;
    for (const sx of [-hw - .5, hw + .5]) for (const sz of [-3.6, 3.6]) {
      block(stGroup, hazardMat, cx + sx, eh.level + 1.35, st.trackZ + sz, .16, 2.7, .16);
      block(stGroup, redSignalMat, cx + sx, eh.level + 2.25, st.trackZ + sz + Math.sign(sz) * .12, .22, .22, .14);
    }
    block(stGroup, concMat, cx, eh.level + .05, st.trackZ, hw * 2, .10, 6.2);
  }
  // Clean Forecourt Asphalt Plaza + Crosswalk Stripes + Concrete Sidewalks + Wooden Noticeboard Kiosk + Red Postbox + Heritage Lamp!
  ribbon([{ x: 845, z: 251.5 }, { x: 845, z: 240.0 }], 9.2, materials.asphalt, .045).name = 'station-forecourt-street';
  for (const sx of [-4.4, 4.4]) {
    block(stGroup, materials.stone, 845 + sx, eh.level + .05, st.trackZ + 7.2, .35, .10, 8.8, 0xd8d4ca);
  }
  block(stGroup, materials.stone, 851.8, eh.level + .08, st.trackZ + 7.2, 4.2, .16, 8.8, 0xcac6ba);
  // Small timber station noticeboard kiosk on right sidewalk corner (matching right edge of copilot-image-7032ce.png)
  block(stGroup, darkTimber, 852.8, eh.level + 1.15, st.trackZ + 6.4, .22, 2.3, 2.6);
  block(stGroup, darkTimber, 852.2, eh.level + 2.35, st.trackZ + 6.4, 1.8, .18, 3.0);
  piece(stGroup, plane, vendMat, 852.66, eh.level + 1.35, st.trackZ + 6.4, 1.6, 1.1, 1).rotation.y = -pi / 2;
  for (const fx of [823.5, 835.5, 855.0, 866.5]) {
    for (let px = -5.4; px <= 5.4; px += .9) block(stGroup, steelMat, fx + px, eh.level + .52, st.trackZ + 3.6, .06, 1.04, .06);
    block(stGroup, steelMat, fx, eh.level + 1.02, st.trackZ + 3.6, 11.2, .07, .07);
  }
  // Classic Japanese Red Postbox & Heritage Streetlamp on right sidewalk corner (copilot-image-7032ce.png!)
  block(stGroup, vermilion, 851.4, eh.level + .76, st.trackZ + 5.1, .52, 1.30, .52);
  block(stGroup, darkRoofMat, 851.4, eh.level + 1.46, st.trackZ + 5.1, .58, .12, .58);
  piece(stGroup, cyl, steelMat, 850.0, eh.level + 2.15, st.trackZ + 4.3, .08, 4.3, .08);
  block(stGroup, glowLamp, 850.0, eh.level + 4.45, st.trackZ + 4.3, .36, .44, .36);
  piece(stGroup, new THREE.ConeGeometry(.40, .24, 4), darkRoofMat, 850.0, eh.level + 4.78, st.trackZ + 4.3).rotation.y = pi / 4;
  emitters.push({ position: new THREE.Vector3(845, eh.level + 4.5, st.trackZ + 2.5), fixture: 'kiri-station-lamp', color: 0xffb55c, intensity: 95, distance: Infinity });

  // Raised Ashlar Stone Station Platform + Broad Front & Town Entrance Stairs + West Ramp
  const tactileTex = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#e5bd2b'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#cca018';
    for (let y = 8; y < s; y += 16) for (let x = 8; x < s; x += 16) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, pi * 2); ctx.fill();
    }
  });
  tactileTex.wrapS = tactileTex.wrapT = THREE.RepeatWrapping; tactileTex.repeat.set(40, 1);
  const tactileMat = new THREE.MeshStandardMaterial({ map: tactileTex, roughness: .75 });
  const pl = st.northPlat;
  block(stGroup, materials.stone, pl.x, eh.level + .40, pl.z, pl.w, .82, pl.d);
  block(stGroup, concMat, pl.x, pl.y - .04, pl.z, pl.w + .18, .10, pl.d + .18);
  block(stGroup, tactileMat, pl.x, pl.y + .018, pl.z + pl.d / 2 - .42, pl.w, .02, .42);
  for (let i = 0; i < 6; i++) {
    const t = (i + .5) / 6;
    block(stGroup, concMat, 845, eh.level + t * .85 - .08, 235.0 - t * 1.6, 8.0, .18, .36);
    block(stGroup, concMat, 845, eh.level + t * .85 - .08, 226.4 + t * 1.8, 8.0, .18, .38);
  }
  for (const sx of [840.8, 849.2]) {
    block(stGroup, steelMat, sx, eh.level + .85, 234.2, .12, .95, 1.8);
    block(stGroup, steelMat, sx, eh.level + .85, 227.3, .12, .95, 1.8);
  }
  {
    const r = st.ramp, len = r.x1 - r.x0, dy = r.y1 - r.y0, ang = Math.atan2(dy, len);
    const rSlab = block(stGroup, concMat, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2 - .06, (r.z0 + r.z1) / 2, Math.hypot(len, dy) + .2, .14, r.z1 - r.z0);
    rSlab.rotation.z = ang;
    block(stGroup, materials.stone, (r.x0 + r.x1) / 2, eh.level + .20, (r.z0 + r.z1) / 2, len, .45, r.z1 - r.z0 - .1);
  }

  // Sweeping Two-Story Miyanoshita-Style Timber & Kawara Station Building (open-through central hall!)
  {
    const stH = frame(stGroup, pl.x, pl.y, pl.z);
    // 1) 62m Long Covered Timber Canopy Colonnade (NO center post blocking stairs!)
    const colXs = [-29, -24.2, -19.4, -14.6, -9.8, -4.5, 4.5, 9.8, 14.6, 19.4, 24.2, 29];
    for (const px of colXs) {
      for (const pz of [-2.0, 2.0]) {
        block(stH, darkTimber, px, 1.65, pz, .22, 3.3, .22);
        if (Math.abs(px) > 5) {
          rod(stH, [px, 2.40, pz], [px + 1.0, 3.12, pz], .055, darkTimber);
          rod(stH, [px, 2.40, pz], [px - 1.0, 3.12, pz], .055, darkTimber);
        }
      }
      block(stH, darkTimber, px, 3.18, 0, .18, .22, 4.4);
    }
    const canopyEave = block(stH, darkRoofMat, 0, 3.55, .25, 62.6, .20, 5.8);
    canopyEave.rotation.x = .16;
    for (let lx = -26; lx <= 26; lx += 5.2) block(stH, glowLamp, lx, 3.12, .55, 2.2, .07, .14);

    // 2) Open-Through Ticket Hall + Left/Right Timber & Mullioned Glass Wings + Ticket Booth + IC Gates!
    for (const side of [-1, 1]) {
      block(stH, darkTimber, side * 10.6, 1.65, -1.9, 12.6, 3.3, .30);
      block(stH, windowPaneMat, side * 10.6, 1.80, -1.72, 11.4, 2.1, .06);
      block(stH, darkTimber, side * 10.6, 1.65, -2.5, 12.6, 3.3, .30);
      block(stH, windowPaneMat, side * 10.6, 1.80, -2.68, 11.4, 2.1, .06);
    }
    // Central Open Portal Beams & Warm Concourse Ceiling + Wooden Ticket Office Counter!
    block(stH, darkTimber, 0, 2.95, -2.2, 8.8, .75, 1.4);
    block(stH, darkTimber, -5.2, 1.65, -2.2, .4, 3.3, .9);
    block(stH, darkTimber, 5.2, 1.65, -2.2, .4, 3.3, .9);
    // 4 Detailed IC Ticket Gates (Kaisatsuki) cleanly spaced across center entrance
    for (const gx of [-2.4, -.8, .8, 2.4]) {
      block(stH, steelMat, gx, .52, -.4, .22, 1.04, 1.25);
      block(stH, new THREE.MeshStandardMaterial({ color: 0x35d870, emissive: 0x1ca850, emissiveIntensity: .65 }), gx, 1.06, .12, .16, .06, .16);
    }
    // Detailed Beverage Vending Machine + Waiting Benches + Track Number Boards
    block(stH, concMat, -5.6, 1.0, -1.35, 1.15, 2.0, .82, 0xe8edf0);
    piece(stH, plane, vendMat, -5.6, 1.15, -.92, .96, 1.45, 1);
    for (const bx of [-17.5, -12.0, 12.0, 17.5]) {
      block(stH, cedar, bx, .46, .35, 3.2, .12, .56);
      block(stH, darkTimber, bx, .23, .35, 2.8, .44, .46);
    }
    const numMat = signWhiteMat('1', 'LOCAL', false);
    for (const nx of [-18, -8, 12]) {
      block(stH, darkTimber, nx, 2.85, 1.4, .52, .52, .08);
      piece(stH, plane, numMat, nx, 2.85, 1.46, .46, .46, 1);
    }
    const jrSign = signWhiteMat('霧 駅', 'Kiri Railway Station', true);
    block(stH, darkTimber, 0, 3.68, 2.58, 5.0, 1.38, .14);
    piece(stH, plane, jrSign, 0, 3.68, 2.67, 4.75, 1.24, 1);
    // Town-facing North Entrance Signboard + Canopy Eave + Downlights (facing southStreet arrival!)
    const nEave = block(stH, darkRoofMat, 0, 4.06, -2.85, 62.6, .20, 2.2);
    nEave.rotation.x = -.16;
    for (let lx = -26; lx <= 26; lx += 5.2) block(stH, glowLamp, lx, 3.60, -3.05, 2.2, .07, .14);
    block(stH, darkTimber, 0, 3.14, -3.00, 5.0, 1.38, .14);
    piece(stH, plane, jrSign, 0, 3.14, -3.09, 4.75, 1.24, 1).rotation.y = pi;

    // 3) Upper Second-Story Timber Gallery & Cleanly Joined Pitched Front Gable (Kirizuma, NO roof gap!)
    block(stH, darkTimber, 0, 4.75, -1.8, 26.4, 2.1, 4.4);
    block(stH, windowPaneMat, 0, 4.75, .44, 24.4, 1.25, .08);
    block(stH, windowPaneMat, 0, 4.75, -4.04, 24.4, 1.25, .08);
    for (let mx = -11.5; mx <= 11.5; mx += 1.8) {
      block(stH, darkTimber, mx, 4.75, .50, .14, 1.35, .08);
      block(stH, darkTimber, mx, 4.75, -4.10, .14, 1.35, .08);
    }
    for (const side of [-1, 1]) {
      const upperRoof = block(stH, darkRoofMat, 0, 6.45, -1.8 + side * 1.45, 28.0, .24, 3.8);
      upperRoof.rotation.x = side * .38;
    }
    block(stH, darkRoofMat, 0, 7.15, -1.8, 28.4, .28, .42);
    // Solid Front Triangular Gable (ExtrudeGeometry) meeting cleanly at ridge beam!
    const gableShape = new THREE.Shape([new THREE.Vector2(-5.4, 0), new THREE.Vector2(5.4, 0), new THREE.Vector2(0, 2.35)]);
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.6, bevelEnabled: false }).translate(0, 0, -1.8);
    piece(stH, gableGeo, darkTimber, 0, 4.8, .7);
    const frontTriGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-4.8, .1), new THREE.Vector2(4.8, .1), new THREE.Vector2(0, 2.1)]));
    piece(stH, frontTriGeo, windowPaneMat, 0, 4.8, 2.53);
    for (let gx = -3.2; gx <= 3.2; gx += 1.05) {
      const h = Math.max(.2, 2.0 - Math.abs(gx) * .41);
      block(stH, darkTimber, gx, 4.85 + h / 2, 2.56, .12, h, .08);
    }
    const gSlopeL = Math.hypot(5.8, 2.45), gAng = Math.atan2(2.45, 5.8);
    for (const side of [-1, 1]) {
      const gSlope = block(stH, darkRoofMat, side * 2.9, 6.08, .8, gSlopeL + .4, .22, 4.4);
      gSlope.rotation.z = -side * gAng;
    }
    block(stH, darkRoofMat, 0, 7.28, .8, .42, .26, 4.6);
  }

  // Open-Lattice Steel Catenary Truss Gantries LEFT & RIGHT of Station (never blocking central stairs/gable!)
  for (const x of [768, 796, 820, 872, 900, 928]) {
    for (const pz of [st.trackZ - 3.6, st.trackZ + 3.8]) piece(stGroup, cyl, steelMat, x, eh.level + 3.2, pz, .11, 6.4, .11);
    block(stGroup, steelMat, x, eh.level + 6.3, st.trackZ + .1, .12, .12, 7.8);
    block(stGroup, steelMat, x, eh.level + 5.7, st.trackZ + .1, .12, .12, 7.8);
    for (let z = -3.2; z <= 3.2; z += 1.2) {
      rod(stGroup, [x, eh.level + 5.7, st.trackZ + z], [x, eh.level + 6.3, st.trackZ + z + .6], .03, steelMat);
    }
  }
  for (const tz of trackZs) {
    rod(stGroup, [768, eh.level + 5.65, tz], [928, eh.level + 5.65, tz], .024, steelMat);
    rod(stGroup, [768, eh.level + 6.25, tz], [928, eh.level + 6.25, tz], .024, steelMat);
  }
  // Overhanging Left Foreground Sakura Cherry Tree & Background Pines framing the station (copilot-image-7032ce.png!)
  if (treeOrn) {
    treeOrn(stGroup, 833, eh.level, st.trackZ + 7.6, sakuraLeafMat, 1.72);
    treeOrn(stGroup, 868, eh.level, st.trackZ - 12.5, sakuraLeafMat, 1.35);
    treeOrn(stGroup, 822, eh.level, st.trackZ - 12.5, redLeafMat, 1.25);
  }

  // Detailed 2-Car Red & Cream Vintage Japanese KiHa Diesel Train parked on Track 1 left of station hall
  {
    const tr = frame(stGroup, st.train.x, eh.level + .18, st.train.z);
    const bodyRed = new THREE.MeshStandardMaterial({ color: 0xc42f2a, roughness: .42, metalness: .16 });
    const bodyCream = new THREE.MeshStandardMaterial({ color: 0xf1dec0, roughness: .46, metalness: .10 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x223642, emissive: 0x456b7a, emissiveIntensity: .32, roughness: .15, metalness: .55 });
    const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff5d4, emissive: 0xffd578, emissiveIntensity: 1.4 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x202429, roughness: .6, metalness: .5 });

    for (let c = 0; c < st.train.cars; c++) {
      const cx = (c - (st.train.cars - 1) / 2) * (st.train.carLen + .55);
      const cg = frame(tr, cx, 0, 0);
      // Bogies & steel wheels resting cleanly on the steel rails
      for (const bx of [-5.8, 5.8]) {
        block(cg, steelDark, bx, .48, 0, 2.6, .52, 2.1);
        for (const wx of [-.85, .85]) for (const wz of [-.65, .65]) {
          piece(cg, cyl, steelDark, bx + wx, .34, wz, .34, .12, .34).rotation.x = pi / 2;
        }
      }
      // Red lower carriage + Cream window band + Red upper band + Grey ribbed roof & AC vents
      block(cg, steelDark, 0, .82, 0, st.train.carLen - .2, .30, 2.65);
      block(cg, bodyRed, 0, 1.56, 0, st.train.carLen, 1.18, 2.86);
      block(cg, bodyCream, 0, 2.68, 0, st.train.carLen, 1.06, 2.86);
      block(cg, bodyRed, 0, 3.34, 0, st.train.carLen, .30, 2.84);
      block(cg, concMat, 0, 3.60, 0, st.train.carLen - .2, .26, 2.68);
      for (const vx of [-5.2, -1.8, 1.8, 5.2]) block(cg, steelDark, vx, 3.80, 0, 1.4, .16, 1.1);
      // Passenger & cab windows along both sides + sliding boarding doors
      for (const sz of [-1.44, 1.44]) {
        block(cg, bodyCream, 0, 1.84, sz, st.train.carLen, .09, .025);
        block(cg, steelDark, 0, 3.48, sz, st.train.carLen, .055, .055);
        for (let wx = -6.2; wx <= 6.2; wx += 1.55) {
          if (Math.abs(Math.abs(wx) - 4.65) < .3) {
            block(cg, bodyRed, wx, 2.15, sz, 1.12, 2.15, .04);
            block(cg, glassMat, wx, 2.66, sz * 1.01, .84, .88, .04);
            for (const dx of [-.5,.5]) block(cg, steelDark, wx + dx, 2.15, sz * 1.02, .035, 2.1, .05);
            block(cg, steelMat, wx, 1.01, sz * 1.04, 1.14, .07, .21);
          } else {
            block(cg, glassMat, wx, 2.66, sz, 1.05, .88, .05);
            block(cg, steelMat, wx, 2.81, sz * 1.02, 1.06, .038, .04);
          }
        }
      }
      // Iconic KiHa Cab Front Face on Outer Ends (facing East +X and West -X)
      const endX = (c === 1 ? 1 : -1) * (st.train.carLen / 2 + .02);
      const dir = c === 1 ? 1 : -1;
      block(cg, bodyRed, endX, 2.12, 0, .06, 1.92, .82);
      block(cg, glassMat, endX, 2.68, 0, .08, .82, .62);
      for (const sz of [-.88, .88]) {
        block(cg, glassMat, endX, 2.70, sz, .08, .78, .76);
        block(cg, headlightMat, endX + dir * .03, 3.32, sz * .85, .08, .22, .22);
        rod(cg, [endX + dir * .065, 2.34, sz - .27], [endX + dir * .065, 2.69, sz + .22], .022, steelDark);
        block(cg, steelDark, endX + dir * .06, 1.38, sz, .14, .18, .39);
        block(cg, steelMat, endX + dir * .05, 1.98, sz * .51, .08, 1.51, .045);
      }
      block(cg, bodyCream, endX + dir * .02, 1.85, 0, .06, .42, .88);
      block(cg, headlightMat, endX + dir * .03, 3.34, 0, .08, .20, .56);
    }
  }
  batch(stGroup);

  // ── 2. KIRI SHOPPING ALLEY (SHŌTENGAI, copilot-image-1f85bf.png) ──
  const shGroup = frame(root);
  shGroup.name = 'kiri-shopping-street';
  const sa = eh.shoppingAlley;
  const alleyStone = materials.paving.clone(); alleyStone.color.set(0x9d9486);
  ribbon([{ x: sa.x0 - 4, z: sa.z }, { x: sa.x1 + 4, z: sa.z }], sa.width, alleyStone, .03).name = 'kiri-shopping-alley';
  for (const link of sa.links) ribbon(link, 4.4, alleyStone, .03).name = 'kiri-shopping-link';

  const greenAwningMat = new THREE.MeshStandardMaterial({ color: 0x3b593c, roughness: .75 });
  const ivyMat = new THREE.MeshStandardMaterial({ color: 0x456b2e, roughness: .92 });
  const bannerCream = canvasTexture(128, (ctx, s) => {
    ctx.canvas.height = 256;
    ctx.fillStyle = '#f3ebda'; ctx.fillRect(0, 0, s, 256);
    ctx.strokeStyle = '#332418'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, s - 12, 244);
    ctx.fillStyle = '#221c18'; ctx.font = 'bold 34px serif'; ctx.textAlign = 'center';
    for (const [ch, yy] of [['霧', 65], ['商', 120], ['店', 175], ['街', 230]]) ctx.fillText(ch, s / 2, yy);
  });
  const bannerRed = canvasTexture(128, (ctx, s) => {
    ctx.canvas.height = 256;
    ctx.fillStyle = '#b42b22'; ctx.fillRect(0, 0, s, 256);
    ctx.fillStyle = '#f7efe3'; ctx.beginPath(); ctx.arc(s / 2, 128, 36, 0, pi * 2); ctx.fill();
    ctx.fillStyle = '#b42b22'; ctx.beginPath(); ctx.arc(s / 2, 128, 16, 0, pi * 2); ctx.fill();
  });
  const bCreamMat = new THREE.MeshStandardMaterial({ map: bannerCream, roughness: .82, side: THREE.DoubleSide });
  const bRedMat = new THREE.MeshStandardMaterial({ map: bannerRed, roughness: .82, side: THREE.DoubleSide });
  const bGoldMat = new THREE.MeshStandardMaterial({ color: 0xd99b34, roughness: .82, side: THREE.DoubleSide });
  const rackStandMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(128, (ctx, s) => {
      ctx.fillStyle = '#4f3523'; ctx.fillRect(0, 0, s, s);
      const cols = ['#e6dec6', '#d85f4b', '#4d82a8', '#e5b24c', '#74a373'];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
        ctx.fillStyle = cols[(r + c) % cols.length];
        ctx.fillRect(c * 30 + 6, r * 24 + 4, 22, 18);
      }
    }),
    roughness: .8,
  });

  for (const [idx, sp] of sa.shops.entries()) {
    const sg = frame(shGroup, sp.x, sp.y, sp.z, sp.yaw);
    block(sg, materials.stone, 0, .2, 0, sp.w + .2, .4, sp.d + .2);
    block(sg, darkTimber, 0, 1.75, 0, sp.w, 3.1, sp.d);
    block(sg, creamWall, 0, 4.75, 0, sp.w - .1, 2.9, sp.d - .1);
    block(sg, shojiMat, -2.2, 1.65, sp.d / 2 + .03, 3.4, 2.2, .06);
    block(sg, shojiMat, 2.0, 1.65, sp.d / 2 + .03, 3.0, 2.2, .06);
    block(sg, shojiMat, 0, 4.75, sp.d / 2 + .03, sp.w * .74, 1.5, .06);
    // Sloping awning (hisashi) + trailing rooftop ivy + warm hanging eave lanterns
    const awn = block(sg, idx % 2 ? greenAwningMat : darkRoofMat, 0, 3.25, sp.d / 2 + .95, sp.w + .4, .12, 2.0);
    awn.rotation.x = .32;
    if (idx % 2 === 0) {
      for (let ix = -4.2; ix <= 4.2; ix += 1.4) {
        piece(sg, rockGeo, ivyMat, ix, 3.48, sp.d / 2 + .85, .85, .36, .85).rotation.y = ix;
      }
    }
    for (const lx of [-3.6, 3.6]) {
      block(sg, lampGlow, lx, 2.82, sp.d / 2 + .95, .24, .34, .24);
    }
    // Main tiled pitched roof
    for (const side of [-1, 1]) {
      const rp = block(sg, darkRoofMat, 0, 6.75, side * sp.d * .26, sp.w + .8, .18, sp.d * .6);
      rp.rotation.x = side * .45;
    }
    block(sg, darkRoofMat, 0, 7.65, 0, sp.w + 1.0, .26, .36);
    // Street-side slanted display stand, properly aligned tilted A-frame shop sign & potted topiary shrubs
    const rack = block(sg, rackStandMat, -2.6, .85, sp.d / 2 + .42, 2.2, 1.4, .22);
    rack.rotation.x = -.32;
    const sf = frame(sg, 3.2, .58, sp.d / 2 + .55);
    sf.rotation.x = -.20;
    block(sf, cedar, 0, 0, 0, .95, 1.05, .14);
    piece(sf, plane, new THREE.MeshStandardMaterial({ map: signTexture(sp.name.toUpperCase(), 'OPEN', '#261e18', '#f6e4bc', 2.4) }), 0, .04, .08, .82, .85, 1);
    piece(sg, cyl, cedar, 4.4, .26, sp.d / 2 + .45, .32, .52, .32);
    piece(sg, rockGeo, ivyMat, 4.4, .68, sp.d / 2 + .45, .42, .42, .42);
    // Hanging colorful shop banners & overhead crest flags protruding toward the alley!
    const bMat = idx % 3 === 0 ? bRedMat : idx % 3 === 1 ? bCreamMat : bGoldMat;
    rod(sg, [0, 4.9, sp.d / 2], [0, 5.1, sp.d / 2 + 1.55], .04, darkTimber);
    piece(sg, plane, bMat, 0, 4.25, sp.d / 2 + 1.15, .82, 1.45, 1);
    if (idx % 2 === 0) {
      piece(sg, plane, bCreamMat, -3.5, 4.1, sp.d / 2 + 1.05, .68, 1.25, 1);
    }
  }
  batch(shGroup);

  // ── 3. FARM-SIDE COTTAGE LANE & HYDRANGEA GARDENS (copilot-image-d2f526.png) ──
  const ctGroup = frame(root);
  ctGroup.name = 'farmland-cottage-lane';
  const cl = eh.cottageLane;
  const cobbleTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#998976'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 22) for (let x = 0; x < s; x += 28) {
      const ox = (y / 22) % 2 ? 14 : 0;
      const tone = 160 + Math.round(random() * 42);
      ctx.fillStyle = `rgb(${tone + 8},${tone - 4},${tone - 18})`;
      ctx.fillRect(x + ox + 2, y + 2, 23, 17);
    }
  });
  cobbleTex.wrapS = cobbleTex.wrapT = THREE.RepeatWrapping; cobbleTex.repeat.set(1.1, 1.1);
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: .88 });
  ribbon(cl.path, 5.2, cobbleMat, .04).name = 'cottage-cobblestone-lane';

  const terracottaTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#b4492d'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 18) {
      ctx.fillStyle = '#c85838'; ctx.fillRect(x + 2, 0, 12, s);
      ctx.fillStyle = '#8b321b'; ctx.fillRect(x, 0, 3, s);
    }
    for (let y = 0; y < s; y += 26) { ctx.fillStyle = '#7e2a16'; ctx.fillRect(0, y, s, 2); }
  });
  terracottaTex.wrapS = terracottaTex.wrapT = THREE.RepeatWrapping; terracottaTex.repeat.set(4, 2);
  const terracottaMat = new THREE.MeshStandardMaterial({ map: terracottaTex, roughness: .62 });
  const cottageGable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]),
    { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const archWin = new THREE.ShapeGeometry((() => {
    const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(.5, .6); s.absarc(0, .6, .5, 0, pi, false); s.closePath(); return s;
  })());

  for (const ct of cl.cottages) {
    const cg = frame(ctGroup, ct.x, ct.y, ct.z, ct.yaw);
    // Dry-stone cottage plinth + low stacked stone garden wall along lane
    block(cg, materials.stone, 0, .28, 0, ct.w + .4, .56, ct.d + .4);
    block(cg, materials.stone, 0, .42, ct.d / 2 + 1.35, ct.w + 1.4, .84, .65);
    // Crisp white plaster walls + rich half-timbered wood framing
    block(cg, creamWall, 0, 2.4, 0, ct.w, 3.8, ct.d);
    for (const py of [.7, 2.4, 4.1]) block(cg, darkTimber, 0, py, 0, ct.w + .12, .16, ct.d + .12);
    for (const px of [-ct.w / 2, -ct.w * .2, ct.w * .2, ct.w / 2]) block(cg, darkTimber, px, 2.4, 0, .18, 3.8, ct.d + .10);
    // Arched glowing loft windows & cozy lower front windows + front porch eave
    block(cg, shojiMat, -2.2, 1.9, ct.d / 2 + .04, 2.0, 1.55, .06);
    block(cg, shojiMat, 2.2, 1.9, ct.d / 2 + .04, 2.0, 1.55, .06);
    const porchEave = block(cg, terracottaMat, 0, 3.2, ct.d / 2 + .85, ct.w + .8, .16, 1.8);
    porchEave.rotation.x = .32;
    // Steep front-facing terracotta clay-tile gable roof (copilot-image-d2f526.png!)
    piece(cg, cottageGable, creamWall, 0, 4.25, 0, ct.w, 2.4, ct.d);
    piece(cg, archWin, shojiMat, 0, 4.65, ct.d / 2 + .05, 1.8, 1.35, 1);
    for (const sx of [-1, 1]) {
      const rp = block(cg, terracottaMat, sx * (ct.w * .27), 5.45, 0, ct.w * .62, .22, ct.d + 1.4);
      rp.rotation.z = -sx * .46;
    }
    block(cg, terracottaMat, 0, 6.72, 0, .38, .28, ct.d + 1.6);
  }
  // Hydrangea garden flower hedges bursting with pink, periwinkle blue, violet & white blossoms along cottage lane!
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b622c, roughness: .92 });
  const hydMats = [0xe88cb2, 0x7b9ce8, 0xb88be6, 0xf2e4f0, 0xf2b458].map(color => new THREE.MeshStandardMaterial({ color, roughness: .75 }));
  for (let x = 802; x <= 944; x += 2.2) {
    for (const sz of [-3.4, 3.4]) {
      const fz = 358 + Math.sin((x - 795) / 160 * pi * 2) * 2.2 + sz;
      piece(ctGroup, rockGeo, hedgeMat, x, eh.level + .36, fz, 1.25, .62, 1.15).rotation.y = x;
      for (let b = 0; b < 3; b++) {
        piece(ctGroup, rockGeo, hydMats[(Math.round(x) + b) % hydMats.length],
          x + (b - 1) * .35, eh.level + .62 + (b % 2) * .12, fz + (b % 2 - .5) * .35, .28, .22, .28);
      }
    }
  }
  // Tall green deciduous shade trees framing Cottage Lane
  const cottLeafMat = new THREE.MeshStandardMaterial({ map: sakuraLeafMat.map, color: 0x528836, alphaTest: .35, side: THREE.DoubleSide, roughness: .88 });
  for (const [tx, tz] of [[808, 342], [846, 376], [886, 342], [932, 376]]) {
    const tg = frame(ctGroup, tx, eh.level, tz);
    piece(tg, cyl, materials.bark, 0, 2.2, 0, .28, 4.4, .28);
    for (let i = 0; i < 4; i++) {
      const c = piece(tg, plane, cottLeafMat, 0, 5.2, 0, 6.8, 6.8, 1);
      c.rotation.y = i * pi / 4;
    }
  }
  batch(ctGroup);

  // ── 4. EASTERN END VISTA: SPREADING GNARLED SAKURA TREES & SHORE LEDGES AT SAKURA HORIZON BRIDGE (copilot-image-3b513c.png) ──
  const vGroup = frame(root);
  vGroup.name = 'east-sakura-vista-grove';
  const vistaB = eh.vistaBridge;
  if (vistaB) {
    const spreadSakura = (x, z, dirX, sc = 1) => {
      const sg = frame(vGroup, x, eh.level, z);
      sg.scale.setScalar(sc);
      const trunk = piece(sg, cyl, darkTimber, dirX * .4, 1.7, 0, .34, 3.6, .34);
      trunk.rotation.z = -dirX * .22;
      // Wide upward-sweeping gnarled cherry-blossom boughs reaching gracefully over the calm emerald river
      for (const [bx, by, bz, bw, angZ] of [
        [dirX * 3.8, 3.9, -.6, 5.4, -dirX * 1.18],
        [dirX * 5.6, 4.4, .6, 4.8, -dirX * 1.28],
        [-dirX * 1.4, 3.9, 1.0, 4.2, dirX * 1.05],
        [dirX * 2.2, 4.9, .1, 4.6, -dirX * .88],
      ]) {
        const br = piece(sg, cyl, darkTimber, bx * .42, 2.7 + (by - 2.7) * .42, bz * .5, .13, Math.hypot(bx * .75, by - 2.4), .13);
        br.rotation.set(bz * .12, 0, angZ);
        for (let k = 0; k < 6; k++) {
          const c = piece(sg, plane, sakuraLeafMat, bx + (k - 2.5) * .48, by + (k % 2) * .35, bz + (k % 3 - 1) * .48, bw * .95, bw * .64, 1);
          c.rotation.set(-.22 + (k % 2) * .12, k * pi / 6, 0);
        }
      }
    };
    spreadSakura(vistaB.x - 10.5, vistaB.z - 21.5, 1, 1.35);
    spreadSakura(vistaB.x + 11.5, vistaB.z - 22.0, -1, 1.45);
    spreadSakura(vistaB.x - 9.5, vistaB.z + 21.5, 1, 1.25);
    spreadSakura(vistaB.x + 11.0, vistaB.z + 22.0, -1, 1.30);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const x = vistaB.x + sx * (4.7 + i * .79), z = vistaB.z + sz * (20.6 + Math.sin(i * 1.8));
        const y = heightAt(x,z), h = .8 + .38 * Math.cos(i * .9);
        piece(vGroup, rockGeo, materials.rock, x, y - .1, z, .79, .53, .87).rotation.y = i;
        for (let j = 0; j < 2; j++) piece(vGroup, plane, i % 4 ? materials.shrub : materials.flowers,
          x, y + .39 + h * .24, z, 1.65, h).rotation.y = i + j * pi / 2;
      }
    }
    // Low moss-tinted stratified shoreline rocks nestled smoothly at water's edge (copilot-image-3b513c.png)
    const shoreRock = materials.stone.clone(); shoreRock.color.set(0x6d6a5c);
    for (const [rx, rz, rw, rh, rd] of [
      [vistaB.x - 15, vistaB.z - 19.5, 4.6, 1.1, 3.2],
      [vistaB.x - 20, vistaB.z - 17.5, 3.4, .9, 2.6],
      [vistaB.x - 15, vistaB.z + 19.5, 4.4, 1.0, 3.0],
    ]) {
      piece(vGroup, rockGeo, shoreRock, rx, eh.level - .85, rz, rw, rh, rd).rotation.set(.1, .25, .1);
    }
    // Warm sunlit spring-green hillside backdrop trees framing the valley
    for (const [tx, tz] of [[1096, 128], [1110, 140], [1098, 198], [1114, 186], [1042, 126], [1038, 198]]) {
      const tg = frame(vGroup, tx, eh.level, tz);
      piece(tg, cyl, materials.bark, 0, 2.4, 0, .30, 4.8, .30);
      for (let i = 0; i < 4; i++) {
        const c = piece(tg, plane, redLeafMat, 0, 5.8, 0, 7.2, 7.2, 1);
        c.material = cottLeafMat;
        c.rotation.y = i * pi / 4;
      }
    }
  }
  batch(vGroup);
}
