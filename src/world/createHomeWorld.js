import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGuide, createIslands } from './islands.js';
import { distanceFor, flightWindow, journeyAt, popEase, smooth } from './journey.js';

// One stop per page section. `turn` and `tilt` place the camera; `guide` places the robot,
// measured in island radii: right, up and toward the camera.
const STOPS = {
  home: { build: 'studio', at: [0, 0, 0], turn: 0.42, tilt: 0.34, guide: [-0.6, 0.62, 0.5], sky: [0x081422, 0x2f8577, 0x0d2a35], light: 0xffe3b0, cloud: 0xbfe6dc },
  about: { build: 'garden', at: [46, -8, -74], turn: -0.35, tilt: 0.3, guide: [0.72, 0.62, 0.35], sky: [0x1b1238, 0xb0597a, 0x3a1f4a], light: 0xffc9a3, cloud: 0xffd3dc },
  experience: { build: 'harbour', at: [-8, -20, -150], turn: 0.55, tilt: 0.24, guide: [0.74, 0.5, 0.3], sky: [0x051c33, 0x2b8fa8, 0x07304a], light: 0xfff0cf, cloud: 0xc9f1fa },
  chat: { build: 'chat', at: [40, -30, -222], turn: -0.3, tilt: 0.24, guide: [-0.72, 0.15, 0.55], sky: [0x0a211c, 0x4b9c63, 0x0d3328], light: 0xf4ffd2, cloud: 0xd5f5cf },
  qevent: { build: 'event', at: [2, -38, -290], turn: 0.3, tilt: 0.22, guide: [0.82, 0.35, 0.4], sky: [0x2a1216, 0xc06a3c, 0x43201f], light: 0xffd49a, cloud: 0xffe0bd },
  medify: { build: 'clinic', at: [42, -46, -358], turn: -0.26, tilt: 0.24, guide: [-0.8, 0.78, 0.2], sky: [0x05262a, 0x2f9d8b, 0x083d3f], light: 0xf2fff4, cloud: 0xcdf5ea },
  qkart: { build: 'shop', at: [0, -54, -426], turn: 0.34, tilt: 0.28, guide: [-0.85, 0.1, 0.5], sky: [0x191236, 0x7a62cf, 0x2a1e58], light: 0xffe6f2, cloud: 0xe2d8ff },
  drive: { build: 'planet', at: [44, -64, -498], turn: 0, tilt: 0.12, guide: [0.8, 0.85, 0.3], sky: [0x1a1336, 0xe07a52, 0x4a2140], light: 0xffcf9a, cloud: 0xffd2b8 },
  toolkit: { build: 'toolkit', at: [88, -76, -572], turn: 0.15, tilt: 0.16, guide: [-0.78, -0.42, 0.55], sky: [0x071326, 0x3b6fa0, 0x0b2340], light: 0xe6f2ff, cloud: 0xcfe2f8 },
  contact: { build: 'lighthouse', at: [44, -86, -646], turn: -0.36, tilt: 0.26, guide: [0.7, 0.42, 0.5], sky: [0x211a44, 0xdf7f68, 0x46264f], light: 0xffd9a8, cloud: 0xffdccb },
};

const skyVertex = 'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const skyFragment = `
varying vec3 vDir; uniform vec3 uTop,uHorizon,uDeep; uniform float uTime;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 d=normalize(vDir); float h=d.y;
  vec3 col=h>0.?mix(uHorizon,uTop,pow(smoothstep(0.,.55,h),.7)):mix(uHorizon,uDeep,pow(smoothstep(0.,.7,-h),.65));
  vec2 sea=d.xz/(abs(h)+.12);
  float bank=noise(sea*.8+uTime*.015)*.6+noise(sea*2.1-uTime*.02)*.4;
  col=mix(col,uHorizon*1.15,smoothstep(.5,.9,bank)*smoothstep(0.,.12,abs(h))*(1.-smoothstep(.2,.7,abs(h)))*(h>0.?.22:.5));
  vec2 sp=d.xz/(1.+abs(h))*70.; vec2 cell=floor(sp); float r=hash(cell);
  float star=(1.-smoothstep(0.,.14,length(fract(sp)-.5-(vec2(hash(cell+3.),hash(cell+9.))-.5)*.6)))*step(.88,r);
  col+=vec3(.95,1.,.95)*star*(.5+.5*sin(uTime*(1.+r*2.)+r*60.))*smoothstep(.12,.5,h)*.85;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createHomeWorld({ canvas, stages, skills, onReady }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = window.matchMedia('(pointer: coarse)').matches;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2f8577, 60, 230);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 520);
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.04);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.38;

  const owned = new Set([environment]);
  const own = (item) => { owned.add(item); return item; };
  const flat = own(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  const glossy = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.04 }));
  const glow = (color) => own(new THREE.MeshBasicMaterial({ color }));
  const dotCanvas = document.createElement('canvas');
  dotCanvas.width = dotCanvas.height = 64;
  const dotContext = dotCanvas.getContext('2d');
  const fade = dotContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.3, 'rgba(255,255,255,.5)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  dotContext.fillStyle = fade; dotContext.fillRect(0, 0, 64, 64);
  const dotTexture = own(new THREE.CanvasTexture(dotCanvas));
  const sprite = (color, size, opacity) => {
    const item = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: dotTexture, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    item.scale.setScalar(size);
    return item;
  };

  /* Sky, light and clouds */
  const first = STOPS[stages[0].id];
  const skyUniforms = { uTop: { value: new THREE.Color(first.sky[0]) }, uHorizon: { value: new THREE.Color(first.sky[1]) }, uDeep: { value: new THREE.Color(first.sky[2]) }, uTime: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, depthTest: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x334455, 1.5);
  const sun = new THREE.DirectionalLight(first.light, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xc6f36a, 1.4);
  scene.add(hemisphere, sun, sun.target, rim, rim.target);

  const PUFFS = 5;
  const BANKS = 46;
  const cloudMaterial = own(new THREE.MeshStandardMaterial({ color: first.cloud, flatShading: true, roughness: 1, transparent: true, opacity: 0.93 }));
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cloudMaterial, PUFFS * BANKS);
  clouds.frustumCulled = false;
  let seed = 41;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const path = stages.map(({ id }) => new THREE.Vector3(...STOPS[id].at));
  const banks = Array.from({ length: BANKS }, (_, i) => {
    const near = path[Math.floor(i / BANKS * path.length)];
    // Clouds stay on the same side as the island, away from the words.
    const stop = Math.floor(i / BANKS * path.length);
    const side = stages[stop].element.classList.contains('island-left') ? -1 : 1;
    const angle = (side > 0 ? 0 : Math.PI) + (random() - 0.5) * 2.5;
    const reach = 12 + random() * 30;
    // Keep clouds beside and below the islands, never between them and the camera.
    return { x: near.x + Math.cos(angle) * reach, y: near.y - 9 - random() * 9 + (reach > 28 ? random() * 14 : 0), z: near.z - 4 + Math.sin(angle) * reach * 0.8, size: 1.6 + random() * 2.6, phase: random() * 6, puffs: Array.from({ length: PUFFS }, (__, k) => [(k - 2) * 0.72, random() * 0.25 - Math.abs(k - 2) * 0.12, (random() - 0.5) * 0.6, 1 - Math.abs(k - 2) * 0.24 + random() * 0.15]) };
  });
  scene.add(clouds);
  const dummy = new THREE.Object3D();
  function moveClouds(t, clear, floor) {
    // Clouds melt away unless they are beyond the island, so none drifts in front of the words.
    // On tall screens the words sit below the island, so clouds move up behind it.
    const lift = width < height ? 9 : 0;
    banks.forEach((bank, i) => {
      const away = Math.hypot(bank.x - camera.position.x, bank.y - camera.position.y, bank.z - camera.position.z);
      const show = smooth((away - clear * 1.02) / (clear * 0.35)) * (lift ? smooth((bank.y + lift - floor) / 3) : 1);
      bank.puffs.forEach(([x, y, z, size], k) => {
        dummy.position.set(bank.x + x * bank.size + Math.sin(t * 0.06 + bank.phase) * 3, bank.y + lift + y * bank.size + Math.sin(t * 0.3 + bank.phase) * 0.2, bank.z + z * bank.size);
        dummy.scale.set(size * bank.size, size * bank.size * 0.62, size * bank.size * 0.8).multiplyScalar(show);
        dummy.rotation.y = bank.phase + k;
        dummy.updateMatrix();
        clouds.setMatrixAt(i * PUFFS + k, dummy.matrix);
      });
    });
    clouds.instanceMatrix.needsUpdate = true;
  }

  /* Floating specks wrap around the camera, on the graphics chip. */
  const SPECKS = 170;
  const speckGeometry = new THREE.BufferGeometry();
  speckGeometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: SPECKS * 3 }, random), 3));
  const speckUniforms = { uTime: skyUniforms.uTime, uEye: { value: new THREE.Vector3() }, uSize: { value: 8 } };
  const specks = new THREE.Points(speckGeometry, new THREE.ShaderMaterial({
    uniforms: speckUniforms,
    vertexShader: 'uniform float uTime,uSize; uniform vec3 uEye; varying float vGlow; void main(){vec3 box=vec3(46.,34.,46.);vec3 p=position*box+vec3(sin(uTime*.3+position.y*40.),uTime*.35,cos(uTime*.25+position.x*40.));p=mod(p-uEye+box*.5,box)-box*.5+uEye;vGlow=pow(.5+.5*sin(uTime*(.8+position.x)+position.z*70.),2.);vec4 mv=viewMatrix*vec4(p,1.);float far=-mv.z;vGlow*=smoothstep(2.,8.,far)*(1.-smoothstep(28.,42.,far));gl_PointSize=clamp(uSize*10./max(far,1.),1.,uSize);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying float vGlow; void main(){float a=1.-smoothstep(0.,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,1.,.82,a*a*vGlow*.8);}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  specks.frustumCulled = false;
  scene.add(specks);

  /* Islands */
  const builders = createIslands({ flat, glossy, glow, sprite, own });
  const stops = stages.map(({ id, slot }, index) => {
    const config = STOPS[id];
    const island = builders[config.build](skills);
    const holder = new THREE.Group();
    holder.position.set(...config.at);
    holder.add(island.group);
    scene.add(holder);
    island.props.forEach((prop) => prop.scale.setScalar(reduced ? prop.userData.size || 1 : 0.0001));
    return {
      ...config, ...island, slot, index, holder, born: reduced ? -100 : null, bump: 0,
      focus: new THREE.Vector3(...config.at).add(new THREE.Vector3(0, island.lift, 0)),
      colors: { top: new THREE.Color(config.sky[0]), horizon: new THREE.Color(config.sky[1]), deep: new THREE.Color(config.sky[2]), light: new THREE.Color(config.light), cloud: new THREE.Color(config.cloud) },
    };
  });
  const guide = createGuide({ glossy, sprite, glow });
  scene.add(guide.root);

  /* Tap bursts */
  const SPARKS = 60;
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13, 0), own(new THREE.MeshBasicMaterial()), SPARKS);
  sparks.frustumCulled = false;
  const sparkState = Array.from({ length: SPARKS }, (_, i) => { sparks.setColorAt(i, new THREE.Color([0xc6f36a, 0xffd166, 0xff8fa3, 0x7fe3d0][i % 4])); return { life: 0, at: new THREE.Vector3(), speed: new THREE.Vector3() }; });
  dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < SPARKS; i += 1) sparks.setMatrixAt(i, dummy.matrix);
  scene.add(sparks);

  /* State */
  let width = 1;
  let height = 1;
  let quality = 2;
  let journey = 0;
  let clock = 0;
  let previous = 0;
  let frame;
  let ready = false;
  let intro = reduced ? 1 : 0;
  let greet = 0;
  let shiftX = 0;
  let shiftY = 0;
  let placed = false;
  const white = new THREE.Color(0xffffff);
  const pointer = new THREE.Vector2();
  const gaze = new THREE.Vector2();
  const eye = new THREE.Vector3(); const eyeNext = new THREE.Vector3(); const focus = new THREE.Vector3();
  const across = new THREE.Vector3(); const toward = new THREE.Vector3(); const guideAt = new THREE.Vector3(); const guideNext = new THREE.Vector3();
  const ray = new THREE.Raycaster(); const hitPoint = new THREE.Vector3(); const ball = new THREE.Sphere();

  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [1, 1.25, touch ? 1.6 : 1.75][quality]));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < height ? 46 : 36;
    speckUniforms.uSize.value = 9 * renderer.getPixelRatio();
    if (reduced && ready) requestRender();
  }

  const slotOf = (stop) => {
    const box = stop.slot.getBoundingClientRect();
    return { x: width / 2 - (box.left + box.width / 2), y: height / 2 - (box.top + box.height / 2), size: Math.min(box.width, box.height * 0.92) || height * 0.6 };
  };
  // Where the camera stands when it looks at one stop.
  function viewFrom(stop, slot, target) {
    const distance = distanceFor(stop.radius, slot.size, height, camera.fov);
    const sway = reduced ? 0 : Math.sin(clock * 0.16 + stop.index) * 0.09;
    const turn = stop.turn + sway + pointer.x * 0.13;
    const tilt = stop.tilt + pointer.y * 0.05;
    return target.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(distance).add(stop.focus);
  }
  function guideSpot(stop, from, target) {
    toward.subVectors(from, stop.focus).normalize();
    across.set(toward.z, 0, -toward.x).normalize();
    const [x, y, z] = stop.guide;
    return target.copy(stop.focus).addScaledVector(across, x * stop.radius).addScaledVector(toward, z * stop.radius).add(hitPoint.set(0, y * stop.radius, 0));
  }

  let frames = 0;
  let total = 0;
  let slow = 0;
  function watchFrameRate(delta) {
    if (quality === 0 || delta > 0.5) return;
    frames += 1; total += delta;
    if (frames < 50) return;
    slow = total / frames > 1 / 32 ? slow + 1 : 0;
    frames = 0; total = 0;
    if (slow < 2) return;
    slow = 0; quality -= 1;
    if (quality === 0) { sun.castShadow = false; }
    resize();
  }

  function draw(now) {
    const raw = (now - previous) / 1000 || 0;
    const delta = Math.min(raw, 0.05);
    previous = now;
    if (!reduced) { clock += delta; watchFrameRate(raw); }
    skyUniforms.uTime.value = clock;
    pointer.lerp(gaze, 1 - Math.exp(-delta * 3));

    // Scroll decides where on the journey we are; the camera eases after it.
    const boxes = stages.map(({ element, slot }) => [element.getBoundingClientRect(), slot.getBoundingClientRect()]);
    const stacked = boxes[0][1].width > boxes[0][0].width * 0.8;
    const wanted = journeyAt(boxes.map(([box]) => box.top), boxes.map(([box, slot]) => flightWindow(height, stacked, box.height - slot.height)));
    if (!placed || reduced) journey = reduced ? Math.round(wanted) : wanted;
    else journey = THREE.MathUtils.damp(journey, wanted, 4.5, delta);
    const from = Math.min(Math.floor(journey), stops.length - 1);
    const to = Math.min(from + 1, stops.length - 1);
    const blend = smooth(journey - from);
    const here = stops[from]; const next = stops[to];
    const flight = Math.sin(blend * Math.PI);
    const slotHere = slotOf(here); const slotNext = slotOf(next);

    camera.updateProjectionMatrix();
    viewFrom(here, slotHere, eye); viewFrom(next, slotNext, eyeNext);
    guideSpot(here, eye, guideAt); guideSpot(next, eyeNext, guideNext);
    eye.lerp(eyeNext, blend);
    eye.y += flight * 5;
    focus.lerpVectors(here.focus, next.focus, blend);
    if (intro < 1) { intro = Math.min(1, intro + delta / 2.6); const left = 1 - smooth(intro); eye.y += left * 9; eye.z += left * 26; }
    camera.position.copy(eye);
    camera.lookAt(focus);
    camera.rotateZ((next.at[0] - here.at[0] > 0 ? -1 : 1) * flight * 0.045);
    const limit = height * 0.95;
    const goalX = THREE.MathUtils.lerp(slotHere.x, slotNext.x, blend);
    const goalY = THREE.MathUtils.clamp(THREE.MathUtils.lerp(THREE.MathUtils.clamp(slotHere.y, -limit, limit), THREE.MathUtils.clamp(slotNext.y, -limit, limit), blend), -limit, limit);
    const follow = placed && !reduced ? 1 - Math.exp(-delta * 16) : 1;
    shiftX += (goalX - shiftX) * follow; shiftY += (goalY - shiftY) * follow;
    camera.setViewOffset(width, height, shiftX, shiftY, width, height);
    placed = true;

    for (const [uniform, key] of [['uTop', 'top'], ['uHorizon', 'horizon'], ['uDeep', 'deep']]) skyUniforms[uniform].value.lerpColors(here.colors[key], next.colors[key], blend);
    scene.fog.color.copy(skyUniforms.uHorizon.value);
    hemisphere.color.copy(skyUniforms.uHorizon.value).lerp(white, 0.45);
    hemisphere.groundColor.copy(skyUniforms.uDeep.value).lerp(skyUniforms.uHorizon.value, 0.4);
    sun.color.lerpColors(here.colors.light, next.colors.light, blend);
    cloudMaterial.color.lerpColors(here.colors.cloud, next.colors.cloud, blend);
    sun.target.position.copy(blend < 0.5 ? here.focus : next.focus);
    sun.position.copy(sun.target.position).add(hitPoint.set(-9, 17, 11));
    rim.target.position.copy(focus);
    rim.position.copy(focus).add(hitPoint.set(8, 4, -12));
    sky.position.copy(camera.position);
    speckUniforms.uEye.value.copy(camera.position);
    moveClouds(clock, Math.min(camera.position.distanceTo(here.focus), camera.position.distanceTo(next.focus)), focus.y - 6);

    stops.forEach((stop) => {
      const gap = Math.abs(stop.index - journey);
      stop.holder.visible = gap < 2.4;
      if (stop.born === null && gap < 0.62) stop.born = clock + (stop.index === 0 ? 0.35 : 0);
      if (gap > 1.3) return;
      stop.bump = Math.max(0, stop.bump - delta * 1.1);
      if (stop.float !== false) { stop.group.position.y = Math.sin(clock * 0.7 + stop.index) * 0.14; stop.group.rotation.z = Math.sin(clock * 0.45 + stop.index) * 0.012; }
      if (stop.born === null) return;
      const age = clock - stop.born;
      const many = stop.props.length > 12 ? 0.035 : 0.09;
      stop.props.forEach((prop, i) => {
        const hop = stop.bump > 0 ? Math.max(0, Math.sin((1 - stop.bump) * 9 - i * 0.35)) * stop.bump * 0.22 : 0;
        prop.scale.setScalar(Math.max(0.0001, (prop.userData.size || 1) * popEase((age - i * many) / 0.75) * (1 + hop)));
      });
      stop.update(clock);
    });

    guideAt.lerp(guideNext, blend);
    guideAt.addScaledVector(across, Math.sin(blend * Math.PI * 2) * 2.5);
    guideAt.y += flight * 3;
    guide.root.position.copy(guideAt);
    guide.root.scale.setScalar(THREE.MathUtils.lerp(here.radius, next.radius, blend) * 0.17 * popEase((clock - 1.1) / 0.8 + (reduced ? 2 : 0)));
    guide.root.lookAt(camera.position);
    guide.root.rotateY(flight * 0.9);
    guide.root.rotateX(0.12);
    greet = THREE.MathUtils.damp(greet, flight < 0.15 && (clock % 7 < 2.4 || here.bump > 0) ? 1 : 0, 6, delta);
    guide.update(clock, { gaze: pointer, travel: flight, wave: reduced ? 1 : greet });

    sparkState.forEach((spark, i) => {
      if (spark.life <= 0) return;
      spark.life = Math.max(0, spark.life - delta);
      spark.speed.y -= 9 * delta;
      spark.at.addScaledVector(spark.speed, delta);
      dummy.position.copy(spark.at); dummy.rotation.set(clock * 5 + i, clock * 4, 0); dummy.scale.setScalar(Math.min(1, spark.life * 1.6)); dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix); sparks.instanceMatrix.needsUpdate = true;
    });
    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady(); }
  }
  function loop(now = 0) { frame = requestAnimationFrame(loop); draw(now); }
  function requestRender() { frame ??= requestAnimationFrame((now) => { frame = undefined; draw(now); }); }

  /* Input */
  const cleanups = [];
  const listen = (target, type, handler, options) => { target.addEventListener(type, handler, options); cleanups.push(() => target.removeEventListener(type, handler, options)); };
  if (!touch && !reduced) listen(window, 'pointermove', (event) => gaze.set((event.clientX / width - 0.5) * 2, (event.clientY / height - 0.5) * 2), { passive: true });
  // Tapping an island makes everything on it hop.
  listen(window, 'click', (event) => {
    if (reduced || !(event.target instanceof Element) || event.target.closest('a, button')) return;
    const stop = stops[Math.round(journey)];
    if (Math.abs(stop.index - journey) > 0.3) return;
    ray.setFromCamera(new THREE.Vector2((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2), camera);
    ball.set(stop.focus, stop.radius);
    if (!ray.ray.intersectSphere(ball, hitPoint)) return;
    stop.bump = 1;
    sparkState.forEach((spark) => { spark.life = 0.6 + Math.random() * 0.7; spark.at.copy(hitPoint); spark.speed.set((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9); });
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (reduced) { listen(window, 'scroll', requestRender, { passive: true }); clock = 9; requestRender(); } else frame = requestAnimationFrame(loop);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      cleanups.forEach((cleanup) => cleanup());
      scene.traverse((object) => {
        object.geometry?.dispose();
        for (const material of [].concat(object.material || [])) { material.map?.dispose(); material.dispose(); }
        if (object.isInstancedMesh) object.dispose();
      });
      owned.forEach((item) => item.dispose());
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
