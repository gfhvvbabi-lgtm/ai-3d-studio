const canvas = document.querySelector('#map');
const ctx = canvas.getContext('2d');
const scoreLabel = document.querySelector('#score');
const menu = document.querySelector('#menu');
const message = document.querySelector('#message');
const start = document.querySelector('#start');
const status = document.querySelector('#status');
const { width, height } = canvas;
const map = new Image();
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
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function targets(unit) {
  return unit.icon === 'heli'
    ? pads.map(pad => ({ entry: pad, end: pad }))
    : runways.flatMap(([a,b], index) => {
        if (unit.icon === 'jet' && index === 0) return [];
        return [{ entry: a, end: b }, { entry: b, end: a }];
      });
}

function spawn() {
  const edge = Math.floor(Math.random() * 4);
  const fraction = 0.18 + Math.random() * 0.64;
  const x = edge < 2 ? (edge === 0 ? 20 : width - 20) : width * fraction;
  const y = edge >= 2 ? (edge === 2 ? 20 : height - 20) : height * fraction;
  if (craft.some(unit => distance(unit, { x, y }) < 135)) return false;
  const type = types[Math.floor(Math.random() * types.length)];
  craft.push({ ...type, x, y, angle: Math.atan2(height / 2 - y, width / 2 - x), route: [], target: null });
  return true;
}

function advance(unit, time) {
  let remaining = unit.speed * time;
  while (remaining > 0 && unit.route.length) {
    const next = unit.route[0];
    const length = distance(unit, next);
    if (length > 0.01) unit.angle = Math.atan2(next.y - unit.y, next.x - unit.x);
    if (remaining < length) {
      unit.x += Math.cos(unit.angle) * remaining;
      unit.y += Math.sin(unit.angle) * remaining;
      return;
    }
    unit.x = next.x;
    unit.y = next.y;
    unit.route.shift();
    remaining -= length;
  }
  if (unit.target) {
    unit.done = true;
    return;
  }
  if (drag?.unit === unit && drag.drawing) return;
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
  scoreLabel.textContent = `Score ${score} · Landingen ${landed}`;
}

function step(dt) {
  elapsed += dt;
  if (elapsed >= nextSpawn) nextSpawn = elapsed + (spawn() ? Math.max(2.2, 6 - elapsed / 25) : 0.6);
  for (const unit of craft) advance(unit, dt);
  for (let i = 0; i < craft.length; i++) {
    for (let j = i + 1; j < craft.length; j++) {
      const a = craft[i];
      const b = craft[j];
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
  for (const unit of craft.filter(unit => unit.done)) {
    score += unit.points;
    landed++;
    status.textContent = `Veilige landing · +${unit.points} punten`;
    if (drag?.unit === unit) drag = null;
    updateScore();
  }
  craft = craft.filter(unit => !unit.done);
}

function line(unit, route) {
  if (!route.length) return;
  ctx.beginPath();
  ctx.moveTo(unit.x, unit.y);
  for (const p of route) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = unit.color;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function symbol(unit, time) {
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.rotate(unit.angle);
  ctx.scale(unit.radius / 18, unit.radius / 18);
  ctx.shadowColor = '#101b22';
  ctx.shadowBlur = 7;
  ctx.fillStyle = unit.color;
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

function frame(time) {
  if (running) step(Math.min((time - (lastFrame ?? time)) / 1000, 0.04));
  lastFrame = time;
  ctx.drawImage(map, 0, 0, width, height);
  if (drag) {
    for (const {entry} of targets(drag.unit)) {
      ctx.beginPath();
      ctx.arc(entry.x, entry.y, 26, 0, Math.PI * 2);
      ctx.strokeStyle = drag.unit.color;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  for (const unit of craft) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.filter = 'blur(3px) brightness(0)';
    ctx.translate(12, 17);
    symbol(unit, time);
    ctx.restore();
    line(unit, unit.route);
    symbol(unit, time);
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
  const unit = craft.filter(unit => !unit.target || unit.route.length > 1)
    .reduce((closest, unit) => distance(p, unit) < (closest ? distance(p, closest) : hitRadius) ? unit : closest, null);
  if (!unit) return;
  drag = { unit, id: event.pointerId, last: p, drawing: false };
  canvas.setPointerCapture(event.pointerId);
});

function extendRoute(p) {
  if (!drag.drawing) {
    drag.unit.target = null;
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
  if (!drawing) return;
  const target = targets(unit).reduce((closest, target) =>
    distance(p, target.entry) < (closest ? distance(p, closest.entry) : 45) ? target : closest, null);
  unit.target = target;
  if (target) {
    while (unit.route.length && distance(unit.route.at(-1), target.entry) < 48) unit.route.pop();
    if (unit.icon !== 'heli') {
      const length = distance(target.entry, target.end);
      unit.route.push({
        x: target.entry.x - (target.end.x - target.entry.x) * 50 / length,
        y: target.entry.y - (target.end.y - target.entry.y) * 50 / length,
      });
    }
    unit.route.push(target.entry, target.end);
    status.textContent = 'Landing ingepland';
  } else {
    if (distance(unit.route.at(-1) ?? unit, p) > 0.5) unit.route.push(p);
    status.textContent = 'Koers gewijzigd';
  }
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => {
    if (drag?.id === event.pointerId) drag = null;
  });
}

start.addEventListener('click', () => {
  craft = [];
  drag = null;
  crash = null;
  score = landed = elapsed = nextSpawn = 0;
  updateScore();
  status.textContent = 'Begeleid de toestellen. Grote jets kunnen naar de kustbaan of de dalbaan.';
  menu.hidden = true;
  running = true;
});
map.onload = () => {
  start.disabled = false;
  status.textContent = 'Vliegtuigen landen op een baan. Helikopters landen bij een H.';
  requestAnimationFrame(frame);
};
map.onerror = () => { status.textContent = 'De landschapskaart kon niet worden geladen.'; };
map.src = new URL('./luchtverkeer-kaart.jpg?v=2', import.meta.url).href;
