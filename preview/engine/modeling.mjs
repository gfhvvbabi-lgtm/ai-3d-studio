import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const key = 'ai-3d-studio.modeling.v1';
const shapes = {
  box: () => new T.BoxGeometry(),
  sphere: () => new T.SphereGeometry(0.5, 24, 16),
  cylinder: () => new T.CylinderGeometry(0.5, 0.5, 1, 24),
  cone: () => new T.ConeGeometry(0.5, 1, 24),
  torus: () => new T.TorusGeometry(0.4, 0.12, 12, 32),
};
const faceAxes = [
  [[1,0,0], [0,0,-1], [0,1,0]], [[-1,0,0], [0,0,1], [0,1,0]],
  [[0,1,0], [1,0,0], [0,0,-1]], [[0,-1,0], [1,0,0], [0,0,1]],
  [[0,0,1], [1,0,0], [0,1,0]], [[0,0,-1], [-1,0,0], [0,1,0]],
];

function extrudedBox(depths) {
  const positions = [], uvs = [], faces = [];
  const corners = [[-1,-1], [1,-1], [1,1], [-1,1]];
  for (const [face, [normal, u, v]] of faceAxes.entries()) {
    const ring = (radius, offset) => corners.map(([x, y]) =>
      normal.map((n, i) => n * offset + radius * (u[i] * x + v[i] * y)));
    const quad = (a,b,c,d) => {
      positions.push(...a,...b,...c,...a,...c,...d);
      uvs.push(0,0,1,0,1,1,0,0,1,1,0,1);
      faces.push(face, face);
    };
    const outer = ring(0.5, 0.5);
    if (!depths[face]) { quad(...outer); continue; }
    const base = ring(0.36, 0.5);
    const cap = ring(0.36, 0.5 + depths[face]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(outer[i], outer[j], base[j], base[i]);
      quad(base[i], base[j], cap[j], cap[i]);
    }
    quad(...cap);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  geometry.userData.editFaces = faces;
  return geometry;
}

export function buildModelGeometry(object) {
  if (object.extrusions?.some(Boolean)) return extrudedBox(object.extrusions);
  return object.shape === 'box' && object.bevel > 0
    ? new RoundedBoxGeometry(1, 1, 1, 3, object.bevel)
    : shapes[object.shape]();
}

export function modelMaterial(object) {
  const opacity = object.opacity ?? 1;
  return new T.MeshStandardMaterial({
    color: object.color, metalness: object.metalness ?? 0, roughness: object.roughness ?? 1,
    opacity, transparent: opacity < 1, depthWrite: opacity === 1,
  });
}

export function instanceOffsets(object) {
  const result = [0];
  const spacing = object.spacing ?? 1.25;
  for (let i = 1; i < (object.array ?? 1); i++) {
    result.push(i * spacing);
    if (object.mirror) result.push(-i * spacing);
  }
  return result;
}

const axes = ['x', 'y', 'z'];

export function parseModel(data) {
  if (data?.version !== 1 || !Array.isArray(data.objects) || data.objects.length > 200) {
    throw new Error('Ongeldig modelproject');
  }
  for (const object of data.objects) {
    if (!object || !Object.hasOwn(shapes, object.shape) ||
        (object.extrusions !== undefined && (object.shape !== 'box' || !Array.isArray(object.extrusions) ||
          object.extrusions.length !== 6 || !object.extrusions.every(depth => Number.isFinite(depth) && depth >= 0 && depth <= 20) ||
          (object.bevel > 0 && object.extrusions.some(Boolean)))) ||
        (object.bevel !== undefined && (!Number.isFinite(object.bevel) || object.bevel < 0 ||
          object.bevel > 0.49 || (object.shape !== 'box' && object.bevel !== 0))) ||
        (object.array !== undefined && (!Number.isInteger(object.array) || object.array < 1 || object.array > 20)) ||
        (object.spacing !== undefined && (!Number.isFinite(object.spacing) || object.spacing < 0.1 || object.spacing > 50)) ||
        (object.mirror !== undefined && typeof object.mirror !== 'boolean') ||
        !['metalness', 'roughness', 'opacity'].every(field => object[field] === undefined ||
          (Number.isFinite(object[field]) && object[field] >= 0 && object[field] <= 1)) ||
        typeof object.name !== 'string' || object.name.length > 60 ||
        !/^#[0-9a-f]{6}$/i.test(object.color) ||
        !['position', 'rotation', 'scale'].every(field =>
          Array.isArray(object[field]) && object[field].length === 3 &&
          object[field].every(value => Number.isFinite(value) && Math.abs(value) <= 1000 &&
            (field !== 'scale' || value > 0)))) {
      throw new Error('Ongeldig object in modelproject');
    }
  }
  return structuredClone(data.objects);
}

export function buildModeling({model, say, refresh, selectObject, frame, isBusy}) {
  const panel = document.getElementById('modeling');
  const get = id => panel.querySelector('#model-' + id);
  const fields = ['position', 'rotation', 'scale'];
  const past = [], future = [];
  let objects = [];
  let selected = -1;
  let rendered = [];
  let disposed = false;
  try {
    const saved = localStorage.getItem(key);
    if (saved) objects = parseModel(JSON.parse(saved));
  } catch (error) {
    say('Opgeslagen model openen mislukt: ' + error.message);
  }

  function select(index) {
    selected = index;
    const object = objects[index];
    get('fields').disabled = !object;
    get('face-tools').hidden = object?.shape !== 'box';
    if (!object) return;
    get('name').value = object.name;
    get('color').value = object.color;
    get('mirror').checked = object.mirror ?? false;
    get('metalness').value = object.metalness ?? 0;
    get('roughness').value = object.roughness ?? 1;
    get('opacity').value = object.opacity ?? 1;
    get('bevel').disabled = object.shape !== 'box' || Boolean(object.extrusions?.some(Boolean));
    updateDepth();
    get('bevel').value = object.bevel ?? 0;
    get('array').value = object.array ?? 1;
    get('spacing').value = object.spacing ?? 1.25;
    for (const field of fields) axes.forEach((axis, i) => {
      get(field + '-' + axis).value = object[field][i];
    });
  }

  function render(index = selected) {
    model.clear();
    const old = rendered;
    for (const mesh of old) {
      if (mesh.isInstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    const meshes = objects.map(object => {
      const geometry = buildModelGeometry(object);
      const material = modelMaterial(object);
      const offsets = instanceOffsets(object);
      const copies = offsets.length;
      // Instanced transparent objects cannot sort their copies individually.
      if (copies > 1 && material.transparent) material.forceSinglePass = true;
      const mesh = copies > 1 ? new T.InstancedMesh(geometry, material, copies) : new T.Mesh(geometry, material);
      if (mesh.isInstancedMesh) {
        const transform = new T.Matrix4();
        for (let i = 0; i < copies; i++) mesh.setMatrixAt(i, transform.makeTranslation(offsets[i], 0, 0));
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
      }
      mesh.name = object.name;
      mesh.position.fromArray(object.position);
      mesh.rotation.set(...object.rotation.map(T.MathUtils.degToRad));
      mesh.scale.fromArray(object.scale);
      mesh.castShadow = mesh.receiveShadow = true;
      model.add(mesh);
      return mesh;
    });
    rendered = meshes;
    refresh();
    selectObject(meshes[index] ?? null);
    get('undo').disabled = past.length === 0;
    get('redo').disabled = future.length === 0;
  }

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({version: 1, objects}));
    } catch (error) {
      say('Automatisch opslaan mislukt: ' + error.message);
    }
  }

  function edit(next, index) {
    if (disposed || isBusy()) return;
    const wasEmpty = objects.length === 0;
    past.push(objects);
    if (past.length > 30) past.shift();
    future.length = 0;
    objects = next;
    render(index);
    if (wasEmpty && objects.length) frame();
    save();
  }

  get('add').onclick = () => {
    if (objects.length >= 200) return say('Maximaal 200 objecten per modelproject');
    const shape = get('shape').value;
    edit([...objects, {
      shape, name: get('shape').selectedOptions[0].textContent + ' ' + (objects.length + 1),
      color: '#589bc4', position: [0, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    }], objects.length);
  };
  get('apply').onclick = () => {
    const object = {...objects[selected], name: get('name').value.trim() || 'Object', color: get('color').value};
    object.mirror = Boolean(get('mirror').checked);
    for (const field of ['metalness', 'roughness', 'opacity']) {
      if (Number.isFinite(get(field).valueAsNumber)) object[field] = get(field).valueAsNumber;
    }
    if (Number.isFinite(get('bevel').valueAsNumber)) object.bevel = get('bevel').valueAsNumber;
    if (Number.isFinite(get('array').valueAsNumber)) object.array = get('array').valueAsNumber;
    if (Number.isFinite(get('spacing').valueAsNumber)) object.spacing = get('spacing').valueAsNumber;
    for (const field of fields) {
      object[field] = axes.map(axis => get(field + '-' + axis).valueAsNumber);
    }
    try {
      parseModel({version: 1, objects: [object]});
      edit(objects.map((item, index) => index === selected ? object : item), selected);
    } catch (error) {
      say(error.message);
    }
  };
  function updateDepth() {
    const object = objects[selected];
    get('face-depth').value = object?.extrusions?.[Number(get('face').value)] ?? 0;
  }
  get('face').onchange = updateDepth;
  get('extrude').onclick = () => {
    const object = objects[selected];
    if (object?.shape !== 'box') return;
    if (object.bevel > 0) return say('Zet Afronding op 0 om kubusvlakken te bewerken.');
    const face = Number(get('face').value);
    const depth = get('face-depth').valueAsNumber;
    if (!Number.isInteger(face) || face < 0 || face > 5 || !Number.isFinite(depth) || depth < 0 || depth > 20) {
      return say('Gebruik een diepte van 0 tot 20.');
    }
    const extrusions = object.extrusions?.slice() ?? [0,0,0,0,0,0];
    if (extrusions[face] === depth) return;
    extrusions[face] = depth;
    edit(objects.map((item, index) => index === selected ? {...object, extrusions} : item), selected);
    say(depth ? 'Vlak uitgetrokken' : 'Uittrekking verwijderd');
  };
  get('duplicate').onclick = () => {
    if (objects.length >= 200) return say('Maximaal 200 objecten per modelproject');
    const copy = structuredClone(objects[selected]);
    copy.name = copy.name.slice(0, 53) + ' kopie';
    copy.position[0] = Math.min(1000, copy.position[0] + 1);
    edit([...objects, copy], objects.length);
  };
  get('delete').onclick = () => edit(objects.filter((_, index) => index !== selected), -1);
  function restore(source, destination) {
    if (!source.length || isBusy()) return;
    destination.push(objects);
    objects = source.pop();
    render(-1);
    save();
  }
  get('undo').onclick = () => restore(past, future);
  get('redo').onclick = () => restore(future, past);
  get('save').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({version: 1, objects})], {type: 'application/json'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelproject.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  get('open').onclick = () => get('file').click();
  get('file').onchange = async () => {
    const file = get('file').files[0];
    get('file').value = '';
    if (!file) return;
    try {
      if (file.size > 200000) throw new Error('Modelbestand is te groot');
      const imported = parseModel(JSON.parse(await file.text()));
      if (!disposed) edit(imported, -1);
    } catch (error) {
      if (!disposed) say(error.message);
    }
  };

  panel.hidden = false;
  panel.open = true;
  return {
    render,
    selected(mesh) { select(model.children.indexOf(mesh)); },
    pickFace(hit) {
      const object = objects[selected];
      if (!hit || object?.shape !== 'box' || object.bevel > 0 || !Number.isInteger(hit.faceIndex)) return;
      const face = hit.object.geometry.userData.editFaces?.[hit.faceIndex] ?? Math.floor(hit.faceIndex / 2);
      if (face < 0 || face > 5) return;
      get('face').value = String(face);
      updateDepth();
    },
    commitTransform(mesh) {
      const index = model.children.indexOf(mesh);
      if (index < 0) return;
      const original = objects[index];
      const next = {
        ...original,
        position: mesh.position.toArray(),
        rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z].map(T.MathUtils.radToDeg),
        scale: mesh.scale.toArray(),
      };
      try {
        parseModel({version: 1, objects: [next]});
        if (fields.every(field => next[field].every((value, i) => Math.abs(value - original[field][i]) < 1e-8))) return;
        edit(objects.map((item, i) => i === index ? next : item), index);
      } catch {
        render(index);
        say('Transformatie buiten bereik. Gebruik een positieve schaal.');
      }
    },
    cleanup() {
      disposed = true;
      panel.hidden = true;
    },
  };
}
