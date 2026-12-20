// main.js — Dawn Patrol: Ring Runner. Boot, input, cameras, game loop.
// URL params: ?demo=1 autopilot attract mode · ?shot=1..4 staged screenshots.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildPlane } from './plane.js';
import { Flight } from './flight.js';
import { Mission, RING_COURSE } from './mission.js';
import { Effects } from './effects.js';
import { GameAudio } from './audio.js';
import { Hud } from './hud.js';

const params = new URLSearchParams(location.search);
const DEMO = params.has('demo') || params.has('shot');
const SHOT = Number(params.get('shot') || 0);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('scene'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 12000);
const { clouds } = buildWorld(scene);
const planeParts = buildPlane();
scene.add(planeParts.group);
const flight = new Flight();
const mission = new Mission(scene);
const effects = new Effects(scene);
const audio = new GameAudio();
const hud = new Hud();

let state = DEMO ? 'flying' : 'menu';   // menu | flying | paused | over
let cameraMode = 0;                     // 0 chase, 1 cockpit, 2 wing
let camDist = 21, camYaw = 0, camPitch = 0.16, dragging = false;
const camPos = new THREE.Vector3(46, 16, 430);
let shake = 0, gearAnim = 1, overTimer = 0, propAngle = 0;

// ------------------------------------------------------------ demo staging
function stageAirborne(pos, headingDeg, speed = 62, throttle = 0.82, ringIndex = 0) {
  flight.reset();
  flight.pos.set(...pos);
  flight.quat.setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(headingDeg), 0, 'YXZ'));
  flight.speed = speed; flight.throttle = throttle;
  flight.onGround = false; flight.gearDown = false; gearAnim = 0;
  mission.reset();
  mission.next = ringIndex;
  mission.score = ringIndex * 330;
  mission.rings.forEach((r, i) =>
    mission.styleRing(r, i < ringIndex ? 'done' : i === ringIndex ? 'next' : 'todo'));
  state = 'flying';
}
if (SHOT === 1) stageAirborne([0, 118, -620], 0, 66, 0.85, 0);          // runway behind, ring ahead
else if (SHOT === 2) stageAirborne([-1420, 196, -1400], -58, 64, 0.8, 2); // coast + lighthouse
else if (SHOT === 3) stageAirborne([-620, 392, 980], -108, 70, 0.88, 6);  // high ridge
else if (SHOT === 4) stageAirborne([240, 86, -860], 14, 44, 0.35, 9);     // final approach, gear down
else if (DEMO) stageAirborne([0, 120, -620], 0, 64, 0.85, 0);
if (SHOT === 4) { flight.gearDown = true; gearAnim = 1; flight.flaps = 2; }
if (DEMO) {
  document.getElementById('overlay').style.display = 'none'; hud.show();
  // Snap the chase camera behind the staged aircraft so the first frame is composed.
  const h = THREE.MathUtils.degToRad(flight.headingDeg);
  camPos.set(flight.pos.x - Math.sin(h) * Math.cos(camPitch) * camDist,
             flight.pos.y + Math.sin(camPitch) * camDist + 3.2,
             flight.pos.z + Math.cos(h) * Math.cos(camPitch) * camDist);
}

// ------------------------------------------------------------------- input
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  flight.keys.add(e.code);
  if (state !== 'flying') return;
  if (e.code === 'KeyG' && !flight.onGround) {
    flight.gearDown = !flight.gearDown; audio.gearClunk();
    hud.banner(flight.gearDown ? 'GEAR DOWN' : 'GEAR UP', 900);
  }
  if (e.code === 'KeyF') { flight.flaps = (flight.flaps + 1) % 3; hud.banner(`FLAPS ${['UP', 'HALF', 'FULL'][flight.flaps]}`, 900); }
  if (e.code === 'KeyC') { cameraMode = (cameraMode + 1) % 3; hud.banner(['CHASE CAM', 'COCKPIT CAM', 'WING CAM'][cameraMode], 900); }
  if (e.code === 'KeyP') pauseGame();
  if (e.code === 'KeyR') restart();
});
addEventListener('keyup', e => flight.keys.delete(e.code));
addEventListener('mousemove', e => {
  flight.mouse.x = (e.clientX / innerWidth) * 2 - 1;
  flight.mouse.y = (e.clientY / innerHeight) * 2 - 1;
  flight.mouse.active = state === 'flying' && !dragging &&
    Math.abs(flight.mouse.x) + Math.abs(flight.mouse.y) > 0.24;
  if (dragging) {
    camYaw -= e.movementX * 0.005;
    camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * 0.004, -0.5, 1.1);
  }
});
addEventListener('mousedown', () => { dragging = true; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('wheel', e => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.03, 15, 70); });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function startGame() {
  audio.start();
  flight.reset(); mission.reset();
  cameraMode = 0; camYaw = 0;
  document.getElementById('overlay').style.display = 'none';
  hud.show();
  state = 'flying';
  hud.banner('THROTTLE UP — W', 1800);
}
function restart() {
  if (DEMO) { stageAirborne([0, 120, -620], 0, 64, 0.85, 0); return; }
  startGame();
}
function pauseGame() {
  if (state === 'flying') {
    state = 'paused';
    const ov = document.getElementById('overlay');
    ov.style.display = 'flex';
    ov.querySelector('h1').textContent = 'PAUSED';
    ov.querySelector('.tagline').innerHTML = 'Take a breath, pilot.';
    document.getElementById('start-btn').textContent = '▶  RESUME';
  }
}
document.getElementById('start-btn').addEventListener('click', () => {
  if (state === 'paused') {
    document.getElementById('overlay').style.display = 'none';
    state = 'flying';
  } else startGame();
});

// --------------------------------------------------------------- autopilot
function autopilotInput() {
  const target = mission.target ?? new THREE.Vector3(0, 60, 0);
  const to = target.clone().sub(flight.pos);
  const dist = to.length();
  const desiredYaw = Math.atan2(to.x, -to.z);
  const e = new THREE.Euler().setFromQuaternion(flight.quat, 'YXZ');
  let yawErr = desiredYaw + e.y; // Euler Y is negative heading
  yawErr = Math.atan2(Math.sin(yawErr), Math.cos(yawErr));
  const desiredPitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
  const pitchErr = desiredPitch - flight.pitchDeg * Math.PI / 180;
  const rollTarget = THREE.MathUtils.clamp(-yawErr * 1.5, -0.95, 0.95);
  const rollErr = rollTarget - THREE.MathUtils.degToRad(flight.rollDeg);
  return {
    pitchIn: THREE.MathUtils.clamp(pitchErr * 2.4, -1, 1),
    rollIn: THREE.MathUtils.clamp(rollErr * 2.2, -1, 1),
    yawIn: THREE.MathUtils.clamp(-yawErr * 0.4, -0.5, 0.5),
    throttle: mission.phase === 'landing' && dist < 900 ? 0.32 : 0.86,
  };
}

// ------------------------------------------------------------------- loop
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
let trailTimer = 0;

function handleEvents() {
  for (const ev of flight.events.splice(0)) {
    if (ev === 'takeoff') hud.banner('AIRBORNE ✈', 1400);
    if (ev === 'touchdown') {
      audio.thud(false); shake = Math.max(shake, 0.35);
      effects.burst(tmpV.copy(flight.pos).setY(flight.pos.y - 2), 0xd8cfb8, 26, 9, 0.8, -6);
      const q = flight.touchdownQuality;
      if (mission.phase === 'landing' && flight.speed < 40) {
        const bonus = mission.completeLanding(q, flight.hull, flight.fuel);
        audio.fanfare();
        hud.banner(`LANDED ${q.toUpperCase()} +${bonus}`, 4200);
        state = 'over'; overTimer = 0;
      } else if (q) hud.banner(`TOUCHDOWN — ${q.toUpperCase()}`, 1600);
    }
    if (ev === 'crash' || ev === 'splash') {
      if (ev === 'crash') effects.fireball(flight.pos); else effects.spray(flight.pos);
      audio.thud(true); shake = 1.6;
      hud.banner(ev === 'splash' ? 'DITCHED IN THE SEA' : 'CRASHED', 4200);
      state = 'over'; overTimer = 0;
    }
  }
}

function updateCamera(dt) {
  const p = flight.pos;
  if (cameraMode === 1) {                                   // cockpit
    tmpV.set(0, 1.55, -0.4).applyQuaternion(flight.quat).add(p);
    camera.position.copy(tmpV);
    tmpV2.copy(flight.forward).multiplyScalar(120).add(tmpV);
    camera.up.copy(flight.up);
    camera.lookAt(tmpV2);
    return;
  }
  camera.up.set(0, 1, 0);
  if (cameraMode === 2) {                                   // wing cam
    tmpV.set(8.4, 0.6, 1.2).applyQuaternion(flight.quat).add(p);
    camera.position.lerp(tmpV, 1 - Math.exp(-dt * 14));
    tmpV2.copy(p).addScaledVector(flight.forward, 60);
    camera.lookAt(tmpV2);
    return;
  }
  // Chase cam with mouse-orbit offset; menu gets a slow cinematic orbit.
  const heading = THREE.MathUtils.degToRad(flight.headingDeg);
  const yaw = state === 'menu' ? performance.now() * 0.00012 : heading + Math.PI + camYaw;
  const dist = state === 'menu' ? 52 : camDist;
  const pitch = state === 'menu' ? 0.24 : camPitch;
  if (state === 'menu') {
    tmpV.set(p.x + Math.sin(yaw) * dist, p.y + Math.sin(pitch) * dist + 3.2,
             p.z + Math.cos(yaw) * dist);
  } else {
    tmpV.set(p.x - Math.sin(heading + camYaw) * Math.cos(pitch) * dist,
             p.y + Math.sin(pitch) * dist + 3.2,
             p.z + Math.cos(heading + camYaw) * Math.cos(pitch) * dist);
  }
  camPos.lerp(tmpV, 1 - Math.exp(-dt * (state === 'menu' ? 1.6 : 4.2)));
  camera.position.copy(camPos);
  if (shake > 0.01) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    shake *= Math.exp(-dt * 3.2);
  }
  tmpV2.copy(p).addScaledVector(flight.forward, state === 'menu' ? 0 : 26);
  tmpV2.y += 2.2;
  camera.lookAt(tmpV2);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = performance.now() * 0.001;

  if (state === 'flying') {
    flight.update(dt, DEMO ? autopilotInput() : null);
    handleEvents();
    const result = mission.update(dt, flight.pos, !flight.onGround);
    if (result === 'ring') {
      audio.ring();
      effects.burst(RING_COURSE[mission.next - 1].pos ? new THREE.Vector3(...RING_COURSE[mission.next - 1].pos) : flight.pos,
        0xffd23a, 80, 20, 1.0, -2);
      hud.banner(`RING ${mission.next}/${mission.rings.length} ✓`, 1500);
    } else if (result === 'all-rings') {
      audio.fanfare();
      hud.banner('ALL RINGS CLEAR — LAND HOME', 3200);
    }
    if (DEMO && mission.phase === 'done') restart();
  } else if (state === 'over') {
    overTimer += dt;
    if (overTimer > 4.5 && !DEMO) {
      const ov = document.getElementById('overlay');
      ov.style.display = 'flex';
      ov.querySelector('h1').textContent = flight.crashed ? 'DOWN' : 'MISSION COMPLETE';
      ov.querySelector('.tagline').innerHTML =
        `Score <b>${mission.score.toLocaleString('en-US')}</b> · Rings ${Math.min(mission.next, 10)}/10 · ` +
        `Time ${Math.floor(mission.time / 60)}:${String(Math.floor(mission.time % 60)).padStart(2, '0')}`;
      document.getElementById('start-btn').textContent = '↻  FLY AGAIN';
      state = 'menu';
    }
    if (DEMO && overTimer > 3) restart();
  }

  // Plane visuals
  planeParts.group.position.copy(flight.pos);
  planeParts.group.quaternion.copy(flight.quat);
  const rpm = flight.fuel > 0 ? 0.18 + flight.throttle * 0.82 : 0;
  propAngle += dt * rpm * 95;
  planeParts.prop.rotation.z = propAngle;
  planeParts.disc.material.opacity = rpm * 0.16;
  gearAnim += ((flight.gearDown ? 1 : 0) - gearAnim) * Math.min(1, dt * 2.4);
  planeParts.gear.position.y = (1 - gearAnim) * 1.35;
  planeParts.gear.visible = gearAnim > 0.04;
  planeParts.strobe.visible = (t % 1.1) < 0.07;
  const navBlink = 0.65 + 0.35 * Math.sin(t * 4);
  planeParts.navL.material.color.setRGB(navBlink, 0.1, 0.08);
  planeParts.navR.material.color.setRGB(0.1, navBlink, 0.25);

  // Wingtip vapour under load / at speed
  trailTimer -= dt;
  if (!flight.onGround && flight.speed > 52 && trailTimer <= 0) {
    trailTimer = 0.016;
    for (const s of [-1, 1]) {
      tmpV.set(s * 8.5, -0.35, -0.4).applyQuaternion(flight.quat).add(flight.pos);
      effects.trail(tmpV, Math.min(1, (flight.speed - 48) / 40 + Math.abs(flight.rollDeg) / 90));
    }
  }
  clouds.children.forEach((c, i) => { c.position.x += dt * (1.6 + (i % 5) * 0.35); if (c.position.x > 3600) c.position.x = -3600; });
  effects.update(dt);
  audio.update(flight.throttle, flight.speedKt, state === 'flying' || state === 'over');
  updateCamera(dt);
  if (state !== 'menu') hud.update(flight, mission, camera, audio);
  renderer.render(scene, camera);
}
animate();
