import * as T from 'three';

// Fixed scenery can share draw calls. Keep batches local so distant rooms can still be culled.
export function batchScenery(root){
 root.updateMatrixWorld(true);
 const inverse=root.matrixWorld.clone().invert(), buckets=new Map();
 const matrix=new T.Matrix4(),point=new T.Vector3();
 root.traverse(mesh=>{
   const material=mesh.material,geometry=mesh.geometry;
   if(!mesh.isMesh||mesh.isInstancedMesh||!material?.isMeshStandardMaterial||material.transparent||
      material.map||material.vertexColors||geometry.getAttribute('position').count>5000)return;
   mesh.getWorldPosition(point).applyMatrix4(inverse);
   const key=[material.id,Math.floor(point.x/22),Math.floor(point.z/22),Math.floor(point.y/8),mesh.receiveShadow,mesh.castShadow].join(':');
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(mesh);
 });
 root.traverse(node=>{node.matrixAutoUpdate=false;});
 const normalMatrix=new T.Matrix3();
 for(const meshes of buckets.values()){
   if(meshes.length<3)continue;
   const positions=[],normals=[],indices=[];
   for(const mesh of meshes){
     matrix.multiplyMatrices(inverse,mesh.matrixWorld);
     normalMatrix.getNormalMatrix(matrix);
     const offset=positions.length/3,geometry=mesh.geometry;
     const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
     for(let i=0;i<position.count;i++){
       point.fromBufferAttribute(position,i).applyMatrix4(matrix);positions.push(point.x,point.y,point.z);
       point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);normals.push(point.x,point.y,point.z);
     }
     const index=geometry.index;
     for(let i=0;i<(index?.count??position.count);i++)indices.push(offset+(index?index.getX(i):i));
     mesh.removeFromParent();
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   geometry.setIndex(indices);geometry.computeBoundingSphere();
   const batch=new T.Mesh(geometry,meshes[0].material);
   batch.receiveShadow=meshes[0].receiveShadow;batch.castShadow=meshes[0].castShadow;
   batch.matrixAutoUpdate=false;root.add(batch);
 }
}
