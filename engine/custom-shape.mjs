import {ExtrudeGeometry, Shape} from 'three';

export const outlineExtent = 4;
const epsilon = 1e-8;

function cross(a,b,c) {
  return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
}

function contains(a,b,c) {
  return c.every((value, i) => value >= Math.min(a[i],b[i])-epsilon &&
    value <= Math.max(a[i],b[i])+epsilon);
}

function intersects(a,b,c,d) {
  const values = [cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)];
  if (Math.abs(values[0]) < epsilon && contains(a,b,c) ||
      Math.abs(values[1]) < epsilon && contains(a,b,d) ||
      Math.abs(values[2]) < epsilon && contains(c,d,a) ||
      Math.abs(values[3]) < epsilon && contains(c,d,b)) return true;
  const opposite = (left,right) => left > epsilon && right < -epsilon || left < -epsilon && right > epsilon;
  return opposite(values[0],values[1]) && opposite(values[2],values[3]);
}

export function validOutline(points, depth) {
  if (!Number.isFinite(depth) || depth < 0.05 || depth > 4 ||
      !Array.isArray(points) || points.length < 3 || points.length > 32 ||
      !points.every(point => Array.isArray(point) && point.length === 2 &&
        point.every(value => Number.isFinite(value) && Math.abs(value) <= outlineExtent))) return false;
  let area = 0;
  for (let i=0; i<points.length; i++) {
    const a=points[i], b=points[(i+1)%points.length], c=points[(i+2)%points.length];
    if (Math.abs(a[0]-b[0]) < epsilon && Math.abs(a[1]-b[1]) < epsilon) return false;
    if (Math.abs(cross(a,b,c)) < epsilon && (b[0]-a[0])*(c[0]-b[0]) + (b[1]-a[1])*(c[1]-b[1]) < 0) return false;
    area += a[0]*b[1]-a[1]*b[0];
    for (let j=i+2; j<points.length; j++) {
      if (i===0 && j===points.length-1) continue;
      if (intersects(a,b,points[j],points[(j+1)%points.length])) return false;
    }
  }
  return Math.abs(area) > epsilon;
}

export function outlineGeometry(points, depth) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return new ExtrudeGeometry(shape, {depth, bevelEnabled:false}).translate(0,0,-depth/2);
}

export function bindOutline({get, say, create, update}) {
  const canvas = get('outline');
  const context = canvas.getContext?.('2d');
  if (!context) return {select() {}, reset() {}};
  const width = canvas.width, height = canvas.height;
  let points = [], editing = null, selection = null, moving = -1;
  const toCanvas = ([x,y]) => [(x/8+0.5)*width, (0.5-y/8)*height];
  function draw() {
    context.fillStyle = '#172538';
    context.fillRect(0,0,width,height);
    context.strokeStyle = '#38506c';
    context.beginPath();
    for (let n=0; n<=16; n++) {
      const x=n*width/16, y=n*height/16;
      context.moveTo(x,0);context.lineTo(x,height);
      context.moveTo(0,y);context.lineTo(width,y);
    }
    context.stroke();
    if (!points.length) return;
    context.beginPath();
    context.moveTo(...toCanvas(points[0]));
    for (const point of points.slice(1)) context.lineTo(...toCanvas(point));
    if (points.length > 2) {
      context.closePath();
      context.fillStyle = '#255d79';
      context.fill();
    }
    context.strokeStyle = '#8ed6ff';
    context.lineWidth = 2;
    context.stroke();
    context.lineWidth = 1;
    for (const [index, point] of points.entries()) {
      const [x,y]=toCanvas(point);
      context.fillStyle=index === moving ? '#ffd48e' : '#c2ebff';
      context.fillRect(x-3,y-3,6,6);
    }
  }
  canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect();
    const snap = value => Math.max(-4, Math.min(4, Math.round(value*4)/4));
    const point = [snap((event.clientX-rect.left)/rect.width*8-4), snap(4-(event.clientY-rect.top)/rect.height*8)];
    const duplicate = points.findIndex(([x,y])=>x===point[0] && y===point[1]);
    if (get('outline-move').checked) {
      if (moving < 0) {
        if (duplicate < 0) return say('Tik eerst op een bestaand hoekpunt.');
        moving = duplicate;
        say('Tik op de nieuwe plaats voor dit punt.');
      } else {
        if (duplicate >= 0 && duplicate !== moving) return;
        points[moving] = point;
        moving = -1;
      }
    } else {
      if (duplicate >= 0) return;
      if (points.length >= 32) return say('Maximaal 32 punten per omtrek.');
      points.push(point);
    }
    draw();
  };
  get('outline-move').onchange = () => { moving = -1; draw(); };
  get('outline-back').onclick = () => { points.pop(); moving = -1; draw(); };
  function reset() {
    points = [];
    moving = -1;
    get('outline-move').checked = false;
    editing = null;
    get('outline-create').textContent = 'Maak 3D-object';
    draw();
  }
  get('outline-clear').onclick = reset;
  get('outline-load').onclick = () => {
    if (selection?.shape !== 'custom') return;
    editing = selection;
    moving = -1;
    points = structuredClone(selection.outline);
    get('outline-depth').value = selection.depth;
    get('outline-create').textContent = 'Werk 3D-vorm bij';
    draw();
  };
  get('outline-create').onclick = () => {
    const depth = get('outline-depth').valueAsNumber;
    if (!validOutline(points,depth)) return say('Gebruik 3 tot 32 punten zonder kruisende lijnen, en een dikte van 0,05 tot 4.');
    const outline = structuredClone(points);
    if (editing ? update(editing, outline, depth) : create(outline, depth)) reset();
  };
  draw();
  return {
    reset,
    select(object) {
      selection = object;
      get('outline-load').disabled = object?.shape !== 'custom';
      if (editing && editing !== object) reset();
    },
  };
}
