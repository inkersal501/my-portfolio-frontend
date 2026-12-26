import * as THREE from 'three';
import { Kit, canvasTexture, roundedRect, seeded } from './kit.js';

const TAU = Math.PI * 2;
const group = (at = [0, 0, 0], ...children) => { const item = new THREE.Group(); item.position.set(...at); if (children.length) item.add(...children); return item; };

// Every builder returns { group, props, radius, update }. Props pop into place, one after
// another, the first time the camera arrives. `update` runs only while the island is near.
export function createIslands({ flat, glossy, glow, sprite, own }) {
  const label = (text, width, height, { size = 0.6, color = '#ffffff', weight = 700 } = {}) => {
    const { texture } = canvasTexture(width, height, (context, w, h) => {
      context.font = `${weight} ${h * size}px Manrope, sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = color;
      context.fillText(text, w / 2, h / 2 + h * 0.03);
    });
    return own(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  };
  // Light shafts fade out along their length instead of ending in a hard edge.
  const { texture: falloff } = canvasTexture(4, 128, (context, w, h) => { const fill = context.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, '#fff'); fill.addColorStop(0.35, '#777'); fill.addColorStop(1, '#000'); context.fillStyle = fill; context.fillRect(0, 0, w, h); });
  const shaft = (color, opacity) => own(new THREE.MeshBasicMaterial({ color, map: falloff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  // Many small flying pieces, such as petals and confetti, in one draw call.
  const flurry = (count, geometry, colors, seed) => {
    const random = seeded(seed);
    const mesh = new THREE.InstancedMesh(geometry, own(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 })), count);
    mesh.frustumCulled = false;
    const seeds = Array.from({ length: count }, () => [random(), random(), random(), random()]);
    const tint = new THREE.Color();
    seeds.forEach((_, i) => mesh.setColorAt(i, tint.set(colors[i % colors.length])));
    const dummy = new THREE.Object3D();
    return { mesh, move(place) { seeds.forEach((item, i) => { place(dummy, item, i); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }); mesh.instanceMatrix.needsUpdate = true; } };
  };
  const driftingRocks = (kit, spots) => spots.map(([x, y, z, size, color]) => { kit.rock(size, color ?? 0x6d6470).rock(size * 0.6, 0x6fb04f, { at: [0, size * 0.55, 0], scale: [1.35, 0.5, 1.35] }); return group([x, y, z], kit.build(flat)); });
  const floatRocks = (rocks, t) => rocks.forEach((rock, i) => { rock.position.y += Math.sin(t * 0.8 + i * 2) * 0.0025; rock.rotation.y = t * 0.15 + i; });

  /* 1. The studio: an oversized laptop in a pine clearing, with a waterfall. */
  function studio() {
    const random = seeded(3); const kit = new Kit(random); const root = new THREE.Group();
    root.add(kit.island(5, { depth: 0.95 }).build(flat));
    const base = kit.round(4.1, 0.2, 2.7, 0.09, 0xd5dde0).round(1.2, 0.03, 0.72, 0.01, 0xb4bfc4, { at: [0, 0.11, 0.86] }).build(glossy);
    for (let row = 0; row < 4; row += 1) for (let column = 0; column < 12; column += 1) kit.round(0.25, 0.07, 0.25, 0.03, row === 1 && column === 4 ? 0xc6f36a : 0x26313a, { at: [-1.65 + column * 0.3, 0.12, -0.86 + row * 0.31] });
    const keys = kit.build(glossy);
    const lid = new THREE.Group();
    lid.add(kit.round(4.1, 2.75, 0.14, 0.07, 0x222c33, { at: [0, 1.4, 0] }).build(glossy));
    const code = canvasTexture(640, 416);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.84, 2.5), own(new THREE.MeshBasicMaterial({ map: code.texture })));
    screen.position.set(0, 1.42, 0.075);
    lid.add(screen);
    lid.position.set(0, 0.1, -1.32);
    lid.rotation.x = -0.3;
    const laptop = group([0.35, 0.34, 0.1], base, keys, lid);
    laptop.rotation.y = -0.2;
    const plinth = group([0.35, 0.1, 0.1], kit.cyl(2.7, 2.95, 0.28, 8, 0x8c8791, { vary: 0.08 }).build(flat));

    kit.cyl(0.42, 0.36, 0.78, 20, 0xff8a65, { at: [0, 0.4, 0], vary: 0 }).torus(0.24, 0.07, 0xff8a65, { at: [0.45, 0.42, 0] }).cyl(0.36, 0.36, 0.02, 20, 0x4b2c20, { at: [0, 0.76, 0], vary: 0 });
    const mug = group([3.25, 0.05, 1.45], kit.build(glossy));
    const steam = [0, 1, 2].map(() => { const puff = sprite(0xffffff, 0.5, 0.2); mug.add(puff); return puff; });

    const trees = [[-3.2, -1.6, 1.25], [-2.4, -2.9, 1.55], [2.7, -2.7, 1.35], [3.7, -1.2, 1], [-3.9, 0, 0.85]].map(([x, z, size]) => group([x, 0, z], kit.pine(0, 0, 0, size, 0x3b7f5c).build(flat)));
    kit.bush(-2.4, 0, 2.7, 1).bush(2.3, 0, 3.1, 0.8, 0x86c255).bush(-0.9, 0, 3.7, 0.65, 0x86c255).rock(0.36, 0x8c8791, { at: [1.3, 0.15, 3.5] }).rock(0.24, 0x9a95a0, { at: [1.8, 0.1, 3.2] });
    for (let i = 0; i < 16; i += 1) { const a = random() * TAU; const r = 2.9 + random() * 1.5; kit.cone(0.05, 0.3, 4, 0x8fd05f, { at: [Math.cos(a) * r, 0.17, Math.sin(a) * r] }); if (i % 2) kit.rock(0.07, [0xffd166, 0xff8fa3, 0xffffff][i % 3], { at: [Math.cos(a) * r, 0.36, Math.sin(a) * r] }); }
    const plants = group([0, 0, 0], kit.build(flat));
    kit.cyl(0.05, 0.06, 1.5, 6, 0x8a6244, { at: [0, 0.75, 0] }).box(1.35, 0.62, 0.1, 0xa97b54, { at: [0, 1.4, 0] });
    const sign = group([-2.6, 0, 1.55], kit.build(flat));
    const signText = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.55), label('hello!', 256, 118, { color: '#fff6e0', size: 0.55 }));
    signText.position.set(0, 1.4, 0.06);
    sign.add(signText);
    sign.rotation.y = 0.35;

    const stream = canvasTexture(64, 256, (context, w, h) => { context.fillStyle = '#6fd3df'; context.fillRect(0, 0, w, h); for (let i = 0; i < 46; i += 1) { context.fillStyle = `rgba(255,255,255,${0.2 + random() * 0.6})`; context.fillRect(random() * w, random() * h, 2 + random() * 5, 20 + random() * 60); } });
    stream.texture.wrapT = THREE.RepeatWrapping;
    const water = own(new THREE.MeshBasicMaterial({ map: stream.texture, transparent: true, opacity: 0.86, side: THREE.DoubleSide }));
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 4.6), water);
    fall.position.set(-4.75, -2.25, 2.05); fall.rotation.y = -1.16;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1.15, 18), own(new THREE.MeshStandardMaterial({ color: 0x5fc4d4, roughness: 0.15 })));
    pond.rotation.x = -Math.PI / 2; pond.position.set(-3.85, 0.07, 1.7); pond.scale.set(1.05, 0.72, 1);
    const mist = [0, 1, 2].map((i) => { const puff = sprite(0xc9f6ff, 1.3, 0.3); puff.position.set(-4.8 + i * 0.25, -4.5, 2.1); root.add(puff); return puff; });
    root.add(fall, pond);
    const rocks = driftingRocks(kit, [[5.9, 1.2, -1.4, 0.55], [-6.2, 2.2, -1.8, 0.4], [5.4, -2.2, 2.4, 0.42]]);
    root.add(...rocks, plinth, laptop, mug, sign, plants, ...trees);

    const lines = Array.from({ length: 11 }, () => { const indent = Math.floor(random() * 3) * 34; return { indent, words: Array.from({ length: 2 + Math.floor(random() * 3) }, () => [30 + random() * 95, ['#c6f36a', '#7fe3d0', '#ffb878', '#d9e2ee', '#ff8fa3'][Math.floor(random() * 5)]]) }; });
    let lastDraw = -1;
    const drawCode = (t) => {
      const step = Math.floor(t * 9);
      if (step === lastDraw) return;
      lastDraw = step;
      const { context, texture } = code;
      context.fillStyle = '#0d1820'; context.fillRect(0, 0, 640, 416);
      context.fillStyle = '#17252f'; context.fillRect(0, 0, 640, 40);
      ['#ff6b5e', '#ffc55c', '#6fd86a'].forEach((color, i) => { context.fillStyle = color; context.beginPath(); context.arc(26 + i * 26, 20, 7, 0, TAU); context.fill(); });
      // Types the file out, holds it, then starts again a few lines in.
      let budget = 700 + (step % 170) * 17;
      let caret = [60, 62];
      lines.forEach((line, row) => {
        context.fillStyle = '#3a4d5a'; context.fillRect(22, 62 + row * 31, 14, 9);
        let x = 60 + line.indent;
        line.words.forEach(([width, color]) => { const shown = Math.min(width, Math.max(0, budget)); if (shown > 0) { context.fillStyle = color; context.fillRect(x, 60 + row * 31, shown, 13); caret = [x + shown + 6, 57 + row * 31]; } budget -= width; x += width + 14; });
      });
      if (step % 8 < 5) { context.fillStyle = '#c6f36a'; context.fillRect(caret[0], caret[1], 10, 19); }
      texture.needsUpdate = true;
    };
    drawCode(0);
    return {
      group: root, radius: 5, lift: 0.7, props: [plinth, laptop, ...trees, mug, sign, plants],
      update(t) {
        drawCode(t + 8);
        stream.texture.offset.y = t * 0.75;
        steam.forEach((puff, i) => { const life = (t * 0.4 + i / 3) % 1; puff.position.set(Math.sin(t + i * 2) * 0.12, 0.95 + life * 1.3, 0); puff.material.opacity = Math.sin(life * Math.PI) * 0.32; });
        mist.forEach((puff, i) => { puff.scale.setScalar(1.5 + Math.sin(t * 1.7 + i * 2) * 0.4); });
        trees.forEach((tree, i) => { tree.rotation.z = Math.sin(t * 0.9 + i) * 0.022; });
        floatRocks(rocks, t);
      },
    };
  }

  /* 2. The garden: a blossom tree, a telescope and a pile of books. */
  function garden() {
    const random = seeded(8); const kit = new Kit(random); const root = new THREE.Group();
    root.add(kit.island(4.8, { grass: 0x7db45a, edge: 0x5b9147, soil: 0x7d5246, rock: 0x584a60 }).build(flat));
    [[0, 0, 0, 0, 1.4, 0.5], [0.12, 1.2, 0, -0.18, 1.3, 0.38], [0.36, 2.2, 0, -0.32, 1.1, 0.28]].forEach(([x, y, z, lean, h, r]) => kit.cyl(r * 0.76, r, h, 7, 0x6e4639, { at: [x, y + h / 2, z], rot: [0, 0, lean] }));
    kit.cyl(0.1, 0.17, 1.6, 6, 0x6e4639, { at: [-0.6, 2.5, 0.1], rot: [0.1, 0, 0.85] }).cyl(0.08, 0.15, 1.5, 6, 0x6e4639, { at: [1.1, 2.85, 0.3], rot: [0.3, 0, -0.95] });
    const trunk = kit.build(flat);
    const crowns = [[0.5, 3.9, 0, 1.45, 0xff9fb5], [-1.15, 3.3, 0.2, 1.1, 0xffb3c4], [1.75, 3.45, 0.35, 1.05, 0xf98aa6], [0.15, 3.25, 1.05, 0.95, 0xffc2cf], [0.55, 3.2, -1.15, 1.05, 0xf07f9e], [-0.35, 4.55, -0.25, 0.85, 0xffc2cf]].map(([x, y, z, size, color]) => group([x, y, z], kit.blob(size, color).build(flat)));
    const tree = group([-1.25, 0, -0.7], trunk, ...crowns);
    const swing = new THREE.Group();
    kit.cyl(0.018, 0.018, 1.7, 4, 0xe8d8bd, { at: [-0.3, -0.85, 0] }).cyl(0.018, 0.018, 1.7, 4, 0xe8d8bd, { at: [0.3, -0.85, 0] }).box(0.8, 0.07, 0.32, 0xc98b5b, { at: [0, -1.7, 0] });
    swing.add(kit.build(flat)); swing.position.set(1.9, 2.75, 0.45); tree.add(swing);

    [0, 1, 2].forEach((i) => kit.cyl(0.05, 0.07, 1.5, 6, 0x8f6d4e, { at: [Math.cos(i * TAU / 3) * 0.36, 0.7, Math.sin(i * TAU / 3) * 0.36], rot: [-Math.sin(i * TAU / 3) * -0.5, 0, Math.cos(i * TAU / 3) * 0.5] }));
    const telescope = group([2.35, 0, 0.75], kit.build(flat));
    const tube = new THREE.Group();
    tube.add(kit.cyl(0.24, 0.24, 1.5, 18, 0xf1ead9, { at: [0, 0.3, 0], vary: 0 }).cyl(0.31, 0.31, 0.32, 18, 0x44506b, { at: [0, 1.12, 0], vary: 0 }).cyl(0.13, 0.13, 0.46, 14, 0x44506b, { at: [0, -0.62, 0], vary: 0 }).torus(0.245, 0.035, 0xe3a94f, { at: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0] }).build(glossy));
    tube.position.y = 1.5; telescope.add(tube);

    [[0xe4604e, 0.1], [0x3f8f8a, -0.25], [0xf0b54f, 0.3], [0x5f6fc4, -0.05]].forEach(([color, turn], i) => { const y = 0.15 + i * 0.25; kit.round(1.15 - i * 0.07, 0.23, 0.82, 0.03, color, { at: [0, y, 0], rot: [0, turn, 0] }).box(1.03 - i * 0.07, 0.15, 0.83, 0xfff4dd, { at: [0.05, y, 0.01], rot: [0, turn, 0], vary: 0.02 }); });
    const books = group([0.75, 0, 2.3], kit.build(glossy));
    const open = new THREE.Group();
    const pages = [-1, 1].map((side) => { const leaf = new THREE.Group(); leaf.add(kit.box(0.62, 0.05, 0.86, 0xfff4dd, { at: [side * 0.31, 0, 0], vary: 0.02 }).box(0.66, 0.03, 0.92, 0x5f6fc4, { at: [side * 0.32, -0.045, 0] }).build(flat)); open.add(leaf); return leaf; });
    open.position.set(0.75, 1.9, 2.3);
    kit.bush(-3.4, 0, 1.6, 1.1, 0x5b9a4b).bush(3.5, 0, -1.4, 1.2, 0x5b9a4b).pine(3, 0, -2.6, 0.9, 0x4b7f63).rock(0.34, 0x8d8494, { at: [-2.1, 0.12, 2.9] });
    for (let i = 0; i < 26; i += 1) { const a = random() * TAU; const r = 1.8 + Math.sqrt(random()) * 2.6; kit.cone(0.035, 0.26, 4, 0x92cf68, { at: [Math.cos(a) * r, 0.16, Math.sin(a) * r] }).rock(0.085, [0xffd166, 0xffffff, 0xff8fa3][i % 3], { at: [Math.cos(a) * r, 0.33, Math.sin(a) * r] }); }
    const plants = group([0, 0, 0], kit.build(flat));
    const petals = flurry(90, new THREE.PlaneGeometry(0.15, 0.1), [0xffc2cf, 0xff9fb5, 0xffe1e7], 21);
    root.add(tree, telescope, books, open, plants, petals.mesh);
    return {
      group: root, radius: 4.8, lift: 1.5, props: [tree, telescope, books, open, plants],
      update(t) {
        crowns.forEach((crown, i) => { crown.rotation.set(Math.sin(t * 0.7 + i) * 0.05, Math.sin(t * 0.4 + i) * 0.08, Math.cos(t * 0.8 + i) * 0.05); });
        swing.rotation.x = Math.sin(t * 1.5) * 0.38;
        tube.rotation.set(0.75 + Math.sin(t * 0.35) * 0.18, Math.sin(t * 0.22) * 0.7, 0);
        open.position.y = 1.9 + Math.sin(t * 1.3) * 0.16; open.rotation.set(0.45, t * 0.35, 0);
        pages.forEach((leaf, i) => { leaf.rotation.z = (i ? 1 : -1) * (0.28 + Math.sin(t * 2.6) * 0.16); });
        petals.move((dummy, [a, b, c, d]) => { const life = (t * (0.045 + d * 0.03) + a) % 1; const reach = 0.6 + b * 2.4 + life * 2.2; const angle = c * TAU + life * 2.4; dummy.position.set(-0.9 + Math.cos(angle) * reach + life * 1.6, 4.4 - life * 6.4, -0.6 + Math.sin(angle) * reach); dummy.rotation.set(t * 2 * (0.5 + b) + a * 9, t * 1.4 + c * 9, t + d * 9); dummy.scale.setScalar(Math.min(1, life * 8, (1 - life) * 8)); });
      },
    };
  }

  /* 3. The harbour: office blocks above, an underwater drone at work below. */
  function harbour() {
    const random = seeded(5); const kit = new Kit(random); const root = new THREE.Group();
    const [w, h, d] = [8.4, 3.9, 5.2];
    kit.box(w, 0.75, d, 0xd9b98a, { at: [0, -h - 0.1, 0], vary: 0.04 });
    for (let i = 0; i < 34; i += 1) kit.rock(0.16 + random() * 0.42, [0x7a6f86, 0x8f7f77, 0xc9a877][i % 3], { at: [(random() - 0.5) * (w - 0.8), -h + 0.32, (random() - 0.5) * (d - 0.7)], scale: [1, 0.7, 1] });
    [[-3.2, 1.6, 0xff7a6b], [-1.5, 1.9, 0xffb35c], [1.7, 1.7, 0xf56fa1], [3.4, 0.7, 0xff7a6b], [0.4, 2.1, 0xb58cff]].forEach(([x, z, color]) => { for (let i = 0; i < 5; i += 1) { const a = i / 5 * TAU; kit.cyl(0.05, 0.1, 0.75 + random() * 0.4, 5, color, { at: [x + Math.cos(a) * 0.17, -h + 0.72, z + Math.sin(a) * 0.17], rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] }); } });
    root.add(kit.build(flat));
    const weeds = [[-2.4, 0.9], [2.6, 1.9], [-3.7, 0.2], [1, 2.2]].map(([x, z]) => { for (let i = 0; i < 3; i += 1) kit.cone(0.09, 1.3 + i * 0.35, 4, 0x3fae7f, { at: [(i - 1) * 0.17, 0.75 + i * 0.12, 0], scale: [1, 1, 0.4] }); const weed = group([x, -h + 0.25, z], kit.build(flat)); root.add(weed); return weed; });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), own(new THREE.MeshStandardMaterial({ color: 0x2fb4cf, transparent: true, opacity: 0.3, roughness: 0.08, depthWrite: false })));
    body.position.y = -h / 2; body.renderOrder = 3;
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 28, 18), own(new THREE.MeshStandardMaterial({ color: 0x59d3e4, transparent: true, opacity: 0.62, roughness: 0.12, flatShading: true, depthWrite: false })));
    surface.geometry.rotateX(-Math.PI / 2); surface.renderOrder = 4;
    root.add(body, surface);

    kit.geo(new THREE.CylinderGeometry(1.95, 1.35, 1.6, 10), 0x8a6a52, { at: [0, -0.5, 0], vary: 0.1 }).geo(new THREE.CylinderGeometry(2, 1.95, 0.24, 10), 0x76b356, { at: [0, 0.4, 0] });
    [[-0.85, -0.45, 1.05, 2.7, 0xf2e7d2], [0.35, -0.7, 0.95, 3.7, 0xe8795a], [0.95, 0.45, 0.85, 1.9, 0x4f8fa8]].forEach(([x, z, size, height, color]) => {
      kit.box(size, height, size, color, { at: [x, 0.5 + height / 2, z], vary: 0.02 }).box(size * 1.12, 0.12, size * 1.12, 0x39424d, { at: [x, 0.55 + height, z] });
      for (let row = 0; row < Math.floor(height / 0.5); row += 1) for (const side of [-0.27, 0.27]) { kit.box(size * 0.22, 0.24, 0.03, random() > 0.35 ? 0xffe9a8 : 0x5c7787, { at: [x + side * size, 0.85 + row * 0.5, z + size / 2 + 0.01], vary: 0 }); kit.box(0.03, 0.24, size * 0.22, random() > 0.35 ? 0xffe9a8 : 0x5c7787, { at: [x + size / 2 + 0.01, 0.85 + row * 0.5, z + side * size], vary: 0 }); }
    });
    const town = group([-1.75, 0, -0.95], kit.pine(-1.25, 0.5, 0.75, 0.6).build(flat));
    for (let i = 0; i < 9; i += 1) kit.box(0.34, 0.1, 1.5, 0xb98a5e, { at: [i * 0.39, 0.42, 0], vary: 0.12 });
    [0.1, 1.6, 3.05].forEach((x) => [-0.6, 0.6].forEach((z) => kit.cyl(0.08, 0.08, 1.9, 6, 0x8a6244, { at: [x, -0.35, z] })));
    const dock = group([0.2, 0, -1.1], kit.build(flat));
    kit.cyl(0.13, 0.2, 2.1, 8, 0xf0a63c, { at: [0, 1.4, 0] }).box(2.1, 0.16, 0.16, 0xf0a63c, { at: [0.55, 2.4, 0] }).box(0.45, 0.4, 0.4, 0x39424d, { at: [-0.4, 2.35, 0] });
    const crane = group([2.7, 0, -1.1], kit.build(flat));
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), own(new THREE.MeshBasicMaterial({ color: 0xffd98a })));
    root.add(cable);
    // A small inspection drone of the kind used under ships and bridges.
    kit.round(1.1, 0.42, 0.72, 0.14, 0xffc93d).round(0.95, 0.2, 0.78, 0.08, 0x27323c, { at: [0, -0.28, 0] }).sphere(0.2, 0x9fe9ff, { at: [0.55, 0.02, 0] }).torus(0.21, 0.045, 0x27323c, { at: [0.52, 0.02, 0], rot: [0, Math.PI / 2, 0] });
    [-0.3, 0.3].forEach((x) => [-0.44, 0.44].forEach((z) => kit.torus(0.17, 0.05, 0x27323c, { at: [x, 0, z] })));
    const drone = group([0, -2, 1], kit.build(glossy));
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.4, 20, 1, true), shaft(0xfff3b0, 0.5));
    beam.rotation.z = Math.PI / 2; beam.position.x = 1.85;
    const lamp = sprite(0xfff3b0, 0.9, 0.85); lamp.position.x = 0.75;
    drone.add(beam, lamp);
    const fish = flurry(26, new THREE.ConeGeometry(0.085, 0.34, 4).rotateZ(-Math.PI / 2), [0xffa24d, 0xffe08a, 0xff7a6b], 31);
    const bubbles = flurry(22, new THREE.IcosahedronGeometry(0.06, 1), [0xe3fbff], 32);
    kit.cyl(0.2, 0.3, 0.3, 12, 0xff6b57, { vary: 0 }).cyl(0.05, 0.05, 0.6, 6, 0xffffff, { at: [0, 0.4, 0] });
    const buoy = group([2.7, 0, 1.6], kit.build(glossy));
    const blink = sprite(0xff8f6b, 0.8, 1); blink.position.y = 0.78; buoy.add(blink);
    root.add(town, dock, crane, drone, buoy, fish.mesh, bubbles.mesh);
    const wave = surface.geometry.attributes.position;
    const hook = new THREE.Vector3(); const up = new THREE.Vector3(0, 1, 0); const span = new THREE.Vector3();
    return {
      group: root, radius: 5.2, lift: -0.4, props: [town, dock, crane, buoy, drone],
      update(t) {
        const rise = (x, z) => Math.sin(x * 1.3 + t * 1.6) * 0.07 + Math.cos(z * 1.7 + t * 1.2) * 0.06;
        for (let i = 0; i < wave.count; i += 1) wave.setY(i, rise(wave.getX(i), wave.getZ(i)));
        wave.needsUpdate = true;
        const swim = t * 0.38;
        drone.position.set(Math.sin(swim) * 2.6 + 0.2, -2.1 + Math.sin(t * 0.7) * 0.45, 1.25 + Math.sin(swim * 2) * 0.55);
        drone.rotation.set(Math.sin(t) * 0.05, Math.cos(swim) >= 0 ? Math.sin(t * 0.5) * 0.25 : Math.PI + Math.sin(t * 0.5) * 0.25, 0);
        hook.set(4.2, 2.4, -1.1); span.subVectors(drone.position, hook);
        cable.position.copy(hook).addScaledVector(span, 0.5); cable.scale.set(drone.scale.x, span.length(), drone.scale.x); cable.quaternion.setFromUnitVectors(up, span.normalize());
        buoy.position.y = rise(2.7, 1.6); buoy.rotation.z = Math.sin(t * 1.4) * 0.16; blink.material.opacity = Math.sin(t * 3) > 0.2 ? 1 : 0.12;
        weeds.forEach((weed, i) => { weed.rotation.z = Math.sin(t * 1.1 + i) * 0.16; });
        fish.move((dummy, [a, b, c, e], i) => { const speed = 0.22 + (i % 3) * 0.05; const angle = t * speed + a * 1.1 + (i % 3) * 2.1; dummy.position.set(Math.cos(angle) * (2.4 + b * 1.2), -1 - (i % 3) * 0.75 - c * 0.4 + Math.sin(t * 2 + e * 9) * 0.05, Math.sin(angle) * (1.3 + b * 0.7)); dummy.rotation.set(0, -angle - Math.PI / 2 + Math.sin(t * 8 + i) * 0.15, 0); dummy.scale.set(0.8 + e * 0.6, 1, 0.55); });
        bubbles.move((dummy, [a, b, c, e]) => { const life = (t * (0.12 + c * 0.1) + a) % 1; dummy.position.set((b - 0.5) * 7 + Math.sin(t * 2 + a * 9) * 0.1, -3.5 + life * 3.4, (e - 0.5) * 4); dummy.scale.setScalar(0.5 + c + life * 0.5); });
      },
    };
  }

  const pad = (kit, radius, options) => kit.island(radius, { depth: 0.72, ...options }).build(flat);

  /* 4. Chat project: speech bubbles, with messages flying between them. */
  function chat() {
    const kit = new Kit(seeded(11)); const root = new THREE.Group();
    root.add(pad(kit, 3.6, { grass: 0x67b06a, edge: 0x3f8657, soil: 0x5f6a4d }));
    const bubble = (width, height, color, tail) => { const shape = roundedRect(width, height, 0.42); const mesh = kit.slab(shape, 0.42, color, { at: [0, 0, -0.21] }, 0.09).cone(0.34, 0.8, 4, color, { at: [tail * width * 0.3, -height / 2 - 0.2, 0], rot: [0, Math.PI / 4, Math.PI + tail * 0.35], vary: 0 }).build(glossy); return mesh; };
    const first = group([-0.75, 2.35, -0.5], bubble(3.5, 1.7, 0xf4f8ea, -1));
    [[1.9, 0.28], [1.3, -0.2]].forEach(([width, y]) => kit.round(width, 0.2, 0.1, 0.05, 0x8ba594, { at: [-1.2 + width / 2, y, 0.32] }));
    first.add(kit.build(glossy));
    const second = group([1.15, 1.35, 1.15], bubble(2.5, 1.25, 0xc6f36a, 1));
    const dots = [-0.55, 0, 0.55].map((x) => { const dot = group([x, 0, 0.36], kit.sphere(0.16, 0x33501c).build(glossy)); second.add(dot); return dot; });
    const heart = new THREE.Shape(); heart.moveTo(0, -0.42); heart.bezierCurveTo(-0.85, 0.12, -0.42, 0.72, 0, 0.32); heart.bezierCurveTo(0.42, 0.72, 0.85, 0.12, 0, -0.42);
    const hearts = [0, 1, 2].map(() => { const item = group([0, 0, 0], kit.slab(heart, 0.16, 0xff6f7f).build(glossy)); root.add(item); return item; });
    const towers = [-1, 1].map((side) => { kit.cone(0.28, 1.5, 4, 0x46605a, { at: [0, 0.75, 0] }).cyl(0.03, 0.03, 0.6, 5, 0xffffff, { at: [0, 1.7, 0] }); const tower = group([side * 2.55, 0, -0.9 - side * 0.7], kit.build(flat)); const light = sprite(side > 0 ? 0xc6f36a : 0x8fe9ff, 0.95, 1); light.position.y = 2.05; tower.add(light); return tower; });
    const packets = Array.from({ length: 6 }, (_, i) => { const packet = sprite(i % 2 ? 0xc6f36a : 0x8fe9ff, 0.42, 1); root.add(packet); return packet; });
    kit.bush(-2.5, 0, 1.2, 0.9).bush(2.6, 0, 0.9, 0.8, 0x86c255).bush(-0.6, 0, 2.6, 0.6).pine(-0.4, 0, -2.4, 0.95, 0x3b7f5c).pine(1.2, 0, -2.3, 0.75, 0x3b7f5c);
    const plants = group([0, 0, 0], kit.build(flat));
    root.add(first, second, ...towers, plants);
    return {
      group: root, radius: 3.8, lift: 1, props: [first, second, ...towers, plants],
      update(t) {
        first.position.y = 2.45 + Math.sin(t * 1.1) * 0.13; first.rotation.set(0, 0.18 + Math.sin(t * 0.6) * 0.1, Math.sin(t * 0.9) * 0.025);
        second.position.y = 1.4 + Math.sin(t * 1.3 + 2) * 0.12; second.rotation.y = -0.16 + Math.sin(t * 0.7 + 1) * 0.12;
        dots.forEach((dot, i) => { dot.position.y = Math.max(0, Math.sin(t * 5 - i * 0.75)) * 0.24; });
        hearts.forEach((item, i) => { const life = (t * 0.27 + i / 3) % 1; item.position.set(-1.9 + Math.sin(t * 1.5 + i * 2) * 0.3 + i * 0.25, 3.1 + life * 2, 0); item.rotation.y = t + i; item.scale.setScalar(Math.sin(life * Math.PI) * 0.75 + 0.001); });
        packets.forEach((packet, i) => { const life = (t * 0.45 + i / 6) % 1; const x = i % 2 ? 1 - life : life; packet.position.set(-2.55 + x * 5.1, 2.05 + Math.sin(x * Math.PI) * 2.3, -0.2 - x * 1.4); packet.material.opacity = Math.sin(life * Math.PI); });
      },
    };
  }

  /* 5. QEvent: a small stage with a ticket, spotlights and confetti. */
  function event() {
    const kit = new Kit(seeded(12)); const root = new THREE.Group();
    root.add(pad(kit, 3.7, { grass: 0xc99255, edge: 0xa36d3f, soil: 0x7a4a35, rock: 0x57404a }));
    kit.cyl(2.35, 2.5, 0.4, 28, 0x5a2f3f, { at: [0, 0.2, -0.25], vary: 0.03 }).cyl(2.2, 2.2, 0.06, 28, 0xe58b5a, { at: [0, 0.43, -0.25], vary: 0 });
    for (const x of [-2.25, 2.25]) { kit.box(0.18, 4.3, 0.18, 0x3c3442, { at: [x, 2.3, -1.3] }); for (let i = 0; i < 6; i += 1) kit.box(0.3, 0.05, 0.3, 0x6d6078, { at: [x, 0.7 + i * 0.65, -1.3] }); }
    kit.box(4.75, 0.2, 0.2, 0x3c3442, { at: [0, 4.4, -1.3] });
    const stage = group([0, 0, 0], kit.build(flat));
    const bulbs = Array.from({ length: 9 }, (_, i) => { const bulb = sprite([0xffd166, 0xc6f36a, 0xff8fa3][i % 3], 0.6, 1); bulb.position.set(-2 + i * 0.5, 4.22, -1.15); stage.add(bulb); return bulb; });
    const shape = roundedRect(3.1, 1.6, 0.16);
    const ticket = new THREE.Group();
    kit.slab(shape, 0.16, 0xffdf9c, { at: [0, 0, -0.08] }, 0.05);
    [-1.58, 1.58].forEach((x) => kit.cyl(0.24, 0.24, 0.34, 18, 0x9a5a34, { at: [x, 0, 0], rot: [Math.PI / 2, 0, 0], vary: 0 }));
    for (let i = 0; i < 6; i += 1) kit.box(0.05, 0.14, 0.34, 0xb06a35, { at: [0.72, -0.62 + i * 0.25, 0], vary: 0 });
    [[1.35, 0.4], [0.95, 0.02], [1.15, -0.36]].forEach(([width, y], i) => kit.round(width, i ? 0.12 : 0.24, 0.32, 0.04, i ? 0xc98a48 : 0xe8674e, { at: [-1.2 + width / 2, y, 0] }));
    const star = new THREE.Shape(); for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 0.15 : 0.34; const a = i / 10 * TAU + Math.PI / 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    kit.slab(star, 0.3, 0xe8674e, { at: [1.13, 0, -0.15] }, 0.02);
    ticket.add(kit.build(glossy)); ticket.position.set(0, 2.25, 0.1);
    const lights = [[-2.1, 0xffe08a], [2.1, 0xff9fb5], [0, 0xc6f36a]].map(([x, color]) => { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 24, 1, true).translate(0, -2.1, 0), shaft(color, 0.42)); cone.position.set(x, 4.3, -1.15); stage.add(cone); return cone; });
    const crowd = [0xff8fa3, 0x7fe3d0, 0xffd166, 0xb7a1ff, 0xc6f36a, 0xff9d6b, 0x8fc7ff].map((color, i) => { const a = -0.95 + i * 0.32; const fan = group([Math.sin(a) * 2.95, 0.05, Math.cos(a) * 2.95 - 0.1], kit.cyl(0.13, 0.2, 0.46, 10, color, { at: [0, 0.25, 0], vary: 0 }).sphere(0.17, 0xf1c9a5, { at: [0, 0.62, 0] }).build(glossy)); return fan; });
    const confetti = flurry(80, new THREE.PlaneGeometry(0.13, 0.08), [0xffd166, 0xc6f36a, 0xff8fa3, 0x8fe9ff], 41);
    root.add(stage, ticket, ...crowd, confetti.mesh);
    return {
      group: root, radius: 3.9, lift: 1.2, props: [stage, ticket, ...crowd],
      update(t) {
        ticket.rotation.y = Math.sin(t * 0.7) * 0.55; ticket.rotation.z = Math.sin(t * 0.9) * 0.06; ticket.position.y = 2.3 + Math.sin(t * 1.4) * 0.14;
        lights.forEach((cone, i) => { cone.rotation.set(-0.35, 0, Math.sin(t * 0.9 + i * 2.1) * 0.45); });
        bulbs.forEach((bulb, i) => { bulb.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4 - i * 0.8)); });
        crowd.forEach((fan, i) => { fan.position.y = 0.05 + Math.abs(Math.sin(t * 3.2 + i * 0.9)) * 0.28; });
        confetti.move((dummy, [a, b, c, e]) => { const life = (t * (0.1 + e * 0.06) + a) % 1; dummy.position.set((b - 0.5) * 5 + Math.sin(t + a * 9) * 0.3, 5 - life * 5, (c - 0.5) * 4); dummy.rotation.set(t * 4 * (0.5 + b), t * 3 + c * 9, a * 9); dummy.scale.setScalar(Math.min(1, life * 9, (1 - life) * 9)); });
      },
    };
  }

  /* 6. MEDIFY: an appointment calendar whose slots fill in, and a beating heart. */
  function clinic() {
    const kit = new Kit(seeded(13)); const root = new THREE.Group();
    root.add(pad(kit, 3.6, { grass: 0x59b8a0, edge: 0x36897b, soil: 0x4a6a70, rock: 0x45506a }));
    kit.round(3.5, 3.1, 0.3, 0.14, 0xf1fbf7).round(3.5, 0.72, 0.34, 0.12, 0x26917f, { at: [0, 1.2, 0] });
    [-1, 1].forEach((x) => kit.cyl(0.08, 0.08, 0.6, 10, 0x1d4d4a, { at: [x, 1.65, 0], vary: 0 }));
    const board = group([-0.55, 2, -0.35], kit.build(glossy));
    const slots = Array.from({ length: 12 }, (_, i) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.12), own(new THREE.MeshStandardMaterial({ color: 0xc4e6da, roughness: 0.5 }))); mesh.position.set(-1.14 + (i % 4) * 0.76, 0.42 - Math.floor(i / 4) * 0.66, 0.17); board.add(mesh); return mesh; });
    const order = [5, 2, 8, 11, 0, 6, 3, 9];
    const heart = new THREE.Shape(); heart.moveTo(0, -0.62); heart.bezierCurveTo(-1.25, 0.15, -0.62, 1.05, 0, 0.45); heart.bezierCurveTo(0.62, 1.05, 1.25, 0.15, 0, -0.62);
    const pulse = group([2.05, 1.5, 0.75], kit.slab(heart, 0.34, 0xff6474, { at: [0, 0, -0.17] }, 0.12).build(glossy));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 48), own(new THREE.MeshBasicMaterial({ color: 0xff9aa4, transparent: true, depthWrite: false }))); ring.position.copy(pulse.position); root.add(ring);
    kit.round(1.15, 0.36, 0.3, 0.06, 0xffffff, { at: [0, 0, 0] }).round(0.36, 1.15, 0.3, 0.06, 0xffffff);
    const cross = group([-2.6, 1.15, 1.25], kit.build(glossy)); cross.scale.setScalar(0.62); cross.userData.size = 0.62;
    const pills = [[1.2, 0.35, 2.3, 0xffb35c], [-0.6, 0.35, 2.55, 0x7fe3d0]].map(([x, y, z, color]) => { kit.sphere(0.2, color, { at: [-0.22, 0, 0] }).cyl(0.2, 0.2, 0.44, 18, color, { at: [0, 0, 0], rot: [0, 0, Math.PI / 2], scale: [1, 0.5, 1], vary: 0 }).cyl(0.2, 0.2, 0.22, 18, 0xffffff, { at: [0.12, 0, 0], rot: [0, 0, Math.PI / 2], vary: 0 }).sphere(0.2, 0xffffff, { at: [0.23, 0, 0] }); return group([x, y, z], kit.build(glossy)); });
    kit.pine(2.3, 0, -1.6, 0.95, 0x2f7f72).pine(-2.6, 0, -1.2, 0.8, 0x2f7f72).bush(2.75, 0, -0.3, 0.8, 0x6fcf9c).bush(-1.6, 0, 2.1, 0.7, 0x6fcf9c);
    const plants = group([0, 0, 0], kit.build(flat));
    root.add(board, pulse, cross, ...pills, plants);
    const idle = new THREE.Color(0xc4e6da); const booked = new THREE.Color(0x35c08a);
    return {
      group: root, radius: 3.7, lift: 1, props: [board, pulse, cross, ...pills, plants],
      update(t) {
        const count = (t * 0.9) % (order.length + 3);
        slots.forEach((slot, i) => { const turn = order.indexOf(i); const on = turn >= 0 ? THREE.MathUtils.clamp((count - turn) * 3, 0, 1) : 0; slot.material.color.lerpColors(idle, booked, on); slot.scale.setScalar(1 + Math.sin(on * Math.PI) * 0.35); slot.position.z = 0.17 + on * 0.07; });
        const beat = (t * 1.15) % 1; const push = Math.exp(-beat * 9) + Math.exp(-Math.abs(beat - 0.24) * 14) * 0.6;
        pulse.children[0].scale.setScalar(1 + push * 0.16); pulse.rotation.y = Math.sin(t * 0.8) * 0.4;
        ring.scale.setScalar((0.7 + beat * 1.1) * pulse.scale.x + 0.001); ring.material.opacity = (1 - beat) * 0.8; ring.rotation.y = pulse.rotation.y;
        board.rotation.y = 0.2 + Math.sin(t * 0.5) * 0.09; board.position.y = 2.05 + Math.sin(t) * 0.07;
        cross.rotation.y = t * 0.8; cross.position.y = 1.2 + Math.sin(t * 1.4) * 0.12;
        pills.forEach((pill, i) => { pill.rotation.set(0, t * 0.5 + i, 0.4); pill.position.y = 0.55 + Math.sin(t * 1.6 + i * 2) * 0.13; });
      },
    };
  }

  /* 7. QKart: a trolley being filled outside a corner shop. */
  function shop() {
    const kit = new Kit(seeded(14)); const root = new THREE.Group();
    root.add(pad(kit, 3.8, { grass: 0x9a86d6, edge: 0x6f5bb0, soil: 0x5b4a86, rock: 0x453a63 }));
    kit.box(2.7, 2, 1.5, 0xf6e9ff, { at: [0, 1, 0], vary: 0.02 }).box(3, 0.16, 1.8, 0x51408a, { at: [0, 2.08, 0] }).box(0.72, 1.35, 0.06, 0x51408a, { at: [0.78, 0.7, 0.76] }).box(1.3, 0.85, 0.06, 0x9fe9ff, { at: [-0.45, 1.05, 0.76], vary: 0.02 });
    for (let i = 0; i < 9; i += 1) kit.box(0.31, 0.06, 0.85, i % 2 ? 0xffffff : 0xff7f8f, { at: [-1.24 + i * 0.31, 1.72, 1.1], rot: [0.42, 0, 0], vary: 0 });
    const store = group([-1.3, 0, -1.35], kit.build(flat));
    const name = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), label('QKart', 384, 121, { color: '#c6f36a', size: 0.86, weight: 800 })); name.position.set(0, 2.5, 0.5); store.add(name);
    store.rotation.y = 0.25;
    const bar = (a, b, r = 0.045, color = 0xe9e4fb) => { const from = new THREE.Vector3(...a); const to = new THREE.Vector3(...b); const middle = from.clone().add(to).multiplyScalar(0.5); const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())); kit.cyl(r, r, from.distanceTo(to), 8, color, { at: middle.toArray(), rot: [turn.x, turn.y, turn.z], vary: 0 }); };
    const top = [[-1.05, 1.7, -0.62], [1.15, 1.7, -0.72], [1.15, 1.7, 0.72], [-1.05, 1.7, 0.62]]; const low = [[-0.72, 0.75, -0.46], [0.85, 0.75, -0.5], [0.85, 0.75, 0.5], [-0.72, 0.75, 0.46]];
    for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; bar(top[i], top[j], 0.055); bar(low[i], low[j]); for (let k = 0; k < 5; k += 1) { const mix = (p, q) => p.map((v, n) => v + (q[n] - v) * k / 5); bar(mix(top[i], top[j]), mix(low[i], low[j]), 0.028); } bar(top[i].map((v, n) => (v + low[i][n]) / 2), top[j].map((v, n) => (v + low[j][n]) / 2), 0.028); }
    bar([1.15, 1.7, -0.6], [1.62, 2.05, -0.6]); bar([1.15, 1.7, 0.6], [1.62, 2.05, 0.6]); bar([1.62, 2.05, -0.72], [1.62, 2.05, 0.72], 0.08, 0xc6f36a); bar(low[1], [0.6, 0.35, -0.5]); bar(low[2], [0.6, 0.35, 0.5]); bar([0.6, 0.35, -0.5], [-0.8, 0.35, -0.46]); bar([0.6, 0.35, 0.5], [-0.8, 0.35, 0.46]);
    const trolley = group([0.95, 0.02, 1], kit.build(glossy)); trolley.scale.setScalar(1.12); trolley.userData.size = 1.12; trolley.rotation.y = -0.35;
    const wheels = [[-0.72, -0.46], [-0.72, 0.46], [0.55, -0.5], [0.55, 0.5]].map(([x, z]) => { const wheel = group([x, 0.19, z], kit.torus(0.13, 0.055, 0x2b2440).build(glossy)); trolley.add(wheel); return wheel; });
    const goods = [[0xff9d6b, 0], [0x7fe3d0, 1], [0xffd166, 2], [0xff7f8f, 0], [0xc6f36a, 1]].map(([color, type]) => { if (type === 0) kit.round(0.52, 0.52, 0.52, 0.06, color).box(0.54, 0.54, 0.1, 0xffffff, { vary: 0 }); else if (type === 1) kit.sphere(0.29, color); else kit.cone(0.33, 0.6, 4, color, { vary: 0.03 }); const item = new THREE.Group(); item.add(kit.build(glossy)); trolley.add(item); return item; });
    const rests = [[-0.35, 1.1, -0.15], [0.35, 1.08, 0.18], [0.1, 1.45, -0.2], [-0.35, 1.5, 0.2], [0.55, 1.5, 0]];
    kit.pine(2.5, 0, -1.7, 1, 0x6a57c4).pine(1.6, 0, -2.4, 0.75, 0x7d6ad6).bush(-2.9, 0, 0.7, 0.9, 0xb49cf0).bush(-1.5, 0, 2.4, 0.7, 0xb49cf0).round(0.62, 0.62, 0.62, 0.05, 0xc98f5e, { at: [-2, 0.32, 1.3], rot: [0, 0.4, 0] }).round(0.45, 0.45, 0.45, 0.05, 0xdca873, { at: [-1.95, 0.86, 1.32], rot: [0, 0.9, 0] });
    const plants = group([0, 0, 0], kit.build(flat));
    root.add(store, trolley, plants);
    return {
      group: root, radius: 3.8, lift: 0.9, props: [store, trolley, plants],
      update(t) {
        const cycle = (t * 0.7) % 8;
        goods.forEach((item, i) => { const fall = THREE.MathUtils.clamp(cycle - i, 0, 1); const [x, y, z] = rests[i]; const drop = fall < 0.7 ? 1 - (fall / 0.7) ** 2 : Math.abs(Math.sin((fall - 0.7) / 0.3 * Math.PI)) * 0.08; item.position.set(x, y + drop * 3.2, z); item.rotation.set(drop * 2, i + drop * 3, 0); item.scale.setScalar((fall > 0 ? 1 : 0.001) * THREE.MathUtils.clamp((7.8 - cycle) * 4, 0.001, 1)); });
        trolley.position.y = 0.02 + Math.abs(Math.sin(t * 6)) * 0.025; trolley.rotation.z = Math.sin(t * 1.2) * 0.02;
        wheels.forEach((wheel) => { wheel.rotation.z = -t * 3; });
        name.position.y = 2.52 + Math.sin(t * 1.5) * 0.06;
      },
    };
  }

  /* 8. The little planet: cars circle a tiny world. */
  function planet() {
    const random = seeded(17); const kit = new Kit(random); const root = new THREE.Group(); const spin = new THREE.Group(); root.add(spin);
    const R = 3.1; const bumpy = new THREE.IcosahedronGeometry(R, 9); const position = bumpy.attributes.position; const point = new THREE.Vector3();
    const colors = new Float32Array(position.count * 3); const land = new THREE.Color(0x79b85a); const hill = new THREE.Color(0xa7d86c); const sea = new THREE.Color(0x3fa9c9);
    const height = (p) => Math.sin(p.x * 1.5 + 1) * Math.cos(p.z * 1.4) + Math.sin(p.y * 1.9 + p.x) * 0.6;
    for (let i = 0; i < position.count; i += 3) { let level = 0; for (let j = 0; j < 3; j += 1) { point.fromBufferAttribute(position, i + j); level += height(point) / 3; } const low = level < -0.35; for (let j = 0; j < 3; j += 1) { point.fromBufferAttribute(position, i + j); const h = height(point); point.multiplyScalar(Math.abs(point.y) < 0.75 ? 1 : h < -0.35 ? 0.985 : 1 + h * 0.028); position.setXYZ(i + j, point.x, point.y, point.z); (low ? sea : level > 0.75 ? hill : land).toArray(colors, (i + j) * 3); } }
    bumpy.setAttribute('color', new THREE.BufferAttribute(colors, 3)); bumpy.computeVertexNormals();
    const globe = new THREE.Mesh(bumpy, flat); globe.castShadow = globe.receiveShadow = true; spin.add(globe);
    kit.geo(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 1.15, 96, 1, true), 0x3c4048, { vary: 0.02 });
    [-0.6, 0.6].forEach((y) => kit.geo(new THREE.CylinderGeometry(R + 0.06, R + 0.06, 0.07, 96, 1, true), 0xc6f36a, { at: [0, y, 0], vary: 0 }));
    for (let i = 0; i < 32; i += 1) { const a = i / 32 * TAU; kit.box(0.3, 0.06, 0.03, 0xffffff, { at: [Math.sin(a) * (R + 0.06), 0, Math.cos(a) * (R + 0.06)], rot: [0, a, 0], vary: 0 }); }
    spin.add(kit.build(flat));
    const up = new THREE.Vector3(0, 1, 0); const props = [];
    const plant = (lat, lon, build) => { const dir = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)); build(); const item = group([0, 0, 0], kit.build(flat)); item.position.copy(dir).multiplyScalar(R * 0.99); item.quaternion.setFromUnitVectors(up, dir); spin.add(item); props.push(item); return item; };
    for (let i = 0; i < 24; i += 1) { const lat = (i % 2 ? 1 : -1) * (0.36 + random() * 0.85); const lon = i / 24 * TAU + random() * 0.3; const type = i % 6; plant(lat, lon, () => { if (type === 0) kit.box(0.42, 0.5, 0.42, [0xff9d6b, 0xf4e3c3, 0xb7a1ff][i % 3], { at: [0, 0.25, 0] }).cone(0.42, 0.36, 4, 0x9c4f44, { at: [0, 0.67, 0], rot: [0, Math.PI / 4, 0] }); else if (type === 3) kit.box(0.34, 1.05, 0.34, 0x6f8fb5, { at: [0, 0.52, 0] }).box(0.2, 0.75, 0.36, 0xffe9a8, { at: [0, 0.55, 0], vary: 0 }); else if (type % 2) kit.pine(0, 0, 0, 0.42 + random() * 0.2, 0x3f8a5c); else kit.bush(0, 0, 0, 0.75, 0x8fcf5f).cyl(0.04, 0.05, 0.22, 5, 0x6b4a35, { at: [0, 0.06, 0] }); }); }
    const cars = [[0xc6f36a, 0, 0.62, 0.28], [0xff6b57, 2.2, 0.5, 0.28], [0xffffff, 4.1, -0.45, -0.28], [0x5fb7ff, 5.4, -0.58, -0.28]].map(([color, start, speed, lane]) => {
      kit.round(0.86, 0.22, 0.42, 0.08, color, { at: [0, 0.2, 0] }).round(0.44, 0.2, 0.36, 0.08, 0x25303a, { at: [-0.05, 0.38, 0] });
      [-0.26, 0.26].forEach((x) => [-0.2, 0.2].forEach((z) => kit.cyl(0.1, 0.1, 0.08, 12, 0x15181c, { at: [x, 0.1, z], rot: [Math.PI / 2, 0, 0], vary: 0 })));
      const model = kit.build(glossy); model.rotation.y = speed > 0 ? 0 : Math.PI;
      const lamp = sprite(0xfff1b8, 0.5, 0.9); lamp.position.set(speed > 0 ? 0.5 : -0.5, 0.2, 0);
      const car = group([0, lane, R + 0.06], model, lamp); car.rotation.x = Math.PI / 2;
      const pivot = group([0, 0, 0], car); spin.add(pivot);
      return { pivot, car, start, speed };
    });
    kit.rock(0.55, 0xd9d2e6, { vary: 0.08 }); const moon = group([0, 0, 0], kit.build(flat));
    const clouds = [0, 1, 2, 3].map((i) => { [[0, 0, 0.32], [0.3, 0.04, 0.24], [-0.3, 0.02, 0.22]].forEach(([x, y, r]) => kit.geo(new THREE.IcosahedronGeometry(r, 1), 0xffffff, { at: [x, y, 0], vary: 0.02 })); const cloud = group([0, 0, R + 0.95], kit.build(flat)); const pivot = group([0, 0, 0], cloud); pivot.rotation.set([0.75, -0.7, 0.45, -0.4][i], i * 1.7, 0); root.add(pivot); return pivot; });
    root.add(moon);
    spin.rotation.set(0.42, 0, -0.2);
    return {
      group: root, radius: 3.75, lift: 0, float: false, props: [...props, ...cars.map(({ car }) => car), moon],
      update(t) {
        spin.rotation.y = t * 0.1;
        cars.forEach(({ pivot, start, speed }) => { pivot.rotation.y = start + t * speed; });
        moon.position.set(Math.cos(t * 0.35) * 4.7, Math.sin(t * 0.35) * 1.6 + 1, Math.sin(t * 0.35) * 4.7); moon.rotation.y = t * 0.4;
        clouds.forEach((pivot, i) => { pivot.rotation.y += (i % 2 ? 1 : -1) * 0.0012; });
      },
    };
  }

  /* 9. The toolkit: rings of spinning words around a crystal. */
  function toolkit(groups) {
    const kit = new Kit(seeded(19)); const root = new THREE.Group();
    const base = pad(kit, 2.9, { grass: 0x5a86a8, edge: 0x40688c, soil: 0x3f5273, rock: 0x36405f }); base.position.y = -2.6; root.add(base);
    const palette = ['#c6f36a', '#7fe3d0', '#ffb878', '#ff9fb5'];
    const rings = groups.map(({ skills }, i) => {
      const radius = 3.5 - i * 0.18; const height = 0.8; const color = palette[i % palette.length];
      const { texture } = canvasTexture(4096, Math.round(4096 * height / (TAU * radius)), (context, w, h) => {
        context.fillStyle = 'rgba(6,16,26,.6)'; context.fillRect(0, 0, w, h);
        context.fillStyle = color; context.fillRect(0, 0, w, h * 0.045); context.fillRect(0, h * 0.955, w, h * 0.045);
        context.font = `700 ${h * 0.58}px Manrope, sans-serif`; context.textBaseline = 'middle';
        const text = `${skills.replaceAll(', ', '  ·  ')}  ·  `; const natural = context.measureText(text).width; const copies = Math.max(1, Math.round(w / natural)); const stretch = w / (natural * copies);
        context.save(); context.scale(stretch, 1); for (let copy = 0; copy < copies; copy += 1) context.fillText(text, copy * natural, h * 0.53); context.restore();
      });
      const shape = new THREE.CylinderGeometry(radius, radius, height, 72, 1, true);
      const front = new THREE.Mesh(shape, own(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })));
      const back = new THREE.Mesh(shape, own(new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.3, side: THREE.BackSide, depthWrite: false })));
      back.renderOrder = 1; front.renderOrder = 3;
      const ring = group([0, 1.75 - i * 1.1, 0], back, front); root.add(ring);
      return ring;
    });
    const crystal = group([0, 0.15, 0], new THREE.Mesh(new THREE.OctahedronGeometry(1, 0).scale(0.85, 1.5, 0.85), own(new THREE.MeshStandardMaterial({ color: 0xd9ff8a, emissive: 0x7fb52c, emissiveIntensity: 0.9, roughness: 0.15, flatShading: true }))));
    const halo = sprite(0xc6f36a, 6.5, 0.5); halo.position.y = 0.15; root.add(halo);
    const shards = Array.from({ length: 7 }, (_, i) => { const shard = group([0, 0, 0], new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0).scale(0.7, 1.4, 0.7), glow(palette[i % 4]))); root.add(shard); return shard; });
    kit.rock(0.5, 0x8aa3c4, { at: [-1.5, 0.1, 1.2] }).rock(0.34, 0x8aa3c4, { at: [1.6, 0.08, 1.1] }).pine(-1.6, 0, -1, 0.7, 0x4f9fa8).pine(1.7, 0, -0.9, 0.85, 0x4f9fa8).pine(0.5, 0, -1.9, 0.6, 0x4f9fa8);
    const plants = group([0, -2.6, 0], kit.build(flat)); root.add(crystal, plants);
    return {
      group: root, radius: 4.3, lift: -0.3, props: [crystal, ...rings, plants, ...shards],
      update(t) {
        rings.forEach((ring, i) => { ring.rotation.set(Math.sin(t * 0.4 + i) * 0.1 + 0.08, (i % 2 ? -1 : 1) * t * 0.16 + i, Math.cos(t * 0.35 + i * 1.4) * 0.1); });
        crystal.rotation.y = t * 0.7; crystal.position.y = 0.15 + Math.sin(t * 1.2) * 0.14; halo.material.opacity = 0.42 + Math.sin(t * 2) * 0.1;
        shards.forEach((shard, i) => { const a = t * 0.6 + i / 7 * TAU; shard.position.set(Math.cos(a) * 1.9, Math.sin(t + i * 1.7) * 1.3, Math.sin(a) * 1.9); shard.rotation.y = t * 2 + i; });
      },
    };
  }

  /* 10. The lighthouse: paper planes carry messages in and out. */
  function lighthouse() {
    const kit = new Kit(seeded(23)); const root = new THREE.Group();
    root.add(pad(kit, 4.2, { grass: 0x86b95c, edge: 0x5f9150, soil: 0x8a6350, rock: 0x5d5068 }));
    const tone = [0xfff3e4, 0xef6a56]; for (let i = 0; i < 5; i += 1) kit.cyl(0.92 - i * 0.1, 1.02 - i * 0.1, 0.8, 20, tone[i % 2], { at: [0, 0.4 + i * 0.8, 0], vary: 0 });
    kit.cyl(0.78, 0.7, 0.14, 20, 0x39424d, { at: [0, 4.07, 0], vary: 0 }).torus(0.76, 0.03, 0x39424d, { at: [0, 4.36, 0], rot: [Math.PI / 2, 0, 0] }).cone(0.62, 0.62, 20, 0xef6a56, { at: [0, 5.2, 0], vary: 0 }).box(0.42, 0.75, 0.1, 0x6e4639, { at: [0, 0.4, 0.98] }).box(0.24, 0.32, 0.1, 0x9fd9ee, { at: [0, 2, 0.8] });
    const tower = group([-1, 0, -0.9], kit.build(glossy));
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.72, 16), glow(0xffedb0)); lantern.position.y = 4.52; tower.add(lantern);
    const flare = sprite(0xffe6a0, 3.2, 0.8); flare.position.y = 4.52; tower.add(flare);
    const beams = group([0, 4.52, 0]); tower.add(beams);
    [0, Math.PI].forEach((turn) => { const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.7, 9, 24, 1, true).translate(0, -4.5, 0).rotateZ(Math.PI / 2), shaft(0xffeeb8, 0.5)); cone.rotation.y = turn; beams.add(cone); });
    kit.box(1.5, 1, 1.15, 0xfff3e4, { at: [0, 0.5, 0], vary: 0.02 }).geo(new THREE.CylinderGeometry(0.85, 0.85, 1.7, 3), 0x4f6f8f, { at: [0, 1.32, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.8] }).box(0.32, 0.6, 0.06, 0x6e4639, { at: [0.25, 0.3, 0.59] }).box(0.32, 0.3, 0.06, 0xffe08a, { at: [-0.35, 0.55, 0.59], vary: 0 });
    const house = group([1.35, 0, -0.75], kit.build(flat)); house.rotation.y = -0.25;
    kit.cyl(0.07, 0.08, 1, 8, 0x8a6244, { at: [0, 0.5, 0] }).round(0.95, 0.6, 0.55, 0.12, 0xc6f36a, { at: [0, 1.25, 0] }).box(0.5, 0.05, 0.04, 0x33451a, { at: [0, 1.32, 0.28], vary: 0 });
    const mailbox = group([0.75, 0, 1.85], kit.build(glossy)); mailbox.rotation.y = 0.2; mailbox.scale.setScalar(1.15); mailbox.userData.size = 1.15;
    kit.box(0.05, 0.42, 0.05, 0xef6a56, { at: [0, 0.21, 0] }).box(0.05, 0.16, 0.24, 0xef6a56, { at: [0, 0.38, 0.1] }); const flag = group([0.5, 1.25, 0], kit.build(flat)); mailbox.add(flag);
    kit.pine(3, 0, -0.4, 0.9).pine(2.6, 0, -1.8, 1.15).pine(-2.9, 0, 0.3, 0.85).bush(-1.9, 0, 1.7, 1).bush(2.5, 0, 1.2, 0.85, 0x9ccf62).rock(0.4, 0x8d8494, { at: [-0.7, 0.14, 2.7] }).rock(0.26, 0x9a95a0, { at: [-0.2, 0.1, 2.95] });
    const plants = group([0, 0, 0], kit.build(flat));
    const paper = new THREE.BufferGeometry(); paper.setAttribute('position', new THREE.Float32BufferAttribute([0.62, 0, 0, -0.42, 0.05, 0.42, -0.42, 0, 0.07, 0.62, 0, 0, -0.42, 0, -0.07, -0.42, 0.05, -0.42, 0.62, 0, 0, -0.42, 0, 0.07, -0.42, -0.24, 0, 0.62, 0, 0, -0.42, -0.24, 0, -0.42, 0, -0.07], 3)); paper.computeVertexNormals();
    const paperMaterial = own(new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, flatShading: true, roughness: 0.8, emissive: 0x443c3a }));
    const planes = Array.from({ length: 6 }, (_, i) => { const mesh = new THREE.Mesh(paper, paperMaterial); mesh.castShadow = true; const plane = group([0, 0, 0], mesh); root.add(plane); return { plane, radius: 3 + i * 0.34, height: 1.5 + (i * 1.3) % 3.6, speed: 0.5 + (i % 3) * 0.12, start: i * 1.05 }; });
    root.add(tower, house, mailbox, plants);
    const ahead = new THREE.Vector3();
    return {
      group: root, radius: 4.6, lift: 1.7, props: [tower, house, mailbox, plants, ...planes.map(({ plane }) => plane)],
      update(t) {
        beams.rotation.y = t * 0.6; flare.material.opacity = 0.65 + Math.sin(t * 2.2) * 0.2;
        flag.rotation.x = Math.sin(t * 2) > 0 ? -0.1 : -1.4;
        planes.forEach(({ plane, radius, height, speed, start }) => { const at = (time, target) => { const a = time * speed + start; return target.set(Math.cos(a) * radius, height + Math.sin(a * 2) * 0.55, Math.sin(a) * radius * 0.9); }; at(t, plane.position); at(t + 0.1, ahead); const dx = ahead.x - plane.position.x; const dz = ahead.z - plane.position.z; plane.rotation.set(0.35, -Math.atan2(dz, dx), Math.atan2(ahead.y - plane.position.y, Math.hypot(dx, dz)), 'YZX'); });
      },
    };
  }

  return { studio, garden, harbour, chat, event, clinic, shop, planet, toolkit, lighthouse };
}

/* The guide: a small robot that flies ahead of the camera and greets visitors. */
export function createGuide({ glossy, sprite, glow }) {
  const kit = new Kit(); const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  body.add(kit.round(0.86, 0.78, 0.66, 0.3, 0xf6f8ee, { at: [0, -0.62, 0] }).round(0.4, 0.2, 0.06, 0.05, 0xc6f36a, { at: [0, -0.55, 0.33] }).cyl(0.2, 0.3, 0.14, 18, 0x33414a, { at: [0, -1.05, 0], vary: 0 }).build(glossy));
  const head = new THREE.Group(); body.add(head);
  head.add(kit.round(1.25, 0.95, 0.95, 0.38, 0xf6f8ee, { at: [0, 0.32, 0] }).round(0.98, 0.6, 0.2, 0.1, 0x14212a, { at: [0, 0.32, 0.42] }).cyl(0.03, 0.03, 0.3, 8, 0x33414a, { at: [0, 0.92, 0], vary: 0 }).cyl(0.16, 0.16, 0.12, 16, 0xc6f36a, { at: [-0.65, 0.32, 0], rot: [0, 0, Math.PI / 2], vary: 0 }).cyl(0.16, 0.16, 0.12, 16, 0xc6f36a, { at: [0.65, 0.32, 0], rot: [0, 0, Math.PI / 2], vary: 0 }).build(glossy));
  const eyes = [-0.21, 0.21].map((x) => { const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.1, 4, 10), glow(0xd6ff7a)); eye.position.set(x, 0.34, 0.535); eye.scale.z = 0.3; head.add(eye); return eye; });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 14, Math.PI), glow(0xd6ff7a)); smile.position.set(0, 0.2, 0.54); smile.rotation.z = Math.PI; head.add(smile);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), glow(0xffb878)); tip.position.y = 1.1; head.add(tip);
  const arms = [-1, 1].map((side) => { const arm = new THREE.Group(); arm.position.set(side * 0.5, -0.45, 0); arm.add(kit.round(0.19, 0.55, 0.19, 0.09, 0xe3e8d8, { at: [0, -0.24, 0] }).sphere(0.13, 0xc6f36a, { at: [0, -0.55, 0] }).build(glossy)); body.add(arm); return arm; });
  const thruster = sprite(0xc6f36a, 1.2, 0.8); thruster.position.y = -1.3; body.add(thruster);
  return {
    root,
    update(t, { gaze, travel, wave }) {
      const blink = t % 3.6 < 0.13 ? 0.12 : 1;
      eyes.forEach((eye) => { eye.scale.y = blink; });
      body.position.y = Math.sin(t * 2) * 0.12;
      head.rotation.set(gaze.y * 0.3, gaze.x * 0.55, Math.sin(t * 1.1) * 0.05);
      body.rotation.set(travel * 0.55, 0, Math.sin(t * 1.3) * 0.05);
      arms[0].rotation.z = -0.35 + Math.sin(t * 2) * 0.1 - travel * 0.6;
      arms[1].rotation.z = THREE.MathUtils.lerp(0.35 + travel * 0.6, 2.5 + Math.sin(t * 9) * 0.35, wave);
      tip.scale.setScalar(1 + Math.sin(t * 4) * 0.2);
      thruster.scale.set(0.9 + Math.sin(t * 18) * 0.08, 1.3 + travel * 1.2 + Math.sin(t * 23) * 0.12, 1);
    },
  };
}
