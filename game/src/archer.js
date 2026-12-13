// An archer: a robed figure with a longbow, holding a hall. It only shoots down its own
// corridor, and it draws for two thirds of a second first, so you can see the string come
// back and step out of the line. The arrow is a real object that dies on stone.
//
// It also walks. Once the runner is close it comes down the corridors after him -- a breadth
// first search from the runner's cell tells it which way is downhill -- and stops at bowshot
// range, so being seen in this maze means being followed.
import { THREE } from './three-bridge.js';
import { buildFigure } from './figure.js';
import { cellAtPoint, cellCenter, CELL } from './maze.js';

const HUNT_SPEED = 1.75;
const BOW_RANGE = 3.4;

/**
 * The neighbour of `from` that stands one step closer to `to`, or null when no way leads there.
 * `blocked` holds the cells with teeth in them: a route around the fire is preferred, and the
 * blocked cells are only walked when every way to the runner is through one.
 */
function nextCellToward(maze, from, to, blocked) {
  const dist = new Map();
  dist.set(to, 0);
  const queue = [to];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    for (const nb of maze.links(cell)) {
      if (dist.has(nb)) continue;
      if (blocked && blocked.has(nb) && nb !== from) continue;
      dist.set(nb, dist.get(cell) + 1);
      queue.push(nb);
    }
  }
  let best = null;
  let bestDist = Infinity;
  for (const nb of maze.links(from)) {
    const d = dist.get(nb);
    if (d !== undefined && d < bestDist) {
      bestDist = d;
      best = nb;
    }
  }
  return best;
}


export class Archer {
  constructor(x, z, facing) {
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.group.rotation.y = facing;

    this.figure = buildFigure('mage', { color: 0x6f2f6a, glow: 0xff5c8a });
    this.group.add(this.figure);
    this.height = this.figure.userData.height || 1.8;

    // longbow: an arc of yew in the left hand, with a string that pulls
    const bow = new THREE.Group();
    bow.position.set(-0.34, this.height * 0.52, 0.18);
    this.group.add(bow);
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.022, 5, 14, Math.PI * 1.25),
      new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.75, metalness: 0.1 }),
    );
    arc.rotation.z = Math.PI * 0.88;
    arc.rotation.y = Math.PI / 2;
    bow.add(arc);

    this.string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 1, 3),
      new THREE.MeshBasicMaterial({ color: 0xd9cdb8 }),
    );
    this.string.rotation.y = Math.PI / 2;
    this.string.position.set(0, 0, 0);
    bow.add(this.string);
    this.bow = bow;

    // quiver on the back
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.06, 0.5, 7),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.8, metalness: 0.2 }),
    );
    quiver.position.set(0.16, this.height * 0.62, -0.24);
    quiver.rotation.x = 0.34;
    this.group.add(quiver);

    this.state = 'idle';
    this.timer = Math.random() * 0.8;
    this.state = 'idle';
    this.aim = new THREE.Vector3(0, 0, 1);
    this.cooldown = 0;
  }

  // Is the player standing in one of the four corridors this archer covers?
  lookAt(player, maze) {
    const here = cellAtPoint(maze, this.group.position.x, this.group.position.z);
    const there = cellAtPoint(maze, player.x, player.z);
    if (!here || !there) return null;
    if (here.c !== there.c && here.r !== there.r) return null;

    const dc = Math.sign(there.c - here.c);
    const dr = Math.sign(there.r - here.r);
    let cell = here;
    while (cell && cell !== there) {
      if (dc > 0 && cell.e) return null;
      if (dc < 0 && cell.w) return null;
      if (dr > 0 && cell.s) return null;
      if (dr < 0 && cell.n) return null;
      cell = maze.at(cell.c + dc, cell.r + dr);
    }
    if (!cell) return null;
    const dist = Math.hypot(player.x - this.group.position.x, player.z - this.group.position.z);
    if (dist > 16) return null;
    return { dist, sign: { x: dc, z: dr } };
  }

  update(dt, player, maze, spawnArrow, blocked) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const seen = this.lookAt(player, maze);
    const away = Math.hypot(player.x - this.group.position.x, player.z - this.group.position.z);

    // the hunt: too far to shoot, close enough to have heard him -- walk the corridors after him
    this.hunting = false;
    if (player.alive && away < 13 && away > BOW_RANGE) {
      const here = cellAtPoint(maze, this.group.position.x, this.group.position.z);
      const there = cellAtPoint(maze, player.x, player.z);
      if (here && there && here !== there) {
        // around the fire if there is a way around it, through it if there is not
        const next = nextCellToward(maze, here, there, blocked) || nextCellToward(maze, here, there, null);
        if (next) {
          const goal = cellCenter(maze, next);
          const dx = goal.x - this.group.position.x;
          const dz = goal.z - this.group.position.z;
          const len = Math.hypot(dx, dz);
          if (len > 0.01) {
            const step = Math.min(len, HUNT_SPEED * dt);
            this.group.position.x += (dx / len) * step;
            this.group.position.z += (dz / len) * step;
            this.hunting = true;
            // it walks facing where it goes, not where it wants you to be
            this.group.rotation.y = Math.atan2(dx, dz);
            // the robe moves with the walk, so a follower is not a sliding statue
            this.phase = (this.phase || 0) + step * 5.4;
            this.figure.position.y = Math.abs(Math.sin(this.phase)) * 0.045;
            this.figure.rotation.z = Math.sin(this.phase) * 0.03;
          }
        }
      }
    }

    if (seen) {
      // face the player: archers never turn their back on a corridor they hold
      const target = Math.atan2(player.x - this.group.position.x, player.z - this.group.position.z);
      let diff = ((target - this.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.group.rotation.y += diff * Math.min(1, dt * 9);
    }

    if (this.state === 'idle') {
      if (seen && this.cooldown <= 0) {
        this.state = 'draw';
        this.timer = 0.66;
      }
    } else if (this.state === 'draw') {
      this.timer -= dt;
      const pull = 1 - Math.max(0, this.timer / 0.66);
      this.string.scale.set(1, 0.35 + pull * 0.65, 1);
      this.string.position.z = -pull * 0.12;
      if (this.timer <= 0) {
        const dir = new THREE.Vector3(player.x - this.group.position.x, 0, player.z - this.group.position.z);
        if (dir.lengthSq() < 0.001) dir.set(0, 0, 1);
        dir.normalize();
        spawnArrow(
          new THREE.Vector3(this.group.position.x, this.height * 0.62, this.group.position.z).addScaledVector(dir, 0.55),
          dir,
        );
        this.state = 'idle';
        this.cooldown = 1.5;
        this.string.scale.set(1, 1, 1);
        this.string.position.z = 0;
      }
    }
  }
}

export class Arrow {
  constructor(from, dir) {
    this.mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.72, 4),
      new THREE.MeshStandardMaterial({ color: 0x2a1e16, roughness: 0.7, metalness: 0.3 }),
    );
    this.mesh.position.copy(from);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.14, 5),
      new THREE.MeshBasicMaterial({ color: 0xffd08a }),
    );
    tip.position.y = 0.4;
    this.mesh.add(tip);
    this.dir = dir.clone().normalize();
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.dir);
    this.life = 2.6;
    this.cell = null;
    this.dead = false;
  }

  update(dt, maze, player) {
    if (this.dead) return;
    this.life -= dt;
    const step = 15 * dt;
    this.mesh.position.addScaledVector(this.dir, step);

    // stone stops an arrow
    const cell = cellAtPoint(maze, this.mesh.position.x, this.mesh.position.z);
    if (!cell) {
      this.dead = true;
      return;
    }
    if (this.cell && cell !== this.cell) {
      const a = this.cell;
      if ((cell.c > a.c && a.e) || (cell.c < a.c && a.w) || (cell.r > a.r && a.s) || (cell.r < a.r && a.n)) {
        this.dead = true;
        return;
      }
    }
    this.cell = cell;

    if (Math.hypot(player.x - this.mesh.position.x, player.z - this.mesh.position.z) < 0.34 && player.hearts > 0) {
      player.hurt(1, 'an arrow');
      this.dead = true;
      return;
    }
    if (this.life <= 0) this.dead = true;
  }
}

// Archers stand at junctions and dead ends, as far from the entrance as the maze allows.
export function placeArchers(maze, cellCenter) {
  const spots = [];
  const byDepth = [...maze.cells].sort((a, b) => (maze.dist.get(b) || 0) - (maze.dist.get(a) || 0));
  const taken = new Set();
  for (const cell of byDepth) {
    if (spots.length >= 7) break;
    const d = maze.dist.get(cell) || 0;
    if (d < 4) continue;
    if (cell === maze.exit) continue;
    const key = `${cell.c},${cell.r}`;
    if (taken.has(key)) continue;
    const open = maze.links(cell).length;
    if (open < 2 && d < 8) continue;
    taken.add(key);
    // keep a cell between archers so they do not stack
    for (const nb of maze.links(cell)) taken.add(`${nb.c},${nb.r}`);
    const { x, z } = cellCenter(maze, cell);
    spots.push(new Archer(x, z, Math.PI));
  }
  return spots;
}
