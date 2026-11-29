/**
 * Terrain architecture contract.
 *
 * Terrain is authored as a 3D signed-distance field (SDF), not a heightmap.
 * This is what will allow caves, arches, overhangs, ledges and tunnels.
 * The editor viewport will display extracted triangle meshes; the SDF remains
 * the authoritative editable representation.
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

/** Positive samples are outside solid terrain; negative samples are inside. */
export interface TerrainField {
  sample(x: number, y: number, z: number): TerrainSample;
  applyBrush(region: TerrainRegion, brush: TerrainBrush): void;
}

/** Mesh extraction will be implemented with a chunked dual-contouring pipeline. */
export interface TerrainMesher {
  build(region: TerrainRegion, revision: number): Promise<{
    revision: number;
    positions: Float32Array;
    normals: Float32Array;
    indices: Uint32Array;
  }>;
}