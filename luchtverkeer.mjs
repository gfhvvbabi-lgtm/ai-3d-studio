import { drawTower, renderTerrain } from './luchtverkeer-terrein.mjs?v=3';

const canvas = document.querySelector('#map');
const ctx = canvas.getContext('2d');
const scoreLabel = document.querySelector('#score');
const menu = document.querySelector('#menu');
const message = document.querySelector('#message');
const start = document.querySelector('#start');
const status = document.querySelector('#status');
const { width, height } = canvas;
const map = new Image();
let terrain;
const runways = [
  [{ x: 218, y: 121 }, { x: 402, y: 227 }],
  [{ x: 1450, y: 70 }, { x: 1433, y: 301 }],
  [{ x: 556, y: 816 }, { x: 1152, y: 662 }],
];
const pads = [{ x: 215, y: 405 }, { x: 1339, y: 488 }];
const types = [
  { icon: 'plane', speed: 74, radius: 15, points: 100, color: '#b5ebff' },
  { icon: 'jet', speed: 108, radius: 23, points: 150, color: '#d8d2ff' },
  { icon: 'heli', speed: 59, radius: 18, points: 100, color: '#ffe9a1' },
];
let craft = [];
let drag;
let running = false;
let score = 0;
let landed = 0;
let nextSpawn = 0;
let elapsed = 0;
let peak = 0;
let lastFrame;
let crash;
let mission;
let nextMission;
let missionIndex;
let landingEffects = [];
let audio;
const runwayNames = ['Bosbaan', 'Kustbaan', 'Dalbaan'];
const taxiExits = [
  [{ x: 275, y: 195 }, { x: 308, y: 228 }],
  [{ x: 1388, y: 198 }, { x: 1346, y: 222 }],
  [{ x: 994, y: 756 }, { x: 977, y: 798 }],
];
const missionLabel = document.querySelector('#mission');
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const busy = (target, unit) => craft.some(other => other !== unit && other.target?.key === target.key);

function targets(unit, showUnavailable = false) {
  const options = unit.icon === 'heli'
    ? pads.map((pad, index) => ({ entry: pad, end: pad, key: 'H' + index }))
    : runways.flatMap(([a,b], index) => {
        if (unit.icon === 'jet' && index === 0) return [];
        const [exit, apron] = taxiExits[index];
        const ratio = ((exit.x - a.x) * (b.x - a.x) + (exit.y - a.y) * (b.y - a.y)) / distance(a, b) ** 2;
        const junction = { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
        const rollEnd = (entry, end) => distance(entry, junction) >= (unit.icon === 'jet' ? 110 : 63)
          ? junction : end;
        return [
          { entry: a, end: rollEnd(a,b), key: index, exit, apron },
          { entry: b, end: rollEnd(b,a), key: index, exit, apron },
        ];
      });
  return options.filter(target => showUnavailable || available(target, unit));
}

function available(target, unit) {
  if (busy(target, unit)) return false;
  if (mission?.kind === 'fog' && target.key === 1) return false;
  if (mission?.kind === 'wind' && target.key === 2 && target.entry === runways[2][1]) return false;
  return true;
}

function spawn() {
  const edge = Math.floor(Math.random() * 4);
  const fraction = 0.18 + Math.random() * 0.64;
  const x = edge < 2 ? (edge === 0 ? 20 : width - 20) : width * fraction;
  const y = edge >= 2 ? (edge === 2 ? 20 : height - 20) : height * fraction;
  if (craft.some(unit => distance(unit, { x, y }) < 135)) return false;
  const rescue = mission?.kind === 'rescue' && !mission.dispatched;
  const type = rescue ? types[2] : types[Math.floor(Math.random() * types.length)];
  if (rescue) mission.dispatched = true;
  const angle = Math.atan2(height / 2 - y, width / 2 - x);
  craft.push({ ...type, rescue, x, y, angle, heading: angle, altitude: 1, route: [], target: null });
  return true;
}

function advance(unit, time) {
  const first = unit.route[0];
  if (unit.target && first === unit.target.entry && unit.icon !== 'heli') {
    unit.altitude = Math.min(1, distance(unit, first) / 135);
  } else if (unit.target && first === unit.target.end && unit.icon === 'heli') {
    unit.altitude = Math.min(1, distance(unit, first) / 60);
  }
  let remaining = (unit.ground ? Math.max(34, unit.speed * .60) : unit.speed) * time;
  while (remaining > 0 && unit.route.length) {
    const next = unit.route[0];
    const length = distance(unit, next);
    if (length > 0.01) unit.angle = Math.atan2(next.y - unit.y, next.x - unit.x);
    const corner = unit.icon === 'jet' ? 25 : unit.icon === 'plane' ? 10 : 0;
    if (unit.route.length > 1 && next !== unit.target?.entry && !unit.ground && length < corner) {
      unit.route.shift();
      continue;
    }
    if (remaining < length) {
      unit.x += Math.cos(unit.angle) * remaining;
      unit.y += Math.sin(unit.angle) * remaining;
      return;
    }
    unit.x = next.x;
    unit.y = next.y;
    unit.route.shift();
    remaining -= length;
    if (unit.target && next === unit.target.entry && !unit.ground) {
      unit.ground = true;
      unit.altitude = 0;
      finishLanding(unit);
      return;
    }
  }
  if (unit.target) {
    unit.done = true;
    return;
  }
  if (drag?.unit === unit && drag.drawing) return;
  if (unit.holding) return;
  unit.x += Math.cos(unit.angle) * remaining;
  unit.y += Math.sin(unit.angle) * remaining;
  const margin = 30;
  if (unit.x < margin || unit.x > width - margin) {
    unit.angle = Math.atan2(Math.sin(unit.angle), unit.x < margin ? Math.abs(Math.cos(unit.angle)) : -Math.abs(Math.cos(unit.angle)));
  }
  if (unit.y < margin || unit.y > height - margin) {
    unit.angle = Math.atan2(unit.y < margin ? Math.abs(Math.sin(unit.angle)) : -Math.abs(Math.sin(unit.angle)), Math.cos(unit.angle));
  }
}

function updateScore() {
  scoreLabel.textContent = `Score ${score} · Landingen ${landed} · Reeks ${landed % 5}/5`;
}

function finishLanding(unit) {
  landed++;
  const streak = landed % 5 === 0 ? 250 : 0;
  const points = unit.points + streak + (unit.rescue ? 200 : 0);
  score += points;
  landingEffects.push({ x: unit.x, y: unit.y, points, heli: unit.icon === 'heli', start: elapsed });
  status.textContent = `Veilige landing · +${points} punten${streak ? ' · bonus voor 5 landingen' : ''}`;
  if (unit.rescue && mission?.kind === 'rescue') {
    mission = null;
    nextMission = elapsed + 24;
    missionLabel.textContent = 'Reddingsmissie geslaagd';
  }
  updateScore();
  navigator.vibrate?.(22);
  if (audio?.state !== 'running') return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  const when = audio.currentTime;
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(unit.icon === 'heli' ? 340 : 160, when);
  tone.frequency.exponentialRampToValueAtTime(90, when + .21);
  gain.gain.setValueAtTime(.055, when);
  gain.gain.exponentialRampToValueAtTime(.001, when + .23);
  tone.connect(gain).connect(audio.destination);
  tone.start(when);
  tone.stop(when + .24);
}

function updateMission() {
  if (mission && elapsed >= mission.end) {
    mission = null;
    missionLabel.textContent = 'Alle banen beschikbaar';
    nextMission = elapsed + 23;
  }
  if (!mission && elapsed >= nextMission) {
    const events = [
      ['rescue', 35, 'Reddingsmissie · Rode helikopter krijgt voorrang'],
      ['fog', 18, 'Mist · Kustbaan tijdelijk gesloten'],
      ['wind', 18, 'Zijwind · Dalbaan alleen vanaf linksonder'],
    ];
    const [kind, duration, label] = events[missionIndex++ % events.length];
    mission = { kind, end: elapsed + duration };
    missionLabel.textContent = label;
    if (kind === 'rescue') nextSpawn = elapsed;
  }
}

function step(dt) {
  elapsed += dt;
  updateMission();
  if (elapsed >= nextSpawn) nextSpawn = elapsed + (spawn() ? Math.max(2.2, 6 - elapsed / 25) : 0.6);
  for (const unit of craft) {
    unit.warning = false;
    advance(unit, dt);
    const turn = Math.atan2(Math.sin(unit.angle - unit.heading), Math.cos(unit.angle - unit.heading));
    unit.heading += turn * Math.min(1, dt * (unit.icon === 'jet' ? 5 : 10));
    unit.bank = Math.max(-1, Math.min(1, turn));
  }
  for (let i = 0; i < craft.length; i++) {
    for (let j = i + 1; j < craft.length; j++) {
      const a = craft[i];
      const b = craft[j];
      if (a.done || b.done) continue;
      const rx = b.x - a.x;
      const ry = b.y - a.y;
      const speed = unit => unit.holding ? 0 : unit.speed;
      const vx = Math.cos(b.angle) * speed(b) - Math.cos(a.angle) * speed(a);
      const vy = Math.sin(b.angle) * speed(b) - Math.sin(a.angle) * speed(a);
      const closest = Math.max(0, Math.min(1.35, -(rx * vx + ry * vy) / (vx * vx + vy * vy || 1)));
      if (Math.hypot(rx + vx * closest, ry + vy * closest) < a.radius + b.radius + 22) {
        a.warning = b.warning = true;
      }
      if (distance(a, b) >= (a.radius + b.radius) * 0.85) continue;
      crash = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      running = false;
      drag = null;
      peak = Math.max(peak, score);
      message.textContent = `Botsing! Score ${score} · Beste deze sessie ${peak}`;
      start.textContent = 'Opnieuw';
      menu.hidden = false;
      return;
    }
  }
  craft = craft.filter(unit => !unit.done);
  landingEffects = landingEffects.filter(effect => elapsed - effect.start < 1.4);
}

function line(unit, route) {
  if (!route.length) return;
  ctx.beginPath();
  ctx.moveTo(unit.x, unit.y);
  for (const p of route) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = unit.warning ? '#ff795e' : unit.color;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function symbol(unit, time) {
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.rotate(unit.heading);
  ctx.scale(unit.radius / 18, unit.radius / 18 * (1 - Math.abs(unit.bank || 0) * .32));
  ctx.shadowColor = '#101b22';
  ctx.shadowBlur = 7;
  const body = ctx.createLinearGradient(0, -16, 0, 16);
  body.addColorStop(0, '#fff');
  body.addColorStop(.42, unit.rescue ? '#ff7356' : unit.color);
  body.addColorStop(1, '#346173');
  ctx.fillStyle = body;
  ctx.strokeStyle = '#0c252f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (unit.icon === 'heli') {
    ctx.roundRect(-14, -7, 29, 14, 6);
    ctx.rect(-25, -2, 12, 4);
  } else {
    ctx.moveTo(24, 0);
    for (const [x,y] of [[15,-4],[4,-5],[-5,-19],[-11,-19],[-7,-5],[-18,-4],[-23,-10],[-26,-10],[-24,0],[-26,10],[-23,10],[-18,4],[-7,5],[-11,19],[-5,19],[4,5],[15,4]]) ctx.lineTo(x,y);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#294f60';
  ctx.beginPath();
  ctx.ellipse(unit.icon === 'heli' ? 8 : 13, 0, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (unit.icon === 'heli') {
    ctx.rotate(time / 55);
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-21, 0);
    ctx.lineTo(21, 0);
    ctx.moveTo(0, -21);
    ctx.lineTo(0, 21);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAirfields() {
  const palettes = ['#d9f4b4','#75ddff','#ffc475'];
  runways.forEach(([a,b], index) => {
    const length = distance(a,b);
    const nx = (b.y - a.y) / length * 18;
    const ny = (a.x - b.x) / length * 18;
    const closed = mission?.kind === 'fog' && index === 1;
    const occupied = craft.some(unit => unit.target?.key === index);
    ctx.fillStyle = closed ? '#f47770' : occupied ? '#fa8b49' : palettes[index];
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 7;
    for (let d = 0; d <= length; d += 24) {
      const x = a.x + (b.x - a.x) * d / length;
      const y = a.y + (b.y - a.y) * d / length;
      ctx.fillRect(x + nx - 1, y + ny - 1, 3, 3);
      ctx.fillRect(x - nx - 1, y - ny - 1, 3, 3);
    }
    ctx.shadowBlur = 0;
  });
  drawTower(ctx, 1374, 250, 30, '#86c1d3');
  drawTower(ctx, 1002, 855, 17, '#dbc9a6');
  if (mission?.kind === 'fog') {
    const fog = ctx.createRadialGradient(1432, 190, 18, 1432, 190, 242);
    fog.addColorStop(0, 'rgba(217,235,239,.58)');
    fog.addColorStop(1, 'rgba(217,235,239,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(1180, 0, 492, 440);
  }
  for (const effect of landingEffects) {
    const age = elapsed - effect.start;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
    ctx.strokeStyle = effect.heli ? '#c4f6ff' : '#f7e0b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, 13 + age * 45, 7 + age * 31, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (effect.heli && age > .18) {
      ctx.beginPath();
      ctx.ellipse(effect.x, effect.y, 7 + age * 35, 4 + age * 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = 'bold 26px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9ffda';
    ctx.shadowColor = '#101b22';
    ctx.shadowBlur = 6;
    ctx.fillText('+' + effect.points, effect.x, effect.y - 22 - age * 31);
    ctx.restore();
  }
}

function frame(time) {
  if (running) step(Math.min((time - (lastFrame ?? time)) / 1000, 0.04));
  lastFrame = time;
  ctx.drawImage(terrain, 0, 0, width, height);
  drawAirfields();
  if (drag) {
    for (const target of targets(drag.unit, true)) {
      const { entry } = target;
      ctx.beginPath();
      ctx.arc(entry.x, entry.y, 26, 0, Math.PI * 2);
      ctx.strokeStyle = available(target, drag.unit) ? drag.unit.color : '#ff7968';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  for (const unit of craft) {
    const altitude = unit.altitude ?? 1;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.filter = 'blur(3px) brightness(0)';
    ctx.translate(12 * altitude, 20 * altitude);
    symbol(unit, time);
    ctx.restore();
    line(unit, unit.route);
    symbol(unit, time);
    if (unit.warning || unit.rescue || unit.holding) {
      ctx.beginPath();
      ctx.arc(unit.x, unit.y, unit.radius + 9 + (unit.warning ? 3 * Math.sin(time / 95) : 0), 0, Math.PI * 2);
      ctx.strokeStyle = unit.warning || unit.rescue ? '#ff7356' : '#dafff3';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  if (crash) {
    ctx.beginPath();
    ctx.arc(crash.x, crash.y, 39, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff7060';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  requestAnimationFrame(frame);
}

function pointer(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(width, (event.clientX - rect.left) * width / rect.width)),
    y: Math.max(0, Math.min(height, (event.clientY - rect.top) * height / rect.height)),
  };
}

canvas.addEventListener('pointerdown', event => {
  if (!running || drag || event.button !== 0) return;
  const p = pointer(event);
  const hitRadius = Math.max(26, 20 * width / canvas.clientWidth);
  const unit = craft.filter(unit => !unit.ground)
    .reduce((closest, unit) => distance(p, unit) < (closest ? distance(p, closest) : hitRadius) ? unit : closest, null);
  if (!unit) return;
  drag = { unit, id: event.pointerId, last: p, drawing: false };
  canvas.setPointerCapture(event.pointerId);
});

function extendRoute(p) {
  if (!drag.drawing) {
    drag.unit.target = null;
    drag.unit.holding = false;
    drag.unit.altitude = 1;
    drag.unit.route = [];
    drag.drawing = true;
    status.textContent = 'Toestel volgt je lijn';
  }
  drag.unit.route.push(p);
  drag.last = p;
}

canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const p = pointer(event);
  if (distance(p, drag.last) >= 8) extendRoute(p);
});

canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  const { unit } = drag;
  const p = pointer(event);
  if (distance(p, drag.last) >= 8) extendRoute(p);
  const { drawing } = drag;
  drag = null;
  if (!drawing) {
    if (unit.icon === 'heli' && !unit.target) {
      unit.holding = !unit.holding;
      unit.route = [];
      status.textContent = unit.holding ? 'Helikopter hangt stil · tik opnieuw of teken een route' : 'Helikopter vliegt verder';
    }
    return;
  }
  const target = targets(unit).reduce((closest, target) =>
    distance(p, target.entry) < (closest ? distance(p, closest.entry) : 45) ? target : closest, null);
  unit.target = target;
  if (target) {
    while (unit.route.length && distance(unit.route.at(-1), target.entry) < 48) unit.route.pop();
    if (unit.icon !== 'heli') {
      const length = distance(target.entry, target.end);
      const approach = unit.icon === 'jet' ? 125 : 64;
      unit.route.push({
        x: target.entry.x - (target.end.x - target.entry.x) * approach / length,
        y: target.entry.y - (target.end.y - target.entry.y) * approach / length,
      });
    }
    unit.route.push(target.entry);
    if (target.exit) unit.route.push(target.end, target.exit, target.apron);
    status.textContent = target.exit ? `Landing ingepland · ${runwayNames[target.key]} bezet` : 'Landing ingepland · platform bezet';
  } else {
    if (distance(unit.route.at(-1) ?? unit, p) > 0.5) unit.route.push(p);
    const blocked = targets(unit, true).some(option => distance(p, option.entry) < 45 && !available(option, unit));
    status.textContent = blocked ? 'Landingspunt bezet of gesloten · kies een andere bestemming' : 'Koers gewijzigd';
  }
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => {
    if (drag?.id === event.pointerId) drag = null;
  });
}

start.addEventListener('click', () => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) {
    audio ??= new Audio();
    audio.resume().catch(() => {});
  }
  craft = [];
  drag = null;
  crash = null;
  mission = null;
  nextMission = 22;
  missionIndex = 0;
  landingEffects = [];
  missionLabel.textContent = 'Alle banen beschikbaar';
  score = landed = elapsed = nextSpawn = 0;
  updateScore();
  status.textContent = 'Begeleid de toestellen. Grote jets kunnen naar de kustbaan of de dalbaan.';
  menu.hidden = true;
  running = true;
});
map.onload = () => {
  terrain = renderTerrain(map, width, height);
  start.disabled = false;
  status.textContent = 'Vliegtuigen landen op een baan. Helikopters landen bij een H.';
  requestAnimationFrame(frame);
};
map.onerror = () => { status.textContent = 'De landschapskaart kon niet worden geladen.'; };
map.src = new URL('./luchtverkeer-kaart.jpg?v=2', import.meta.url).href;

