import {BoxGeometry, InstancedMesh, Matrix4} from 'three';

export function createBoxBatches() {
  const groups = new Map();
  return {
    add(name, material, width, height, depth, x, y, z, rotation = 0) {
      const key = [name, material.uuid, width, height, depth].join(':');
      if (!groups.has(key)) {
        groups.set(key, {name, material, width, height, depth, placements: []});
      }
      groups.get(key).placements.push({x, y, z, rotation});
    },
    attachTo(root) {
      const matrix = new Matrix4();
      const geometries = new Map();
      for (const {name, material, width, height, depth, placements} of groups.values()) {
        const key = [width, height, depth].join(':');
        if (!geometries.has(key)) geometries.set(key, new BoxGeometry(width, height, depth));
        const mesh = new InstancedMesh(geometries.get(key), material, placements.length);
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        placements.forEach(({x, y, z, rotation}, index) => {
          matrix.makeRotationZ(rotation).setPosition(x, y, z);
          mesh.setMatrixAt(index, matrix);
        });
        mesh.computeBoundingSphere();
        mesh.computeBoundingBox();
        root.add(mesh);
      }
      groups.clear();
    },
  };
}
