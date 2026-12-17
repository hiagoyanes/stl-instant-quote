import { BufferAttribute, BufferGeometry } from 'three';
import { MeshBVH, type SerializedBVH } from 'three-mesh-bvh';
import { analyzeGeometry, type GeometryMetrics } from '../core/geometry';
import { transformMeshByQuaternion, type Quaternion } from '../core/quaternion';
import type { ParsedStlMesh } from '../core/stl-parser';

export type FaceResult =
  { tree: SerializedBVH } | { mesh: ParsedStlMesh; metrics: GeometryMetrics; rotation: Quaternion };
type Request =
  { positions: Float32Array } | { original: ParsedStlMesh; rotation: Quaternion; scale: number };

const scope = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void;
  postMessage: (result: FaceResult, transfer: Transferable[]) => void;
};
scope.onmessage = ({ data }) => {
  if ('positions' in data) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    // Preserve triangle order for the overhang mask.
    const tree = MeshBVH.serialize(new MeshBVH(geometry, { indirect: true }), {
      cloneBuffers: false,
    });
    scope.postMessage({ tree }, [...tree.roots, tree.indirectBuffer!.buffer]);
    geometry.dispose();
  } else {
    const mesh = transformMeshByQuaternion(data.original, data.rotation);
    const metrics = analyzeGeometry(mesh, data.scale);
    scope.postMessage({ mesh, metrics, rotation: data.rotation }, [
      mesh.positions.buffer,
      mesh.normals.buffer,
      metrics.overhangTriangleMask.buffer,
    ]);
  }
};
