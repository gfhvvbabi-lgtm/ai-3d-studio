import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

import {booleanGeometry, booleanMesh, validBooleanMesh} from './booleans.mjs';
import {characterParts, joints} from './character.mjs';
import {bindOutline, outlineGeometry, validOutline} from './custom-shape.mjs';
import {createProjectLibrary} from './project-library.mjs?v=worldkit1';
const shapes = {
  box: () => new T.BoxGeometry(),
  sphere: () => new T.SphereGeometry(0.5, 24, 16),
  cylinder: () => new T.CylinderGeometry(0.5, 0.5, 1, 24),
  cone: () => new T.ConeGeometry(0.5, 1, 24),
  plane: () => new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  capsule: () => new T.CapsuleGeometry(0.3, 0.6, 8, 16),
  tetrahedron: () => new T.TetrahedronGeometry(0.6),
  octahedron: () => new T.OctahedronGeometry(0.6),
  torus: () => new T.TorusGeometry(0.4, 0.12, 12, 32),
};
const faceAxes = [
  [[1,0,0], [0,0,-1], [0,1,0]], [[-1,0,0], [0,0,1], [0,1,0]],
  [[0,1,0], [1,0,0], [0,0,-1]], [[0,-1,0], [1,0,0], [0,0,1]],
  [[0,0,1], [1,0,0], [0,1,0]], [[0,0,-1], [-1,0,0], [0,1,0]],
];

function extrudedBox(depths, baseWidths, capWidths) {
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
    const base = ring((baseWidths?.[face] ?? 0.72) / 2, 0.5);
    const cap = ring((capWidths?.[face] ?? 0.72) / 2, 0.5 + depths[face]);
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
  if (object.shape === 'boolean') return booleanGeometry(object.meshData);
  if (object.shape === 'custom') return outlineGeometry(object.outline, object.depth);
  if (object.extrusions?.some(Boolean)) return extrudedBox(object.extrusions, object.baseWidths, object.capWidths);
  return object.shape === 'box' && object.bevel > 0
    ? new RoundedBoxGeometry(1, 1, 1, 3, object.bevel)
    : shapes[object.shape]();
}

export function modelMaterial(object) {
  const opacity = object.opacity ?? 1;
  return new T.MeshStandardMaterial({
    color: object.color, metalness: object.metalness ?? 0, roughness: object.roughness ?? 1,
    opacity, transparent: opacity < 1, depthWrite: opacity === 1,
    flatShading: Boolean(object.flat), wireframe: Boolean(object.wireframe),
    side: object.shape === 'plane' ? T.DoubleSide : T.FrontSide,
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

const presets = {
  steel: {color:'#a9b8cb', metalness:0.9, roughness:0.24, opacity:1},
  concrete: {color:'#a7a5a0', metalness:0, roughness:0.91, opacity:1},
  gold: {color:'#e4ae52', metalness:0.86, roughness:0.27, opacity:1},
  plastic: {color:'#4085ca', metalness:0, roughness:0.32, opacity:1},
  translucent: {color:'#80c9ed', metalness:0, roughness:0.2, opacity:0.38},
};

function scoutDrone() {
  const part = (name, shape, color, position, scale, surface = {}) =>
    ({name, shape, color, position, scale, ...surface});
  const shell = {bevel:0.14, metalness:0.52, roughness:0.31};
  const alloy = {metalness:0.68, roughness:0.36};
  const parts = [
    part('Chassis', 'box', '#203451', [0,1.08,0], [1.32,0.42,1.72], shell),
    part('Bovenplaat', 'box', '#adbbca', [0,1.36,-0.05], [1.04,0.19,1.37], shell),
    part('Buikpantser', 'box', '#162133', [0,0.82,0.02], [1.02,0.22,1.24], shell),
    part('Canopy', 'sphere', '#28445b', [0,1.5,0.28], [0.76,0.23,0.91],
      {metalness:0.25, roughness:0.14}),
    part('Sensorhuis', 'box', '#0d1926', [0,1.1,0.87], [0.72,0.27,0.3], shell),
    part('Sensorlens', 'sphere', '#61d8e9', [0,1.1,1.04], [0.28,0.18,0.12],
      {metalness:0.12, roughness:0.17}),
  ];
  for (const side of [-1,1]) {
    const label = side < 0 ? 'links' : 'rechts';
    parts.push(
      part('Landingsrail ' + label, 'box', '#233444', [side*0.49,0.2,0], [0.18,0.15,1.5], shell),
      part('Landingssteun ' + label, 'box', '#8594a8', [side*0.49,0.52,0], [0.16,0.56,0.38], shell),
      part('Signaallijn ' + label, 'box', '#f9a35a', [side*0.57,1.24,0.04], [0.08,0.07,1.12], shell)
    );
    for (const end of [-1,1]) {
      const suffix = label + (end > 0 ? ' voor' : ' achter');
      const x = side*1.35, z = end*0.72;
      parts.push(
        part('Draagarm ' + suffix, 'box', '#556a81', [side*0.89,1.01,z], [0.94,0.15,0.17], shell),
        part('Motor ' + suffix, 'cylinder', '#2e4257', [x,1.03,z], [0.41,0.28,0.41], alloy),
        part('Rotorring ' + suffix, 'torus', '#91a5ba', [x,1.2,z], [1.06,1.06,0.65],
          {...alloy, rotation:[90,0,0]}),
        part('Rotorblad ' + suffix, 'box', '#223249', [x,1.21,z], [0.79,0.035,0.11],
          {bevel:0.05, rotation:[0,end*27,0]}),
        part('Motorkap ' + suffix, 'cylinder', end > 0 ? '#64bed0' : '#dc7955',
          [x,1.25,z], [0.18,0.05,0.18], alloy)
      );
    }
  }
  return parts;
}

const templates = {
  character: characterParts(),
  drone: scoutDrone(),
  stairs: Array.from({length: 5}, (_, i) => ({
    shape:'box', name:'Trede ' + (i + 1), color:'#a7a5a0', position:[0,(i+1)*0.15,i*0.55],
    scale:[1.6,(i+1)*0.3,0.55], bevel:0.025,
  })),
  barrier: [
    {shape:'box', name:'Balk', color:'#df802c', position:[0,0.85,0], scale:[3.2,0.45,0.3], bevel:0.08},
    {shape:'box', name:'Poot links', color:'#475569', position:[-1.1,0.42,0], scale:[0.22,0.84,0.8]},
    {shape:'box', name:'Poot rechts', color:'#475569', position:[1.1,0.42,0], scale:[0.22,0.84,0.8]},
  ],
  platform: [
    {shape:'box', name:'Platform', color:'#448fc3', position:[0,0.65,0], scale:[2.6,0.22,2.1], bevel:0.08},
    ...[-1,1].flatMap(x => [-1,1].map(z => ({
      shape:'cylinder', name:'Steun', color:'#64748b', position:[x,0.3,z*0.75], scale:[0.3,0.6,0.3],
    }))),
  ],
};

const axes = ['x', 'y', 'z'];

export function parseModel(data) {
  if (data?.version !== 1 || !Array.isArray(data.objects) || data.objects.length > 200) {
    throw new Error('Ongeldig modelproject');
  }
  for (const object of data.objects) {
    if (!object || (!Object.hasOwn(shapes, object.shape) && object.shape !== 'custom' && object.shape !== 'boolean') ||
        (object.shape === 'boolean' && !validBooleanMesh(object.meshData)) ||
        (object.rigRole !== undefined && !Object.hasOwn(joints,object.rigRole)) ||
        (object.shape === 'custom' && !validOutline(object.outline, object.depth)) ||
        (object.extrusions !== undefined && (object.shape !== 'box' || !Array.isArray(object.extrusions) ||
          object.extrusions.length !== 6 || !object.extrusions.every(depth => Number.isFinite(depth) && depth >= 0 && depth <= 20) ||
          (object.bevel > 0 && object.extrusions.some(Boolean)))) ||
        !['baseWidths', 'capWidths'].every(field => object[field] === undefined ||
          (object.shape === 'box' && Array.isArray(object[field]) && object[field].length === 6 &&
          object[field].every(width => Number.isFinite(width) && width >= 0.1 && width <= 0.98))) ||
        (object.bevel !== undefined && (!Number.isFinite(object.bevel) || object.bevel < 0 ||
          object.bevel > 0.49 || (object.shape !== 'box' && object.bevel !== 0))) ||
        (object.array !== undefined && (!Number.isInteger(object.array) || object.array < 1 || object.array > 20)) ||
        (object.spacing !== undefined && (!Number.isFinite(object.spacing) || object.spacing < 0.1 || object.spacing > 50)) ||
        (object.arrayAxis !== undefined && !axes.includes(object.arrayAxis)) ||
        !['flat','wireframe'].every(field => object[field] === undefined || typeof object[field] === 'boolean') ||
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

export function createModelMesh(object) {
  const geometry = buildModelGeometry(object);
  const material = modelMaterial(object);
  const offsets = instanceOffsets(object);
  const copies = offsets.length;
  // Instanced transparent objects cannot sort their copies individually.
  if (copies > 1 && material.transparent) material.forceSinglePass = true;
  const mesh = copies > 1 ? new T.InstancedMesh(geometry, material, copies) : new T.Mesh(geometry, material);
  if (mesh.isInstancedMesh) {
    const transform = new T.Matrix4();
    const axis = axes.indexOf(object.arrayAxis ?? 'x');
    for (let i = 0; i < copies; i++) {
      const offset = offsets[i];
      mesh.setMatrixAt(i, transform.makeTranslation(axis === 0 ? offset : 0,
        axis === 1 ? offset : 0, axis === 2 ? offset : 0));
    }
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }
  mesh.name = object.name;
  mesh.position.fromArray(object.position);
  mesh.rotation.set(...object.rotation.map(T.MathUtils.degToRad));
  mesh.scale.fromArray(object.scale);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildModeling({model, say, refresh, selectObject, frame, isBusy, scene}) {
  const panel = document.getElementById('modeling');
  const get = id => panel.querySelector('#model-' + id);
  const fields = ['position', 'rotation', 'scale'];
  const past = [], future = [];
  let objects = [];
  let selected = -1;
  let rendered = [];
  let preview, proposal, request = 0;
  let disposed = false;
  let library;
  let storageWarning = '';
  try {
    library = createProjectLibrary(localStorage, parseModel);
    objects = library.active().objects;
  } catch (error) {
    storageWarning = 'Lokale projecten openen mislukt. Download dit ontwerp om wijzigingen te bewaren. ' + error.message;
  }

  function syncProjects() {
    const active = library?.activeInfo();
    get('project-list').replaceChildren(...(library?.list() ?? []).map(project =>
      new Option(project.name + ' · ' + project.count + ' objecten', project.id)));
    get('project-list').value = active?.id ?? '';
    get('project-name').value = active?.name ?? '';
    get('project-actions').disabled = !library;
    get('project-status').textContent = storageWarning;
  }

  const outlineTool = bindOutline({
    get, say,
    create(outline, depth) {
      if (disposed || isBusy() || objects.length >= 200) return false;
      edit([...objects, {shape:'custom', name:'Eigen vorm ' + (objects.length+1), color:'#589bc4',
        outline, depth, position:[0,0,0], rotation:[0,0,0], scale:[1,1,1]}], objects.length);
      return true;
    },
    update(object, outline, depth) {
      if (disposed || isBusy() || objects[selected] !== object) return false;
      edit(objects.map(item => item === object ? {...object, outline, depth} : item), selected);
      return true;
    },
  });

  function select(index) {
    if (selected !== index) clearBooleanPreview();
    selected = index;
    refreshBooleanTools();
    const object = objects[index];
    outlineTool.select(object);
    get('fields').disabled = !object;
    get('face-tools').hidden = object?.shape !== 'box';
    if (!object) return;
    get('rig-role').value = object.rigRole ?? 'torso';
    get('name').value = object.name;
    get('color').value = object.color;
    get('mirror').checked = object.mirror ?? false;
    get('axis').value = object.arrayAxis ?? 'x';
    get('flat').checked = object.flat ?? false;
    get('wireframe').checked = object.wireframe ?? false;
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
    clearBooleanPreview();
    model.clear();
    const old = rendered;
    for (const mesh of old) {
      if (mesh.isInstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    const meshes = objects.map(createModelMesh);
    for (const mesh of meshes) model.add(mesh);
    rendered = meshes;
    refresh();
    refreshSearch();
    selectObject(meshes[index] ?? null);
    get('undo').disabled = past.length === 0;
    get('redo').disabled = future.length === 0;
  }

  function save() {
    if (!library) return false;
    try {
      library.save(objects);
      storageWarning = '';
      syncProjects();
      return true;
    } catch (error) {
      storageWarning = 'Automatisch opslaan mislukt. Download je ontwerp. ' + error.message;
      get('project-status').textContent = storageWarning;
      return false;
    }
  }

  function changeProject(operation) {
    if (!library || disposed || isBusy() || !save()) {
      syncProjects();
      return;
    }
    try {
      operation();
      objects = library.active().objects;
      past.length = future.length = 0;
      render(-1);
      if (objects.length) frame();
      syncProjects();
    } catch (error) {
      syncProjects();
      say(error.message);
    }
  }

  get('project-list').onchange = () => {
    const id = get('project-list').value;
    changeProject(() => library.open(id));
  };
  get('project-new').onclick = () => changeProject(() => library.create('Nieuw ontwerp'));
  get('project-copy').onclick = () => changeProject(() =>
    library.create(library.activeInfo().name.slice(0, 53) + ' kopie', structuredClone(objects)));
  get('project-rename').onclick = () => {
    if (!library || isBusy()) return;
    const name = get('project-name').value;
    if (!save()) return;
    try {
      library.rename(name);
      syncProjects();
    } catch (error) { say(error.message); }
  };
  get('project-delete').onclick = () => {
    if (library && !isBusy() && window.confirm('Project “' + library.activeInfo().name + '” verwijderen?')) {
      changeProject(() => library.remove());
    }
  };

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
    object.rigRole = get('rig-role').value || 'torso';
    object.mirror = Boolean(get('mirror').checked);
    object.arrayAxis = get('axis').value || 'x';
    object.flat = Boolean(get('flat').checked);
    object.wireframe = Boolean(get('wireframe').checked);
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
    const face = Number(get('face').value);
    get('face-depth').value = object?.extrusions?.[face] ?? 0;
    get('face-base').value = object?.baseWidths?.[face] ?? 0.72;
    get('face-cap').value = object?.capWidths?.[face] ?? 0.72;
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
    const baseWidth = get('face-base').valueAsNumber ?? 0.72;
    const capWidth = get('face-cap').valueAsNumber ?? 0.72;
    if (![baseWidth, capWidth].every(width => Number.isFinite(width) && width >= 0.1 && width <= 0.98)) {
      return say('Gebruik vlakbreedtes van 0,10 tot 0,98.');
    }
    const baseWidths = object.baseWidths?.slice() ?? Array(6).fill(0.72);
    const capWidths = object.capWidths?.slice() ?? Array(6).fill(0.72);
    if (extrusions[face] === depth && baseWidths[face] === baseWidth && capWidths[face] === capWidth) return;
    extrusions[face] = depth;
    baseWidths[face] = baseWidth;
    capWidths[face] = capWidth;
    edit(objects.map((item, index) => index === selected ? {...object, extrusions, baseWidths, capWidths} : item), selected);
    say(depth ? 'Vlak uitgetrokken' : 'Uittrekking verwijderd');
  };
  get('use-preset').onclick = () => {
    const preset = presets[get('preset').value];
    if (!preset || !objects[selected]) return;
    edit(objects.map((object, index) => index === selected ? {...object, ...preset} : object), selected);
  };
  get('add-template').onclick = () => {
    const template = templates[get('template').value];
    if (!template) return;
    if (objects.length + template.length > 200) return say('Maximaal 200 objecten per modelproject');
    const parts = template.map(object => ({rotation:[0,0,0], ...structuredClone(object)}));
    edit([...objects, ...parts], objects.length);
  };
  function clearBooleanPreview() {
    request++;
    proposal = null;
    get('boolean-apply').disabled = true;
    if (!preview) return;
    scene.remove(preview);
    preview.geometry.dispose();
    preview.material.dispose();
    preview = null;
  }

  function refreshBooleanTools() {
    const tool = get('boolean-tool');
    if (!tool.replaceChildren) return;
    tool.replaceChildren(new Option('Kies het tweede object',''), ...objects.flatMap((object,index) =>
      index !== selected ? [new Option(object.name + ' · ' + (index+1),String(index))] : []));
    get('boolean-preview').disabled = selected < 0 || !scene;
  }

  get('boolean-tool').onchange = get('boolean-operation').onchange = clearBooleanPreview;
  get('boolean-cancel').onclick = clearBooleanPreview;
  get('boolean-preview').onclick = async () => {
    clearBooleanPreview();
    const target = selected;
    const value = get('boolean-tool').value;
    const tool = Number(value);
    if (!scene || isBusy() || target < 0 || value === '' || !rendered[tool]) return say('Kies eerst twee objecten.');
    if (rendered[target].isInstancedMesh || rendered[tool].isInstancedMesh) {
      return say('Gebruik twee losse objecten zonder herhaling.');
    }
    const token = request;
    say('Vormbewerking berekenen…');
    try {
      const meshData = await booleanMesh(rendered[target],rendered[tool],get('boolean-operation').value);
      if (token !== request || disposed) return;
      const original=objects[target];
      const result={
        shape:'boolean', meshData, name:(original.name.slice(0,55)+' CSG'), color:original.color,
        position:original.position, rotation:original.rotation, scale:original.scale,
        metalness:original.metalness ?? 0, roughness:original.roughness ?? 1, opacity:original.opacity ?? 1,
        rigRole:original.rigRole ?? 'torso',
      };
      proposal={target,tool,result};
      preview=createModelMesh({...result,color:'#75e5ff',opacity:0.72});
      preview.position.x += 2.5;
      scene.add(preview);
      get('boolean-apply').disabled = false;
      say('Voorbeeld naast de bronvormen. Pas toe om beide objecten te vervangen.');
    } catch (error) {
      if (token === request && !disposed) say('Vormbewerking mislukt: '+error.message);
    }
  };
  get('boolean-apply').onclick = () => {
    if (!proposal || isBusy()) return;
    const {target,tool,result}=proposal;
    const next=objects.map((object,index)=>index===target?result:object).filter((_,index)=>index!==tool);
    edit(next,target - Number(tool<target));
  };
  function refreshSearch() {
    const query = get('search').value?.trim().toLocaleLowerCase() ?? '';
    const options = [new Option('Kies een object', '')];
    objects.forEach((object, index) => {
      if (object.name.toLocaleLowerCase().includes(query)) {
        options.push(new Option(object.name + ' · ' + (index + 1), String(index)));
      }
    });
    get('search-results').replaceChildren(...options);
  }
  get('search').oninput = refreshSearch;
  get('search-results').onchange = () => {
    const value = get('search-results').value;
    if (value !== '' && rendered[Number(value)]) selectObject(rendered[Number(value)]);
  };
  get('focus').onclick = () => {
    if (rendered[selected]) frame(rendered[selected]);
  };
  get('reset-transform').onclick = () => {
    if (!objects[selected]) return;
    edit(objects.map((object, index) => index === selected ? {
      ...object, position: [0,0,0], rotation: [0,0,0], scale: [1,1,1],
    } : object), selected);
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
    const url = URL.createObjectURL(new Blob([JSON.stringify({version: 1, name: library?.activeInfo().name ?? "Modelproject", objects})], {type: 'application/json'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelproject.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  get('open').onclick = () => get('project-file').click();
  get('project-file').onchange = async () => {
    const file = get('project-file').files[0];
    get('project-file').value = '';
    if (!file) return;
    try {
      if (file.size > 1000000) throw new Error('Modelbestand is te groot');
      const data = JSON.parse(await file.text());
      const imported = parseModel(data);
      const name = typeof data.name === 'string' && data.name.trim()
        ? data.name.trim().slice(0, 60) : file.name.replace(/\.json$/i, '').slice(0,60) || 'Geïmporteerd ontwerp';
      if (library) changeProject(() => library.create(name, imported));
      else if (!disposed) edit(imported, -1);
    } catch (error) {
      if (!disposed) say(error.message);
    }
  };

  syncProjects();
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
      clearBooleanPreview();
      panel.hidden = true;
    },
  };
}
