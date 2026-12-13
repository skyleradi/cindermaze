// The map on the wall: it starts blank and fills as you walk, one room at a time, with
// the gate marked from the moment you can see its light. That is the only map you get.
import { CELL } from './maze.js';

export class Hud {
  constructor(maze) {
    this.maze = maze;
    this.canvas = document.getElementById('map');
    this.g = this.canvas.getContext('2d');
    this.heartsEl = document.getElementById('hearts');
    this.timeEl = document.getElementById('time');
    this.stepsEl = document.getElementById('steps');
    this.depthEl = document.getElementById('depth');
    this.seen = new Set();
    this.heartsShown = -1;
    this.size = this.canvas.width;
  }

  reveal(cell) {
    if (!cell) return;
    // a cell reveals itself and the four around it, so the map reads as a room, not a dot
    this.seen.add(cell.c + ',' + cell.r);
    for (const n of this.maze.links(cell)) this.seen.add(n.c + ',' + n.r);
  }

  draw(player, elapsed) {
    const g = this.g;
    const S = this.size;
    g.clearRect(0, 0, S, S);
    const pad = 14;
    const cellPx = (S - pad * 2) / Math.max(this.maze.cols, this.maze.rows);
    const ox = pad + (S - pad * 2 - cellPx * this.maze.cols) / 2;
    const oz = pad + (S - pad * 2 - cellPx * this.maze.rows) / 2;

    // unwalked ground: a faint grid, so you know how much maze there is
    g.strokeStyle = 'rgba(255,200,140,.05)';
    g.lineWidth = 1;
    for (let c = 0; c <= this.maze.cols; c++) {
      g.beginPath();
      g.moveTo(ox + c * cellPx, oz);
      g.lineTo(ox + c * cellPx, oz + this.maze.rows * cellPx);
      g.stroke();
    }
    for (let r = 0; r <= this.maze.rows; r++) {
      g.beginPath();
      g.moveTo(ox, oz + r * cellPx);
      g.lineTo(ox + this.maze.cols * cellPx, oz + r * cellPx);
      g.stroke();
    }

    // walked rooms, with their walls
    g.strokeStyle = 'rgba(255,190,120,.85)';
    g.lineWidth = 1.7;
    for (const cell of this.maze.cells) {
      if (!this.seen.has(cell.c + ',' + cell.r)) continue;
      const x = ox + cell.c * cellPx;
      const z = oz + cell.r * cellPx;
      g.fillStyle = 'rgba(255,150,70,.14)';
      g.fillRect(x, z, cellPx, cellPx);
      g.beginPath();
      if (cell.n) { g.moveTo(x, z); g.lineTo(x + cellPx, z); }
      if (cell.s) { g.moveTo(x, z + cellPx); g.lineTo(x + cellPx, z + cellPx); }
      if (cell.w) { g.moveTo(x, z); g.lineTo(x, z + cellPx); }
      if (cell.e) { g.moveTo(x + cellPx, z); g.lineTo(x + cellPx, z + cellPx); }
      g.stroke();
    }

    // the gate, once its light is in view
    const ex = ox + this.maze.exit.c * cellPx + cellPx / 2;
    const ez = oz + this.maze.exit.r * cellPx + cellPx / 2;
    const pulse = 0.6 + Math.sin(elapsed * 3) * 0.28;
    g.beginPath();
    g.arc(ex, ez, cellPx * 0.42, 0, Math.PI * 2);
    g.fillStyle = `rgba(255,206,90,${pulse})`;
    g.fill();
    g.beginPath();
    g.arc(ex, ez, cellPx * 0.9, 0, Math.PI * 2);
    g.strokeStyle = `rgba(255,170,60,${pulse * 0.5})`;
    g.lineWidth = 2;
    g.stroke();

    // you
    const px = ox + ((player.x / CELL) + (this.maze.cols - 1) / 2) * cellPx + cellPx / 2;
    const pz = oz + ((player.z / CELL) + (this.maze.rows - 1) / 2) * cellPx + cellPx / 2;
    g.beginPath();
    g.arc(px, pz, cellPx * 0.3, 0, Math.PI * 2);
    g.fillStyle = '#9fe0ff';
    g.fill();
    g.beginPath();
    g.moveTo(px, pz);
    g.lineTo(px + Math.sin(player.yaw) * cellPx * 0.8, pz + Math.cos(player.yaw) * cellPx * 0.8);
    g.strokeStyle = '#9fe0ff';
    g.lineWidth = 2;
    g.stroke();

    // the readouts
    const mins = Math.floor(elapsed / 60);
    const secs = elapsed % 60;
    this.timeEl.textContent = `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
    this.stepsEl.textContent = String(player.steps);
    const here = this.maze.at(
      Math.round(player.x / CELL + (this.maze.cols - 1) / 2),
      Math.round(player.z / CELL + (this.maze.rows - 1) / 2),
    );
    this.depthEl.textContent = here ? String(this.maze.dist.get(here) || 0) : '0';

    if (this.heartsShown !== player.hearts) {
      this.heartsShown = player.hearts;
      this.heartsEl.innerHTML = '';
      for (let i = 0; i < player.maxHearts; i++) {
        const h = document.createElement('div');
        h.className = 'heart' + (i < player.hearts ? '' : ' spent');
        this.heartsEl.appendChild(h);
      }
    }
  }
}
