export type WorldConfig = {
  schemaVersion: 1;
  name: string;
  dimensions: { width: number; length: number; maxHeight: number };
  scale: { unitsPerMeter: number };
  terrain: { tileSize: number; resolution: number; representation: 'sdf'; initialPlayableArea: number };
};

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  schemaVersion: 1,
  name: 'Untitled World',
  dimensions: { width: 4000, length: 4000, maxHeight: 1200 },
  scale: { unitsPerMeter: 1 },
  terrain: { tileSize: 128, resolution: 2, representation: 'sdf', initialPlayableArea: 1000 }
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
    && v.terrain?.representation === 'sdf';
}