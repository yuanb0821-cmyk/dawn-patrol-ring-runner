// world.js — Aurora Island: terrain, sea, runway, props, sky.
// Everything is procedural; no external assets, no network requests.
import * as THREE from 'three';

export const RUNWAY = { x: 0, zMin: -460, zMax: 460, halfWidth: 26, heading: 0 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Deterministic pseudo-noise from layered trig — same function builds the
// mesh and answers ground-height queries for physics.
export function terrainHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = 14 * Math.sin(x * 0.0042 + 1.7) * Math.cos(z * 0.0036 - 0.6)
        + 9 * Math.sin(x * 0.011 + 0.4) * Math.sin(z * 0.0093 + 2.1)
        + 46 * Math.pow(Math.abs(Math.sin(x * 0.00135 + z * 0.00105 + 0.8)), 3)
        + 30 * Math.pow(Math.abs(Math.cos(z * 0.0016 - x * 0.0007)), 4);
  h += 26;                                   // island plateau above the sea
  h *= 1 - smooth(2100, 3000, d);            // fall away to open water
  h -= 14 * smooth(2300, 3200, d);           // seabed
  // Flatten the airfield plateau around the runway.
  const fx = 1 - smooth(120, 340, Math.abs(x));
  const fz = 1 - smooth(560, 860, Math.abs(z));
  const flat = Math.max(fx * fz, 0);
  return h * (1 - flat) + 2 * flat;          // airfield sits at y = 2
}

function buildTerrain() {
  const SIZE = 6800, SEG = 220;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(0xe6d29a), cGrass = new THREE.Color(0x5da24e),
        cForest = new THREE.Color(0x39703c), cRock = new THREE.Color(0x8a7f74),
        cSnow = new THREE.Color(0xf4f8ff), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const slope = Math.abs(terrainHeight(x + 14, z) - h) + Math.abs(terrainHeight(x, z + 14) - h);
    if (h < 3.2) c.copy(cSand);
    else if (h < 26) c.copy(cGrass).lerp(cForest, smooth(10, 26, h));
    else if (h < 52) c.copy(cForest).lerp(cRock, smooth(30, 52, h));
    else c.copy(cRock).lerp(cSnow, smooth(56, 84, h));
    if (slope > 7) c.lerp(cRock, 0.65);
    const jitter = 0.94 + 0.1 * Math.abs(Math.sin(x * 12.9898 + z * 78.233));
    colors[i * 3] = c.r * jitter; colors[i * 3 + 1] = c.g * jitter; colors[i * 3 + 2] = c.b * jitter;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
}

function buildSea() {
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(9000, 48),
    new THREE.MeshStandardMaterial({ color: 0x1b6f9e, roughness: 0.32, metalness: 0.1,
      transparent: true, opacity: 0.94 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0.4;
  return sea;
}

function canvasTexture(draw, w = 512, h = 512) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRunway() {
  const group = new THREE.Group();
  const tex = canvasTexture((g, w, h) => {
    g.fillStyle = '#33383f'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 900; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    g.fillStyle = '#f5f7fa';
    g.fillRect(14, 0, 7, h); g.fillRect(w - 21, 0, 7, h);          // edge lines
    for (let y = 30; y < h; y += 128) g.fillRect(w / 2 - 5, y, 10, 64); // centreline
    for (let i = 0; i < 8; i++) {                                  // threshold piano keys
      g.fillRect(44 + i * 56, 8, 30, 92);
      g.fillRect(44 + i * 56, h - 100, 30, 92);
    }
    g.font = 'bold 92px Arial'; g.textAlign = 'center';
    g.fillText('36', w / 2, 250);
    g.save(); g.translate(w / 2, h - 160); g.rotate(Math.PI); g.fillText('18', 0, 0); g.restore();
  }, 512, 2048);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(RUNWAY.halfWidth * 2, RUNWAY.zMax - RUNWAY.zMin),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 2.06;
  group.add(strip);

  // Apron + taxiway
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(190, 260),
    new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 1 }));
  apron.rotation.x = -Math.PI / 2; apron.position.set(150, 2.04, 180);
  group.add(apron);

  // Edge lights (emissive spheres, cheap and pretty at dawn)
  const lightGeo = new THREE.SphereGeometry(0.85, 8, 8);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const count = 46;
  const lights = new THREE.InstancedMesh(lightGeo, lightMat, count);
  const m = new THREE.Matrix4();
  let idx = 0;
  for (let i = 0; i < count / 2; i++) {
    const z = RUNWAY.zMin + (i / (count / 2 - 1)) * (RUNWAY.zMax - RUNWAY.zMin);
    m.setPosition(-RUNWAY.halfWidth - 4, 2.8, z); lights.setMatrixAt(idx++, m);
    m.setPosition(RUNWAY.halfWidth + 4, 2.8, z); lights.setMatrixAt(idx++, m);
  }
  group.add(lights);
  return group;
}

function buildBuildings() {
  const group = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.85 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xb5502f, roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.15, metalness: 0.6,
    emissive: 0xffc46b, emissiveIntensity: 0.55 });

  // Two hangars with arched roofs
  for (const z of [90, 250]) {
    const hangar = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(64, 20, 52), wall);
    body.position.y = 10;
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, 52, 18, 1, false, 0, Math.PI), roof);
    arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.position.y = 20;
    arch.scale.y = 1; arch.scale.x = 1;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(46, 17),
      new THREE.MeshStandardMaterial({ color: 0x5a6b7d, roughness: 0.7 }));
    door.position.set(-32.2, 8.5, 0); door.rotation.y = -Math.PI / 2;
    hangar.add(body, arch, door);
    hangar.position.set(175, 2, z);
    group.add(hangar);
  }
  // Control tower
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 46, 10), wall);
  shaft.position.y = 23;
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 9, 10), glass);
  cab.position.y = 50;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(12.5, 6, 10), roof);
  cap.position.y = 57.5;
  tower.add(shaft, cab, cap);
  tower.position.set(120, 2, -60);
  group.add(tower);

  // Village houses scattered on the coast
  const houseWall = [0xf2e3c6, 0xe8b4a0, 0xcfe0ee, 0xf6f0e2].map(c =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 42; i++) {
    const a = rnd() * Math.PI * 2, r = 950 + rnd() * 950;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < 4 || h > 34 || Math.abs(x) < 260) continue;
    const house = new THREE.Group();
    const w = 14 + rnd() * 10, d = 12 + rnd() * 8, hh = 8 + rnd() * 5;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), houseWall[i % 4]);
    box.position.y = hh / 2;
    const top = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 6, 4), roof);
    top.position.y = hh + 3; top.rotation.y = Math.PI / 4;
    house.add(box, top);
    house.position.set(x, h - 0.5, z);
    house.rotation.y = rnd() * Math.PI;
    group.add(house);
  }
  // Lighthouse on the point
  const lh = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(7 - i * 0.7, 7.7 - i * 0.7, 11, 12),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf4f4f4 : 0xd23b2e, roughness: 0.8 }));
    seg.position.y = 5.5 + i * 11;
    lh.add(seg);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lamp.position.y = 58;
  lh.add(lamp);
  lh.position.set(-1650, Math.max(terrainHeight(-1650, -1250), 2), -1250);
  group.add(lh);
  return group;
}

function buildTrees() {
  const COUNT = 900;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.8, 4, 5),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }), COUNT);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(4.4, 13, 7),
    new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1 }), COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let seed = 31, placed = 0, guard = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (placed < COUNT && guard++ < COUNT * 30) {
    const x = (rnd() - 0.5) * 4400, z = (rnd() - 0.5) * 4400;
    const h = terrainHeight(x, z);
    if (h < 4.5 || h > 46 || (Math.abs(x) < 320 && Math.abs(z) < 780)) continue;
    const sc = 0.75 + rnd() * 1.15;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    s.set(sc, sc, sc);
    m.compose(new THREE.Vector3(x, h + 1.6 * sc, z), q, s); trunk.setMatrixAt(placed, m);
    m.compose(new THREE.Vector3(x, h + 9.5 * sc, z), q, s); crown.setMatrixAt(placed, m);
    placed++;
  }
  trunk.count = crown.count = placed;
  const g = new THREE.Group(); g.add(trunk, crown);
  return g;
}

function buildClouds() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1,
    transparent: true, opacity: 0.82, emissive: 0xffd9b0, emissiveIntensity: 0.18 });
  let seed = 97;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) {
    const cloud = new THREE.Group();
    const puffs = 4 + Math.floor(rnd() * 4);
    for (let j = 0; j < puffs; j++) {
      const r = 26 + rnd() * 42;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      puff.position.set(j * 34 - puffs * 17 + rnd() * 16, rnd() * 12, rnd() * 30 - 15);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    const a = rnd() * Math.PI * 2, d = 500 + rnd() * 2600;
    cloud.position.set(Math.cos(a) * d, 330 + rnd() * 260, Math.sin(a) * d);
    group.add(cloud);
  }
  return group;
}

export function buildWorld(scene) {
  // Dawn sky dome with gradient shader
  const sky = new THREE.Mesh(new THREE.SphereGeometry(8500, 32, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x2a5d9e) },
      mid: { value: new THREE.Color(0x9fc8ee) },
      low: { value: new THREE.Color(0xffc98a) },
      sunDir: { value: new THREE.Vector3(0.75, 0.16, -0.45).normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, low, sunDir;
      void main(){ float h = clamp(vDir.y, -0.08, 1.0);
        vec3 col = mix(low, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.18, 0.75, h));
        float s = pow(max(dot(normalize(vDir), sunDir), 0.0), 220.0);
        col += vec3(1.0, 0.72, 0.42) * s * 1.6;
        float glow = pow(max(dot(normalize(vDir), sunDir), 0.0), 6.0);
        col += vec3(1.0, 0.55, 0.28) * glow * 0.28;
        gl_FragColor = vec4(col, 1.0); }`,
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0xc4d9ec, 1600, 7600);

  const sun = new THREE.DirectionalLight(0xffd9a8, 2.6);
  sun.position.set(2400, 620, -1400);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x5d7a52, 0.95));
  scene.add(new THREE.AmbientLight(0xffffff, 0.22));

  scene.add(buildTerrain(), buildSea(), buildRunway(), buildBuildings(), buildTrees());
  const clouds = buildClouds();
  scene.add(clouds);
  return { clouds };
}
