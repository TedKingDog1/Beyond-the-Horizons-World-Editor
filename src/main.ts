import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BIOME_OPTIONS, DEFAULT_WORLD_CONFIG, type BiomeRegion, type WorldConfig } from './world/WorldConfig';
import { downloadWorldConfig, loadWorldConfig, saveWorldConfig } from './world/WorldStorage';
import { buildTerrainPreview, terrainHeightAt } from './terrain/TerrainPreview';
import { SdfTerrainField } from './terrain/SdfTerrainField';
import { MarchingTetrahedraMesher } from './terrain/MarchingTetrahedraMesher';
import { TerrainBuildQueue } from './terrain/TerrainBuildQueue';
import type { TerrainRegion, TerrainBrushOperation } from './terrain/TerrainArchitecture';
import './style.css';

const config = loadWorldConfig();
const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Application root #app was not found.');

app.innerHTML = `
  <header class="topbar">
    <div class="brand"><div class="brand-mark">A</div><div><div class="brand-name">ARCHITEXTURE</div><div class="brand-subtitle">WORLD EDITOR <span>·</span> BEYOND THE HORIZONS</div></div></div>
    <div class="top-actions"><span class="save-state" id="save-state">All changes saved</span><button class="button button-quiet" id="reset-button">Reset</button><button class="button button-primary" id="export-button">Export world.json</button></div>
  </header>
  <main class="workspace">
    <aside class="sidebar left-sidebar">
      <div class="panel-heading"><span>WORLD</span><span class="muted">01</span></div>
      <label class="field-label" for="world-name">World name</label><input id="world-name" class="text-input" type="text" />
      <div class="section-heading">DIMENSIONS <span class="info-dot" title="Physical world bounds. Changing these will not stretch terrain.">i</span></div>
      <p class="helper">Physical size of the editable world.</p>
      <div class="field-grid">
        <label>Width <div class="input-unit"><input id="width" type="number" min="128" step="128"/><span>m</span></div></label>
        <label>Length <div class="input-unit"><input id="length" type="number" min="128" step="128"/><span>m</span></div></label>
      </div>
      <label class="field-label" for="max-height">Maximum height</label><div class="input-unit"><input id="max-height" type="number" min="64" step="64"/><span>m</span></div>
      <div class="section-heading">SCALE</div>
      <p class="helper">Controls world-unit conversion, independently of world dimensions.</p>
      <label class="field-label" for="scale">World units per meter</label><input id="scale" class="text-input" type="number" min="0.001" step="0.1"/>
      <div class="section-heading">TERRAIN</div>
      <label class="field-label" for="tile-size">Tile size</label><div class="input-unit"><input id="tile-size" type="number" min="16" step="16"/><span>m</span></div>
      <label class="field-label" for="resolution">Voxel resolution</label><div class="input-unit"><input id="resolution" type="number" min="0.25" step="0.25"/><span>m</span></div>
      <label class="field-label" for="playable-area">Initial playable area</label><div class="input-unit"><input id="playable-area" type="number" min="128" step="128"/><span>m</span></div>
      <div class="architecture-note"><div class="note-title"><span class="status-dot"></span> TERRAIN FOUNDATION</div><strong>Volumetric SDF</strong><p>Designed for true 3D terrain: caves, overhangs, cliffs and tunnels.</p></div>
      <div class="section-heading biome-heading">BIOME REGIONS</div>
      <p class="helper">Assign climate and environment types to specific areas of your world.</p>
      <button class="button button-primary biome-add" id="add-biome-region">+ Add biome region</button>
      <div id="biome-region-list" class="biome-region-list"></div>
      <p class="biome-footnote">Regions use world coordinates. Positive X points east; positive Z points south. Blend distance softens biome borders.</p>
    </aside>
    <section class="viewport-panel">
      <div class="viewport-toolbar"><div><span class="view-indicator"></span> WORLD VIEW <span class="toolbar-divider">/</span> TERRAIN SCULPT</div><div class="view-tools"><button class="tool-button active" id="view-home" title="Reset view">⌂</button><button class="tool-button" id="toggle-grid" title="Toggle grid">▦</button></div></div>
      <div id="viewport"></div>
      <div class="sculpt-panel" id="sculpt-panel"><div class="sculpt-panel-title">TERRAIN SCULPTING</div><div class="sculpt-tools"><button class="sculpt-tool active" data-sculpt-tool="add">＋ Build</button><button class="sculpt-tool" data-sculpt-tool="subtract">− Remove</button><button class="sculpt-tool" data-sculpt-tool="smooth">≈ Smooth</button></div><label class="sculpt-slider">Brush radius <strong id="brush-radius-value">32 m</strong><input id="brush-radius" type="range" min="8" max="100" step="4" value="32"></label><label class="sculpt-slider">Strength <strong id="brush-strength-value">65%</strong><input id="brush-strength" type="range" min="10" max="100" step="5" value="65"></label><div class="sculpt-actions"><button class="tool-button" id="terrain-undo" title="Undo terrain stroke">↶ Undo</button><button class="tool-button" id="terrain-redo" title="Redo terrain stroke">↷ Redo</button></div><div class="sculpt-help">Click and drag on the terrain to sculpt. Orbit with the right mouse button.</div></div>
      <div class="viewport-hint"><span>LEFT DRAG</span> Sculpt <span>·</span> <span>RIGHT DRAG</span> Pan <span>·</span> <span>SCROLL</span> Zoom</div>
      <div class="viewport-coordinates" id="world-stats">4.0 km × 4.0 km <span>·</span> 16.0 km²</div>
      <div class="preview-banner" id="terrain-status">BUILDING SDF TERRAIN <span>Generating the initial editable volume…</span></div>
    </section>
    <aside class="sidebar right-sidebar">
      <div class="panel-heading">SCENE <span class="muted">OUTLINER</span></div>
      <div class="scene-item selected"><span class="scene-icon">◇</span><span>World</span><span class="scene-tag">ROOT</span></div>
      <div class="scene-item indent"><span class="scene-icon terrain-icon">▱</span><span>Terrain volume</span><span class="scene-tag">SDF</span></div>
      <div class="scene-item indent"><span class="scene-icon water-icon">≈</span><span>Water</span><span class="scene-tag">—</span></div>
      <div class="scene-item indent"><span class="scene-icon">♧</span><span>Environment</span><span class="scene-tag">—</span></div>
      <div class="scene-item indent"><span class="scene-icon">⌂</span><span>Structures</span><span class="scene-tag">—</span></div>
      <div class="right-card"><div class="right-card-title">WORLD SUMMARY</div><div class="summary-row"><span>World area</span><strong id="area-value">16.0 km²</strong></div><div class="summary-row"><span>Tile layout</span><strong id="tile-layout">32 × 32</strong></div><div class="summary-row"><span>World scale</span><strong id="scale-value">1 : 1</strong></div></div>
      <div class="right-card roadmap"><div class="right-card-title">EDITOR ROADMAP</div><div class="roadmap-step current"><span>01</span><div><strong>World foundation</strong><small>In progress</small></div></div><div class="roadmap-step"><span>02</span><div><strong>Volumetric terrain</strong><small>SDF + mesh extraction</small></div></div><div class="roadmap-step"><span>03</span><div><strong>Sculpting tools</strong><small>Add, subtract, smooth</small></div></div><div class="roadmap-step"><span>04</span><div><strong>World export</strong><small>Chunked world package</small></div></div></div>
    </aside>
  </main>
`;

const viewport = document.querySelector<HTMLDivElement>('#viewport')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111a22');
scene.fog = new THREE.Fog('#111a22', 1800, 8500);
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 20000);
camera.position.set(760, 620, 820);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0, 0);
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight(0xb9d7e8, 0x28332e, 2.0));
const sun = new THREE.DirectionalLight(0xffe6c2, 2.4);
sun.position.set(-1800, 3000, 1200);
scene.add(sun);

const grid = new THREE.GridHelper(4000, 40, 0x55717c, 0x293d48);
scene.add(grid);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x293d38, roughness: 1, metalness: 0 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -2;
scene.add(ground);

// The visible terrain is extracted from the authoritative 3D SDF volume.
const terrainMaterial = new THREE.MeshStandardMaterial({ color: 0x617d67, roughness: 0.96, metalness: 0, side: THREE.DoubleSide });
let terrainMesh: THREE.Mesh | null = null;
let terrainRegion: TerrainRegion | null = null;
let terrainField: SdfTerrainField | null = null;
const terrainMesher = new MarchingTetrahedraMesher();
let terrainBuildQueue: TerrainBuildQueue | null = null;
let sculptTool: TerrainBrushOperation = 'add';
let brushRadius = 32;
let brushStrength = 0.65;
let strokeActive = false;
let strokeChanged = false;
let rebuildTimer = 0;
let rebuildInProgress = false;
let rebuildRequested = false;
const livePreviewIntervalMs = 300;
const undoStack: Float32Array[] = [];
const redoStack: Float32Array[] = [];
const maxUndoSteps = 12;

function updateUndoButtons() {
  (document.querySelector<HTMLButtonElement>('#terrain-undo')!).disabled = undoStack.length === 0;
  (document.querySelector<HTMLButtonElement>('#terrain-redo')!).disabled = redoStack.length === 0;
}
function pushUndoSnapshot() {
  if (!terrainRegion) return;
  undoStack.push(terrainRegion.samples.slice());
  if (undoStack.length > maxUndoSteps) undoStack.shift();
  redoStack.length = 0;
  updateUndoButtons();
}
function scheduleTerrainRebuild() {
  if (!terrainRegion || !terrainBuildQueue) return;
  // Keep at most one mesh build running. While it works, remember that a newer
  // terrain revision needs a follow-up build instead of stacking expensive jobs.
  if (rebuildInProgress) {
    rebuildRequested = true;
    return;
  }
  if (rebuildTimer) return;
  rebuildTimer = window.setTimeout(async () => {
    rebuildTimer = 0;
    if (!terrainRegion || !terrainBuildQueue) return;
    rebuildInProgress = true;
    const region = terrainRegion;
    const revisionAtStart = region.revision;
    try {
      const result = await terrainBuildQueue.rebuild(region);
      if (result && terrainMesh && region === terrainRegion) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(result.positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(result.normals, 3));
        geometry.setIndex(new THREE.BufferAttribute(result.indices, 1));
        geometry.computeBoundingSphere();
        const previous = terrainMesh.geometry;
        terrainMesh.geometry = geometry;
        previous.dispose();
        const status = document.querySelector<HTMLDivElement>('#terrain-status');
        if (status) status.innerHTML = 'LIVE SDF TERRAIN <span>Revision ' + revisionAtStart + ' · ' + region.voxelSize + 'm samples · ' + Math.floor(result.indices.length / 3).toLocaleString() + ' triangles</span>';
      }
    } finally {
      rebuildInProgress = false;
      const needsAnotherBuild = rebuildRequested || (region === terrainRegion && region.revision !== revisionAtStart);
      rebuildRequested = false;
      if (needsAnotherBuild) scheduleTerrainRebuild();
    }
  }, livePreviewIntervalMs);
}
function restoreTerrainSnapshot(from: Float32Array[], to: Float32Array[]) {
  if (!terrainRegion || !from.length) return;
  to.push(terrainRegion.samples.slice());
  terrainRegion.samples.set(from.pop()!);
  terrainRegion.revision++;
  scheduleTerrainRebuild();
  updateUndoButtons();
}
document.querySelector('#terrain-undo')!.addEventListener('click', () => restoreTerrainSnapshot(undoStack, redoStack));
document.querySelector('#terrain-redo')!.addEventListener('click', () => restoreTerrainSnapshot(redoStack, undoStack));
document.querySelectorAll<HTMLButtonElement>('[data-sculpt-tool]').forEach(button => button.addEventListener('click', () => {
  sculptTool = button.dataset.sculptTool as TerrainBrushOperation;
  document.querySelectorAll('[data-sculpt-tool]').forEach(item => item.classList.toggle('active', item === button));
}));
document.querySelector<HTMLInputElement>('#brush-radius')!.addEventListener('input', event => {
  brushRadius = Number((event.currentTarget as HTMLInputElement).value);
  document.querySelector('#brush-radius-value')!.textContent = brushRadius + ' m';
});
document.querySelector<HTMLInputElement>('#brush-strength')!.addEventListener('input', event => {
  brushStrength = Number((event.currentTarget as HTMLInputElement).value) / 100;
  document.querySelector('#brush-strength-value')!.textContent = Math.round(brushStrength * 100) + '%';
});

buildTerrainPreview(config).then(({ region, mesh, field }) => {
  terrainRegion = region;
  terrainField = field;
  terrainBuildQueue = new TerrainBuildQueue(terrainMesher);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  terrainMesh = new THREE.Mesh(geometry, terrainMaterial);
  terrainMesh.name = 'Editable SDF terrain';
  terrainMesh.userData.sdfRegion = region;
  terrainMesh.userData.sdfField = field;
  scene.add(terrainMesh);
  const status = document.querySelector<HTMLDivElement>('#terrain-status');
  if (status) status.innerHTML = 'LIVE SDF TERRAIN <span>' + region.dimensions.x + 'm × ' + region.dimensions.z + 'm starter patch · ' + region.voxelSize + 'm samples</span>';
  updateUndoButtons();
}).catch(error => {
  console.error('SDF terrain generation failed:', error);
  const status = document.querySelector<HTMLDivElement>('#terrain-status');
  if (status) status.innerHTML = 'SDF GENERATION ERROR <span>Open the browser console for details</span>';
});

const sculptRaycaster = new THREE.Raycaster();
const sculptPointer = new THREE.Vector2();
const sculptHit = new THREE.Vector3();
function getSculptHit(event: PointerEvent): THREE.Intersection | null {
  if (!terrainMesh) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  sculptPointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  sculptRaycaster.setFromCamera(sculptPointer, camera);
  return sculptRaycaster.intersectObject(terrainMesh, false)[0] ?? null;
}
function applySculptAt(event: PointerEvent) {
  if (!terrainRegion || !terrainField) return;
  const hit = getSculptHit(event);
  if (!hit) return;
  sculptHit.copy(hit.point);
  terrainField.applyBrush(terrainRegion, {
    operation: sculptTool,
    center: { x: sculptHit.x, y: sculptHit.y, z: sculptHit.z },
    radius: brushRadius,
    strength: brushStrength,
    falloff: 0.55
  });
  strokeChanged = true;
  // Refresh the visible mesh during the drag, throttled so the full SDF mesher
  // never runs once per pointer event.
  scheduleTerrainRebuild();
}
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !terrainMesh || !terrainRegion) return;
  // Let biome region handles receive clicks before the terrain sculpt tool.
  updatePointerRay(event);
  if (raycaster.intersectObjects(biomeHitTargets, false).length) return;
  const hit = getSculptHit(event);
  if (!hit) return;
  pushUndoSnapshot();
  strokeActive = true;
  strokeChanged = false;
  controls.enabled = false;
  renderer.domElement.setPointerCapture(event.pointerId);
  applySculptAt(event);
});
renderer.domElement.addEventListener('pointermove', event => {
  if (!strokeActive || event.buttons !== 1) return;
  applySculptAt(event);
});
function finishSculptStroke() {
  if (!strokeActive) return;
  strokeActive = false;
  controls.enabled = true;
  if (!strokeChanged && undoStack.length) undoStack.pop();
  updateUndoButtons();
  if (strokeChanged) {
    // Request one final mesh after the last brush movement.
    if (rebuildInProgress) {
      rebuildRequested = true;
    } else {
      if (rebuildTimer) window.clearTimeout(rebuildTimer);
      rebuildTimer = 0;
      scheduleTerrainRebuild();
    }
  }
}
renderer.domElement.addEventListener('pointerup', finishSculptStroke);
renderer.domElement.addEventListener('pointercancel', finishSculptStroke);


function resize() {
  const width = Math.max(1, viewport.clientWidth), height = Math.max(1, viewport.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
new ResizeObserver(resize).observe(viewport);
resize();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

function syncInputs(value: WorldConfig) {
  (document.querySelector<HTMLInputElement>('#world-name')!).value = value.name;
  (document.querySelector<HTMLInputElement>('#width')!).value = String(value.dimensions.width);
  (document.querySelector<HTMLInputElement>('#length')!).value = String(value.dimensions.length);
  (document.querySelector<HTMLInputElement>('#max-height')!).value = String(value.dimensions.maxHeight);
  (document.querySelector<HTMLInputElement>('#scale')!).value = String(value.scale.unitsPerMeter);
  (document.querySelector<HTMLInputElement>('#tile-size')!).value = String(value.terrain.tileSize);
  (document.querySelector<HTMLInputElement>('#resolution')!).value = String(value.terrain.resolution);
  (document.querySelector<HTMLInputElement>('#playable-area')!).value = String(value.terrain.initialPlayableArea);
}
function updateSummary(value: WorldConfig) {
  const area = value.dimensions.width * value.dimensions.length / 1_000_000;
  const tilesX = Math.ceil(value.dimensions.width / value.terrain.tileSize);
  const tilesZ = Math.ceil(value.dimensions.length / value.terrain.tileSize);
  document.querySelector('#area-value')!.textContent = `${area.toFixed(1)} km²`;
  document.querySelector('#tile-layout')!.textContent = `${tilesX} × ${tilesZ}`;
  document.querySelector('#scale-value')!.textContent = `1 : ${value.scale.unitsPerMeter}`;
  document.querySelector('#world-stats')!.innerHTML = `${(value.dimensions.width / 1000).toFixed(1)} km × ${(value.dimensions.length / 1000).toFixed(1)} km <span>·</span> ${area.toFixed(1)} km²`;
}

let selectedBiomeRegionId: string | null = null;
const biomeVisualRoot = new THREE.Group();
biomeVisualRoot.name = 'Biome region overlays';
scene.add(biomeVisualRoot);
const biomeHitTargets: THREE.Mesh[] = [];
const biomeColors: Record<BiomeRegion['biome'], number> = {
  'temperate-forest': 0x62a77a, grassland: 0xc2b45e, taiga: 0x397d70,
  alpine: 0x9eb4bd, wetlands: 0x4e9a88, 'rocky-coast': 0x8b969c, snowfield: 0xd7e8ed
};

function biomeSurface(region: BiomeRegion): THREE.BufferGeometry {
  const divisions = 20, vertices: number[] = [], indices: number[] = [];
  const width = region.bounds.maxX - region.bounds.minX, length = region.bounds.maxZ - region.bounds.minZ;
  for (let z = 0; z <= divisions; z++) for (let x = 0; x <= divisions; x++) {
    const wx = region.bounds.minX + width * x / divisions;
    const wz = region.bounds.minZ + length * z / divisions;
    vertices.push(wx, terrainHeightAt(wx, wz) + 9, wz);
  }
  for (let z = 0; z < divisions; z++) for (let x = 0; x < divisions; x++) {
    const a = z * (divisions + 1) + x, b = a + 1, c = a + divisions + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function biomeBorder(region: BiomeRegion): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [], steps = 48, b = region.bounds;
  const add = (x: number, z: number) => points.push(new THREE.Vector3(x, terrainHeightAt(x, z) + 13, z));
  for (let i = 0; i < steps; i++) add(b.minX + (b.maxX - b.minX) * i / steps, b.minZ);
  for (let i = 0; i < steps; i++) add(b.maxX, b.minZ + (b.maxZ - b.minZ) * i / steps);
  for (let i = 0; i < steps; i++) add(b.maxX - (b.maxX - b.minX) * i / steps, b.maxZ);
  for (let i = 0; i < steps; i++) add(b.minX, b.maxZ - (b.maxZ - b.minZ) * i / steps);
  return new THREE.BufferGeometry().setFromPoints(points);
}

function refreshBiomeVisuals() {
  while (biomeVisualRoot.children.length) {
    const group = biomeVisualRoot.children[0] as THREE.Group;
    biomeVisualRoot.remove(group);
    group.traverse(object => {
      const item = object as THREE.Mesh | THREE.Line;
      item.geometry?.dispose();
      const material = item.material;
      if (Array.isArray(material)) material.forEach(value => value.dispose());
      else material?.dispose();
    });
  }
  biomeHitTargets.length = 0;
  for (const region of config.biomeRegions ?? []) {
    if (!region.enabled) continue;
    const selected = region.id === selectedBiomeRegionId, color = biomeColors[region.biome];
    const group = new THREE.Group();
    group.name = region.name;
    const surface = new THREE.Mesh(biomeSurface(region), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: selected ? 0.4 : 0.22, side: THREE.DoubleSide, depthWrite: false
    }));
    surface.userData.regionId = region.id;
    surface.renderOrder = 3;
    group.add(surface);
    biomeHitTargets.push(surface);
    const border = new THREE.Line(biomeBorder(region), new THREE.LineBasicMaterial({
      color: selected ? 0xffd49a : color, transparent: true, opacity: selected ? 1 : 0.9
    }));
    border.renderOrder = 4;
    group.add(border);
    biomeVisualRoot.add(group);
  }
}


function renderBiomeRegions() {
  const host = document.querySelector<HTMLDivElement>('#biome-region-list')!;
  const regions = config.biomeRegions ?? [];
  if (!regions.length) {
    host.innerHTML = '<div class="biome-empty">No biome regions yet. Add one to define the environment for an area.</div>';
    return;
  }
  host.innerHTML = regions.map(region => {
    const selected = region.id === selectedBiomeRegionId;
    const biomeLabel = BIOME_OPTIONS.find(option => option.value === region.biome)?.label ?? region.biome;
    return `<div class="biome-region-card ${selected ? 'selected' : ''} ${region.enabled ? '' : 'disabled'}" data-region-card="${region.id}">
      <button class="biome-region-select" data-select-region="${region.id}">
        <span class="biome-swatch biome-${region.biome}"></span>
        <span class="biome-region-title"><strong>${escapeHtml(region.name)}</strong><small>${biomeLabel}</small></span>
        <span class="biome-region-state">${region.enabled ? 'ON' : 'OFF'}</span>
      </button>
      ${selected ? `<div class="biome-editor">
        <label>Name<input data-region-field="name" value="${escapeHtml(region.name)}" maxlength="48"></label>
        <label>Biome<select data-region-field="biome">${BIOME_OPTIONS.map(option => `<option value="${option.value}" ${region.biome === option.value ? 'selected' : ''}>${option.label}</option>`).join('')}</select></label>
        <div class="biome-coordinates">
          <label>Center X (m)<input type="number" data-region-center="x" value="${(region.bounds.minX + region.bounds.maxX) / 2}"></label>
          <label>Center Z (m)<input type="number" data-region-center="z" value="${(region.bounds.minZ + region.bounds.maxZ) / 2}"></label>
          <label>Width (m)<input type="number" min="1" data-region-size="x" value="${region.bounds.maxX - region.bounds.minX}"></label>
          <label>Length (m)<input type="number" min="1" data-region-size="z" value="${region.bounds.maxZ - region.bounds.minZ}"></label>
        </div>
        <label>Border blend distance <span class="unit-inline">m</span><input type="number" min="0" data-region-field="blendDistance" value="${region.blendDistance}"></label>
        <div class="biome-actions"><button class="button button-quiet" data-toggle-region="${region.id}">${region.enabled ? 'Disable' : 'Enable'}</button><button class="button button-quiet danger-button" data-delete-region="${region.id}">Delete region</button></div>
      </div>` : ''}
    </div>`;
  }).join('');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

function persistBiomeEdits() {
  saveWorldConfig(config);
  document.querySelector('#save-state')!.textContent = 'All changes saved';
  document.querySelector('#save-state')!.classList.remove('unsaved');
  renderBiomeRegions();
  refreshBiomeVisuals();
}

document.querySelector('#add-biome-region')!.addEventListener('click', () => {
  const id = `biome-${Date.now().toString(36)}`;
  const half = 400;
  const centerX = 0, centerZ = 0;
  const region: BiomeRegion = {
    id, name: `Biome Region ${config.biomeRegions.length + 1}`, biome: 'temperate-forest',
    bounds: { minX: centerX - half, maxX: centerX + half, minZ: centerZ - half, maxZ: centerZ + half },
    blendDistance: 100, enabled: true
  };
  config.biomeRegions.push(region);
  selectedBiomeRegionId = id;
  persistBiomeEdits();
});

document.querySelector('#biome-region-list')!.addEventListener('click', event => {
  const target = event.target as HTMLElement;
  const select = target.closest<HTMLElement>('[data-select-region]');
  const toggle = target.closest<HTMLElement>('[data-toggle-region]');
  const remove = target.closest<HTMLElement>('[data-delete-region]');
  if (select) {
    selectedBiomeRegionId = select.dataset.selectRegion!;
    renderBiomeRegions();
    refreshBiomeVisuals();
  } else if (toggle) {
    const region = config.biomeRegions.find(item => item.id === toggle.dataset.toggleRegion);
    if (region) region.enabled = !region.enabled;
    persistBiomeEdits();
  } else if (remove) {
    config.biomeRegions = config.biomeRegions.filter(item => item.id !== remove.dataset.deleteRegion);
    if (selectedBiomeRegionId === remove.dataset.deleteRegion) selectedBiomeRegionId = null;
    persistBiomeEdits();
  }
});

document.querySelector('#biome-region-list')!.addEventListener('change', event => {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  const card = target.closest<HTMLElement>('[data-region-card]');
  const region = config.biomeRegions.find(item => item.id === card?.dataset.regionCard);
  if (!region) return;
  if (target.dataset.regionField === 'name') region.name = target.value.trim() || 'Unnamed region';
  if (target.dataset.regionField === 'biome') region.biome = target.value as BiomeRegion['biome'];
  if (target.dataset.regionField === 'blendDistance') region.blendDistance = Math.max(0, Number(target.value) || 0);
  if (target.dataset.regionCenter === 'x' || target.dataset.regionCenter === 'z') {
    const axis = target.dataset.regionCenter;
    const center = Number(target.value) || 0;
    const half = axis === 'x' ? (region.bounds.maxX - region.bounds.minX) / 2 : (region.bounds.maxZ - region.bounds.minZ) / 2;
    if (axis === 'x') { region.bounds.minX = center - half; region.bounds.maxX = center + half; }
    else { region.bounds.minZ = center - half; region.bounds.maxZ = center + half; }
  }
  if (target.dataset.regionSize === 'x' || target.dataset.regionSize === 'z') {
    const axis = target.dataset.regionSize;
    const size = Math.max(1, Number(target.value) || 1);
    if (axis === 'x') { const center = (region.bounds.minX + region.bounds.maxX) / 2; region.bounds.minX = center - size / 2; region.bounds.maxX = center + size / 2; }
    else { const center = (region.bounds.minZ + region.bounds.maxZ) / 2; region.bounds.minZ = center - size / 2; region.bounds.maxZ = center + size / 2; }
  }
  persistBiomeEdits();
  refreshBiomeVisuals();
});

let saveTimer = 0;
function readInputs(): WorldConfig {
  const number = (selector: string, fallback: number) => {
    const value = Number(document.querySelector<HTMLInputElement>(selector)!.value);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    schemaVersion: 1,
    name: document.querySelector<HTMLInputElement>('#world-name')!.value.trim() || DEFAULT_WORLD_CONFIG.name,
    dimensions: { width: number('#width', config.dimensions.width), length: number('#length', config.dimensions.length), maxHeight: number('#max-height', config.dimensions.maxHeight) },
    scale: { unitsPerMeter: number('#scale', config.scale.unitsPerMeter) },
    terrain: { tileSize: number('#tile-size', config.terrain.tileSize), resolution: number('#resolution', config.terrain.resolution), representation: 'sdf', initialPlayableArea: number('#playable-area', config.terrain.initialPlayableArea) },
    biomeRegions: structuredClone(config.biomeRegions)
  };
}
function applyConfig(next: WorldConfig) {
  Object.assign(config, next);
  saveWorldConfig(config);
  updateSummary(config);
  document.querySelector('#save-state')!.textContent = 'All changes saved';
  document.querySelector('#save-state')!.classList.remove('unsaved');
}
function scheduleSave() {
  document.querySelector('#save-state')!.textContent = 'Unsaved changes…';
  document.querySelector('#save-state')!.classList.add('unsaved');
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => applyConfig(readInputs()), 350);
}
syncInputs(config);
updateSummary(config);
renderBiomeRegions();

refreshBiomeVisuals();
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const dragPoint = new THREE.Vector3();
let activeBiomeDrag: { id: string; startX: number; startZ: number; centerX: number; centerZ: number } | null = null;

function updatePointerRay(event: PointerEvent) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
}

renderer.domElement.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  updatePointerRay(event);
  const hit = raycaster.intersectObjects(biomeHitTargets, false)[0];
  if (!hit) return;
  const id = hit.object.userData.regionId as string;
  const region = config.biomeRegions.find(item => item.id === id);
  if (!region) return;
  selectedBiomeRegionId = id;
  const centerX = (region.bounds.minX + region.bounds.maxX) / 2;
  const centerZ = (region.bounds.minZ + region.bounds.maxZ) / 2;
  if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
    activeBiomeDrag = { id, startX: dragPoint.x, startZ: dragPoint.z, centerX, centerZ };
    controls.enabled = false;
    renderer.domElement.setPointerCapture(event.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
  }
  renderBiomeRegions();
  refreshBiomeVisuals();
});

renderer.domElement.addEventListener('pointermove', event => {
  updatePointerRay(event);
  if (!activeBiomeDrag) {
    renderer.domElement.style.cursor = raycaster.intersectObjects(biomeHitTargets, false).length ? 'grab' : 'default';
    return;
  }
  if (!raycaster.ray.intersectPlane(dragPlane, dragPoint)) return;
  const region = config.biomeRegions.find(item => item.id === activeBiomeDrag!.id);
  if (!region) return;
  const dx = dragPoint.x - activeBiomeDrag.startX, dz = dragPoint.z - activeBiomeDrag.startZ;
  const halfX = (region.bounds.maxX - region.bounds.minX) / 2, halfZ = (region.bounds.maxZ - region.bounds.minZ) / 2;
  const cx = activeBiomeDrag.centerX + dx, cz = activeBiomeDrag.centerZ + dz;
  region.bounds.minX = cx - halfX; region.bounds.maxX = cx + halfX;
  region.bounds.minZ = cz - halfZ; region.bounds.maxZ = cz + halfZ;
  refreshBiomeVisuals();
});

function finishBiomeDrag() {
  if (!activeBiomeDrag) return;
  activeBiomeDrag = null;
  controls.enabled = true;
  renderer.domElement.style.cursor = 'grab';
  saveWorldConfig(config);
  document.querySelector('#save-state')!.textContent = 'All changes saved';
  document.querySelector('#save-state')!.classList.remove('unsaved');
  renderBiomeRegions();
  refreshBiomeVisuals();
}
renderer.domElement.addEventListener('pointerup', finishBiomeDrag);
renderer.domElement.addEventListener('pointercancel', finishBiomeDrag);

document.querySelectorAll<HTMLInputElement>('.sidebar input').forEach(input => input.addEventListener('input', scheduleSave));
document.querySelector('#export-button')!.addEventListener('click', () => downloadWorldConfig(readInputs()));
document.querySelector('#reset-button')!.addEventListener('click', () => { syncInputs(DEFAULT_WORLD_CONFIG); applyConfig(structuredClone(DEFAULT_WORLD_CONFIG)); selectedBiomeRegionId = null; renderBiomeRegions(); refreshBiomeVisuals(); });
document.querySelector('#view-home')!.addEventListener('click', () => { camera.position.set(760, 620, 820); controls.target.set(0, 0, 0); controls.update(); });
document.querySelector('#toggle-grid')!.addEventListener('click', event => { grid.visible = !grid.visible; (event.currentTarget as HTMLButtonElement).classList.toggle('active', grid.visible); });
