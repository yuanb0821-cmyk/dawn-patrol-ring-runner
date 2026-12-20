// hud.js — DOM instruments: compass tape, artificial horizon, readouts,
// target arrow and banners.
import * as THREE from 'three';

const $ = id => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hud: $('hud'), speed: $('speed'), alt: $('alt'), vspeed: $('vspeed'),
      throttle: $('throttle-bar'), fuel: $('fuel-bar'), hull: $('hull-bar'),
      gear: $('gear'), flaps: $('flaps'), mission: $('mission-text'),
      score: $('score'), rings: $('rings'), timer: $('timer'),
      warning: $('warning'), banner: $('banner'), arrow: $('target-arrow'),
      compass: $('compass').getContext('2d'), horizon: $('horizon').getContext('2d'),
    };
    this.bannerUntil = 0;
    this.lastStallBeep = 0;
  }

  show() { this.el.hud.classList.remove('hidden'); }

  banner(text, ms = 2200) {
    this.el.banner.textContent = text;
    this.el.banner.classList.remove('hidden');
    this.bannerUntil = performance.now() + ms;
  }

  update(flight, mission, camera, audio) {
    const e = this.el;
    e.speed.textContent = Math.round(flight.speedKt);
    e.alt.textContent = Math.round(flight.altitudeFt).toLocaleString('en-US');
    e.vspeed.textContent = Math.round(flight.vspeed * 196.85 / 10) * 10;
    e.throttle.style.width = `${flight.throttle * 100}%`;
    e.fuel.style.width = `${flight.fuel}%`;
    e.fuel.style.filter = flight.fuel < 18 ? 'hue-rotate(-38deg) saturate(2)' : '';
    e.hull.style.width = `${flight.hull}%`;
    e.gear.textContent = flight.gearDown ? 'DOWN' : 'UP';
    e.gear.className = flight.gearDown ? 'ok' : '';
    e.flaps.textContent = ['UP', 'HALF', 'FULL'][flight.flaps];
    e.mission.textContent = mission.label;
    e.score.textContent = mission.score.toLocaleString('en-US');
    e.rings.textContent = `${Math.min(mission.next, mission.rings.length)}/${mission.rings.length}`;
    const t = Math.floor(mission.time);
    e.timer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

    // Warnings, highest priority first
    let warn = '';
    if (flight.crashed) warn = '';
    else if (flight.stalled) warn = '⚠ STALL';
    else if (!flight.onGround && flight.agl < 55 && flight.vspeed < -7) warn = '⚠ PULL UP';
    else if (flight.fuel <= 0) warn = '⚠ FUEL EMPTY';
    else if (flight.fuel < 15) warn = '⚠ LOW FUEL';
    else if (mission.phase === 'landing' && !flight.gearDown && flight.agl < 160) warn = '⚠ GEAR UP';
    e.warning.textContent = warn;
    e.warning.classList.toggle('hidden', !warn);
    if (warn === '⚠ STALL' && performance.now() - this.lastStallBeep > 650) {
      this.lastStallBeep = performance.now();
      audio?.stallBeep();
    }
    if (performance.now() > this.bannerUntil) e.banner.classList.add('hidden');

    this.drawCompass(flight.headingDeg);
    this.drawHorizon(flight.pitchDeg, flight.rollDeg);
    this.placeArrow(mission.target, camera);
  }

  drawCompass(heading) {
    const g = this.el.compass, W = 420, H = 44;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#eaf4ff'; g.strokeStyle = 'rgba(159,208,255,.8)';
    g.font = 'bold 15px Arial'; g.textAlign = 'center';
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = -70; d <= 70; d += 5) {
      const hdg = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
      const x = W / 2 + (d - (heading % 5)) * 3.4;
      if (x < 8 || x > W - 8) continue;
      if (hdg % 45 === 0) { g.fillText(names[hdg], x, 20); g.beginPath(); g.moveTo(x, 26); g.lineTo(x, 38); g.stroke(); }
      else if (hdg % 15 === 0) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 38); g.stroke(); }
    }
    g.fillStyle = '#ffd23a';
    g.beginPath(); g.moveTo(W / 2 - 7, 2); g.lineTo(W / 2 + 7, 2); g.lineTo(W / 2, 12); g.closePath(); g.fill();
    g.font = 'bold 13px Arial';
    g.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, W / 2, H - 2);
  }

  drawHorizon(pitch, roll) {
    const g = this.el.horizon, S = 150, C = S / 2, R = 68;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.clip();
    g.translate(C, C);
    g.rotate(THREE.MathUtils.degToRad(roll));
    const py = THREE.MathUtils.clamp(pitch, -45, 45) * 1.7;
    g.fillStyle = '#3d7dc4'; g.fillRect(-S, -S + py, S * 2, S);
    g.fillStyle = '#8a6a44'; g.fillRect(-S, py, S * 2, S);
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-S, py); g.lineTo(S, py); g.stroke();
    g.lineWidth = 1.4;
    for (const p of [-20, -10, 10, 20]) {
      const y = py - p * 1.7, w = p % 20 === 0 ? 30 : 18;
      g.beginPath(); g.moveTo(-w, y); g.lineTo(-8, y); g.moveTo(8, y); g.lineTo(w, y); g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(159,208,255,.9)'; g.lineWidth = 2;
    g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.stroke();
    // Fixed aircraft symbol
    g.strokeStyle = '#ffd23a'; g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(C - 40, C); g.lineTo(C - 14, C); g.lineTo(C - 14, C + 8);
    g.moveTo(C + 40, C); g.lineTo(C + 14, C); g.lineTo(C + 14, C + 8);
    g.stroke();
    g.fillStyle = '#ffd23a';
    g.beginPath(); g.arc(C, C, 3.4, 0, Math.PI * 2); g.fill();
  }

  placeArrow(target, camera) {
    const arrow = this.el.arrow;
    if (!target) { arrow.style.display = 'none'; return; }
    const v = target.clone().project(camera);
    const behind = v.z > 1;
    let x = (v.x * 0.5 + 0.5) * innerWidth;
    let y = (-v.y * 0.5 + 0.5) * innerHeight;
    if (behind) { x = innerWidth - x; y = innerHeight - 90; }
    const margin = 64;
    const cx = THREE.MathUtils.clamp(x, margin, innerWidth - margin);
    const cy = THREE.MathUtils.clamp(y, 120, innerHeight - margin);
    const onScreen = !behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.88;
    const angle = onScreen ? -Math.PI / 2
      : Math.atan2(cy - innerHeight / 2, cx - innerWidth / 2);
    arrow.style.display = 'block';
    arrow.style.left = `${cx - 15}px`;
    arrow.style.top = `${cy - 18}px`;
    arrow.style.transform = `rotate(${angle}rad)`;
    arrow.style.opacity = onScreen ? '0.95' : '1';
  }
}
