/**
 * Terrain architecture contract.
 *
 * Terrain is authored as a 3D signed-distance field (SDF), not a heightmap.
 * This is what allows caves, arches, overhangs, ledges and tunnels.
 * The SDF remains authoritative; viewport meshes are derived data.
 */
export type TerrainSample = number;

export type TerrainRegion = {
  id: string;
  origin: { x: number; y: number; z: number };
  dimensions: { x: number; y: number; z: number };
  voxelSize: number;
  samples: Float32Array;
  revision: number;
};

export type TerrainBrushOperation = 'add' | 'subtract' | 'smooth';

export type TerrainBrush = {
  operation: TerrainBrushOperation;
  center: { x: number; y: number; z: number };
  radius: number;
  strength: number;
  falloff: number;
};

/** Negative samples are solid; positive samples are empty. */
export interface TerrainField {
  sample(region: TerrainRegion, x: number, y: number, z: number): TerrainSample;
  applyBrush(region: TerrainRegion, brush: TerrainBrush): void;
}

/** Mesh extraction currently uses Marching Tetrahedra; chunk streaming and higher-quality meshing are later milestones. */
export interface TerrainMesher {
  build(region: TerrainRegion, revision: number): Promise<{
    revision: number;
    positions: Float32Array;
    normals: Float32Array;
    indices: Uint32Array;
  }>;
}
