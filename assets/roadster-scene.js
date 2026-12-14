import * as T from './vendor/three.module.js';
import { angles, proportions, shellMesh } from './roadster-geometry.js';

function material(color, metalness = .18, roughness = .36) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}

function buildRoadster() {
  const group = new T.Group();
  const paint = material(0xca2318, .48, .26);
  const trim = material(0x111116);
  const cabin = material(0x26232a);
  const alloy = material(0xadb0b4, .72, .28);
  const rubber = material(0x131315, .06, .87);
  const lamp = material(0xf8f1e4);
  const rear = material(0xff4c2b, .15, .25);

  function place(geometry, surface, x, y, z, parent = group) {
    const mesh = new T.Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function box(surface, x, y, z, w, h, depth, parent) {
    return place(new T.BoxGeometry(w, h, depth), surface, x, y, z, parent);
  }

  function capsule(surface, x, y, z, rx, ry, rz) {
    const mesh = place(new T.SphereGeometry(1, 24, 12), surface, x, y, z);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }

  const geometry = new T.BufferGeometry();
  const { positions, indices } = shellMesh();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  place(geometry, paint, 0, 0, 0);
  capsule(paint, 2.11, .52, 0, .18, .20, .72);
  capsule(paint, -2.12, .54, 0, .12, .19, .77);
  capsule(trim, 2.21, .42, 0, .09, .10, .53);
  box(trim, -.12, .86, 0, 1.34, .026, 1.21);

  for (const side of [-1, 1]) {
    capsule(lamp, 1.98, .64, side * .53, .24, .056, .19).rotation.y = side * -.22;
    capsule(rear, -2.12, .68, side * .57, .095, .046, .21);
    capsule(paint, .35, 1.01, side * .88, .137, .053, .106);
    capsule(cabin, -.46, .95, side * .29, .23, .16, .23);
    capsule(cabin, -.62, 1.11, side * .29, .13, .24, .19);
    const hoop = place(new T.TorusGeometry(.15, .021, 8, 22, Math.PI), alloy, -.77, 1.09, side * .29);
    hoop.rotation.y = Math.PI / 2;
    capsule(alloy, -2.16, .33, side * .64, .16, .035, .047);
  }

  const windshield = new T.Group();
  group.add(windshield);
  windshield.position.set(.48, 1.038, 0);
  windshield.rotation.z = .43;
  const glass = new T.MeshStandardMaterial({
    color: 0x9eaebc,
    transparent: true,
    opacity: .59,
    roughness: .22,
    side: T.DoubleSide,
  });
  box(glass, 0, 0, 0, .025, .41, 1.22, windshield);
  for (const side of [-1, 1]) {
    box(trim, 0, side * .208, 0, .045, .021, 1.27, windshield);
    box(trim, 0, 0, side * .62, .047, .43, .023, windshield);
  }

  for (const x of [-proportions.wheels, proportions.wheels]) {
    for (const sign of [-1, 1]) {
      const z = sign * proportions.track;
      const tire = place(new T.CylinderGeometry(proportions.tire, proportions.tire, .245, 48), rubber, x, .39, z);
      tire.rotation.x = Math.PI / 2;
      const face = place(new T.TorusGeometry(.27, .023, 12, 40), alloy, x, .39, z + sign * .129);
      const hub = place(new T.SphereGeometry(.071, 16, 8), alloy, x, .39, face.position.z);
      hub.scale.z = .33;
      for (let i = 0; i < 5; i += 1) {
        const a = i * Math.PI * .4;
        const spoke = box(alloy, x + Math.cos(a) * .157, .39 + Math.sin(a) * .157, face.position.z, .22, .038, .025);
        spoke.rotation.z = a;
      }
    }
  }
  return group;
}

export function mountRoadster(view, canvas, context, onLost) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  const world = new T.Scene();
  const car = buildRoadster();
  world.add(car);
  world.add(new T.HemisphereLight(0xf5e8e0, 0x40495f, 1.65));
  const key = new T.DirectionalLight(0xfff5e8, 2.2);
  key.position.set(2, 4, 2);
  const edge = new T.DirectionalLight(0xd8e4ff, 1.65);
  edge.position.set(-2, 2, -3);
  world.add(key, edge);
  const camera = new T.OrthographicCamera(-3, 3, 1.5, -1.5, .1, 50);
  let angle = angles.front;
  let target = angle;
  let pointer = 0;
  let frame = 0;
  let disposed = false;

  function draw() {
    frame = 0;
    const destination = target + pointer;
    angle += (destination - angle) * .18;
    camera.position.set(Math.sin(angle) * 6, 2.65, Math.cos(angle) * 6);
    camera.lookAt(0, .62, 0);
    renderer.render(world, camera);
    if (Math.abs(destination - angle) > .001) queue();
  }

  function queue() {
    if (!disposed && !frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = view;
    if (width < 1 || height < 1) return;
    const aspect = width / height;
    const span = Math.max(2.55, aspect * 1.42);
    camera.left = -span;
    camera.right = span;
    camera.top = span / aspect;
    camera.bottom = -span / aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    queue();
  }

  function lost(event) {
    event.preventDefault();
    onLost();
  }

  canvas.addEventListener('webglcontextlost', lost);
  view.append(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  resize();

  return {
    aim(key) {
      target = angles[key];
      pointer = 0;
      queue();
    },
    offset(amount) {
      pointer = amount * .58;
      queue();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      const materials = new Set();
      car.traverse(node => {
        node.geometry?.dispose();
        if (node.material) materials.add(node.material);
      });
      materials.forEach(surface => surface.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
