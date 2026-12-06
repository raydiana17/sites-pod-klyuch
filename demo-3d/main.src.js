import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const isMobile = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;
const qs = new URLSearchParams(location.search);
const STATIC = qs.has('p'); // ?p=0.4 — для скриншотов: фиксированный прогресс без скролла

/* ---------- renderer / scene ---------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const BG = new THREE.Color('#05070d');
scene.background = BG;
scene.fog = new THREE.Fog(BG, 14, 55);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(isMobile ? 46 : 32, innerWidth / innerHeight, 0.05, 200);
const camTarget = new THREE.Vector3(0, 0.6, 0);

// key + rim light
const key = new THREE.DirectionalLight('#dfe8ff', 0.8); key.position.set(-6, 5, -2); scene.add(key);
const rim = new THREE.DirectionalLight('#4d7cff', 1.6); rim.position.set(-5, 2, -6); scene.add(rim);

/* ---------- floor: reflection + grid/ring shader ---------- */
let reflector = null;
if (!isMobile) {
  reflector = new Reflector(new THREE.CircleGeometry(22, 64), {
    textureWidth: innerWidth * 0.6, textureHeight: innerHeight * 0.6, color: 0x2a3142
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = -0.002;
  scene.add(reflector);
}
const floorU = {
  uTime: { value: 0 }, uDrive: { value: 0 }, uRing: { value: 0.35 }, uGrid: { value: 0.5 },
  uAccent: { value: new THREE.Color('#3d6bff') }
};
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.ShaderMaterial({
    uniforms: floorU, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime,uDrive,uRing,uGrid; uniform vec3 uAccent; varying vec2 vP;
      float line(float x,float w){ float f=abs(fract(x)-0.5); return smoothstep(w,0.0,0.5-f); }
      void main(){
        float r = length(vP);
        // базовое затемнение пола (поверх отражения)
        float base = mix(0.72, 1.0, smoothstep(2.0, 14.0, r)) * (1.0 - smoothstep(24.0, 40.0, r));
        // сетка, которая «едет» при движении
        vec2 g = vP*0.9; g.y -= uTime*6.0;
        float grid = max(line(g.x,0.025), line(g.y,0.025)) * uGrid * (1.0-smoothstep(4.0,22.0,r));
        // неоновое кольцо подиума
        float ring = exp(-pow((r-3.3)*9.0,2.0))*uRing*1.6 + exp(-pow((r-3.55)*30.0,2.0))*uRing*0.6;
        // точки-разметка
        float dots = (1.0-smoothstep(0.0,0.06,length(fract(vP*0.5)-0.5)))*0.25*(1.0-smoothstep(3.0,14.0,r))*uGrid;
        vec3 col = uAccent*(grid*0.55 + ring + dots);
        float a = clamp(base + grid*0.2, 0.0, 1.0);
        gl_FragColor = vec4(mix(vec3(0.02,0.027,0.05), col, clamp(length(col),0.0,1.0)) + col*0.6, a);
      }`
  })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

/* ---------- horizon glow ---------- */
const horizonU = { uGlow: { value: 0.15 } };
const horizon = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 160),
  new THREE.ShaderMaterial({
    uniforms: horizonU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uGlow; varying vec2 vUv;
      void main(){
        vec2 p = (vUv-vec2(0.5,0.39))*vec2(3.75,1.0);
        float sun = exp(-length(p*vec2(1.0,3.4))*9.0);
        float band = exp(-abs(p.y)*60.0)*0.9 + exp(-abs(p.y)*9.0)*0.25;
        float sk = smoothstep(0.45,1.0,uGlow);
        vec3 c = vec3(0.24,0.42,1.0)*(band+sun*1.2*sk) + vec3(0.9,0.95,1.0)*pow(sun,3.0)*1.4*sk;
        float edge = smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x)*smoothstep(1.0,0.6,vUv.y);
        gl_FragColor = vec4(c*uGlow*edge, 1.0);
      }`
  })
);
horizon.position.set(0, 18, -70);
scene.add(horizon);

/* ---------- speed streaks ---------- */
const STREAKS = isMobile ? 40 : 90;
const streakGeo = new THREE.BufferGeometry();
const sPos = new Float32Array(STREAKS * 6);
const sSeed = [];
for (let i = 0; i < STREAKS; i++) {
  const side = Math.random() < 0.5 ? -1 : 1;
  sSeed.push({ x: side * (1.6 + Math.random() * 5), y: 0.05 + Math.random() * 2.2, z: -30 + Math.random() * 40, len: 1 + Math.random() * 3 });
}
streakGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const streakMat = new THREE.LineBasicMaterial({ color: '#9fb6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const streaks = new THREE.LineSegments(streakGeo, streakMat);
scene.add(streaks);

/* ---------- dust particles ---------- */
const DUST = isMobile ? 500 : 1400;
const dustGeo = new THREE.BufferGeometry();
const dPos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) {
  const r = 2.5 + Math.random() * 14, a = Math.random() * Math.PI * 2;
  dPos[i * 3] = Math.cos(a) * r; dPos[i * 3 + 1] = Math.random() * 5; dPos[i * 3 + 2] = Math.sin(a) * r;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  color: '#7f9cff', size: 0.025, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending
}));
scene.add(dust);

/* ---------- post ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.4, 0.96);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- state animated by scroll ---------- */
const S = {
  cx: 5.2, cy: 1.5, cz: 5.6, tx: 0, ty: 0.55, tz: 0,
  spin: 0,          // поворот машины
  drive: 0,         // скорость (колёса, сетка, полосы)
  carZ: 0,          // положение машины по длине
  xray: 0,          // рентген
  paint: 0,         // индекс цвета (дробный = переход)
  caliper: 0,       // свечение суппортов
  heads: 1,         // фары
  ring: 0.35, grid: 0.5, glow: 0.15, bloom: 0.3
};

/* ---------- car ---------- */
const PAINTS = ['#ff5a1f', '#0d0f14', '#e9edf2', '#2f5bff', '#c8102e'];
const carRoot = new THREE.Group();
scene.add(carRoot);
const wheelPivots = [];
const paintMats = [];
const caliperMats = [];
const headMats = [];
const tailMats = [];
let xrayGroup = null, carModel = null, sparkle = null;

const xrayU = { uOpacity: { value: 0 }, uTime: { value: 0 }, uMinZ: { value: -2.3 }, uMaxZ: { value: 2.3 } };
const xrayMat = new THREE.ShaderMaterial({
  uniforms: xrayU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal);
      vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uOpacity,uTime,uMinZ,uMaxZ; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){
      float f = pow(1.0-abs(dot(normalize(vN),vV)), 2.2);
      float scanPos = mix(uMinZ-0.5, uMaxZ+0.5, fract(uTime*0.25));
      float scan = exp(-pow((vW.z-scanPos)*6.0,2.0));
      float lines = 0.5+0.5*sin(vW.y*120.0);
      vec3 c = mix(vec3(0.15,0.35,1.0), vec3(0.75,0.9,1.0), f) * (0.25+f*1.6) + vec3(0.5,0.75,1.0)*scan*0.9;
      gl_FragColor = vec4(c*(0.85+lines*0.15), (0.03+f*0.32+scan*0.25)*uOpacity);
    }`
});

let FRONT = 1; // +1: перед машины смотрит на +Z в локальных координатах
function setupCar(gltf) {
  carModel = gltf.scene;
  carRoot.add(carModel);
  carRoot.updateMatrixWorld(true);
  // нормализуем: центр в 0, колёса на полу (carRoot пока без поворота — мир = локальные координаты)
  const box = new THREE.Box3().setFromObject(carModel);
  const c = box.getCenter(new THREE.Vector3());
  carModel.position.x -= c.x; carModel.position.z -= c.z; carModel.position.y -= box.min.y;
  carRoot.updateMatrixWorld(true);

  const meshes = [];
  carModel.traverse(o => { if (o.isMesh) meshes.push(o); });
  const center = m => new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());

  const front = meshes.filter(m => /Front_Light/i.test(m.material.name));
  const frontZ = front.length ? front.reduce((s, m) => s + center(m).z, 0) / front.length : 1;
  FRONT = frontZ >= 0 ? 1 : -1;
  carRoot.userData.base = FRONT > 0 ? 0 : Math.PI;

  const seen = new Set();
  meshes.forEach(m => {
    const name = m.material.name || '';
    if (/Carpaint\.|INT_Carpaint/i.test(name) && !/Plastic|Alumin/i.test(name) && !seen.has(m.material)) {
      seen.add(m.material);
      m.material.clearcoat = 0.5; m.material.clearcoatRoughness = 0.3; m.material.roughness = 0.38; m.material.metalness = 0.55; m.material.envMapIntensity = 0.55;
      paintMats.push(m.material);
    }
    if (/Caliper/i.test(name) && !caliperMats.includes(m.material)) caliperMats.push(m.material);
    // зеркала отражают яркие панели окружения и дают «вспышку» в bloom
    if (/MIRROR/i.test(name)) { m.material.envMapIntensity = 0.15; m.material.roughness = Math.max(m.material.roughness, 0.35); }
    // встроенные светящиеся детали салона/крыши — приглушаем, иначе bloom даёт «мигалку» на крыше
    if (/Emissive|Flat_Light|AT_Light|Light_UP/i.test(name + ' ' + m.name) && !/Front_Light/i.test(name)) {
      if (m.material.emissive) m.material.emissiveIntensity = Math.min(m.material.emissiveIntensity ?? 1, 0.12);
    }
    const nn = (m.name + ' ' + (m.parent?.name || '')).toLowerCase();
    if (/Front_Light/i.test(name) && !/chrome/i.test(name) || /rearlight/.test(nn)) {
      const isFront = center(m).z * FRONT > 0;
      m.material = m.material.clone();
      m.material.emissive = new THREE.Color(isFront ? '#e8f0ff' : '#ff1a2a');
      (isFront ? headMats : tailMats).push(m.material);
    }
  });

  // рентген-копия (до того, как колёса переедут в свои группы)
  xrayGroup = carModel.clone(true);
  xrayGroup.traverse(o => { if (o.isMesh) o.material = xrayMat; });
  xrayGroup.visible = false;
  carRoot.add(xrayGroup);
  xrayU.uMinZ.value = box.min.z - c.z; xrayU.uMaxZ.value = box.max.z - c.z;

  // искры по контуру машины (в локальных координатах carRoot)
  const pts = [], v = new THREE.Vector3(), step = isMobile ? 14 : 6;
  meshes.forEach(m => {
    const pos = m.geometry.attributes.position; if (!pos) return;
    for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); }
  });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  sparkle = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#8fb0ff', size: 0.012, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  carRoot.add(sparkle);

  // колёса: группируем шины/диски по четвертям и создаём точки вращения
  const isWheel = m => /Rim|Tyre|Tire|Disc/i.test(m.material.name) || /rim|tyre|tire|Wheel_Hub/i.test(m.name) || /rim|tyre|tire|Wheel_Hub/i.test(m.parent?.name || '');
  const quads = {};
  meshes.filter(isWheel).forEach(m => {
    const p = center(m); const k = (p.x > 0 ? 'R' : 'L') + (p.z > 0 ? 'F' : 'B');
    (quads[k] ||= []).push(m);
  });
  Object.values(quads).forEach(list => {
    const tyres = list.filter(m => /Tyre|Tire/i.test(m.material.name) || /tyre|tire/i.test(m.name));
    const b = new THREE.Box3(); (tyres.length ? tyres : list).forEach(m => b.expandByObject(m));
    const pivot = new THREE.Group();
    pivot.position.copy(b.getCenter(new THREE.Vector3()));
    carRoot.add(pivot); pivot.updateMatrixWorld(true);
    list.forEach(m => pivot.attach(m));
    wheelPivots.push(pivot);
  });
  window.__dbg.car = carRoot;
  window.__car = { wheels: wheelPivots.length, paint: paintMats.length, calipers: caliperMats.length, heads: headMats.length, tails: tailMats.length, FRONT };
  applyPaint(0);
}

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function applyPaint(p) {
  const i = Math.floor(p) % PAINTS.length, j = (i + 1) % PAINTS.length, f = p - Math.floor(p);
  tmpA.set(PAINTS[i]); tmpB.set(PAINTS[j]); tmpA.lerp(tmpB, f);
  paintMats.forEach(m => m.color.copy(tmpA));
}

/* ---------- loading ---------- */
const loaderEl = document.getElementById('loader');
const pctEl = document.getElementById('pct');
const draco = new DRACOLoader(); draco.setDecoderPath('./draco/');
const gl = new GLTFLoader(); gl.setDRACOLoader(draco);
gl.load('./porsche.glb', gltf => {
  setupCar(gltf);
  document.body.classList.add('ready');
  setTimeout(() => loaderEl.remove(), 900);
  if (STATIC) { const p = parseFloat(qs.get('p')) || 0; tl.progress(p); }
}, e => { if (e.total) pctEl.textContent = Math.round(e.loaded / e.total * 100); });

/* ---------- scroll timeline ---------- */
const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut', duration: 1 } });
// 0 → 1: боковой профиль, поехали
tl.to(S, { cx: 7.2, cy: 0.75, cz: 0.4, tx: 0, ty: 0.55, tz: 0, drive: 1, grid: 0.9, heads: 1.3 }, 0)
// 1 → 2: вид сверху + рентген
  .to(S, { cx: 0.2, cy: 8.2, cz: 1.4, ty: 0.2, drive: 0.25, xray: 1, grid: 0.3, bloom: 0.45 }, 1)
// 2 → 3: конфигуратор цвета, 3/4 спереди
  .to(S, { cx: 4.2, cy: 1.0, cz: 4.6, ty: 0.55, xray: 0, drive: 0, spin: 0.35, grid: 0.45, bloom: 0.3 }, 2)
  .to(S, { paint: 3, duration: 1.6, ease: 'none' }, 2.2)
// 3 → 4: крупно колесо и суппорт
  .to(S, { cx: 2.4, cy: 0.45, cz: 2.9, tx: 0.9, ty: 0.35, tz: 1.35, spin: 0.15, caliper: 1, drive: 0.35 }, 3.6)
// 4 → 5: уезжает к горизонту
  .to(S, { cx: 0.6, cy: 1.25, cz: 8.5, tx: 0, ty: 0.9, tz: -12, spin: Math.PI, caliper: 0, drive: 1.6, grid: 0.9, glow: 0.85, ring: 0, bloom: 0.5 }, 4.6)
  .to(S, { carZ: -46, duration: 1.2, ease: 'power2.in' }, 4.9)
// 5 → 6: возвращается на подиум
  .to(S, { carZ: 0, spin: Math.PI * 2 + 0.6, duration: 1.3, ease: 'power3.out' }, 6.2)
  .to(S, { cx: 5.4, cy: 2.1, cz: 5.9, tx: 0, ty: 0.5, tz: 0, drive: 0, glow: 0.25, ring: 1, grid: 0.35, bloom: 0.32, paint: 4 }, 6.3);

const TOTAL = tl.duration();
window.__dbg = { floor, horizon, reflector, dust, streaks, bloom, scene };

const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

ScrollTrigger.create({
  trigger: '#track', start: 'top top', end: 'bottom bottom',
  onUpdate: self => { if (!STATIC) tl.progress(self.progress); updateHud(self.progress); }
});

// подписи секций
document.querySelectorAll('.cap').forEach(el => {
  gsap.fromTo(el, { autoAlpha: 0, y: 40 }, {
    autoAlpha: 1, y: 0, ease: 'power2.out',
    scrollTrigger: { trigger: el.parentElement, start: 'top 70%', end: 'top 30%', scrub: true }
  });
  gsap.to(el, { autoAlpha: 0, y: -40, ease: 'power2.in', scrollTrigger: { trigger: el.parentElement, start: 'bottom 70%', end: 'bottom 35%', scrub: true } });
});

const hudNum = document.getElementById('hudNum');
const hudRing = document.getElementById('hudRing');
const SECTIONS = document.querySelectorAll('#track > section').length;
function updateHud(p) {
  const n = Math.min(SECTIONS, Math.floor(p * (SECTIONS - 0.001)) + 1);
  hudNum.textContent = String(n).padStart(2, '0');
  hudRing.style.strokeDashoffset = 113 * (1 - p);
}

// свотчи цвета в финале
document.querySelectorAll('[data-paint]').forEach(b => b.addEventListener('click', () => {
  const target = +b.dataset.paint;
  document.querySelectorAll('[data-paint]').forEach(x => x.classList.toggle('on', x === b));
  const o = { p: S.paint % PAINTS.length };
  gsap.to(o, { p: target <= o.p ? target + PAINTS.length : target, duration: 0.8, ease: 'power2.inOut', onUpdate: () => { S.paintOverride = o.p; } });
}));

/* ---------- mouse parallax ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });

/* ---------- loop ---------- */
const clock = new THREE.Timer();
const camPos = new THREE.Vector3();
const _fw = new THREE.Vector3();
let idle = 0;
function frame() {
  clock.update(); const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed();
  mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;

  // камера
  const portrait = innerWidth / innerHeight < 0.9 ? 1.45 : 1;
  camPos.set(S.cx, S.cy, S.cz).sub(new THREE.Vector3(S.tx, S.ty, S.tz)).multiplyScalar(portrait).add(new THREE.Vector3(S.tx, S.ty, S.tz));
  camera.position.copy(camPos).add(new THREE.Vector3(mouse.sx * 0.6, -mouse.sy * 0.3, 0));
  camTarget.set(S.tx, S.ty, S.tz);
  camera.lookAt(camTarget);

  // машина
  idle += dt * (S.drive < 0.05 ? 0.12 : 0);
  carRoot.position.z = S.carZ;
  const baseRot = carRoot.userData.base || 0;
  carRoot.rotation.y = baseRot + S.spin + Math.sin(idle) * 0.06;
  wheelPivots.forEach(p => { p.rotation.x += dt * S.drive * 14 * FRONT; });

  // материалы
  applyPaint(S.paintOverride ?? S.paint);
  headMats.forEach(m => m.emissiveIntensity = 0.9 * S.heads);
  tailMats.forEach(m => m.emissiveIntensity = 0.6 + S.drive * 0.9);
  caliperMats.forEach(m => { m.emissive ||= new THREE.Color(); m.emissive.set('#ff2a1a'); m.emissiveIntensity = S.caliper * (0.9 + Math.sin(t * 4) * 0.3); });

  // рентген
  xrayU.uOpacity.value = S.xray; xrayU.uTime.value = t;
  if (carModel) {
    carModel.visible = S.xray < 0.55;
    if (xrayGroup) xrayGroup.visible = S.xray > 0.02;
  }
  if (sparkle) { sparkle.visible = S.xray > 0.02; sparkle.material.opacity = S.xray * 0.9; }

  // пол и окружение
  floorU.uTime.value += dt * S.drive; floorU.uDrive.value = S.drive; floorU.uRing.value = S.ring; floorU.uGrid.value = S.grid;
  floor.position.z = 0; if (reflector) reflector.visible = S.xray < 0.6;
  horizonU.uGlow.value = S.glow;
  // свечение горизонта всегда «за» сценой по направлению взгляда
  _fw.set(camTarget.x - camera.position.x, 0, camTarget.z - camera.position.z).normalize();
  horizon.position.set(camera.position.x + _fw.x * 70, 18, camera.position.z + _fw.z * 70);
  horizon.lookAt(camera.position.x, 18, camera.position.z);
  bloom.strength = S.bloom;

  // полосы скорости
  streakMat.opacity = Math.min(1, Math.max(0, S.drive - 0.15)) * 0.45;
  sSeed.forEach((s, i) => {
    s.z += dt * S.drive * 28; if (s.z > 12) s.z -= 45;
    const k = i * 6; sPos[k] = s.x; sPos[k + 1] = s.y; sPos[k + 2] = s.z + S.carZ;
    sPos[k + 3] = s.x; sPos[k + 4] = s.y; sPos[k + 5] = s.z + S.carZ - s.len * (0.4 + S.drive);
  });
  streakGeo.attributes.position.needsUpdate = true;
  dust.rotation.y += dt * 0.02;

  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  ScrollTrigger.refresh();
});
