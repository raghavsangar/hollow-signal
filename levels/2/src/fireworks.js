import * as THREE from 'three';
import { FLARE, clamp, randomGenerator } from './core.js';

export const FIREWORK_SHELLS = [
  { launch: 0, flight: 1.15, x: -3, y: 32, z: 1, color: 0xffc267 },
  { launch: 1.35, flight: 1.3, x: 5, y: 39, z: -3, color: 0xff694c },
  { launch: 2.7, flight: 1.45, x: -6, y: 44, z: -5, color: 0xffe6a3 },
  { launch: 4.05, flight: 1.15, x: 4, y: 34, z: 5, color: 0xffae51 },
  { launch: 5.4, flight: 1.3, x: -4, y: 41, z: 3, color: 0xff795a },
  { launch: 6.75, flight: 1.45, x: 1, y: 46, z: -2, color: 0xffedb5 },
].map((shell) => ({ ...shell, life: 3.2 }));

export function fireworkCuesBetween(previous, age) {
  return FIREWORK_SHELLS.flatMap((shell, index) => [
    { type: 'launch', time: shell.launch, shell, index },
    { type: 'burst', time: shell.launch + shell.flight, shell, index },
  ]).filter((cue) => cue.time > previous && cue.time <= age).sort((a, b) => a.time - b.time);
}

function rocketPosition(shell, t, target) {
  t = clamp(t, 0, 1);
  return target.set(shell.x * t, 0.3 + shell.y * (1 - (1 - t) ** 1.55), shell.z * t);
}
function starPosition(star, age, target) {
  const drag = (1 - Math.exp(-age * 0.85)) / 0.85;
  return target.copy(star.velocity).multiplyScalar(drag).addScaledVector(star.gravity, age * age);
}

export function createFireworkShow(scene, glowMap) {
  const group = new THREE.Group(); group.name = 'flare-fireworks'; group.visible = false; scene.add(group);
  // Keep the light count stable instead of recompiling forest shaders at every launch.
  const light = new THREE.PointLight(0xffc982, 0, 85, 1.5); light.name = 'firework-sky-light'; scene.add(light);
  const dummy = new THREE.Object3D(), head = new THREE.Vector3(), tail = new THREE.Vector3(), direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), sparkGeometry = new THREE.BoxGeometry(1, 1, 1);
  const shells = FIREWORK_SHELLS.map((shell, index) => {
    const root = new THREE.Group(); root.name = `firework-shell-${index}`; group.add(root);
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(shell.color).multiplyScalar(3),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sparks = new THREE.InstancedMesh(sparkGeometry, material, 96); sparks.name = 'aerial-firework-stars';
    sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sparks.frustumCulled = false; root.add(sparks);
    sparks.position.set(shell.x, shell.y + 0.3, shell.z);
    const random = randomGenerator(93470 + index);
    const stars = Array.from({ length: 96 }, (_, i) => {
      const vertical = 1 - 2 * (i + 0.5) / 96, angle = i * 2.399963 + index;
      const ring = Math.sqrt(1 - vertical * vertical);
      sparks.setColorAt(i, new THREE.Color().setScalar(0.7 + random() * 0.3));
      return { velocity: new THREE.Vector3(Math.cos(angle) * ring, vertical, Math.sin(angle) * ring)
        .multiplyScalar(7 + random() * 6), gravity: new THREE.Vector3(0.12, -1.65, 0),
        life: 2.4 + random() * 0.8, phase: random() * Math.PI * 2 };
    });
    const rocket = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap,
      color: new THREE.Color(shell.color).multiplyScalar(4), depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false }));
    rocket.name = 'firework-rocket'; rocket.scale.setScalar(1.7); root.add(rocket);
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({
      color: new THREE.Color(shell.color).multiplyScalar(2.5), transparent: true,
      opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    trail.name = 'firework-launch-trail'; trail.frustumCulled = false; root.add(trail);
    const flash = new THREE.Sprite(rocket.material.clone()); flash.name = 'firework-burst-flash';
    flash.position.copy(sparks.position); root.add(flash);
    const smoke = Array.from({ length: 2 }, (_, i) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap,
        color: 0x918479, transparent: true, depthWrite: false, rotation: index + i * 1.7 }));
      sprite.name = 'firework-sky-smoke'; root.add(sprite); return sprite;
    });
    return { shell, root, sparks, stars, rocket, trail, flash, smoke };
  });
  function update(game) {
    const flare = game?.flare, age = game ? game.elapsed - flare.burstAt : -1;
    group.visible = flare?.state === 'burning' && age >= 0 && age < FLARE.burn;
    light.intensity = 0;
    if (!group.visible) return;
    group.position.set(flare.x, flare.y, flare.z);
    for (const { shell, root, sparks, stars, rocket, trail, flash, smoke } of shells) {
      const t = age - shell.launch, burstAge = t - shell.flight;
      root.visible = t >= 0 && burstAge < shell.life;
      if (!root.visible) continue;
      rocket.visible = trail.visible = burstAge < 0;
      sparks.visible = flash.visible = burstAge >= 0;
      smoke.forEach((sprite) => { sprite.visible = burstAge >= 0; });
      if (burstAge < 0) {
        rocketPosition(shell, t / shell.flight, rocket.position);
        const points = trail.geometry.attributes.position;
        for (let i = 0; i < points.count; i++) {
          rocketPosition(shell, (t - i * 0.016) / shell.flight, tail);
          points.setXYZ(i, tail.x, tail.y, tail.z);
        }
        points.needsUpdate = true;
        continue;
      }
      sparks.material.opacity = clamp(1 - burstAge / shell.life, 0, 1) ** 0.7;
      stars.forEach((star, i) => {
        starPosition(star, burstAge, head);
        starPosition(star, Math.max(0, burstAge - 0.17), tail);
        direction.copy(head).sub(tail);
        const length = direction.length();
        dummy.position.copy(head).add(tail).multiplyScalar(0.5);
        dummy.quaternion.setFromUnitVectors(up, length > 0.0001 ? direction.divideScalar(length) : up);
        const width = burstAge < star.life ? (0.055 + Math.max(0, Math.sin(burstAge * 29 + star.phase)) * 0.045) : 0;
        dummy.scale.set(width, Math.max(0.09, length), width); dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      });
      sparks.instanceMatrix.needsUpdate = true;
      flash.scale.setScalar(3 + burstAge * 12);
      flash.material.opacity = Math.exp(-burstAge * 9);
      const intensity = 240 * Math.exp(-burstAge * 5);
      if (intensity > light.intensity) {
        light.intensity = intensity; light.position.copy(sparks.position).add(group.position); light.color.set(shell.color);
      }
      smoke.forEach((sprite, i) => {
        sprite.position.copy(sparks.position).add(new THREE.Vector3(burstAge * (0.7 + i), burstAge * 0.4, i * 1.6));
        sprite.scale.setScalar(3 + burstAge * (4 + i));
        sprite.material.opacity = Math.sin(Math.min(1, burstAge / shell.life) * Math.PI) * 0.21;
      });
    }
  }
  return { group, light, update };
}
