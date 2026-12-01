export function disposeScene(root) {
  const disposable = new Set();
  root.traverse(object => {
    if (object.isInstancedMesh) disposable.add(object);
    if (object.skeleton) disposable.add(object.skeleton);
    if (object.geometry) disposable.add(object.geometry);
    for (const material of [].concat(object.material ?? [])) {
      disposable.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) disposable.add(value);
      }
    }
  });
  for (const resource of disposable) resource.dispose();
}
