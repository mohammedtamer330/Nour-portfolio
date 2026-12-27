import * as THREE from 'three';
import { gsap } from 'gsap';
import { media } from './media.js';

// A cylinder of vertical reels. The front-most ones play, the rest hold a still.
// At progress 0 the stage is empty. Scrolling to 1 flies the reels in until they close the ring.
export function createRing(host, items, { reduced, pinned, progress, boxes, onOpen, onHover, onFront, onTurn }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // textures pass through untouched
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const group = new THREE.Group();
  scene.add(group);

  // a landscape stage gets the list twice, so the ring is big enough to reach both edges
  const n = items.length;
  const copies = host.clientWidth / Math.max(host.clientHeight, 1) > 1.2 ? 2 : 1;
  const list = Array.from({ length: copies }, () => items).flat();
  const N = list.length;
  const W = 1.6, H = W * 16 / 9, GAP = 0.14;
  const R = (N * (W + GAP)) / (Math.PI * 2);
  const step = (Math.PI * 2) / N;
  const loader = new THREE.TextureLoader();

  // fast spins twist the reels and split their colour, like a whip pan
  const speed = { value: 0 }, floorA = { value: 1 };
  const vert = `uniform float speed; varying vec2 vUv; varying float vZ;
    void main(){ vUv=uv; vec3 p=position;
      float a=speed*(uv.y-.5)*1.6; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
      vec4 w=modelMatrix*vec4(p,1.); vZ=w.z;
      gl_Position=projectionMatrix*viewMatrix*w; }`;
  const frag = `uniform sampler2D map; uniform float R; uniform float lift; uniform float speed; uniform float mirror; uniform float floorA;
    varying vec2 vUv; varying float vZ;
    void main(){ vec2 s=vec2(speed*.22,0.);
      vec3 c=vec3(texture2D(map,vUv+s).r, texture2D(map,vUv).g, texture2D(map,vUv-s).b);
      float near=smoothstep(-R*.3,R,vZ);
      vec3 petrol=vec3(.051,.137,.149);
      c=mix(petrol,c,.12+.88*near);
      c*=1.+lift*.14;
      if(!gl_FrontFacing) c=mix(petrol,c,.25);
      float alpha=1.;
      if(mirror>.5) alpha=(1.-smoothstep(0.,.55,vUv.y))*.3*near*floorA;
      gl_FragColor=vec4(c,alpha); }`;

  const meshes = list.map((item, i) => {
    const geo = new THREE.PlaneGeometry(W, H, 24, 8);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const a = p.getX(k) / R;
      p.setXYZ(k, Math.sin(a) * R, p.getY(k), Math.cos(a) * R);
    }
    const blank = new THREE.DataTexture(new Uint8Array([21, 54, 58, 255]), 1, 1);
    blank.needsUpdate = true;
    // the reel and its floor reflection read the same uniform objects
    const map = { value: blank }, lift = { value: 0 };
    const material = (mirror) => new THREE.ShaderMaterial({
      uniforms: { map, lift, speed, floorA, R: { value: R }, mirror: { value: mirror } },
      vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide,
      transparent: mirror > 0, depthWrite: mirror === 0,
    });
    const mesh = new THREE.Mesh(geo, material(0));
    const under = new THREE.Mesh(geo, material(1));
    loader.load(media(`/media/poster/${item.n}${item.star ? '-tall' : ''}.webp`), (t) => {
      mesh.userData.still = t;
      t.anisotropy = 4;
      if (!mesh.userData.playing) map.value = t;
    });
    mesh.rotation.y = under.rotation.y = i * step;
    mesh.userData = { item, angle: i * step, under };
    group.add(mesh, under);
    return mesh;
  });
  // three shared video elements follow whatever is facing the camera
  const players = [0, 1, 2].map(() => {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
    const tex = new THREE.VideoTexture(v);
    return { v, tex, mesh: null };
  });
  function release(p) {
    if (!p.mesh) return;
    p.mesh.userData.playing = false;
    if (p.mesh.userData.still) p.mesh.material.uniforms.map.value = p.mesh.userData.still;
    p.mesh = null;
    p.v.pause();
  }
  function assign() {
    const front = [...meshes]
      .sort((a, b) => Math.cos(b.userData.angle + group.rotation.y) - Math.cos(a.userData.angle + group.rotation.y))
      .slice(0, players.length);
    players.forEach((p) => { if (p.mesh && !front.includes(p.mesh)) release(p); });
    front.forEach((m) => {
      if (!m.visible) return;
      if (players.some((p) => p.mesh === m)) return;
      const p = players.find((q) => !q.mesh);
      if (!p) return;
      p.mesh = m;
      p.v.src = media(`/media/loop/${m.userData.item.n}${m.userData.item.star ? '-tall' : ''}.mp4`);
      p.v.addEventListener('playing', () => {
        if (p.mesh !== m) return;
        m.userData.playing = true;
        m.material.uniforms.map.value = p.tex;
      }, { once: true });
      p.v.play().catch(() => {});
    });
  }

  let lastAngle = 0, spinTween, shown;
  let grabbed = false, held = false, paused = reduced, visible = true, velocity = 0, dragging = false, lastX = 0, moved = 0, hover = null;
  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster();
  let to, open = pinned ? progress() : 1;
  const rot = { y: 0 }, turn = n * step;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    to = boxes();
  }
  // stand where the front card is `box.h` pixels tall, then shift the picture so it sits on box.x, box.y
  const point = new THREE.Vector3();
  function frameCard(box) {
    const w = host.clientWidth, h = host.clientHeight;
    const d = (H * h / box.h) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(look.x * 2.6 * open, (0.9 - look.y * 1.6) * open, R + d);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    point.set(0, 0, R).project(camera);
    const px = (point.x + 1) / 2 * w, py = (1 - point.y) / 2 * h;
    camera.setViewOffset(w, h, px - box.x, py - box.y, w, h);
  }
  new ResizeObserver(resize).observe(host);
  resize();

  function pick(e) {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(meshes)[0];
    return hit && hit.point.z > 0 ? hit.object : null;
  }
  host.addEventListener('pointerdown', (e) => { if (open < 0.9) return; dragging = true; moved = 0; lastX = e.clientX; velocity = 0; host.classList.add('drag'); });
  addEventListener('pointerup', () => { dragging = false; host.classList.remove('drag'); });
  addEventListener('pointercancel', () => { dragging = false; host.classList.remove('drag'); });
  host.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      moved += Math.abs(dx);
      velocity = (dx / host.clientWidth) * (copies === 2 ? 1.3 : 2.4);
      rot.y += velocity;
    }
    const m = e.pointerType === 'mouse' && !dragging && open > 0.9 ? pick(e) : null;
    hover = m;
    host.classList.toggle('over', !!m);
    onHover?.(m?.userData.item ?? null, e);
  });
  host.addEventListener('pointerleave', () => { hover = null; onHover?.(null); });
  host.addEventListener('click', (e) => {
    if (moved > 8 || open < 0.9) return;
    const m = pick(e);
    if (m) onOpen(m.userData.item);
  });

  addEventListener('pointermove', (e) => {
    if (reduced || e.pointerType !== 'mouse') return;
    aim.x = e.clientX / innerWidth - 0.5;
    aim.y = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  let prev = performance.now(), frame = 0;
  function tick(now) {
    const dt = Math.min((now - prev) / 1000, 0.05);
    prev = now;
    if (!visible || held || document.hidden) return;
    // the scroll sets the goal and the ring glides after it
    const goal = pinned ? progress() : 1;
    open += (goal - open) * (1 - Math.pow(0.0015, dt));
    if (Math.abs(goal - open) < 0.0005) open = goal;
    host.classList.toggle('open', open > 0.9);
    if (!dragging) {
      velocity *= Math.pow(0.04, dt);
      rot.y += velocity - (paused || grabbed || open < 0.97 ? 0 : dt * (copies === 2 ? 0.05 : 0.07));
    }
    look.x += (aim.x - look.x) * 0.06;
    look.y += (aim.y - look.y) * 0.06;
    const e = open * open * (3 - 2 * open);
    // it starts further away and still turning, and settles as it closes
    frameCard({ x: to.x, y: to.y, h: to.h * (0.62 + 0.38 * e) });
    group.rotation.y = rot.y - (1 - e) * 1.5;
    group.rotation.z = -look.x * 0.07 * e;
    floorA.value = e;
    const spin = reduced ? 0 : THREE.MathUtils.clamp((group.rotation.y - lastAngle) / Math.max(dt, 0.001) * 0.035, -0.16, 0.16);
    lastAngle = group.rotation.y;
    speed.value += (spin - speed.value) * 0.12;
    // reels nearest the front land first
    const lead = ((Math.round(-rot.y / step) % N) + N) % N;
    meshes.forEach((m, i) => {
      const u = m.material.uniforms.lift;
      u.value += ((m === hover ? 1 : 0) - u.value) * 0.15;
      const s = 1 + u.value * 0.055;
      const d = m.userData;
      const gap = ((i - lead + N * 1.5) % N) - N / 2, far = Math.abs(gap) / (N / 2);
      const k = THREE.MathUtils.clamp((open - 0.04 - far * 0.4) / 0.5, 0, 1);
      const away = Math.pow(1 - k, 3);
      m.visible = d.under.visible = k > 0;
      m.rotation.y = d.under.rotation.y = d.angle + (Math.sign(gap) || 1) * away * 1.1;
      const dy = away * (i % 2 ? 8 : -8);
      m.scale.set(s, s, s);
      m.position.y = dy;
      m.userData.under.scale.set(s, -s, s);
      m.userData.under.position.y = -H - 0.08 - dy;
    });
    // which card faces the viewer, as a position along the strip
    const pos = (((-rot.y / step) % n) + n) % n;
    onTurn?.(pos);
    const facing = items[Math.round(pos) % n];
    if (facing !== shown) { shown = facing; onFront?.(facing); }
    if (frame++ % 12 === 0) assign();
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(tick);
  host.classList.add('ready');

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible) players.forEach(release);
  }).observe(host);

  return {
    grab(on) { grabbed = on; if (on) { spinTween?.kill(); velocity = 0; } },
    seek(pos) {
      spinTween?.kill();
      velocity = 0;
      // take the short way round to the asked position
      const want = -pos * step;
      rot.y += ((((want - rot.y) % turn) + turn * 1.5) % turn) - turn / 2;
    },
    nudge(dir) {
      spinTween?.kill();
      velocity = 0;
      const to = (Math.round(rot.y / step) + dir) * step;
      spinTween = gsap.to(rot, { y: to, duration: reduced ? 0 : 0.9, ease: 'power3.out' });
    },
    setPaused(v) {
      paused = v;
      players.forEach((p) => { if (p.mesh) v ? p.v.pause() : p.v.play().catch(() => {}); });
    },
    hold(v) { held = v; if (v) players.forEach(release); },
  };
}
