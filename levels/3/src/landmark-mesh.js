import * as THREE from 'three';

export function frame(parent,x=0,y=0,z=0,yaw=0){
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=yaw;parent.add(g);return g;
}
export function piece(parent,geo,mat,x,y,z,w=1,h=1,d=1,tint){
  const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.userData.tint=tint;parent.add(o);return o;
}
// Bake authored groups into one instanced draw per geometry/material pair, relative to their moving root.
export function batch(root){
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(),matrix=new THREE.Matrix4(),ink=new THREE.Color(),buckets=new Map();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const key=o.geometry.id+':'+o.material.id;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(o);
  });
  root.clear();
  for(const list of buckets.values()){
    const {geometry,material}=list[0],mesh=new THREE.InstancedMesh(geometry,material,list.length);
    list.forEach((o,i)=>{
      mesh.setMatrixAt(i,matrix.multiplyMatrices(inverse,o.matrixWorld));
      if(o.userData.tint!==undefined)mesh.setColorAt(i,ink.setHex(o.userData.tint));
    });
    mesh.computeBoundingSphere();mesh.receiveShadow=true;root.add(mesh);
  }
}
export const lathe=profile=>new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),16);
