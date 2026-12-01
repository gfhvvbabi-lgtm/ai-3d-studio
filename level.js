import * as T from 'three';

const storageKey = 'ai-3d-studio.level.v1';
const palette = {
  wall: ['Muur', 2, 1, 0.5, 0x64748b],
  block: ['Krat', 1, 1, 1, 0xa16207],
  spawn: ['Start', 0.6, 0.15, 0.6, 0x34d399],
  coin: ['Munt', 0.4, 0.4, 0.4, 0xfbbf24],
  goal: ['Finish', 0.8, 0.15, 0.8, 0x38bdf8],
};
const starter = [
  {kind: 'spawn', x: -4, z: 3, turn: 0},
  {kind: 'goal', x: 4, z: -3, turn: 0},
  {kind: 'coin', x: -3, z: -3, turn: 0},
  {kind: 'coin', x: 1, z: 3, turn: 0},
  {kind: 'wall', x: 0, z: 0, turn: 0},
  {kind: 'wall', x: 2, z: 0, turn: 0},
  {kind: 'block', x: -2, z: 1, turn: 0},
];

function valid(item) {
  return item && Object.hasOwn(palette, item.kind) &&
    [item.x, item.z].every(value => Number.isInteger(value) && Math.abs(value) <= 5) &&
    Number.isInteger(item.turn) && item.turn >= 0 && item.turn < 4;
}

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data) && data.length <= 120 && data.every(valid)) return data;
  } catch {}
  return structuredClone(starter);
}

export function buildLevel({model, say, refresh, highlight, focusLevel, isBusy}) {
  const panel = document.getElementById('level-editor');
  const list = panel.querySelector('#level-object');
  const placement = panel.querySelector('#level-placement');
  const actions = panel.querySelector('#level-actions');
  const controls = panel.querySelector('#level-controls');
  const playButton = panel.querySelector('#level-play');
  const undoButton = panel.querySelector('#level-undo');
  const objects = new T.Group();
  const floor = new T.Mesh(new T.BoxGeometry(12, 0.2, 12), new T.MeshStandardMaterial({color: 0x26374d}));
  floor.name = 'Vloer';
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  objects.name = 'Levelobjecten';
  model.add(floor, objects);
  let items = read();
  let selected = -1;
  const history = [];
  const pressed = new Map();
  const grabbed = new Set();
  const colliders = [];
  const player = new T.Mesh(new T.SphereGeometry(0.24, 16, 12), new T.MeshStandardMaterial({color: 0xf1f5f9}));
  player.name = 'Speeltest';
  player.position.y = 0.24;
  let playing = false;
  let finished = false;

  function redraw() {
    for (const mesh of [...objects.children]) {
      objects.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    list.replaceChildren(new Option('Kies een object', '-1'));
    colliders.length = 0;
    for (const [index, item] of items.entries()) {
      const [label, w, h, d, color] = palette[item.kind];
      const geometry = item.kind === 'coin' ? new T.OctahedronGeometry(0.24) : new T.BoxGeometry(w, h, d);
      const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({color}));
      mesh.name = label + ' ' + (index + 1);
      mesh.position.set(item.x, item.kind === 'coin' ? 0.42 : h / 2, item.z);
      mesh.rotation.y = item.turn * Math.PI / 2;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData = {role: item.kind};
      objects.add(mesh);
      list.add(new Option(mesh.name + ' · ' + item.x + ', ' + item.z, index));
      if (item.kind === 'wall' || item.kind === 'block') {
        colliders.push([item.x, item.z, (item.turn % 2 ? d : w) / 2, (item.turn % 2 ? w : d) / 2]);
      }
    }
    list.value = selected;
    actions.disabled = selected < 0;
    undoButton.disabled = !history.length;
    refresh();
    highlight(objects.children[selected]);
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
      say('Level opgeslagen op dit toestel');
    } catch {
      say('Opslag niet beschikbaar. Exporteer je level als GLB.');
    }
    redraw();
  }

  function edit(change) {
    if (playing || isBusy()) return;
    history.push(structuredClone(items));
    if (history.length > 30) history.shift();
    change();
    save();
  }

  function stop() {
    playing = false;
    pressed.clear();
    model.remove(player);
    objects.children.forEach(mesh => { mesh.visible = true; });
    controls.hidden = true;
    placement.hidden = false;
    playButton.textContent = 'Speeltest';
  }

  function start() {
    const spawn = items.find(item => item.kind === 'spawn');
    if (!spawn || !items.some(item => item.kind === 'goal')) {
      say('Plaats een startpunt en een finish voor je speeltest.');
      return;
    }
    highlight(null);
    playing = true;
    finished = false;
    grabbed.clear();
    player.position.x = spawn.x;
    player.position.z = spawn.z;
    model.add(player);
    placement.hidden = true;
    controls.hidden = false;
    playButton.textContent = 'Stop test';
    focusLevel();
    report();
  }

  const vectors = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
  const keys = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'};
  function keydown(event) {
    if (!playing || !keys[event.key] || /^(INPUT|SELECT)$/.test(event.target.tagName)) return;
    event.preventDefault();
    pressed.set(event.key, keys[event.key]);
  }
  const keyup = event => pressed.delete(event.key);
  const clear = () => pressed.clear();

  function report() {
    const total = items.filter(item => item.kind === 'coin').length;
    say('Munten ' + grabbed.size + '/' + total + ' · Ga naar de finish');
  }

  function tick(dt) {
    if (!playing || finished || !pressed.size) return;
    let dx = 0, dz = 0;
    for (const direction of new Set(pressed.values())) {
      const [x, z] = vectors[direction];
      dx += x;
      dz += z;
    }
    const length = Math.hypot(dx, dz) || 1;
    const canMove = (x, z) => Math.abs(x) <= 5.75 && Math.abs(z) <= 5.75 &&
      !colliders.some(([cx, cz, w, d]) => Math.abs(x - cx) < w + 0.24 && Math.abs(z - cz) < d + 0.24);
    const x = player.position.x + dx / length * 3.4 * dt;
    if (canMove(x, player.position.z)) player.position.x = x;
    const z = player.position.z + dz / length * 3.4 * dt;
    if (canMove(player.position.x, z)) player.position.z = z;
    const near = item => Math.hypot(player.position.x - item.x, player.position.z - item.z) < 0.54;
    for (const [index, item] of items.entries()) {
      if (item.kind === 'coin' && !grabbed.has(index) && near(item)) {
        grabbed.add(index);
        objects.children[index].visible = false;
        report();
      }
    }
    if (items.every((item, index) => item.kind !== 'coin' || grabbed.has(index)) &&
        items.some(item => item.kind === 'goal' && near(item))) {
      finished = true;
      say('Level voltooid! Alle munten verzameld.');
    }
  }

  list.onchange = () => {
    selected = Number(list.value);
    actions.disabled = selected < 0;
    highlight(objects.children[selected]);
  };
  panel.querySelector('#level-add').onclick = () => {
    const kind = panel.querySelector('#level-kind').value;
    if (items.length >= 120) return say('Dit level kan maximaal 120 objecten bevatten.');
    edit(() => {
      if (kind === 'spawn') items = items.filter(item => item.kind !== 'spawn');
      const free = (x, z) => !items.some(item => item.x === x && item.z === z);
      const cells = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
      for (const x of cells) {
        const z = cells.find(value => free(x, value));
        if (z !== undefined) {
          selected = items.push({kind, x, z, turn: 0}) - 1;
          return;
        }
      }
    });
  };
  actions.onclick = event => {
    const action = event.target.dataset.edit;
    if (!action || selected < 0) return;
    const item = items[selected];
    const vector = vectors[action];
    if (vector) {
      const next = {...item, x: item.x + vector[0], z: item.z + vector[1]};
      if (!valid(next)) return;
      if (items.some(other => other.x === next.x && other.z === next.z)) {
        return say('Dit vak is al bezet');
      }
    }
    edit(() => {
      if (vector) {
        item.x += vector[0];
        item.z += vector[1];
      } else if (action === 'rotate') {
        item.turn = (item.turn + 1) % 4;
      } else if (action === 'delete') {
        items.splice(selected, 1);
        selected = -1;
      }
    });
  };
  undoButton.onclick = () => {
    if (!history.length || playing || isBusy()) return;
    items = history.pop();
    selected = -1;
    save();
  };
  playButton.onclick = () => {
    if (isBusy()) return;
    if (playing) {
      stop();
      highlight(objects.children[selected]);
      say('Speeltest gestopt');
    } else start();
  };
  controls.onpointerdown = event => {
    const direction = event.target.dataset.move;
    if (!direction) return;
    event.target.setPointerCapture(event.pointerId);
    pressed.set(event.pointerId, direction);
  };
  const release = event => pressed.delete(event.pointerId);
  controls.onpointerup = controls.onpointercancel = controls.onlostpointercapture = release;
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', clear);
  panel.hidden = false;
  panel.open = true;
  redraw();
  return {
    tick,
    get playing() { return playing; },
    cleanup() {
      stop();
      panel.hidden = true;
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
      player.geometry.dispose();
      player.material.dispose();
    },
  };
}
