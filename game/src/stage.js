// Renderer, camera and light. Same filmic setup the arena used: ACES tone mapping so
// highlights roll off instead of clipping, sRGB output, a prefiltered environment so
// metal and wet stone have something to answer to, and a contact shadow under every
// figure so nobody reads as pasted onto the floor.
import { THREE } from './three-bridge.js';

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0709);
    this.scene.fog = new THREE.FogExp2(0x0b0708, 0.038);

    this.makeEnvironment();

    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 160);
    this.camera.position.set(0, 4, 8);

    // Torchlight from above, warm; a cold moon rim from the far side; a low fill so the
    // stone never goes to pure black in a corridor.
    const hemi = new THREE.HemisphereLight(0x3d3560, 0x180d08, 0.30);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffd2a0, 0.95);
    key.position.set(6, 14, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 60;
    key.shadow.camera.left = -22;
    key.shadow.camera.right = 22;
    key.shadow.camera.top = 22;
    key.shadow.camera.bottom = -22;
    key.shadow.bias = -0.0007;
    key.shadow.normalBias = 0.03;
    this.scene.add(key);
    this.key = key;

    const back = new THREE.DirectionalLight(0x7d9bff, 0.34);
    back.position.set(-8, 9, -12);
    this.scene.add(back);

    // A warm lamp that follows the player, so the corridor he stands in is lit and the
    // one he has not walked yet stays dark.
    const lamp = new THREE.PointLight(0xffa055, 26, 13, 2);
    lamp.position.set(0, 2.4, 0);
    this.scene.add(lamp);
    this.lamp = lamp;

    this.clock = new THREE.Clock();
    window.addEventListener('resize', () => this.resize());
  }

  makeEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();

    const domeGeo = new THREE.SphereGeometry(60, 24, 18);
    const pos = domeGeo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const top = new THREE.Color(0x2a2340);
    const mid = new THREE.Color(0x140f18);
    const bot = new THREE.Color(0x3d1a0c);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 60;
      const c = y > 0 ? mid.clone().lerp(top, Math.pow(y, 0.7)) : mid.clone().lerp(bot, Math.pow(-y, 0.8));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    domeGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    envScene.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

    for (const [x, y, z, color, w, h] of [
      [-16, 22, 12, 0xffd8a8, 26, 26],
      [24, 12, -14, 0x6f9bff, 24, 24],
      [6, -6, 22, 0xff7030, 22, 22],
    ]) {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
      );
      pane.position.set(x, y, z);
      pane.lookAt(0, 2, 0);
      envScene.add(pane);
    }

    const rt = pmrem.fromScene(envScene, 0.04, 0.1, 200);
    this.scene.environment = rt.texture;
    pmrem.dispose();
    domeGeo.dispose();
  }

  makeContactShadow(radius = 0.55, opacity = 0.5) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, `rgba(0,0,0,${opacity})`);
    grad.addColorStop(0.45, `rgba(0,0,0,${opacity * 0.5})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 2;
    return mesh;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
