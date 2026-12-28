import * as THREE from 'three';
import { tex, normalFrom, noise, rng } from './hkit.js';
export function materials() {
  const r = rng(7), M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
  const gray = (v) => `rgb(${v},${v},${v})`;
  // painted brick, common bond (header course every 6th)
  const brick = (height) => (x, w, h) => {
    x.fillStyle = height ? gray(60) : '#d9d5cc'; x.fillRect(0, 0, w, h); const rows = 24, ch = h / rows, r = rng(3);
    for (let j = 0; j < rows; j++) { const hd = j % 6 === 0, bw = w / (hd ? 12 : 6), off = hd ? 0 : (j % 2 ? bw / 2 : 0);
      for (let i = -1; i < (hd ? 13 : 7); i++) { const v = r(); x.fillStyle = height ? gray(200 + v * 45) : `rgb(${238 + v * 10},${235 + v * 10},${228 + v * 10})`; x.fillRect(i * bw + off + 2, j * ch + 2, bw - 4, ch - 4); } }
    if (!height) noise(x, w, h, 5000, ['#c9c3b6', '#fff'], 1, 3, .12, r);
  };
  const bc = tex([768, 1024], [4, 5.333], brick(0)), bn = normalFrom(tex([768, 1024], [4, 5.333], brick(1)), 1.6);
  M.brick = std({ map: bc, normalMap: bn, roughness: .82, name: 'White painted brick' });
  const woodTex = (a, b, seed) => tex([256, 1024], [1, 4], (x, w, h) => { const r = rng(seed); x.fillStyle = a; x.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { x.globalAlpha = .05 + r() * .16; x.strokeStyle = r() > .3 ? b : '#fff3da'; x.lineWidth = .6 + r() * 2.4; const p = r() * w, k = (r() - .5) * 14; x.beginPath(); x.moveTo(p, -5); x.bezierCurveTo(p + k, h * .3, p - k, h * .7, p, h + 5); x.stroke(); } x.globalAlpha = 1; });
  M.lumber = std({ map: woodTex('#dcb887', '#a8753c', 5), roughness: .78, name: 'Framing lumber' });
  M.lumberB = std({ map: M.lumber.map, roughness: .78, name: 'Framing lumber, new' });
  M.cedar = std({ map: woodTex('#94643d', '#4f2f19', 9), roughness: .7, name: 'Stained timber' });
  M.ply = std({ map: tex(512, 4, (x, w, h) => { x.fillStyle = '#cfa977'; x.fillRect(0, 0, w, h); noise(x, w, h, 5000, ['#a67c45', '#e8cb9c', '#b98d57'], 3, 13, .5, rng(4)); x.strokeStyle = '#7d5a30'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); }), roughness: .85, name: 'Plywood sheathing' });
  M.cmu = std({ color: 0xffffff, map: tex(256, 2, (x, w, h) => { x.fillStyle = '#b3afa8'; x.fillRect(0, 0, w, h); noise(x, w, h, 6000, ['#8d8982', '#cdc9c1', '#77736c'], 1, 4, .5, rng(6)); }), roughness: .95, name: 'Concrete block' });
  M.steel = std({ color: 0x8c3b2c, roughness: .55, metalness: .25, name: 'Structural steel' });
  M.steelBlack = std({ color: 0x17181a, roughness: .45, metalness: .5, name: 'Black steel' });
  M.seam = std({ color: 0x1b1d20, roughness: .42, metalness: .55, name: 'Black standing seam metal' });
  M.white = std({ color: 0xf1efe9, roughness: .72, name: 'White board and batten' });
  M.trim = std({ color: 0x17181a, roughness: .55, metalness: .2, name: 'Black trim' });
  M.cap = std({ color: 0xf0ede6, roughness: .7, name: 'Cast stone cap' });
  M.foam = std({ color: 0xd9c7a0, roughness: .9, name: 'Rigid insulation' });
  M.gyp = std({ color: 0xf4f2ed, roughness: .92, name: 'Painted gypsum board', envMapIntensity: .7 });
  const conc = (a, cols) => (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); const q = rng(8); for (let i = 0; i < 40; i++) { const X = q() * w, Y = q() * h, R = 30 + q() * 90, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, q() > .5 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.025)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } noise(x, w, h, 9000, cols, 1, 2.4, .3, q); };
  M.concrete = std({ map: tex(512, 10, conc('#bcb7ad', ['#918c82', '#e3dfd6'])), roughness: .9, name: 'Concrete' });
  M.floor = std({ map: tex(512, 12, conc('#a5a19a', ['#8a867e', '#c4c0b8'])), roughness: .34, name: 'Polished concrete floor', envMapIntensity: .8 });
  M.asphalt = std({ map: tex(512, 12, conc('#47484a', ['#2c2d2f', '#6d6e70'])), roughness: .95, name: 'Asphalt' });
  M.stripe = std({ color: 0xe9e7e0, roughness: .8, name: 'Paint', polygonOffset: true, polygonOffsetFactor: -2 });
  M.yellow = std({ color: 0xe0ac2b, roughness: .8, name: 'Yellow paint' });
  const pv = (hgt) => (x, w, h) => { x.fillStyle = hgt ? gray(40) : '#8b7a6a'; x.fillRect(0, 0, w, h); const q = rng(12), n = 16, m = 8; for (let j = 0; j < n; j++) for (let i = -1; i < m + 1; i++) { const v = q(), bw = w / m, bh = h / n; x.fillStyle = hgt ? gray(190 + v * 60) : ['#b89a80', '#c6ab93', '#a98a72', '#bfa58f', '#cdb8a4'][q() * 5 | 0]; x.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 1.5, j * bh + 1.5, bw - 3, bh - 3); } if (!hgt) noise(x, w, h, 5000, ['#7c6655', '#e5d6c7'], 1, 3, .25, q); };
  M.paver = std({ map: tex(512, 5.333, pv(0)), normalMap: normalFrom(tex(512, 5.333, pv(1)), 1.4), roughness: .88, name: 'Brick pavers' });
  M.grass = std({ map: tex(1024, 26, (x, w, h) => { x.fillStyle = '#5d7a35'; x.fillRect(0, 0, w, h); const q = rng(20); for (let i = 0; i < 70; i++) { const X = q() * w, Y = q() * h, R = 60 + q() * 150, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, q() > .5 ? 'rgba(150,160,70,.2)' : 'rgba(40,70,25,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } for (let i = 0; i < 30000; i++) { x.globalAlpha = .28; x.strokeStyle = ['#3f5f22', '#7f9a48', '#93a955', '#4d6d2b'][i & 3]; const X = q() * w, Y = q() * h; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (q() - .5) * 6, Y - 3 - q() * 7); x.stroke(); } x.globalAlpha = 1; }), roughness: 1, name: 'Lawn', envMapIntensity: .5 });
  M.mulch = std({ map: tex(256, 4, (x, w, h) => { x.fillStyle = '#4a3626'; x.fillRect(0, 0, w, h); noise(x, w, h, 5000, ['#2e2015', '#6b4d34', '#7d5e42'], 2, 6, .7, rng(22)); }), roughness: 1, name: 'Mulch' });
  const tl = (hgt) => (x, w, h) => { x.fillStyle = hgt ? gray(60) : '#cfcdc8'; x.fillRect(0, 0, w, h); const q = rng(2); for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) { const v = q(); x.fillStyle = hgt ? gray(225) : `rgb(${243 + v * 8},${243 + v * 8},${240 + v * 8})`; x.fillRect(i * w / 3 + 1.5, j * h / 6 + 1.5, w / 3 - 3, h / 6 - 3); } };
  M.tile = std({ map: tex(512, [4.5, 3], tl(0)), normalMap: normalFrom(tex(512, [4.5, 3], tl(1)), 1), roughness: .3, name: 'White wall tile', envMapIntensity: .8 });
  M.frame = std({ color: 0x141517, roughness: .4, metalness: .5, name: 'Black window frame' });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe0e2, roughness: .03, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 1.6, depthWrite: false, name: 'Glass', side: THREE.DoubleSide });
  M.mt = std({ color: 0x5e5f61, roughness: .38, metalness: .85, name: 'Clear finished steel plate' });
  M.ss = std({ color: 0xc9ccce, roughness: .28, metalness: .9, name: 'Stainless' });
  M.black = std({ color: 0x1d1d1f, roughness: .6, name: 'Black' });
  M.oak = std({ map: woodTex('#cda06a', '#8d6031', 31), roughness: .5, name: 'Oak' });
  M.whiteGloss = std({ color: 0xffffff, roughness: .25, name: 'White enamel' });
  M.bulb = std({ color: 0xffe2ae, emissive: 0xffc46b, emissiveIntensity: .4, roughness: .3, name: 'Bulb' });
  M.sign = std({ color: 0xff7a2f, emissive: 0xff6a1a, emissiveIntensity: .15, roughness: .4, name: 'Sign' });
  M.leaf = std({ color: 0x5f8238, roughness: .85, side: THREE.DoubleSide, name: 'Leaves', envMapIntensity: .6 });
  M.bark = std({ color: 0x5a4637, roughness: 1, name: 'Bark' });
  for (const k in M) M[k].userData.k = k;
  return M;
}
