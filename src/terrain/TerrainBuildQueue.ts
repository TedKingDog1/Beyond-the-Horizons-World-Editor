import type { TerrainRegion, TerrainMesher } from './TerrainArchitecture';

export type TerrainMeshData = {
  revision: number;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
};

/** Rejects stale asynchronous mesh results after newer edits or invalidations. */
export class TerrainBuildQueue {
  private generations = new Map<string, number>();

  constructor(private readonly mesher: TerrainMesher) {}

  async rebuild(region: TerrainRegion): Promise<TerrainMeshData | null> {
    const generation = (this.generations.get(region.id) ?? 0) + 1;
    this.generations.set(region.id, generation);
    const revision = region.revision;
    const result = await this.mesher.build(region, revision);
    if (this.generations.get(region.id) !== generation || result.revision !== revision) return null;
    return result;
  }

  invalidate(regionId: string): void {
    this.generations.set(regionId, (this.generations.get(regionId) ?? 0) + 1);
  }
}
