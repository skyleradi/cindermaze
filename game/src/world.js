// The stone: floor, walls, torches and the Ember Gate at the far corner. Everything is
// built from the maze grid, so a new seed gives a new place with no new assets: the
// floor is one painted canvas texture, the walls are one instanced box, and the gate is
// an arch with a light behind it that you can see over the walls from the first step.
import { THREE } from './three-bridge.js';
import { CELL } from './maze.js';

const WALL_H = 2.9;
const WALL_T = 0.36;

function wallTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#15100f';
  g.fillRect(0, 0, size, size);
  // three courses of rough block, each block lit on top and shadowed below
  const rows = 4;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 ? -h : 0;
    for (let x = -h; x < size + h; x += h * 2) {
      const v = 24 + Math.random() * 12;
      g.fillStyle = `rgb(${v + 6},${v},${v - 4})`;
      g.fillRect(x + offset + 3, r * h + 3, h * 2 - 6, h - 6);
      g.fillStyle = 'rgba(255,200,150,.10)';
      g.fillRect(x + offset + 3, r * h + 3, h * 2 - 6, 4);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(x + offset + 3, r * h + h - 9, h * 2 - 6, 6);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    g.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 210 : 0},${v > .5 ? 160 : 0},${Math.random() * 0.05})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function stoneTexture(renderer) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#221c1e';
  g.fillRect(0, 0, size, size);
  // flagstones with a lit top edge, so the floor reads as laid blocks, not a plane
  const n = 4;
  const s = size / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 9 + Math.random() * 7;
      g.fillStyle = `rgb(${v + 12},${v + 6},${v + 2})`;
      g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      g.fillStyle = 'rgba(255,190,130,.07)';
      g.fillRect(x * s + 3, y * s + 3, s - 6, 3);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(x * s + 3, y * s + s - 9, s - 6, 6);
    }
  }
  // grain
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    g.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${180},${120},${Math.random() * 0.05})`;
    g.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function flameSprite(scale, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 40, 2, 32, 32, 30);
  grad.addColorStop(0, color);
  grad.addColorStop(0.45, 'rgba(255,120,40,.55)');
  grad.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(32, 2);
  g.quadraticCurveTo(58, 34, 32, 62);
  g.quadraticCurveTo(6, 34, 32, 2);
  g.fill();
  const mat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale * 1.5, 1);
  return sprite;
}

export function buildWorld(maze, stage) {
  const group = new THREE.Group();
  const width = maze.cols * CELL;
  const depth = maze.rows * CELL;

  // floor
  const tex = stoneTexture(stage.renderer);
  tex.repeat.set(maze.cols * 0.5, maze.rows * 0.5);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.06 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // walls: one instanced box, a segment per standing side
  const segments = [];
  const halfW = (maze.cols * CELL) / 2;
  const halfD = (maze.rows * CELL) / 2;
  const wallX = (c) => -halfW + c * CELL;
  const wallZ = (r) => -halfD + r * CELL;

  for (const cell of maze.cells) {
    if (cell.n) segments.push([wallX(cell.c) + CELL / 2, wallZ(cell.r), CELL, 'x']);
    if (cell.w) segments.push([wallX(cell.c), wallZ(cell.r) + CELL / 2, CELL, 'z']);
    if (cell.r === maze.rows - 1 && cell.s) segments.push([wallX(cell.c) + CELL / 2, wallZ(cell.r + 1), CELL, 'x']);
    if (cell.c === maze.cols - 1 && cell.e) segments.push([wallX(cell.c + 1), wallZ(cell.r) + CELL / 2, CELL, 'z']);
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTexture(), color: 0x7d6c62, roughness: 0.95, metalness: 0.04,
  });
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, WALL_H, WALL_T),
    wallMat,
    segments.length,
  );
  walls.castShadow = true;
  walls.receiveShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  segments.forEach(([x, z, len, axis], i) => {
    const rot = axis === 'x' ? 0 : Math.PI / 2;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    s.set(len, 1, 1);
    p.set(x, WALL_H / 2, z);
    m.compose(p, q, s);
    walls.setMatrixAt(i, m);
  });
  walls.instanceMatrix.needsUpdate = true;
  group.add(walls);

  // torch brackets on a scattering of wall faces, with a real flame sprite
  const flames = [];
  for (const cell of maze.cells) {
    if ((cell.c * 7 + cell.r * 13) % 11 !== 0) continue;
    const cx = (cell.c - (maze.cols - 1) / 2) * CELL;
    const cz = (cell.r - (maze.rows - 1) / 2) * CELL;
    const side = cell.n ? -1 : 1;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.7, metalness: 0.5 }),
    );
    post.position.set(cx + 0.7, 1.85, cz + side * (CELL / 2 - 0.22));
    post.rotation.x = side * 0.5;
    group.add(post);
    const flame = flameSprite(0.62, '#ffd08a');
    flame.position.copy(post.position);
    flame.position.y += 0.3;
    group.add(flame);
    flames.push(flame);
  }

  // the Ember Gate: an arch the light comes through, visible over the walls
  const ex = (maze.exit.c - (maze.cols - 1) / 2) * CELL;
  const ez = (maze.exit.r - (maze.rows - 1) / 2) * CELL;
  const gate = new THREE.Group();
  gate.position.set(ex, 0, ez);
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x3a2a22, roughness: 0.7, metalness: 0.35,
  });
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 2.5, 10), gateMat);
    pillar.position.set(side * 0.86, 1.25, 0);
    pillar.castShadow = true;
    gate.add(pillar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), gateMat);
    cap.position.set(side * 0.86, 2.55, 0);
    gate.add(cap);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.34), gateMat);
  lintel.position.y = 2.42;
  gate.add(lintel);

  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.3),
    new THREE.MeshBasicMaterial({
      color: 0xff9a40, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  portal.position.y = 1.2;
  gate.add(portal);

  // the beam: a tall soft column, so the way out is marked from anywhere you can see over
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.9, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffa64d, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  beam.position.y = 11;
  gate.add(beam);

  const gateLight = new THREE.PointLight(0xffa04a, 16, 16, 2);
  gateLight.position.set(0, 1.7, 0);
  gate.add(gateLight);
  group.add(gate);

  // the entrance: a cold blue sigil, so the two ends never read alike
  const sx = (0 - (maze.cols - 1) / 2) * CELL;
  const sz = (0 - (maze.rows - 1) / 2) * CELL;
  const entryRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0x7fb6ff, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  entryRing.rotation.x = -Math.PI / 2;
  entryRing.position.set(sx, 0.03, sz);
  group.add(entryRing);

  return { group, flames, portal, gateLight, beam, exit: { x: ex, z: ez } };
}
