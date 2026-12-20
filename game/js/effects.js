// effects.js — wingtip vapour trails, ring burst, crash fireball, sea spray.
import * as THREE from 'three';

const MAX = 2600;

export class Effects {
  constructor(scene) {
    this.positions = new Float32Array(MAX * 3);
    this.colors = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.gravity = new Float32Array(MAX);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    // Soft round sprite so particles render as puffs, not squares.
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    const sprite = new THREE.CanvasTexture(c);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 2.2, map: sprite, vertexColors: true, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < MAX; i++) this.positions[i * 3 + 1] = -500;
  }

  spawn(p, v, color, life, gravity = 0) {
    const i = this.head; this.head = (this.head + 1) % MAX;
    this.positions.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.colors.set([color.r, color.g, color.b], i * 3);
    this.life[i] = this.maxLife[i] = life;
    this.gravity[i] = gravity;
  }

  burst(p, color, count = 90, speed = 26, life = 1.1, gravity = -4) {
    const c = new THREE.Color(color);
    for (let n = 0; n < count; n++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.85));
      this.spawn(p, dir, c, life * (0.6 + Math.random() * 0.7), gravity);
    }
  }

  fireball(p) {
    this.burst(p, 0xff7a2a, 170, 34, 1.5, 3);
    this.burst(p, 0xffd23a, 110, 22, 1.0, 4);
    this.burst(p, 0x555b63, 90, 15, 2.6, 6);
  }

  spray(p) { this.burst(p, 0xdff4ff, 160, 24, 1.4, -14); }

  trail(p, strength) {
    if (Math.random() > strength) return;
    const c = new THREE.Color(0xffffff);
    this.spawn(p, new THREE.Vector3((Math.random() - 0.5) * 1.4, -0.6, (Math.random() - 0.5) * 1.4),
      c, 1.15, 0);
  }

  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.positions[i * 3 + 1] = -500; continue; }
      this.vel[i * 3 + 1] += this.gravity[i] * dt;
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
