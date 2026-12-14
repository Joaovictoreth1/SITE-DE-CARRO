export const proportions = Object.freeze({
  wheels: 1.43,
  track: .76,
  tire: .39,
  sill: .38,
});

export const angles = Object.freeze({
  front: .52,
  profile: .02,
  rear: -.58,
});

export function cameraPosition(angle) {
  return [Math.sin(angle) * 6, 2.65, Math.cos(angle) * 6];
}

export function bodySections() {
  return [
    [-2.21, .65, .53, .30],
    [-2.12, .84, .69, .27],
    [-1.66, .91, .83, .26],
    [-1.21, .90, .83, .30],
    [-.71, .85, .79, .33],
    [.17, .82, .86, .33],
    [.72, .85, .79, .30],
    [1.34, .89, .74, .26],
    [1.92, .85, .67, .26],
    [2.20, .67, .55, .30],
  ];
}

export function shellMesh(sections = bodySections()) {
  const positions = [];
  const indices = [];
  const archAt = x => {
    const run = Math.min(Math.abs(x - proportions.wheels), Math.abs(x + proportions.wheels));
    const radius = proportions.tire + .09;
    return run < radius ? proportions.tire + Math.sqrt(radius ** 2 - run ** 2) : 0;
  };
  const segments = 20;
  const rows = sections.flatMap((row, i) => {
    const next = sections[i + 1];
    if (!next) return [row];
    return [0, .25, .5, .75].map(t => row.map((value, j) => value + (next[j] - value) * t));
  });
  for (const [x, width, high, sill] of rows) {
    for (let j = 0; j <= segments; j += 1) {
      const theta = j / segments * Math.PI * 2;
      const z = Math.cos(theta) * width;
      const wave = Math.sin(theta);
      const shoulder = high - .11;
      const lower = Math.max(sill, archAt(x) * Math.abs(z / width) ** 4);
      const y = wave >= 0 ? shoulder + (high - shoulder) * wave : shoulder + (lower - shoulder) * -wave;
      positions.push(x, y, z);
    }
  }
  const stride = segments + 1;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, indices };
}
