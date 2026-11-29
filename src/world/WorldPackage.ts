import type { WorldConfig } from './WorldConfig';

export type WorldPackageManifest = {
  format: 'architexture-world';
  formatVersion: 1;
  world: WorldConfig;
  terrain: {
    encoding: 'chunked-sdf';
    chunkPattern: 'terrain/{x}_{z}.bin';
    meshPattern: 'terrain-mesh/{x}_{z}.glb';
  };
  directories: string[];
};

export function createWorldPackageManifest(world: WorldConfig): WorldPackageManifest {
  return {
    format: 'architexture-world',
    formatVersion: 1,
    world,
    terrain: {
      encoding: 'chunked-sdf',
      chunkPattern: 'terrain/{x}_{z}.bin',
      meshPattern: 'terrain-mesh/{x}_{z}.glb'
    },
    directories: ['terrain', 'terrain-mesh', 'materials', 'environment', 'water', 'structures', 'metadata']
  };
}
