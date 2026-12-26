import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Visual layer for the driving world. Game rules stay in Drive.jsx; this file only draws.

const LOOKS = {
  day: {
    top: 0x2f7fae, horizon: 0xa9cfd0, glow: 0xfff0c4, hills: 0x5f8a84, sun: 0xfff2d6, sunLevel: 3.1, sky: 0xd9f0ff, soil: 0x5c6b46, fill: 1.7,
    direction: [0.55, 0.62, -0.7], light: [-9, 16, 9], night: 0, bloom: 0.1, exposure: 0.95, ground: 0x55703f, environment: 0.5,
  },
  sunset: {
    top: 0x2b2a55, horizon: 0xe08a5c, glow: 0xffc27a, hills: 0x4a3350, sun: 0xffb072, sunLevel: 3.2, sky: 0xd6a4b8, soil: 0x4d3a33, fill: 1.35,
    direction: [-0.3, 0.13, -1], light: [-15, 9, 3], night: 0.45, bloom: 0.38, exposure: 1, ground: 0x4a4733, environment: 0.55,
  },
  night: {
    top: 0x040913, horizon: 0x16303a, glow: 0xd8ecff, hills: 0x0a171d, sun: 0xaccbe8, sunLevel: 1.15, sky: 0x7fa3b5, soil: 0x1c2a20, fill: 0.95,
    direction: [0.42, 0.42, -1], light: [9, 15, 5], night: 1, bloom: 0.6, exposure: 1.12, ground: 0x1b2a20, environment: 0.4,
  },
};

const skyVertex = 'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const skyFragment = `
varying vec3 vDir;
uniform vec3 uTop,uHorizon,uGlow,uHills,uSun; uniform float uNight,uTime,uCloud;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.28+noise(p*4.3+3.)*.17;}
float ridge(float a,float s){return abs(sin(a*3.+s))*.05+abs(sin(a*7.+s*2.))*.035+abs(sin(a*17.+s))*.014+abs(sin(a*41.))*.005;}
void main(){
  vec3 d=normalize(vDir); float h=d.y; float up=max(h,0.);
  vec3 col=mix(uHorizon,uTop,pow(smoothstep(0.,.62,up),.62));
  float s=max(dot(d,normalize(uSun)),0.);
  float disc=mix(.9988,.9993,uNight);
  col+=uGlow*(smoothstep(disc,disc+.0003,s)*mix(1.5,1.1,uNight)+pow(s,220.)*.35+pow(s,9.)*.2*(1.-uNight*.7));
  vec2 plane=d.xz/(up+.16);
  float cloud=smoothstep(.5,.85,fbm(plane*.85+vec2(uTime*.012,0.)))*smoothstep(.02,.22,h);
  col=mix(col,mix(uHorizon*1.12,uGlow,.3),cloud*mix(.62,.12,uNight)*(1.-uCloud));
  float clear=uNight*(1.-uCloud);
  vec2 sp=d.xz/(1.+up)*95.; vec2 cell=floor(sp); float r=hash(cell);
  float star=smoothstep(.16,0.,length(fract(sp)-.5-(vec2(hash(cell+3.),hash(cell+9.))-.5)*.6))*step(.9,r);
  col+=vec3(.85,.95,1.)*star*(.55+.45*sin(uTime*(1.+r*2.)+r*60.))*smoothstep(.04,.3,h)*clear*1.1;
  float curtain=noise(vec2(plane.x*.75+fbm(plane*.6+uTime*.025)*2.4,uTime*.05));
  float aurora=pow(1.-abs(curtain*2.-1.),7.)*smoothstep(.07,.3,h)*(1.-smoothstep(.45,.85,h));
  aurora*=.6+.4*noise(vec2(plane.x*9.+uTime*.3,2.));
  col+=mix(vec3(.25,.85,.35),vec3(.12,.42,.62),smoothstep(.15,.6,h))*aurora*clear*clear*.62;
  float lane=floor(uTime/9.); float life=fract(uTime/9.)*9.;
  vec2 m0=vec2(hash(vec2(lane,1.))*1.4-.7,.75); vec2 q=vec2(d.x/max(-d.z,.05),h)-m0-vec2(.55,-.28)*life;
  float along=dot(q,normalize(vec2(-.55,.28))); float across=abs(dot(q,normalize(vec2(.28,.55))));
  col+=vec3(.9,1.,.85)*step(d.z,-.05)*step(0.,along)*exp(-max(along,0.)*14.)*smoothstep(.0035,0.,across)*step(life,1.1)*clear;
  float a=atan(d.x,-d.z);
  float far=ridge(a,1.7)+.035; float near=ridge(a+.8,4.1)*.75+.012;
  col=mix(col,mix(uHorizon,uHills,.45),smoothstep(.003,-.003,h-far));
  col=mix(col,mix(uHorizon,uHills,.45+.45*smoothstep(0.,.05,h)),smoothstep(.003,-.003,h-near));
  col=mix(uHorizon,col,smoothstep(-.004,.022,h));
  gl_FragColor=vec4(clamp(col,0.,8.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function gradientTexture(draw, width = 64, height = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Adds a world-space position to a built-in material so its colour can animate along the road.
function patch(material, uniforms, chunk, code, declarations = '') {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${declarations}`)
      .replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
  };
  material.customProgramCacheKey = () => chunk + code;
  return material;
}

export function createDriveVisuals({ renderer, scene, camera, world, car, sun, hemisphere, reducedMotion }) {
  const owned = new Set();
  const own = (item) => { owned.add(item); return item; };
  const time = { value: 0 };
  const night = { value: 1 };
  const wave = { value: new THREE.Vector4(0, 0, 99, 0) };
  const carPosition = { value: new THREE.Vector3() };

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  /* Sky */
  const skyUniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uHills: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: night, uTime: time, uCloud: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(190, 40, 24),
    new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, depthTest: false }),
  );
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  sky.layers.enable(1);
  scene.add(sky);
  const target = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, {
    ...look,
    ...Object.fromEntries(['top', 'horizon', 'glow', 'hills', 'sun', 'sky', 'soil', 'ground'].map((key) => [key, new THREE.Color(look[key])])),
    direction: new THREE.Vector3(...look.direction).normalize(),
    light: new THREE.Vector3(...look.light),
  }]));
  let look = target.night;
  let firstLook = true;
  const lightOffset = new THREE.Vector3(9, 15, 5);
  const generator = new THREE.PMREMGenerator(renderer);
  let environment;

  function refreshEnvironment() {
    // Reflections use the same sky, so cars and wet roads pick up the time of day.
    const previous = environment;
    const envScene = new THREE.Scene();
    const uniforms = THREE.UniformsUtils.clone(skyUniforms);
    uniforms.uTop.value.copy(look.top); uniforms.uHorizon.value.copy(look.horizon); uniforms.uGlow.value.copy(look.glow); uniforms.uHills.value.copy(look.hills);
    uniforms.uSun.value.copy(look.direction); uniforms.uNight.value = look.night;
    const dome = new THREE.Mesh(sky.geometry, new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms, side: THREE.BackSide }));
    envScene.add(dome);
    environment = generator.fromScene(envScene, 0.02, 0.1, 400);
    scene.environment = environment.texture;
    dome.material.dispose();
    previous?.dispose();
  }

  /* Surfaces */
  const noise = 'float dh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+vec2(1,1)),f.x),f.y);}';
  const surfaceUniforms = { uTime: time, uNight: night, uWave: wave, uCar: carPosition };
  const surfaceDeclarations = `uniform float uTime,uNight; uniform vec4 uWave; uniform vec3 uCar;\n${noise}`;
  const styleGround = (material) => patch(material, surfaceUniforms, 'emissivemap_fragment', `
    vec2 gp=vWorld.xz; float patchy=dn(gp*.11)*.6+dn(gp*.7)*.4; diffuseColor.rgb*=.62+patchy*.75;
    vec2 cell=abs(fract(gp/6.-.5)-.5)/fwidth(gp/6.); float line=1.-min(min(cell.x,cell.y),1.);
    float away=distance(gp,uCar.xz); float reach=exp(-away*.045);
    totalEmissiveRadiance+=vec3(.42,.72,.2)*line*reach*uNight*.34;
    float ring=smoothstep(1.6,0.,abs(distance(gp,uWave.xy)-uWave.z)); totalEmissiveRadiance+=vec3(.55,1.,.28)*ring*uWave.w;`, surfaceDeclarations);
  const styleRoad = (material) => patch(material, surfaceUniforms, 'emissivemap_fragment', `
    float grain=dh(floor(vWorld.xz*26.)); float worn=dn(vWorld.xz*vec2(.9,.16)); diffuseColor.rgb*=.8+grain*.16+worn*.24;
    float ring=smoothstep(1.4,0.,abs(distance(vWorld.xz,uWave.xy)-uWave.z)); totalEmissiveRadiance+=vec3(.55,1.,.28)*ring*uWave.w;`, surfaceDeclarations);
  // Light pulses that travel down the road edges.
  const styleEdge = (material) => patch(material, surfaceUniforms, 'color_fragment', `
    float run=fract(vWorld.z/26.+uTime*.55); float pulse=pow(run,7.); diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.62,1.15,.3)*(.55+pulse*2.6),.35+uNight*.65);`, surfaceDeclarations);

  /* Buildings */
  const facadeCache = new Map();
  const facadeMaterials = [];
  function facade(color, glow, seed) {
    const key = `${color}:${glow}:${seed}`;
    if (facadeCache.has(key)) return facadeCache.get(key);
    let state = seed * 997 + 13;
    const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
    const cells = Array.from({ length: 32 }, () => [random() > 0.42, 0.45 + random() * 0.55]);
    const paint = (lit) => own(gradientTexture((context, width, height) => {
      context.fillStyle = lit ? '#000' : '#fff';
      context.fillRect(0, 0, width, height);
      cells.forEach(([on, level], i) => {
        const x = (i % 4) * 32 + 8;
        const y = Math.floor(i / 4) * 32 + 8;
        context.globalAlpha = 1;
        context.fillStyle = lit ? '#000' : '#39454a';
        context.fillRect(x, y, 16, 18);
        if (lit && on) { context.globalAlpha = level; context.fillStyle = '#fff'; context.fillRect(x, y, 16, 18); }
      });
    }, 128, 256));
    const map = paint(false);
    const emissiveMap = paint(true);
    for (const texture of [map, emissiveMap]) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4; }
    const material = new THREE.MeshStandardMaterial({ color, map, emissive: glow, emissiveMap, emissiveIntensity: 1, roughness: 0.72, metalness: 0.12 });
    facadeMaterials.push({ material, phase: seed * 1.7 });
    facadeCache.set(key, material);
    return material;
  }
  function buildingGeometry(width, height) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const uv = geometry.attributes.uv;
    const normal = geometry.attributes.normal;
    const columns = Math.max(2, Math.round(width / 0.85)) / 4;
    const rows = Math.max(2, Math.round(height / 1.05)) / 8;
    for (let i = 0; i < uv.count; i += 1) {
      // The roof samples a wall pixel, so it never shows windows.
      if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01);
      else uv.setXY(i, uv.getX(i) * columns, uv.getY(i) * rows);
    }
    return geometry;
  }

  /* Lamp light */
  const radial = own(gradientTexture((context, w, h) => {
    const fill = context.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fill.addColorStop(0, 'rgba(255,255,255,1)'); fill.addColorStop(0.35, 'rgba(255,255,255,.42)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = fill; context.fillRect(0, 0, w, h);
  }, 128, 128));
  const falloff = own(gradientTexture((context, w, h) => {
    const fill = context.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, 'rgba(255,255,255,1)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = fill; context.fillRect(0, 0, w, h);
  }, 4, 128));
  const glow = (color, opacity, map = radial) => own(new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const coneMaterial = glow(0xd9f7a6, 0.2, falloff);
  const poolMaterial = glow(0xc9ee8c, 0.3);
  const coneGeometry = own(new THREE.CylinderGeometry(0.12, 1.9, 4, 20, 1, true));
  const poolGeometry = own(new THREE.PlaneGeometry(6.4, 6.4));
  function addLamp(bulb) {
    const cone = new THREE.Mesh(coneGeometry, coneMaterial);
    cone.position.y = -2;
    const pool = new THREE.Mesh(poolGeometry, poolMaterial);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = -3.93;
    bulb.add(cone, pool);
  }

  /* Destination beacons */
  const beacons = [];
  const beamGeometry = own(new THREE.CylinderGeometry(0.75, 0.75, 34, 24, 1, true));
  const haloGeometry = own(new THREE.TorusGeometry(1.05, 0.035, 8, 48));
  function addBeacon(gate, color, floating, landmark) {
    const material = glow(color, 0.34, falloff);
    // The gradient is brightest at the top of the texture, so flip the beam to fade upward.
    const beam = new THREE.Mesh(beamGeometry, material);
    beam.rotation.x = Math.PI;
    beam.position.y = 17;
    const pool = new THREE.Mesh(poolGeometry, glow(color, 0.4));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.07;
    pool.scale.setScalar(1.5);
    const halos = [0, 1].map((index) => {
      const halo = new THREE.Mesh(haloGeometry, own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })));
      halo.position.y = 4.5;
      halo.rotation.x = Math.PI / 2 + (index ? 0.5 : -0.5);
      gate.add(halo);
      return halo;
    });
    gate.add(beam, pool);
    beacons.push({ beam, material, halos, floating, landmark, phase: beacons.length });
  }

  /* Car lights */
  const rig = new THREE.Group();
  const beamShape = own(new THREE.CylinderGeometry(0.06, 0.95, 8, 20, 1, true));
  const headBeam = glow(0xf2ffdd, 0.12, falloff);
  const beams = [-0.45, 0.45].map((x) => {
    const beam = new THREE.Mesh(beamShape, headBeam);
    // Point the narrow end at the lamp and the wide end down the road.
    beam.rotation.x = Math.PI / 2;
    beam.position.x = x;
    rig.add(beam);
    return beam;
  });
  const flareGeometry = own(new THREE.PlaneGeometry(1, 1));
  const tailGlow = glow(0xff3a22, 0.5);
  const tails = [-0.42, 0.42].map((x) => {
    const flare = new THREE.Mesh(flareGeometry, tailGlow);
    flare.position.x = x;
    flare.scale.setScalar(0.7);
    rig.add(flare);
    return flare;
  });
  const underMaterial = glow(0xa9e84a, 0.5);
  const under = new THREE.Mesh(poolGeometry, underMaterial);
  under.rotation.x = -Math.PI / 2;
  under.position.y = 0.07;
  rig.add(under);
  rig.traverse((part) => { part.userData.fx = true; });
  car.add(rig);
  let halfLength = 1.1;
  function setVehicle(vehicle) {
    halfLength = vehicle.asset.length / 2;
    const bike = vehicle.type === 'bike';
    const spread = bike ? 0 : halfLength * 0.34;
    beams.forEach((beam, i) => { beam.visible = !bike || i === 0; beam.position.set(spread * (i ? 1 : -1), 0.42, -halfLength - 3.95); });
    tails.forEach((flare, i) => { flare.visible = !bike || i === 0; flare.position.set(spread * (i ? 1 : -1), bike ? 0.6 : 0.48, halfLength + 0.04); });
    under.scale.set(bike ? 0.3 : halfLength * 0.42, halfLength * 0.62, 1);
  }

  /* Particles: smoke, dust, sparks and boost flame share one pool. */
  const POOL = 420;
  const particles = Array.from({ length: POOL }, () => ({ life: 0, span: 1, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, size: 0, grow: 0, alpha: 0 }));
  const particleGeometry = new THREE.BufferGeometry();
  const particlePosition = new THREE.BufferAttribute(new Float32Array(POOL * 3), 3);
  const particleColor = new THREE.BufferAttribute(new Float32Array(POOL * 3), 3);
  const particleData = new THREE.BufferAttribute(new Float32Array(POOL * 3), 3);
  for (const [name, attribute] of [['position', particlePosition], ['tint', particleColor], ['data', particleData]]) particleGeometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
  const pixelHeight = { value: 800 };
  const particleMesh = new THREE.Points(particleGeometry, new THREE.ShaderMaterial({
    uniforms: { uHeight: pixelHeight },
    vertexShader: 'attribute vec3 tint; attribute vec3 data; uniform float uHeight; varying vec3 vTint; varying vec2 vData; void main(){vTint=tint;vData=data.yz;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(data.x*uHeight/max(-mv.z,.4),260.);gl_Position=projectionMatrix*mv;}',
    // data.y is opacity. data.z chooses between glowing (0) and solid smoke (1).
    fragmentShader: 'varying vec3 vTint; varying vec2 vData; void main(){float a=smoothstep(.5,.0,length(gl_PointCoord-.5));a*=a*vData.x;if(a<.003)discard;gl_FragColor=vec4(vTint,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*vData.y);}',
    transparent: true, premultipliedAlpha: true, depthWrite: false,
  }));
  particleMesh.frustumCulled = false;
  scene.add(particleMesh);
  let cursor = 0;
  const tint = new THREE.Color();
  function emit(x, y, z, options) {
    const particle = particles[cursor];
    Object.assign(particle, { vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, grow: 0, alpha: 1, solid: 0, ...options });
    particle.life = particle.span;
    particlePosition.setXYZ(cursor, x, y, z);
    tint.set(options.color);
    const bright = options.bright || 1;
    particleColor.setXYZ(cursor, tint.r * bright, tint.g * bright, tint.b * bright);
    cursor = (cursor + 1) % POOL;
  }
  const spread = (amount) => (Math.random() - 0.5) * amount;
  function burst(kind, position, color = 0xc6f36a) {
    if (reducedMotion.matches) return;
    const { x, y, z } = position;
    if (kind === 'crash') {
      for (let i = 0; i < 26; i += 1) emit(x + spread(0.6), y + 0.5, z + spread(0.6), { vx: spread(9), vy: 1 + Math.random() * 5, vz: spread(9), gravity: -13, span: 0.35 + Math.random() * 0.4, size: 0.14, color: 0xffb45c, bright: 3 });
      for (let i = 0; i < 10; i += 1) emit(x + spread(1), y + 0.3, z + spread(1), { vx: spread(3), vy: 1, vz: spread(3), span: 0.9, size: 0.7, grow: 1.6, alpha: 0.3, solid: 1, color: 0x9a978c });
      shake = Math.max(shake, 0.5);
    } else if (kind === 'land') {
      for (let i = 0; i < 18; i += 1) { const a = i / 18 * Math.PI * 2; emit(x + Math.cos(a) * 0.6, y + 0.1, z + Math.sin(a) * 0.6, { vx: Math.cos(a) * 4, vy: 0.7, vz: Math.sin(a) * 4, drag: 3, span: 0.7, size: 0.6, grow: 1.4, alpha: 0.34, solid: 1, color: 0xa9a894 }); }
      shake = Math.max(shake, 0.28);
    } else {
      for (let i = 0; i < 22; i += 1) emit(x, y + 0.2, z, { vx: spread(7), vy: 1.5 + Math.random() * 5, vz: spread(7), gravity: -9, span: 0.5 + Math.random() * 0.5, size: 0.17, color, bright: 2.4 });
      wave.value.set(x, z, 0, kind === 'big' ? 1.6 : 0.75);
    }
  }

  /* Tyre marks */
  const MARKS = 180;
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.62), new THREE.MeshBasicMaterial({ color: 0x050705, transparent: true, opacity: 0.4, depthWrite: false }), MARKS);
  marks.frustumCulled = false;
  marks.count = 0;
  world.add(marks);
  const dummy = new THREE.Object3D();
  let markIndex = 0;
  let markTravel = 0;

  /* Speed streaks beside the car */
  const STREAKS = 70;
  const streakSeeds = Array.from({ length: STREAKS }, () => ({ x: (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 7), y: 0.3 + Math.random() * 4.5, z: Math.random() * 40 - 28, speed: 0.8 + Math.random() * 0.8 }));
  const streakPositions = new THREE.BufferAttribute(new Float32Array(STREAKS * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const streaks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', streakPositions), new THREE.LineBasicMaterial({ color: 0xe6ffc4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  streaks.frustumCulled = false;
  scene.add(streaks);

  /* Fireflies and rain wrap around the camera entirely on the GPU. */
  const drift = new THREE.BufferGeometry();
  const FLIES = 150;
  drift.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: FLIES * 3 }, () => Math.random()), 3));
  const flies = new THREE.Points(drift, new THREE.ShaderMaterial({
    uniforms: { uTime: time, uNight: night, uCar: carPosition, uHeight: pixelHeight },
    vertexShader: 'uniform float uTime,uHeight,uNight; uniform vec3 uCar; varying float vGlow; void main(){vec3 box=vec3(56.,7.,56.);vec3 p=position*box;p+=vec3(sin(uTime*.5+position.y*40.)*1.4,sin(uTime*.7+position.x*50.)*.6,cos(uTime*.4+position.z*40.)*1.4);p.xz=mod(p.xz-uCar.xz+box.xz*.5,box.xz)-box.xz*.5+uCar.xz;p.y=abs(p.y)+.4;vGlow=pow(.5+.5*sin(uTime*(1.+position.x)+position.z*70.),3.)*uNight;vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=min(.13*uHeight/max(-mv.z,1.),14.);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying float vGlow; void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(vec3(1.3,1.9,.6),a*a*vGlow);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  flies.frustumCulled = false;
  scene.add(flies);
  const DROPS = 900;
  const dropPosition = new Float32Array(DROPS * 6);
  const dropEnd = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i += 1) {
    const seed = [Math.random(), Math.random(), Math.random()];
    dropPosition.set([...seed, ...seed], i * 6);
    dropEnd[i * 2 + 1] = 1;
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(dropPosition, 3));
  rainGeometry.setAttribute('end', new THREE.BufferAttribute(dropEnd, 1));
  const rainVelocity = { value: new THREE.Vector2() };
  const rain = new THREE.LineSegments(rainGeometry, new THREE.ShaderMaterial({
    uniforms: { uTime: time, uCar: carPosition, uSlant: rainVelocity },
    vertexShader: 'attribute float end; uniform float uTime; uniform vec3 uCar; uniform vec2 uSlant; varying float vEnd; void main(){vec3 box=vec3(36.,16.,36.);vec3 p=position*box;p.y=mod(p.y-uTime*(19.+position.x*6.),box.y);p.xz=mod(p.xz-uCar.xz+box.xz*.5,box.xz)-box.xz*.5+uCar.xz;p.y+=end*.75;p.xz-=uSlant*end*.028;vEnd=end;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float vEnd; void main(){gl_FragColor=vec4(.72,.88,.9,.42*(1.-vEnd));}',
    transparent: true, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  /* Hovering drones patrol above the road. */
  const drones = [];
  const droneBody = own(new THREE.MeshStandardMaterial({ color: 0x2c3a34, metalness: 0.6, roughness: 0.35 }));
  const droneShell = own(new THREE.SphereGeometry(0.32, 16, 10));
  const droneRing = own(new THREE.TorusGeometry(0.56, 0.045, 8, 28));
  const droneCone = glow(0x8be0cb, 0.14, falloff);
  for (let i = 0; i < 5; i += 1) {
    const drone = new THREE.Group();
    const color = [0xc6f36a, 0x77e0c6, 0xffb878][i % 3];
    const shell = new THREE.Mesh(droneShell, droneBody);
    shell.scale.y = 0.6;
    const ring = new THREE.Mesh(droneRing, own(new THREE.MeshBasicMaterial({ color })));
    ring.rotation.x = Math.PI / 2;
    const scan = new THREE.Mesh(coneGeometry, droneCone);
    scan.position.y = -2.1;
    drone.add(shell, ring, scan);
    world.add(drone);
    drones.push({ drone, scan, x: (i % 2 ? -1 : 1) * (4 + i * 1.3), z: -20 - i * 34, y: 7 + (i % 3) * 1.6, phase: i * 1.9 });
  }

  /* Post-processing */
  const composerTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, composerTarget);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.55, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let level = 2;
  let requestedLevel = 2;
  let size = [4, 4];
  const pixelRatios = [1, 1.2, 1.6];

  function applyLevel() {
    const ratio = Math.min(window.devicePixelRatio || 1, pixelRatios[level]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(size[0], size[1], false);
    composer.setPixelRatio(ratio);
    composer.setSize(size[0], size[1]);
    pixelHeight.value = size[1] * ratio;
    const shadows = level === 2;
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows;
      scene.traverse((object) => { for (const material of [].concat(object.material || [])) material.needsUpdate = true; });
    }
    sun.castShadow = shadows;
  }
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, near: 1, far: 90 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun.target);

  function resize(width, height, quality) {
    size = [width, height];
    const next = quality === 'low' ? 0 : quality === 'medium' ? 1 : 2;
    if (next !== requestedLevel) { requestedLevel = next; level = next; }
    slowFrames = 0; frameCount = 0; frameTotal = 0;
    applyLevel();
  }

  // Slow devices quietly lose shadows first, then bloom, without changing the saved setting.
  let frameTotal = 0;
  let frameCount = 0;
  let slowFrames = 0;
  function watchFrameRate(rawDelta) {
    if (level === 0 || rawDelta > 0.5) return;
    frameTotal += rawDelta;
    frameCount += 1;
    if (frameCount < 60) return;
    slowFrames = frameTotal / frameCount > 1 / 30 ? slowFrames + 1 : 0;
    frameTotal = 0; frameCount = 0;
    if (slowFrames >= 2) { slowFrames = 0; level -= 1; applyLevel(); }
  }

  let shake = 0;
  let baseFov = 55;
  let smoothedPull = 0;
  let previousVelocity = 0;
  let wasAirborne = false;
  let wet = 0;
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  function updateAmbient(delta) {
    const still = reducedMotion.matches;
    if (!still) time.value += delta;
    const blend = firstLook ? 1 : 1 - Math.exp(-delta * 1.1);
    firstLook = false;
    skyUniforms.uTop.value.lerp(look.top, blend);
    skyUniforms.uHorizon.value.lerp(look.horizon, blend);
    skyUniforms.uGlow.value.lerp(look.glow, blend);
    skyUniforms.uHills.value.lerp(look.hills, blend);
    skyUniforms.uSun.value.lerp(look.direction, blend).normalize();
    skyUniforms.uCloud.value += (wet - skyUniforms.uCloud.value) * blend;
    night.value += (look.night - night.value) * blend;
    lightOffset.lerp(look.light, blend);
    sun.color.lerp(look.sun, blend);
    sun.intensity += (look.sunLevel * (1 - wet * 0.45) - sun.intensity) * blend;
    hemisphere.color.lerp(look.sky, blend);
    hemisphere.groundColor.lerp(look.soil, blend);
    hemisphere.intensity += (look.fill - hemisphere.intensity) * blend;
    scene.environmentIntensity += (look.environment - scene.environmentIntensity) * blend;
    renderer.toneMappingExposure += (look.exposure - renderer.toneMappingExposure) * blend;
    bloom.strength += (look.bloom - bloom.strength) * blend;
    scene.background.copy(skyUniforms.uHorizon.value);
    scene.fog.color.copy(skyUniforms.uHorizon.value);
    if (api.groundMaterial) api.groundMaterial.color.lerp(look.ground, blend);

    const dark = night.value;
    coneMaterial.opacity = 0.2 * dark;
    poolMaterial.opacity = 0.34 * dark;
    headBeam.opacity = 0.085 * dark;
    droneCone.opacity = 0.16 * dark;
    flies.visible = dark > 0.2 && !still;
    facadeMaterials.forEach(({ material, phase }) => { material.emissiveIntensity = (0.12 + dark * 1.15) * (still ? 1 : 0.92 + Math.sin(time.value * 0.8 + phase) * 0.08); });

    const t = time.value;
    beacons.forEach(({ beam, material, halos, floating, landmark, phase }) => {
      material.opacity = (0.16 + dark * 0.24) * (0.82 + Math.sin(t * 1.6 + phase) * 0.18);
      beam.scale.set(1 + Math.sin(t * 1.6 + phase) * 0.08, 1, 1 + Math.sin(t * 1.6 + phase) * 0.08);
      floating.rotation.y = t * 1.1 + phase;
      floating.position.y = 4.5 + Math.sin(t * 1.4 + phase) * 0.18;
      halos[0].rotation.z = t; halos[1].rotation.z = -t * 1.3;
      halos.forEach((halo, i) => { halo.rotation.y = Math.sin(t * 0.9 + i * 2 + phase) * 0.5; halo.position.y = floating.position.y; });
      landmark?.children.forEach((part, i) => { if (part.userData.spin) { part.rotation.y = t * part.userData.spin; part.position.y = part.userData.baseY + Math.sin(t * 1.2 + i) * 0.12; } });
    });
    drones.forEach((item) => {
      const z = item.z + Math.round((carPosition.value.z - item.z) / 170) * 170;
      item.drone.position.set(item.x + Math.sin(t * 0.35 + item.phase) * 5, item.y + Math.sin(t * 0.9 + item.phase) * 0.5, z + Math.cos(t * 0.27 + item.phase) * 8);
      item.drone.rotation.set(Math.cos(t * 0.35 + item.phase) * 0.14, t * 0.4 + item.phase, Math.sin(t * 0.5 + item.phase) * 0.12);
    });
    wave.value.z += delta * 26;
    wave.value.w = Math.max(0, wave.value.w - delta * 0.85);

    for (let i = 0; i < POOL; i += 1) {
      const particle = particles[i];
      if (particle.life <= 0) { if (particleData.getY(i) !== 0) particleData.setXYZ(i, 0, 0, 0); continue; }
      particle.life -= delta;
      const drag = Math.exp(-particle.drag * delta);
      particle.vx *= drag; particle.vz *= drag; particle.vy = particle.vy * drag + particle.gravity * delta;
      particlePosition.setXYZ(i, particlePosition.getX(i) + particle.vx * delta, Math.max(0.05, particlePosition.getY(i) + particle.vy * delta), particlePosition.getZ(i) + particle.vz * delta);
      const age = Math.max(0, particle.life / particle.span);
      particleData.setXYZ(i, particle.size + particle.grow * (1 - age), particle.alpha * age, particle.solid);
    }
    for (const attribute of [particlePosition, particleColor, particleData]) attribute.needsUpdate = true;
  }

  function updateDriving(delta, state) {
    const { velocity, steer, yaw, height, airborne, boosting, braking, offRoad, topSpeed, weather } = state;
    const still = reducedMotion.matches;
    const speed = Math.abs(velocity);
    const pace = Math.min(speed / topSpeed, 1.35);
    wet = weather === 'rain' ? 1 : weather === 'fog' ? 0.7 : 0;
    rain.visible = weather === 'rain' && !still;
    rainGeometry.setDrawRange(0, level === 0 ? 700 : DROPS * 2);
    forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    rainVelocity.value.set(forward.x * velocity, forward.z * velocity);
    const origin = car.position;

    // Weight transfer: the nose lifts under power and dips under braking.
    const pull = THREE.MathUtils.clamp((velocity - previousVelocity) / Math.max(delta, 0.001), -14, 14);
    previousVelocity = velocity;
    smoothedPull = THREE.MathUtils.damp(smoothedPull, still ? 0 : pull, 7, delta);
    if (wasAirborne && !airborne) burst('land', origin);
    wasAirborne = airborne;

    tailGlow.opacity = (braking ? 1 : 0.42) * (0.45 + night.value * 0.55);
    tails.forEach((flare) => flare.scale.setScalar(braking ? 1.25 : 0.7));
    underMaterial.opacity = night.value * (0.42 + (boosting ? 0.4 : 0) + Math.sin(time.value * 3) * 0.06) * (airborne ? 0.3 : 1);

    // Keep the glow flat on the road while the body pitches and rolls.
    under.rotation.x = -Math.PI / 2 - car.rotation.x;
    under.position.y = 0.09 - (car.position.y - height);

    const turning = Math.abs(steer) > 0.55 && speed > 6;
    const sliding = !airborne && !offRoad && (turning || (braking && speed > 4));
    if (!still && !airborne) {
      if (sliding && Math.random() < delta * 46) for (const side of [-1, 1]) emit(origin.x - forward.x * halfLength * 0.6 + right.x * side * 0.45, height + 0.12, origin.z - forward.z * halfLength * 0.6 + right.z * side * 0.45, { vx: spread(1) - forward.x, vy: 0.6 + Math.random() * 0.5, vz: spread(1) - forward.z, span: 0.8 + Math.random() * 0.5, size: 0.35, grow: 1.7, alpha: 0.22, solid: 1, color: weather === 'rain' ? 0x9fb6b8 : 0xb9bbb0 });
      if (offRoad && speed > 2 && Math.random() < delta * 38) emit(origin.x - forward.x * halfLength + spread(0.8), height + 0.12, origin.z - forward.z * halfLength + spread(0.8), { vx: spread(1.6), vy: 0.8 + Math.random(), vz: spread(1.6), span: 0.9, size: 0.35, grow: 1.5, alpha: 0.32, solid: 1, color: night.value > 0.7 ? 0x4d5a42 : 0x9b9068 });
      if (weather === 'rain' && speed > 5 && Math.random() < delta * 50) emit(origin.x - forward.x * halfLength + spread(0.9), height + 0.15, origin.z - forward.z * halfLength + spread(0.9), { vx: spread(1) - forward.x * 2, vy: 1.6, vz: spread(1) - forward.z * 2, gravity: -5, span: 0.5, size: 0.25, grow: 0.7, alpha: 0.24, solid: 0.4, color: 0xa9cdd0 });
    }
    if (boosting && !still && Math.random() < delta * 75) emit(origin.x - forward.x * (halfLength + 0.1) + spread(0.16), origin.y + 0.32, origin.z - forward.z * (halfLength + 0.1) + spread(0.16), { vx: -forward.x * 5 + spread(0.8), vy: 0.2, vz: -forward.z * 5 + spread(0.8), span: 0.28, size: 0.42, alpha: 0.8, color: Math.random() < 0.5 ? 0xc6f36a : 0x6fe0c0, bright: 2.2 });

    if (sliding) {
      markTravel += speed * delta;
      if (markTravel > 0.45) {
        markTravel = 0;
        for (const side of [-1, 1]) {
          dummy.position.set(origin.x - forward.x * halfLength * 0.6 + right.x * side * 0.45, height + 0.035, origin.z - forward.z * halfLength * 0.6 + right.z * side * 0.45);
          dummy.rotation.set(-Math.PI / 2, 0, -yaw);
          dummy.updateMatrix();
          marks.setMatrixAt(markIndex, dummy.matrix);
          markIndex = (markIndex + 1) % MARKS;
          marks.count = Math.max(marks.count, markIndex === 0 ? MARKS : markIndex);
        }
        marks.instanceMatrix.needsUpdate = true;
      }
    }

    const rush = still ? 0 : THREE.MathUtils.smoothstep(speed, 9, 20);
    streaks.visible = rush > 0.01;
    streaks.material.opacity = rush * 0.24;
    if (streaks.visible) {
      streakSeeds.forEach((seed, i) => {
        seed.z += velocity * seed.speed * 2.2 * delta;
        if (seed.z > 12) seed.z -= 40;
        const length = 0.5 + rush * 2.6 * seed.speed;
        const x = origin.x + right.x * seed.x;
        const z = origin.z + right.z * seed.x;
        streakPositions.setXYZ(i * 2, x - forward.x * seed.z, seed.y, z - forward.z * seed.z);
        streakPositions.setXYZ(i * 2 + 1, x - forward.x * (seed.z + length), seed.y, z - forward.z * (seed.z + length));
      });
      streakPositions.needsUpdate = true;
    }

    const wantedFov = baseFov + (still ? 0 : pace * 7 + (boosting ? 6 : 0));
    const fov = THREE.MathUtils.damp(camera.fov, wantedFov, 3, delta);
    if (Math.abs(fov - camera.fov) > 0.005) { camera.fov = fov; camera.updateProjectionMatrix(); }
    shake = Math.max(0, shake - delta * 1.5);
    return { pitch: smoothedPull * 0.0095, slip: still ? 0 : steer * Math.min(speed / 14, 1) * 0.17 };
  }

  // Call after the camera has been placed for this frame.
  function finishCamera() {
    if (shake > 0 && !reducedMotion.matches) {
      const power = shake * shake;
      camera.position.x += spread(power);
      camera.position.y += spread(power);
      camera.rotation.z += spread(power * 0.08);
    }
  }

  function render() {
    sky.position.copy(camera.position);
    carPosition.value.copy(car.position);
    const snapX = Math.round(car.position.x);
    const snapZ = Math.round(car.position.z);
    sun.target.position.set(snapX, 0, snapZ - 6);
    sun.position.set(snapX + lightOffset.x * 2, lightOffset.y * 2, snapZ - 6 + lightOffset.z * 2);
    if (level === 0) renderer.render(scene, camera);
    else composer.render();
  }

  const api = {
    groundMaterial: null,
    styleGround(material) { api.groundMaterial = styleGround(material); return material; },
    styleRoad, styleEdge, facade, buildingGeometry, addLamp, addBeacon, setVehicle, burst, resize, updateAmbient, updateDriving, finishCamera, render, watchFrameRate,
    setBaseFov(value) { baseFov = value; camera.fov = value; },
    setTime(name) { look = target[name]; refreshEnvironment(); },
    dispose() {
      environment?.dispose();
      generator.dispose();
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
      marks.dispose();
      sun.shadow.dispose();
      owned.forEach((item) => item.dispose());
    },
  };
  return api;
}
