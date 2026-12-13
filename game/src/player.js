// The runner. A full human figure, not a capsule: the same lathed knight the arena used,
// with a walk cycle driven by distance so the feet move with the ground, and a hurt flash
// that reads as damage instead of a number dropping.
import { THREE } from './three-bridge.js';
import { buildFigure } from './figure.js';
import { CELL, cellAtPoint, cellCenter } from './maze.js';

const RADIUS = 0.38;
const SPEED = 4.4;

export class Player {
  constructor(maze) {
    const start = cellCenter(maze, maze.at(0, 0));
    this.x = start.x;
    this.z = start.z;
    this.yaw = 0;
    this.hearts = 5;
    this.maxHearts = 5;
    this.invuln = 0;
    this.walked = 0;
    this.steps = 0;
    this.lastCause = '';
    this.alive = true;

    this.group = new THREE.Group();
    this.figure = buildFigure('knight', { color: 0x9a6a3c, glow: 0xffb060 });
    this.group.add(this.figure);
    this.height = this.figure.userData.height || 1.85;

    this.shadow = null;
    this.phase = 0;
  }

  hurt(amount, cause) {
    if (this.invuln > 0 || !this.alive) return;
    this.hearts = Math.max(0, this.hearts - amount);
    this.invuln = 1.15;
    this.lastCause = cause;
    if (this.hearts === 0) this.alive = false;
  }

  // Grid-aware collision: a wall clamps you inside the room you are in, an open side
  // lets you through. Rounding to the nearest cell means a doorway self-corrects.
  resolve(x, z) {
    const cell = cellAtPoint(this.maze, x, z);
    if (!cell) {
      // outside the grid entirely: push back toward the middle
      x = Math.max(-CELL * 6.5, Math.min(CELL * 6.5, x));
      z = Math.max(-CELL * 6.5, Math.min(CELL * 6.5, z));
      return { x, z };
    }
    const c = this.mazeCells[cell.c + ',' + cell.r];
    const cx = (cell.c - (this.maze.cols - 1) / 2) * CELL;
    const cz = (cell.r - (this.maze.rows - 1) / 2) * CELL;
    const half = CELL / 2;
    if (cell.w && x < cx - half + RADIUS) x = cx - half + RADIUS;
    if (cell.e && x > cx + half - RADIUS) x = cx + half - RADIUS;
    if (cell.n && z < cz - half + RADIUS) z = cz - half + RADIUS;
    if (cell.s && z > cz + half - RADIUS) z = cz + half - RADIUS;
    return { x, z };
  }

  update(dt, input, maze) {
    this.maze = maze;
    if (!this.mazeCells) {
      this.mazeCells = {};
      for (const cell of maze.cells) this.mazeCells[cell.c + ',' + cell.r] = cell;
    }
    this.invuln = Math.max(0, this.invuln - dt);

    const f = { x: -Math.sin(input.yaw), z: -Math.cos(input.yaw) };
    const r = { x: Math.cos(input.yaw), z: -Math.sin(input.yaw) };
    let mx = 0;
    let mz = 0;
    if (input.forward) { mx += f.x; mz += f.z; }
    if (input.back) { mx -= f.x; mz -= f.z; }
    if (input.right) { mx += r.x; mz += r.z; }
    if (input.left) { mx -= r.x; mz -= r.z; }
    const len = Math.hypot(mx, mz);
    let moved = 0;
    if (len > 0.001) {
      mx /= len;
      mz /= len;
      const step = SPEED * dt;
      const next = this.resolve(this.x + mx * step, this.z + mz * step);
      moved = Math.hypot(next.x - this.x, next.z - this.z);
      this.x = next.x;
      this.z = next.z;
      this.yaw = Math.atan2(mx, mz);
      this.walked += moved;
      const steps = Math.floor(this.walked / 0.62);
      this.steps = steps;
      this.phase += moved * 5.2;
    }

    // walk cycle: a bob and a lean, so the figure is walking and not sliding
    const bob = len > 0.001 ? Math.abs(Math.sin(this.phase)) * 0.05 : 0;
    this.figure.position.y = bob;
    this.figure.rotation.z = len > 0.001 ? Math.sin(this.phase) * 0.035 : 0;
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.yaw;

    // the hurt flash
    const flash = this.invuln > 0 ? 0.5 + Math.sin(this.invuln * 42) * 0.5 : 0;
    this.figure.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      if (!o.userData.baseEmissive) o.userData.baseEmissive = o.material.emissive.clone();
      o.material.emissive.copy(o.userData.baseEmissive);
      if (flash > 0.02) o.material.emissive.lerp(new THREE.Color(0xff2a10), flash * 0.8);
    });
  }
}
