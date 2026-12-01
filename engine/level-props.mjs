import {Box3, Group, Vector3} from 'three';
import {createModelMesh, parseModel} from './modeling.mjs?v=worldkit1';
import {createProjectLibrary} from './project-library.mjs?v=worldkit1';
import {disposeScene} from './resources.mjs';

export const maxProps = 8;
const maxParts = 80;

export function validProp(item) {
  if (typeof item.solid !== 'boolean' || typeof item.asset?.name !== 'string' ||
      item.asset.name.length > 60 || !Array.isArray(item.asset.objects) ||
      !item.asset.objects.length || item.asset.objects.length > maxParts) return false;
  try {
    parseModel({version:1, objects:item.asset.objects});
    return true;
  } catch {
    return false;
  }
}

export function buildProp(item) {
  const prop = new Group();
  const content = new Group();
  for (const object of item.asset.objects) {
    content.add(createModelMesh({...object, wireframe:false}));
  }
  const bounds = new Box3().setFromObject(content);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const scale = 1 / Math.max(size.x / 0.9, size.z / 0.9, size.y / 1.8, 0.01);
  content.scale.setScalar(scale);
  content.position.set(-center.x * scale, -bounds.min.y * scale + 0.02, -center.z * scale);
  prop.add(content);
  prop.name = item.asset.name;
  prop.position.set(item.x, 0, item.z);
  prop.rotation.y = item.turn * Math.PI / 2;
  prop.userData = {role:'prop', solid:item.solid};
  return prop;
}

export function levelProps(storage) {
  const library = createProjectLibrary(storage,parseModel);
  return {
    list() {
      return library.list().filter(project => project.count > 0 && project.count <= maxParts);
    },
    snapshot(id) {
      const project = library.get(id);
      if (!project) return null;
      const asset = {name:project.name, objects:project.objects};
      return validProp({asset, solid:false}) ? asset : null;
    },
    build: buildProp,
    dispose: disposeScene,
    valid: validProp,
    max: maxProps,
  };
}
