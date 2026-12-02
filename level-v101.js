import * as T from 'three';

const storageKey = 'ai-3d-studio.level.v1';
const palette = {
  enemy: ['Vijand',0.55,0.55,0.55,0xff715d],
  wall: ['Muur', 2, 1, 0.5, 0x64748b],
  block: ['Krat', 1, 1, 1, 0xa16207],
  spawn: ['Start', 0.6, 0.15, 0.6, 0x34d399],
  coin: ['Munt', 0.4, 0.4, 0.4, 0xfbbf24],
  gate: ['Muntpoort', 1.8, 1.15, 0.3, 0x38bdf8],
  hazard: ['Gevarenzone', 0.9, 0.08, 0.9, 0xfb526b],
  checkpoint: ['Checkpoint', 0.8, 0.12, 0.8, 0xa78bfa],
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

const challenge = [
  {kind: 'spawn', x: -4, z: 4, turn: 0},
  {kind: 'coin', x: -4, z: -3, turn: 0},
  {kind: 'checkpoint', x: -1, z: -2, turn: 0},
  {kind: 'coin', x: 1, z: 3, turn: 0},
  {kind: 'goal', x: 4, z: -4, turn: 0},
  {kind: 'gate', x: 4, z: -2, turn: 0},
  {kind: 'hazard', x: -4, z: 0, turn: 0},
  {kind: 'hazard', x: 1, z: 1, turn: 0},
  {kind: 'block', x: -2, z: 0, turn: 0},
  {kind: 'wall', x: 3, z: -3, turn: 1},
  {kind: 'wall', x: 3, z: -5, turn: 1},
  {kind: 'wall', x: 5, z: -3, turn: 1},
  {kind: 'wall', x: 5, z: -5, turn: 1},
];
const patrol = [
  ...starter,
  {kind:'enemy',x:0,z:2,turn:0},
  {kind:'enemy',x:2,z:-3,turn:1},
  {kind:'checkpoint',x:2,z:3,turn:0},
];
const energy = [
  {kind:'spawn',x:-4,z:4,turn:0},{kind:'goal',x:4,z:-4,turn:0},
  {kind:'coin',x:-4,z:-3,turn:0},{kind:'coin',x:0,z:0,turn:0},{kind:'coin',x:4,z:3,turn:0},
  {kind:'gate',x:4,z:-2,turn:0},{kind:'checkpoint',x:3,z:2,turn:0},
  {kind:'enemy',x:0,z:2,turn:0},{kind:'enemy',x:-2,z:-3,turn:1},
  {kind:'wall',x:3,z:-3,turn:1},{kind:'wall',x:3,z:-5,turn:1},
  {kind:'wall',x:5,z:-3,turn:1},{kind:'wall',x:5,z:-5,turn:1},
];
const templates = {arena: starter, challenge, patrol, energy, blank: starter.slice(0, 2)};
const neonLayout = [{"kind":"spawn","x":-4,"z":4,"turn":0},{"kind":"goal","x":5,"z":-5,"turn":0},{"kind":"coin","x":-4,"z":2,"turn":0},{"kind":"coin","x":-1,"z":4,"turn":0},{"kind":"coin","x":4,"z":4,"turn":0},{"kind":"coin","x":4,"z":1,"turn":0},{"kind":"coin","x":0,"z":0,"turn":0},{"kind":"coin","x":-4,"z":-2,"turn":0},{"kind":"coin","x":-1,"z":-4,"turn":0},{"kind":"coin","x":4,"z":-4,"turn":0},{"kind":"wall","x":-1,"z":2,"turn":0},{"kind":"wall","x":1,"z":2,"turn":0},{"kind":"wall","x":3,"z":2,"turn":0},{"kind":"wall","x":-3,"z":-1,"turn":0},{"kind":"wall","x":-1,"z":-1,"turn":0},{"kind":"wall","x":1,"z":-1,"turn":0},{"kind":"wall","x":0,"z":-3,"turn":0},{"kind":"wall","x":2,"z":-3,"turn":0},{"kind":"hazard","x":-4,"z":0,"turn":0},{"kind":"hazard","x":4,"z":-2,"turn":0},{"kind":"hazard","x":0,"z":3,"turn":0},{"kind":"hazard","x":2,"z":0,"turn":0},{"kind":"checkpoint","x":5,"z":0,"turn":0},{"kind":"checkpoint","x":-3,"z":-4,"turn":0},{"kind":"gate","x":5,"z":-3,"turn":0},{"kind":"block","x":-2,"z":4,"turn":0},{"kind":"block","x":3,"z":-5,"turn":0}];
const solid = new Set(['wall', 'block', 'gate']);
const lit = new Set(['spawn', 'goal', 'checkpoint', 'coin', 'gate', 'hazard']);

function decode(data, props, game, extras) {
  const project = Array.isArray(data) ? {version: 1, items: data, limit: 0} : data;
  if (project?.version !== 1 || !Array.isArray(project.items) || project.items.length > 120 ||
      !project.items.every(item => valid(item, props, game)) ||
      (project.events !== undefined && !extras?.validateEvents(project.events)) ||
      (project.rules !== undefined && !game?.valid(project.rules,props)) ||
      (props && project.items.filter(item => item.kind === "prop").length > props.max) || !Number.isInteger(project.limit) || project.limit < 0 || project.limit > 600) {
    throw new Error('Ongeldig levelbestand');
  }
  return project;
}

function valid(item, props, game) {
  return item && (item.kind !== 'enemy' || Boolean(game)) && (Object.hasOwn(palette, item.kind) || (item.kind === 'prop' && props?.valid(item))) &&
    [item.x, item.z].every(value => Number.isInteger(value) && Math.abs(value) <= 5) &&
    Number.isInteger(item.turn) && item.turn >= 0 && item.turn < 4;
}

function read(key, fallbackKeys, neon, props, game, extras) {
  try {
    const value = [key,...fallbackKeys].map(name=>localStorage.getItem(name)).find(value=>value!==null);
    return decode(JSON.parse(value), props, game, extras);
  } catch {
    return {version: 1, items: structuredClone(neon ? neonLayout : starter), limit: neon ? 75 : 0};
  }
}

export function buildLevel({model, say, refresh, highlight, focusLevel, isBusy, neon = false, props, game, extras, sharedLevel}) {
  const fallbackKey = neon ? storageKey + '.neon' : storageKey;
  const propsKey = fallbackKey + '.props';
  const key = game ? fallbackKey + '.game' : props ? propsKey : fallbackKey;
  const panel = document.getElementById('level-editor');
  const neonOption = new Option('NEON ESCAPE', 'neon');
  const templateSelect = panel.querySelector('#level-template');
  templateSelect.querySelector('option[value=neon]')?.remove();
  if(neon){templateSelect.prepend(neonOption);templateSelect.value='neon';}else templateSelect.value='arena';
  const list = panel.querySelector('#level-object');
  const placement = panel.querySelector('#level-placement');
  const actions = panel.querySelector('#level-actions');
  const controls = panel.querySelector('#level-controls');
  const playButton = panel.querySelector('#level-play');
  const undoButton = panel.querySelector('#level-undo');
  const timer = panel.querySelector('#level-limit');
  const template = panel.querySelector('#level-template');
  const projectFile = panel.querySelector('#level-file');
  const hud = panel.querySelector('#level-hud');
  const objects = new T.Group();
  const floor = new T.Mesh(new T.BoxGeometry(12, 0.2, 12), new T.MeshStandardMaterial({color: neon ? 0x091323 : 0x26374d}));
  floor.name = 'Vloer';
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  objects.name = 'Levelobjecten';
  model.add(floor, objects);
  const restored = sharedLevel !== undefined ? decode(sharedLevel,props,game,extras) :
    read(key,[...(props?[propsKey]:[]),fallbackKey],neon,props,game,extras);
  const readonly = sharedLevel !== undefined;
  let {items, limit} = restored;
  let rules = restored.rules ?? game?.defaults;
  let eventRules = restored.events ?? [];
  let score=0, bonusTime=0, gateOverride=false;
  let muted=false;
  const effects = extras?.gameEffects();
  const eventMessage = panel.querySelector('#level-event-message');
  const resultCard = panel.querySelector('#level-result');
  const startInfo = panel.querySelector('#level-start-info');
  function outcome(text) {
    if(!extras || !resultCard)return;
    resultCard.textContent=text;
    resultCard.hidden=!text;
  }
  const serialize = () => ({version:1,items,limit,...(rules ? {rules} : {}),...(eventRules.length ? {events:eventRules} : {})});
  const gateOpen = () => gateOverride || requiredMet();
  const requiredMet = () => rules?.requireCoins === false || grabbed.size >= coinCount();
  let selected = -1;
  const history = [];
  const pressed = new Map();
  const grabbed = new Set();
  const colliders = [];
  const player = new T.Mesh(new T.SphereGeometry(0.24, 16, 12), new T.MeshStandardMaterial({color: neon ? 0x67e8f9 : 0xf1f5f9, emissive: neon ? 0x0891b2 : 0, emissiveIntensity: .65}));
  player.name = 'Speeltest';
  player.material.roughness = 0.28;
  player.castShadow = true;
  const tiles = new T.InstancedMesh(new T.BoxGeometry(0.98, 0.025, 0.98),
    new T.MeshStandardMaterial({roughness: 0.83}), 121);
  tiles.name = 'Vloertegels';
  tiles.receiveShadow = true;
  const matrix = new T.Matrix4();
  const color = new T.Color();
  for (let index = 0; index < tiles.count; index++) {
    const x = index % 11, z = Math.floor(index / 11);
    tiles.setMatrixAt(index, matrix.makeTranslation(x - 5, 0, z - 5));
    tiles.setColorAt(index, color.setHex((x + z) % 2 ? (neon ? 0x101f35 : 0x273b54) : (neon ? 0x172b46 : 0x304760)));
  }
  model.add(tiles);
  player.position.y = 0.24;
  let playing = false;
  let paused = false;
  let avatar;
  const enemies = [];
  const pauseButton = panel.querySelector('#level-pause');
  const restartButton = panel.querySelector('#level-restart');
  let finished = false;
  let animationTime = 0;
  let respawn, elapsed, deaths, contactedHazard, invulnerability;
  let disposed = false;
  const coinCount = () => items.filter(item => item.kind === 'coin').length;

  function redraw() {
    for (const mesh of [...objects.children]) {
      objects.remove(mesh);
      if (mesh.userData.role === 'prop') props.dispose(mesh);
      else {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    list.replaceChildren(new Option('Kies een object', '-1'));
    colliders.length = 0;
    enemies.length = 0;
    timer.value = limit;
    for (const [index, item] of items.entries()) {
      if (item.kind === 'prop') {
        const prop = props.build(item);
        objects.add(prop);
        list.add(new Option(prop.name + ' · ' + item.x + ', ' + item.z, index));
        if (item.solid) colliders.push(['prop', item.x, item.z, ...props.footprint(prop)]);
        continue;
      }
      const [label, w, h, d, baseColor] = palette[item.kind];
      const color = neon ? ({wall:0x536e9b,block:0x8e59b8,coin:0xffdc62,hazard:0xff184e,gate:0x00d9ff,goal:0x00ffca,spawn:0x00c98b,checkpoint:0xc084fc}[item.kind]) : baseColor;
      const geometry = item.kind === 'enemy' ? new T.IcosahedronGeometry(0.30) : item.kind === 'coin' ? new T.OctahedronGeometry(0.24) : new T.BoxGeometry(w, h, d);
      const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({
        color:color ?? baseColor, emissive: item.kind === 'enemy' ? 0xb32923 : lit.has(item.kind) ? color : 0,
        emissiveIntensity: neon ? (item.kind === 'hazard' ? 1.25 : item.kind === 'coin' ? .85 : .5) : .32, metalness: item.kind === 'coin' ? 0.55 : 0.12,
        roughness: item.kind === 'coin' ? 0.28 : 0.65,
      }));
      mesh.name = label + ' ' + (index + 1);
      mesh.position.set(item.x, item.kind === 'coin' ? 0.42 : h / 2, item.z);
      mesh.rotation.y = item.turn * Math.PI / 2;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData = {role: item.kind};
      objects.add(mesh);
      if (item.kind === 'enemy') enemies.push({item,mesh,distance:0,direction:1});
      list.add(new Option(mesh.name + ' · ' + item.x + ', ' + item.z, index));
      if (solid.has(item.kind)) {
        colliders.push([item.kind, item.x, item.z, (item.turn % 2 ? d : w) / 2, (item.turn % 2 ? w : d) / 2]);
      }
    }
    list.value = selected;
    actions.disabled = selected < 0;
    syncPropSettings();
    undoButton.disabled = !history.length;
    refresh();
    highlight(objects.children[selected]);
  }

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(serialize()));
      say('Level opgeslagen op dit toestel');
    } catch {
      say('Opslag niet beschikbaar. Exporteer je level als GLB.');
    }
    redraw();
  }

  function edit(change) {
    if (readonly || playing || isBusy()) return;
    history.push({items: structuredClone(items), limit, rules, eventRules});
    if (history.length > 30) history.shift();
    change();
    save();
  }

  function stop() {
    playing = false;
    paused = false;
    if (pauseButton) pauseButton.hidden = true;
    if (restartButton) restartButton.hidden = true;
    pressed.clear();
    if (avatar) {
      player.remove(avatar.root);
      avatar.cleanup();
      avatar = null;
    }
    player.material.visible = true;
    for (const enemy of enemies) enemy.mesh.position.set(enemy.item.x,0.275,enemy.item.z);
    model.remove(player);
    objects.children.forEach(mesh => { mesh.visible = true; });
    controls.hidden = hud.hidden = true;
    placement.hidden = readonly;
    if(startInfo)startInfo.hidden=!readonly;
    outcome('');
    if (effects) {effects.reset();model.remove(effects.root);}
    if (eventMessage) eventMessage.textContent='';
    playButton.textContent = readonly ? 'Speel' : 'Speeltest';
  }

  function start() {
    const spawn = items.find(item => item.kind === 'spawn');
    if (!spawn || !items.some(item => item.kind === 'goal')) {
      say('Plaats een startpunt en een finish voor je speeltest.');
      return;
    }
    const blocked = item => colliders.some(([kind, x, z, w, d]) => kind === 'prop' &&
      Math.abs(item.x - x) < w + 0.24 && Math.abs(item.z - z) < d + 0.24);
    if (blocked(spawn) || items.filter(item => item.kind === 'goal').every(blocked)) {
      say('Een ontwerp blokkeert de start of alle finishes. Verplaats het ontwerp of zet botsingen uit.');
      return;
    }
    highlight(null);
    if (!muted) extras?.beginGameAudio();
    if (effects) model.add(effects.root);
    score=0;bonusTime=0;gateOverride=false;
    if (eventMessage) eventMessage.textContent='';
    playing = true;
    finished = false;
    paused = false;
    if (pauseButton && game) {pauseButton.hidden=false;pauseButton.textContent='Pauze';}
    if (restartButton && game) restartButton.hidden=false;
    for (const enemy of enemies) {enemy.direction=1;enemy.distance=0;}
    avatar = game?.buildAvatar(rules);
    if (avatar) {
      player.material.visible=false;
      player.add(avatar.root);
    }
    grabbed.clear();
    elapsed = deaths = invulnerability = 0;
    respawn = spawn;
    contactedHazard = null;
    player.position.x = spawn.x;
    player.position.z = spawn.z;
    model.add(player);
    placement.hidden = true;
    if(startInfo)startInfo.hidden=true;
    outcome('');
    controls.hidden = hud.hidden = false;
    updateGates();
    playButton.textContent = readonly ? 'Stop spel' : 'Stop test';
    focusLevel();
    report();
  }

  const vectors = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
  const keys = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'};
  function keydown(event) {
    if (!playing || paused || !keys[event.key] || /^(INPUT|SELECT)$/.test(event.target.tagName)) return;
    event.preventDefault();
    pressed.set(event.key, keys[event.key]);
  }
  const keyup = event => pressed.delete(event.key);
  const clear = () => pressed.clear();

  function updateGates() {
    items.forEach((item, index) => {
      if (item.kind === 'gate') objects.children[index].visible = !gateOpen();
    });
  }

  function report() {
    const seconds = limit ? Math.max(0, Math.ceil(limit + bonusTime - elapsed)) : Math.floor(elapsed);
    const count = (neon ? 'Kristallen ' : 'Munten ') + grabbed.size + '/' + coinCount();
    const lives = rules?.lives ? ' · Levens ' + Math.max(0,rules.lives-deaths) : '';
    const label = count + (extras?' · Score '+score:'') + ' · ' + seconds + ' s · Resets ' + deaths + lives + (paused ? ' · Pauze' : '');
    if (hud.textContent !== label) hud.textContent = label;
  }

  function fire(event) {
    if (!extras) return;
    effects.emit(event,player.position.x,player.position.z,muted);
    for(const rule of extras.matchingEvents(eventRules,event,{hits:deaths,allCoins:grabbed.size>=coinCount()})){
      if(rule.action==='message' && eventMessage) eventMessage.textContent=rule.value;
      if(rule.action==='time' && limit) bonusTime=Math.min(999,bonusTime+rule.value);
      if(rule.action==='score') score+=rule.value;
      if(rule.action==='gate') {gateOverride=true;updateGates();}
    }
  }

  function damage() {
    const state = game?.loss(rules.lives,deaths) ?? {hits:deaths+1,finished:false};
    deaths=state.hits;
    fire('hit');
    invulnerability=game ? 0.85 : 0;
    pressed.clear();
    if (state.finished) {
      finished=true;
      report();
      hud.textContent += ' · GAME OVER';
      say('Game over. Geen levens meer.');
      outcome('Game over · Score '+score);
    } else {
      player.position.x=respawn.x;
      player.position.z=respawn.z;
      avatar?.update(0,0,0);
      report();
      say('Terug naar je laatste checkpoint');
    }
  }

  function tick(dt) {
    if (paused) return;
    effects?.tick(dt);
    animationTime += dt;
    for (const mesh of objects.children) {
      if (mesh.userData.role !== 'coin' || !mesh.visible) continue;
      mesh.rotation.y += dt * 1.8;
      mesh.position.y = 0.42 + Math.sin(animationTime * 2.4 + mesh.position.x) * 0.065;
    }
    if (!playing || finished) return;
    elapsed += dt;
    invulnerability=Math.max(0,invulnerability-dt);
    report();
    if (limit && elapsed >= limit + bonusTime) {
      finished = true;
      say(neon ? 'GAME OVER · Tijd voorbij! Stop en start opnieuw.' : 'Tijd voorbij. Stop en start de speeltest om opnieuw te proberen.');
      if(neon) hud.textContent += ' · GAME OVER';
      outcome('Tijd voorbij · Score '+score);
      return;
    }
    if (!pressed.size && !enemies.length) {avatar?.update(0,0,0);return;}
    let dx = 0, dz = 0;
    for (const direction of new Set(pressed.values())) {
      const [x, z] = vectors[direction];
      dx += x;
      dz += z;
    }
    const length = Math.hypot(dx, dz) || 1;
    const canMove = (x, z) => Math.abs(x) <= 5.75 && Math.abs(z) <= 5.75 &&
      !colliders.some(([kind, cx, cz, w, d]) =>
        (kind !== 'gate' || !gateOpen()) &&
        Math.abs(x - cx) < w + 0.24 && Math.abs(z - cz) < d + 0.24);
    const prevX=player.position.x, prevZ=player.position.z;
    const x = player.position.x + dx / length * (rules?.speed ?? 3.4) * dt;
    if (canMove(x, player.position.z)) player.position.x = x;
    const z = player.position.z + dz / length * (rules?.speed ?? 3.4) * dt;
    if (canMove(player.position.x, z)) player.position.z = z;
    avatar?.update(dt,player.position.x-prevX,player.position.z-prevZ);
    for(const enemy of enemies) {
      const alongX=enemy.item.turn%2===0;
      const distance=enemy.distance+enemy.direction*dt*1.35;
      const px=enemy.item.x+(alongX?distance:0);
      const pz=enemy.item.z+(alongX?0:distance);
      if (Math.abs(distance)>1.35 || !canMove(px,pz)) enemy.direction *= -1;
      else {
        enemy.distance=distance;
        enemy.mesh.position.set(px,0.275,pz);
      }
      if (!invulnerability && Math.hypot(player.position.x-enemy.mesh.position.x,player.position.z-enemy.mesh.position.z)<0.48) {
        damage();
        return;
      }
    }
    const near = item => Math.hypot(player.position.x - item.x, player.position.z - item.z) < 0.54;
    const hazard = items.find(item => item.kind === 'hazard' && near(item));
    if (!invulnerability && hazard && hazard !== contactedHazard) {
      contactedHazard = hazard;
      damage();
      return;
    }
    contactedHazard = hazard;
    const checkpoint = items.find(item => item.kind === 'checkpoint' && near(item));
    if (checkpoint && checkpoint !== respawn) {
      respawn = checkpoint;
      say('Checkpoint actief');
      fire('checkpoint');
    }
    for (const [index, item] of items.entries()) {
      if (item.kind === 'coin' && !grabbed.has(index) && near(item)) {
        grabbed.add(index);
        score+=100;
        fire('coin');
        if (grabbed.size===coinCount()) fire('lastCoin');
        objects.children[index].visible = false;
        updateGates();
        report();
      }
    }
    if (requiredMet() &&
        items.some(item => item.kind === 'goal' && near(item))) {
      finished = true;
      say(rules?.requireCoins === false ? 'Level voltooid! Finish bereikt.' :
        neon ? 'MISSIE VOLTOOID! Alle energiekristallen verzameld!' : 'Level voltooid! Alle munten verzameld.');
      fire('finish');
      report();
      hud.textContent += ' · GEWONNEN';
      outcome('Gewonnen · Score '+score);
    }
  }

  list.onchange = () => {
    selected = Number(list.value);
    actions.disabled = selected < 0;
    syncPropSettings();
    highlight(objects.children[selected]);
  };
  const settings = panel.querySelector('#level-prop-settings');
  function syncPropSettings() {
    if (!settings) return;
    const item = items[selected];
    settings.hidden = item?.kind !== 'prop';
    if (settings.hidden) return;
    panel.querySelector('#level-prop-scale').value = item.scale ?? 1;
    panel.querySelector('#level-prop-collision').checked = item.solid;
  }
  if (settings) panel.querySelector('#level-prop-apply').onclick = () => {
    const item = items[selected];
    if (item?.kind !== 'prop') return;
    const scale = panel.querySelector('#level-prop-scale').valueAsNumber;
    const solid = panel.querySelector('#level-prop-collision').checked;
    if (!Number.isFinite(scale) || scale < 0.25 || scale > 2.5) {
      return say('Kies een grootte van 0,25× tot 2,5×.');
    }
    if (scale === (item.scale ?? 1) && solid === item.solid) return;
    edit(() => { items[selected] = {...item, scale, solid}; });
  };

  function placeItem(item) {
    if (items.length >= 120) return say('Dit level kan maximaal 120 objecten bevatten.');
    edit(() => {
      if (item.kind === 'spawn') items = items.filter(existing => existing.kind !== 'spawn');
      const free = (x, z) => !items.some(existing => existing.x === x && existing.z === z);
      const cells = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
      for (const x of cells) {
        const z = cells.find(value => free(x, value));
        if (z !== undefined) {
          selected = items.push({...item, x, z, turn: 0}) - 1;
          return;
        }
      }
    });
  }
  panel.querySelector('#level-add').onclick = () => placeItem({kind:panel.querySelector('#level-kind').value});
  const propPanel = panel.querySelector('#level-props');
  if (propPanel) propPanel.hidden = !props;
  if (props && propPanel) {
    const picker = panel.querySelector('#level-prop-picker');
    const add = panel.querySelector('#level-prop-add');
    const designs = props.list();
    picker.replaceChildren(...designs.map(design => new Option(design.name, design.id)));
    add.disabled = !designs.length;
    if (!designs.length) picker.add(new Option('Maak eerst een ontwerp met maximaal 80 onderdelen', ''));
    add.onclick = () => {
      if (items.filter(item => item.kind === 'prop').length >= props.max) return say('Maximaal ' + props.max + ' ontwerpen per level.');
      const asset = props.snapshot(picker.value);
      if (!asset) return say('Ontwerp niet beschikbaar.');
      placeItem({kind:'prop', asset, solid:panel.querySelector('#level-prop-solid').checked});
    };
  }
  actions.onclick = event => {
    const action = event.target.dataset.edit;
    if (!action || selected < 0) return;
    const item = items[selected];
    const vector = vectors[action];
    if (vector) {
      const next = {...item, x: item.x + vector[0], z: item.z + vector[1]};
      if (!valid(next, props, game)) return;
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
    ({items, limit, rules, eventRules} = history.pop());
    syncRules();
    syncEvents();
    selected = -1;
    save();
  };
  timer.onchange = () => {
    const next = Math.min(600, Math.max(0, Math.round(Number(timer.value) || 0)));
    if (next !== limit) edit(() => { limit = next; });
    timer.value = limit;
  };
  panel.querySelector('#level-load-template').onclick = () => edit(() => {
    if ((template.value === 'patrol' && !game) || (template.value === 'energy' && !extras)) return;
    if (template.value === 'patrol' || template.value === 'energy') {
      rules={...game.defaults,lives:3,avatar:'robot'};
      syncRules();
    }
    if (template.value === 'energy') {
      eventRules=[
        {event:'lastCoin',condition:'allCoins',action:'message',value:'Alle energiecellen gevonden. De uitgang is open!'},
        {event:'checkpoint',condition:'always',action:'time',value:10},
        {event:'finish',condition:'noHit',action:'score',value:250},
      ];
      syncEvents();
    }
    items = structuredClone(template.value === 'neon' ? neonLayout : templates[template.value]);
    limit = template.value === 'neon' ? 75 : template.value === 'challenge' ? 45 : template.value === 'energy' ? 60 : 0;
    selected = -1;
  });
  panel.querySelector('#level-save').onclick = () => {
    if (playing || isBusy()) return;
    const data = JSON.stringify(serialize(), null, 2);
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = neon ? 'neon-escape.studio.json' : 'gamelevel.studio.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  panel.querySelector('#level-open').onclick = () => projectFile.click();
  projectFile.onchange = async () => {
    const file = projectFile.files[0];
    projectFile.value = '';
    if (!file || playing || isBusy()) return;
    try {
      if (file.size > (props ? 800000 : 100000)) throw new Error('Levelbestand is te groot');
      const project = decode(JSON.parse(await file.text()), props, game, extras);
      if (disposed || playing || isBusy()) return;
      edit(() => {
        ({items, limit} = project);
        rules = project.rules ?? game?.defaults;
        eventRules = project.events ?? [];
        syncRules();
        syncEvents();
        selected = -1;
      });
    } catch (error) {
      if (!disposed) say('Openen mislukt: ' + error.message);
    }
  };
  const settingsPanel = panel.querySelector('#level-game-rules');
  const field = id => panel.querySelector('#level-rule-'+id);
  function syncRules() {
    if (!game || !settingsPanel) return;
    field('lives').value=rules.lives;
    field('speed').value=rules.speed;
    field('coins').checked=rules.requireCoins;
    const picker=field('avatar');
    picker.replaceChildren(new Option('Bal','ball'),new Option('Voorbeeldrobot','robot'));
    for (const design of props?.list() ?? []) picker.add(new Option(design.name,'custom:'+design.id));
    if(rules.avatar==='custom') picker.add(new Option(rules.asset.name+' (opgeslagen)','snapshot'));
    picker.value=rules.avatar==='custom'?'snapshot':rules.avatar;
  }
  if (settingsPanel) settingsPanel.hidden=!game;
  if (game && settingsPanel) {
    syncRules();
    field('apply').onclick=()=>{
      const value=field('avatar').value;
      const next={
        lives:field('lives').valueAsNumber,speed:field('speed').valueAsNumber,
        requireCoins:field('coins').checked,avatar:['ball','robot'].includes(value)?value:'custom',
      };
      if(next.avatar==='custom') next.asset=value==='snapshot'?rules.asset:props?.snapshot(value.slice(7));
      if(!game.valid(next,props)) return say('Controleer levens, snelheid en het gekozen ontwerp.');
      edit(()=>{rules=next;syncRules();});
    };
  }
  const eventPanel=panel.querySelector('#level-event-rules');
  const eventField=id=>panel.querySelector('#level-event-'+id);
  function syncEvents() {
    if(!extras || !eventPanel)return;
    const label=(field,value)=>Array.from(eventField(field).options).find(option=>option.value===value)?.textContent ?? value;
    eventField('list').replaceChildren(...eventRules.map((rule,index)=>new Option(
      label('when',rule.event)+' · '+label('do',rule.action),String(index))));
    eventField('remove').disabled=eventRules.length===0;
  }
  if(eventPanel)eventPanel.hidden=!extras;
  if(extras && eventPanel){
    syncEvents();
    eventField('add').onclick=()=>{
      const action=eventField('do').value;
      const value=eventField('value').value.trim();
      const rule={event:eventField('when').value,condition:eventField('if').value,action,
        value:action==='message'?value:action==='gate'?0:Number(value)};
      if(!extras.validateEvents([...eventRules,rule]))return say('Gebruik maximaal acht geldige regels. Tijd en score vragen een getal van 1 tot 999.');
      edit(()=>{eventRules=[...eventRules,rule];syncEvents();});
    };
    eventField('remove').onclick=()=>{
      const index=Number(eventField('list').value);
      edit(()=>{eventRules=eventRules.filter((_,i)=>i!==index);syncEvents();});
    };
    const share=panel.querySelector('#level-share');
    const shareUrl=panel.querySelector('#level-share-url');
    share.onclick=async()=>{
      if(playing || isBusy() || readonly)return;
      share.disabled=true;
      try{
        const token=await extras.encodeLevel(serialize());
        if(disposed)return;
        const url=new URL(location.pathname,location.origin);
        url.searchParams.set('project',neon?'neon':'level');
        url.searchParams.set('play','1');
        url.hash='level='+token;
        shareUrl.value=url.href;
        shareUrl.hidden=false;
        try {await navigator.clipboard.writeText(url.href);say('Speellink gekopieerd');}
        catch {shareUrl.select();say('Selecteer en kopieer de speellink.');}
      }catch(error){if(!disposed)say(error.message);}
      finally{if(!disposed)share.disabled=false;}
    };
  }
  const audioButton=panel.querySelector('#level-sound');
  if(audioButton){
    audioButton.hidden=!extras;
    audioButton.textContent='Geluid aan';
    audioButton.setAttribute('aria-pressed','true');
    audioButton.onclick=()=>{
      muted=!muted;
      audioButton.textContent=muted?'Geluid uit':'Geluid aan';
      audioButton.setAttribute('aria-pressed',String(!muted));
      if(!muted)extras?.beginGameAudio();
    };
  }
  if (pauseButton) pauseButton.onclick=()=>{
    if(!playing || finished) return;
    paused=!paused;
    pressed.clear();
    pauseButton.textContent=paused?'Hervat':'Pauze';
    report();
  };
  if (restartButton) restartButton.onclick=()=>{
    if(!playing || isBusy()) return;
    stop();
    start();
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
    if (paused) return;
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
  if(readonly){
    placement.hidden=true;
    playButton.textContent='Speel';
    if(startInfo){
      startInfo.hidden=false;
      startInfo.textContent=rules?.requireCoins===false?'Bereik de finish.':'Verzamel alle munten en bereik de finish.';
    }
  }
  redraw();
  return {
    tick,
    get playing() { return playing; },
    cleanup() {
      disposed = true;
      stop();
      panel.hidden = true;
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
      effects?.dispose();
      player.geometry.dispose();
      player.material.dispose();
    },
  };
}
