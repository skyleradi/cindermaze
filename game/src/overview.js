// The plan view. The same maze seen from straight above: the walls read as corridors and the
// things that can hurt you are marked where they stand, so the shape of the run is legible in
// one look. The rings are drawn only while this view is on.
import { THREE } from './three-bridge.js';
import { CELL, cellCenter } from './maze.js';

function ring(radius, color, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.62, radius, 22),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.07;
  return mesh;
}

function disc(radius, color, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  return mesh;
}

/**
 * Marks every trap, every archer and the runner on the floor, plus the gate. `hazards` carries
 * `at` ({x,z}) and archers carry a group, so this stays true if the layout changes under it.
 */
export function buildOverviewMarks(maze, hazards, archers, exit) {
  const group = new THREE.Group();
  const marks = [];

  for (const h of hazards) {
    const m = ring(h.radius ? Math.min(0.85, Math.max(0.42, h.radius * 0.8)) : 0.5, 0xff3b1f, 0.72);
    m.position.x = h.at.x;
    m.position.z = h.at.z;
    group.add(m);
    marks.push(m);
  }

  // archers walk when they hunt, so their marks are kept paired with the body they follow
  const archerMarks = [];
  for (const a of archers) {
    const m = ring(0.52, 0xb766ff, 0.8);
    m.position.x = a.group.position.x;
    m.position.z = a.group.position.z;
    group.add(m);
    marks.push(m);
    archerMarks.push({ mark: m, archer: a });
  }

  const gate = disc(1.15, 0xffb055, 0.85);
  gate.position.x = exit.x;
  gate.position.z = exit.z;
  group.add(gate);

  // the runner: a gold ring that follows him, added once and moved each frame
  const me = ring(0.46, 0xffe9b0, 0.95);
  me.position.x = exit.x;
  me.position.z = exit.z;
  group.add(me);

  group.visible = false;

  // the route already walked, drawn as a flat ember road: a line is too thin to read at this
  // height, so the trail is a ribbon of triangles wide enough to follow in one look.
  const maxSeg = Math.max(8, maze.cols * maze.rows * 2);
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSeg * 18), 3));
  roadGeo.setDrawRange(0, 0);
  const road = new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({
    color: 0xffc861, transparent: true, opacity: 0.5, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  road.position.y = 0.1;
  road.frustumCulled = false;
  group.add(road);
  const HALF = 0.22;
  const setTrail = (points) => {
    const arr = roadGeo.attributes.position.array;
    let verts = 0;
    for (let i = 0; i + 1 < points.length && verts + 18 <= arr.length; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * HALF;
      const nz = (dx / len) * HALF;
      const quad = [
        a.x + nx, 0, a.z + nz, a.x - nx, 0, a.z - nz, b.x - nx, 0, b.z - nz,
        a.x + nx, 0, a.z + nz, b.x - nx, 0, b.z - nz, b.x + nx, 0, b.z + nz,
      ];
      for (const v of quad) arr[verts++] = v;
    }
    roadGeo.setDrawRange(0, verts / 3);
    roadGeo.attributes.position.needsUpdate = true;
    roadGeo.computeBoundingSphere();
  };

  // A true plan needs a flat projection: a perspective camera leans the tall walls over the
  // corridors behind them and the board stops reading as a board.
  const w = maze.cols * CELL;
  const d = maze.rows * CELL;
  const pad = 1.16;
  const aspect = window.innerWidth / window.innerHeight;
  const halfW = (w * pad) / 2;
  const halfH = (d * pad) / 2;
  const fit = Math.max(halfH, halfW / aspect);
  const camera = new THREE.OrthographicCamera(-fit * aspect, fit * aspect, fit, -fit, 0.1, 220);
  camera.position.set(0, 60, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  return {
    group, me, gate, camera, setTrail,
    /** Puts every archer's mark back under his feet; the run has to be readable while it moves. */
    sync() {
      for (const { mark, archer } of archerMarks) {
        mark.position.x = archer.group.position.x;
        mark.position.z = archer.group.position.z;
      }
    },
  };
}

/** Keeps the flat plan camera fitted to the window when it was built for another size. */
export function placeOverviewCamera(camera, maze) {
  if (!camera.isOrthographicCamera) return 0;
  const aspect = window.innerWidth / window.innerHeight;
  const halfW = (maze.cols * CELL * 1.16) / 2;
  const halfH = (maze.rows * CELL * 1.16) / 2;
  const fit = Math.max(halfH, halfW / aspect);
  camera.left = -fit * aspect;
  camera.right = fit * aspect;
  camera.top = fit;
  camera.bottom = -fit;
  camera.updateProjectionMatrix();
  return 60;
}

export function centerOf(maze) {
  return cellCenter(maze, maze.at(Math.floor(maze.cols / 2), Math.floor(maze.rows / 2)));
}
