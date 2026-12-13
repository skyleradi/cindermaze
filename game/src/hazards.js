// The maze's teeth. Three kinds, each with its own tell so a careful player can read
// the room: floor spikes that pump, fire grates that breathe, and a blade on a chain
// that sweeps a corridor. Every one of them is dormant, then warns, then hurts, so a
// wrong turn costs a heart you could have kept.
import { THREE } from './three-bridge.js';

const iron = () => new THREE.MeshStandardMaterial({ color: 0x6b625a, roughness: 0.45, metalness: 0.8 });

function warnLight(color) {
  const light = new THREE.PointLight(color, 0, 6, 2);
  light.position.y = 0.5;
  return light;
}

// ---- spike plate: the whole plate is safe for a beat after the points drop ---------
export class Spikes {
  constructor(x, z) {
    this.at = new THREE.Vector3(x, 0, z);
    this.radius = 0.62;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.08, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x2f2723, roughness: 0.9, metalness: 0.2 }),
    );
    plate.position.y = 0.04;
    plate.receiveShadow = true;
    this.group.add(plate);

    this.spikes = [];
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.62, 5), iron());
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.3, -0.3, Math.sin(a) * 0.3);
      spike.castShadow = true;
      this.group.add(spike);
      this.spikes.push(spike);
    }
    this.light = warnLight(0xff7a3a);
    this.group.add(this.light);
    this.t = Math.random() * 3;
    this.up = false;
  }

  update(dt) {
    this.t += dt;
    const cycle = this.t % 3.6;
    const rising = cycle > 2.5;
    const target = rising ? 0.34 : -0.3;
    for (const spike of this.spikes) {
      spike.position.y += (target - spike.position.y) * Math.min(1, dt * 13);
    }
    this.up = cycle > 2.62 && cycle < 3.5;
    this.light.intensity = rising ? 5 : 0;
  }
}

// ---- fire grate: a warning glow, then a column of flame ---------------------------
export class FireJet {
  constructor(x, z) {
    this.at = new THREE.Vector3(x, 0, z);
    this.radius = 0.85;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    const grate = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.07, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1e1917, roughness: 0.85, metalness: 0.4 }),
    );
    grate.position.y = 0.035;
    this.group.add(grate);
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.07), iron());
      bar.position.set(0, 0.075, -0.3 + i * 0.2);
      this.group.add(bar);
    }

    this.flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 2.2, 9, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff8a30, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this.flame.position.y = 1.1;
    this.group.add(this.flame);

    this.core = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 1.5, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0 }),
    );
    this.core.position.y = 0.85;
    this.group.add(this.core);

    this.light = warnLight(0xff6a20);
    this.light.position.y = 0.9;
    this.group.add(this.light);
    this.t = Math.random() * 4;
    this.jetting = false;
  }

  update(dt) {
    this.t += dt;
    const cycle = this.t % 4.0;
    const warn = cycle > 2.6 && cycle <= 3.2;
    const jet = cycle > 3.2;
    this.jetting = jet;
    const target = jet ? 0.82 : 0;
    this.flame.material.opacity += (target - this.flame.material.opacity) * Math.min(1, dt * 14);
    this.core.material.opacity = this.flame.material.opacity * 0.9;
    const wobble = 1 + Math.sin(this.t * 26) * 0.13;
    this.flame.scale.set(wobble, 0.8 + this.flame.material.opacity * 0.5, wobble);
    this.light.intensity = jet ? 14 : warn ? 4 : 0;
    this.light.position.y = jet ? 1.1 : 0.5;
  }
}

// ---- blade on a chain: sweeps the width of a hall ---------------------------------
export class Blade {
  constructor(x, z, axis) {
    this.at = new THREE.Vector3(x, 0, z);
    this.radius = 0.5;
    this.axis = axis;
    this.group = new THREE.Group();
    this.group.position.set(x, 2.55, z);

    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8), iron());
    this.group.add(anchor);

    this.arm = new THREE.Group();
    this.group.add(this.arm);
    const chain = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.6, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x8a8078, roughness: 0.35, metalness: 0.9 }),
    );
    chain.position.y = -0.3;
    this.arm.add(chain);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.5, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0xb9b3ac, roughness: 0.18, metalness: 0.95, envMapIntensity: 1.4,
      }),
    );
    blade.position.y = -0.72;
    blade.castShadow = true;
    this.arm.add(blade);
    this.blade = blade;

    this.t = Math.random() * 2;
    this.swing = 1.15;
  }

  update(dt) {
    this.t += dt;
    const swing = Math.sin(this.t * 1.9) * this.swing;
    if (this.axis === 'x') {
      this.arm.rotation.z = swing * 0.9;
      this.arm.rotation.x = 0;
    } else {
      this.arm.rotation.x = swing * 0.9;
      this.arm.rotation.z = 0;
    }
  }

  // World position of the blade tip, for the hit test.
  tip(out) {
    const swing = Math.sin(this.t * 1.9) * this.swing;
    const reach = 0.95;
    if (this.axis === 'x') return out.set(this.at.x + Math.sin(swing * 0.9) * reach, 1.15, this.at.z);
    return out.set(this.at.x, 1.15, this.at.z + Math.sin(swing * 0.9) * reach);
  }
}

// Which cells get which teeth: hazards cluster away from the entrance, on the long way
// round, so the first corridor teaches and the deep ones punish.
export function placeHazards(maze, cellCenter) {
  const out = [];
  const busy = new Set();
  const far = maze.cells
    .filter((c) => (maze.dist.get(c) || 0) > 3)
    .sort((a, b) => (maze.dist.get(b) || 0) - (maze.dist.get(a) || 0));

  far.forEach((cell, i) => {
    const key = `${cell.c},${cell.r}`;
    if (busy.has(key)) return;
    if (cell === maze.exit) return;
    if (i % 2 === 0 && out.length < 26) {
      const { x, z } = cellCenter(maze, cell);
      const kind = i % 6;
      if (kind === 0) out.push(new FireJet(x, z));
      else if (kind === 2) out.push(new Spikes(x, z));
      else if (kind === 4) out.push(new Blade(x, z, cell.n && cell.s ? 'x' : 'z'));
      if (out.length && out[out.length - 1]) {
        busy.add(key);
        for (const nb of maze.links(cell)) busy.add(`${nb.c},${nb.r}`);
      }
    }
  });
  return out;
}
