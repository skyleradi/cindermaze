// The maze itself: a grid of cells, each holding which of its four sides are wall.
// A recursive-backtracker walk carves a perfect maze, then a braid pass knocks out
// one wall in every few cells so the run has loops, not one long corridor. Loops
// matter: a wrong turn has to cost you, and with no loops there is no wrong turn.
export const CELL = 3.0;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMaze(cols, rows, seed) {
  const rng = mulberry32(seed >>> 0);
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ c, r, n: true, e: true, s: true, w: true, seen: false, visit: 0 });
    }
  }
  const at = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? null : cells[r * cols + c]);
  const links = (cell) => {
    const out = [];
    if (!cell.n) out.push(at(cell.c, cell.r - 1));
    if (!cell.e) out.push(at(cell.c + 1, cell.r));
    if (!cell.s) out.push(at(cell.c, cell.r + 1));
    if (!cell.w) out.push(at(cell.c - 1, cell.r));
    return out.filter(Boolean);
  };

  // Depth-first carve.
  const start = at(0, 0);
  start.seen = true;
  const stack = [start];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [
      [0, -1, 'n', 's'],
      [1, 0, 'e', 'w'],
      [0, 1, 's', 'n'],
      [-1, 0, 'w', 'e'],
    ]
      .map(([dc, dr, a, b]) => ({ next: at(cur.c + dc, cur.r + dr), a, b }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    cur[pick.a] = false;
    pick.next[pick.b] = false;
    pick.next.seen = true;
    stack.push(pick.next);
  }

  // Braid: open a side on about a third of the cells, keeping the border sealed.
  for (const cell of cells) {
    if (rng() > 0.34) continue;
    const sides = [];
    if (cell.r > 0 && cell.n) sides.push(['n', 's', at(cell.c, cell.r - 1)]);
    if (cell.r < rows - 1 && cell.s) sides.push(['s', 'n', at(cell.c, cell.r + 1)]);
    if (cell.c > 0 && cell.w) sides.push(['w', 'e', at(cell.c - 1, cell.r)]);
    if (cell.c < cols - 1 && cell.e) sides.push(['e', 'w', at(cell.c + 1, cell.r)]);
    if (!sides.length) continue;
    const [a, b, other] = sides[Math.floor(rng() * sides.length)];
    cell[a] = false;
    other[b] = false;
  }

  // Distance from the entrance, used to place hazards where the path is long.
  const dist = new Map();
  const queue = [start];
  dist.set(start, 0);
  while (queue.length) {
    const cell = queue.shift();
    for (const n of links(cell)) {
      if (dist.has(n)) continue;
      dist.set(n, dist.get(cell) + 1);
      queue.push(n);
    }
  }

  return { cols, rows, cells, at, links, dist, seed, exit: at(cols - 1, rows - 1) };
}

// World position of a cell's centre. The entrance sits at the origin corner.
export function cellCenter(maze, cell) {
  return {
    x: (cell.c - (maze.cols - 1) / 2) * CELL,
    z: (cell.r - (maze.rows - 1) / 2) * CELL,
  };
}

export function cellAtPoint(maze, x, z) {
  const c = Math.round(x / CELL + (maze.cols - 1) / 2);
  const r = Math.round(z / CELL + (maze.rows - 1) / 2);
  return maze.at(c, r);
}
