// Bigger is Better: prototype core loop.
// Roll the ball into brick buildings, absorb bricks, and grow.

const W = window.innerWidth, H = window.innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(W, H);
document.body.appendChild(renderer.domElement);

const hud = document.getElementById('hud');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef4fb);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
camera.position.set(0, 10, 12);

scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(5, 12, 8);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0xf3dfa6 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(1, 24, 16),
  new THREE.MeshStandardMaterial({ color: 0xf2b233 })
);
scene.add(ball);

const bricks = [];
const brickGeo = new THREE.BoxGeometry(0.6, 0.3, 0.6);
const brickMat = new THREE.MeshStandardMaterial({ color: 0xb5523b });

function makeBuilding(x, z, cols, rows) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (let d = 0; d < 2; d++) {
        const b = new THREE.Mesh(brickGeo, brickMat);
        b.position.set(x + (c - cols / 2) * 0.62, 0.15 + r * 0.31, z + (d - 0.5) * 0.62);
        scene.add(b);
        bricks.push(b);
      }
    }
  }
}

makeBuilding(-5, -4, 6, 7);
makeBuilding(4, -6, 5, 5);
makeBuilding(-3, 5, 7, 4);
makeBuilding(6, 4, 4, 8);

// Beach level gate: a lifeguard tower blocks the way until the ball is big enough.
const GATE_X = 20, GATE_RADIUS = 1.5, GATE_SIZE = 1.8;
const tower = new THREE.Mesh(
  new THREE.BoxGeometry(3, 6, 3),
  new THREE.MeshStandardMaterial({ color: 0xe53935 })
);
tower.position.set(GATE_X, 3, 0);
scene.add(tower);
let gateOpen = false;

let r = 0.5, count = 0;
let px = 0, pz = 0, vx = 0, vz = 0;
const keys = {};
const contact = new THREE.Vector3();

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);

  let dx = 0, dz = 0;
  if (keys['arrowleft'] || keys['a']) dx -= 1;
  if (keys['arrowright'] || keys['d']) dx += 1;
  if (keys['arrowup'] || keys['w']) dz -= 1;
  if (keys['arrowdown'] || keys['s']) dz += 1;
  const len = Math.hypot(dx, dz) || 1;
  const moving = dx !== 0 || dz !== 0;
  const speed = 6 / Math.pow(r, 0.3);
  const tvx = moving ? (dx / len) * speed : 0;
  const tvz = moving ? (dz / len) * speed : 0;
  vx += (tvx - vx) * Math.min(1, dt * 4);
  vz += (tvz - vz) * Math.min(1, dt * 4);

  px = Math.max(-38, Math.min(38, px + vx * dt));
  pz = Math.max(-38, Math.min(38, pz + vz * dt));

  const moved = Math.hypot(vx, vz) * dt;
  if (moved > 0) {
    ball.rotateOnWorldAxis(new THREE.Vector3(-vz, 0, vx).normalize(), moved / r);
  }

  contact.set(px, r, pz);
  for (let i = bricks.length - 1; i >= 0; i--) {
    const b = bricks[i];
    if (b.position.distanceTo(contact) < r * 0.9 + 0.3) {
      scene.remove(b);
      bricks.splice(i, 1);
      count++;
      r = Math.cbrt(r * r * r + 0.05);
    }
  }

  if (!gateOpen) {
    if (r >= GATE_SIZE) {
      scene.remove(tower);
      gateOpen = true;
    } else {
      const ex = px - GATE_X, ez = pz;
      const d = Math.hypot(ex, ez);
      const minD = r + GATE_RADIUS;
      if (d > 0 && d < minD) {
        px = GATE_X + (ex / d) * minD;
        pz = (ez / d) * minD;
        vx = 0;
        vz = 0;
      }
    }
  }

  ball.position.set(px, r, pz);
  ball.scale.setScalar(r);
  hud.textContent = gateOpen
    ? 'Size ' + r.toFixed(2) + ' · Bricks ' + count + ' · Beach cleared'
    : 'Size ' + r.toFixed(2) + ' · Bricks ' + count + ' · Need ' + GATE_SIZE + ' to pass the tower';

  camera.position.lerp(new THREE.Vector3(px, 6 + r * 3, pz + 9 + r * 2), Math.min(1, dt * 3));
  camera.lookAt(px, r, pz);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

frame();
