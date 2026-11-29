export type BiomeType = 'temperate-forest' | 'grassland' | 'taiga' | 'alpine' | 'wetlands' | 'rocky-coast' | 'snowfield';

export type BiomeRegion = {
  id: string;
  name: string;
  biome: BiomeType;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  blendDistance: number;
  enabled: boolean;
};

export type WorldConfig = {
  schemaVersion: 1;
  name: string;
  dimensions: { width: number; length: number; maxHeight: number };
  scale: { unitsPerMeter: number };
  terrain: { tileSize: number; resolution: number; representation: 'sdf'; initialPlayableArea: number };
  biomeRegions: BiomeRegion[];
};

export const BIOME_OPTIONS: { value: BiomeType; label: string }[] = [
  { value: 'temperate-forest', label: 'Temperate forest' },
  { value: 'grassland', label: 'Grassland' },
  { value: 'taiga', label: 'Taiga / boreal forest' },
  { value: 'alpine', label: 'Alpine mountains' },
  { value: 'wetlands', label: 'Wetlands' },
  { value: 'rocky-coast', label: 'Rocky coast' },
  { value: 'snowfield', label: 'Snowfield' }
];

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  schemaVersion: 1,
  name: 'Untitled World',
  dimensions: { width: 4000, length: 4000, maxHeight: 1200 },
  scale: { unitsPerMeter: 1 },
  terrain: { tileSize: 128, resolution: 2, representation: 'sdf', initialPlayableArea: 1000 },
  biomeRegions: []
};

export function validateWorldConfig(value: unknown): value is WorldConfig {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<WorldConfig>;
  return v.schemaVersion === 1
    && typeof v.name === 'string'
    && Number.isFinite(v.dimensions?.width) && (v.dimensions?.width ?? 0) > 0
    && Number.isFinite(v.dimensions?.length) && (v.dimensions?.length ?? 0) > 0
    && Number.isFinite(v.dimensions?.maxHeight) && (v.dimensions?.maxHeight ?? 0) > 0
    && Number.isFinite(v.scale?.unitsPerMeter) && (v.scale?.unitsPerMeter ?? 0) > 0
    && Number.isFinite(v.terrain?.tileSize) && (v.terrain?.tileSize ?? 0) > 0
    && Number.isFinite(v.terrain?.resolution) && (v.terrain?.resolution ?? 0) > 0
    && v.terrain?.representation === 'sdf'
    && (v.biomeRegions === undefined || (Array.isArray(v.biomeRegions) && v.biomeRegions.every(region =>
      typeof region.id === 'string' && typeof region.name === 'string'
      && typeof region.biome === 'string'
      && Number.isFinite(region.bounds?.minX) && Number.isFinite(region.bounds?.maxX)
      && Number.isFinite(region.bounds?.minZ) && Number.isFinite(region.bounds?.maxZ)
      && Number.isFinite(region.blendDistance) && typeof region.enabled === 'boolean'
    )));
}
