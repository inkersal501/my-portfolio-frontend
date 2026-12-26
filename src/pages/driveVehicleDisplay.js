import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function release(root, sharedEnvironment) {
  const resources = new Set();
  root.traverse(({ geometry, material }) => {
    if (geometry) resources.add(geometry);
    for (const mat of [].concat(material || [])) {
      resources.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture && value !== sharedEnvironment) resources.add(value);
    }
  });
  for (const resource of resources) {
    resource.source?.data?.close?.();
    resource.dispose();
  }
  root.removeFromParent();
}

export function createVehicleDisplay(car, renderer, onStatus) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const studio = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const reflections = generator.fromScene(studio, 0.04);
  studio.dispose();
  generator.dispose();

  let controller;
  let current;
  let selected;
  let attempt;
  let finishes = [];
  let appearance;

  function applyFinish() {
    for (const { material, key, original } of finishes) {
      material.color.copy(original);
      if (appearance[key] !== 'factory') material.color.set(appearance[key]);
    }
  }

  async function select(vehicle, settings, nextAttempt) {
    appearance = settings;
    if (selected === vehicle && attempt === nextAttempt) {
      applyFinish();
      return;
    }
    selected = vehicle;
    attempt = nextAttempt;
    controller?.abort();
    if (current) release(current, reflections.texture);
    current = undefined;
    finishes = [];
    if (!vehicle.asset) {
      onStatus({ id: vehicle.id, phase: 'ready' });
      return;
    }
    const request = new AbortController();
    controller = request;
    onStatus({ id: vehicle.id, phase: 'loading' });
    try {
      const response = await fetch(vehicle.asset.url, { signal: request.signal });
      if (!response.ok) throw new Error('Vehicle download failed');
      const data = await response.arrayBuffer();
      if (request.signal.aborted) return;
      const { scene: model } = await loader.parseAsync(data, '');
      if (request.signal.aborted) { release(model); return; }
      const anchor = new THREE.Group();
      anchor.add(model);
      model.rotation.y += vehicle.asset.yaw;
      const bounds = new THREE.Box3().setFromObject(model, true);
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
      anchor.scale.setScalar(vehicle.asset.length / (bounds.max.z - bounds.min.z));
      const materials = new Set();
      model.traverse((part) => {
        part.layers.enable(1);
        part.castShadow = true;
        for (const mat of [].concat(part.material || [])) materials.add(mat);
      });
      for (const material of materials) {
        if (material.isMeshStandardMaterial) {
          material.envMap = reflections.texture;
          material.envMapIntensity = 0.75;
        }
        for (const key of ['paint', 'wheels']) {
          if (vehicle.asset[key]?.includes(material.name)) {
            finishes.push({ material, key, original: material.color.clone() });
          }
        }
      }
      applyFinish();
      current = anchor;
      car.add(anchor);
      onStatus({ id: vehicle.id, phase: 'ready' });
    } catch {
      if (!request.signal.aborted) onStatus({ id: vehicle.id, phase: 'error' });
    }
  }

  return {
    select,
    dispose() {
      controller?.abort();
      if (current) release(current, reflections.texture);
      reflections.dispose();
    },
  };
}
