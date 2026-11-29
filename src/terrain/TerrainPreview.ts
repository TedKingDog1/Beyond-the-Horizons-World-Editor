import type { WorldConfig } from '../world/WorldConfig';
import type { TerrainRegion } from './TerrainArchitecture';
import { MarchingTetrahedraMesher } from './MarchingTetrahedraMesher';
import { SdfTerrainField } from './SdfTerrainField';
import type { TerrainMeshData } from './TerrainBuildQueue';

export type TerrainPreviewData = { region: TerrainRegion; mesh: TerrainMeshData; field: SdfTerrainField };

export function terrainHeightAt(x: number, z: number): number {
  const mainRange=Math.exp(-Math.pow((x+72)/78,2))*(118+34*Math.sin(z*0.018));
  const outerRange=Math.exp(-Math.pow((x-96)/105,2))*(86+28*Math.sin(z*0.014+1.1));
  const foothills=17*Math.sin(x*0.027+z*0.011)+11*Math.cos(z*0.031-x*0.009);
  const rollingGround=27+9*Math.sin(x*0.012)*Math.cos(z*0.015);
  return Math.max(12,rollingGround+mainRange+outerRange+foothills);
}

/** Seeds the first playable patch as a true 3D SDF, then extracts its surface. */
export async function buildTerrainPreview(config: WorldConfig): Promise<TerrainPreviewData> {
  const width=Math.min(512,config.terrain.initialPlayableArea);
  const length=Math.min(512,config.terrain.initialPlayableArea);
  const height=Math.min(384,config.dimensions.maxHeight);
  const voxelSize=Math.max(4,config.terrain.resolution);
  const nx=Math.ceil(width/voxelSize)+1, ny=Math.ceil(height/voxelSize)+1, nz=Math.ceil(length/voxelSize)+1;
  const region:TerrainRegion={
    id:'terrain-preview-0-0', origin:{x:-width/2,y:0,z:-length/2},
    dimensions:{x:width,y:height,z:length}, voxelSize,
    samples:new Float32Array(nx*ny*nz), revision:1
  };
  for(let z=0;z<nz;z++) for(let x=0;x<nx;x++){
    const wx=region.origin.x+x*voxelSize, wz=region.origin.z+z*voxelSize;
    const surface=terrainHeightAt(wx,wz);
    for(let y=0;y<ny;y++){
      const wy=region.origin.y+y*voxelSize;
      // Negative is solid; positive is empty. The second term closes the landmass at y=0.
      region.samples[x+nx*(y+ny*z)]=Math.max(wy-surface,-wy);
    }
  }
  const field=new SdfTerrainField();
  const mesh=await new MarchingTetrahedraMesher().build(region,region.revision);
  if(!mesh.positions.length) throw new Error('The initial SDF produced no surface triangles.');
  return {region,mesh,field};
}
