const peaks = [
  [178, 780, 146, 200, 104], [325, 845, 124, 120, 71],
  [1275, 867, 104, 100, 54], [1505, 810, 118, 110, 75],
  [1058, 177, 115, 64, 34], [1540, 340, 94, 30, 42],
];

function elevation(x, y, width, height) {
  const edge = Math.min(1, x / 75, (width - x) / 75, y / 75, (height - y) / 75);
  const relief = peaks.reduce((sum, [cx, cy, rx, ry, z]) => {
    const radius = Math.hypot((x - cx) / rx, (y - cy) / ry);
    return sum + z * Math.max(0, 1 - radius) ** 1.5;
  }, 0);
  return relief * edge * (0.86 + 0.14 * Math.sin(x / 8 + y / 12));
}

export function renderTerrain(image, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) return image;
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, `
      attribute vec3 terrain;
      uniform vec2 size;
      varying vec2 uv;
      varying float height;
      void main() {
        uv = terrain.xy / size;
        height = terrain.z;
        vec2 screen = terrain.xy + vec2(-0.15, -0.59) * terrain.z;
        gl_Position = vec4(screen.x / size.x * 2.0 - 1.0,
                           1.0 - screen.y / size.y * 2.0,
                           -terrain.z / 140.0, 1.0);
      }`],
    [gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D map;
      varying vec2 uv;
      varying float height;
      void main() {
        vec3 color = texture2D(map, uv).rgb;
        gl_FragColor = vec4(color * (1.0 + height / 680.0), 1.0);
      }`],
  ];
  for (const [kind, source] of sources) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return image;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return image;
  gl.useProgram(program);
  const columns = 130;
  const rows = 74;
  const vertices = [];
  const faces = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const x = width * col / columns;
      const y = height * row / rows;
      vertices.push(x, y, elevation(x, y, width, height));
      if (row === rows || col === columns) continue;
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      faces.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'terrain');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  gl.uniform2f(gl.getUniformLocation(program, 'size'), width, height);
  gl.enable(gl.DEPTH_TEST);
  gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
  return canvas;
}

export function drawTower(ctx, x, y, height, color) {
  const points = [[-10,-9],[11,-9],[17,-3],[17,9],[-10,9]];
  const face = (corners, fill) => {
    ctx.beginPath();
    for (const [px,py] of corners) ctx.lineTo(x + px, y + py);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const top = points.map(([px,py]) => [px - height * .15, py - height * .59]);
  face([points[4], points[3], top[3], top[4]], '#324953');
  face([points[2], points[3], top[3], top[2]], '#182f3a');
  face(top, color);
}
