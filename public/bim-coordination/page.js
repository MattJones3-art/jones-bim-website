// The BIM page: what the clash list and the labels do as the video plays, and the sample report.
{
const $ = (i) => document.getElementById(i), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
// seconds, from film2vid.py: when each clash shows, when the duct moves, when it's clear, when the labels go
const NAMES = ['Cable tray', 'Steel girder', 'Chilled water'], FOUND = [6.1, 7.4, 9], DROP = [12.9, 16.4], CLEAR = 15.3, GONE = 17.8;
const rows = [...$('rows').children], put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
let L = null, D = null; fetch('labels.json').then((r) => r.json()).then((j) => { L = j; D = j.drop; }).catch(() => {});
const CAP = [[0, 'Looks finished. What\u2019s above it?', ''], [2.4, 'We check every trade against the rest.', ''], [6.1, 'Problem: duct runs through the cable tray.', 'bad'], [7.4, 'Problem: it hits a steel girder.', 'bad'], [9, 'Problem: it hits the chilled water.', 'bad'], [12.5, 'The fix: lower the duct 18 inches.', ''], [CLEAR, 'Fixed: all three clear.', 'ok'], [18.6, 'The ceiling goes back at nine feet.', ''], [23, 'Three problems solved on screen.', '']];
window.PLAYER = {
  src: { p: 'video/p.mp4', l: 'video/l.mp4' }, poster: { p: 'img/poster-p.webp', l: 'img/poster-l.webp' }, len: 26,
  marks: [[FOUND[0], 'Clash 1', 'bad'], [FOUND[1], 'Clash 2', 'bad'], [FOUND[2], 'Clash 3', 'bad'], [CLEAR, 'All clear', 'ok']],
  onTime(t) {
    const open = FOUND.filter((f) => t >= f).length, ok = t >= CLEAR, c = CAP.filter((x) => t >= x[0]).pop(), d = D ? D[Math.min(D.length - 1, Math.round(t * 15))] : 0;
    rows.forEach((r, i) => { r.className = ok ? 'ok' : t >= FOUND[i] ? 'bad' : ''; });
    put($('tot'), ok ? 'All 3 fixed' : open ? open + ' open' : 'Checking'); $('panel').className = 'panel' + (ok ? ' good' : open ? ' late' : ''); put($('cap'), c[1]); $('cap').className = 'cap ' + c[2];
    put($('inch'), Math.round(d * 18) + ' in'); $('fix').style.setProperty('--d', d); $('fix').classList.toggle('on', t > 12.5);
  },
  draw(cx, at, t, v, px) {
    const o = L?.[v]; if (!o || t < FOUND[0] - 0.2 || t > GONE + 1.2) return; const n = t * 15, i = Math.min(o.length - 1, Math.floor(n)), A = o[i], B = o[i + 1] || A, u = n - i, ok = t >= CLEAR, W = cx.canvas.width, tall = v === 'p';
    cx.save(); cx.font = `750 ${(tall ? 14 : 17) * px}px Archivo, Arial, sans-serif`; cx.textBaseline = 'middle';
    NAMES.forEach((name, k) => {
      const a = ease((t - FOUND[k] + 0.1) / 0.4) * (1 - ease((t - (tall ? CLEAR + 0.3 : GONE)) / (tall ? 0.4 : 1))); if (a <= 0) return;
      const [x, y] = at(A[k * 2] + (B[k * 2] - A[k * 2]) * u, A[k * 2 + 1] + (B[k * 2 + 1] - A[k * 2 + 1]) * u), pad = 9 * px, h = (tall ? 28 : 36) * px, w = cx.measureText(name).width + pad * 2, X = clamp(x - w * 0.3, 10 * px, W - w - 10 * px), Y = y + (tall ? (k === 2 ? -68 : 16) : 40) * px * a; // phones: the last label goes above, clear of the caption
     
      cx.globalAlpha = a; cx.fillStyle = ok ? '#12713a' : '#c4210f'; cx.fillRect(x - 1.5 * px, Math.min(y, Y), 3 * px, Math.abs(Y - y) + 1); cx.beginPath(); cx.roundRect(X, Y, w, h, 4 * px); cx.fill(); cx.fillStyle = '#fff'; cx.fillText(name, X + pad, Y + h / 2 + px);
    });
    cx.restore();
  },
};
const R = {
  girder: ['Supply duct through a W24 girder', "15 inches of overlap. You can't cut the girder.", 'Drop the duct 18 inches', 'Clears the steel by about 3 inches', 'Duct running through a steel girder, outlined in red', 'The same duct lowered, passing under the girder'],
  tray: ['Supply duct through a cable tray', 'The full tray, cables and all', 'Same move. The tray stays put.', 'Clears the tray by about 6 inches', 'Duct running through a cable tray, outlined in red', 'The same duct lowered, passing under the cable tray'],
  pipe: ['Supply duct through two chilled water pipes', 'Both pipes, supply and return', "Same move. The pipe doesn't get rerouted.", 'Clears the pipe by about 7 inches', 'Duct running through two chilled water pipes, outlined in red', 'The same duct lowered, passing under the pipes'],
};
const btns = [...document.querySelectorAll('.pick button')], rg = $('rg'), slide = () => $('cmp').style.setProperty('--x', rg.value + '%'); rg.addEventListener('input', slide); slide();
btns.forEach((b) => b.onclick = () => { const k = b.dataset.k, r = R[k]; btns.forEach((x) => x.setAttribute('aria-pressed', x === b)); $('ia').src = `img/${k}_a.webp`; $('ib').src = `img/${k}_b.webp`; $('ia').alt = r[4]; $('ib').alt = r[5]; for (let i = 0; i < 4; i++) $('r' + (i + 1)).textContent = r[i]; window.track?.('cta_clicked', { cta: 'bim-report-' + k, label: b.textContent }); });
}
