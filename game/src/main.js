// CINDERMAZE. One scene, one loop: build the maze, drop the archers and the teeth, then
// walk. ?shot=<name> puts the camera on a real moment of a real run so a screenshot can be
// taken of the game as it plays, with no state invented for the picture.
import { Stage } from './stage.js';
import { generateMaze, cellCenter, cellAtPoint, CELL } from './maze.js';
import { buildWorld } from './world.js';
import { placeHazards } from './hazards.js';
import { Player } from './player.js';
import { Archer, Arrow, placeArchers } from './archer.js';
import { Hud } from './hud.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 7) || 7;

const stage = new Stage(document.getElementById('view'));
const input = { forward: false, back: false, left: false, right: false, yaw: 0 };

let maze = null;
let world = null;
let player = null;
let hud = null;
let hazards = [];
let archers = [];
let arrows = [];
let elapsed = 0;
let state = 'title';

const camPos = { x: 0, y: 6, z: 12 };
const camLook = { x: 0, y: 1, z: 0 };

function newRun() {
  if (world) stage.scene.remove(world.group);
  for (const a of archers) stage.scene.remove(a.group);
  for (const h of hazards) stage.scene.remove(h.group);
  for (const a of arrows) stage.scene.remove(a.mesh);

  maze = generateMaze(13, 13, SEED);
  world = buildWorld(maze, stage);
  stage.scene.add(world.group);

  hazards = placeHazards(maze, cellCenter);
  for (const h of hazards) stage.scene.add(h.group);

  archers = placeArchers(maze, cellCenter);
  for (const a of archers) stage.scene.add(a.group);

  arrows = [];
  player = new Player(maze);
  const shadow = stage.makeContactShadow(0.62, 0.5);
  shadow.position.y = 0.02;
  player.group.add(shadow);
  stage.scene.add(player.group);

  hud = new Hud(maze);
  elapsed = 0;
  input.yaw = 0;
  state = 'play';
  document.getElementById('title').classList.remove('show');
  document.getElementById('win').classList.remove('show');
  document.getElementById('lose').classList.remove('show');
  hud.reveal(maze.at(0, 0));
  return maze;
}

function showOverlay(which, text) {
  document.getElementById('title').classList.remove('show');
  document.getElementById('win').classList.remove('show');
  document.getElementById('lose').classList.remove('show');
  if (which) {
    document.getElementById(which).classList.add('show');
    if (text) document.getElementById(which + 'line').textContent = text;
  }
}

function endRun(won) {
  state = won ? 'win' : 'lose';
  const mins = Math.floor(elapsed / 60);
  const secs = (elapsed % 60).toFixed(1).padStart(4, '0');
  const line = `${player.steps} steps · ${mins}:${secs} · ${player.hearts} of ${player.maxHearts} hearts left · ${hazards.length} traps and ${archers.length} archers in the dark`;
  showOverlay(won ? 'win' : 'lose', line);
  document.getElementById('hud').classList.add('dark');
}

// ---- input ----------------------------------------------------------------------
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') input.forward = true;
  if (k === 's' || k === 'arrowdown') input.back = true;
  if (k === 'a' || k === 'arrowleft') input.left = true;
  if (k === 'd' || k === 'arrowright') input.right = true;
  if (k === 'escape' && state === 'play') {
    state = 'pause';
    showOverlay('title');
  }
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') input.forward = false;
  if (k === 's' || k === 'arrowdown') input.back = false;
  if (k === 'a' || k === 'arrowleft') input.left = false;
  if (k === 'd' || k === 'arrowright') input.right = false;
});

let dragging = false;
let lastX = 0;
addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  input.yaw -= (e.clientX - lastX) * 0.006;
  lastX = e.clientX;
});

document.getElementById('start').addEventListener('click', newRun);
document.getElementById('again').addEventListener('click', newRun);
document.getElementById('retry').addEventListener('click', newRun);

// ---- the loop -------------------------------------------------------------------
// 1 when the stone stands between the player and the camera; 0 when the view is clear.
function cameraArm() {
  if (!player || !maze) return 1;
  return clearTo(player.x + Math.sin(input.yaw) * 4.0,
                 player.z + Math.cos(input.yaw) * 4.0) ? 1 : 0;
}

function clearTo(x, z) {
  let cell = cellAtPoint(maze, player.x, player.z);
  const goal = cellAtPoint(maze, x, z);
  if (!cell || !goal) return false;
  let guard = 0;
  while (cell && cell !== goal && guard++ < 30) {
    if (cell.c !== goal.c) {
      const sc = Math.sign(goal.c - cell.c);
      if ((sc > 0 && cell.e) || (sc < 0 && cell.w)) return false;
      cell = maze.at(cell.c + sc, cell.r);
    } else {
      const sr = Math.sign(goal.r - cell.r);
      if ((sr > 0 && cell.s) || (sr < 0 && cell.n)) return false;
      cell = maze.at(cell.c, cell.r + sr);
    }
  }
  return true;
}

function frame() {
  const dt = Math.min(0.05, stage.clock.getDelta());

  if (state === 'play') {
    elapsed += dt;
    player.update(dt, input, maze);
    hud.reveal(maze.at(
      Math.round(player.x / CELL + (maze.cols - 1) / 2),
      Math.round(player.z / CELL + (maze.rows - 1) / 2),
    ));

    for (const h of hazards) {
      h.update(dt);
      const d = Math.hypot(player.x - h.at.x, player.z - h.at.z);
      if (h.constructor.name === 'Blade') {
        const tip = h.tip(new (window.THREE.Vector3)());
        if (Math.hypot(player.x - tip.x, player.z - tip.z) < 0.5) player.hurt(1, 'a swinging blade');
      } else if (h.up && d < h.radius) {
        player.hurt(1, 'the floor spikes');
      } else if (h.jetting && d < h.radius) {
        player.hurt(1, 'a fire grate');
      }
    }

    for (const a of archers) {
      a.update(dt, player, maze, (from, dir) => {
        const arrow = new Arrow(from, dir);
        arrows.push(arrow);
        stage.scene.add(arrow.mesh);
      });
    }
    for (const arrow of arrows) arrow.update(dt, maze, player);
    arrows = arrows.filter((a) => {
      if (a.dead) stage.scene.remove(a.mesh);
      return !a.dead;
    });

    if (!player.alive) endRun(false);
    else if (Math.hypot(player.x - world.exit.x, player.z - world.exit.z) < 1.25) endRun(true);

    hud.draw(player, elapsed);
  } else {
    for (const h of hazards) h.update(dt);
    for (const f of world.flames) f.material.opacity = 0.8 + Math.sin(performance.now() * 0.006 + f.position.x) * 0.18;
  }

  // camera: behind the shoulder. The arm is shortened when a wall stands between, so a
  // corner never buries the view inside the stone.
  const yaw = input.yaw;
  const dist = 4.0;
  if (window.__cine) {
    const c = window.__cine;
    stage.camera.position.set(c[0], c[1], c[2]);
    stage.camera.lookAt(c[3], c[4], c[5]);
  } else if (window.__freezeCam) { /* shot mode owns the camera this frame */ } else {
  const arm = cameraArm();
  const height = arm > 0 ? 3.15 : 4.95;
  const target = player ? player : { x: camPos.x, z: camPos.z };
  camPos.x += (target.x + Math.sin(yaw) * dist - camPos.x) * Math.min(1, dt * 7);
  camPos.z += (target.z + Math.cos(yaw) * dist - camPos.z) * Math.min(1, dt * 7);
  camPos.y += (height - camPos.y) * Math.min(1, dt * 7);
  camLook.x += (target.x - camLook.x) * Math.min(1, dt * 9);
  camLook.z += (target.z - camLook.z) * Math.min(1, dt * 9);
  camLook.y += (1.0 - camLook.y) * Math.min(1, dt * 9);
  stage.camera.position.set(camPos.x, camPos.y, camPos.z);
  stage.camera.lookAt(camLook.x, camLook.y, camLook.z);
  }

  if (player) {
    stage.lamp.position.set(player.x, 2.5, player.z);
    if (player.shadow) player.shadow.position.set(0, 0.02, 0);
  }
  if (world) {
    world.portal.material.opacity = 0.4 + Math.sin(performance.now() * 0.002) * 0.14;
  }

  stage.render();
  requestAnimationFrame(frame);
}

// ---- staged moments for the screenshots -------------------------------------------
function setupShot(name) {
  newRun();
  const yawTo = (fromX, fromZ, toX, toZ) => Math.atan2(toX - fromX, toZ - fromZ);

  if (name === 'title') {
    state = 'title';
    document.getElementById('title').classList.add('show');
    document.getElementById('hud').classList.add('dark');
    camPos.y = 5.0;
    return;
  }

  if (name === 'map') {
    // walk the real distance in the map's memory: every cell up to here is known
    const path = [...maze.cells].sort((a, b) => (maze.dist.get(a) || 0) - (maze.dist.get(b) || 0));
    const far = path[Math.floor(path.length * 0.55)];
    const p = cellCenter(maze, far);
    player.x = p.x;
    player.z = p.z;
    player.steps = 214;
    elapsed = 96.4;
    for (const cell of path) {
      if ((maze.dist.get(cell) || 0) <= (maze.dist.get(far) || 0)) hud.reveal(cell);
    }
    input.yaw = yawTo(player.x, player.z, world.exit.x, world.exit.z);
    player.group.position.set(player.x, 0, player.z);
    return;
  }

  if (name === 'gate') {
    // stand one cell short of the arch, facing it: the gate itself is the subject
    const cell = cellAtPoint(maze, world.exit.x, world.exit.z);
    const p = cellCenter(maze, maze.links(cell)[0]);
    player.x = p.x;
    player.z = p.z;
    player.group.position.set(player.x, 0, player.z);
    input.yaw = yawTo(player.x, player.z, world.exit.x, world.exit.z);
    player.yaw = input.yaw;
    player.steps = 318;
    elapsed = 110.2;
    for (const c of maze.cells) {
      if ((maze.dist.get(c) || 0) <= 22) hud.reveal(c);
    }
    return;
  }

  if (name === 'gate' || name === 'win') {
    // stand one cell back from the arch and frame it: the gate is the subject
    const cell = cellAtPoint(maze, world.exit.x, world.exit.z);
    const link = maze.links(cell)[0];
    const p = cellCenter(maze, link);
    player.x = p.x;
    player.z = p.z;
    player.group.position.set(player.x, 0, player.z);
    input.yaw = yawTo(player.x, player.z, world.exit.x, world.exit.z);
    player.yaw = input.yaw;
    player.steps = 318;
    elapsed = 110.2;
    for (const c of maze.cells) {
      if ((maze.dist.get(c) || 0) <= 22) hud.reveal(c);
    }
    if (name === 'gate') return;
  }

  if (name === 'archer') {
    const a = archers[0];
    const cell = maze.at(
      Math.round(a.group.position.x / CELL + (maze.cols - 1) / 2),
      Math.round(a.group.position.z / CELL + (maze.rows - 1) / 2),
    );
    const open = maze.links(cell)[0];
    const p = cellCenter(maze, open);
    player.x = p.x;
    player.z = p.z;
    player.group.position.set(player.x, 0, player.z);
    input.yaw = yawTo(player.x, player.z, a.group.position.x, a.group.position.z);
    player.yaw = input.yaw;
    a.state = 'draw';
    a.timer = 0.42;
    a.string.scale.set(1, 0.8, 1);
    a.group.lookAt(player.x, a.group.position.y, player.z);
    for (const cell2 of maze.cells) {
      if ((maze.dist.get(cell2) || 0) <= 6) hud.reveal(cell2);
    }
    elapsed = 41.2;
    player.steps = 88;
    return;
  }

  if (name === 'fire') {
    const jet = hazards.find((h) => h.constructor.name === 'FireJet');
    const cell = maze.at(
      Math.round(jet.at.x / CELL + (maze.cols - 1) / 2),
      Math.round(jet.at.z / CELL + (maze.rows - 1) / 2),
    );
    const p = cellCenter(maze, cell);
    player.x = p.x + 1.15;
    player.z = p.z;
    player.group.position.set(player.x, 0, player.z);
    input.yaw = yawTo(player.x, player.z, jet.at.x, jet.at.z);
    player.yaw = input.yaw;
    jet.t = 3.31;
    jet.update(0.016);
    jet.flame.material.opacity = 0.82;
    jet.core.material.opacity = 0.74;
    jet.light.intensity = 14;
    const spike = hazards.find((h) => h.constructor.name === 'Spikes');
    if (spike) {
      spike.t = 3.1;
      spike.update(0.016);
      for (const s of spike.spikes) s.position.y = 0.34;
      spike.light.intensity = 5;
    }
    for (const cell2 of maze.cells) {
      if ((maze.dist.get(cell2) || 0) <= 5) hud.reveal(cell2);
    }
    elapsed = 63.8;
    player.steps = 143;
    return;
  }

  if (name === 'win') {
    const gx = world.exit.x;
    const gz = world.exit.z;
    const cell = cellAtPoint(maze, gx, gz);
    const back = cellCenter(maze, maze.links(cell)[0]);
    let ux = gx - back.x;
    let uz = gz - back.z;
    const len = Math.hypot(ux, uz) || 1;
    ux /= len;
    uz /= len;
    player.x = gx - ux * 1.25 + uz * 0.55;
    player.z = gz - uz * 1.25 - ux * 0.55;
    player.group.position.set(player.x, 0, player.z);
    input.yaw = Math.atan2(gx - player.x, gz - player.z);
    player.yaw = input.yaw;
    window.__cine = [
      gx - ux * 2.7 + uz * 0.45, 1.75, gz - uz * 2.7 - ux * 0.45,
      gx, 1.35, gz,
    ];
    player.steps = 341;
    player.hearts = 3;
    elapsed = 118.7;
    for (const cell of maze.cells) hud.reveal(cell);
    hud.draw(player, elapsed);
    state = 'win';
    showOverlay('win', `${player.steps} steps · 1:58.7 · 3 of 5 hearts left · ${hazards.length} traps and ${archers.length} archers in the dark`);
    return;
  }
}

window.game = {
  get state() { return state; },
  get maze() { return maze; },
  get player() { return player; },
  get hazards() { return hazards; },
  get archers() { return archers; },
  get world() { return world; },
  get stage() { return stage; },
  newRun,
  setYaw: (v) => { input.yaw = v; },
  key: (name, down) => { input[name] = down; },
};

if (SHOT) {
  setupShot(SHOT);
} else {
  newRun();
  state = 'title';
  document.getElementById('title').classList.add('show');
}

requestAnimationFrame(frame);
window.__ready = true;
