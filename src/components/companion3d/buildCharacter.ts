import * as THREE from 'three';
import type { Companion3DId } from '../../types/softhour';

export interface CompanionRig {
  root: THREE.Group;
  actor: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftEar?: THREE.Object3D;
  rightEar?: THREE.Object3D;
  tail?: THREE.Object3D;
  leftEye: THREE.Object3D;
  rightEye: THREE.Object3D;
  blushLeft?: THREE.Mesh;
  blushRight?: THREE.Mesh;
  antenna?: THREE.Object3D;
  waterRing: THREE.Mesh;
  dropletGroup: THREE.Group;
  sleepZGroup: THREE.Group;
}

function makeMat(
  color: number | string,
  roughness = 0.78,
  metalness = 0.04,
  extras?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extras,
  });
}

function makeGlossEye(color = 0x161b26): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.08,
    metalness: 0.25,
  });
}

function addEyes(
  head: THREE.Group,
  opts: { x: number; y: number; z: number; r?: number; color?: number; highlight?: boolean }
): { leftEye: THREE.Group; rightEye: THREE.Group } {
  const r = opts.r ?? 0.068;
  const eyeMat = makeGlossEye(opts.color ?? 0x151922);
  const shineMat = makeMat(0xffffff, 0.15, 0.0, { emissive: 0xffffff, emissiveIntensity: 0.45 });
  const eyeGeo = new THREE.SphereGeometry(r, 16, 14);
  const shineGeo = new THREE.SphereGeometry(r * 0.34, 10, 8);

  const makeOne = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * opts.x, opts.y, opts.z);
    const ball = new THREE.Mesh(eyeGeo, eyeMat);
    ball.scale.set(1, 1.08, 0.85);
    g.add(ball);
    if (opts.highlight !== false) {
      const shine = new THREE.Mesh(shineGeo, shineMat);
      shine.position.set(side * -r * 0.22 + r * 0.16, r * 0.28, r * 0.72);
      g.add(shine);
    }
    head.add(g);
    return g;
  };

  return { leftEye: makeOne(-1), rightEye: makeOne(1) };
}

function addBlush(head: THREE.Group, x: number, y: number, z: number, color = 0xf4a5a0) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
  });
  const geo = new THREE.SphereGeometry(0.065, 12, 10);
  const make = (side: -1 | 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(side * x, y, z);
    m.scale.set(1.3, 0.65, 0.42);
    head.add(m);
    return m;
  };
  return { blushLeft: make(-1), blushRight: make(1) };
}

function addEffectProps(root: THREE.Group): {
  waterRing: THREE.Mesh;
  dropletGroup: THREE.Group;
  sleepZGroup: THREE.Group;
} {
  // Expanding water/celebration halo on ground plane
  const ringGeo = new THREE.RingGeometry(0.46, 0.56, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.6,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waterRing = new THREE.Mesh(ringGeo, ringMat);
  waterRing.position.y = 0.03;
  root.add(waterRing);

  // Orbiting little hydration droplets (visible on happy / celebrate)
  const dropletGroup = new THREE.Group();
  const dropGeo = new THREE.OctahedronGeometry(0.06, 1);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: 0,
  });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const drop = new THREE.Mesh(dropGeo, dropMat);
    drop.scale.set(0.75, 1.25, 0.75);
    drop.position.set(Math.cos(angle) * 0.78, 0.85 + (i % 2) * 0.25, Math.sin(angle) * 0.45);
    dropletGroup.add(drop);
  }
  root.add(dropletGroup);

  // Sleepy floating orbs (resembling gentle Z drift above head)
  const sleepZGroup = new THREE.Group();
  const zMat = new THREE.MeshStandardMaterial({
    color: 0xc4b5fd,
    emissive: 0x818cf8,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    transparent: true,
    opacity: 0,
  });
  const zSizes = [0.055, 0.075, 0.095];
  zSizes.forEach((s, i) => {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(s, s * 0.26, 8, 16), zMat);
    orb.position.set(0.32 + i * 0.16, 1.38 + i * 0.2, 0.1);
    orb.rotation.set(0.25, -0.35, 0.3 * i);
    sleepZGroup.add(orb);
  });
  root.add(sleepZGroup);

  return { waterRing, dropletGroup, sleepZGroup };
}

function buildCat(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const fur = makeMat(0xf4d6b8, 0.84, 0.02);
  const cream = makeMat(0xfff7ec, 0.9, 0.0);
  const patch = makeMat(0xd47d57, 0.82, 0.02);
  const innerEar = makeMat(0xeaa49b, 0.88, 0.0);
  const noseMat = makeMat(0xd96c75, 0.3, 0.1);

  // Torso (grounded via body group)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.28, 10, 20), fur);
  torso.position.y = 0.42;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 16), cream);
  belly.position.set(0, 0.39, 0.16);
  belly.scale.set(0.95, 1.1, 0.6);
  body.add(belly);

  // Scarf collar accent
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.055, 10, 24),
    makeMat(0x4f46e5, 0.55, 0.08)
  );
  collar.position.set(0, 0.69, 0);
  collar.rotation.x = Math.PI / 2;
  body.add(collar);

  // Paws
  const pawGeo = new THREE.SphereGeometry(0.11, 14, 12);
  [-1, 1].forEach((s) => {
    const paw = new THREE.Mesh(pawGeo, cream);
    paw.position.set(s * 0.15, 0.08, 0.12);
    paw.scale.set(1, 0.72, 1.25);
    paw.castShadow = true;
    body.add(paw);
  });

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.082, 0.22, 8, 14);
  const lMesh = new THREE.Mesh(armGeo, fur);
  lMesh.position.set(0, -0.11, 0);
  lMesh.castShadow = true;
  leftArm.add(lMesh);
  leftArm.position.set(-0.34, 0.56, 0.04);

  const rMesh = new THREE.Mesh(armGeo, patch);
  rMesh.position.set(0, -0.11, 0);
  rMesh.castShadow = true;
  rightArm.add(rMesh);
  rightArm.position.set(0.34, 0.56, 0.04);

  // Head
  head.position.set(0, 0.96, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 20), fur);
  skull.scale.set(1.12, 0.94, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Calico ear spot
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), patch);
  spot.position.set(0.17, 0.15, 0.06);
  spot.scale.set(1.0, 0.78, 0.9);
  head.add(spot);

  // Muzzle
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), cream);
  muzzle.position.set(0, -0.08, 0.27);
  muzzle.scale.set(1.28, 0.72, 0.75);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), noseMat);
  nose.position.set(0, -0.04, 0.36);
  nose.scale.set(1.2, 0.85, 0.8);
  head.add(nose);

  // Sculpted ears
  const earGeo = new THREE.ConeGeometry(0.12, 0.26, 4);
  const innerGeo = new THREE.ConeGeometry(0.068, 0.17, 4);
  const makeEar = (side: -1 | 1, earMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(side * 0.24, 0.27, 0.0);
    g.rotation.z = side * -0.3;
    g.rotation.y = side * 0.18;
    const outer = new THREE.Mesh(earGeo, earMat);
    outer.position.y = 0.09;
    outer.castShadow = true;
    const inner = new THREE.Mesh(innerGeo, innerEar);
    inner.position.set(0, 0.075, 0.04);
    g.add(outer, inner);
    head.add(g);
    return g;
  };
  const leftEar = makeEar(-1, fur);
  const rightEar = makeEar(1, patch);

  const { leftEye, rightEye } = addEyes(head, { x: 0.145, y: 0.02, z: 0.29 });
  const { blushLeft, blushRight } = addBlush(head, 0.23, -0.06, 0.25);

  // Curved tail
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, -0.22),
    new THREE.Vector3(0.14, 0.3, -0.42),
    new THREE.Vector3(0.22, 0.56, -0.48),
    new THREE.Vector3(0.1, 0.72, -0.38),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.055, 8, false), patch);
  tail.castShadow = true;
  body.add(tail);

  return { leftEar, rightEar, tail, leftEye, rightEye, blushLeft, blushRight };
}

function buildFox(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const russet = makeMat(0xde6f3a, 0.8, 0.02);
  const cream = makeMat(0xfff4e6, 0.9, 0.0);
  const dark = makeMat(0x2d2420, 0.65, 0.05);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.3, 10, 20), russet);
  torso.position.y = 0.43;
  torso.castShadow = true;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), cream);
  chest.position.set(0, 0.48, 0.18);
  chest.scale.set(0.95, 1.05, 0.55);
  body.add(chest);

  const pawGeo = new THREE.CapsuleGeometry(0.085, 0.08, 6, 12);
  [-1, 1].forEach((s) => {
    const p = new THREE.Mesh(pawGeo, dark);
    p.position.set(s * 0.14, 0.08, 0.12);
    p.rotation.x = Math.PI / 2;
    p.castShadow = true;
    body.add(p);
  });

  const armGeo = new THREE.CapsuleGeometry(0.075, 0.22, 8, 14);
  [-1, 1].forEach((s) => {
    const g = s === -1 ? leftArm : rightArm;
    const m = new THREE.Mesh(armGeo, russet);
    m.position.y = -0.11;
    m.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), dark);
    cuff.position.y = -0.22;
    g.add(m, cuff);
    g.position.set(s * 0.32, 0.58, 0.04);
  });

  head.position.set(0, 0.96, 0.03);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), russet);
  skull.scale.set(1.16, 0.92, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Cheek ruffs
  [-1, 1].forEach((s) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), cream);
    cheek.position.set(s * 0.21, -0.07, 0.16);
    cheek.scale.set(1.05, 0.68, 0.85);
    head.add(cheek);
  });

  // Tapered fox snout
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 14), cream);
  snout.position.set(0, -0.07, 0.34);
  snout.rotation.x = Math.PI / 2;
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), makeGlossEye(0x1f1916));
  nose.position.set(0, -0.05, 0.47);
  head.add(nose);

  const earGeo = new THREE.ConeGeometry(0.13, 0.34, 4);
  const tipGeo = new THREE.ConeGeometry(0.075, 0.14, 4);
  const makeEar = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.22, 0.24, 0);
    g.rotation.z = side * -0.28;
    const outer = new THREE.Mesh(earGeo, russet);
    outer.position.y = 0.12;
    outer.castShadow = true;
    const tip = new THREE.Mesh(tipGeo, dark);
    tip.position.y = 0.24;
    g.add(outer, tip);
    head.add(g);
    return g;
  };
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  const { leftEye, rightEye } = addEyes(head, { x: 0.14, y: 0.03, z: 0.28 });
  const { blushLeft, blushRight } = addBlush(head, 0.22, -0.05, 0.23, 0xf29f7e);

  // Fluffy bushy tail with white tip
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.24, -0.22);
  const tBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 10, 16), russet);
  tBase.position.set(0.08, 0.14, -0.18);
  tBase.rotation.set(-0.75, 0, -0.28);
  tBase.castShadow = true;
  const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), cream);
  tTip.position.set(0.14, 0.28, -0.34);
  tailGroup.add(tBase, tTip);
  body.add(tailGroup);

  return { leftEar, rightEar, tail: tailGroup, leftEye, rightEye, blushLeft, blushRight };
}

function buildOwl(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const feather = makeMat(0x7c6858, 0.88, 0.0);
  const belly = makeMat(0xefe2cf, 0.92, 0.0);
  const wingMat = makeMat(0x5d4c3f, 0.82, 0.02);
  const gold = makeMat(0xeab308, 0.32, 0.35);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 20), feather);
  torso.position.y = 0.48;
  torso.scale.set(1.02, 1.15, 0.92);
  torso.castShadow = true;
  body.add(torso);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), belly);
  tummy.position.set(0, 0.44, 0.17);
  tummy.scale.set(0.95, 1.08, 0.65);
  body.add(tummy);

  // Cute talon feet
  [-1, 1].forEach((s) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.18), gold);
    foot.position.set(s * 0.14, 0.04, 0.1);
    foot.castShadow = true;
    body.add(foot);
  });

  // Wings in arm slots
  const wingGeo = new THREE.SphereGeometry(0.18, 16, 14);
  [-1, 1].forEach((s) => {
    const g = s === -1 ? leftArm : rightArm;
    const w = new THREE.Mesh(wingGeo, wingMat);
    w.scale.set(0.45, 1.45, 0.85);
    w.position.set(s * -0.02, -0.14, 0);
    w.rotation.z = s * -0.18;
    w.castShadow = true;
    g.add(w);
    g.position.set(s * 0.35, 0.6, 0.0);
  });

  // Owl head & facial disc
  head.position.set(0, 0.95, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 18), feather);
  skull.scale.set(1.1, 0.92, 0.95);
  skull.castShadow = true;
  head.add(skull);

  [-1, 1].forEach((s) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20), belly);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(s * 0.14, 0.02, 0.27);
    head.add(disc);
  });

  // Tuft ears
  const tuftGeo = new THREE.ConeGeometry(0.085, 0.22, 4);
  const makeTuft = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.24, 0.24, 0.02);
    g.rotation.z = side * -0.42;
    const m = new THREE.Mesh(tuftGeo, wingMat);
    m.position.y = 0.08;
    g.add(m);
    head.add(g);
    return g;
  };
  const leftEar = makeTuft(-1);
  const rightEar = makeTuft(1);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 4), gold);
  beak.rotation.x = Math.PI * 0.65;
  beak.position.set(0, -0.05, 0.34);
  head.add(beak);

  const { leftEye, rightEye } = addEyes(head, { x: 0.14, y: 0.02, z: 0.31, r: 0.082 });

  return { leftEar, rightEar, leftEye, rightEye };
}

function buildBear(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const coat = makeMat(0x8e664b, 0.88, 0.0);
  const muzzleMat = makeMat(0xeed7bd, 0.9, 0.0);
  const noseMat = makeGlossEye(0x2a1f1a);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.26, 12, 22), coat);
  torso.position.y = 0.44;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), muzzleMat);
  belly.position.set(0, 0.42, 0.2);
  belly.scale.set(1.0, 1.05, 0.52);
  body.add(belly);

  [-1, 1].forEach((s) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), coat);
    foot.position.set(s * 0.16, 0.08, 0.13);
    foot.scale.set(1.05, 0.72, 1.25);
    foot.castShadow = true;
    body.add(foot);
  });

  const armGeo = new THREE.CapsuleGeometry(0.1, 0.2, 8, 14);
  [-1, 1].forEach((s) => {
    const g = s === -1 ? leftArm : rightArm;
    const m = new THREE.Mesh(armGeo, coat);
    m.position.y = -0.11;
    m.castShadow = true;
    g.add(m);
    g.position.set(s * 0.37, 0.57, 0.03);
  });

  head.position.set(0, 0.96, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 20), coat);
  skull.scale.set(1.1, 0.98, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), muzzleMat);
  muzzle.position.set(0, -0.08, 0.28);
  muzzle.scale.set(1.18, 0.85, 0.75);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), noseMat);
  nose.position.set(0, -0.03, 0.39);
  nose.scale.set(1.25, 0.85, 0.85);
  head.add(nose);

  const earGeo = new THREE.SphereGeometry(0.12, 16, 14);
  const innerGeo = new THREE.SphereGeometry(0.068, 12, 10);
  const makeEar = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.28, 0.27, -0.02);
    const outer = new THREE.Mesh(earGeo, coat);
    outer.castShadow = true;
    const inner = new THREE.Mesh(innerGeo, muzzleMat);
    inner.position.set(0, 0, 0.075);
    g.add(outer, inner);
    head.add(g);
    return g;
  };
  const leftEar = makeEar(-1);
  const rightEar = makeEar(1);

  const { leftEye, rightEye } = addEyes(head, { x: 0.14, y: 0.04, z: 0.31, r: 0.062 });
  const { blushLeft, blushRight } = addBlush(head, 0.23, -0.05, 0.26, 0xe8998d);

  return { leftEar, rightEar, leftEye, rightEye, blushLeft, blushRight };
}

function buildRobot(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const steel = makeMat(0xcbd5e1, 0.26, 0.72);
  const slate = makeMat(0x334155, 0.45, 0.45);
  const screen = makeMat(0x0f172a, 0.14, 0.25);
  const led = makeMat(0x38bdf8, 0.2, 0.1, { emissive: 0x38bdf8, emissiveIntensity: 1.25 });

  // Rounded chassis
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.42), steel);
  torso.position.y = 0.45;
  torso.castShadow = true;
  body.add(torso);

  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.04), screen);
  chestPanel.position.set(0, 0.48, 0.21);
  body.add(chestPanel);

  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16), led);
  chestCore.rotation.x = Math.PI / 2;
  chestCore.position.set(0, 0.48, 0.22);
  body.add(chestCore);

  [-1, 1].forEach((s) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.24), slate);
    leg.position.set(s * 0.15, 0.1, 0.03);
    leg.castShadow = true;
    body.add(leg);
  });

  // Articulated arms
  [-1, 1].forEach((s) => {
    const g = s === -1 ? leftArm : rightArm;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), slate);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 8, 12), steel);
    arm.position.y = -0.15;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), led);
    hand.position.y = -0.3;
    g.add(joint, arm, hand);
    g.position.set(s * 0.36, 0.62, 0);
  });

  // Head unit
  head.position.set(0, 0.98, 0);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.48), steel);
  box.castShadow = true;
  head.add(box);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.04), screen);
  face.position.set(0, 0.01, 0.24);
  head.add(face);

  // Ear bolts
  [-1, 1].forEach((s) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 14), slate);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(s * 0.35, 0.0, 0);
    head.add(bolt);
  });

  // Glowing LED eyes
  const eyeGeo = new THREE.CapsuleGeometry(0.05, 0.045, 6, 12);
  const lEye = new THREE.Mesh(eyeGeo, led);
  lEye.position.set(-0.14, 0.03, 0.27);
  const rEye = new THREE.Mesh(eyeGeo, led);
  rEye.position.set(0.14, 0.03, 0.27);
  head.add(lEye, rEye);

  // Antenna
  const antenna = new THREE.Group();
  antenna.position.set(0, 0.24, 0);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), slate);
  stem.position.y = 0.11;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), led);
  bulb.position.y = 0.24;
  antenna.add(stem, bulb);
  head.add(antenna);

  return { leftEye: lEye, rightEye: rEye, antenna };
}

function buildAstronaut(body: THREE.Group, head: THREE.Group, leftArm: THREE.Group, rightArm: THREE.Group) {
  const suit = makeMat(0xf1f5f9, 0.56, 0.08);
  const trim = makeMat(0x475569, 0.48, 0.35);
  const orange = makeMat(0xf59e0b, 0.35, 0.38);
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    metalness: 0.85,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });

  // Backpack oxygen tank
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.22), trim);
  pack.position.set(0, 0.49, -0.26);
  pack.castShadow = true;
  body.add(pack);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.24, 10, 20), suit);
  torso.position.y = 0.44;
  torso.castShadow = true;
  body.add(torso);

  const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), trim);
  chestBox.position.set(0, 0.48, 0.28);
  body.add(chestBox);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.09), orange);
  badge.position.set(-0.04, 0.5, 0.285);
  body.add(badge);

  // Boots
  [-1, 1].forEach((s) => {
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.09, 8, 12), trim);
    boot.position.set(s * 0.15, 0.09, 0.08);
    boot.rotation.x = Math.PI / 2;
    boot.castShadow = true;
    body.add(boot);
  });

  // Arms
  [-1, 1].forEach((s) => {
    const g = s === -1 ? leftArm : rightArm;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 8, 14), suit);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.02, 8, 16), orange);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.18;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), trim);
    glove.position.y = -0.24;
    g.add(sleeve, ring, glove);
    g.position.set(s * 0.35, 0.59, 0.02);
  });

  // Helmet
  head.position.set(0, 0.99, 0.0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.37, 26, 22), suit);
  helmet.castShadow = true;
  head.add(helmet);

  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 24), orange);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, -0.26, 0);
  head.add(neckRing);

  // Reflective gold visor dome
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 24, 20, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.45),
    visorMat
  );
  visor.rotation.y = Math.PI * 0.5;
  visor.position.set(0, 0.02, 0.1);
  head.add(visor);

  // Side antenna comm pod
  const antenna = new THREE.Group();
  antenna.position.set(-0.37, 0.02, 0);
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), trim);
  pod.rotation.z = Math.PI / 2;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), orange);
  rod.position.set(-0.02, 0.18, 0);
  antenna.add(pod, rod);
  head.add(antenna);

  // Subtle visor reflection eyes for expression readability
  const { leftEye, rightEye } = addEyes(head, {
    x: 0.11,
    y: 0.04,
    z: 0.365,
    r: 0.036,
    color: 0xffffff,
    highlight: false,
  });

  return { leftEye, rightEye, antenna };
}

export function buildCompanionCharacter(id: Companion3DId): CompanionRig {
  const root = new THREE.Group();
  const actor = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();

  body.add(head, leftArm, rightArm);
  actor.add(body);
  root.add(actor);

  const props = addEffectProps(root);

  let built: Partial<CompanionRig> & { leftEye: THREE.Object3D; rightEye: THREE.Object3D };
  switch (id) {
    case 'fox':
      built = buildFox(body, head, leftArm, rightArm);
      break;
    case 'owl':
      built = buildOwl(body, head, leftArm, rightArm);
      break;
    case 'bear':
      built = buildBear(body, head, leftArm, rightArm);
      break;
    case 'robot':
      built = buildRobot(body, head, leftArm, rightArm);
      break;
    case 'astronaut':
      built = buildAstronaut(body, head, leftArm, rightArm);
      break;
    case 'cat':
    default:
      built = buildCat(body, head, leftArm, rightArm);
      break;
  }

  return {
    root,
    actor,
    body,
    head,
    leftArm,
    rightArm,
    ...built,
    ...props,
  };
}

export function disposeObjectTree(obj: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (child.geometry) geometries.add(child.geometry);
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => materials.add(m));
      } else if (child.material) {
        materials.add(child.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
