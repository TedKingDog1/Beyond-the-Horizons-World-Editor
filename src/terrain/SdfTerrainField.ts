import type { TerrainBrush, TerrainField, TerrainRegion } from './TerrainArchitecture';

/**
 * Dense, chunk-local signed-distance field.
 * Convention: negative = solid, positive = empty, zero = terrain surface.
 * The field is authoritative; render meshes are derived data.
 */
export class SdfTerrainField implements TerrainField {
  sample(x: number, y: number, z: number): number {
    return Math.hypot(x, y, z);
  }

  applyBrush(region: TerrainRegion, brush: TerrainBrush): void {
    const { samples, origin, dimensions, voxelSize } = region;
    const nx = Math.floor(dimensions.x / voxelSize) + 1;
    const ny = Math.floor(dimensions.y / voxelSize) + 1;
    const nz = Math.floor(dimensions.z / voxelSize) + 1;
    const expected = nx * ny * nz;
    if (samples.length !== expected) {
      throw new Error(`Terrain sample buffer mismatch: expected ${expected}, received ${samples.length}`);
    }
    if (!(brush.radius > 0) || !(voxelSize > 0)) throw new Error('Brush radius and voxel size must be positive.');

    const minX = Math.max(0, Math.floor((brush.center.x - brush.radius - origin.x) / voxelSize));
    const maxX = Math.min(nx - 1, Math.ceil((brush.center.x + brush.radius - origin.x) / voxelSize));
    const minY = Math.max(0, Math.floor((brush.center.y - brush.radius - origin.y) / voxelSize));
    const maxY = Math.min(ny - 1, Math.ceil((brush.center.y + brush.radius - origin.y) / voxelSize));
    const minZ = Math.max(0, Math.floor((brush.center.z - brush.radius - origin.z) / voxelSize));
    const maxZ = Math.min(nz - 1, Math.ceil((brush.center.z + brush.radius - origin.z) / voxelSize));
    const falloff = Math.min(1, Math.max(0, brush.falloff));
    const strength = Math.max(0, brush.strength);
    const smoothSnapshot = brush.operation === 'smooth' ? samples.slice() : null;
    const index = (x: number, y: number, z: number) => x + nx * (y + ny * z);
    const smoothAt = (x: number, y: number, z: number): number => {
      const center = smoothSnapshot![index(x, y, z)];
      let sum = center;
      let count = 1;
      for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
        const ax = x + dx, ay = y + dy, az = z + dz;
        if (ax >= 0 && ax < nx && ay >= 0 && ay < ny && az >= 0 && az < nz) {
          sum += smoothSnapshot![index(ax, ay, az)];
          count++;
        }
      }
      return sum / count;
    };

    for (let z = minZ; z <= maxZ; z++) for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const wx = origin.x + x * voxelSize;
      const wy = origin.y + y * voxelSize;
      const wz = origin.z + z * voxelSize;
      const distance = Math.hypot(wx - brush.center.x, wy - brush.center.y, wz - brush.center.z);
      if (distance > brush.radius) continue;
      const normalized = distance / brush.radius;
      const edge = Math.max(0, 1 - normalized);
      const weight = Math.pow(edge, 1 + falloff * 4) * strength;
      const i = index(x, y, z);
      const current = samples[i];
      if (brush.operation === 'smooth') {
        samples[i] = current + (smoothAt(x, y, z) - current) * Math.min(1, weight);
        continue;
      }
      const brushDistance = distance - brush.radius;
      if (brush.operation === 'add') {
        const candidate = brushDistance;
        samples[i] = current + (Math.min(current, candidate) - current) * Math.min(1, weight);
      } else {
        const candidate = -brushDistance;
        samples[i] = current + (Math.max(current, candidate) - current) * Math.min(1, weight);
      }
    }
    region.revision++;
  }
}
