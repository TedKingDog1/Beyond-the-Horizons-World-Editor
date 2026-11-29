import type { TerrainBrush, TerrainField, TerrainRegion } from './TerrainArchitecture';

/**
 * Dense, chunk-local signed-distance field.
 * Convention: negative = solid, positive = empty, zero = terrain surface.
 * The field is authoritative; render meshes are derived data.
 */
export class SdfTerrainField implements TerrainField {
  sample(region: TerrainRegion, x: number, y: number, z: number): number {
    const { origin, dimensions, voxelSize, samples } = region;
    const nx = Math.floor(dimensions.x / voxelSize) + 1;
    const ny = Math.floor(dimensions.y / voxelSize) + 1;
    const nz = Math.floor(dimensions.z / voxelSize) + 1;
    const gx = Math.min(nx - 1, Math.max(0, (x - origin.x) / voxelSize));
    const gy = Math.min(ny - 1, Math.max(0, (y - origin.y) / voxelSize));
    const gz = Math.min(nz - 1, Math.max(0, (z - origin.z) / voxelSize));
    const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz);
    const x1 = Math.min(nx - 1, x0 + 1), y1 = Math.min(ny - 1, y0 + 1), z1 = Math.min(nz - 1, z0 + 1);
    const tx = gx - x0, ty = gy - y0, tz = gz - z0;
    const at = (ix: number, iy: number, iz: number) => samples[ix + nx * (iy + ny * iz)];
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    const c00 = mix(at(x0,y0,z0), at(x1,y0,z0), tx);
    const c10 = mix(at(x0,y1,z0), at(x1,y1,z0), tx);
    const c01 = mix(at(x0,y0,z1), at(x1,y0,z1), tx);
    const c11 = mix(at(x0,y1,z1), at(x1,y1,z1), tx);
    return mix(mix(c00,c10,ty), mix(c01,c11,ty), tz);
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
      let sum = center, count = 1;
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
      const edge = Math.max(0, 1 - distance / brush.radius);
      const weight = Math.pow(edge, 1 + falloff * 4) * strength;
      const i = index(x, y, z), current = samples[i];
      if (brush.operation === 'smooth') {
        samples[i] = current + (smoothAt(x, y, z) - current) * Math.min(1, weight);
      } else {
        const brushDistance = distance - brush.radius;
        const candidate = brush.operation === 'add' ? brushDistance : -brushDistance;
        const combined = brush.operation === 'add' ? Math.min(current, candidate) : Math.max(current, candidate);
        samples[i] = current + (combined - current) * Math.min(1, weight);
      }
    }
    region.revision++;
  }
}
