import type { TerrainRegion, TerrainMesher } from './TerrainArchitecture';

export type TerrainMeshData = {
  revision: number;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
};

/**
 * Keeps asynchronous mesh generation from applying stale results.
 * A worker-backed mesher can be plugged in without changing editor systems.
 */
export class TerrainBuildQueue {
  private requested = new Map<string, number>();

  constructor(private readonly mesher: TerrainMesher) {}

  async rebuild(region: TerrainRegion): Promise<TerrainMeshData | null> {
    const revision = region.revision;
    this.requested.set(region.id, revision);
    const result = await this.mesher.build(region, revision);
    if (this.requested.get(region.id) !== revision || result.revision !== revision) return null;
    return result;
  }

  invalidate(regionId: string): void {
    this.requested.set(regionId, (this.requested.get(regionId) ?? 0) + 1);
  }
}
