import type { TerrainRegion } from './TerrainArchitecture';
import type { WorldConfig } from '../world/WorldConfig';

export type ChunkCoordinate = { x: number; z: number };

export function getChunkCounts(config: WorldConfig): ChunkCoordinate {
  return {
    x: Math.ceil(config.dimensions.width / config.terrain.tileSize),
    z: Math.ceil(config.dimensions.length / config.terrain.tileSize)
  };
}

export function getChunkKey(coordinate: ChunkCoordinate): string {
  return `${coordinate.x},${coordinate.z}`;
}

export function createTerrainChunk(config: WorldConfig, coordinate: ChunkCoordinate): TerrainRegion {
  const tile = config.terrain.tileSize;
  const voxelSize = config.terrain.resolution;
  const nx = Math.ceil(tile / voxelSize) + 1;
  const ny = Math.ceil(config.dimensions.maxHeight / voxelSize) + 1;
  const nz = nx;
  return {
    id: getChunkKey(coordinate),
    origin: { x: coordinate.x * tile, y: 0, z: coordinate.z * tile },
    dimensions: { x: tile, y: config.dimensions.maxHeight, z: tile },
    voxelSize,
    samples: new Float32Array(nx * ny * nz).fill(1),
    revision: 0
  };
}
