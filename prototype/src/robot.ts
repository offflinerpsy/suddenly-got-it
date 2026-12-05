import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** 0 idle · 1 the kick lands · 2 the robot works · 3 it is done and pointing at the result */
export type RobotPhase = 0 | 1 | 2 | 3;

const PHASE_LIGHT = [0xffb44d, 0xff5a3c, 0x9bf7bc, 0x9bf7bc] as const;

export function buildRobot(stage: HTMLDivElement, reduceMotion: MediaQueryList) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);
  stage.dataset.render = "webgl";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const camTarget = new THREE.Vector3(0, 1.55, 0);
  camera.position.set(6.2, 3.9, 9.4);
  camera.lookAt(camTarget);

  scene.add(new THREE.HemisphereLight(0xfff4dc, 0x3d4a46, 2.3));
  const key = new THREE.DirectionalLight(0xffe4b4, 3.4);
  key.position.set(-4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.035;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8affc8, 1.5);
  rim.position.set(3, 4, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7);
  fill.position.set(6, 2, 3);
  scene.add(fill);

  const metal = (color: number, roughness = 0.56) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.22 });
  const glow = new THREE.MeshBasicMaterial({ color: PHASE_LIGHT[0] });
  const cream = metal(0xe9cda2);
  const orange = metal(0xf26a35);
  const deep = metal(0x26382f);
  const engine = metal(0x4b6251);
  const brass = metal(0xfab14a);
  const paper = metal(0xf6f0e4, 0.92);
  const ink = metal(0x1c2a22, 0.8);

  function box(parent: THREE.Object3D, size: [number, number, number], at: [number, number, number], material: THREE.Material, radius = 0.06) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, radius), material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent: THREE.Object3D, radius: number, depth: number, at: [number, number, number], material: THREE.Material, segments = 40) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, segments), material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShadowMaterial({ opacity: 0.34 }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = -0.085;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  const pad = cylinder(scene, 1.78, 0.2, [0, 0.03, 0], deep, 12);
  pad.rotation.y = Math.PI / 12;
  const inner = cylinder(scene, 1.56, 0.11, [0, 0.17, 0], engine, 12);
  inner.rotation.y = Math.PI / 12;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * Math.PI) / 6;
    const latch = box(scene, [0.24, 0.05, 0.11], [1.56 * Math.sin(angle), 0.2, 1.56 * Math.cos(angle)], i % 3 === 0 ? orange : brass, 0.015);
    latch.rotation.y = angle;
  }
  const ringMaterial = new THREE.MeshBasicMaterial({ color: PHASE_LIGHT[0], transparent: true, opacity: 0.5 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.96, 0.015, 10, 96), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  scene.add(ring);
  const pulseMaterial = ringMaterial.clone();
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.022, 8, 80), pulseMaterial);
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.03;
  pulse.visible = false;
  scene.add(pulse);

  const bot = new THREE.Group();
  scene.add(bot);
  for (const x of [-0.43, 0.43]) {
    box(scene, [0.61, 0.29, 0.94], [x, 0.37, 0.11], deep, 0.095);
    box(scene, [0.55, 0.13, 0.31], [x, 0.45, 0.54], orange);
    box(scene, [0.32, 0.42, 0.35], [x, 0.66, -0.07], engine);
    box(scene, [0.26, 0.14, 0.08], [x, 0.32, 0.58], brass, 0.02);
  }
  box(bot, [1.32, 0.94, 0.8], [0, 1.29, 0], orange, 0.13);
  box(bot, [1.05, 0.56, 0.1], [0, 1.33, 0.417], deep, 0.05);
  box(bot, [0.68, 0.18, 0.05], [0, 1.42, 0.475], engine, 0.025);
  for (const x of [-0.24, -0.08, 0.08, 0.24]) box(bot, [0.09, 0.055, 0.03], [x, 1.42, 0.51], glow, 0.01);
  for (const x of [-0.36, 0, 0.36]) box(bot, [0.16, 0.05, 0.05], [x, 1.17, 0.475], cream, 0.015);
  cylinder(bot, 0.27, 0.22, [0, 1.85, 0], engine);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.73, 1.53, 0);
    const joint = cylinder(arm, 0.16, 0.3, [side * 0.1, -0.03, 0], brass, 16);
    joint.rotation.z = Math.PI / 2;
    box(arm, [0.35, 0.62, 0.4], [side * 0.22, -0.34, 0], cream, 0.09);
    box(arm, [0.28, 0.09, 0.43], [side * 0.22, -0.48, 0], orange, 0.026);
    box(arm, [0.32, 0.21, 0.37], [side * 0.22, -0.69, 0.02], deep);
    for (const offset of [-0.09, 0.09]) box(arm, [0.1, 0.18, 0.17], [side * 0.22 + offset, -0.81, 0.1], engine, 0.024);
    bot.add(arm);
    return arm;
  });

  const head = new THREE.Group();
  head.position.set(0, 2.0, 0);
  bot.add(head);
  box(head, [1.75, 1.19, 1.05], [0, 0.53, 0], cream, 0.15);
  box(head, [1.49, 0.88, 0.13], [0, 0.55, 0.52], orange, 0.11);
  box(head, [1.32, 0.72, 0.1], [0, 0.55, 0.6], deep, 0.09);
  box(head, [1.18, 0.6, 0.04], [0, 0.55, 0.66], metal(0x14231a, 0.84), 0.08);
  const eyes = [-0.29, 0.29].map((x) => box(head, [0.205, 0.12, 0.04], [x, 0.65, 0.69], glow, 0.027));
  const mouth = box(head, [0.36, 0.028, 0.035], [0, 0.42, 0.69], metal(0xd3dfac), 0.011);
  for (const x of [-0.92, 0.92]) {
    const ear = cylinder(head, 0.26, 0.17, [x, 0.58, 0], deep, 16);
    ear.rotation.z = Math.PI / 2;
    const cap = cylinder(head, 0.16, 0.18, [x * 1.07, 0.58, 0], orange, 16);
    cap.rotation.z = Math.PI / 2;
  }
  cylinder(head, 0.12, 0.11, [-0.49, 1.16, -0.1], orange, 18);
  const aerial = cylinder(head, 0.028, 0.43, [-0.54, 1.41, -0.11], cream, 14);
  aerial.rotation.z = 0.22;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.091, 16, 10), glow);
  beacon.position.set(-0.59, 1.64, -0.11);
  head.add(beacon);

  // The console: what the robot works at, and where the result appears.
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 0, 1.62);
  consoleGroup.rotation.y = Math.PI;
  scene.add(consoleGroup);
  box(consoleGroup, [1.9, 0.1, 0.62], [0, 0.92, 0], deep, 0.04).rotation.x = -0.34;
  const deskScreen = box(consoleGroup, [1.62, 0.06, 0.46], [0, 1.0, -0.02], engine, 0.02);
  deskScreen.rotation.x = -0.34;
  for (const x of [-0.62, 0.62]) box(consoleGroup, [0.12, 0.9, 0.12], [x, 0.46, 0], brass, 0.03);
  const rows: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i += 1) {
    const row = box(consoleGroup, [0.9 - i * 0.12, 0.012, 0.05], [-0.22, 1.055 + i * 0.004, 0.1 - i * 0.1], glow, 0.004);
    row.rotation.x = -0.34;
    row.visible = false;
    rows.push(row);
  }

  // A ticket the robot hands over when it is done.
  const ticket = new THREE.Group();
  ticket.scale.setScalar(0.001);
  ticket.visible = false;
  scene.add(ticket);
  // Where the raised right hand ends up in world space, with the body turned 0.16 toward the camera.
  const TICKET_AT = new THREE.Vector3(1.72, 2.5, 0.5);
  // The ticket faces the camera, turned a little so it reads as a held object.
  const TICKET_ROTATION = new THREE.Euler(-0.08, 0.62, -0.1);
  box(ticket, [0.74, 0.5, 0.03], [0, 0, 0], paper, 0.03);
  for (let i = 0; i < 3; i += 1) box(ticket, [0.46 - i * 0.08, 0.026, 0.012], [-0.06, 0.12 - i * 0.1, 0.02], i === 0 ? orange : ink, 0.004);
  box(ticket, [0.1, 0.1, 0.012], [0.26, -0.15, 0.02], brass, 0.02);

  const orbit = new THREE.Group();
  orbit.position.y = 1.52;
  scene.add(orbit);
  const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xff7443, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.23, 0.09), sparkMaterial);
    spark.position.set(Math.cos(angle) * 1.8, Math.sin(angle * 1.5) * 0.85, Math.sin(angle) * 1.8);
    spark.rotation.set(angle, -angle, angle);
    orbit.add(spark);
  }

  let phase: RobotPhase = 0;
  let phaseStarted = -Infinity;
  let paused = false;
  let visible = true;
  let elapsed = 0;
  const PHASE_SECONDS = 2.4;
  const damp = THREE.MathUtils.damp;

  function frame(now = performance.now()) {
    const age = (now - phaseStarted) / 1000;
    const live = age < PHASE_SECONDS;
    elapsed = live ? age : elapsed;
    // Idle keeps breathing slowly; a phase that is over settles to its end pose.
    const t = paused ? PHASE_SECONDS : Math.min(age, PHASE_SECONDS);
    const settle = THREE.MathUtils.smootherstep(t, 0, 0.55);
    const breathing = phase === 0 ? Math.sin(now / 760) * 0.022 : Math.sin(now / 1100) * 0.008;
    const jolt = phase === 1 && !paused ? Math.sin(t * 26) * Math.exp(-t * 3.6) : 0;
    const working = phase === 2;
    const typing = working && !paused ? Math.sin(now / 62) : 0;

    bot.position.y = breathing;
    bot.rotation.y = damp(bot.rotation.y, phase === 0 ? Math.sin(now / 2100) * 0.07 : phase === 1 ? 0 : 0.16, 6, 1 / 60);
    head.rotation.z = phase === 0 ? -0.13 + breathing * 0.4 : phase === 1 ? 0.19 + jolt * 0.33 : phase === 3 ? -0.03 : 0.26;
    head.rotation.x = phase === 2 ? 0.34 : 0;
    head.rotation.y = phase === 0 ? -0.14 + breathing : 0;

    const armTarget = [
      [-0.1 + jolt * 0.28, 0.1 - jolt * 0.4],
      [-1.95 - jolt * 0.2, 1.95 + jolt * 0.2],
      [-0.62 + typing * 0.2, 0.62 - typing * 0.2],
      [-0.3, 1.78],
    ][phase];
    arms[0].rotation.z = damp(arms[0].rotation.z, armTarget[0], 9, 1 / 60);
    arms[1].rotation.z = damp(arms[1].rotation.z, armTarget[1], 9, 1 / 60);
    arms[0].rotation.x = damp(arms[0].rotation.x, working ? -0.9 : 0, 8, 1 / 60);
    arms[1].rotation.x = damp(arms[1].rotation.x, working ? -0.9 : 0, 8, 1 / 60);

    const eyeOpen = phase === 0 ? 0.5 : phase === 1 ? 1.6 : 1.18;
    eyes.forEach((eye) => { eye.scale.y = damp(eye.scale.y, eyeOpen, 12, 1 / 60); });
    mouth.scale.x = phase === 3 ? 1.36 : phase === 1 ? 0.5 : phase === 0 ? 0.82 : 1.1;

    ring.rotation.z = now / 4200;
    ring.scale.setScalar(phase === 2 ? 1 + Math.sin(now / 240) * 0.012 : 1);
    orbit.visible = phase === 1;
    orbit.rotation.y = now / 620;
    const travel = (now / 900) % 1;
    pulse.visible = phase >= 1;
    pulse.scale.setScalar(1 + travel * 0.5);
    pulseMaterial.opacity = (1 - travel) * (phase === 3 ? 0.3 : 0.55);

    rows.forEach((row, i) => {
      row.visible = phase >= 2 && (phase === 3 || t > 0.5 + i * 0.28);
      row.material = phase === 3 ? brass : glow;
    });
    deskScreen.material = phase >= 3 ? engine : deskScreen.material;

    const ticketShown = phase === 3 ? settle : 0;
    ticket.visible = ticketShown > 0.001;
    ticket.scale.setScalar(Math.max(0.001, ticketShown));
    // It rises from the console to the hand while it appears, then floats a few millimetres.
    ticket.position.set(TICKET_AT.x, TICKET_AT.y - (1 - ticketShown) * 0.9 + (ticketShown > 0.99 ? Math.sin(now / 900) * 0.03 : 0), TICKET_AT.z);
    ticket.rotation.set(TICKET_ROTATION.x, TICKET_ROTATION.y + (1 - ticketShown) * 0.8 + (ticketShown > 0.99 ? Math.sin(now / 1400) * 0.08 : 0), TICKET_ROTATION.z);

    renderer.render(scene, camera);
    // Idle breathes forever and a held tab keeps its float; a played scene rests once it settles.
    return phase === 0 || paused ? true : live;
  }

  let raf = 0;

  // One rule for every case: draw a frame, and keep drawing while the frame says
  // there is still motion and the page is in a state that allows it.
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
    camera.aspect = width / height;
    // A narrow stage gets a wider lens so the whole robot stays in frame.
    camera.fov = camera.aspect < 1 ? 38 : camera.aspect < 1.5 ? 30 : 26;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
  reduceMotion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  resize();
  frame();

  return {
    setScene(next: number, isPaused: boolean) {
      if (next !== phase) phaseStarted = performance.now();
      if (isPaused) phaseStarted = -Infinity;
      phase = next as RobotPhase;
      paused = isPaused;
      if (isPaused) phaseStarted = performance.now() - PHASE_SECONDS * 1000 * 0.42;
      glow.color.setHex(PHASE_LIGHT[phase]);
      ringMaterial.color.copy(glow.color);
      pulseMaterial.color.copy(glow.color);
      sync();
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
