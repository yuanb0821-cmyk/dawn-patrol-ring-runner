// plane.js — "Kestrel", an original single-prop sport plane built from primitives.
// Nose points along -Z, wings along X, up is +Y.
import * as THREE from 'three';

export function buildPlane() {
  const plane = new THREE.Group();
  const paint  = new THREE.MeshStandardMaterial({ color: 0xf3f6fa, roughness: 0.35, metalness: 0.25 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xd63a2c, roughness: 0.4,  metalness: 0.2 });
  const navy   = new THREE.MeshStandardMaterial({ color: 0x1d3a5f, roughness: 0.45, metalness: 0.3 });
  const dark   = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.6,  metalness: 0.4 });
  const glass  = new THREE.MeshStandardMaterial({ color: 0x8fd2ff, roughness: 0.08, metalness: 0.7,
                   transparent: true, opacity: 0.82, emissive: 0xffb45e, emissiveIntensity: 0.35 });

  // Fuselage: lathe profile, nose at -Z
  const profile = [
    [0.02, -5.4], [0.55, -5.1], [0.95, -4.2], [1.12, -2.6], [1.18, -0.8],
    [1.1, 1.2], [0.88, 3.0], [0.58, 4.6], [0.3, 5.8], [0.05, 6.6],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  const fuselage = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), paint);
  fuselage.rotation.x = Math.PI / 2; // lathe axis Y -> Z
  plane.add(fuselage);

  // Red cheatline stripe
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.02, 4.6, 22, 1, true), accent);
  stripe.rotation.x = Math.PI / 2; stripe.position.z = -0.4; stripe.scale.y = 1;
  plane.add(stripe);

  // Engine cowling + spinner + propeller
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.08, 1.5, 22), navy);
  cowl.rotation.x = Math.PI / 2; cowl.position.z = -4.55;
  plane.add(cowl);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 16), accent);
  spinner.rotation.x = -Math.PI / 2; spinner.position.z = -5.85;
  plane.add(spinner);

  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.34, 3.1, 0.09);
  bladeGeo.translate(0, 1.75, 0);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, dark);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    blade.rotation.y = 0.32;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.5 }));
    tip.position.y = 3.05;
    blade.add(tip);
    prop.add(blade);
  }
  prop.position.z = -5.45;
  plane.add(prop);
  // Translucent prop disc that fades in with RPM
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.35, 40),
    new THREE.MeshBasicMaterial({ color: 0xcfd8e2, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false }));
  disc.position.z = -5.5;
  plane.add(disc);

  // Canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.02, 20, 14), glass);
  canopy.scale.set(0.86, 0.72, 1.9);
  canopy.position.set(0, 0.78, -0.7);
  plane.add(canopy);

  // Main wing (low wing) with red tips + aileron hints
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-8.6, 0.55); wingShape.lineTo(-1.1, 1.35); wingShape.lineTo(1.1, 1.35);
  wingShape.lineTo(8.6, 0.55); wingShape.lineTo(8.6, -0.75); wingShape.lineTo(-8.6, -0.75);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.22, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, paint);
  wing.position.set(0, -0.42, -0.55);
  plane.add(wing);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 1.34), accent);
    tip.position.set(s * 7.85, -0.42, -0.62);
    plane.add(tip);
  }

  // Tail: horizontal stabiliser + fin + rudder stripe
  const stab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 1.5), paint);
  stab.position.set(0, 0.32, 5.55);
  plane.add(stab);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(2.3, 0.25); finShape.lineTo(1.55, 2.5);
  finShape.lineTo(0.45, 2.55); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.18, bevelEnabled: false });
  const fin = new THREE.Mesh(finGeo, accent);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.09, 0.35, 3.9);
  plane.add(fin);

  // Landing gear (retractable): nose wheel + two mains
  const gear = new THREE.Group();
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xb9c4d0, roughness: 0.35, metalness: 0.8 });
  function wheel(x, z, r) {
    const g = new THREE.Group();
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), strutMat);
    strut.position.y = -0.75;
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.42, 10, 18), dark);
    tyre.rotation.y = Math.PI / 2; tyre.position.y = -1.5;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.22, 12), strutMat);
    hub.rotation.z = Math.PI / 2; hub.position.y = -1.5;
    g.add(strut, tyre, hub);
    g.position.set(x, -0.55, z);
    return g;
  }
  gear.add(wheel(0, -3.6, 0.42), wheel(-2.1, -0.1, 0.55), wheel(2.1, -0.1, 0.55));
  plane.add(gear);

  // Navigation lights: red left, green right, white tail + strobe
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a1e }));
  navL.position.set(-8.65, -0.35, -0.6);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x2aff5e }));
  navR.position.set(8.65, -0.35, -0.6);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(0, 2.95, 5.5);
  plane.add(navL, navR, strobe);

  // Exhaust stubs
  for (const s of [-1, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.8, 8), dark);
    ex.rotation.x = Math.PI / 2.4;
    ex.position.set(s * 0.85, -0.75, -3.9);
    plane.add(ex);
  }

  return { group: plane, prop, disc, gear, strobe, navL, navR };
}
