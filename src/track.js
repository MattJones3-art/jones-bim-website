// Visitor stats. Runs only on the real site, and never for the team (open the site once with ?team=1 to opt a device out, ?team=0 to opt back in).
const cfg = window.JBS || {}; let ph = null, queue = [];
const q = new URLSearchParams(location.search).get('team'); let team = false;
try { if (q === '1') localStorage.setItem('jbs_team', '1'); if (q === '0') localStorage.removeItem('jbs_team'); team = localStorage.getItem('jbs_team') === '1'; } catch { /* storage blocked */ }
const live = !!cfg.posthogKey && (cfg.hosts || []).includes(location.hostname) && !team;
export function track(name, props) { if (!live) return; if (ph) ph.capture(name, props); else queue.push([name, props]); }
if (live) import('posthog-js').then(({ default: p }) => { p.init(cfg.posthogKey, { api_host: cfg.posthogHost, defaults: '2026-08-30', person_profiles: 'identified_only', disable_session_recording: true, disable_surveys: true }); ph = p; queue.forEach((e) => p.capture(...e)); queue = []; }).catch(() => {});
else if (!cfg.posthogKey && /^(localhost|127\.)/.test(location.hostname)) console.error('posthogKey variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once posthogKey is configured');

// which sections people stop on (1 second or more), and how long they stay
const secs = [...document.querySelectorAll('[data-name]')], seen = new Set(), here = new Map();
const leave = (n) => { const s = here.get(n); here.delete(n); if (s >= 2) track('section_time', { section: n, seconds: s }); };
const io = new IntersectionObserver((es) => es.forEach((e) => { const n = e.target.dataset.name; if (e.isIntersecting) here.set(n, 0); else if (here.has(n)) leave(n); }), { rootMargin: '-45% 0px -45% 0px' });
secs.forEach((s) => io.observe(s));
setInterval(() => { if (document.hidden) return; here.forEach((v, n) => { here.set(n, v + 1); if (!seen.has(n)) { seen.add(n); track('section_viewed', { section: n, position: secs.findIndex((s) => s.dataset.name === n) + 1 }); } }); }, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden) [...here.keys()].forEach((n) => { leave(n); here.set(n, 0); }); });
document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-cta]'); if (a) track('cta_clicked', { cta: a.dataset.cta, label: a.textContent.trim().slice(0, 60) }); });
