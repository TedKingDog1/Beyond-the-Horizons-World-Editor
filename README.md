# Architexture

**The World Editor for Beyond the Horizons**

Architexture is a dedicated browser-based world authoring tool. It is built with TypeScript, Vite and Three.js so development and testing can happen in a browser-based environment.

## Current foundation

- Dark editor shell with a Three.js world viewport
- Independent world dimensions and world-unit scale settings
- Configurable tile size, voxel resolution and initial playable area
- Local world-configuration persistence and `world.json` export
- Terrain architecture contracts based on a 3D signed-distance field (SDF)
- Chunk addressing and chunk-local SDF allocation
- Add, subtract and smooth volumetric brush operations
- Revision-safe asynchronous mesh-build queue
- Versioned world-package manifest

## Terrain model

The editable source of truth is a 3D SDF, not a heightmap. Samples use this sign convention:

- Negative values: solid terrain
- Zero: terrain surface
- Positive values: empty space

This representation is intended to support caves, tunnels, overhangs, ledges and ravines. Renderable triangle meshes are derived from the field. The current viewport terrain is only a visual foundation preview; it is not yet generated from editable SDF chunks.

## World scale

Dimensions describe physical bounds in meters. Scale describes world-unit conversion. Expanding the world should add or remove terrain space at the boundaries without stretching existing geography.

Default target: 4,000 m × 4,000 m, 128 m chunks, 2 m voxel spacing, and a 1,000 m initial playable area.

## Development

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## Planned milestones

1. World foundation and configuration
2. SDF chunk storage and mesh extraction
3. Volumetric sculpting tools and undo/redo
4. Materials, water and environment authoring
5. Chunked world export for Beyond the Horizons
