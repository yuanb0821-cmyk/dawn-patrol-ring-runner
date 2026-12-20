// mission.js — the Ring Runner course: ten sky-rings, then land home.
import * as THREE from 'three';

// A scenic loop: climb out over the bay, sweep the coast, thread the
// lighthouse, climb to the ridge, dive home for a runway final.
export const RING_COURSE = [
  { pos: [0, 130, -980],    look: [0, 140, -1600] },
  { pos: [-520, 175, -1520], look: [-1150, 190, -1700] },
  { pos: [-1280, 215, -1620], look: [-1720, 180, -1200] },
  { pos: [-1700, 165, -1080], look: [-1750, 150, -350] },   // past the lighthouse
  { pos: [-1780, 240, -260], look: [-1400, 300, 420] },
  { pos: [-1150, 345, 620],  look: [-420, 380, 1080] },
  { pos: [-260, 405, 1220],  look: [560, 360, 1300] },      // high over the ridge
  { pos: [820, 330, 1180],   look: [1350, 250, 620] },
  { pos: [1420, 235, 420],   look: [1050, 165, -260] },
  { pos: [520, 150, -620],   look: [60, 95, -980] },        // turn onto final
];
export const RING_RADIUS = 30;

export class Mission {
  constructor(scene) {
    this.group = new THREE.Group();
    this.rings = RING_COURSE.map((r, i) => {
      const pos = new THREE.Vector3(...r.pos);
      const look = new THREE.Vector3(...r.look);
      const normal = look.clone().sub(pos).normalize();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(RING_RADIUS, 1.7, 12, 56),
        new THREE.MeshStandardMaterial({ color: 0x37c8e0, emissive: 0x1a7d96,
          emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.85 }));
      torus.position.copy(pos);
      torus.lookAt(look);
      // Inner glow disc so the gate reads clearly in screenshots
      const disc = new THREE.Mesh(new THREE.CircleGeometry(RING_RADIUS - 1, 40),
        new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.1,
          side: THREE.DoubleSide, depthWrite: false }));
      disc.position.copy(pos); disc.lookAt(look);
      this.group.add(torus, disc);
      return { pos, normal, torus, disc, index: i };
    });
    scene.add(this.group);
    this.reset();
  }

  reset() {
    this.next = 0;
    this.score = 0;
    this.time = 0;
    this.phase = 'rings';           // rings -> landing -> done
    this.prevSide = null;
    this.rings.forEach(r => this.styleRing(r, 'todo'));
    if (this.rings[0]) this.styleRing(this.rings[0], 'next');
  }

  styleRing(r, state) {
    const m = r.torus.material;
    if (state === 'next') {
      m.color.set(0xffc21f); m.emissive.set(0xff9500); m.emissiveIntensity = 1.6; m.opacity = 1;
      r.disc.material.color.set(0xffd76a); r.disc.material.opacity = 0.16;
    } else if (state === 'done') {
      m.color.set(0x37e08b); m.emissive.set(0x1d9e5f); m.emissiveIntensity = 0.7; m.opacity = 0.35;
      r.disc.material.opacity = 0.03;
    } else {
      m.color.set(0x37c8e0); m.emissive.set(0x1a7d96); m.emissiveIntensity = 0.9; m.opacity = 0.8;
      r.disc.material.color.set(0x9fe8ff); r.disc.material.opacity = 0.09;
    }
  }

  get target() {
    if (this.phase === 'rings') return this.rings[this.next]?.pos ?? null;
    if (this.phase === 'landing') return new THREE.Vector3(0, 30, 0);
    return null;
  }

  get label() {
    if (this.phase === 'rings')
      return `Fly through ring ${this.next + 1} of ${this.rings.length}`;
    if (this.phase === 'landing') return 'All rings clear — land on runway 36/18';
    return 'Mission complete';
  }

  // Returns 'ring' | 'all-rings' | null when progress happens.
  update(dt, planePos, flying) {
    if (this.phase !== 'done' && flying) this.time += dt;
    // Pulse the active ring.
    const active = this.rings[this.next];
    if (active && this.phase === 'rings') {
      const s = 1 + Math.sin(performance.now() * 0.005) * 0.035;
      active.torus.scale.setScalar(s);
    }
    if (this.phase !== 'rings' || !active) return null;
    const side = Math.sign(planePos.clone().sub(active.pos).dot(active.normal));
    const dist = planePos.distanceTo(active.pos);
    let result = null;
    if (this.prevSide !== null && side !== 0 && side !== this.prevSide && dist < RING_RADIUS + 6) {
      const centreBonus = Math.round(THREE.MathUtils.clamp(1 - dist / RING_RADIUS, 0, 1) * 150);
      this.score += 250 + centreBonus;
      this.styleRing(active, 'done');
      active.torus.scale.setScalar(1);
      this.next++;
      this.prevSide = null;
      if (this.next >= this.rings.length) { this.phase = 'landing'; result = 'all-rings'; }
      else { this.styleRing(this.rings[this.next], 'next'); result = 'ring'; }
    } else {
      this.prevSide = side;
    }
    return result;
  }

  completeLanding(quality, hull, fuel) {
    if (this.phase !== 'landing') return 0;
    const base = { greased: 600, firm: 400, hard: 200, 'off-field': 80 }[quality] ?? 150;
    const bonus = base + Math.round(hull * 2 + fuel);
    this.score += bonus;
    this.phase = 'done';
    return bonus;
  }
}
