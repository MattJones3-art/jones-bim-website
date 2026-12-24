// The live jobsite: a fictional five-story building, its site and its schedule.
// Units are metres. x = east, y = up, z = south. The building sits on x 0..54, z 0..27.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clamp, lerp, smooth, ease, rng, canvasTex, speckle, Model, vmat, wideFlange, Sched } from './kit.js';

export const DAYS = 182;
const BX = 54, BZ = 27, BAY = 9, FH = 4.2, NF = 5;
const SITE = { x0: -28, x1: 84, z0: -22, z1: 54 };
const steelDay = (k) => 42 + k * 12, glassDay = (k) => 70 + k * 13;
const CRANE = [27, 35], CRH = 40, JIB = 46;

// scroll timeline: t is chapter + progress through it
const KEYS = [
  { t: 0, day: 88, cam: [96, 15, 73], tgt: [27, 14.5, 12], fov: 34, az: 10, el: 21, log: 0, fix: 0 },
  { t: 0.4, day: 96, cam: [90, 17, 76], tgt: [27, 14, 12], fov: 34, az: 14, el: 23, log: 0, fix: 0 },
  { t: 1, day: 3, cam: [74, 24, 62], tgt: [26, 0, 14], fov: 36, az: 32, el: 34, log: 0, fix: 0 },
  { t: 1.45, day: 27, cam: [60, 21, 60], tgt: [26, 0, 14], fov: 36, az: 42, el: 40, log: 0, fix: 0 },
  { t: 2, day: 58, cam: [28, 150, 92], tgt: [28, 0, 23], fov: 36, az: 60, el: 54, log: 1, fix: 0 },
  { t: 2.45, day: 62, cam: [34, 142, 98], tgt: [28, 0, 23], fov: 36, az: 66, el: 55, log: 1, fix: 0 },
  { t: 3, day: 66, cam: [-44, 24, 62], tgt: [26, 13, 13], fov: 38, az: 128, el: 42, log: 0, fix: 0 },
  { t: 3.5, day: 104, cam: [-38, 36, 66], tgt: [26, 16, 13], fov: 38, az: 134, el: 36, log: 0, fix: 0 },
  { t: 4, day: 105, cam: [37.2, 14.1, 25.6], tgt: [41.2, 15.85, 18.2], fov: 58, az: 140, el: 30, log: 0, fix: 0 },
  { t: 4.16, day: 105, cam: [37.2, 14.1, 25.6], tgt: [41.2, 15.85, 18.2], fov: 58, az: 140, el: 30, log: 0, fix: 0 },
  { t: 4.48, day: 105, cam: [37.6, 14.0, 25.4], tgt: [41.1, 15.7, 18.2], fov: 58, az: 140, el: 30, log: 0, fix: 1 },
  { t: 5, day: 158, cam: [92, 24, 80], tgt: [27, 9, 13], fov: 36, az: 158, el: 9, log: 0, fix: 1 },
  { t: 5.5, day: 182, cam: [84, 9, 70], tgt: [26, 9.5, 14], fov: 38, az: 172, el: -2.2, log: 0, fix: 1 },
];
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export function sample(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], v = clamp((t - a.t) / (b.t - a.t)), u = smooth(v), o = { t };
  for (const k of ['fov', 'az', 'el', 'log', 'fix']) o[k] = lerp(a[k], b[k], u);
  o.day = lerp(a.day, b.day, v < 1 && a.day > b.day ? u : v); o.cam = mix3(a.cam, b.cam, u); o.tgt = mix3(a.tgt, b.tgt, u);
  if (a.t === 3.5) { // slip in through the open west side instead of the slab
    const w = smooth(v * 1.6), h = smooth((v - 0.25) / 0.75); o.cam = [lerp(a.cam[0], b.cam[0], h), lerp(a.cam[1], b.cam[1], w), lerp(a.cam[2], b.cam[2], h)];
  }
  if (a.t === 4.48) { const w = smooth(v * 1.5); o.cam = [lerp(a.cam[0], b.cam[0], w), lerp(a.cam[1], b.cam[1], smooth((v - 0.12) / 0.88)), lerp(a.cam[2], b.cam[2], w)]; }
  return o;
}

export class Jobsite {
  constructor(canvas, { low = false } = {}) {
    this.low = low; this.clock = 0; this.day = -1; this.view = { sx: 0, sy: 0 };
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    this.dpr = Math.min(devicePixelRatio || 1, low ? 1.6 : 2);
    this.S = new THREE.Scene(); this.S.fog = new THREE.Fog(0xcfdbe4, 160, 900);
    this.C = new THREE.PerspectiveCamera(36, 1, 0.3, 4000);
    this.sched = []; this.anim = [];
    this.lights(); this.ground(); this.city(); this.building(); this.mep(); this.siteItems(); this.crane(); this.vehicles(); this.crew(); this.overlay();
    this.apply(sample(0), 0);
  }

  // ---------------------------------------------------------------- light and sky
  lights() {
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
    const n = this.low ? 1536 : 3072; sun.shadow.mapSize.set(n, n); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
    const c = sun.shadow.camera; c.left = -78; c.right = 78; c.top = 70; c.bottom = -70; c.near = 1; c.far = 420;
    sun.target.position.set(27, 0, 16); this.S.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd2ea, 0x7a6650, 0.6); this.S.add(this.hemi);
    this.sky = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 } };
    const mk = (tm) => new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: tm, uniforms: this.sky,
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,glow,sunDir;uniform float night;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.03)*.26+n(p*4.1)*.14+n(p*8.3)*.07+n(p*16.)*.03;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.7,y),.6));
      float s=max(dot(v,sunDir),0.);c+=glow*(pow(s,1400.)*9.+pow(s,60.)*.35+pow(s,6.)*.22*(1.-y));
      if(v.y>.015){vec2 p=v.xz/(v.y+.16)*vec2(1.1,1.7);float k=fb(p+fb(p*.7)*.8);float a=smoothstep(.48,.78,k)*smoothstep(.015,.2,v.y);
      vec3 cl=mix(hor*.86,hor*1.05+glow*.3,smoothstep(.45,.9,k));c=mix(c,cl,a*.72);}
      if(v.y>.05){float st=h(floor(v.xz/(v.y+.3)*260.));c+=vec3(step(.9985,st))*night*.5;}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
    const dome = this.dome = mk(true); dome.renderOrder = -10; dome.frustumCulled = false; this.S.add(dome);
    this.envS = new THREE.Scene(); this.envS.add(mk(false));
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(2500, 32), new THREE.MeshBasicMaterial({ color: 0x5f5648 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -40; this.envS.add(gnd); this.envG = gnd.material;
    this.pm = new THREE.PMREMGenerator(this.R); this.envKey = '';
  }
  setSun(az, el) {
    const a = az * Math.PI / 180, e = Math.max(el, 2.5) * Math.PI / 180, d = this.sky.sunDir.value.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const day = smooth((el + 3) / 13), hi = smooth((el - 6) / 30), L = (x, y, u) => new THREE.Color(x).lerp(new THREE.Color(y), clamp(u));
    this.night = 1 - day; this.sky.night.value = smooth(-el / 5);
    this.sky.top.value.copy(L(0x16305c, L(0x4a6c97, 0x2c69ad, hi), day)); this.sky.hor.value.copy(L(0xb98a74, L(0xe9c6a0, 0xc9dbe8, hi * 1.4), day)); this.sky.glow.value.copy(L(0xff8a4a, 0xffe2b0, hi)).multiplyScalar(0.25 + 0.75 * day);
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 200);
    this.sun.color.copy(L(0xff9a58, 0xfff0dc, hi)); this.sun.intensity = lerp(0.12, lerp(2.7, 3.5, hi), smooth((el + 1) / 9));
    this.hemi.intensity = lerp(1.15, 0.62, day); this.hemi.color.copy(L(0x5a74a8, 0xdde4ea, day)); this.S.environmentIntensity = lerp(0.95, 0.6, day);
    this.S.fog.color.copy(this.sky.hor.value).multiplyScalar(0.92); this.R.toneMappingExposure = lerp(1.0, 1.02, day);
    const k = Math.round(az / 12) + '_' + Math.round(el / 4);
    if (k !== this.envKey) { this.envKey = k; this.envG.color.copy(L(0x2a2c36, 0xa39a8b, day)); const o = this.env; this.env = this.pm.fromScene(this.envS, 0, 1, 5000); this.S.environment = this.env.texture; if (o) o.dispose(); }
    if (this.litU) this.litU.value = smooth((this.night - 0.15) / 0.6) * 0.85; if (this.lamps) this.lamps.forEach((m) => (m.opacity = this.night * 0.9));
    if (this.cityLit) this.cityLit.emissiveIntensity = this.night * 0.75;
  }

  // ---------------------------------------------------------------- ground: dirt, excavation, then finished landscape
  ground() {
    const r = rng(7), W = SITE.x1 - SITE.x0, L = SITE.z1 - SITE.z0;
    const dirt = canvasTex(1024, 1024, (x, w, h) => {
      x.fillStyle = '#857563'; x.fillRect(0, 0, w, h);
      speckle(x, w, h, 260, ['#6f604f', '#978672', '#655646', '#a09079'], 30, 110, 0.13, r);
      speckle(x, w, h, 5200, ['#645543', '#a1917b', '#776753', '#574a3b'], 1, 5, 0.35, r);
      speckle(x, w, h, 900, ['#b8a78e', '#cfc2ab', '#5a4a3b'], 1, 3, 0.6, r);
    }, { repeat: [1, 1] });
    const bump = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); speckle(x, w, h, 3000, ['#404040', '#c0c0c0', '#606060', '#a0a0a0'], 1, 9, 0.4, r); }, { repeat: [1, 1], srgb: false });
    const px = this.low ? 10 : 16, cx = (X) => (X - SITE.x0) * px, cz = (Z) => (Z - SITE.z0) * px;
    // worn haul road and tyre tracks
    const wear = canvasTex(W * px, L * px, (x, w, h) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineJoin = 'round'; x.lineCap = 'butt';
      const path = (dx) => { x.beginPath(); x.moveTo(cx(76 + dx), cz(60)); x.lineTo(cx(76 + dx), cz(-14 - dx)); x.lineTo(cx(-20 - dx), cz(-14 - dx)); x.lineTo(cx(-20 - dx), cz(60)); };
      x.filter = 'blur(' + px * 0.35 + 'px)'; x.strokeStyle = '#f00'; x.lineWidth = 6.4 * px; path(0); x.stroke();
      x.fillStyle = '#f00'; x.fillRect(cx(57.5), cz(-2), 13 * px, 31 * px); x.fillRect(cx(-12), cz(39), 34 * px, 13 * px);
      x.globalCompositeOperation = 'lighter'; x.filter = 'blur(1px)'; x.strokeStyle = 'rgba(0,255,0,.45)'; x.lineWidth = 0.55 * px;
      for (const d of [-1.9, -1.1, 1.1, 1.9, -0.8, 1.5]) { path(d); x.stroke(); }
      x.strokeStyle = 'rgba(0,255,0,.28)'; x.lineWidth = 0.5 * px;
      for (let i = 0; i < 26; i++) { const X = -14 + r() * 84, Z = 29 + r() * 9, l = 18 + r() * 26, c = (r() - 0.5) * 14; for (const o of [0, 2.1]) { x.beginPath(); x.moveTo(cx(X), cz(Z + o)); x.quadraticCurveTo(cx(X + l / 2), cz(Z + c + o), cx(X + l), cz(Z + c * 0.4 + o)); x.stroke(); } }
    }, { srgb: false });
    // finished site
    const fin = canvasTex(W * px, L * px, (x, w, h) => {
      const g = (c, X, Z, a, b) => { x.fillStyle = c; x.fillRect(cx(X), cz(Z), a * px, b * px); };
      g('#5c7040', SITE.x0, SITE.z0, W, L); speckle(x, w, h, 9000, ['#4d6035', '#6b804a', '#74884f', '#475a32'], 2, 9, 0.35, r);
      g('#b9b3a7', -5, -5, 64, 37); g('#b9b3a7', 14, 27, 26, 28); g('#a9a397', -5, 34, 64, 3.2);
      x.strokeStyle = 'rgba(90,85,78,.55)'; x.lineWidth = 1.2; for (let X = -5; X <= 59; X += 3) { x.beginPath(); x.moveTo(cx(X), cz(-5)); x.lineTo(cx(X), cz(X >= 14 && X <= 40 ? 54 : 32)); x.stroke(); } for (let Z = 27; Z < 54; Z += 3) { x.beginPath(); x.moveTo(cx(Z < 32 ? -5 : 14), cz(Z)); x.lineTo(cx(Z < 32 ? 59 : 40), cz(Z)); x.stroke(); }
      g('#43464a', 60, -18, 22, 72); g('#43464a', -26, -20, 108, 11); speckle(x, w, h, 0, [], 1, 1, 1, r);
      x.strokeStyle = '#e8e6df'; x.lineWidth = 0.13 * px; for (let Z = -4; Z <= 46; Z += 2.7) { x.beginPath(); x.moveTo(cx(60.5), cz(Z)); x.lineTo(cx(65.6), cz(Z)); x.moveTo(cx(76.4), cz(Z)); x.lineTo(cx(81.5), cz(Z)); x.stroke(); }
    });
    const U = this.gU = { depth: { value: 0 }, fin: { value: 0 }, tFin: { value: fin }, tWear: { value: wear } };
    const geo = new THREE.PlaneGeometry(W, L, this.low ? 112 : 168, this.low ? 76 : 114); geo.rotateX(-Math.PI / 2); geo.translate((SITE.x0 + SITE.x1) / 2, 0, (SITE.z0 + SITE.z1) / 2);
    const mat = new THREE.MeshStandardMaterial({ map: dirt, bumpMap: bump, bumpScale: 2.2, roughness: 0.97 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      const hf = `uniform float depth;uniform float fin;varying vec3 vW;
      float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      float gh(vec2 p){vec2 q=max(vec2(-3.,-3.)-p,p-vec2(57.,30.));float d=max(q.x,q.y)+(nn(p*.35)-.5)*1.6;float pit=1.-smoothstep(-2.6,.4,d);
      float rough=(nn(p*.22)*.5+nn(p*.8)*.22-.36);float inb=1.-smoothstep(-1.,2.5,d);return -depth*pit+rough*mix(.55,.3,pit)*(1.-fin)*(1.-inb*step(depth,.05))-.02;}`;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + hf)
        .replace('#include <beginnormal_vertex>', 'float e=.6;vec3 objectNormal=normalize(vec3(gh(position.xz-vec2(e,0.))-gh(position.xz+vec2(e,0.)),2.*e,gh(position.xz-vec2(0.,e))-gh(position.xz+vec2(0.,e))));')
        .replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.x,gh(position.xz),position.z);vW=transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tFin;uniform sampler2D tWear;' + hf)
        .replace('#include <map_fragment>', `vec2 su=vec2((vW.x-(${SITE.x0}.))/${W}.,1.-(vW.z-(${SITE.z0}.))/${L}.);
        vec3 a=texture2D(map,vW.xz/11.).rgb,b=texture2D(map,vW.zx/37.+.3).rgb;vec3 dc=a*(b/.18)*.62+a*.3;dc=mix(vec3(dot(dc,vec3(.3,.6,.1))),dc,1.12)*1.12;dc*=.75+.5*nn(vW.xz*.09);
        dc=mix(dc,dc*vec3(.62,.58,.55),smoothstep(-.3,-2.2,vW.y));
        vec3 we=texture2D(tWear,su).rgb;dc=mix(dc,vec3(.33,.30,.265)*(.8+.45*nn(vW.xz*2.3)),we.r*.75);dc*=1.-we.g*.5;
        vec3 fc=texture2D(tFin,su).rgb;float k=smoothstep(0.,.16,fin*1.2-nn(vW.xz*.12)*.75-nn(vW.xz*.6)*.25);
        diffuseColor.rgb=mix(dc,fc,k);`);
    };
    const m = this.gm = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.S.add(m);
  }

  // ---------------------------------------------------------------- streets and neighbours (generic, not survey data)
  city() {
    const S = this.S, r = rng(21), g = new THREE.Group(); S.add(g);
    const noiseTex = (base, cols, n, rep) => canvasTex(512, 512, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); speckle(x, w, h, 40, cols, 30, 90, 0.12, r); speckle(x, w, h, n, cols, 0.6, 2.2, 0.5, r); }, { repeat: rep });
    const plane = (w, l, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
    const asp = (a, b) => new THREE.MeshStandardMaterial({ map: noiseTex('#4b4d50', ['#3c3e41', '#5d5f62', '#696b6d'], 3000, [a / 12, b / 12]), roughness: 0.93 });
    const walk = (a, b) => new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#aaa69d'; x.fillRect(0, 0, w, h); speckle(x, w, h, 900, ['#989389', '#b9b5ac'], 1, 4, 0.4, r); x.strokeStyle = '#7f7a71'; x.lineWidth = 3; x.strokeRect(0, 0, w, h); }, { repeat: [a / 2.4, b / 2.4] }), roughness: 0.92 });
    const far = 1500, { x0, x1, z0, z1 } = SITE, SW = 5, RW = 14, X0 = x0 - SW, X1 = x1 + SW, Z0 = z0 - SW, Z1 = z1 + SW;
    const lawn = new THREE.MeshStandardMaterial({ map: noiseTex('#6a7752', ['#57643f', '#7d8a61', '#8b9268'], 3000, [180, 180]), roughness: 1 });
    { const sh = new THREE.Shape([[-far, -far], [far, -far], [far, far], [-far, far]].map((q) => new THREE.Vector2(...q))); sh.holes.push(new THREE.Path([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]].map((q) => new THREE.Vector2(...q)))); const sg = new THREE.ShapeGeometry(sh), u = sg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 14, u.getY(i) / 14); lawn.map.repeat.set(1, 1); const m = new THREE.Mesh(sg, lawn); m.rotation.x = -Math.PI / 2; m.position.y = -0.42; g.add(m); }
    // sidewalk ring
    [[X1 - X0, SW, 28, z0 - SW / 2], [X1 - X0, SW, 28, z1 + SW / 2]].forEach((q) => plane(q[0], q[1], q[2], 0.02, q[3], walk(q[0], q[1])));
    [[x0 - SW / 2], [x1 + SW / 2]].forEach((q) => plane(SW, z1 - z0, q[0], 0.02, 16, walk(SW, z1 - z0)));
    // roads
    const roadsH = [Z0 - RW / 2, Z1 + RW / 2], roadsV = [X0 - RW / 2, X1 + RW / 2];
    roadsV.forEach((x) => plane(RW, 900, x, -0.13, 16, asp(RW, 900))); roadsH.forEach((z) => plane(900, RW, 28, -0.12, z, asp(900, RW)));
    const curb = new Model(), cw = 0.22; [[X1 - X0, cw, 28, Z0], [X1 - X0, cw, 28, Z1]].forEach((q) => curb.box(q[0], 0.3, q[1], 0xb9b5ab, q[2], -0.1, q[3])); [[X0], [X1]].forEach((q) => curb.box(cw, 0.3, Z1 - Z0, 0xb9b5ab, q[0], -0.1, 16)); g.add(curb.mesh());
    const mk = new Model(); const inX = (v) => v > X0 - RW - 3 && v < X1 + RW + 3;
    for (let v = -330; v < 330; v += 9) { roadsH.forEach((z) => { if (!roadsV.some((x) => Math.abs(28 + v - x) < 10)) mk.box(3.2, 0.01, 0.16, 0xd8b23a, 28 + v, -0.1, z); }); roadsV.forEach((x) => { if (!roadsH.some((z) => Math.abs(16 + v - z) < 10)) mk.box(0.16, 0.01, 3.2, 0xd8b23a, x, -0.1, 16 + v); }); }
    roadsV.forEach((x) => roadsH.forEach((z) => { for (let i = -5; i <= 5; i++) { mk.box(0.55, 0.01, 2.6, 0xd9d8d2, x + i * 1.15, -0.09, z + 9.2); mk.box(0.55, 0.01, 2.6, 0xd9d8d2, x + i * 1.15, -0.09, z - 9.2); mk.box(2.6, 0.01, 0.55, 0xd9d8d2, x + 9.2, -0.09, z + i * 1.15); mk.box(2.6, 0.01, 0.55, 0xd9d8d2, x - 9.2, -0.09, z + i * 1.15); } }));
    const mm = mk.mesh(); mm.castShadow = false; g.add(mm);
    // building facades: one texture atlas tile per style, repeated per bay and floor
    const styles = [['#968b7e', '#3c4a57', 0.52, 0.56], ['#7d5a4c', '#33404b', 0.42, 0.56], ['#b7b2a8', '#40505e', 0.72, 0.5], ['#6f7780', '#35485a', 0.86, 0.66], ['#a39b8c', '#3a4651', 0.5, 0.62], ['#5c6068', '#40566a', 0.92, 0.74]];
    const N = styles.length, T = 128, lit = rng(5);
    const atlas = (kind) => canvasTex(T * 4, T * 4 * N, (x) => {
      styles.forEach((s, j) => { for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
        const X = a * T, Y = (j * 4 + b) * T, w = s[2] * T, h = s[3] * T, wx = X + (T - w) / 2, wy = Y + (T - h) / 2;
        if (kind === 'c') { x.fillStyle = s[0]; x.fillRect(X, Y, T, T); x.globalAlpha = 0.09; for (let q = 0; q < 8; q++) { x.fillStyle = q % 2 ? '#000' : '#fff'; x.fillRect(X, Y + q * 16 + lit() * 6, T, 2); } x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(wx - 3, wy - 6, w + 6, h + 9); const gr = x.createLinearGradient(0, wy, 0, wy + h), sh = lit() * 26; gr.addColorStop(0, s[1]); gr.addColorStop(1, `rgb(${70 + sh},${86 + sh},${100 + sh})`); x.fillStyle = gr; x.fillRect(wx, wy, w, h); if (lit() > 0.6) { x.fillStyle = 'rgba(215,208,195,.45)'; x.fillRect(wx, wy, w, h * (0.2 + lit() * 0.5)); } x.fillStyle = s[0]; x.fillRect(wx + w / 2 - 2, wy, 4, h); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(wx - 4, wy + h, w + 8, 4); }
        if (kind === 'r') { x.fillStyle = '#00e800'; x.fillRect(X, Y, T, T); x.fillStyle = '#002c70'; x.fillRect(wx, wy, w, h); }
        if (kind === 'e') { x.fillStyle = '#000'; x.fillRect(X, Y, T, T); if (lit() > 0.62) { x.fillStyle = lit() > 0.4 ? '#ffc878' : '#ffe6bd'; x.globalAlpha = 0.4 + lit() * 0.6; x.fillRect(wx, wy, w, h); x.globalAlpha = 1; } } } });
    }, { srgb: kind !== 'r', aniso: this.low ? 4 : 8 });
    const rm = atlas('r'); const fac = new THREE.MeshStandardMaterial({ map: atlas('c'), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: atlas('e'), emissiveIntensity: 0 }); this.cityLit = fac;
    const walls = [], tops = new Model(), taken = [];
    const quad = (ax, az, bx, bz, y, h, st, u0) => { // wall from a to b, split so the atlas can repeat
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 14.4)), m = Math.max(1, Math.round(h / 14.4)), nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p0 = i / n, p1 = (i + 1) / n, y0 = y + h * j / m, y1 = y + h * (j + 1) / m, v0 = 1 - (st + 1) / N, v1 = 1 - st / N; const P = [[ax + (bx - ax) * p0, y0, az + (bz - az) * p0, 0, v0], [ax + (bx - ax) * p1, y0, az + (bz - az) * p1, 1, v0], [ax + (bx - ax) * p1, y1, az + (bz - az) * p1, 1, v1], [ax + (bx - ax) * p0, y1, az + (bz - az) * p0, 0, v1]]; for (const k of [0, 1, 2, 0, 2, 3]) walls.push([...P[k], nx, nz]); }
    };
    const block = (x, z, w, l, h, st) => { const a = x - w / 2, b = x + w / 2, c = z - l / 2, d = z + l / 2, col = new THREE.Color(styles[st][0]).multiplyScalar(0.7);
      quad(a, d, b, d, -0.4, h, st); quad(b, d, b, c, -0.4, h, st); quad(b, c, a, c, -0.4, h, st); quad(a, c, a, d, -0.4, h, st);
      const y = h - 0.4; tops.box(w, 0.3, l, 0x77746e, x, y - 0.1, z); tops.box(w + 0.5, 1.1, 0.5, col, x, y + 0.35, d); tops.box(w + 0.5, 1.1, 0.5, col, x, y + 0.35, c); tops.box(0.5, 1.1, l, col, a, y + 0.35, z); tops.box(0.5, 1.1, l, col, b, y + 0.35, z);
      const n = 2 + (r() * 3 | 0); for (let i = 0; i < n; i++) tops.box(2 + r() * 4, 1.4 + r() * 1.8, 2 + r() * 4, 0x9a9b9b, x + (r() - 0.5) * w * 0.6, y + 1.1, z + (r() - 0.5) * l * 0.6); if (h > 26) tops.box(w * 0.35, 4.5, l * 0.35, 0x8d8a84, x, y + 2.2, z); };
    const lot = (x, z, w, l, tall) => { const h = (tall ? 24 : 11) + r() * (tall ? 34 : 14), st = (r() * N) | 0; taken.push([x, z, w, l]); if (h > 30 && r() > 0.4) { const p = h * (0.3 + r() * 0.25); block(x, z, w, l, p, st); block(x + (r() - 0.5) * 3, z, w * 0.74, l * 0.74, h, (st + (r() > 0.5 ? 2 : 0)) % N); } else block(x, z, w, l, h, st); };
    const off = RW + 6; for (let ring = 0; ring < (this.low ? 2 : 3); ring++) { const o = off + ring * 40;
      for (let x = X0 - 90; x < X1 + 90;) { const w = 18 + r() * 16; const cxx = x + w / 2; if (!roadsV.some((q) => Math.abs(cxx - q) < w / 2 + 10)) { lot(cxx, Z0 - o - 15, w, 22 + r() * 6, ring > 0 || r() > 0.6); if (ring > 0 || cxx < 40) lot(cxx, Z1 + o + 15, w, 22 + r() * 6, ring > 1); } x += w + 3 + r() * 6; }
      for (let z = Z0; z < Z1;) { const l = 18 + r() * 14, c = z + l / 2; if (c + l / 2 < Z1 + 2) { lot(X0 - o - 15, c, 22 + r() * 6, l, ring > 0 || r() > 0.5); lot(X1 + o + 15, c, 22 + r() * 6, l, ring > 0); } z += l + 3 + r() * 5; } }
    const wg = new THREE.BufferGeometry(), n = walls.length, pa = new Float32Array(n * 3), ua = new Float32Array(n * 2), na = new Float32Array(n * 3); walls.forEach((v, i) => { pa.set(v.slice(0, 3), i * 3); ua.set(v.slice(3, 5), i * 2); na.set([v[5], 0, v[6]], i * 3); });
    wg.setAttribute('position', new THREE.BufferAttribute(pa, 3)); wg.setAttribute('uv', new THREE.BufferAttribute(ua, 2)); wg.setAttribute('normal', new THREE.BufferAttribute(na, 3)); fac.side = THREE.DoubleSide;
    const wm = new THREE.Mesh(wg, fac); wm.receiveShadow = true; g.add(wm); const tp = tops.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); tp.castShadow = false; g.add(tp);
    // trees
    const spots = []; for (let x = X0 - 80; x < X1 + 90; x += 9.5) { spots.push([x, Z0 - RW - 2.5], [x, Z1 + RW + 2.5]); if (x > X0 && x < X1) spots.push([x, z0 - 1.3]); } for (let z = Z0 - 70; z < Z1 + 70; z += 9.5) spots.push([X0 - RW - 2.5, z], [X1 + RW + 2.5, z]);
    for (let i = 0; i < 60; i++) spots.push([48 + r() * 120, Z1 + RW + 7 + r() * 70]);
    const ok = spots.filter(([x, z]) => !roadsV.some((q) => Math.abs(x - q) < 8.5) && !roadsH.some((q) => Math.abs(z - q) < 8.5) && !taken.some((q) => Math.abs(x - q[0]) < q[2] / 2 + 2 && Math.abs(z - q[1]) < q[3] / 2 + 2));
    this.trees(ok.map(([x, z]) => ({ p: [x, 0, z], t: -1, d: 1 })));
    this.trees([[-2, 40], [6, 41], [48, 41], [56, 40], [-10, 30], [-10, 18], [-10, 6], [10, 49], [44, 49], [52, 50], [-18, 44], [-22, 26], [-22, 8]].map(([x, z], i) => ({ p: [x, 0, z], t: 156 + i, d: 5 })));
    // street lamps
    const lp = new Model(), glow = []; for (let x = X0 + 8; x < X1; x += 26) for (const z of [z1 + 4.2, z0 - 4.2]) { lp.cyl(0.09, 7, 0x3a3f45, x, 3.5, z, 'y', 0.06, 8); const s = z > 0 ? 1 : -1; lp.box(0.1, 0.1, 2, 0x3a3f45, x, 7, z + s * 0.9); lp.box(0.3, 0.12, 0.8, 0x3a3f45, x, 6.95, z + s * 1.8); glow.push([x, 6.8, z + s * 1.8]); } g.add(lp.mesh());
    const gt = canvasTex(128, 128, (x) => { const q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,236,200,1)'); q.addColorStop(0.12, 'rgba(255,214,150,.6)'); q.addColorStop(0.45, 'rgba(255,190,110,.12)'); q.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); });
    const gmt = new THREE.PointsMaterial({ map: gt, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow.flat(), 3)); g.add(new THREE.Points(gg, gmt)); this.lamps = [gmt];
    // traffic
    const paints = [0xd5d8da, 0x23262a, 0x7d2b26, 0x2d4a6b, 0x70757b, 0xe7e5de, 0x4b5a48]; this.cars = [];
    const car = (c, suv) => { const m = new Model(); m.rbox(1.86, 0.72, 4.6, c, 0, 0.72, 0); m.rbox(1.66, suv ? 0.78 : 0.62, suv ? 3 : 2.3, 0x14181c, 0, suv ? 1.35 : 1.25, suv ? 0.45 : 0.25); m.rbox(1.5, 0.08, suv ? 2.7 : 1.7, c, 0, suv ? 1.74 : 1.56, suv ? 0.5 : 0.3); m.wheels([-0.86, 0.86], [-1.4, 1.42], 0.34, 0.24); m.box(1.5, 0.14, 0.05, 0xf4f1e6, 0, 0.82, -2.31); m.box(1.6, 0.12, 0.05, 0x8d1c17, 0, 0.9, 2.31); return m.mesh(); };
    const lanes = [['x', roadsH[1] - 3.3, -1], ['x', roadsH[1] + 3.3, 1], ['x', roadsH[0] - 3.3, -1], ['x', roadsH[0] + 3.3, 1], ['z', roadsV[1] - 3.3, 1], ['z', roadsV[1] + 3.3, -1], ['z', roadsV[0] - 3.3, 1], ['z', roadsV[0] + 3.3, -1]];
    lanes.forEach((ln, j) => { for (let k = 0; k < 3; k++) { const m = car(paints[(r() * paints.length) | 0], r() > 0.5); g.add(m); this.cars.push({ m, ln, o: k * 150 + j * 53 + r() * 60, v: 9 }); } });
    void inX;
  }
  trees(items) {
    const r = rng(items.length), leaf = [], nb = this.low ? 11 : 18;
    for (let i = 0; i < nb; i++) { const g = new THREE.IcosahedronGeometry(0.46 + r() * 0.3, 1), p = g.attributes.position, a = r() * 6.3, y = r(), q = Math.sin(Math.acos(2 * y - 1)) * (0.75 + r() * 0.35), v = new THREE.Vector3(), ox = Math.cos(a) * q, oy = 0.75 + (y - 0.4) * 1.9, oz = Math.sin(a) * q; const nrm = g.attributes.normal;
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const n = 1 + 0.17 * Math.sin(v.x * 17 + i) * Math.cos(v.z * 15 + v.y * 13) + 0.1 * Math.sin(v.y * 31 + v.x * 23); v.multiplyScalar(n); v.x += ox; v.y += oy; v.z += oz; p.setXYZ(k, v.x, v.y, v.z); const m = new THREE.Vector3().fromBufferAttribute(nrm, k).multiplyScalar(0.55); m.add(new THREE.Vector3(v.x * 0.5, (v.y - 0.55) * 0.5, v.z * 0.5)).normalize(); nrm.setXYZ(k, m.x, m.y, m.z); } leaf.push(g); }
    const lg = mergeGeometries(leaf), tg = new THREE.CylinderGeometry(0.08, 0.17, 3.4, 7); tg.translate(0, 1.7, 0);
    const cols = [0x5c7340, 0x687d45, 0x506a3b, 0x74874e], sz = items.map(() => 1.25 + r() * 0.75);
    const L = new Sched(lg, new THREE.MeshStandardMaterial({ roughness: 0.95, bumpScale: 6, map: canvasTex(256, 256, (x, w, h) => { const q = rng(4); x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, w, h); speckle(x, w, h, 2600, ['#5e6350', '#fff', '#8b9078', '#f4f7e2'], 1, 4, 0.75, q); }, { repeat: [3, 2] }) }), items.map((e, i) => ({ ...e, p: [e.p[0], 2.6 + sz[i] * 0.55, e.p[2]], s: [sz[i], sz[i] * 1.1, sz[i]], r: r() * 6, c: cols[(r() * 4) | 0], drop: 0 })), { tint: 0 });
    const K = new Sched(tg, new THREE.MeshStandardMaterial({ color: 0x5b4836, roughness: 1 }), items.map((e, i) => ({ ...e, s: [1, 1 + sz[i] * 0.2, 1], drop: 0 })), { tint: 0 }); this.S.add(L.mesh, K.mesh); this.sched.push(L, K);
  }

  // ---------------------------------------------------------------- the building
  building() {
    const add = (g, m, it, o) => { const s = new Sched(g, m, it, o); this.S.add(s.mesh); this.sched.push(s); return s; };
    const steel = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.25 }), conc = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, 256, (x, w, h) => { const r = rng(3); x.fillStyle = '#d6d3cb'; x.fillRect(0, 0, w, h); speckle(x, w, h, 60, ['#bdb9af', '#e4e1d9'], 14, 50, 0.25, r); speckle(x, w, h, 700, ['#a8a49a', '#efece4'], 0.5, 2, 0.5, r); }) });
    const PR = 0x8a4636, GX = [0, 9, 18, 27, 36, 45, 54], GZ = [0, 9, 18, 27], ft = [], cols = [], girders = [], joists = [], decks = [], core = [], edge = [], stair = [];
    GX.forEach((x, i) => GZ.forEach((z, j) => ft.push({ p: [x, -2.35, z], s: [2.8, 0.8, 2.8], t: 17 + (i * 4 + j) * 0.4, d: 2, drop: 2, c: 0xc9c5bb }, { p: [x, -1, z], s: [0.9, 2, 0.9], t: 20 + (i * 4 + j) * 0.4, d: 2, drop: 2, c: 0xc9c5bb })));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) decks.push({ p: [i * 9 + 4.5, -0.1, j * 9 + 4.5], s: [9, 0.24, 9], t: 32 + i * 0.9 + j * 0.3, d: 2, drop: 0.6, c: 0xc4c1b9 });
    for (let k = 0; k < NF; k++) { const y = (k + 1) * FH, t0 = steelDay(k);
      GX.forEach((x, i) => GZ.forEach((z) => cols.push({ p: [x, y - 0.12, z], rz: 0, s: [1, 1, 1], t: t0 + i * 0.75, d: 1.4, drop: 5, c: PR })));
      for (let i = 0; i < 6; i++) { GZ.forEach((z, j) => girders.push({ p: [i * 9 + 4.5, y - 0.13, z], r: Math.PI / 2, s: [1, 1, 8.8], t: t0 + 1.6 + i * 0.85 + j * 0.15, d: 1.2, drop: 5, c: PR })); }
      GX.forEach((x, i) => { for (let j = 0; j < 3; j++) girders.push({ p: [x, y - 0.13, j * 9 + 4.5], s: [1, 1, 8.8], t: t0 + 1.8 + i * 0.8 + j * 0.15, d: 1.2, drop: 5, c: PR }); });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { if (i === 3 && j === 1) continue; for (const o of [3, 6]) joists.push({ p: [i * 9 + o, y - 0.13, j * 9 + 4.5], s: [1, 1, 8.7], t: t0 + 3 + i * 0.95 + j * 0.2, d: 1, drop: 4, c: PR }); decks.push({ p: [i * 9 + 4.5, y - 0.05, j * 9 + 4.5], s: [9.02, 0.16, 9.02], t: t0 + 7.5 + i * 0.7 + j * 0.2, d: 1.5, drop: 2.2, c: k === 4 ? 0xb9bab8 : 0xc2c3c1 }); }
      core.push({ p: [31.5, k * FH + FH / 2, 9.15], s: [9, FH, 0.3], t: 36 + k * 10, d: 5, grow: 1, drop: 0, c: 0xc3bfb5 }, { p: [31.5, k * FH + FH / 2, 17.85], s: [9, FH, 0.3], t: 36 + k * 10, d: 5, drop: 0, c: 0xc3bfb5 }, { p: [27.15, k * FH + FH / 2, 13.5], s: [0.3, FH, 9], t: 36 + k * 10, d: 5, drop: 0, c: 0xbdb9af }, { p: [35.85, k * FH + FH / 2, 13.5], s: [0.3, FH, 9], t: 36 + k * 10, d: 5, drop: 0, c: 0xbdb9af });
      if (k) for (const [a, b, w, l] of [[27, -0.1, 54, 0], [27, 27.1, 54, 0], [-0.1, 13.5, 0, 27], [54.1, 13.5, 0, 27]]) for (const h of [0.55, 1.1]) edge.push({ p: [a, k * FH + h, b], s: [w || 0.05, 0.05, l || 0.05], t: steelDay(k - 1) + 12, d: 1, drop: 0, c: 0xe0b32c, out: glassDay(k) + 1 }); }
    core.push({ p: [31.5, NF * FH + 1.6, 13.5], s: [9.2, 3.2, 9.2], t: 92, d: 4, drop: 3, c: 0xb4b2ab });
    const cg = wideFlange(0.36, 0.36, 0.035, 0.025); cg.translate(0, 0.18, 0); cg.rotateX(Math.PI / 2); cg.scale(1, FH, 1); cg.translate(0, -FH / 2, 0);
    const bx = new THREE.BoxGeometry(1, 1, 1); add(bx, conc, ft); add(cg, steel, cols); add(wideFlange(0.6, 0.24, 0.03, 0.02), steel, girders); add(wideFlange(0.35, 0.16, 0.02, 0.014), steel, joists); add(bx, conc, decks, { tint: 0.5 }); add(bx, conc, core); add(bx, steel, edge, { shadow: false });
    // curtain wall: vision glass, spandrel, fins
    const vis = [], sp = [], fin = [], r = rng(9), PW = 3; const face = [];
    for (let i = 0; i < BX / PW; i++) { face.push([i * PW + 1.5, BZ + 0.28, 0], [i * PW + 1.5, -0.28, Math.PI]); } for (let j = 0; j < BZ / PW; j++) { face.push([BX + 0.28, j * PW + 1.5, Math.PI / 2], [-0.28, j * PW + 1.5, -Math.PI / 2]); }
    for (let k = 0; k < NF; k++) face.forEach(([x, z, a], n) => { const t = glassDay(k) + (n / face.length) * 11, y = k * FH, h = k ? 2.95 : 3.35; vis.push({ p: [x, y + 0.12 + h / 2, z], r: a, s: [PW - 0.09, h, 0.05], t, d: 1.2, drop: 1.5, c: new THREE.Color().setHSL(0.565 + r() * 0.02, 0.24, 0.3 + r() * 0.07), lit: r() < 0.66 ? 0.3 + r() * 0.7 : 0.03 + r() * 0.08 }); sp.push({ p: [x, y + FH - (FH - h) / 2 + 0.06, z], r: a, s: [PW - 0.03, FH - h - 0.05, 0.12], t: t - 0.6, d: 1.2, drop: 1.5, c: 0xcfcbc1 }); fin.push({ p: [x - Math.cos(a) * 1.5, y + FH / 2, z + Math.sin(a) * 1.5], r: a, s: [0.07, FH, 0.34], t: t - 0.2, d: 1.2, drop: 1.5, c: 0x3a3f45 }); });
    [[27, BZ + 0.28, 54.9, 0.4], [27, -0.28, 54.9, 0.4], [BX + 0.28, 13.5, 0.4, 27.2], [-0.28, 13.5, 0.4, 27.2]].forEach((q, i) => sp.push({ p: [q[0], NF * FH + 0.6, q[1]], s: [q[2], 1.15, q[3]], t: 128 + i, d: 2, drop: 2, c: 0xcfcbc1 }));
    for (const [x, z] of [[-0.2, -0.2], [54.2, -0.2], [-0.2, 27.2], [54.2, 27.2]]) for (let k = 0; k < NF; k++) sp.push({ p: [x, k * FH + FH / 2, z], s: [0.55, FH, 0.55], t: glassDay(k) + 11, d: 1.5, drop: 2, c: 0x3a3f45 });
    sp.push({ p: [27, 3.7, 29.6], s: [15, 0.3, 4.4], t: 146, d: 3, drop: 2, c: 0x3a3f45 }); [20.5, 33.5].forEach((x) => sp.push({ p: [x, 1.8, 31.3], s: [0.3, 3.6, 0.3], t: 145, d: 2, drop: 2, c: 0x3a3f45 }));
    const glass = new THREE.MeshStandardMaterial({ roughness: 0.07, metalness: 0.88, envMapIntensity: 1.5 }); this.litU = { value: 0 };
    glass.onBeforeCompile = (s) => { s.uniforms.uLit = this.litU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit;varying float vLit;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=aLit;vL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;varying float vLit;varying vec3 vL;').replace('#include <emissivemap_fragment>', 'float cg=smoothstep(.5,.2,abs(vL.y-.28));float bay=.75+.25*sin(vL.x*9.+vLit*40.);totalEmissiveRadiance+=mix(vec3(1.,.62,.28),vec3(1.,.82,.58),fract(vLit*7.))*vLit*uLit*(.35+.95*cg)*bay;'); };
    const gg = new THREE.BoxGeometry(1, 1, 1); gg.setAttribute('aLit', new THREE.InstancedBufferAttribute(new Float32Array(vis.map((v) => v.lit)), 1));
    add(gg, glass, vis, { tint: 0.6 }); add(bx, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }), sp); add(bx, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.6 }), fin);
    // rooftop units
    const ru = new Model(); ru.rbox(5, 2, 2.6, 0xb8bcbf, 0, 1.2, 0); ru.box(5.1, 0.3, 2.7, 0x6f7478, 0, 0.15, 0); for (const x of [-1.5, 0, 1.5]) ru.cyl(0.55, 0.2, 0x3b3f43, x, 2.25, 0); ru.box(1.6, 1.2, 0.05, 0x7d8286, 1.2, 1.2, 1.32); const rm = vmat; add(ru.geo(), rm, [[8, 7], [17, 7], [44, 7], [8, 20], [17, 20], [46, 20]].map(([x, z], i) => ({ p: [x, NF * FH + 0.05, z], t: 124 + i * 1.6, d: 2, drop: 9 })), { tint: 0.5 });
  }

  // ---------------------------------------------------------------- ceiling with three clashes, level 4, bay 5C
  mep() {
    const g = this.mg = new THREE.Group(); this.S.add(g); const S = this.ceil = 4 * FH - 0.13, galv = new THREE.MeshStandardMaterial({ color: 0xc3c8cb, metalness: 0.75, roughness: 0.38 }), P = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.15 });
    const M = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const d = this.duct = new THREE.Group(); g.add(d); M(new THREE.BoxGeometry(1, 0.5, 17), galv, 0, 0, 0, d); for (let z = -8; z <= 8; z += 1.5) M(new THREE.BoxGeometry(1.07, 0.57, 0.05), galv, 0, 0, z, d); d.position.set(40.5, S - 0.52, 18);
    for (const z of [-3.2, 4.2]) { const t = M(new THREE.CylinderGeometry(0.16, 0.16, 1.7, 20), galv, 1.2, 0, z, d); t.rotation.z = Math.PI / 2; M(new THREE.BoxGeometry(0.62, 0.22, 0.62), P(0xe9e9e6), 2.2, -0.05, z, d); }
    const hang = this.hang = []; for (const z of [11.5, 15.5, 20.4, 25]) for (const x of [39.9, 41.1]) { const o = M(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), galv, x, S - 0.5, z); hang.push(o); } this.trap = [11.5, 15.5, 20.4, 25].map((z) => M(new THREE.BoxGeometry(1.4, 0.05, 0.05), galv, 40.5, S - 0.8, z));
    const pipe = (c, z, y, rr) => { const o = M(new THREE.CylinderGeometry(rr, rr, 17.6, 20), P(c), 45, y, z); o.rotation.z = Math.PI / 2; for (const x of [38, 41.6, 44.2]) { const q = M(new THREE.CylinderGeometry(rr + 0.02, rr + 0.02, 0.1, 20), galv, x, y, z); q.rotation.z = Math.PI / 2; } };
    pipe(0xb23a2e, 21.6, S - 0.46, 0.085); pipe(0x2f6fa8, 22.3, S - 0.46, 0.1); pipe(0xb94b3a, 24.2, S - 0.42, 0.045);
    const tray = P(0xaab0b4); M(new THREE.BoxGeometry(0.5, 0.04, 8.6), tray, 43.4, S - 0.72, 22.5); for (const s of [-0.25, 0.25]) M(new THREE.BoxGeometry(0.03, 0.12, 8.6), tray, 43.4 + s, S - 0.68, 22.5); for (let i = 0; i < 6; i++) { const c = M(new THREE.CylinderGeometry(0.022, 0.022, 8.6, 8), P([0x2d2f33, 0x3b6fa5, 0x2d2f33, 0xc98a2c][i % 4]), 43.22 + i * 0.07, S - 0.67, 22.5); c.rotation.x = Math.PI / 2; }
    // metal deck flutes seen from below
    const fl = new Model(); for (let x = 36.3; x < 45; x += 0.3) fl.box(0.15, 0.07, 9, 0xa3a9ad, x, S - 0.03, 22.5); const f = fl.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.5 })); f.castShadow = false; g.add(f);
    const wl = new THREE.PointLight(0xfff1dc, 60, 16, 1.6); wl.position.set(38.5, 13.4, 23.5); g.add(wl); const wl2 = new THREE.PointLight(0xffffff, 40, 14, 1.6); wl2.position.set(44, 13.4, 15); g.add(wl2); this.wl = [wl, wl2]; wl.userData.i = 26; wl2.userData.i = 26;
    const cm = this.clashM = new THREE.MeshBasicMaterial({ color: 0xff2a1f, transparent: true, opacity: 0.42, depthWrite: false, depthTest: false, toneMapped: false }); this.clash = [[40.5, S - 0.42, 18], [40.5, S - 0.46, 21.6], [40.5, S - 0.46, 22.3]].map((p, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(i ? 0.24 : 0.42, 24, 16), cm); o.position.set(...p); g.add(o); return o; });
  }
  setFix(u) { const S = this.ceil, k = smooth(u), y = lerp(S - 0.52, S - 0.93, k); this.duct.position.y = y; const b = y - 0.27, h = S - b; this.hang.forEach((o) => { o.scale.y = h; o.position.y = S - h / 2; }); this.trap.forEach((o) => (o.position.y = b)); this.clashM.opacity = 0.42 * (1 - smooth((u - 0.35) / 0.4)); }

  // ---------------------------------------------------------------- fence, trailers, laydown
  siteItems() {
    const { x0, x1, z0, z1 } = SITE, g = this.temp = new THREE.Group(); this.S.add(g);
    const ft = canvasTex(128, 128, (x) => { x.clearRect(0, 0, 128, 128); x.strokeStyle = 'rgba(190,196,202,.95)'; x.lineWidth = 3; for (let i = -128; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); } });
    const post = new Model(), run = (ax, az, bx, bz, screen) => { const L = Math.hypot(bx - ax, bz - az), t = ft.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(L * 1.6, 3.4); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.1), screen ? new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.95, side: 2 }) : new THREE.MeshStandardMaterial({ map: t, transparent: true, side: 2, roughness: 0.6, metalness: 0.3, depthWrite: false })); m.position.set((ax + bx) / 2, 1.15, (az + bz) / 2); m.rotation.y = -Math.atan2(bz - az, bx - ax); m.receiveShadow = true; g.add(m); for (let i = 0; i <= L; i += 3) post.cyl(0.035, 2.25, 0x9ba1a6, ax + (bx - ax) * i / L, 1.12, az + (bz - az) * i / L, 'y', 0.035, 6); post.strut([ax, 2.2, az], [bx, 2.2, bz], 0.05, 0x9ba1a6); };
    run(x0, z0, x1, z0); run(x1, z0, x1, z1); run(x1, z1, 80.5, z1); run(71.5, z1, -15.5, z1, 1); run(-24.5, z1, x0, z1); run(x0, z1, x0, z0);
    // gates
    for (const x of [76, -20]) { for (const s of [-4.6, 4.6]) post.rbox(0.35, 3, 0.35, 0xe2b51f, x + s, 1.5, z1); } g.add(post.mesh());
    const tr = new Model(); const trailer = (x, z, l, c, ry = 0) => { const a = Math.cos(ry), b = Math.sin(ry), at = (u, v) => [x + u * a + v * b, z - u * b + v * a]; const B = (w, h, d, col, u, y, v) => { const [X, Z] = at(u, v); tr.box(w, h, d, col, X, y, Z, 0, ry); }; B(l, 2.7, 3.4, c, 0, 2, 0); B(l + 0.3, 0.16, 3.7, 0x8f9498, 0, 3.42, 0); B(l, 0.55, 3, 0x3e4246, 0, 0.35, 0); for (let u = -l / 2 + 1.6; u < l / 2 - 1; u += 2.6) B(1.2, 0.95, 0.06, 0x26313a, u, 2.25, 1.72); B(0.95, 2.05, 0.08, 0x54606a, l / 2 - 1, 1.7, 1.73); B(2, 0.12, 1.4, 0x8a7a5d, l / 2 - 1, 0.62, 2.5); B(1.6, 0.9, 1.1, 0xb9bdbf, -l / 4, 3.9, 0); };
    trailer(-2, 45, 17, 0xd9d6cd); trailer(15.5, 45, 12, 0xcfd3d4);
    const box = (x, z, c, ry = 0) => { tr.box(6.1, 2.6, 2.45, c, x, 1.4, z, 0, ry); for (let u = -2.9; u <= 2.9; u += 0.29) for (const s of [-1, 1]) tr.box(0.12, 2.3, 0.05, new THREE.Color(c).multiplyScalar(0.82), x + u, 1.4, z + s * 1.24); tr.box(6.2, 0.14, 2.5, new THREE.Color(c).multiplyScalar(0.7), x, 2.68, z); }; box(28.5, 46.5, 0x2c5d86); box(28.5, 43.6, 0x9a4630); box(36, 46.5, 0x4d6a52);
    for (let i = 0; i < 4; i++) { tr.rbox(1.15, 2.3, 1.15, 0x2a6fa0, 43.5 + i * 1.5, 1.2, 47); tr.rbox(1.2, 0.2, 1.2, 0xe6e8e8, 43.5 + i * 1.5, 2.4, 47); }
    const dump = (x, z, c) => { tr.box(6.5, 0.15, 2.3, c, x, 0.3, z); for (const s of [-1, 1]) { tr.box(6.5, 1.7, 0.1, c, x, 1.1, z + s * 1.15, 0.0); for (let u = -3; u <= 3; u += 1) tr.box(0.12, 1.7, 0.16, new THREE.Color(c).multiplyScalar(0.8), x + u, 1.1, z + s * 1.2); } tr.box(0.1, 1.7, 2.3, c, x - 3.2, 1.1, z); tr.box(0.1, 1.7, 2.3, c, x + 3.2, 1.1, z); tr.box(6, 0.8, 2, 0x8a7d69, x, 1.2, z); }; dump(-9, 24, 0x3a6a48); dump(-9, 20.5, 0x3a6a48);
    for (let i = 0; i < 9; i++) { tr.box(3.4, 0.45, 0.5, 0xc7c3b9, 42 + i * 3.6, 0.22, 51.6); tr.box(3.4, 0.4, 0.22, 0xc7c3b9, 42 + i * 3.6, 0.62, 51.6); }
    g.add(tr.mesh());
    // steel laydown: shrinks as the frame goes up
    const wf = wideFlange(0.6, 0.24, 0.03, 0.02), it = []; for (let s = 0; s < 4; s++) for (let l = 0; l < 3; l++) for (let i = 0; i < 6; i++) it.push({ p: [60 + (s % 2) * 5.4 + i * 0.42, 0.85 + l * 0.68, 5 + (s >> 1) * 11], s: [1, 1, 8.8], t: 38 + s, d: 1, drop: 0, c: 0x8a4636, out: 98 - (s * 18 + l * 6 + i) * 0.55 });
    const L = new Sched(wf, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.25 }), it, { tint: 0 }); this.S.add(L.mesh); this.sched.push(L);
    const gl = []; for (let i = 0; i < 7; i++) gl.push({ p: [60 + (i % 4) * 2.6, 1.1, -0.5 + (i >> 2) * 3], s: [2.2, 1.9, 1.3], t: 68 + i, d: 1, drop: 0, c: 0xb59a6c, out: 132 - i * 5 }); const G = new Sched(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), gl, { tint: 0 }); this.S.add(G.mesh); this.sched.push(G);
    // spoil pile
    const sg = new THREE.SphereGeometry(1, 40, 20, 0, 6.3, 0, 1.57), p = sg.attributes.position, rr = rng(2), ph = [rr() * 6, rr() * 6]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(x * 7 + ph[0]) * Math.cos(z * 6 + ph[1]) + 0.05 * Math.sin(x * 19) * Math.sin(z * 17); p.setXYZ(i, x * n, Math.pow(y, 1.25) * n, z * n); } sg.computeVertexNormals(); this.spoil = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: this.gm.material.map.clone(), roughness: 1 })); this.spoil.material.map.repeat.set(3, 1.5); this.spoil.material.color.setHex(0xd2c6b6); this.spoil.castShadow = this.spoil.receiveShadow = true; this.spoil.position.set(8, -0.1, 36.5); this.S.add(this.spoil);
  }

  // ---------------------------------------------------------------- tower crane
  crane() {
    const Y = 0xe4b21c, g = this.cr = new THREE.Group(); g.position.set(CRANE[0], 0, CRANE[1]); this.S.add(g);
    const b = new Model(); b.box(6.5, 1, 6.5, 0xbdb9af, 0, 0.3, 0); g.add(b.mesh());
    const seg = new Model(), h = 2.2, w = 0.95, c = 0.17, d = 0.09; for (const x of [-w, w]) for (const z of [-w, w]) seg.box(c, h, c, Y, x, h / 2, z);
    for (const s of [-w, w]) { seg.strut([-w, 0, s], [w, h / 2, s], d, Y); seg.strut([w, h / 2, s], [-w, h, s], d, Y); seg.strut([s, 0, -w], [s, h / 2, w], d, Y); seg.strut([s, h / 2, w], [s, h, -w], d, Y); seg.box(w * 2, d, d, Y, 0, 0, s); seg.box(d, d, w * 2, Y, s, 0, 0); }
    const n = Math.round(CRH / h); this.mast = new Sched(seg.geo(), vmat, Array.from({ length: n }, (_, i) => ({ p: [0, 0.8 + i * h, 0], t: 30 + i * 0.35, d: 0.6, drop: 0, out: 146 })), { tint: 0 }); g.add(this.mast.mesh); this.sched.push(this.mast);
    const top = this.slew = new THREE.Group(); top.position.y = 0.8 + n * h; g.add(top); const m = new Model();
    m.cyl(1.35, 0.7, 0x3c4146, 0, 0.3, 0, 'y', 1.35, 24); m.rbox(1.5, 2.1, 2, 0xe9e7e0, 1.6, 1.4, 1.5); m.box(1.55, 1.1, 1.6, 0x1d262d, 1.65, 1.65, 1.65);
    // jib along +x
    const J = (x) => 1.9 - (x / JIB) * 0.5, st = 1.9; for (let x = 1; x < JIB - 0.5; x += st) { const e = Math.min(x + st, JIB), y0 = 0.9, yt = y0 + J(x), y2 = y0 + J(e), mx = (x + e) / 2; for (const s of [-0.7, 0.7]) { m.strut([x, y0, s], [e, y0, s], 0.13, Y); m.strut([x, y0, s], [mx, (yt + y2) / 2, 0], 0.075, Y); m.strut([mx, (yt + y2) / 2, 0], [e, y0, s], 0.075, Y); } m.strut([x, y0, -0.7], [x, y0, 0.7], 0.075, Y); m.strut([x, y0, -0.7], [e, y0, 0.7], 0.06, Y); m.strut([mx - st / 2, yt, 0], [mx + st / 2, y2, 0], 0.15, Y); }
    for (let x = -1; x > -13; x -= 2) { for (const s of [-0.7, 0.7]) { m.strut([x, 0.9, s], [x - 2, 0.9, s], 0.15, Y); m.strut([x, 2, s], [x - 2, 2, s], 0.06, Y); m.strut([x, 0.9, s], [x, 2, s], 0.06, Y); } m.strut([x, 0.9, -0.7], [x - 2, 0.9, 0.7], 0.07, Y); } m.box(2.6, 2.4, 1.3, 0x8f8b83, -11.5, 0.2, 0); m.box(2.4, 1.2, 1.2, 0x59606a, -8, 1.6, 0);
    m.strut([0, 1, -0.7], [0, 7.5, 0], 0.2, Y); m.strut([0, 1, 0.7], [0, 7.5, 0], 0.2, Y); m.strut([1.2, 1, 0], [0, 7.5, 0], 0.14, Y); m.strut([0, 7.4, 0], [JIB * 0.66, 0.9 + J(JIB * 0.66), 0], 0.07, 0x44484d); m.strut([0, 7.4, 0], [JIB * 0.33, 0.9 + J(JIB * 0.33), 0], 0.07, 0x44484d); m.strut([0, 7.4, 0], [-12.5, 1.1, 0], 0.08, 0x44484d); top.add(m.mesh());
    const tr = new Model(); tr.box(1.6, 0.3, 1.7, 0x3a3f45, 0, 0.7, 0); this.trol = tr.mesh(); top.add(this.trol); this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshStandardMaterial({ color: 0x25282b })); top.add(this.rope); const hk = new Model(); hk.rbox(0.5, 0.9, 0.35, Y, 0, 0, 0); hk.cyl(0.12, 0.4, 0x2b2e32, 0, -0.6, 0); this.hook = hk.mesh(); top.add(this.hook);
    const lg = wideFlange(0.6, 0.24, 0.03, 0.02); lg.scale(1, 1, 8.8); this.load = new THREE.Group(); const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x3fae5c, roughness: 0.6 })); lm.position.y = -3.4; lm.castShadow = true; this.load.add(lm); const sl = new Model(); sl.strut([0, -0.7, 0], [0, -3.4, 2.6], 0.03, 0x25282b); sl.strut([0, -0.7, 0], [0, -3.4, -2.6], 0.03, 0x25282b); this.load.add(sl.mesh()); top.add(this.load);
  }
  craneTick(day, T) {
    const on = day > 34 && day < 145; this.cr.visible = day > 28 && day < 147; this.slew.visible = day > 41 && day < 145; if (!on || !this.slew.visible) return;
    const k = clamp(Math.floor((day - 42) / 12), 0, 4), pr = clamp((day - steelDay(k)) / 10), setX = lerp(5, 50, pr), setZ = 9, topY = Math.min((k + 1) * FH, NF * FH), H = this.slew.position.y;
    const pick = [63, 10], a = (x, z) => Math.atan2(-(z - CRANE[1]), x - CRANE[0]), rr = (x, z) => Math.hypot(x - CRANE[0], z - CRANE[1]), aP = a(...pick), rP = Math.min(rr(...pick), JIB - 2); let aS = a(setX, setZ); const rS = rr(setX, setZ);
    const u = (T / 22) % 1, f = (p, q) => smooth((u - p) / (q - p)); let w, y, ld = false; const hi = topY + 7;
    if (u < 0.12) { w = 0; y = lerp(hi, 5.5, f(0, 0.12)); } else if (u < 0.26) { w = 0; y = lerp(5.5, hi, f(0.12, 0.26)); ld = true; } else if (u < 0.52) { w = f(0.26, 0.52); y = hi; ld = true; } else if (u < 0.62) { w = 1; y = lerp(hi, topY + 4.1, f(0.52, 0.62)); ld = true; } else if (u < 0.72) { w = 1; y = lerp(topY + 4.1, hi, f(0.62, 0.72)); } else { w = 1 - f(0.72, 1); y = hi; }
    if (day > 102) ld = false;
    this.slew.rotation.y = lerp(aP, aS, w); const R = lerp(rP, rS, smooth(w)); this.trol.position.x = R; const hy = y - H; this.hook.position.set(R, hy, 0); this.rope.position.set(R, (hy + 0.6) / 2, 0); this.rope.scale.y = Math.max(0.1, 0.6 - hy); this.load.position.set(R, hy, 0); this.load.rotation.y = -this.slew.rotation.y + lerp(0, Math.PI / 2, w); this.load.visible = ld;
  }

  // ---------------------------------------------------------------- equipment
  vehicles() {
    const S = this.S, Y = 0xe0a81c, V = this.V = []; const put = (m, x, z, ry, a, b, fn) => { m.position.set(x, 0, z); m.rotation.y = ry; S.add(m); V.push({ m, a, b, fn, x, z, ry }); return m; };
    const excavator = () => { const g = new THREE.Group(), b = new Model(); for (const s of [-1.25, 1.25]) { b.rbox(0.62, 0.95, 4.3, 0x26282b, s, 0.5, 0); for (let z = -2; z <= 2; z += 0.32) b.box(0.66, 0.06, 0.14, 0x3c3f43, s, 0.99, z); } b.box(2, 0.5, 2.4, 0x3a3d41, 0, 0.75, 0); g.add(b.mesh()); const t = new THREE.Group(); t.position.y = 1.1; g.add(t); const m = new Model(); m.rbox(2.7, 1.15, 3.3, Y, 0, 0.75, 0.7); m.rbox(2.6, 0.9, 0.9, 0x3b3e42, 0, 0.7, 2.5); m.rbox(1.05, 1.75, 1.7, 0x20272d, -0.8, 1.5, -0.7); m.box(1.1, 0.1, 1.75, Y, -0.8, 2.42, -0.7); m.cyl(0.07, 0.7, 0x222222, 0.8, 1.7, 1.2); t.add(m.mesh()); const bm = new THREE.Group(); bm.position.set(0.25, 0.9, -0.9); t.add(bm); const q = new Model(); q.strut([0, 0, 0], [0, 2.5, -2.4], 0.5, Y); q.strut([0, 2.4, -2.2], [0, 2.3, -5.2], 0.44, Y); q.strut([0.3, 0.2, -0.6], [0.3, 2.4, -2.6], 0.14, 0xc9ced2); bm.add(q.mesh()); const st = new THREE.Group(); st.position.set(0, 2.3, -5.1); bm.add(st); const w = new Model(); w.strut([0, 0.5, 0.35], [0, -2.7, -0.5], 0.36, Y); w.strut([0, 0.9, 1.6], [0, 0.6, 0.3], 0.12, 0xc9ced2); w.rbox(1.15, 0.95, 0.9, 0x43474b, 0, -3.1, -0.35, 0.5); for (let i = -2; i <= 2; i++) w.box(0.1, 0.3, 0.1, 0x8b8f93, i * 0.24, -3.6, 0.1); st.add(w.mesh()); g.userData = { t, bm, st }; return g; };
    const dig = (o, T) => { const { t, bm, st } = o.m.userData, u = (T / 9 + o.x * 0.13) % 1; t.rotation.y = u < 0.35 ? 0 : u < 0.5 ? smooth((u - 0.35) / 0.15) * 1.7 : u < 0.7 ? 1.7 : (1 - smooth((u - 0.7) / 0.2)) * 1.7; bm.rotation.x = u < 0.35 ? -0.28 + 0.3 * Math.sin(u / 0.35 * 3.14) * -1 : 0.12; st.rotation.x = u < 0.35 ? lerp(-0.7, 0.55, u / 0.35) : u < 0.6 ? 0.55 : -0.7; };
    const dy = (o, day) => { o.m.position.y = -this.gU.depth.value; }; put(excavator(), 14, 10, 0.6, 2, 19, (o, T, d) => { dig(o, T); dy(o, d); }); put(excavator(), 38, 17, -1.9, 2, 21, (o, T, d) => { dig(o, T + 3); dy(o, d); });
    const cab = (m, c, z = 0) => { m.rbox(2.35, 1.6, 1.5, c, 0, 1.95, z); m.rbox(2.2, 1.05, 1.5, c, 0, 1.35, z - 1.3); m.box(2.1, 0.8, 0.06, 0x182027, 0, 2.25, z - 0.76); m.box(2.38, 0.65, 0.85, 0x182027, 0, 2.25, z - 0.1); m.box(1.7, 0.7, 0.08, 0x2c3034, 0, 1.35, z - 2.07); m.box(2.35, 0.25, 0.25, 0xbfc3c6, 0, 0.75, z - 2.1); m.cyl(0.08, 1.7, 0xc9cdd0, 1.05, 2.6, z + 0.85); };
    const dumpT = (c) => { const m = new Model(); cab(m, c, -2.6); m.box(1, 0.35, 8, 0x2a2d30, 0, 0.9, 0.6); m.box(2.4, 0.15, 4.9, 0x6c7276, 0, 1.35, 1.7); for (const s of [-1.2, 1.2]) { m.box(0.1, 1.35, 4.9, 0x7c8286, s, 2, 1.7); for (let z = -0.4; z < 4.2; z += 0.9) m.box(0.16, 1.35, 0.1, 0x62686c, s, 2, z); } m.box(2.4, 1.5, 0.1, 0x7c8286, 0, 2.05, -0.75); m.box(2.4, 1.2, 0.1, 0x7c8286, 0, 1.95, 4.15); m.rbox(2.2, 1.2, 4.6, 0x7a6048, 0, 2.05, 1.7); m.wheels([-1.05, 1.05], [-4.1, 1.5, 2.8], 0.52, 0.42); return m.mesh(); };
    const flat = (load) => { const m = new Model(); cab(m, 0xb03a2c, -6.8); m.box(1, 0.35, 5, 0x2a2d30, 0, 0.9, -5.8); m.box(2.5, 0.28, 12.4, 0x4a4037, 0, 1.4, 1.6); m.box(0.9, 0.4, 12, 0x2a2d30, 0, 1.1, 1.6); m.wheels([-1.05, 1.05], [-8.3, -5.2, -4, 5, 6.3], 0.52, 0.42); if (load) for (let l = 0; l < 2; l++) for (let i = -2; i <= 2; i++) { m.box(0.24, 0.05, 9.5, 0x8a4636, i * 0.42, 1.6 + l * 0.65, 1.8); m.box(0.05, 0.5, 9.5, 0x7a3c2e, i * 0.42, 1.85 + l * 0.65, 1.8); m.box(0.24, 0.05, 9.5, 0x8a4636, i * 0.42, 2.1 + l * 0.65, 1.8); } return m.mesh(); };
    const mixer = () => { const m = new Model(); cab(m, 0xe7e5de, -2.8); m.box(1, 0.35, 8.4, 0x2a2d30, 0, 0.9, 0.7); m.add(new THREE.CylinderGeometry(0.8, 1.3, 2.6, 20), 0xe7e5de, 0, 2.6, 2.9, Math.PI / 2 - 0.18); m.add(new THREE.CylinderGeometry(1.3, 0.75, 1.9, 20), 0xc0452f, 0, 2.3, 0.75, Math.PI / 2 - 0.18); m.box(0.9, 0.12, 1.6, 0x6c7276, 0, 2, 4.9, 0.5); m.wheels([-1.05, 1.05], [-4.3, 1.6, 2.9], 0.52, 0.42); return m.mesh(); };
    // the haul loop: in at the east gate, around the north side, out at the west gate
    const PTS = [[76, 74], [76, -14], [-20, -14], [-20, 74]], LEN = [88, 96, 88], TOT = 272; this.loop = PTS; const along = (o, s) => { s = ((s % TOT) + TOT) % TOT; let i = 0; while (s > LEN[i]) s -= LEN[i++]; const a = PTS[i], b = PTS[i + 1], u = s / LEN[i], R = 7, dirs = [0, Math.PI / 2, Math.PI]; let x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), h = dirs[i]; const left = LEN[i] - s; if (left < R && i < 2) { const k = 0.5 * (1 - left / R); h = lerp(dirs[i], dirs[i + 1], k); x -= i === 0 ? k * k * 6 : 0; z += i === 1 ? k * k * 6 : 0; } if (s < R && i > 0) { const k = 0.5 + 0.5 * s / R; h = lerp(dirs[i - 1], dirs[i], k); z += i === 1 ? (1 - k) * (1 - k) * 6 : 0; x += i === 2 ? (1 - k) * (1 - k) * 6 : 0; } o.m.position.set(x, 0, z); o.m.rotation.y = h; };
    const tr = (m, a, b, off) => put(m, 0, 0, 0, a, b, (o, T) => along(o, T * 5.5 + off)); tr(dumpT(0xd8d6cf), 2, 24, 20); tr(dumpT(0x33527a), 2, 24, 110); tr(dumpT(0xd8d6cf), 2, 24, 200); tr(mixer(), 17, 108, 60); tr(mixer(), 24, 112, 180); tr(flat(1), 38, 100, 130);
    put(flat(1), 74, 8, 0, 36, 98); // truck being unloaded
    const lift = (h, c) => { const m = new Model(); m.rbox(2.2, 0.7, 3.2, c, 0, 0.85, 0); m.wheels([-1.05, 1.05], [-1.1, 1.1], 0.5, 0.38); m.rbox(1.9, 1, 2.4, c, 0, 1.6, 0.4); m.strut([0, 1.9, 1.2], [0, h * 0.62, -2.2], 0.32, 0xe7e5de); m.strut([0, h * 0.6, -2.1], [0, h, -4.6], 0.24, c); m.box(2.2, 0.1, 1.1, 0x55595d, 0, h - 0.4, -5.2); for (const s of [-1.1, 1.1]) m.box(0.06, 1.1, 1.1, c, s, h + 0.15, -5.2); m.box(2.2, 0.06, 0.06, c, 0, h + 0.7, -5.75); m.box(2.2, 0.06, 0.06, c, 0, h + 0.7, -4.65); return m.mesh(); };
    put(lift(11, 0xd9622b), 47, 34, 0.1, 50, 138); put(lift(7, 0xd9622b), 61, 21, 1.6, 70, 136); put(lift(13, 0x2f6ea5), -8, 12, -1.6, 74, 140);
    const tele = () => { const m = new Model(); m.rbox(2, 0.9, 4.6, Y, 0, 1.1, 0); m.wheels([-1.1, 1.1], [-1.5, 1.5], 0.62, 0.45); m.rbox(0.9, 1.2, 1.5, 0x222a30, -0.55, 2, 0.1); m.strut([0.55, 2, 2.2], [0.55, 2.5, -4], 0.36, Y); m.box(1.2, 1, 0.1, 0x2e3135, 0.4, 2, -4.2); for (const s of [0, 0.8]) m.box(0.12, 0.08, 1.4, 0x2e3135, s, 1.6, -4.9); m.box(1.5, 0.7, 1.2, 0xb59a6c, 0.4, 2, -4.9); return m.mesh(); }; put(tele(), 64, 34, 0.9, 40, 150);
    // stair tower scaffold on the west end
    const sc = new Model(); for (let y = 0; y < 21; y += 2.1) { for (const x of [0, 1.8]) for (const z of [0, 2.6, 5.2]) sc.cyl(0.035, 2.1, 0xb4b9bd, x, y + 1.05, z, 'y', 0.035, 6); for (const x of [0, 1.8]) { sc.strut([x, y + 1, 0], [x, y + 1, 5.2], 0.05, 0xb4b9bd); } sc.box(1.7, 0.06, 5.2, 0xa88a5a, 0.9, y + 2.05, 2.6); sc.strut([1.8, y, 0], [1.8, y + 2.1, 5.2], 0.04, 0xb4b9bd); } const sm = sc.mesh(); put(sm, 5, 27.9, Math.PI / 2, 58, 136);
  }

  crew() {
    const parts = [[new THREE.CapsuleGeometry(0.15, 0.55, 3, 8), 0x2d3850, 0.45], [new THREE.CapsuleGeometry(0.21, 0.36, 3, 10), 0xe8641c, 1.12], [new THREE.SphereGeometry(0.125, 10, 8), 0xb98562, 1.56], [new THREE.SphereGeometry(0.165, 12, 6, 0, 6.3, 0, 1.6), 0xf2f0e8, 1.6]].map(([g, c, y]) => { g.translate(0, y, 0); return [g, c]; });
    const r = rng(12), P = this.P = []; const at = (x, y, z, a, b) => P.push({ x, y, z, a, b, r: r() * 6.3, s: 0.95 + r() * 0.12 });
    for (let i = 0; i < 9; i++) at(4 + r() * 46, -2.6, 3 + r() * 20, 15, 29); for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) at(2 + r() * 50, k * FH + 0.03, r() > 0.5 ? 1 + r() * 7 : 19 + r() * 7, steelDay(k) - (k ? 1 : 3), k === 4 ? 150 : steelDay(k + 1) + 6); for (let i = 0; i < 14; i++) at(-6 + r() * 70, 0, 29 + r() * 11, 2, 150); for (let i = 0; i < 5; i++) at(57 + r() * 3, 0, 2 + r() * 24, 36, 130); at(66, 0, 48, 0, 150); at(-13, 0, 49, 0, 150);
    this.crewM = parts.map(([g, c]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), P.length); m.castShadow = true; m.frustumCulled = false; this.S.add(m); return m; });
  }
  crewTick(day, T) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(); let n = 0; for (const p of this.P) { if (day < p.a || day > p.b) continue; const w = Math.sin(T * 0.4 + p.r), a = p.r + Math.sin(T * 0.3 + p.r) * 0.8; V.set(p.x + w * 0.5, p.y < -1 ? -this.gU.depth.value : p.y, p.z + Math.cos(T * 0.33 + p.r) * 0.4); M.compose(V, Q.setFromEuler(E.set(0, a, 0)), S.setScalar(p.s * 1.05)); this.crewM.forEach((m) => m.setMatrixAt(n, M)); n++; } this.crewM.forEach((m) => { m.count = n; m.instanceMatrix.needsUpdate = true; }); }

  // ---------------------------------------------------------------- logistics overlay
  overlay() {
    const g = this.og = new THREE.Group(); this.S.add(g); this.om = []; const mat = (c, o, ex = {}) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: 2, toneMapped: false, ...ex }); m.userData.o = o; this.om.push(m); return m; }; const M = (geo, m, x, y, z, ro) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = ro; g.add(o); return o; };
    const rg = new THREE.RingGeometry(JIB - 0.45, JIB + 0.45, 128); rg.rotateX(-Math.PI / 2); M(rg, mat(0xffd400, 1), CRANE[0], 0.6, CRANE[1], 22); const dg = new THREE.CircleGeometry(JIB, 96); dg.rotateX(-Math.PI / 2); M(dg, mat(0xffd400, 0.1), CRANE[0], 0.5, CRANE[1], 20);
    const hat = canvasTex(64, 64, (x) => { x.fillStyle = 'rgba(224,38,26,.45)'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ff3a2c'; x.lineWidth = 12; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o, 64); x.lineTo(o + 64, 0); x.stroke(); } }, { repeat: [44, 2] }); M(new THREE.PlaneGeometry(112, 5).rotateX(-Math.PI / 2), mat(0xffffff, 0.9, { map: hat }), 28, 0.7, 56.5, 21);
    const box = (x, z, w, l, c) => M(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mat(c, 0.42), x, 0.55, z, 21); box(64.2, 13, 13, 31, 0x3f9be8); box(6, 45.4, 36, 8, 0xffffff);
    const ar = canvasTex(64, 128, (x) => { x.clearRect(0, 0, 64, 128); x.strokeStyle = '#fff'; x.lineWidth = 13; x.lineJoin = 'round'; x.beginPath(); x.moveTo(10, 88); x.lineTo(32, 44); x.lineTo(54, 88); x.stroke(); }); this.arrows = []; const L = [[76, 59], [76, -14], [-20, -14], [-20, 59]]; for (let i = 0; i < 3; i++) { const a = L[i], b = L[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) - (i === 1 ? 0 : 0), t = ar.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, Math.round(len / 8)); t.needsUpdate = true; this.arrows.push(t); const geo = new THREE.PlaneGeometry(4, len); geo.rotateX(-Math.PI / 2); geo.rotateY([0, Math.PI / 2, Math.PI][i]); M(geo, mat(0x4be08a, 0.95, { map: t }), (a[0] + b[0]) / 2, 0.6, (a[1] + b[1]) / 2, 21); }
  }
  static LABELS = { gateIn: [76, 1, 54], gateOut: [-20, 1, 54], lay: [64.2, 1, 6], office: [3, 1, 46], radius: [CRANE[0] - JIB * 0.71, 1, CRANE[1] - JIB * 0.71], walk: [52, 1, 56.5], c1: [40.5, 16.25, 18.2], c2: [40.5, 16.21, 21.6], c3: [40.5, 16.21, 22.35] };
  project(p) { const v = new THREE.Vector3(...p).project(this.C); return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, ok: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; }

  // ---------------------------------------------------------------- state
  resize(w, h) { this.w = w; this.h = h; this.R.setPixelRatio(this.dpr); this.R.setSize(w, h, false); this.C.aspect = w / h; }
  setDay(day) {
    if (Math.abs(day - this.day) < 1e-3) return; this.day = day; this.sched.forEach((s) => s.update(day));
    this.gU.depth.value = 2.75 * smooth((day - 3) / 14) * (1 - smooth((day - 28) / 4)); this.gU.fin.value = clamp((day - 146) / 22);
    this.temp.visible = day < 153; this.mg.visible = day > 74 && day < 118; const sp = smooth((day - 4) / 14) * (1 - 0.95 * smooth((day - 28) / 6)); this.spoil.visible = sp > 0.03; this.spoil.scale.set(11 * (0.5 + 0.5 * sp), 4.4 * sp, 5 * (0.5 + 0.5 * sp));
    this.V.forEach((v) => (v.m.visible = day >= v.a && day <= v.b));
  }
  setLog(u) { this.og.visible = u > 0.01; this.om.forEach((m) => (m.opacity = m.userData.o * u)); }
  apply(s, T) {
    this.s = s; this.setDay(s.day); this.setSun(s.az, s.el); this.setFix(s.fix); this.setLog(s.log); const near = s.t > 3.75 && s.t < 4.75; this.clash.forEach((o) => (o.visible = near && this.clashM.opacity > 0.01)); this.wl.forEach((o) => (o.intensity = near ? o.userData.i : 0));
    if (!this.orbit) { const C = this.C, a = this.w / this.h || 1.6, tall = Math.max(0, 1 - a), ends = Math.max(1 - smooth(clamp((s.t - 0.4) / 0.6)), smooth(clamp((s.t - 4.5) / 0.5))), inside = smooth(clamp((s.t - 3.55) / 0.4)) * (1 - smooth(clamp((s.t - 4.5) / 0.4)));
      const k = 1 + (tall ? tall * 0.55 : a < 1.5 ? (1.5 - a) * 0.25 : 0) * (1 - ends) * (1 - inside) + (a >= 1 && a < 1.5 ? (1.5 - a) * 0.25 * ends : 0);
      C.fov = s.fov * (1 + tall * (1.5 * ends + 0.42 * inside)); C.position.set(lerp(s.tgt[0], s.cam[0], k), lerp(s.tgt[1], s.cam[1], k), lerp(s.tgt[2], s.cam[2], k)); C.lookAt(...s.tgt); const { sx, sy } = this.view; if (this.w && (sx || sy)) C.setViewOffset(this.w, this.h, -sx * this.w, -sy * this.h, this.w, this.h); else C.clearViewOffset(); C.updateProjectionMatrix(); }
    this.tick(T);
  }
  tick(T) {
    const d = this.day; this.craneTick(d, T); this.crewTick(d, T); this.V.forEach((v) => { if (v.m.visible && v.fn) v.fn(v, T, d); });
    this.cars.forEach((q) => { const [ax, p, s] = q.ln, u = ((q.o + T * q.v) % 460) - 230; if (ax === 'x') q.m.position.set(28 + u * s, -0.1, p); else q.m.position.set(p, -0.1, 16 + u * s); q.m.rotation.y = ax === 'x' ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : s > 0 ? Math.PI : 0; });
    this.arrows.forEach((t) => (t.offset.y = -((T * 0.5) % 1))); this.dome.position.copy(this.C.position);
  }
  explore(on) {
    if (on) { const o = this.orbit = new OrbitControls(this.C, this.R.domElement); this.C.clearViewOffset(); this.C.fov = 40; this.C.position.set(96, 34, 82); if (this.w < this.h) this.C.position.set(128, 48, 112); this.C.updateProjectionMatrix(); o.target.set(27, 9, 14); o.enableDamping = true; o.maxPolarAngle = 1.53; o.minDistance = 8; o.maxDistance = 230; o.update(); } else if (this.orbit) { this.orbit.dispose(); this.orbit = null; }
  }
  render() { if (this.orbit) this.orbit.update(); this.R.render(this.S, this.C); }
}
void ease;
