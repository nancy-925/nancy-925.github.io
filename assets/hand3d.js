// Glove page: a low-poly wire-mesh hand (left) making each gesture, and the drone (right) responding.
import * as THREE from "./vendor/three.module.min.js";

const handBox = document.getElementById("handView");
const droneBox = document.getElementById("droneView");
const handLabel = document.getElementById("handLabel");
const droneLabel = document.getElementById("droneLabel");
const buttons = [...document.querySelectorAll("#gestureBtns button")];
if (handBox && droneBox) init();

function view(box, fov, camPos, look) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.copy(camPos);
  camera.lookAt(look);
  const world = new THREE.Group();
  scene.add(world);
  const v = { renderer, scene, camera, world, yaw: 0, base: 0, drag: null };
  const resize = () => {
    const w = box.clientWidth, h = Math.round(w * 0.82);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%"; renderer.domElement.style.height = h + "px";
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(box); resize();
  const el = renderer.domElement;
  el.addEventListener("pointerdown", e => { v.drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", e => { if (v.drag === null) return; v.yaw = Math.max(-1.2, Math.min(1.2, v.yaw + (e.clientX - v.drag) * 0.008)); v.drag = e.clientX; });
  const end = () => { v.drag = null; };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  return v;
}

function init() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let H, D;
  try {
    H = view(handBox, 34, new THREE.Vector3(0.3, 2.6, 5.4), new THREE.Vector3(0.3, -0.15, 0));
    D = view(droneBox, 38, new THREE.Vector3(0, 3.0, 6.2), new THREE.Vector3(0, 0.6, -1.2));
  } catch (e) {
    document.querySelector(".hand3d").classList.add("nogl");
    return;
  }

  // ---------------- wire-mesh hand ----------------
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1ead8, transparent: true, opacity: 0.9 });
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x2c4135, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  function wire(g, jitter = 0.04) {
    // nudge shared vertices so the triangles look hand-made, like a low-poly scan
    const pos = g.attributes.position, key = new Map();
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!key.has(k)) key.set(k, [rnd() * jitter, rnd() * jitter, rnd() * jitter]);
      const d = key.get(k);
      pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
    }
    const o = new THREE.Group();
    o.add(new THREE.Mesh(g, fillMat));
    o.add(new THREE.LineSegments(new THREE.WireframeGeometry(g), lineMat));
    return o;
  }

  const handBase = new THREE.Group();
  handBase.rotation.y = -Math.PI / 2 + 0.35;
  handBase.position.set(-0.35, 0, 0.3);
  H.world.add(handBase);
  const wrist = new THREE.Group();
  wrist.position.set(0, 0.2, 1.1);
  handBase.add(wrist);
  const forearm = wire(new THREE.CylinderGeometry(0.5, 0.56, 1.3, 9, 2, true), 0.035);
  forearm.rotation.x = Math.PI / 2; forearm.scale.set(1, 1, 0.62); forearm.position.z = 0.6;
  wrist.add(forearm);
  const palm = wire(new THREE.SphereGeometry(1, 10, 7), 0.05);
  palm.scale.set(0.82, 0.3, 0.95); palm.position.z = -0.72;
  wrist.add(palm);

  const FING = [
    { x: -0.48, z: -1.5, L: [0.5, 0.32, 0.26], r: 0.13 },
    { x: -0.16, z: -1.62, L: [0.55, 0.35, 0.28], r: 0.135 },
    { x: 0.17, z: -1.56, L: [0.5, 0.33, 0.26], r: 0.13 },
    { x: 0.47, z: -1.38, L: [0.4, 0.27, 0.22], r: 0.115 },
  ];
  const seg = (r, len) => { const s = wire(new THREE.CapsuleGeometry(r, len, 2, 6), 0.02); s.rotation.x = -Math.PI / 2; s.position.z = -len / 2; return s; };
  const fingers = FING.map(f => {
    const root = new THREE.Group(); root.position.set(f.x, 0, f.z); wrist.add(root);
    let parent = root; const joints = [];
    f.L.forEach((len, i) => {
      const j = new THREE.Group(); parent.add(j);
      j.add(seg(f.r * (1 - i * 0.08), len));
      const next = new THREE.Group(); next.position.z = -len; j.add(next);
      joints.push(j); parent = next;
    });
    return { root, joints };
  });
  const tRoot = new THREE.Group(); tRoot.position.set(-0.7, -0.04, -0.5); wrist.add(tRoot);
  const tJ = [];
  { let parent = tRoot; [0.42, 0.32].forEach((len, i) => {
    const j = new THREE.Group(); parent.add(j); j.add(seg(0.15 - i * 0.015, len));
    const next = new THREE.Group(); next.position.z = -len; j.add(next); tJ.push(j); parent = next;
  }); }
  const hShadow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  hShadow.rotation.x = -Math.PI / 2; hShadow.scale.set(0.9, 1.6, 1); hShadow.position.set(0, -1.0, 0.1);
  hShadow.scale.set(1.0, 0.4, 1); hShadow.position.set(0.7, -1.1, 0.2); hShadow.material.opacity = 0.14;
  H.world.add(hShadow);

  const OPEN = { f: [[0.1, 0, 0, 0], [0.02, 0, 0, 0], [-0.06, 0, 0, 0], [-0.16, 0, 0, 0]], t: [0.75, -0.05, 0] };
  const FIST = { f: [[0, -1.45, -1.7, -1.1], [0, -1.5, -1.7, -1.1], [0, -1.5, -1.7, -1.1], [0, -1.45, -1.6, -1.0]], t: [-0.15, -0.5, -0.7] };
  const PEACE = { f: [[0.16, 0, 0, 0], [-0.12, 0, 0, 0], [0, -1.5, -1.7, -1.1], [0, -1.45, -1.6, -1.0]], t: [-0.1, -0.55, -0.75] };

  // ---------------- drone ----------------
  D.scene.add(new THREE.HemisphereLight(0xfff6e0, 0x2c4135, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  D.scene.add(sun);
  D.renderer.shadowMap.enabled = true; D.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const M = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 64), M(0x2f4739, 1));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.9; ground.receiveShadow = true; D.world.add(ground);
  const grid = new THREE.PolarGridHelper(4, 8, 4, 48, 0x48634f, 0x48634f);
  grid.position.y = -0.895; D.world.add(grid);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 48), new THREE.MeshBasicMaterial({ color: 0xd9a35a }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, -0.889, -1.2); D.world.add(pad);
  const drone = new THREE.Group(); D.world.add(drone);
  const part = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; drone.add(o); return o; };
  const shell = M(0xe9e4d6, 0.5), dark = M(0x1c2420, 0.5);
  part(new THREE.BoxGeometry(0.5, 0.14, 0.62), shell);
  part(new THREE.BoxGeometry(0.16, 0.1, 0.06), dark).position.set(0, -0.01, -0.33);
  const rotors = [];
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
    const arm = part(new THREE.BoxGeometry(0.07, 0.05, 0.6), shell); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = Math.atan2(x, z);
    const guard = part(new THREE.TorusGeometry(0.24, 0.025, 8, 32), shell); guard.rotation.x = Math.PI / 2; guard.position.set(x, 0.02, z);
    const rot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.01, 24), new THREE.MeshStandardMaterial({ color: 0x9fb3a0, transparent: true, opacity: 0.55 }));
    rot.position.set(x, 0.07, z); drone.add(rot); rotors.push(rot);
  }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5ce08a }));
  led.position.set(0, 0.03, -0.32); drone.add(led);
  const HOME = new THREE.Vector3(0, 1.0, -1.2), GROUND_Y = -0.8;

  // ---------------- gesture scripts ----------------
  // step: [hand text, drone text, pose, pitch, roll, drone target, seconds]
  const lvl = 0, fwd = -0.6, back = 0.55, left = 0.6, right = -0.6;
  const G = [
    { name: "ground", steps: [
      ["Start with a fist", "Waiting on the ground", FIST, lvl, 0, { y: GROUND_Y }, 1.4],
      ["Open to a palm", "Calibrating the wrist sensor", OPEN, lvl, 0, { y: GROUND_Y }, 1.3],
      ["Open palm", "Takes off", OPEN, lvl, 0, { y: HOME.y }, 2.2],
      ["Open palm", "Hovering", OPEN, lvl, 0, { y: HOME.y }, 1.0],
      [null, null, FIST, lvl, 0, { y: GROUND_Y, snap: true }, 0.01]] },
    { name: "tilt", steps: [
      ["Open palm, tilt forward", "Climbs", OPEN, fwd, 0, { y: HOME.y + 0.9 }, 2],
      ["Open palm, tilt back", "Descends", OPEN, back, 0, { y: HOME.y - 0.6 }, 2],
      ["Open palm, tilt left", "Turns left", OPEN, lvl, left, { yaw: 0.9 }, 2],
      ["Open palm, tilt right", "Turns right", OPEN, lvl, right, { yaw: -0.9 }, 2]] },
    { name: "fist", steps: [
      ["Fist, tilt forward", "Flies forward", FIST, fwd, 0, { z: HOME.z - 1.2 }, 2],
      ["Fist, tilt back", "Flies back", FIST, back, 0, { z: HOME.z + 1.0 }, 2],
      ["Fist, tilt left", "Flies left", FIST, lvl, left, { x: -1.3 }, 2],
      ["Fist, tilt right", "Flies right", FIST, lvl, right, { x: 1.3 }, 2]] },
    { name: "peace", steps: [
      ["Peace sign", "Lands", PEACE, lvl, 0, { y: GROUND_Y }, 2.6],
      ["Peace sign", "Landed", PEACE, lvl, 0, { y: GROUND_Y }, 1],
      [null, null, PEACE, lvl, 0, { y: HOME.y, snap: true }, 0.01]] },
    { name: "hold", steps: [
      ["Wrist level, under 35°", "Holds position", OPEN, 0.12, -0.08, {}, 1.6],
      ["Small wobbles stay under 35°", "Still hovering", OPEN, -0.2, 0.14, {}, 1.6]] },
  ];

  let gi = 0, si = 0, t = 0;
  const clone = p => ({ f: p.f.map(a => a.slice()), t: p.t.slice() });
  const cur = { pitch: 0, roll: 0, pose: clone(OPEN), d: HOME.clone(), yaw: 0 };
  const target = () => { const s = G[gi].steps[si], d = s[5]; return { pose: s[2], pitch: s[3], roll: s[4], x: d.x ?? 0, y: d.y ?? HOME.y, z: d.z ?? HOME.z, yaw: d.yaw ?? 0, snap: d.snap }; };
  const setLabels = () => { const s = G[gi].steps[si]; if (s[0]) { handLabel.textContent = s[0]; droneLabel.textContent = s[1]; } };
  function select(i) {
    gi = i; si = 0; t = 0;
    buttons.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    if (G[gi].name === "ground") cur.d.set(0, GROUND_Y, HOME.z); else if (cur.d.y < 0) cur.d.y = HOME.y;
    setLabels();
    if (reduce) { const T = target(); cur.pose = clone(T.pose); cur.pitch = T.pitch; cur.roll = T.roll; cur.d.set(T.x, T.y, T.z); cur.yaw = T.yaw; }
  }
  buttons.forEach((b, i) => b.addEventListener("click", () => select(i)));

  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(handBox);
  const lerp = (a, b, k) => a + (b - a) * k;
  let last = performance.now();
  select(0);
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible) {
      if (!reduce) {
        t += dt;
        if (t >= G[gi].steps[si][6]) { t = 0; si = (si + 1) % G[gi].steps.length; setLabels(); const T = target(); if (T.snap) cur.d.set(T.x, T.y, T.z); }
      }
      const T = target();
      const k = reduce ? 1 : 1 - Math.pow(0.0025, dt), kd = reduce ? 1 : 1 - Math.pow(0.08, dt);
      cur.pitch = lerp(cur.pitch, T.pitch, k); cur.roll = lerp(cur.roll, T.roll, k);
      cur.pose.f.forEach((a, i) => a.forEach((v, j) => { a[j] = lerp(v, T.pose.f[i][j], k); }));
      cur.pose.t.forEach((v, j) => { cur.pose.t[j] = lerp(v, T.pose.t[j], k); });
      cur.d.x = lerp(cur.d.x, T.x, kd); cur.d.y = lerp(cur.d.y, T.y, kd); cur.d.z = lerp(cur.d.z, T.z, kd); cur.yaw = lerp(cur.yaw, T.yaw, kd);
      // hand
      wrist.rotation.set(cur.pitch, 0, cur.roll);
      fingers.forEach((f, i) => { const p = cur.pose.f[i]; f.root.rotation.y = p[0]; f.joints.forEach((j, n) => { j.rotation.x = p[n + 1]; }); });
      tRoot.rotation.set(0, cur.pose.t[0], 0); tJ[0].rotation.x = cur.pose.t[1]; tJ[1].rotation.x = cur.pose.t[2];
      if (!reduce) handBase.position.y = Math.sin(now / 900) * 0.04;
      // drone
      const vx = T.x - cur.d.x, vz = T.z - cur.d.z, air = cur.d.y > GROUND_Y + 0.05;
      drone.position.set(cur.d.x, cur.d.y + (air && !reduce ? Math.sin(now / 420) * 0.04 : 0), cur.d.z);
      drone.rotation.set(Math.max(-0.35, Math.min(0.35, vz * 0.5)), cur.yaw, Math.max(-0.35, Math.min(0.35, -vx * 0.5)));
      if (air && !reduce) rotors.forEach(r => { r.rotation.y += dt * 40; });
      for (const v of [H, D]) {
        if (v.drag === null) v.yaw = lerp(v.yaw, v.base, 1 - Math.pow(0.3, dt));
        v.world.rotation.y = v.yaw;
        v.renderer.render(v.scene, v.camera);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
