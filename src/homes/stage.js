// Renderer, sky, sun, and the two-sided picture (left = as drawn, right = wood).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { materials } from './hmats.js'; class Shop{constructor(){this.root=new THREE.Group();this.parts=[]}apply(){}} import { clamp, lerp, smooth } from './hkit.js';
export { clamp, lerp, smooth };

export class Stage {
  constructor(canvas, { low = false, keep = false } = {}) {
    this.low = low; const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep });
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.localClippingEnabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; this.dpr = Math.min(devicePixelRatio || 1, low ? 2.5 : 1.75); R.setPixelRatio(this.dpr);
    const S = this.S = new THREE.Scene(); S.fog = new THREE.Fog(0xd5dfe4, 190, 760); this.C = new THREE.PerspectiveCamera(38, 1.6, .4, 2500);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const n = low ? 2048 : 4096; sun.shadow.mapSize.set(n, n); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.radius = 2.2; const c = sun.shadow.camera; c.left = -78; c.right = 78; c.top = 74; c.bottom = -74; c.near = 10; c.far = 420; sun.target.position.set(2, 0, 14); S.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xcfe0ee, 0x8d8468, .35); S.add(this.hemi);
    this.sky(); this.M = materials(); this.shop = new Shop(this.M, low); S.add(this.shop.root);
    this.pl = []; const P = (x, y, z, i, d, c2 = 0xffc584) => { const l = new THREE.PointLight(c2, 0, d, 1.7); l.position.set(x, y, z); l.userData.i = i; S.add(l); this.pl.push(l); };
    P(1, 8.3, 14, 40, 26); P(16.5, 8.3, 14, 40, 26); P(-12.2, 9, 18, 30, 24);
    this.room = [new THREE.PointLight(0xffffff, 0, 60, 1.4), new THREE.PointLight(0xffffff, 0, 60, 1.4)]; this.room[0].position.set(7, 8.6, -5); this.room[1].position.set(-8, 8.6, 5); S.add(...this.room);
    this.state = { m: 0, peel: 0, night: 0, heavy: 0, accent: 0, inside: 0, split: -1 }; this.key = ''; this.envKey = '';
    this.size(innerWidth, innerHeight);
  }
  sky() {
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sd: { value: new THREE.Vector3(0, 1, 0) }, nt: { value: 0 } };
    const mk = () => new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,glow,sd;uniform float nt;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.03)*.26+n(p*4.1)*.14+n(p*8.3)*.07;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.55));float s=max(dot(v,sd),0.);c+=glow*(pow(s,900.)*7.+pow(s,40.)*.3+pow(s,5.)*.2*(1.-y));if(v.y>.01){vec2 p=v.xz/(v.y+.14)*vec2(.9,1.5);float k=fb(p+fb(p*.7)*.9);float a=smoothstep(.5,.8,k)*smoothstep(.01,.18,v.y);c=mix(c,mix(hor*.9,hor*1.1+glow*.4,smoothstep(.45,.9,k)),a*.7);}if(v.y<0.)c=mix(c,vec3(.23,.24,.17)*(1.-nt*.9),smoothstep(0.,-.08,v.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
    const dome = mk(); dome.frustumCulled = false; dome.renderOrder = -9; this.S.add(dome); this.eS = new THREE.Scene(); this.eS.add(mk()); this.pm = new THREE.PMREMGenerator(this.R);
  }
  light(n, ins) {
    const L = (a, b, u) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(u)), e = smooth(n), az = lerp(-52, -62, clamp(n * 1.5)) * Math.PI / 180, el = lerp(40, 4, Math.min(1, n * 1.4)) * Math.PI / 180, d = this.u.sd.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    this.u.top.value.copy(L(0x2f6fb4, 0x274a86, e)); this.u.hor.value.copy(L(0xcfe0ea, 0xdca37c, e)); this.u.glow.value.copy(L(0xffeccb, 0xd9805a, e)).multiplyScalar(lerp(1, .55, e)); this.u.nt.value = e;
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 190); this.sun.color.copy(L(0xfff0d8, 0xff9a5c, e)); this.sun.intensity = lerp(3.9, .5, smooth(n * 1.25)); this.hemi.intensity = lerp(.35, .5, e); this.hemi.color.copy(L(0xcfe0ee, 0x8fa0d8, e));
    this.S.fog.color.copy(L(0xd3dfe5, 0x8f7480, e)); this.S.environmentIntensity = lerp(.85, 1.0, e); for (const l of this.pl) l.intensity = l.userData.i * smooth((n - .35) / .6); this.room.forEach((l) => { l.intensity = lerp(26, 0, e) * ins; });
    this.M.bulb.emissiveIntensity = lerp(.5, 3.6, smooth((n - .3) / .6)); this.R.toneMappingExposure = lerp(lerp(.92, 1.12, e), .98, ins);
    for (const p of this.shop.parts) if (p.sign) p.sign.emissiveIntensity = lerp(.12, .75, e);
    const k = n.toFixed(2); if (k !== this.envKey) { this.envKey = k; const t = this.pm.fromScene(this.eS, 0, 1, 2500); this.S.environment = t.texture; this.et?.dispose(); this.et = t; }
  }
  size(w, h) {
    this.w = w; this.h = h; this.R.setSize(w, h, false); this.C.aspect = w / h; this.C.updateProjectionMatrix(); const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
    if (this.low) return; this.comp?.dispose(); const rt = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4 }), k = this.comp = new EffectComposer(this.R, rt); k.setPixelRatio(1); k.setSize(pw, ph);
    k.addPass(new RenderPass(this.S, this.C)); const ao = this.ao = new GTAOPass(this.S, this.C, pw, ph); ao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 2, scale: 1.15, samples: 12 }); ao.blendIntensity = .95; k.addPass(ao); this.bloom = new UnrealBloomPass(new THREE.Vector2(pw / 2, ph / 2), .3, .5, 1.1); k.addPass(this.bloom); k.addPass(new OutputPass());
  }
  tint(h, a) {
    if (!this.cols) { this.cols = []; const seen = new Set(); for (const p of this.shop.parts) if (p.heavy || p.accent) { let m = p.me.material; if (!p.inst || p.accent) { m = p.me.material = m.clone(); if (p.plane) m.clippingPlanes = [p.plane]; } if (seen.has(m)) continue; seen.add(m); this.cols.push({ m, heavy: p.heavy, c: m.color.clone(), e: new THREE.Color(p.heavy ? 0x8f2a1e : 0x2f9e63) }); } }
    for (const q of this.cols) { const u = (q.heavy ? h : a) * (q.m.name === 'Concrete block' ? 0 : 1); q.m.color.copy(q.c).lerp(q.e, u * .8); q.m.emissive.copy(q.e).multiplyScalar(u * .05); }
  }
  side(m, s) { this.shop.apply(m, s.peel); }
  render(s = this.state) {
    this.light(s.night, s.inside); this.tint(s.heavy, s.accent); const R = this.R, dbW = this.w * this.dpr, H = this.h * this.dpr; if (this.bloom) this.bloom.strength = lerp(.04, .2, s.night);
    const go = () => { if (this.low) R.render(this.S, this.C); else this.comp.render(); };
    if (s.split < 0) { R.setScissorTest(false); this.shop.apply(s.m, s.peel); go(); return; }
    // side by side: draw each picture in full, copy its half
    const c = this.sc || (this.sc = document.getElementById('half')); const x = c.getContext('2d'), W = R.domElement.width, h = R.domElement.height; if (c.width !== W || c.height !== h) { c.width = W; c.height = h; }
    this.shop.apply(0, s.peel); go(); x.clearRect(0, 0, W, h); const cut = Math.round(W * s.split); if (cut > 0) x.drawImage(R.domElement, 0, 0, cut, h, 0, 0, cut, h); this.shop.apply(1, s.peel); go();
  }
}
