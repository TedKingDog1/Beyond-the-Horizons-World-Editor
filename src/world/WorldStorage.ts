import { DEFAULT_WORLD_CONFIG, validateWorldConfig, type WorldConfig } from './WorldConfig';

const STORAGE_KEY = 'architexture.world-config.v1';

export function loadWorldConfig(): WorldConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (validateWorldConfig(parsed)) {
        parsed.biomeRegions ??= [];
        return parsed;
      }
    }
  } catch (error) {
    console.warn('Could not load saved world settings:', error);
  }
  return structuredClone(DEFAULT_WORLD_CONFIG);
}

export function saveWorldConfig(config: WorldConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config, null, 2));
}

export function downloadWorldConfig(config: WorldConfig): void {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'world.json';
  anchor.click();
  URL.revokeObjectURL(url);
}