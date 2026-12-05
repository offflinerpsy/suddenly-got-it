import * as THREE from "three";

/**
 * 8-bit robot. Everything is a cube on a grid, nothing is smooth, the clock runs in
* 12 steps a second. 0 stalled · 1 the kick lands · 2 shaking, hardware comes loose
* 3 "I remember everything!" · 4 gets it done.
*/
export type RobotPhase = 0 | 1 | 2 | 3 | 4;

const LAMP = [0xffb44d, 0xff4a2e, 0xffd23c, 0x9bf7bc, 0x9bf7bc] as const;
const GROUND = 0x2f4a3c;
const GRID = 0x24382e;

type V3 = [number, number, number];

export function buildRobot(stage: HTMLDivElement, reduceMotion: MediaQueryList) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  stage.prepend(renderer.domElement);
  stage.dataset.render = "webgl";

  const scene = new THREE.Scene();
  // A straight-on camera: the 8-bit look is a front view, and screen left/right is world left/right.
  const camera = new THREE.OrthographicCamera(-5.2, 5.2, 3.1, -3.1, 0.1, 60);
  camera.position.set(0, 4.4, 14);
  camera.lookAt(0, 1.55, 0);

  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x33473d, 2.5));
  const key = new THREE.DirectionalLight(0xffe6b8, 2.6);
  key.position.set(-5, 9, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8affc8, 1.1);
  rim.position.set(4, 3, -6);
  scene.add(rim);

  // One flat material per colour: the 8-bit look is "no shading gradient inside a face".
  const flat = (color: number) => new THREE.MeshLambertMaterial({ color });
  const M = {
    cream: flat(0xf2dfb8), orange: flat(0xf26a35), deep: flat(0x23362c), engine: flat(0x4b6251),
    brass: flat(0xfab14a), steel: flat(0xc9d3c4), screen: flat(0x101c16), paper: flat(0xf8f3e6), ink: flat(0x1c2a22),
  };
  const lamp = new THREE.MeshBasicMaterial({ color: LAMP[0] });
  const cube = new THREE.BoxGeometry(1, 1, 1);

  function vox(parent: THREE.Object3D, at: V3, material: THREE.Material, size: V3 = [1, 1, 1]) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(at[0], at[1], at[2]);
    mesh.scale.set(size[0], size[1], size[2]);
    parent.add(mesh);
    return mesh;
  }

  // Floor: a slab with a lighter tile grid, drawn as thin raised lines.
  vox(scene, [0, -0.11, 0], flat(GROUND), [11, 0.22, 5.2]);
  for (let i = -5; i <= 5; i += 1) vox(scene, [i, 0.005, 0], flat(GRID), [0.04, 0.01, 5.2]);
  for (let i = -2; i <= 2; i += 1) vox(scene, [0, 0.005, i], flat(GRID), [11, 0.01, 0.04]);

  // A pixel-art pad under the robot, with a ring of lamp tiles.
  const pad = new THREE.Group();
  scene.add(pad);
  vox(pad, [0, 0.04, 0], M.deep, [3.1, 0.08, 3.1]);
  const lampTiles: THREE.Mesh[] = [];
  for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    lampTiles.push(vox(pad, [x * 1.45, 0.1, z * 1.45], lamp, [0.34, 0.06, 0.34]));
  }

  const bot = new THREE.Group();
  scene.add(bot);

  // Feet and legs, parked either side of the console.
  for (const side of [-1, 1]) {
    vox(bot, [side * 0.62, 0.3, 0.12], M.deep, [0.66, 0.46, 0.96]);
    vox(bot, [side * 0.62, 0.58, 0.46], M.orange, [0.5, 0.14, 0.3]);
    vox(bot, [side * 0.62, 0.82, -0.08], M.engine, [0.4, 0.4, 0.4]);
  }
  // Body.
  vox(bot, [0, 1.42, 0], M.orange, [1.4, 0.96, 0.86]);
  vox(bot, [0, 1.46, 0.44], M.deep, [1.1, 0.6, 0.06]);
  for (const x of [-0.3, -0.1, 0.1, 0.3]) vox(bot, [x, 1.56, 0.48], lamp, [0.12, 0.06, 0.02]);
  for (const x of [-0.34, 0, 0.34]) vox(bot, [x, 1.3, 0.48], M.cream, [0.18, 0.06, 0.02]);
  vox(bot, [0, 1.98, 0], M.engine, [0.4, 0.18, 0.4]);

  // Arms hang from the shoulders; the hands are what drops the bolts.
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.8, 1.76, 0);
    vox(arm, [side * 0.06, -0.06, 0], M.brass, [0.22, 0.22, 0.22]);
    vox(arm, [side * 0.2, -0.34, 0], M.cream, [0.26, 0.46, 0.4]);
    vox(arm, [side * 0.2, -0.64, 0], M.orange, [0.3, 0.12, 0.44]);
    vox(arm, [side * 0.2, -0.84, 0.02], M.deep, [0.34, 0.28, 0.38]);
    for (const offset of [-0.1, 0.1]) vox(arm, [side * 0.2 + offset, -1.02, 0.12], M.engine, [0.1, 0.14, 0.14]);
    bot.add(arm);
    return arm;
  });

  const head = new THREE.Group();
  head.position.set(0, 2.12, 0);
  bot.add(head);
  vox(head, [0, 0.5, 0], M.cream, [1.8, 1.1, 1.0]);
  vox(head, [0, 0.52, 0.5], M.orange, [1.5, 0.9, 0.06]);
  vox(head, [0, 0.52, 0.54], M.screen, [1.3, 0.74, 0.04]);
  const eyes = [-0.3, 0.3].map((x) => vox(head, [x, 0.64, 0.58], lamp, [0.22, 0.1, 0.02]));
  const mouth = vox(head, [0, 0.36, 0.58], M.steel, [0.4, 0.05, 0.02]);
  for (const x of [-0.96, 0.96]) {
    vox(head, [x, 0.52, 0], M.deep, [0.14, 0.36, 0.36]);
    vox(head, [x * 1.1, 0.52, 0], M.orange, [0.08, 0.24, 0.24]);
  }
  // Antenna with a pixel bulb.
  vox(head, [-0.6, 1.12, -0.1], M.orange, [0.14, 0.14, 0.14]);
  vox(head, [-0.6, 1.36, -0.1], M.cream, [0.08, 0.36, 0.08]);
  const beacon = vox(head, [-0.6, 1.6, -0.1], lamp, [0.2, 0.2, 0.2]);

  // The console in front of the robot: what it works at when it gets going.
  const desk = new THREE.Group();
  desk.position.set(0, 0, 1.5);
  scene.add(desk);
  vox(desk, [0, 0.42, 0], M.deep, [2.2, 0.16, 0.8]);
  vox(desk, [0, 0.86, -0.14], M.engine, [1.7, 0.78, 0.2]);
  vox(desk, [0, 0.86, -0.02], M.screen, [1.5, 0.6, 0.04]);
  for (const x of [-0.9, 0.9]) vox(desk, [x, 0.2, 0], M.brass, [0.16, 0.5, 0.16]);
  const codeRows: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i += 1) codeRows.push(vox(desk, [-0.36 + (i % 2) * 0.18, 1.08 - i * 0.11, 0.02], lamp, [0.62 + (i % 3) * 0.14, 0.05, 0.02]));
  codeRows.forEach((row) => { row.visible = false; });

  // The report card it holds up at the end.
  const card = new THREE.Group();
  card.visible = false;
  scene.add(card);
  vox(card, [0, 0, 0], M.paper, [0.9, 0.62, 0.04]);
  vox(card, [0, 0.2, 0.03], M.orange, [0.6, 0.07, 0.02]);
  for (let i = 0; i < 3; i += 1) vox(card, [-0.08, 0.06 - i * 0.11, 0.03], M.ink, [0.5 - i * 0.1, 0.05, 0.02]);
  vox(card, [0.3, -0.2, 0.03], M.brass, [0.12, 0.12, 0.02]);

  // The kick: a pixel boot that swings in from off-screen, and a comic burst where it lands.
  const boot = new THREE.Group();
  boot.visible = false;
  scene.add(boot);
  vox(boot, [0, 0, 0], M.deep, [0.9, 0.5, 0.4]);
  vox(boot, [0.5, -0.1, 0], M.deep, [0.7, 0.7, 0.4]);
  vox(boot, [0.5, -0.4, 0], M.brass, [0.8, 0.12, 0.44]);
  vox(boot, [-0.4, 0.3, 0], M.orange, [0.3, 0.24, 0.42]);
  const burst = new THREE.Group();
  burst.visible = false;
  scene.add(burst);
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    vox(burst, [Math.cos(angle) * 0.95, Math.sin(angle) * 0.7, 0], i % 2 ? lamp : M.paper, [0.3 + (i % 3) * 0.1, 0.16, 0.04]);
  }

  // Bolts and nuts that rattle out of the robot. A nut is a ring of six cubes, a bolt a stem with a cap.
  type Debris = { group: THREE.Group; vel: THREE.Vector3; spin: THREE.Vector3; rest: boolean };
  const debris: Debris[] = [];
  const spawn = (kind: "nut" | "bolt") => {
    const group = new THREE.Group();
    if (kind === "nut") {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        vox(group, [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], M.steel, [0.18, 0.18, 0.18]);
      }
    } else {
      vox(group, [0, -0.08, 0], M.steel, [0.14, 0.42, 0.14]);
      vox(group, [0, 0.2, 0], M.brass, [0.28, 0.16, 0.28]);
    }
    group.visible = false;
    scene.add(group);
    debris.push({ group, vel: new THREE.Vector3(), spin: new THREE.Vector3(), rest: false });
  };
  for (let i = 0; i < 10; i += 1) spawn(i % 2 ? "bolt" : "nut");

  let phase: RobotPhase = 0;
  // A real timestamp. -Infinity made age Infinity, sin(Infinity) NaN, and the robot left the frame.
  let phaseStarted = performance.now();
  let held = false;
  let visible = true;
  const PHASE_SECONDS = [1, 0.95, 2.1, 1.7, 2.3];
  const damp = THREE.MathUtils.damp;
  // The clock runs in whole steps: 12 states a second, held between them.
  const STEP = 1000 / 12;
  let lastStep = -1;
  let lastNow = 0;

  function resetDebris() {
    for (const d of debris) { d.group.visible = false; d.rest = false; d.vel.set(0, 0, 0); }
  }

  function frame(now = performance.now()) {
    const raw = Math.max(0, (now - phaseStarted) / 1000);
    const age = held ? PHASE_SECONDS[phase] : Math.min(raw, Number.MAX_SAFE_INTEGER / 1000);
    const t = Math.min(age, PHASE_SECONDS[phase]);
    const step = Math.floor(now / STEP);
    const fresh = step !== lastStep;
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 1 / 12;
    lastStep = step;
    lastNow = now;
    // Quantised clock keeps the shaking "8-bit" instead of buttery.
    const q = Math.floor(age * 12) / 12;
    const live = raw < PHASE_SECONDS[phase];

    const shakeAmp = phase === 2 ? Math.max(0, 1 - t / PHASE_SECONDS[2]) : 0;
    const jolt = phase === 1 ? Math.sin(q * 34) * Math.exp(-q * 5) : 0;
    const bounce = phase === 3 ? Math.abs(Math.sin(q * Math.PI * 6)) * 0.26 * Math.max(0, 1 - t / 1.3) : 0;
    const run = phase === 4;
    const typing = run && fresh ? (step % 2 ? 0.14 : -0.14) : 0;
    const idle = phase === 0 ? Math.sin(q * Math.PI) * 0.04 : 0;
    const hit = phase === 1 ? Math.max(0, 1 - t / 0.95) : 0;

    bot.position.y = idle + bounce + hit * 0.3;
    bot.position.x = shakeAmp ? Math.round(Math.sin(q * 60) * 3) * 0.09 * shakeAmp : hit * 0.28;
    bot.rotation.y = damp(bot.rotation.y, run ? 0.5 : Math.sin(q * 3) * 0.05, 8, dt);
    // Away from the boot, which arrives from screen left: a lean to screen right that springs back.
    bot.rotation.z = shakeAmp ? Math.sin(q * 48) * 0.18 * shakeAmp : -hit * 0.3 + bounce * Math.sin(q * 20) * 0.12;

    // The head lags a beat behind the body, then wobbles.
    head.rotation.z = phase === 0 ? -0.14 : phase === 1 ? -0.26 + jolt * 0.3 : phase === 3 ? -0.08 : shakeAmp ? Math.sin(q * 52) * 0.34 * shakeAmp : 0.1;
    head.rotation.x = run ? 0.36 : phase === 3 ? -0.3 : 0;
    const armTarget = [
      [-0.12, 0.12],
      [-2.3 - jolt * 0.25, 2.3 + jolt * 0.25],
      [-1.4 + shakeAmp * 0.5, 1.4 - shakeAmp * 0.5],
      [-2.05, 2.05],
      [-0.7 + typing, 0.7 - typing],
    ][phase];
    arms[0].rotation.z = damp(arms[0].rotation.z, armTarget[0], 10, dt);
    arms[1].rotation.z = damp(arms[1].rotation.z, armTarget[1], 10, dt);
    arms[0].rotation.x = damp(arms[0].rotation.x, run ? -0.95 : 0, 9, dt);
    arms[1].rotation.x = damp(arms[1].rotation.x, run ? -0.95 : 0, 9, dt);

    // Eyes are 0.1 high and the mouth 0.4 wide: scale relative to that, not to a unit cube.
    const eyeY = phase === 0 ? 0.05 : phase === 2 ? 0.028 : phase >= 3 ? 0.15 : 0.19;
    eyes.forEach((eye) => { eye.scale.y = damp(eye.scale.y, eyeY, 14, dt); });
    mouth.scale.x = 0.4 * (phase >= 3 ? 1.5 : phase === 2 ? 0.4 : phase === 1 ? 0.6 : 0.8);
    const beaconSize = phase >= 1 ? (fresh ? 0.26 : 0.2) : 0.2;
    beacon.scale.set(beaconSize, beaconSize, beaconSize);
    lampTiles.forEach((tile, i) => { const w = (step + i) % 4 === 0 ? 0.46 : 0.34; tile.scale.x = w; tile.scale.z = w; });

    // The boot swings in and back out inside the kick phase.
    const bootIn = phase === 1 ? Math.min(1, t / 0.28) : 0;
    const bootOut = phase === 1 ? Math.max(0, (t - 0.42) / 0.3) : 0;
    boot.visible = phase === 1 && bootOut < 1;
    const swing = bootIn * (1 - bootOut);
    boot.position.set(-4.2 + swing * 3.0, 1.15, 0.6);
    boot.rotation.z = -0.35 + swing * 0.5 - bootOut * 0.5;
    burst.visible = phase === 1 && t > 0.22 && t < 0.62;
    burst.position.set(-1.05, 1.42, 0.9);
    burst.scale.setScalar(0.4 + ((t - 0.22) / 0.4) * 0.9);
    burst.rotation.z = step * 0.4;

    // Phase 2: the robot rattles and the hardware comes loose, one piece per beat.
    if (phase === 2 && fresh && !held) {
      const drop = Math.floor((t / PHASE_SECONDS[2]) * debris.length);
      for (let i = 0; i < Math.min(drop, debris.length); i += 1) {
        const d = debris[i];
        if (!d.group.visible) {
          d.group.visible = true;
          d.group.position.set((i % 2 ? 0.7 : -0.7) + (Math.random() - 0.5) * 0.3, 1.3 + Math.random() * 0.9, 1.1);
          d.vel.set((i % 2 ? 1 : -1) * (1.5 + Math.random() * 1.2), 2.6 + Math.random() * 1.8, 2.2 + Math.random());
          d.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
        }
      }
    }
    for (const d of debris) {
      if (!d.group.visible || d.rest) continue;
      d.vel.y -= 11 * dt;
      d.group.position.addScaledVector(d.vel, dt);
      d.group.rotation.x += d.spin.x * dt;
      d.group.rotation.y += d.spin.y * dt;
      if (d.group.position.y < 0.2) {
        d.group.position.y = 0.2;
        if (Math.abs(d.vel.y) > 1.4) { d.vel.y *= -0.42; d.vel.x *= 0.6; d.vel.z *= 0.6; }
        else { d.vel.set(0, 0, 0); d.rest = true; }
      }
    }

    codeRows.forEach((row, i) => { row.visible = phase === 4 && (held || t > 0.35 + i * 0.24); });
    const cardShown = phase === 4 ? Math.max(0, Math.min(1, (t - 1.15) / 0.6)) : 0;
    card.visible = cardShown > 0;
    card.position.set(1.85, 2.25 + cardShown * 0.45 + (held ? Math.sin(q * Math.PI) * 0.05 : 0), 0.7);
    card.scale.setScalar(0.2 + cardShown * 0.8);
    card.rotation.z = -0.12;

    lamp.color.setHex(LAMP[phase]);
    renderer.render(scene, camera);
    return live || phase === 0 || held;
  }

  let raf = 0;
  function loop(now: number) {
    raf = 0;
    if (frame(now) && canAnimate()) raf = requestAnimationFrame(loop);
  }
  function canAnimate() {
    return visible && !document.hidden && !reduceMotion.matches;
  }
  function sync() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (frame() && canAnimate()) raf = requestAnimationFrame(loop);
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const span = aspect < 1.3 ? 4.0 : 2.75;
    camera.left = -span * aspect;
    camera.right = span * aspect;
    camera.top = span;
    camera.bottom = -span;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
  reduceMotion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  resize();
  frame();

  return {
    setScene(next: number, isHeld: boolean) {
      const nextPhase = next as RobotPhase;
      if (nextPhase !== phase) {
        if (nextPhase < phase || nextPhase === 0) resetDebris();
        phaseStarted = performance.now();
      }
      phase = nextPhase;
      held = isHeld;
      if (isHeld && nextPhase === 2) {
        // A held "shake" tab shows the bolts already on the floor.
        debris.forEach((d, i) => {
          d.group.visible = true;
          d.group.position.set((i % 2 ? 1 : -1) * (1.25 + (i % 3) * 0.55), 0.2, 0.9 + (i % 4) * 0.45);
          d.group.rotation.set(i, i * 0.7, 0);
          d.rest = true;
        });
      }
      sync();
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
