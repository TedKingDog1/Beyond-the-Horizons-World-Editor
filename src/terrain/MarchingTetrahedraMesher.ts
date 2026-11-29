import type { TerrainMesher, TerrainRegion } from './TerrainArchitecture';

/** 3D isosurface extraction: six tetrahedra per SDF voxel cell. */
export class MarchingTetrahedraMesher implements TerrainMesher {
  async build(region: TerrainRegion, revision: number) {
    const { origin, dimensions, voxelSize, samples } = region;
    const nx = Math.ceil(dimensions.x / voxelSize) + 1;
    const ny = Math.ceil(dimensions.y / voxelSize) + 1;
    const nz = Math.ceil(dimensions.z / voxelSize) + 1;
    if (samples.length !== nx * ny * nz) throw new Error('SDF sample buffer dimensions do not match the terrain region.');
    const index = (x: number, y: number, z: number) => x + nx * (y + ny * z);
    const corners = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]] as const;
    const tetrahedra = [[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]] as const;
    const positions: number[] = [], normals: number[] = [], indices: number[] = [];
    const point = (corner: number, x: number, y: number, z: number) => {
      const o = corners[corner];
      return { x: origin.x + (x + o[0]) * voxelSize, y: origin.y + (y + o[1]) * voxelSize,
        z: origin.z + (z + o[2]) * voxelSize, value: samples[index(x + o[0], y + o[1], z + o[2])] };
    };
    const interpolate = (a: ReturnType<typeof point>, b: ReturnType<typeof point>) => {
      const d = a.value - b.value, t = Math.abs(d) < 1e-8 ? 0.5 : Math.max(0, Math.min(1, a.value / d));
      return { x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t, z: a.z + (b.z-a.z)*t };
    };
    const addTriangle = (a: any, b: any, c: any, outward: any) => {
      let ux=b.x-a.x, uy=b.y-a.y, uz=b.z-a.z, vx=c.x-a.x, vy=c.y-a.y, vz=c.z-a.z;
      let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      if (nx*outward.x+ny*outward.y+nz*outward.z < 0) {
        [b,c]=[c,b]; ux=b.x-a.x; uy=b.y-a.y; uz=b.z-a.z; vx=c.x-a.x; vy=c.y-a.y; vz=c.z-a.z;
        nx=uy*vz-uz*vy; ny=uz*vx-ux*vz; nz=ux*vy-uy*vx;
      }
      const len=Math.hypot(nx,ny,nz)||1, normal=[nx/len,ny/len,nz/len], first=positions.length/3;
      for (const v of [a,b,c]) { positions.push(v.x,v.y,v.z); normals.push(normal[0],normal[1],normal[2]); }
      indices.push(first,first+1,first+2);
    };

    for (let z=0; z<nz-1; z++) {
      for (let y=0; y<ny-1; y++) for (let x=0; x<nx-1; x++) {
        const cube=corners.map((_,corner)=>point(corner,x,y,z));
        let hasSolid=false, hasEmpty=false;
        for (const sample of cube) { if (sample.value < 0) hasSolid=true; else hasEmpty=true; }
        if (!hasSolid || !hasEmpty) continue;
        for (const tetra of tetrahedra) {
          const inside=tetra.filter(c=>cube[c].value<0);
          if (!inside.length || inside.length===4) continue;
          const outside=tetra.filter(c=>cube[c].value>=0);
          const center=(set:number[])=>set.reduce((p,c)=>({x:p.x+cube[c].x/set.length,y:p.y+cube[c].y/set.length,z:p.z+cube[c].z/set.length}),{x:0,y:0,z:0});
          const aCenter=center(inside), bCenter=center(outside);
          const outward={x:bCenter.x-aCenter.x,y:bCenter.y-aCenter.y,z:bCenter.z-aCenter.z};
          if (inside.length===1) {
            const a=cube[inside[0]];
            addTriangle(interpolate(a,cube[outside[0]]),interpolate(a,cube[outside[1]]),interpolate(a,cube[outside[2]]),outward);
          } else if (inside.length===3) {
            const a=cube[outside[0]];
            addTriangle(interpolate(a,cube[inside[0]]),interpolate(a,cube[inside[1]]),interpolate(a,cube[inside[2]]),outward);
          } else {
            const a=cube[inside[0]], b=cube[inside[1]];
            const p0=interpolate(a,cube[outside[0]]), p1=interpolate(a,cube[outside[1]]);
            const p2=interpolate(b,cube[outside[0]]), p3=interpolate(b,cube[outside[1]]);
            addTriangle(p0,p1,p3,outward); addTriangle(p0,p3,p2,outward);
          }
        }
      }
      if (z%3===2) await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    }
    return { revision, positions:new Float32Array(positions), normals:new Float32Array(normals), indices:new Uint32Array(indices) };
  }
}
