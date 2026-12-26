import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function seeded(seed) {
  let state = seed * 7919 + 17;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

export function roundedRect(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y); shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius); shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height); shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius); shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  draw?.(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, context, canvas };
}

// Collects simple coloured shapes and merges them into one mesh, so a whole
// house or tree costs a single draw call.
export class Kit {
  constructor(random = Math.random) {
    this.random = random;
    this.parts = [];
  }

  geo(source, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, vary = 0.05 } = {}) {
    const geometry = source.index ? source.toNonIndexed() : source;
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal'].includes(name)) geometry.deleteAttribute(name);
    const size = Array.isArray(scale) ? scale : [scale, scale, scale];
    geometry.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...size),
    ));
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const base = new THREE.Color(color);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i += 3) {
      tint.copy(base).multiplyScalar(1 + (this.random() - 0.5) * 2 * vary);
      for (let j = 0; j < 3; j += 1) tint.toArray(colors, (i + j) * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  box(w, h, d, color, options) { return this.geo(new THREE.BoxGeometry(w, h, d), color, options); }
  round(w, h, d, r, color, options) { return this.geo(new RoundedBoxGeometry(w, h, d, 3, r), color, { vary: 0, ...options }); }
  cyl(top, bottom, h, sides, color, options) { return this.geo(new THREE.CylinderGeometry(top, bottom, h, sides), color, options); }
  cone(r, h, sides, color, options) { return this.geo(new THREE.ConeGeometry(r, h, sides), color, options); }
  rock(r, color, options) { return this.geo(new THREE.DodecahedronGeometry(r, 0), color, { vary: 0.12, ...options }); }
  blob(r, color, options) {
    const geometry = new THREE.IcosahedronGeometry(r, 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i); const y = position.getY(i); const z = position.getZ(i);
      const push = 1 + (Math.sin(x * 5 / r + 1) + Math.sin(y * 6 / r + 2) + Math.sin(z * 5.5 / r)) * 0.035;
      position.setXYZ(i, x * push, y * push, z * push);
    }
    return this.geo(geometry, color, { vary: 0.09, ...options });
  }
  sphere(r, color, options) { return this.geo(new THREE.SphereGeometry(r, 24, 16), color, { vary: 0, ...options }); }
  torus(r, tube, color, options) { return this.geo(new THREE.TorusGeometry(r, tube, 10, 32), color, { vary: 0, ...options }); }
  slab(shape, depth, color, options, bevel = 0.06) {
    return this.geo(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }), color, { vary: 0, ...options });
  }

  pine(x, y, z, size = 1, color = 0x3f7d57) {
    this.cyl(0.09 * size, 0.13 * size, 0.6 * size, 6, 0x6b4a35, { at: [x, y + 0.3 * size, z] });
    [[0.72, 0.95, 0.85], [0.56, 0.85, 1.4], [0.38, 0.75, 1.92]].forEach(([r, h, up]) => this.cone(r * size, h * size, 8, color, { at: [x, y + up * size, z], rot: [0, x + up, 0], vary: 0.12 }));
    return this;
  }
  bush(x, y, z, size = 1, color = 0x6fae4e) { return this.blob(0.4 * size, color, { at: [x, y + 0.22 * size, z], scale: [1.15, 0.8, 1] }); }

  // A floating island: grass on top, soil and rock narrowing to a point underneath.
  island(radius, { grass = 0x6fb04f, edge = 0x4e8a42, soil = 0x8a5f43, rock = 0x5d5560, depth = 1 } = {}) {
    const sides = 30;
    const rings = [[0, 0.02, grass], [0.5, 0.05, grass], [0.86, 0.02, grass], [1, -0.12, edge], [1.01, -0.42, edge], [0.9, -0.72, soil], [0.76, -1.6, soil], [0.52, -2.7, rock], [0.27, -3.9, rock], [0, -4.9, rock]];
    const wobble = Array.from({ length: sides }, (_, i) => 1 + Math.sin(i * 1.26 + radius) * 0.05 + Math.sin(i * 2.51) * 0.04 + (this.random() - 0.5) * 0.05);
    const points = rings.map(([size, y], ring) => Array.from({ length: sides }, (_, i) => {
      const angle = i / sides * Math.PI * 2;
      const reach = radius * size * (ring < 2 ? 1 : wobble[i]) * (ring > 5 ? 1 + (this.random() - 0.5) * 0.28 : 1);
      return [Math.cos(angle) * reach, (y < -0.5 ? y * depth + (this.random() - 0.5) * 0.35 * depth : y), Math.sin(angle) * reach];
    }));
    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      const vertices = [];
      for (let i = 0; i < sides; i += 1) {
        const next = (i + 1) % sides;
        const [a, b, c, d] = [points[ring][i], points[ring][next], points[ring + 1][i], points[ring + 1][next]];
        if (ring > 0) vertices.push(...a, ...b, ...c);
        if (ring < rings.length - 2) vertices.push(...b, ...d, ...c);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      if (vertices.length) this.geo(geometry, rings[ring + 1][2], { vary: 0.1 });
    }
    return this;
  }

  build(material, { shadow = true } = {}) {
    const geometry = mergeGeometries(this.parts);
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }
}
