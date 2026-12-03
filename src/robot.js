import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const stateColors = [0xffb44d, 0xff7443, 0x9bf7bc]
const [standby, impact, done] = stateColors

export function buildRobot(stage, motion) {
  const webgl = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  webgl.setPixelRatio(Math.min(window.devicePixelRatio, 1.65))
  webgl.setClearColor(0x000000, 0)
  webgl.toneMapping = THREE.ACESFilmicToneMapping
  webgl.toneMappingExposure = 1.2
  webgl.shadowMap.enabled = true
  webgl.shadowMap.type = THREE.PCFShadowMap
  stage.prepend(webgl.domElement)
  stage.dataset.render = 'webgl'

  const world = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 35)
  camera.position.set(5.6, 3.8, 8)
  camera.lookAt(0, 1.72, 0)

  world.add(new THREE.HemisphereLight(0xfff7d7, 0x477257, 2.4))
  const key = new THREE.DirectionalLight(0xffe1b0, 3.2)
  key.position.set(-3, 7, 6)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.032
  world.add(key)
  const rim = new THREE.DirectionalLight(0x8affc8, 1.7)
  rim.position.set(2, 3, -4)
  world.add(rim)

  const metal = (color, roughness = .58) => new THREE.MeshStandardMaterial({ color, roughness, metalness: .2 })
  const light = new THREE.MeshBasicMaterial({ color: standby })
  const cream = metal(0xe5c494)
  const orange = metal(0xf26a35)
  const deep = metal(0x294033)
  const engine = metal(0x4b6251)
  const brass = metal(0xfab14a)
  const teeth = metal(0xd3dfac)

  function box(parent, dimensions, position, material, radius = .06) {
    const object = new THREE.Mesh(new RoundedBoxGeometry(...dimensions, 3, radius), material)
    object.position.set(...position)
    object.castShadow = true
    object.receiveShadow = true
    parent.add(object)
    return object
  }

  function cylinder(parent, radius, depth, x, y, z, material, segments = 48) {
    const object = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, segments), material)
    object.position.set(x, y, z)
    object.receiveShadow = true
    object.castShadow = true
    parent.add(object)
    return object
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .36 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -.08
  shadow.receiveShadow = true
  world.add(shadow)
  const grid = new THREE.GridHelper(16, 32, 0x8aa991, 0x6c8c72)
  grid.material.transparent = true
  grid.material.opacity = .22
  grid.position.y = -.07
  world.add(grid)

  const pad = cylinder(world, 1.73, .19, 0, .03, 0, deep, 12)
  pad.rotation.y = Math.PI / 12
  cylinder(world, 1.52, .11, 0, .16, 0, engine, 12).rotation.y = Math.PI / 12
  for (let index = 0; index < 12; index++) {
    const angle = index * Math.PI / 6
    const latch = box(world, [.24, .052, .11], [1.53 * Math.sin(angle), .19, 1.53 * Math.cos(angle)], index % 3 === 0 ? orange : brass, .015)
    latch.rotation.y = angle
  }
  const ringMaterial = new THREE.MeshBasicMaterial({ color: standby, transparent: true, opacity: .50 })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.91, .014, 10, 80), ringMaterial)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = .02
  world.add(ring)
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(1.7, .022, 8, 72), ringMaterial.clone())
  pulse.rotation.x = -Math.PI / 2
  pulse.position.y = .025
  world.add(pulse)

  const bot = new THREE.Group()
  world.add(bot)
  for (const x of [-.43, .43]) {
    box(world, [.61, .29, .94], [x, .37, .11], deep, .095)
    box(world, [.55, .13, .31], [x, .45, .54], orange)
    box(world, [.32, .42, .35], [x, .66, -.07], engine)
    box(world, [.26, .14, .08], [x, .32, .58], brass, .02)
  }

  box(bot, [1.32, .94, .8], [0, 1.29, 0], orange, .13)
  box(bot, [1.05, .56, .10], [0, 1.33, .417], deep, .05)
  box(bot, [.68, .18, .05], [0, 1.42, .475], engine, .025)
  for (const x of [-.24, -.08, .08, .24]) box(bot, [.09, .055, .03], [x, 1.42, .51], light, .01)
  for (const x of [-.36, 0, .36]) box(bot, [.16, .05, .05], [x, 1.17, .475], cream, .015)
  cylinder(bot, .27, .22, 0, 1.85, 0, engine)

  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group()
    arm.position.set(side * .73, 1.53, 0)
    const joint = cylinder(arm, .16, .30, side * .10, -.03, 0, brass, 16)
    joint.rotation.z = Math.PI / 2
    box(arm, [.35, .62, .40], [side * .22, -.34, 0], cream, .09)
    box(arm, [.28, .09, .43], [side * .22, -.48, 0], orange, .026)
    box(arm, [.32, .21, .37], [side * .22, -.69, .02], deep)
    for (const offset of [-.09, .09]) {
      box(arm, [.1, .18, .17], [side * .22 + offset, -.81, .10], engine, .024)
    }
    bot.add(arm)
    return arm
  })

  const head = new THREE.Group()
  head.position.set(0, 2.0, 0)
  bot.add(head)
  box(head, [1.75, 1.19, 1.05], [0, .53, 0], cream, .15)
  box(head, [1.49, .88, .13], [0, .55, .52], orange, .11)
  box(head, [1.32, .72, .10], [0, .55, .60], deep, .09)
  box(head, [1.18, .60, .04], [0, .55, .66], metal(0x14231a, .84), .08)
  const eyes = [-.29, .29].map(x => box(head, [.205, .12, .04], [x, .65, .69], light, .027))
  const mouth = box(head, [.36, .028, .035], [0, .42, .69], teeth, .011)
  for (const x of [-.92, .92]) {
    const ear = cylinder(head, .26, .17, x, .58, 0, deep, 16)
    ear.rotation.z = Math.PI / 2
    const cap = cylinder(head, .16, .18, x * 1.07, .58, 0, orange, 16)
    cap.rotation.z = Math.PI / 2
  }

  cylinder(head, .12, .11, -.49, 1.16, -.10, orange, 18)
  const aerial = cylinder(head, .028, .43, -.54, 1.41, -.11, cream, 14)
  aerial.rotation.z = .22
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.091, 16, 10), light)
  beacon.position.set(-.59, 1.64, -.11)
  head.add(beacon)

  const orbit = new THREE.Group()
  orbit.position.y = 1.52
  world.add(orbit)
  const stars = new THREE.MeshBasicMaterial({ color: impact, transparent: true, opacity: .88 })
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4
    const part = new THREE.Mesh(new THREE.BoxGeometry(.09, .23, .09), stars)
    part.position.set(Math.cos(angle) * 1.75, Math.sin(angle * 1.5) * .85, Math.sin(angle) * 1.75)
    part.rotation.set(angle, -angle, angle)
    orbit.add(part)
  }

  let phase = 0
  let start = -Infinity
  let visible = true

  function draw(time = performance.now()) {
    const age = (time - start) / 1000
    const active = !motion.matches && age < 2.3
    const breathing = active ? Math.sin(time / 520) * .025 : 0
    const jolt = active && phase === 1 ? Math.sin(age * 23) * Math.exp(-age * 3.8) : 0
    bot.position.y = breathing
    arms[0].rotation.z = phase === 2 ? -.26 : -.10 + jolt * .28
    arms[1].rotation.z = phase === 2 ? 1.05 + breathing * 2 : .10 - jolt * .4
    head.rotation.z = (phase === 0 ? -.13 : phase === 1 ? .19 : -.025) + jolt * .33
    head.rotation.y = phase === 0 ? -.14 + breathing : breathing
    eyes.forEach(eye => { eye.scale.y = phase === 0 ? .52 : phase === 1 ? 1.65 : 1.15 })
    mouth.scale.x = phase === 2 ? 1.34 : phase === 1 ? .52 : .82
    bot.rotation.y = active ? Math.sin(time / 1700) * .075 : 0
    orbit.visible = phase === 1
    orbit.rotation.y = active ? age * 1.45 : .23
    pulse.visible = phase === 1 || phase === 2
    const travel = active ? (age * .58) % 1 : .35
    pulse.scale.setScalar(1 + travel * .45)
    pulse.material.opacity = (1 - travel) * .52
    webgl.render(world, camera)
    if (!active) webgl.setAnimationLoop(null)
  }

  function syncLoop() {
    const moving = performance.now() - start < 2300
    webgl.setAnimationLoop(visible && !document.hidden && !motion.matches && moving ? draw : null)
    if (visible) draw()
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect()
    if (!width || !height) return
    const vertical = Math.max(4.7, 4.5 * height / width)
    const horizontal = vertical * width / height
    camera.left = -horizontal / 2
    camera.right = horizontal / 2
    camera.top = vertical / 2
    camera.bottom = -vertical / 2
    camera.updateProjectionMatrix()
    webgl.setSize(width, height, false)
    draw()
  }

  new ResizeObserver(resize).observe(stage)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    syncLoop()
  }).observe(stage)
  motion.addEventListener('change', syncLoop)
  document.addEventListener('visibilitychange', syncLoop)
  resize()
  syncLoop()

  return {
    setScene(scene, paused) {
      if (phase !== scene) start = performance.now()
      if (paused) start = -Infinity
      phase = scene
      light.color.setHex(stateColors[phase] ?? done)
      ringMaterial.color.copy(light.color)
      pulse.material.color.copy(light.color)
      syncLoop()
    },
  }
}
