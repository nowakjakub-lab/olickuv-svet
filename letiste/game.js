// Olíčkovo letiště – 3D budovatelská hra o letišti pro iPad.
// Three.js je přibalený v souboru three.js (žádné stahování odjinud).
import * as T from './three.js';

const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 300;               // jeden herní den trvá 5 minut
const SAVE_KEY = 'olicek-letiste';
const SAVE_VERSION = 1;
const MIGRATIONS = {};         // { 2: s => {...} } – sem patří úpravy starých uložených her

// ---------------------------------------------------------------- katalogy
const PLANES = {
  vrabec:  { n: 'Vrabec 4', ic: '🛩️', kind: 'plane', seats: 4, price: 250000, km: 900, fuel: 1, pilots: 1, rw: 1, board: 16, vr: 28, lift: 110, stop: 120, vl: 30,
    d: 'Malé vrtulové letadlo pro 4 cestující. Levné, vzlétne i z trávy.', m: { L: 8, R: .62, span: 11, wing: 'high', eng: 'prop1', tail: 'n' } },
  cap:     { n: 'Čáp 19', ic: '🛩️', kind: 'plane', seats: 19, price: 1200000, km: 1500, fuel: 4, pilots: 2, rw: 1, board: 18, vr: 34, lift: 170, stop: 160, vl: 36,
    d: 'Dvoumotorové letadlo pro 19 lidí. Létá i z travnaté dráhy.', m: { L: 15, R: 1, span: 17, wing: 'high', eng: 'prop2', tail: 'n' } },
  racek:   { n: 'Racek 72', ic: '✈️', kind: 'plane', seats: 72, price: 6000000, km: 1600, fuel: 12, pilots: 2, rw: 2, board: 22, vr: 42, lift: 300, stop: 280, vl: 44,
    d: 'Vrtulové dopravní letadlo pro 72 lidí. Potřebuje asfaltovou dráhu.', m: { L: 27, R: 1.45, span: 27, wing: 'high', eng: 'prop2b', tail: 'T' } },
  orel:    { n: 'Orel 180', ic: '✈️', kind: 'plane', seats: 180, price: 40000000, km: 5500, fuel: 45, pilots: 2, rw: 3, tower: true, big: true, board: 28, vr: 58, lift: 480, stop: 520, vl: 58,
    d: 'Proudové letadlo pro 180 lidí. Potřebuje dlouhou dráhu, řídicí věž a velké stání.', m: { L: 38, R: 2, span: 35, wing: 'low', eng: 'jet2', tail: 'n' } },
  albatros:{ n: 'Albatros 350', ic: '✈️', kind: 'plane', seats: 350, price: 120000000, km: 15000, fuel: 90, pilots: 2, rw: 3, tower: true, big: true, board: 34, vr: 62, lift: 640, stop: 620, vl: 62,
    d: 'Obří letadlo pro 350 lidí. Doletí až do Austrálie.', m: { L: 62, R: 3, span: 60, wing: 'low', eng: 'jet2b', tail: 'n' } },
  vazka:   { n: 'Vážka 5', ic: '🚁', kind: 'heli', seats: 5, price: 600000, km: 600, fuel: 3, pilots: 1, board: 14, d: 'Malý vrtulník pro 5 lidí. Potřebuje heliport.', m: { s: 1 } },
  srsen:   { n: 'Sršeň 14', ic: '🚁', kind: 'heli', seats: 14, price: 2500000, km: 800, fuel: 8, pilots: 2, board: 18, d: 'Velký vrtulník pro 14 lidí. Potřebuje heliport.', m: { s: 1.5 } },
};
const DESTS = [
  ['kv', 'Karlovy Vary', 110, 1], ['hory', 'Krkonoše', 130, 1.2], ['brno', 'Brno', 190, 3], ['vid', 'Vídeň', 250, 4], ['ost', 'Ostrava', 280, 2],
  ['ber', 'Berlín', 280, 5], ['mni', 'Mnichov', 300, 4], ['bud', 'Budapešť', 440, 3], ['var', 'Varšava', 520, 3], ['cur', 'Curych', 520, 3],
  ['ams', 'Amsterdam', 710, 5], ['par', 'Paříž', 880, 6], ['rim', 'Řím', 920, 5], ['lon', 'Londýn', 1030, 7], ['bar', 'Barcelona', 1350, 5],
  ['ist', 'Istanbul', 1500, 4], ['ate', 'Atény', 1550, 4], ['kan', 'Kanárské ostrovy', 3500, 4], ['dub', 'Dubaj', 4300, 5],
  ['ny', 'New York', 6600, 7], ['tok', 'Tokio', 9100, 5], ['syd', 'Sydney', 16000 > 15000 ? 14900 : 16000, 4],
].map(([id, n, km, pop]) => ({ id, n, km, pop }));
const DEST = Object.fromEntries(DESTS.map(d => [d.id, d]));

const BT = {
  term:  { n: 'Odbavovací hala', ic: '🏢', cost: 900000, d: 'Místo pro 150 čekajících cestujících a 2 nová stání pro letadla.' },
  stand: { n: 'Stání pro letadlo', ic: '🅿️', cost: 150000, d: 'Parkuje tu jedno letadlo (Vrabec, Čáp nebo Racek).' },
  heli:  { n: 'Heliport', ic: '🚁', cost: 250000, d: 'Přistávací plocha pro jeden vrtulník.' },
  hangar:{ n: 'Hangár', ic: '🛠️', cost: 700000, d: 'Dílna, kde se dají letadla vylepšovat a přebarvit.' },
  tower: { n: 'Řídicí věž', ic: '🗼', cost: 2500000, d: 'Bez ní nesmí létat velká proudová letadla. Cestujícím se letiště víc líbí.' },
  fuel:  { n: 'Sklad paliva', ic: '⛽', cost: 800000, d: 'Palivo pro všechna letadla bude o pětinu levnější.' },
  rest:  { n: 'Restaurace', ic: '🍽️', cost: 400000, d: 'Cestující tu utrácejí za jídlo. Potřebuje kuchaře.' },
  cafe:  { n: 'Kavárna', ic: '☕', cost: 150000, d: 'Káva a dorty pro čekající. Potřebuje kuchaře.' },
  shop:  { n: 'Obchod', ic: '🛍️', cost: 300000, d: 'Suvenýry, hračky a časopisy na cestu.' },
  park:  { n: 'Parkoviště', ic: '🚗', cost: 200000, d: 'Lidé, kteří přijedou autem, tu platí za parkování.' },
  hotel: { n: 'Hotel', ic: '🏨', cost: 3000000, d: 'Někteří přiletělí cestující tu přespí a zaplatí.' },
};
const RUNWAY = [null,
  { n: 'Travnatá dráha', len: 420, w: 26, d: 'Krátká dráha z trávy. Stačí pro Vrabce a Čápa.' },
  { n: 'Asfaltová dráha', len: 750, w: 36, cost: 1200000, d: 'Delší pevná dráha. Může na ni i Racek 72.' },
  { n: 'Dlouhá dráha se světly', len: 1100, w: 50, cost: 6000000, d: 'Pro velká proudová letadla Orel a Albatros.' },
];
const STAFF = {
  pilot:   { n: 'Piloti', ic: '👨‍✈️', pay: 12000, d: 'Každé letadlo potřebuje 1 až 2 piloty, jinak nevzlétne.' },
  checkin: { n: 'Odbavení', ic: '🧑‍💼', pay: 6000, d: 'Kontrolují letenky a zavazadla. Čím víc jich je, tím víc lidí stihnou odbavit.' },
  handler: { n: 'Pozemní obsluha', ic: '👷', pay: 6000, d: 'Tankují a nakládají kufry. Letadla se rychleji připraví na let.' },
  cook:    { n: 'Kuchaři', ic: '👩‍🍳', pay: 5000, d: 'Na každou restauraci a kavárnu je potřeba jeden kuchař.' },
  cleaner: { n: 'Uklízeči', ic: '🧹', pay: 4000, d: 'Čisté letiště má víc hvězd. Jeden na každou halu.' },
};
const UPG = {
  comfort: { n: 'Pohodlná sedadla', ic: '💺', k: .2, d: 'Letenky jsou o 15 % dražší.' },
  eco:     { n: 'Úsporné motory', ic: '🌱', k: .15, d: 'Letadlo spálí o čtvrtinu méně paliva.' },
  fast:    { n: 'Rychlejší motory', ic: '⚡', k: .2, d: 'Let do cíle a zpět trvá kratší dobu.' },
};
const LIVERY = ['#d8282f', '#1f6fd1', '#ffb000', '#1d9a5b', '#8a3fd1', '#ff6a1f', '#0f2a4a', '#e0447c'];

// Místa na stavbu (souřadnice v metrech, x = východ, z = jih)
const MODX = [0, -170, 170, -340, 340];
const PLOTS = {};
function plot(id, kind, x, z, w, d, extra = {}) { PLOTS[id] = { id, kind, x, z, w, d, ...extra }; }
plot('rw1', 'rw', 0, -220, 1100, 60);
plot('rw2', 'rw', 0, -360, 1100, 60);
MODX.forEach((x, k) => {
  plot('t' + k, 'term', x, 61, 150, 46, { mod: k });
  plot('s' + (2 * k), 'stand', x - 42, -40, 76, 96, { mod: k });
  plot('s' + (2 * k + 1), 'stand', x + 42, -40, 76, 96, { mod: k });
});
[-70, -10, 50].forEach((z, i) => plot('h' + i, 'heli', 545, z, 44, 44));
plot('g0', 'hangar', -555, -45, 80, 64); plot('g1', 'hangar', -555, 35, 80, 64);
plot('tw', 'tower', 560, 170, 50, 50); plot('fuel', 'fuel', -560, 170, 70, 60);
[-375, -225, -75, 75, 225, 375].forEach((x, i) => plot('l' + i, 'land', x, 168, 120, 72));
const KIND_TYPES = { term: ['term'], stand: ['stand'], heli: ['heli'], hangar: ['hangar'], tower: ['tower'], fuel: ['fuel'], land: ['rest', 'cafe', 'shop', 'park', 'hotel'] };

// ---------------------------------------------------------------- stav hry
let S = null;
function freshState(loan) {
  return {
    v: SAVE_VERSION, started: true, money: loan, loan: { left: Math.round(loan * 1.1), perDay: Math.round(loan * 1.1 / 100) }, borrowed: loan,
    day: 1, t: 20, rep: 2, built: { rw1: { type: 'rw', lvl: 1 }, t0: { type: 'term', lvl: 1 }, s0: { type: 'stand', lvl: 1 }, s1: { type: 'stand', lvl: 1 } },
    staff: { pilot: 0, checkin: 2, handler: 1, cook: 0, cleaner: 0 }, fleet: [], uid: 1, wait: {},
    stats: { pax: 0, flights: 0 }, task: 0, today: { inc: 0, exp: 0 }, yday: null, set: { q: 'hi', snd: true, speed: 1 },
  };
}
function save() { if (!S) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
    let s = JSON.parse(raw);
    for (let v = (s.v || 1) + 1; v <= SAVE_VERSION; v++) if (MIGRATIONS[v]) s = MIGRATIONS[v](s);
    s.v = SAVE_VERSION; return s;
  } catch (e) { return null; }
}

// ---------------------------------------------------------------- 3D základ
const canvas = $('cv');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = .5;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const MAXANI = renderer.capabilities.getMaxAnisotropy();
const scene = new T.Scene();
scene.fog = new T.FogExp2(0xc9dcef, .00032);
const camera = new T.PerspectiveCamera(42, 1, 4, 14000);
camera.position.set(150, 150, 190);
const controls = new T.MapControls(camera, canvas);
controls.target.set(0, 0, -60);
controls.enableDamping = true; controls.dampingFactor = .12;
controls.minDistance = 25; controls.maxDistance = 2600; controls.maxPolarAngle = 1.42;
controls.zoomSpeed = 1.2;
controls.update();

const sky = new T.Sky(); sky.scale.setScalar(11000); scene.add(sky);
const envScene = new T.Scene(); const envSky = new T.Sky(); envSky.scale.setScalar(50); envScene.add(envSky);
const pmrem = new T.PMREMGenerator(renderer);
let envRT = null, envElev = 999;
for (const sk of [sky, envSky]) { const u = sk.material.uniforms; u.turbidity.value = 7; u.rayleigh.value = 1.6; u.mieCoefficient.value = .004; u.mieDirectionalG.value = .8; }

const hemi = new T.HemisphereLight(0xdfeaff, 0x51603f, .5); scene.add(hemi);
const sun = new T.DirectionalLight(0xffffff, 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
scene.add(sun); scene.add(sun.target);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(S && S.set.q === 'lo' ? 1 : Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- textury
function ctex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = MAXANI;
  if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
function speckle(x, w, h, n, cols, s0, s1) { for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; const s = rnd(s0, s1); x.fillRect(Math.random() * w, Math.random() * h, s, s); } }
const TX = {};
TX.grass = ctex(512, 512, (x, w, h) => {
  x.fillStyle = '#5d8a3a'; x.fillRect(0, 0, w, h);
  speckle(x, w, h, 26000, ['#4f7c30', '#6c9a45', '#557f36', '#77a14e', '#4a7230', '#83a95a'], 1, 3);
}, 600, 600);
TX.asphalt = ctex(256, 256, (x, w, h) => { x.fillStyle = '#45484b'; x.fillRect(0, 0, w, h); speckle(x, w, h, 9000, ['#3b3e41', '#505356', '#2f3234', '#5b5e60'], 1, 2.5); });
TX.concrete = ctex(512, 512, (x, w, h) => {
  x.fillStyle = '#8d8a83'; x.fillRect(0, 0, w, h); speckle(x, w, h, 14000, ['#85827b', '#96938c', '#7d7a73', '#9c9992'], 1, 3); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(40,38,34,${rnd(.03, .1)})`; x.beginPath(); x.ellipse(rnd(0, w), rnd(0, h), rnd(10, 60), rnd(5, 30), rnd(0, 3), 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(60,60,55,.45)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); }
});
TX.glass = ctex(256, 128, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc3dc'); g.addColorStop(1, '#5f8fae'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#39424a'; for (let i = 0; i <= 8; i++) x.fillRect(i * 32 - 2, 0, 4, h); x.fillRect(0, 60, w, 6); x.fillRect(0, 0, w, 4); x.fillRect(0, h - 4, w, 4);
}, 12, 1);
TX.glassE = ctex(256, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if (Math.random() < .8) x.fillRect(i * 32 + 3, j * 62 + 5, 26, 54); }, 12, 1);
TX.rooms = ctex(256, 256, (x, w, h) => {
  x.fillStyle = '#e8e2d6'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = Math.random() < .3 ? '#ffe2a8' : '#5d7f99'; x.fillRect(i * 32 + 7, j * 32 + 8, 18, 18); }
}, 2, 2);
TX.roomsE = ctex(256, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (Math.random() < .5) { x.fillStyle = '#fff'; x.fillRect(i * 32 + 7, j * 32 + 8, 18, 18); } }, 2, 2);
function signTex(text, bg, fg, w = 512, h = 96) {
  return ctex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `800 ${h * .62}px "Baloo 2", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 3); });
}
TX.plus = ctex(256, 256, (x, w, h) => {
  x.fillStyle = 'rgba(80,190,255,.22)'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#7fd4ff'; x.lineWidth = 10; x.setLineDash([26, 16]); x.strokeRect(8, 8, w - 16, h - 16); x.setLineDash([]);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, 46, 0, 7); x.fill(); x.fillStyle = '#1f8fd6'; x.fillRect(w / 2 - 28, h / 2 - 7, 56, 14); x.fillRect(w / 2 - 7, h / 2 - 28, 14, 56);
});
TX.up = ctex(256, 256, (x, w, h) => {
  x.strokeStyle = '#ffc93c'; x.lineWidth = 10; x.setLineDash([26, 16]); x.strokeRect(8, 8, w - 16, h - 16); x.setLineDash([]);
  x.fillStyle = '#ffc93c'; x.beginPath(); x.arc(w / 2, h / 2, 46, 0, 7); x.fill(); x.fillStyle = '#1b2530'; x.beginPath(); x.moveTo(w / 2, h / 2 - 30); x.lineTo(w / 2 + 26, h / 2 + 4); x.lineTo(w / 2 + 10, h / 2 + 4); x.lineTo(w / 2 + 10, h / 2 + 28); x.lineTo(w / 2 - 10, h / 2 + 28); x.lineTo(w / 2 - 10, h / 2 + 4); x.lineTo(w / 2 - 26, h / 2 + 4); x.fill();
});
TX.heli = ctex(256, 256, (x, w, h) => {
  x.fillStyle = '#9c9a94'; x.fillRect(0, 0, w, h); speckle(x, w, h, 4000, ['#8f8d87', '#aaa8a2'], 1, 3);
  x.strokeStyle = '#ffd23c'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.stroke();
  x.fillStyle = '#fff'; x.font = '800 130px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 128, 136);
});

// ---------------------------------------------------------------- materiály a pomocníci
const MS = (o) => new T.MeshStandardMaterial(o);
const M = {
  white: MS({ color: 0xf2f4f6, roughness: .32, metalness: .15 }),
  wing: MS({ color: 0xdfe3e8, roughness: .4, metalness: .3 }),
  dark: MS({ color: 0x1c232b, roughness: .2, metalness: .6 }),
  tire: MS({ color: 0x141414, roughness: .9 }),
  metal: MS({ color: 0xb8bec6, roughness: .35, metalness: .8 }),
  roof: MS({ color: 0xa3aab2, roughness: .5, metalness: .5 }),
  conc: MS({ color: 0xaaa59b, roughness: .88 }),
  concDark: MS({ color: 0x8e8a82, roughness: .9 }),
  glass: MS({ color: 0xffffff, map: TX.glass, roughness: .08, metalness: .75, emissive: 0xffd49a, emissiveMap: TX.glassE, emissiveIntensity: 0 }),
  hotel: MS({ color: 0xffffff, map: TX.rooms, roughness: .6, emissive: 0xffd49a, emissiveMap: TX.roomsE, emissiveIntensity: 0 }),
  asphalt: MS({ color: 0xffffff, map: TX.asphalt, roughness: .92 }),
  apron: MS({ color: 0xdedede, map: TX.concrete, roughness: .92 }),
  yellow: MS({ color: 0xf2c200, roughness: .6 }),
  whiteLine: MS({ color: 0xf0f0f0, roughness: .6 }),
  lamp: MS({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: .3 }),
  lampB: MS({ color: 0x4aa3ff, emissive: 0x3b8cff, emissiveIntensity: .3 }),
  red: MS({ color: 0xd8382f, roughness: .5 }),
  wood: MS({ color: 0x8a5a36, roughness: .8 }),
  trunk: MS({ color: 0x5a4030, roughness: .95 }),
  leaf: MS({ color: 0x3f6b2a, roughness: .9 }),
  pine: MS({ color: 0x2c4f2a, roughness: .9 }),
  house: MS({ color: 0xeee6d8, roughness: .9 }),
  houseRoof: MS({ color: 0xa2442c, roughness: .8 }),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null, shadow = true) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
const box = (w, h, d, mat, x, y, z, p, s) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, p, s);
function flat(w, d, mat, x, y, z, p, rotY = 0) { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const m = mesh(g, mat, x, y, z, p, false); m.rotation.y = rotY; return m; }
function cyl(rt, rb, h, mat, x, y, z, p, seg = 16, s = true) { return mesh(new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, p, s); }

// ---------------------------------------------------------------- krajina (stálá)
const world = new T.Group(); scene.add(world);
{
  const g = new T.PlaneGeometry(24000, 24000); g.rotateX(-Math.PI / 2);
  const ground = new T.Mesh(g, MS({ color: 0xffffff, map: TX.grass, roughness: 1 })); ground.receiveShadow = true; world.add(ground);
  const macro = ctex(512, 512, (x, w, h) => { x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const cx = rnd(0, w), cy = rnd(0, h), r = rnd(15, 90), gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); const v = Math.random() < .5 ? `rgba(255,255,240,${rnd(.15, .4)})` : `rgba(150,160,110,${rnd(.15, .35)})`; gr.addColorStop(0, v); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); } }, 8, 8);
  const mg = new T.PlaneGeometry(24000, 24000); mg.rotateX(-Math.PI / 2);
  const mm = new T.Mesh(mg, new T.MeshBasicMaterial({ map: macro, transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); mm.position.y = .03; mm.renderOrder = 1; world.add(mm);
  // pole kolem letiště
  const fieldCols = ['#c9b45a', '#a88f4a', '#7f9e3f', '#b8a368', '#6f8f36', '#d2bf6e'];
  const fieldTex = fieldCols.map(c => ctex(128, 128, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 3; for (let i = 0; i < w; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } speckle(x, w, h, 600, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.08)'], 1, 3); }, 6, 6));
  for (let i = 0; i < 46; i++) {
    let fx, fz; do { fx = rnd(-3200, 3200); fz = rnd(-2600, 2600); } while (Math.abs(fx) < 950 && fz > -650 && fz < 450 || Math.abs(fz - 110) < 60);
    const f = flat(rnd(220, 520), rnd(180, 420), MS({ color: 0xffffff, map: fieldTex[i % 6], roughness: 1 }), fx, .05, fz, world, rnd(0, 3)); f.receiveShadow = true;
  }
  // silnice k letišti
  const road = flat(3400, 16, MS({ color: 0xffffff, map: ctex(256, 64, (x, w, h) => { x.fillStyle = '#3f4245'; x.fillRect(0, 0, w, h); speckle(x, w, h, 2000, ['#36393b', '#4b4e50'], 1, 2); x.fillStyle = '#eee'; x.fillRect(0, 30, 110, 4); x.fillRect(0, 2, w, 3); x.fillRect(0, h - 5, w, 3); }, 3400 / 40, 1), roughness: .9 }), 0, .12, 110, world);
  road.receiveShadow = true;
  // stromy
  const N = 1500, trunkG = new T.CylinderGeometry(.35, .5, 4, 5); trunkG.translate(0, 2, 0);
  const crownG = new T.IcosahedronGeometry(1, 1); crownG.translate(0, 1, 0); const pineG = new T.ConeGeometry(1, 2.4, 7); pineG.translate(0, 1.2, 0);
  const tr = new T.InstancedMesh(trunkG, M.trunk, N), cr = new T.InstancedMesh(crownG, M.leaf, N), pn = new T.InstancedMesh(pineG, M.pine, N);
  const o = new T.Object3D(), col = new T.Color(); let ci = 0, pi = 0;
  for (let i = 0; i < N; i++) {
    let x, z; do { const cx = rnd(-3000, 3000), cz = rnd(-2400, 2400); x = cx + rnd(-60, 60); z = cz + rnd(-60, 60); } while ((Math.abs(x) < 820 && z > -560 && z < 270) || Math.abs(z - 110) < 22);
    const s = rnd(.8, 1.5); o.position.set(x, 0, z); o.rotation.set(0, rnd(0, 6), 0); o.scale.set(s, s, s); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    if (Math.random() < .55) { o.position.y = 3.2 * s; o.scale.set(3.6 * s, 4.2 * s, 3.6 * s); o.updateMatrix(); cr.setMatrixAt(ci, o.matrix); col.setHSL(rnd(.22, .3), rnd(.35, .55), rnd(.22, .34)); cr.setColorAt(ci++, col); }
    else { o.position.y = 1.6 * s; o.scale.set(3 * s, 6 * s, 3 * s); o.updateMatrix(); pn.setMatrixAt(pi, o.matrix); col.setHSL(rnd(.28, .36), rnd(.3, .5), rnd(.16, .24)); pn.setColorAt(pi++, col); }
  }
  cr.count = ci; pn.count = pi; [tr, cr, pn].forEach(m => { m.castShadow = false; m.receiveShadow = false; world.add(m); });
  // vesnice
  const HN = 260, hw = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), M.house, HN);
  const rg = new T.ConeGeometry(.75, .6, 4); rg.rotateY(Math.PI / 4); rg.translate(0, .3, 0); const hr = new T.InstancedMesh(rg, M.houseRoof, HN);
  const villages = [[1250, 420], [-1450, -760], [950, -1200], [-1150, 760], [1900, -350], [-2000, 150]]; let hi = 0;
  for (const [vx, vz] of villages) for (let k = 0; k < HN / villages.length && hi < HN; k++, hi++) {
    const w = rnd(8, 14), d = rnd(8, 12), h = rnd(5, 8); o.position.set(vx + rnd(-170, 170), 0, vz + rnd(-130, 130)); o.rotation.set(0, (Math.random() < .5 ? 0 : Math.PI / 2) + rnd(-.1, .1), 0);
    o.scale.set(w, h, d); o.updateMatrix(); hw.setMatrixAt(hi, o.matrix);
    o.position.y = h; o.scale.set(w * 1.45, h * .9, d * 1.45); o.updateMatrix(); hr.setMatrixAt(hi, o.matrix);
    col.setHSL(rnd(0, .1), rnd(.1, .4), rnd(.75, .9)); hw.setColorAt(hi, col); col.setHSL(rnd(.0, .06), rnd(.4, .7), rnd(.25, .45)); hr.setColorAt(hi, col);
  }
  hw.count = hr.count = hi; hw.receiveShadow = true; world.add(hw, hr);
  // pevné plochy letiště: hlavní pojezdová dráha, odbavovací plocha, chodník u silnice
  const tx = flat(1300, 24, MS({ color: 0xffffff, map: TX.asphalt.clone(), roughness: .9 }), 0, .1, -140, world); tx.material.map.repeat.set(1300 / 20, 1.2); tx.material.map.needsUpdate = true;
  flat(1290, .6, M.yellow, 0, .16, -140, world);
  flat(920, 10, M.conc, 0, .1, 96, world);
  M.apron.map.repeat.set(170 / 60, 130 / 60);
  // plot kolem letiště
  const fence = MS({ color: 0x8b9298, roughness: .6, metalness: .5, transparent: true, opacity: .55 });
  for (const [x, z, w, d] of [[0, -470, 1640, 1], [0, 92, 1640, 1], [-820, -189, 1, 562], [820, -189, 1, 562]]) box(w, 2.6, d, fence, x, 1.3, z, world, false);
}

// Sdílená logika pro ploché "nápisy" na zemi
function runwayTex(lvl, len, w) {
  const W = 2048, H = 192, kx = W / len, ky = H / w;
  return ctex(W, H, (x) => {
    if (lvl === 1) {
      x.fillStyle = '#86a04e'; x.fillRect(0, 0, W, H); speckle(x, W, H, 30000, ['#7d9846', '#93ab5c', '#a39f62', '#78923f', '#b09a66'], 1, 3);
      for (let i = 0; i < W; i += 64) { x.fillStyle = i / 64 % 2 ? 'rgba(255,255,220,.07)' : 'rgba(0,40,0,.06)'; x.fillRect(i, 0, 64, H); }
      x.fillStyle = 'rgba(150,120,80,.45)'; x.fillRect(0, H * .3, W, H * .14); x.fillRect(0, H * .56, W, H * .14);
      x.fillStyle = '#fff'; for (let i = 0; i < len; i += 30) { x.fillRect(i * kx, 4, 8 * kx, 14); x.fillRect(i * kx, H - 18, 8 * kx, 14); }
      x.fillStyle = '#ff7a1f'; for (const e of [0, W - 10]) for (let j = 0; j < 6; j++) x.fillRect(e, 10 + j * (H - 20) / 5 - 6, 10, 12);
      return;
    }
    x.fillStyle = '#3c3f42'; x.fillRect(0, 0, W, H); speckle(x, W, H, 40000, ['#34373a', '#46494c', '#2c2f31', '#505356'], 1, 2.5);
    x.fillStyle = 'rgba(20,20,20,.5)'; for (let i = 0; i < 30; i++) { const a = rnd(0, 1) < .5 ? rnd(60, 220) : rnd(len - 220, len - 60); x.fillRect(a * kx, H / 2 - rnd(5, 18) * ky / 3, rnd(20, 60) * kx, rnd(3, 6)); }
    x.save(); x.scale(kx, ky);
    x.fillStyle = '#f4f4f4';
    x.fillRect(0, 1.2, len, .9); x.fillRect(0, w - 2.1, len, .9);
    for (let s = 32; s < len - 32; s += 50) x.fillRect(s + 6, w / 2 - .45, 30, .9);
    const keys = Math.max(4, Math.floor(w / 6)); const kw = (w - 6) / (keys * 2);
    for (const end of [0, 1]) {
      for (let k = 0; k < keys; k++) { const zz = 3 + kw * (2 * k + .5); const xx = end ? len - 6 - 30 : 6; x.fillRect(xx, zz, 30, kw); }
      for (const d of [150, 300, 450]) if (d < len / 2 - 60) { const xx = end ? len - d - 22 : d; x.fillRect(xx, w * .2, 22, w * .08); x.fillRect(xx, w * .72, 22, w * .08); }
    }
    x.restore();
    // čísla dráhy
    const num = (t, cx, rot) => { x.save(); x.translate(cx * kx, H / 2); x.rotate(rot); x.scale(ky / kx * 1, 1); x.fillStyle = '#f4f4f4'; x.font = `800 ${H * .55}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 0); x.restore(); };
    num('09', 52, Math.PI / 2); num('27', len - 52, -Math.PI / 2);
  });
}

// ---------------------------------------------------------------- stavby
const plotObj = {};             // id → Group se stavbou
const markers = new T.Group(); scene.add(markers); markers.visible = false;
const markerMatPlus = new T.MeshBasicMaterial({ map: TX.plus, transparent: true, depthWrite: false });
const markerMatUp = new T.MeshBasicMaterial({ map: TX.up, transparent: true, depthWrite: false });
const plotLevel = id => (S.built[id] ? S.built[id].lvl : 0);
const builtType = id => (S.built[id] ? S.built[id].type : null);
const countType = t => Object.values(S.built).filter(b => b.type === t).length;
const modules = () => Object.keys(S.built).filter(k => builtType(k) === 'term').length;

function makeRunway(p, lvl) {
  const g = new T.Group(); const R = RUNWAY[lvl]; const len = R.len, w = R.w;
  const tex = runwayTex(lvl, len, w); tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping; tex.repeat.set(1, 1);
  const m = flat(len, w, MS({ color: 0xffffff, map: tex, roughness: lvl === 1 ? 1 : .85 }), 0, .2, 0, g); m.receiveShadow = true;
  if (lvl > 1) flat(len + 30, w + 14, MS({ color: 0x4a4e46, roughness: 1 }), 0, .14, 0, g);
  // spojky na pojezdovou dráhu
  const conn = MS({ color: 0xffffff, map: TX.asphalt, roughness: .9 });
  for (const sx of [-1, 1]) {
    const cx = sx * (len / 2 - 25), L = Math.abs(-140 - p.z), cz = (-140 - p.z) / 2;
    flat(22, L, lvl === 1 ? MS({ color: 0x6f8a45, roughness: 1 }) : conn, cx, .13, cz, g);
    flat(.6, L, M.yellow, cx, .17, cz, g);
  }
  if (lvl === 3) {
    const n = Math.floor(len / 30) * 2 + 40; const lg = new T.SphereGeometry(.45, 6, 4); const im = new T.InstancedMesh(lg, M.lamp, n); const o = new T.Object3D(); let i = 0;
    for (let x = -len / 2; x <= len / 2 && i < n - 40; x += 30) for (const s of [-1, 1]) { o.position.set(x, .5, s * (w / 2 + 1.5)); o.updateMatrix(); im.setMatrixAt(i++, o.matrix); }
    for (let k = 1; k <= 20 && i < n; k++) for (const s of [-1, 1]) { o.position.set(-len / 2 - k * 14, 1, s * 3); o.updateMatrix(); im.setMatrixAt(i++, o.matrix); }
    im.count = i; g.add(im);
  }
  // větrný rukáv
  cyl(.15, .15, 8, M.metal, -len / 2 + 40, 4, p.id === 'rw1' ? w / 2 + 14 : -w / 2 - 14, g, 6);
  const sock = cyl(.9, .35, 5, MS({ color: 0xff6a1f, roughness: .7 }), -len / 2 + 42.5, 7.6, p.id === 'rw1' ? w / 2 + 14 : -w / 2 - 14, g, 8); sock.rotation.z = Math.PI / 2;
  return g;
}
function makeTerminal(p) {
  const g = new T.Group();
  const ap = flat(170, 136, M.apron, 0, .08, -97, g); ap.receiveShadow = true;
  for (const lx of [-80, 0, 80]) { cyl(.35, .45, 22, M.metal, lx, 11, -26, g, 8); box(3.5, .6, 1.6, M.lamp, lx, 22.3, -26, g, false); }
  box(150, 3, 46, M.conc, 0, 1.5, 0, g);
  box(146, 10, 42, M.glass, 0, 8, 0, g);
  const roof = box(158, 1.4, 54, M.roof, 0, 13.7, 0, g); roof.castShadow = true;
  box(10, 3, 8, M.concDark, -40, 15.6, 6, g); box(14, 2.4, 10, M.concDark, 35, 15.4, -4, g);
  for (let i = -3; i <= 3; i++) cyl(.5, .5, 12, M.metal, i * 22, 7, 25.5, g, 8);
  box(150, .6, 12, M.roof, 0, 13, 30, g);
  if (p.mod === 0) {
    const sgn = new T.Mesh(new T.PlaneGeometry(60, 6), new T.MeshBasicMaterial({ map: signTex('OLÍČKOVO LETIŠTĚ', '#17324d', '#ffffff', 1024, 104) })); sgn.position.set(0, 17.6, 23.2); g.add(sgn);
    box(62, 7, .8, M.dark, 0, 17.6, 22.7, g);
  }
  return g;
}
function makeStand(p, lvl) {
  const g = new T.Group();
  flat(.5, 100, M.yellow, 0, .15, -48, g); flat(.8, 30, M.whiteLine, 0, .17, 2, g); box(10, .3, 1, M.yellow, 0, .2, 20, g, false);
  if (lvl >= 2) { // nástupní most z haly k letadlu
    const bx = 7.5, z0 = 32, z1 = 80, len = z1 - z0;
    box(3.6, 3.4, len, MS({ color: 0xd9dde2, roughness: .4, metalness: .5 }), bx, 6.4, (z0 + z1) / 2, g);
    cyl(.5, .5, 5, M.metal, bx, 2.5, z0 + 6, g, 8); box(.8, .8, 2, M.tire, bx, .4, z0 + 6, g);
    box(4.6, 4, 4, M.dark, bx, 6.4, z0 - 1, g);
  }
  return g;
}
function makeHeliPad() { const g = new T.Group(); const m = new T.Mesh(new T.CircleGeometry(18, 40).rotateX(-Math.PI / 2), MS({ color: 0xffffff, map: TX.heli, roughness: .9 })); m.position.y = .25; m.receiveShadow = true; g.add(m); return g; }
function makeHangar() {
  const g = new T.Group(); const arch = new T.CylinderGeometry(26, 26, 58, 28, 1, true, 0, Math.PI); arch.rotateX(Math.PI / 2); arch.rotateZ(Math.PI / 2);
  const a = mesh(arch, MS({ color: 0xa7b0b8, roughness: .45, metalness: .7, side: T.DoubleSide }), 0, 0, 0, g); a.scale.set(1, .62, 1);
  const door = new T.Mesh(new T.CircleGeometry(26, 28, 0, Math.PI), MS({ color: 0x6d7780, roughness: .6, metalness: .5, side: T.DoubleSide })); door.scale.set(1, .62, 1); door.position.set(0, 0, -29); g.add(door);
  const back = door.clone(); back.position.z = 29; g.add(back);
  flat(60, 30, M.apron, 0, .1, -44, g);
  return g;
}
function makeTower() {
  const g = new T.Group(); cyl(4.2, 5.2, 40, M.conc, 0, 20, 0, g, 18);
  cyl(7.5, 5.5, 3, M.conc, 0, 41.5, 0, g, 18); cyl(8.2, 7.2, 6, M.glass, 0, 46, 0, g, 18); cyl(9, 9, 1, M.roof, 0, 49.5, 0, g, 18);
  cyl(.2, .2, 8, M.metal, 0, 54, 0, g, 6); const l = mesh(new T.SphereGeometry(.6, 8, 6), MS({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 2 }), 0, 58, 0, g, false);
  box(16, 6, 12, M.conc, 10, 3, 6, g); return g;
}
function makeFuel() { const g = new T.Group(); flat(66, 56, M.concDark, 0, .15, 0, g); for (const [x, z] of [[-18, -12], [0, -12], [18, -12], [-9, 12], [9, 12]]) { cyl(7, 7, 10, MS({ color: 0xeef0f2, roughness: .4, metalness: .4 }), x, 5, z, g, 24); cyl(7.2, 7.2, .5, M.metal, x, 10.2, z, g, 24); } return g; }
function makeLand(type) {
  const g = new T.Group(); flat(118, 70, M.conc, 0, .14, 0, g);
  const label = (t, bg, y, z, w = 34) => { const s = new T.Mesh(new T.PlaneGeometry(w, w / 5.3), new T.MeshBasicMaterial({ map: signTex(t, bg, '#fff') })); s.position.set(0, y, z); s.rotation.y = Math.PI; g.add(s); };
  if (type === 'rest') {
    box(56, 9, 32, MS({ color: 0xb4825a, roughness: .8 }), 0, 4.5, 4, g); box(52, 6, .4, M.glass, 0, 4, -12.2, g); box(60, 1, 36, M.roof, 0, 9.5, 4, g);
    const aw = box(56, .4, 6, MS({ color: 0xffffff, map: ctex(128, 16, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#d8382f'; x.fillRect(i * 8, 0, 8, 16); } }, 1, 1), roughness: .7 }), 0, 7, -15, g); aw.rotation.x = -.25;
    label('RESTAURACE', '#a2302a', 12.4, -12.5);
    for (let i = 0; i < 6; i++) { cyl(1.2, 1.2, .1, M.wood, -22 + i * 9, 1.1, -24, g, 10); cyl(.15, .15, 1.1, M.metal, -22 + i * 9, .55, -24, g, 6); }
  } else if (type === 'cafe') {
    box(34, 7, 24, MS({ color: 0xe9dcc4, roughness: .8 }), 0, 3.5, 6, g); box(30, 5, .4, M.glass, 0, 3.4, -6.2, g); box(37, .8, 27, MS({ color: 0x4b3a2e, roughness: .7 }), 0, 7.4, 6, g);
    label('KAVÁRNA', '#6a4630', 9.6, -6.6, 26);
    for (let i = 0; i < 4; i++) { const x = -15 + i * 10; cyl(.12, .12, 3, M.metal, x, 1.5, -18, g, 6); const u = mesh(new T.ConeGeometry(3.4, 1.2, 10), MS({ color: i % 2 ? 0x2e8b57 : 0xf2f2f2, roughness: .8 }), x, 3.4, -18, g); cyl(1, 1, .1, M.wood, x, 1, -18, g, 10); }
  } else if (type === 'shop') {
    box(52, 10, 34, MS({ color: 0x3a6ea5, roughness: .6, metalness: .2 }), 0, 5, 4, g); box(48, 7, .4, M.glass, 0, 4, -13.2, g); label('OBCHOD', '#e0447c', 12, -13.6, 28);
  } else if (type === 'park') {
    flat(112, 64, MS({ color: 0xffffff, map: ctex(256, 128, (x, w, h) => { x.fillStyle = '#3e4144'; x.fillRect(0, 0, w, h); speckle(x, w, h, 3000, ['#35383a', '#4a4d4f'], 1, 2); x.fillStyle = '#ddd'; for (let i = 0; i <= 16; i++) { x.fillRect(i * 16, 0, 2, 44); x.fillRect(i * 16, h - 44, 2, 44); } }, 1, 1), roughness: .9 }), 0, .2, 0, g);
    const n = 26, im = new T.InstancedMesh(carGeo, MS({ color: 0xffffff, roughness: .35, metalness: .5 }), n), o = new T.Object3D(), c = new T.Color();
    for (let i = 0; i < n; i++) { const row = i < 13 ? -1 : 1; const k = i % 13; o.position.set(-48 + k * 8 + rnd(-.3, .3), 0, row * 22 + rnd(-.5, .5)); o.rotation.y = Math.PI / 2 + (row > 0 ? Math.PI : 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(CAR_COLS[i % CAR_COLS.length])); }
    im.castShadow = true; g.add(im);
  } else if (type === 'hotel') {
    box(44, 46, 26, M.hotel, 0, 23, 6, g); box(46, 1.2, 28, M.roof, 0, 46.6, 6, g); box(30, 5, 14, M.glass, 0, 2.5, -12, g); label('HOTEL', '#17324d', 50, -7.2, 30);
  }
  return g;
}
function refreshPlot(id) {
  if (plotObj[id]) { scene.remove(plotObj[id]); plotObj[id] = null; }
  const p = PLOTS[id], b = S.built[id]; if (!b) return;
  let g;
  if (b.type === 'rw') g = makeRunway(p, id === 'rw2' ? 3 : b.lvl);
  else if (b.type === 'term') g = makeTerminal(p);
  else if (b.type === 'stand') g = makeStand(p, b.lvl);
  else if (b.type === 'heli') g = makeHeliPad();
  else if (b.type === 'hangar') g = makeHangar();
  else if (b.type === 'tower') g = makeTower();
  else if (b.type === 'fuel') g = makeFuel();
  else g = makeLand(b.type);
  g.position.set(p.x, 0, p.z); g.traverse(o => { o.userData.plot = id; });
  plotObj[id] = g; scene.add(g);
}
function refreshMarkers() {
  markers.clear();
  for (const id in PLOTS) {
    const p = PLOTS[id], b = S.built[id];
    let mat = null;
    if (!b) mat = markerMatPlus;
    else if (canUpgrade(id)) mat = markerMatUp;
    if (!mat) continue;
    if (p.kind === 'stand' && !b && !S.built['t' + p.mod]) continue;
    if (p.kind === 'rw') { const len = id === 'rw2' ? 1100 : RUNWAY[Math.min(3, (b ? b.lvl : 0) + 1)].len; const m = flat(len, 40, mat, p.x, .6, p.z, markers); m.userData.plot = id; m.renderOrder = 2; continue; }
    const m = flat(p.w * .9, p.d * .9, mat, p.x, .6, p.z, markers); m.userData.plot = id; m.renderOrder = 2;
  }
}
function canUpgrade(id) {
  const b = S.built[id]; if (!b) return false;
  if (id === 'rw1') return b.lvl < 3;
  if (b.type === 'stand') return b.lvl < 2;
  return false;
}

// ---------------------------------------------------------------- auta a lidé (hromadně kreslení)
const CAR_COLS = ['#d8282f', '#f2f2f2', '#1f2a36', '#9aa3ab', '#1f6fd1', '#2e7d4f', '#e8b923', '#5b3a8a', '#b0b5ba'];
const carGeo = (() => {
  const a = new T.BoxGeometry(4.4, 1.1, 1.9); a.translate(0, .75, 0);
  const b = new T.BoxGeometry(2.4, .85, 1.7); b.translate(-.2, 1.7, 0);
  const pos = [...a.attributes.position.array, ...b.attributes.position.array], nor = [...a.attributes.normal.array, ...b.attributes.normal.array];
  const idx = [...a.index.array, ...b.index.array.map(i => i + a.attributes.position.count)];
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
})();
const CARS = 50, carMesh = new T.InstancedMesh(carGeo, MS({ color: 0xffffff, roughness: .3, metalness: .55 }), CARS); carMesh.castShadow = true; scene.add(carMesh);
const cars = []; for (let i = 0; i < CARS; i++) { cars.push({ on: false }); carMesh.setColorAt(i, new T.Color(CAR_COLS[i % CAR_COLS.length])); }
const PEOPLE = 600, personGeo = new T.CapsuleGeometry(.28, 1.05, 3, 7); personGeo.translate(0, .82, 0);
const pplMesh = new T.InstancedMesh(personGeo, MS({ color: 0xffffff, roughness: .8 }), PEOPLE); pplMesh.castShadow = false; scene.add(pplMesh);
const ppl = []; const PCOLS = ['#d8382f', '#2f6fd8', '#f2c200', '#2e8b57', '#f5f5f5', '#222831', '#ff7f50', '#8a3fd1', '#4fb3d9', '#c9a27e'];
for (let i = 0; i < PEOPLE; i++) { ppl.push({ on: false }); pplMesh.setColorAt(i, new T.Color(PCOLS[i % PCOLS.length])); }
const tmpO = new T.Object3D();
function hideInst(m, i) { tmpO.position.set(0, -500, 0); tmpO.scale.set(.001, .001, .001); tmpO.updateMatrix(); m.setMatrixAt(i, tmpO.matrix); tmpO.scale.set(1, 1, 1); }
for (let i = 0; i < CARS; i++) hideInst(carMesh, i); for (let i = 0; i < PEOPLE; i++) hideInst(pplMesh, i);
let pplFree = 0;
function walker(pts, delay = 0, v = rnd(4.5, 6.5)) {
  for (let k = 0; k < PEOPLE; k++) {
    const i = (pplFree + k) % PEOPLE; const a = ppl[i]; if (a.on) continue;
    pplFree = i + 1; Object.assign(a, { on: true, x: pts[0][0], z: pts[0][1], pts, k: 1, v, delay, ph: rnd(0, 6) }); return;
  }
}
function spawnCar() {
  const c = cars.find(c => !c.on); if (!c) return;
  Object.assign(c, { on: true, x: 1700, z: 106, v: 22, stopX: rnd(-320, 320), wait: 0, stopped: false });
}
function updateCrowd(dt) {
  for (let i = 0; i < PEOPLE; i++) {
    const a = ppl[i]; if (!a.on) continue;
    if (a.delay > 0) { a.delay -= dt; if (a.delay > 0) continue; }
    const t = a.pts[a.k]; const dx = t[0] - a.x, dz = t[1] - a.z, d = Math.hypot(dx, dz), st = a.v * dt;
    if (d <= st) { a.x = t[0]; a.z = t[1]; a.k++; if (a.k >= a.pts.length) { a.on = false; hideInst(pplMesh, i); continue; } }
    else { a.x += dx / d * st; a.z += dz / d * st; }
    a.ph += dt * 9; tmpO.position.set(a.x, Math.abs(Math.sin(a.ph)) * .12, a.z); tmpO.rotation.set(0, Math.atan2(dx, dz), 0); tmpO.updateMatrix(); pplMesh.setMatrixAt(i, tmpO.matrix);
  }
  pplMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < CARS; i++) {
    const c = cars[i]; if (!c.on) continue;
    if (!c.stopped) { const dist = c.x - c.stopX; c.v = clamp(dist * .5, 2, 22); c.x -= c.v * dt; if (dist < .5) { c.stopped = true; c.wait = 3; walker([[c.x, c.z + 4], [c.x + rnd(-4, 4), 92], [clamp(c.x, -440, 440), 86]], 0); } }
    else if (c.wait > 0) c.wait -= dt;
    else { c.v = Math.min(24, c.v + dt * 8); c.x -= c.v * dt; if (c.x < -1700) { c.on = false; hideInst(carMesh, i); continue; } }
    tmpO.position.set(c.x, .12, c.z); tmpO.rotation.set(0, Math.PI, 0); tmpO.updateMatrix(); carMesh.setMatrixAt(i, tmpO.matrix);
  }
  carMesh.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- modely letadel a vrtulníků
function wingGeo(c0, c1, span, sweep, t) {
  const s = new T.Shape(), h = span / 2;
  s.moveTo(0, 0); s.lineTo(-sweep, h); s.lineTo(-sweep - c1, h); s.lineTo(-c0, 0); s.lineTo(-sweep - c1, -h); s.lineTo(-sweep, -h); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, -t / 2, 0); return g;
}
function finGeo(c0, c1, h, sweep, t) {
  const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(-sweep, h); s.lineTo(-sweep - c1, h); s.lineTo(-c0, 0); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); return g;
}
function fuselageGeo(L, R) {
  const pts = [new T.Vector2(0, -L / 2)]; const N = 30;
  for (let i = 0; i <= N; i++) {
    const u = i / N; let r;
    if (u < .24) r = R * (.2 + .8 * Math.sin(u / .24 * Math.PI / 2));
    else if (u > .85) r = R * Math.sqrt(Math.max(0, 1 - ((u - .85) / .15) ** 2));
    else r = R;
    pts.push(new T.Vector2(Math.max(r, .001), (u - .5) * L));
  }
  const g = new T.LatheGeometry(pts, 22); g.rotateZ(-Math.PI / 2); return g;
}
function propeller(r, blades, parent, x, y, z) {
  const p = new T.Group(); p.position.set(x, y, z); parent.add(p);
  for (let i = 0; i < blades; i++) { const b = box(.08, r * 2, r * .14, M.dark, 0, 0, 0, p, false); b.rotation.x = i * Math.PI / blades; }
  const disc = new T.Mesh(new T.CircleGeometry(r, 24), new T.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: .12, depthWrite: false, side: T.DoubleSide }));
  disc.rotation.y = Math.PI / 2; p.add(disc);
  return p;
}
const navGeo = new T.SphereGeometry(1, 8, 6);
function makePlane(type, color) {
  const sp = PLANES[type].m, { L, R, span } = sp; const g = new T.Group(); g.rotation.order = 'YZX';
  const body = new T.Group(); g.add(body);
  const liv = MS({ color, roughness: .35, metalness: .2 });
  const low = sp.wing === 'low', jet = sp.eng.startsWith('jet');
  const gearH = low ? R * .8 : R * .55, yc = gearH + R;
  mesh(fuselageGeo(L, R), M.white, 0, yc, 0, body);
  box(L * .56, R * .17, R * 1.96 + .04, M.dark, L * .03, yc + R * .25, 0, body, false);
  box(L * .74, R * .1, R * 2 + .06, liv, -L * .02, yc - R * .12, 0, body, false);
  const visor = mesh(new T.SphereGeometry(1, 16, 10), M.dark, L * .415, yc + R * .42, 0, body, false); visor.scale.set(L * .055, R * .28, R * .72);
  const c0 = jet ? L * .2 : L * .14, sweep = jet ? span * .2 : span * .02, wx = jet ? L * .1 : L * .12, wy = low ? yc - R * .6 : yc + R * .9;
  mesh(wingGeo(c0, c0 * (jet ? .3 : .6), span, sweep, R * .14), M.wing, wx, wy, 0, body);
  const finH = R * (jet ? 2.4 : 2.1), fx = -L * .3;
  mesh(finGeo(L * .16, L * .07, finH, L * .1, R * .1), liv, fx, yc + R * .5, 0, body);
  const sy = sp.tail === 'T' ? yc + R * .5 + finH : yc + R * .25, sx = sp.tail === 'T' ? fx - L * .1 : -L * .36;
  mesh(wingGeo(L * .09, L * .05, span * .34, jet ? span * .06 : span * .02, R * .08), M.wing, sx, sy, 0, body);
  const props = [];
  if (sp.eng === 'prop1') {
    const sp1 = mesh(new T.ConeGeometry(R * .35, R * .6, 12), M.dark, L / 2 + R * .2, yc, 0, body, false); sp1.rotation.z = -Math.PI / 2;
    props.push(propeller(R * 1.5, 2, body, L / 2 + .1, yc, 0));
  } else if (sp.eng.startsWith('prop')) {
    const rr = sp.eng === 'prop2b' ? R * .32 : R * .3, pr = sp.eng === 'prop2b' ? R * 1.35 : R * 1.25;
    for (const s of [-1, 1]) {
      const z = s * span * .2; const nl = L * .2, nx = wx + nl * .3 - sweep * .2;
      const n = cyl(rr, rr * .8, nl, M.white, nx, wy - rr * .3, z, body, 12); n.rotation.z = Math.PI / 2;
      const cone = mesh(new T.ConeGeometry(rr * .7, rr * 1.4, 10), M.dark, nx + nl / 2 + rr * .5, wy - rr * .3, z, body, false); cone.rotation.z = -Math.PI / 2;
      props.push(propeller(pr, 4, body, nx + nl / 2 + .15, wy - rr * .3, z));
    }
  } else {
    const re = sp.eng === 'jet2b' ? R * .52 : R * .44, le = re * 3.4;
    for (const s of [-1, 1]) {
      const sz = s * span * .17, lx = wx - sweep * .34 + le * .35;
      const n = cyl(re, re * .82, le, M.white, lx, wy - re * 1.1, sz, body, 18); n.rotation.z = Math.PI / 2;
      const intake = new T.Mesh(new T.CircleGeometry(re * .86, 18), M.dark); intake.rotation.y = Math.PI / 2; intake.position.set(lx + le / 2 + .02, wy - re * 1.1, sz); body.add(intake);
      box(le * .5, re * .8, .3, M.wing, lx - le * .15, wy - re * .35, sz, body, false);
      const ring = cyl(re * 1.01, re * 1.01, le * .18, liv, lx + le * .32, wy - re * 1.1, sz, body, 18); ring.rotation.z = Math.PI / 2;
    }
  }
  for (const [z, c] of [[-span / 2, 0xff2a2a], [span / 2, 0x2aff5a]]) { const l = new T.Mesh(navGeo, new T.MeshBasicMaterial({ color: c })); l.position.set(wx - sweep - c0 * .2, wy, z); l.scale.setScalar(Math.max(.18, R * .1)); body.add(l); }
  const gear = new T.Group(); body.add(gear);
  const wr = Math.max(.2, gearH * .42), mainX = wx - c0 * .55, mz = low ? span * .09 : R * 1.05;
  const wheel = (x, z) => { const w = cyl(wr, wr, wr * .8, M.tire, x, wr, z, gear, 10, false); w.rotation.x = Math.PI / 2; box(.12, gearH, .12, M.metal, x, wr + gearH / 2, z, gear, false); };
  wheel(L * .36, 0); wheel(mainX, mz); wheel(mainX, -mz);
  return { g, body, props, gear, liv, yc, rotors: [] };
}
function makeHeli(type, color) {
  const s = PLANES[type].m.s; const g = new T.Group(); g.rotation.order = 'YZX'; const body = new T.Group(); g.add(body);
  const liv = MS({ color, roughness: .35, metalness: .25 });
  const b = mesh(new T.SphereGeometry(1, 20, 14), liv, 0, 2 * s, 0, body); b.scale.set(2.7 * s, 1.35 * s, 1.3 * s);
  const c = mesh(new T.SphereGeometry(1, 18, 12), M.dark, 1.45 * s, 2.15 * s, 0, body, false); c.scale.set(1.45 * s, 1.05 * s, 1.08 * s);
  const tb = cyl(.18 * s, .4 * s, 5.4 * s, liv, -4.6 * s, 2.5 * s, 0, body, 10); tb.rotation.z = Math.PI / 2;
  mesh(finGeo(1.3 * s, .7 * s, 1.8 * s, .9 * s, .14 * s), liv, -6.7 * s, 2.4 * s, 0, body);
  box(1.6 * s, .08 * s, 1.8 * s, liv, -6.4 * s, 2.6 * s, 0, body);
  for (const z of [-1, 1]) { const sk = cyl(.1 * s, .1 * s, 4.6 * s, M.metal, 0, .12 * s, z * 1.15 * s, body, 6, false); sk.rotation.z = Math.PI / 2; for (const x of [-1, 1]) { const st = box(.1 * s, 1 * s, .1 * s, M.metal, x * 1 * s, .6 * s, z * 1 * s, body, false); st.rotation.x = z * .3; } }
  cyl(.25 * s, .35 * s, .8 * s, M.metal, 0, 3.55 * s, 0, body, 8);
  const rot = new T.Group(); rot.position.set(0, 4 * s, 0); body.add(rot);
  for (let i = 0; i < 4; i++) { const bl = box(5.6 * s, .05 * s, .32 * s, M.dark, 0, 0, 0, rot, true); bl.geometry.translate(2.8 * s, 0, 0); bl.rotation.y = i * Math.PI / 2; }
  const disc = new T.Mesh(new T.CircleGeometry(5.6 * s, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: .1, depthWrite: false, side: T.DoubleSide })); rot.add(disc);
  const tr = new T.Group(); tr.position.set(-6.9 * s, 3.3 * s, .2 * s); body.add(tr);
  for (let i = 0; i < 2; i++) { const bl = box(.1 * s, 1.6 * s, .12 * s, M.dark, 0, 0, 0, tr, false); bl.rotation.z = i * Math.PI / 2; }
  return { g, body, props: [], gear: null, liv, yc: 0, rotors: [rot], tail: tr };
}

// ---------------------------------------------------------------- pravidla hry
const fmt = n => Math.round(n).toLocaleString('cs-CZ').replace(/\s/g, ' ') + ' Kč';
const fmtS = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace('.', ',') + ' mil. Kč'; if (a >= 1e4) return s + Math.round(a / 1e3) + ' tis. Kč'; return s + Math.round(a) + ' Kč'; };
const stars = r => { const f = Math.round(r); return '★'.repeat(f) + '☆'.repeat(5 - f); };
function ticket(d, f) { const pl = PLANES[f.type]; let p = (2000 + 12 * d.km) * (pl.kind === 'heli' ? 1.5 : 1); if (f.upg.comfort) p *= 1.15; return Math.round(p / 10) * 10; }
function awayTime(d, f) { return Math.min(220, 14 + d.km / 28) * (f.upg.fast ? .78 : 1); }
function fuelCost(d, f) { return d.km * 2 * PLANES[f.type].fuel * (f.upg.eco ? .75 : 1) * (S.built.fuel ? .8 : 1); }
function runwayLvl(id) { if (!S.built[id]) return 0; return id === 'rw2' ? 3 : S.built[id].lvl; }
function bestRunwayLvl() { return Math.max(runwayLvl('rw1'), runwayLvl('rw2')); }
function homeOk(f, plotId) { const pl = PLANES[f.type], b = S.built[plotId]; if (!b) return false; if (pl.kind === 'heli') return b.type === 'heli'; return b.type === 'stand' && (!pl.big || b.lvl >= 2); }
function freeHome(type) {
  const pl = PLANES[type], used = new Set(S.fleet.map(f => f.home));
  const ids = Object.keys(S.built).filter(id => !used.has(id) && homeOk({ type }, id));
  if (!pl.big) ids.sort((a, b) => S.built[a].lvl - S.built[b].lvl); // malá letadla nejdřív na malá stání
  return ids[0] || null;
}
function earn(v, label, pos) { S.money += v; S.today.inc += v; if (label && pos) fly('+' + fmtS(v) + label, pos); }
function spend(v) { S.money -= v; S.today.exp += v; }
function canPay(v) { return S.money >= v; }
function assets() { let a = 0; for (const id in S.built) { const b = S.built[id]; if (BT[b.type]) a += BT[b.type].cost * (b.type === 'stand' && b.lvl > 1 ? 4 : 1); if (b.type === 'rw') a += [0, 0, 1.2e6, 7.2e6][id === 'rw2' ? 3 : b.lvl]; } for (const f of S.fleet) a += PLANES[f.type].price * .7; return a; }
function loanLimit() { return Math.max(0, 3e6 + assets() * .5 - S.loan.left); }

// ---------------------------------------------------------------- letadla v pohybu
const planes = [];   // běhová data: { f, m, st, ... }
const RW = { rw1: { busy: null }, rw2: { busy: null } };
function homePos(f) { const p = PLOTS[f.home]; return p.kind === 'heli' ? { x: p.x, z: p.z } : { x: p.x, z: -35 }; }
function spawnPlane(f) {
  const pl = PLANES[f.type]; const m = pl.kind === 'heli' ? makeHeli(f.type, f.color) : makePlane(f.type, f.color);
  const P = { f, m, st: 'park', timer: 3 + Math.random() * 4, path: null, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, rw: null, pax: 0, waitT: 0, heli: pl.kind === 'heli' };
  m.g.traverse(o => { o.userData.plane = P; });
  scene.add(m.g); planes.push(P); parkAtHome(P); return P;
}
function parkAtHome(P) { const h = homePos(P.f); P.x = h.x; P.z = h.z; P.y = 0; P.yaw = P.heli ? -Math.PI / 2 : -Math.PI / 2; P.pitch = 0; P.m.g.visible = true; P.st = 'park'; P.path = null; placePlane(P); }
function removePlane(P) { scene.remove(P.m.g); planes.splice(planes.indexOf(P), 1); for (const k in RW) if (RW[k].busy === P) RW[k].busy = null; if (follow === P) follow = null; }
function placePlane(P) { P.m.g.position.set(P.x, P.y, P.z); P.m.g.rotation.set(0, P.yaw, P.pitch); if (P.m.gear) P.m.gear.visible = P.y < 14; }
function setPath(P, nodes, done) { P.path = nodes; P.pi = 0; P.done = done; P.seg0 = { x: P.x, y: P.y, z: P.z, v: Math.max(P.v, 2) }; P.segLen = Math.hypot(nodes[0].x - P.x, nodes[0].y - P.y, nodes[0].z - P.z) || .001; }
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function blocked(P) {
  if (P.heli || P.y > 1 || !(P.st === 'taxi' || P.st === 'taxin' || (P.st === 'takeoff' && P.pi < 1))) return false;
  const mx = P.mdx || 0, mz = P.mdz || 0; if (!mx && !mz) return false;
  for (const Q of planes) {
    if (Q === P || Q.heli || Q.y > 1 || !Q.m.g.visible || Q.st === 'park' || Q.st === 'board' || Q.st === 'land') continue;
    const dx = Q.x - P.x, dz = Q.z - P.z, d = Math.hypot(dx, dz);
    const need = (PLANES[P.f.type].m.L + PLANES[Q.f.type].m.L) * .5 + 8;
    if (d > need || d < .01) continue;
    if ((dx * mx + dz * mz) / d < .5) continue;           // není přede mnou
    const qx = Q.mdx || 0, qz = Q.mdz || 0;
    const meAhead = (Q.path && (-dx * qx - dz * qz) / d > .5);
    if (meAhead && P.f.uid < Q.f.uid) continue;           // navzájem se blokují: starší letadlo jede první
    return true;
  }
  return false;
}
function movePlane(P, dt) {
  let n = P.path[P.pi]; if (!n) return;
  if (blocked(P)) { P.seg0.v = 2; return; }
  const dx = n.x - P.x, dy = n.y - P.y, dz = n.z - P.z, dist = Math.hypot(dx, dy, dz), hd = Math.hypot(dx, dz);
  P.v = P.seg0.v + (n.v - P.seg0.v) * clamp(1 - dist / P.segLen, 0, 1); P.v = Math.max(P.v, 1.5);
  const step = P.v * dt;
  if (hd > .05) { const ty = Math.atan2(-dz, dx) + (n.rev ? Math.PI : 0); P.yaw += angDiff(P.yaw, ty) * Math.min(1, dt * (P.y > 5 ? 1.2 : 3)); }
  const tp = P.st === 'land' ? .06 : (n.rev || hd < .05) ? 0 : clamp(Math.atan2(dy, hd), -.12, .25);
  P.pitch += (tp - P.pitch) * Math.min(1, dt * 2);
  if (step >= dist) {
    P.x = n.x; P.y = n.y; P.z = n.z; if (n.ev) n.ev(P); P.pi++;
    if (P.pi >= P.path.length) { P.path = null; const d = P.done; P.done = null; if (d) d(P); return; }
    const nn = P.path[P.pi]; P.seg0 = { x: P.x, y: P.y, z: P.z, v: n.v }; P.segLen = Math.hypot(nn.x - P.x, nn.y - P.y, nn.z - P.z) || .001;
  } else { P.x += dx / dist * step; P.y += dy / dist * step; P.z += dz / dist * step; }
  if (hd > .05) { P.mdx = dx / hd; P.mdz = dz / hd; }
}
function crewCheck() {
  let left = S.staff.pilot;
  for (const P of planes) { const need = PLANES[P.f.type].pilots; P.crew = left >= need; if (P.crew) left -= need; }
}
function planeProblem(P) {
  const f = P.f, pl = PLANES[f.type];
  if (!f.route) return 'Nemá trasu – vyber město';
  if (!P.crew) return 'Chybí pilot – najmi ho v 👷 Lidé';
  if (!pl.heli && pl.kind !== 'heli') { if (bestRunwayLvl() < pl.rw) return 'Dráha je moc krátká'; if (pl.tower && !S.built.tw) return 'Chybí řídicí věž'; }
  if (DEST[f.route].km > pl.km) return 'Tam nedoletí';
  return null;
}
function pickRunway(pl) { const ok = ['rw1', 'rw2'].filter(id => runwayLvl(id) >= pl.rw); if (!ok.length) return null; return ok.sort((a, b) => planes.filter(p => p.rw === a).length - planes.filter(p => p.rw === b).length)[0]; }
function rwGeom(id) { const len = RUNWAY[runwayLvl(id)].len, z = PLOTS[id].z; return { len, z, xw: -len / 2 + 25, xe: len / 2 - 25, xt: -len / 2 + 55 }; }
function boardTime(P) { const b = PLANES[P.f.type].board; return Math.max(10, b * 1.2 / (1 + .25 * S.staff.handler)) + 4; }
function standDoor(P) { const h = homePos(P.f); return P.heli ? [h.x - 3, h.z + 2] : [h.x + PLANES[P.f.type].m.R + 1, h.z + PLANES[P.f.type].m.L * .3]; }
function termDoorFor(P) { const h = homePos(P.f); if (P.heli) return [440, 38]; const p = PLOTS[P.f.home]; return [PLOTS['t' + p.mod].x + (h.x > PLOTS['t' + p.mod].x ? 30 : -30), 38]; }
function bigStand(P) { const b = S.built[P.f.home]; return b && b.type === 'stand' && b.lvl >= 2; }
function spawnWalkers(P, n, out) {
  const vis = Math.min(n, P.heli ? n : 26); const door = standDoor(P), term = termDoorFor(P);
  if (bigStand(P)) return; // lidé jdou krytým mostem
  for (let i = 0; i < vis; i++) { const pts = out ? [[term[0] + rnd(-3, 3), term[1]], [door[0] + rnd(-1, 1), door[1]]] : [[door[0], door[1]], [term[0] + rnd(-3, 3), term[1]], [term[0] + rnd(-3, 3), term[1] + 4]]; walker(pts, i * .45 + rnd(0, .3), rnd(6, 8)); }
}
function updatePlane(P, dt) {
  const f = P.f, pl = PLANES[f.type], m = P.m;
  for (const pr of m.props) pr.rotation.x += dt * (P.st === 'park' ? 0 : 40);
  for (const r of m.rotors) r.rotation.y += dt * (P.st === 'park' ? 0 : P.st === 'board' ? 6 : 26);
  if (m.tail) m.tail.rotation.z += dt * (P.st === 'park' ? 0 : 40);
  if (P.path) movePlane(P, dt);
  switch (P.st) {
    case 'park': {
      P.timer -= dt; if (P.timer > 0) break;
      const prob = planeProblem(P); P.prob = prob; if (prob) { P.waitT = 0; break; }
      const d = DEST[f.route]; const w = S.wait[d.id] || 0;
      P.waitT += dt;
      if (w < pl.seats * .6 && P.waitT < 15) { P.prob = 'Čeká na cestující (' + Math.floor(w) + ')'; break; }
      P.waitT = 0; P.prob = null;
      const pax = Math.min(pl.seats, Math.floor(w)); S.wait[d.id] = w - pax; P.pax = pax;
      const price = ticket(d, f); if (pax > 0) earn(pax * price, ' 🎫', P.m.g.position); S.stats.pax += pax;
      spawnWalkers(P, pax, true); P.st = 'board'; P.timer = boardTime(P); P.dest = d.id;
      break;
    }
    case 'board': P.timer -= dt; if (P.timer <= 0) depart(P); break;
    case 'hold': {
      const rw = RW[P.rw]; const first = planes.filter(q => q.st === 'hold' && q.rw === P.rw).sort((a, b) => a.x - b.x)[0];
      const landing = planes.some(q => q.st === 'waitland' && q.rw === P.rw);
      if (!rw.busy && first === P && !landing) { rw.busy = P; const g = rwGeom(P.rw);
        spend(fuelCost(DEST[P.dest], f));
        P.st = 'takeoff'; setPath(P, [{ x: g.xw, y: 0, z: -140, v: 12 }, { x: g.xw, y: 0, z: g.z, v: 10 }, { x: g.xw + pl.lift, y: 0, z: g.z, v: pl.vr }, { x: g.xw + pl.lift + 500, y: 60, z: g.z, v: pl.vr * 1.5, ev: p => { if (RW[p.rw].busy === p) RW[p.rw].busy = null; } }, { x: g.xw + pl.lift + 1000, y: 190, z: g.z - 120, v: pl.vr * 3.2 }], p => { p.st = 'away'; p.m.g.visible = false; p.timer = awayTime(DEST[p.dest], f); });
        sfx('takeoff', P);
      } break;
    }
    case 'away': P.timer -= dt; if (P.timer <= 0) arrive(P); break;
    case 'waitland': arrive(P); break;
  }
  if (P.m.g.visible) placePlane(P);
}
function depart(P) {
  const pl = PLANES[P.f.type], h = homePos(P.f);
  if (P.heli) {
    spend(fuelCost(DEST[P.dest], P.f)); P.st = 'takeoff';
    setPath(P, [{ x: h.x, y: 30, z: h.z, v: 7 }, { x: h.x + 500, y: 130, z: h.z - 300, v: 50 }, { x: h.x + 1500, y: 220, z: h.z - 700, v: 80 }], p => { p.st = 'away'; p.m.g.visible = false; p.timer = awayTime(DEST[p.dest], p.f); });
    sfx('heli', P); return;
  }
  P.rw = pickRunway(pl); if (!P.rw) { P.st = 'park'; P.timer = 2; return; }
  const g = rwGeom(P.rw); const ahead = planes.filter(p => p !== P && p.rw === P.rw && (p.st === 'taxi' || p.st === 'hold')).length;
  P.st = 'taxi'; P.v = 0;
  setPath(P, [{ x: h.x, y: 0, z: -105, v: 12, rev: true }, { x: h.x, y: 0, z: -140, v: 8, rev: true }, { x: g.xw + 30 + ahead * 75, y: 0, z: -140, v: 20 }], p => { p.st = 'hold'; });
}
function arrive(P) {
  const pl = PLANES[P.f.type], h = homePos(P.f);
  if (P.heli) {
    P.x = h.x + 1500; P.y = 220; P.z = h.z - 700; P.v = 80; P.m.g.visible = true; P.st = 'land';
    setPath(P, [{ x: h.x + 400, y: 110, z: h.z - 240, v: 50 }, { x: h.x, y: 25, z: h.z, v: 10 }, { x: h.x, y: 0, z: h.z, v: 3 }], landed); sfx('heli', P); return;
  }
  if (!P.rw || runwayLvl(P.rw) < pl.rw) P.rw = pickRunway(pl);
  if (!P.rw) { P.st = 'waitland'; return; }
  const rw = RW[P.rw]; if (rw.busy && rw.busy !== P) { P.st = 'waitland'; return; }
  rw.busy = P; const g = rwGeom(P.rw);
  P.x = g.xt - 700; P.y = 70; P.z = g.z; P.yaw = 0; P.v = pl.vl * 1.5; P.m.g.visible = true; P.st = 'land';
  setPath(P, [{ x: g.xt, y: 0, z: g.z, v: pl.vl }, { x: g.xt + pl.stop, y: 0, z: g.z, v: 22 }, { x: g.xe, y: 0, z: g.z, v: 22 },
    { x: g.xe, y: 0, z: -140, v: 15, ev: p => { if (RW[p.rw].busy === p) RW[p.rw].busy = null; p.st = 'taxin'; } }, { x: h.x, y: 0, z: -140, v: 22 }, { x: h.x, y: 0, z: -35, v: 7 }], landed);
  sfx('land', P);
}
function landed(P) {
  const f = P.f, pl = PLANES[f.type], d = DEST[P.dest];
  if (RW[P.rw] && RW[P.rw].busy === P) RW[P.rw].busy = null;
  P.st = 'park'; P.y = 0; P.pitch = 0; P.yaw = -Math.PI / 2; P.v = 0;
  const inb = Math.round(pl.seats * Math.min(1, .3 + S.rep * .13) * rnd(.8, 1));
  if (d && inb > 0) { earn(inb * ticket(d, f), ' 🎫', P.m.g.position); S.stats.pax += inb; paxExtras(inb, true); spawnWalkers(P, inb, false); }
  S.stats.flights++; f.flights = (f.flights || 0) + 1;
  P.timer = Math.max(6, boardTime(P) * .4);
}
function paxExtras(n, inbound) {
  const cooks = S.staff.cook, needC = countType('rest') + countType('cafe'), ck = needC ? Math.min(1, cooks / needC) : 0;
  let v = 0;
  if (!inbound) { v += Math.pow(countType("rest"), .6) * 250 * ck + Math.pow(countType("cafe"), .6) * 120 * ck + Math.pow(countType("shop"), .6) * 160; }
  v += countType('park') ? .35 * 160 * Math.pow(countType('park'), .4) : 0;
  if (inbound) v += Math.pow(countType('hotel'), .6) * .08 * 1800;
  if (v > 0) { S.money += v * n; S.today.inc += v * n; S.today.shops = (S.today.shops || 0) + v * n; }
}

// ---------------------------------------------------------------- ekonomika každou chvíli
let walkAcc = 0, carAcc = 0;
function econ(dt) {
  // mzdy a splátka běží průběžně během dne
  let pay = 0; for (const k in STAFF) pay += S.staff[k] * STAFF[k].pay; spend(pay * dt / DAY);
  for (const f of S.fleet) spend(PLANES[f.type].price * .0015 * dt / DAY);
  if (S.loan.left > 0) { const v = Math.min(S.loan.left, S.loan.perDay * dt / DAY); S.loan.left -= v; spend(v); }
  // noví cestující přicházejí jen do měst, kam něco létá
  const served = {}; for (const P of planes) if (P.f.route && P.crew) served[P.f.route] = (served[P.f.route] || 0) + PLANES[P.f.type].seats;
  const cap = modules() * 150; let total = 0; for (const k in S.wait) total += S.wait[k];
  const repF = .4 + S.rep * .25; let rates = {}, sum = 0;
  for (const id in served) { if ((S.wait[id] || 0) >= served[id] * 1.5 + 4) continue; rates[id] = DEST[id].pop * .14 * repF; sum += rates[id]; }
  const checkin = .35 + .45 * S.staff.checkin; const k = sum > checkin ? checkin / sum : 1;
  let gen = 0;
  if (total < cap) for (const id in rates) { const g = rates[id] * k * dt; S.wait[id] = (S.wait[id] || 0) + g; gen += g; }
  for (const id in S.wait) if (!served[id]) { S.wait[id] *= Math.pow(.97, dt); if (S.wait[id] < .5) delete S.wait[id]; }
  if (gen > 0) paxExtras(gen, false);
  S.genRate = gen / Math.max(dt, 1e-6);
  walkAcc += gen * .8; while (walkAcc >= 1) { walkAcc--; walker([[rnd(-380, 380), 100], [rnd(-400, 400), 86]], 0, rnd(3, 5)); }
  carAcc += gen * .22; while (carAcc >= 1) { carAcc--; spawnCar(); }
  // spokojenost (hvězdy)
  const mods = modules(); const handlersNeed = Math.max(1, planes.length / 2);
  let target = 1.4 + (countType('rest') ? .5 : 0) + (countType('cafe') ? .3 : 0) + (countType('shop') ? .3 : 0) + (countType('park') ? .3 : 0) + (countType('hotel') ? .4 : 0) + (S.built.tw ? .4 : 0)
    + .5 * Math.min(1, S.staff.cleaner / mods) + .4 * Math.min(1, S.staff.handler / handlersNeed) + (runwayLvl('rw1') > 1 ? .3 : 0) + (mods > 1 ? .2 : 0);
  const needC = countType('rest') + countType('cafe'); if (needC && S.staff.cook < needC) target -= .3;
  if (total > cap * .95) target -= .6;
  S.repT = clamp(target, .5, 5); S.rep += (S.repT - S.rep) * Math.min(1, dt * .02);
}
function newDay() {
  S.yday = S.today; S.today = { inc: 0, exp: 0 }; S.day++;
  const r = S.yday.inc - S.yday.exp;
  toast(`☀️ Den ${S.day}. Včera ${r >= 0 ? 'jsi vydělal ' + fmtS(r) : 'jsi prodělal ' + fmtS(-r)}.`, 4500);
  if (S.money < 0) setTimeout(() => toast('⚠️ Došly peníze! V 🏦 Bance si můžeš půjčit.', 4500), 4800);
}

// ---------------------------------------------------------------- úkoly
const has = t => countType(t) > 0, fl = t => S.fleet.some(f => f.type === t);
const TASKS = [
  { t: 'Kup první letadlo', d: 'Ťukni vlevo na ✈️ Letadla a kup Vrabce nebo Čápa.', ok: () => S.fleet.length >= 1, r: 50000 },
  { t: 'Najmi pilota', d: 'Ťukni na 👷 Lidé a přidej pilota tlačítkem +.', ok: () => S.staff.pilot >= 1, r: 30000 },
  { t: 'Pošli letadlo na trasu', d: 'V ✈️ Letadla ťukni na své letadlo a vyber město.', ok: () => S.fleet.some(f => f.route), r: 50000 },
  { t: 'Přepravit 100 cestujících', d: 'Počkej, až letadla nalétají. Můžeš zrychlit čas ⏩.', ok: () => S.stats.pax >= 100, r: 100000 },
  { t: 'Postav restauraci', d: '🏗️ Stavět → modré místo za silnicí → Restaurace. Pak najmi kuchaře.', ok: () => has('rest'), r: 100000 },
  { t: 'Postav asfaltovou dráhu', d: '🏗️ Stavět → ťukni na žlutou šipku u dráhy.', ok: () => runwayLvl('rw1') >= 2, r: 200000 },
  { t: 'Měj 3 letadla', d: 'Kup další letadla. Možná budeš potřebovat další stání.', ok: () => S.fleet.length >= 3, r: 200000 },
  { t: 'Postav heliport a kup vrtulník', d: 'Heliporty jsou vpravo vedle odbavovací plochy.', ok: () => S.fleet.some(f => PLANES[f.type].kind === 'heli'), r: 200000 },
  { t: 'Postav druhou odbavovací halu', d: 'Víc místa pro cestující a další stání.', ok: () => modules() >= 2, r: 300000 },
  { t: 'Kup Racka 72', d: 'Velké vrtulové letadlo pro 72 lidí.', ok: () => fl('racek'), r: 500000 },
  { t: 'Postav řídicí věž', d: 'Bez věže nesmí létat proudová letadla.', ok: () => !!S.built.tw, r: 500000 },
  { t: 'Postav dlouhou dráhu se světly', d: 'Vylepši dráhu na 3. stupeň.', ok: () => bestRunwayLvl() >= 3, r: 1000000 },
  { t: 'Postav velké stání s nástupním mostem', d: '🏗️ Stavět → žlutá šipka na stání.', ok: () => Object.values(S.built).some(b => b.type === 'stand' && b.lvl >= 2), r: 500000 },
  { t: 'Kup Orla 180', d: 'Tvoje první proudové letadlo!', ok: () => fl('orel'), r: 2000000 },
  { t: 'Přepravit 10 000 cestujících', d: 'Létej do velkých měst jako Londýn a Paříž.', ok: () => S.stats.pax >= 10000, r: 3000000 },
  { t: 'Získej 4 hvězdy', d: 'Restaurace, obchody, hotel, uklízeči a věž zvyšují hvězdy.', ok: () => S.rep >= 3.95, r: 2000000 },
  { t: 'Splať celou půjčku', d: 'V 🏦 Bance můžeš splácet rychleji.', ok: () => S.loan.left <= 1, r: 1000000 },
  { t: 'Kup Albatros 350', d: 'Obří letadlo, které doletí až do Tokia.', ok: () => fl('albatros'), r: 10000000 },
  { t: 'Postav druhou dráhu', d: 'Dvě dráhy = víc letadel najednou.', ok: () => !!S.built.rw2, r: 5000000 },
  { t: 'Přepravit 100 000 cestujících', d: 'Staň se největším letištěm v zemi!', ok: () => S.stats.pax >= 100000, r: 20000000 },
];
function checkTasks() {
  const t = TASKS[S.task]; if (!t) return;
  if (t.ok()) { S.money += t.r; S.task++; toast(`⭐ Úkol splněn: ${t.t}! Odměna ${fmtS(t.r)}`, 4200); ding(); updateHUD(true); }
}

// ---------------------------------------------------------------- zvuky (vyrobené v prohlížeči, žádné soubory)
let AC = null, noiseBuf = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate * 2; noiseBuf = AC.createBuffer(1, n, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function sfx(kind, P) {
  if (!S.set.snd || !AC || AC.state !== 'running' || document.hidden) return;
  const dist = P ? Math.hypot(P.x - controls.target.x, P.z - controls.target.z) + camera.position.distanceTo(controls.target) * .5 : 0;
  const vol = clamp(1 - dist / 1800, 0, 1) * (kind === 'heli' ? .12 : .22); if (vol < .01) return;
  const src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'heli' ? 300 : 500;
  const g = AC.createGain(); const t = AC.currentTime, len = kind === 'land' ? 9 : 8;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 2); g.gain.linearRampToValueAtTime(vol * .6, t + len - 2); g.gain.linearRampToValueAtTime(0, t + len);
  if (kind === 'heli') { const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 11; lg.gain.value = vol * .8; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(t + len); }
  src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t); src.stop(t + len);
}
function ding() {
  if (!S.set.snd || !AC || AC.state !== 'running') return; const t = AC.currentTime;
  for (const [fq, dl] of [[880, 0], [1320, .09]]) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = fq; g.gain.setValueAtTime(0, t + dl); g.gain.linearRampToValueAtTime(.12, t + dl + .02); g.gain.exponentialRampToValueAtTime(.001, t + dl + .5); o.connect(g); g.connect(AC.destination); o.start(t + dl); o.stop(t + dl + .6); }
}

// ---------------------------------------------------------------- létající nápisy s penězi
const flies = []; const flyBox = $('flies'); const v3 = new T.Vector3();
function fly(text, pos) {
  if (flies.length > 14) return; const el = document.createElement('div'); el.className = 'fly'; el.textContent = text; flyBox.appendChild(el);
  flies.push({ el, p: new T.Vector3(pos.x, pos.y + 12, pos.z), t: 0 });
}
function updateFlies(dt) {
  for (let i = flies.length - 1; i >= 0; i--) {
    const f = flies[i]; f.t += dt; f.p.y += dt * 6; v3.copy(f.p).project(camera);
    if (f.t > 2.6 || v3.z > 1) { f.el.remove(); flies.splice(i, 1); continue; }
    f.el.style.transform = `translate(${(v3.x * .5 + .5) * innerWidth}px,${(-v3.y * .5 + .5) * innerHeight}px) translate(-50%,-50%)`; f.el.style.opacity = String(1 - Math.max(0, f.t - 1.8) / .8);
  }
}

// ---------------------------------------------------------------- den a noc
let lastSunUpd = -1;
function updateSky(force) {
  const hour = (6 + S.t / DAY * 24) % 24, a = (hour - 6) / 24 * Math.PI * 2;
  const elev = 50 * Math.sin(a) + 26; // stupně
  if (!force && Math.abs(elev - lastSunUpd) < .4) return; lastSunUpd = elev;
  const e = T.MathUtils.degToRad(elev), az = a * .9 + .6;
  const dir = new T.Vector3(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e) * .8 + .25).normalize();
  for (const sk of [sky, envSky]) sk.material.uniforms.sunPosition.value.copy(dir);
  const day = clamp((elev + 4) / 16, 0, 1), dusk = clamp(1 - Math.abs(elev - 4) / 12, 0, 1);
  sun.userData.dir = elev > -2 ? dir : new T.Vector3(-.4, .8, .3).normalize();
  sun.intensity = elev > -2 ? 2.4 * clamp(elev / 18, .15, 1) : 1.1;
  sun.color.setRGB(1, .8 + .2 * (1 - dusk), .62 + .38 * (1 - dusk)); if (elev <= -2) sun.color.set(0x9db4ff);
  hemi.intensity = .75 - .4 * day; hemi.color.setRGB(.5 + .4 * day, .6 + .32 * day, .95);
  renderer.toneMappingExposure = .36 + .45 * (1 - day);
  const fogDay = new T.Color(0xc9dcef), fogDusk = new T.Color(0xe7b48a), fogNight = new T.Color(0x1d3150);
  const fc = fogNight.clone().lerp(fogDay, day); fc.lerp(fogDusk, dusk * .5 * day); scene.fog.color.copy(fc);
  scene.background = null; if (elev < -6) { scene.background = fogNight; }
  const night = 1 - day; M.glass.emissiveIntensity = night * .9; M.hotel.emissiveIntensity = night * .9; M.lamp.emissiveIntensity = .3 + night * 4; M.lampB.emissiveIntensity = .3 + night * 3;
  if (Math.abs(elev - envElev) > 1.5 || force) { envElev = elev; if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, .1, 100); scene.environment = envRT.texture; scene.environmentIntensity = .45 + .2 * (1 - day); }
  S.hour = hour;
}
function updateShadow() {
  const t = controls.target, d = camera.position.distanceTo(t), size = clamp(d * .75, 90, 900);
  const dir = sun.userData.dir || new T.Vector3(.5, .8, .3);
  sun.position.copy(t).addScaledVector(dir, 1500); sun.target.position.copy(t);
  const c = sun.shadow.camera; if (c.right !== size) { c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 10; c.far = 3200; c.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- obrazovka: horní lišta, nabídky
let toastT = 0;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, ms); }
function updateHUD() {
  $('cMoney').querySelector('b').textContent = fmtS(S.money); $('cMoney').querySelector('b').style.color = S.money < 0 ? '#ff8a7a' : '';
  $('cLoan').querySelector('b').textContent = S.loan.left > 1 ? fmtS(S.loan.left) : 'žádný';
  $('cRep').querySelector('b').textContent = stars(S.rep);
  let w = 0; for (const k in S.wait) w += S.wait[k]; $('cPax').querySelector('b').textContent = Math.floor(w) + ' / ' + modules() * 150;
  const h = S.hour || 6; $('cDay').querySelector('small').textContent = 'Den ' + S.day; $('cDay').querySelector('b').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0');
  const t = TASKS[S.task]; $('task').querySelector('b').textContent = t ? t.t : 'Všechny úkoly splněny! 🏆';
}
let sheetKind = null, sheetArg = null;
function openSheet(kind, arg) { sheetKind = kind; sheetArg = arg; renderSheet(); $('sheet').hidden = false; for (const b of ['bBuild', 'bFleet', 'bStaff', 'bBank', 'bTasks']) $(b).classList.remove('on'); const map = { fleet: 'bFleet', plane: 'bFleet', buy: 'bFleet', staff: 'bStaff', bank: 'bBank', tasks: 'bTasks', plot: 'bBuild' }; if (map[kind]) $(map[kind]).classList.add('on'); if (buildMode) $('bBuild').classList.add('on'); }
function closeSheet() { sheetKind = null; $('sheet').hidden = true; for (const b of ['bFleet', 'bStaff', 'bBank', 'bTasks']) $(b).classList.remove('on'); if (!buildMode) $('bBuild').classList.remove('on'); }
function renderSheet() {
  if (!sheetKind) return; const body = $('sheetB'), st = body.scrollTop; let title = '', html = '';
  const r = SHEETS[sheetKind](sheetArg); title = r[0]; html = r[1];
  $('sheetT').textContent = title; body.innerHTML = html; body.scrollTop = st;
  body.querySelectorAll('[data-a]').forEach(b => b.onclick = (e) => { e.stopPropagation(); audio(); ACTIONS[b.dataset.a](b.dataset.v, b.dataset.w); renderSheet(); updateHUD(); });
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function item(ic, title, sub, btn) { return `<div class="item"><div class="ic">${ic}</div><div class="tx"><b>${title}</b>${sub}</div>${btn || ''}</div>`; }
const btn = (a, v, label, dis, cls = '', w = '') => `<button class="btn ${cls}" data-a="${a}" data-v="${esc(v)}" data-w="${esc(w)}" ${dis ? 'disabled' : ''}>${label}</button>`;
function planeStatus(P) {
  if (!P) return '';
  const d = P.dest ? DEST[P.dest].n : '';
  switch (P.st) {
    case 'park': return P.prob ? `<span class="warn">${esc(P.prob)}</span>` : '<span class="ok">Připravuje se na let</span>';
    case 'board': return `<span class="ok">Nastupují cestující (${P.pax}) → ${d}</span>`;
    case 'taxi': return `Jede na dráhu → ${d}`;
    case 'hold': return 'Čeká, až bude dráha volná';
    case 'takeoff': return `Vzlétá do: ${d}`;
    case 'away': return `Letí: ${d} a zpět (${Math.ceil(P.timer)} s)`;
    case 'waitland': return 'Krouží a čeká na volnou dráhu';
    case 'land': return 'Přistává';
    case 'taxin': return 'Jede ke stání';
  }
  return '';
}
const SHEETS = {
  fleet() {
    let h = '<p>Tvoje letadla. Ťukni na letadlo a vyber mu, kam má létat.</p>';
    if (!S.fleet.length) h += '<p class="warn">Zatím nemáš žádné letadlo.</p>';
    for (const P of planes) { const f = P.f, pl = PLANES[f.type]; h += item(pl.ic, esc(f.name), `<span>${f.route ? 'Trasa: ' + DEST[f.route].n : 'Bez trasy'}</span><span>${planeStatus(P)}</span>`, btn('plane', f.uid, 'Otevřít', false, 'sec')); }
    h += btn('buyList', '', '🛒 Koupit nové letadlo', false, '') ;
    return ['✈️ Letadla', h];
  },
  buy() {
    let h = `<p>Máš ${fmtS(S.money)}. Každé letadlo potřebuje volné stání (vrtulník heliport) a piloty.</p>`;
    for (const t in PLANES) {
      const pl = PLANES[t]; const home = freeHome(t); let why = '';
      if (!home) why = pl.kind === 'heli' ? 'Nejdřív postav heliport' : pl.big ? 'Potřebuješ volné velké stání' : 'Nejdřív postav volné stání';
      else if (pl.kind !== 'heli' && bestRunwayLvl() < pl.rw) why = 'Potřebuješ delší dráhu (' + RUNWAY[pl.rw].n + ')';
      else if (pl.tower && !S.built.tw) why = 'Potřebuješ řídicí věž';
      h += item(pl.ic, `${pl.n} · ${fmtS(pl.price)}`, `<span>${pl.d}</span><span>${pl.seats} míst · dolet ${pl.km.toLocaleString('cs-CZ')} km · ${pl.pilots} ${pl.pilots > 1 ? 'piloti' : 'pilot'}</span>${why ? `<span class="warn">${why}</span>` : ''}`, btn('buy', t, 'Koupit', !!why || !canPay(pl.price)));
    }
    return ['🛒 Koupit letadlo', h];
  },
  plane(uid) {
    const P = planes.find(p => p.f.uid == uid); if (!P) { closeSheet(); return ['', '']; }
    const f = P.f, pl = PLANES[f.type];
    let h = `<p>${pl.ic} <b>${pl.n}</b> · ${pl.seats} míst · dolet ${pl.km.toLocaleString('cs-CZ')} km · letů: ${f.flights || 0}<br>${planeStatus(P)}</p>`;
    h += `<div class="row">${btn('follow', f.uid, '🎥 Sledovat kamerou', false, 'sec')}${btn('back', 'fleet', '← Zpět', false, 'sec')}</div>`;
    h += '<h3>Kam má létat?</h3>';
    for (const d of DESTS) {
      const ok = d.km <= pl.km; const pr = ticket(d, f), on = f.route === d.id;
      h += `<button class="dest ${on ? 'on' : ''}" data-a="route" data-v="${f.uid}" data-w="${d.id}" ${ok ? '' : 'disabled'}><b>${on ? '✅ ' : ''}${d.n}</b><span>${d.km.toLocaleString('cs-CZ')} km · letenka ${fmtS(pr)}<br>${ok ? 'zájem ' + '●'.repeat(Math.min(7, Math.round(d.pop))) : 'nedoletí'}</span></button>`;
    }
    if (f.route) h += btn('route', f.uid, '⛔ Zrušit trasu', false, 'sec', '');
    h += '<h3>Vylepšení v hangáru</h3>';
    const hangar = has('hangar'); if (!hangar) h += '<p class="warn">Postav hangár, pak půjde letadlo vylepšit a přebarvit.</p>';
    for (const k in UPG) { const u = UPG[k], c = Math.round(pl.price * u.k); h += item(u.ic, u.n, `<span>${u.d}</span>${f.upg[k] ? '<span class="ok">Hotovo ✓</span>' : `<span>${fmtS(c)}</span>`}`, f.upg[k] ? '' : btn('upg', f.uid, 'Koupit', !hangar || !canPay(c), '', k)); }
    if (hangar) { h += '<div class="row" style="margin:8px 0">'; for (const c of LIVERY) h += `<button class="btn" style="background:${c};min-width:46px;border:${f.color === c ? '3px solid #fff' : '0'}" data-a="paint" data-v="${f.uid}" data-w="${c}" aria-label="Barva"></button>`; h += '</div>'; }
    h += '<h3>Prodej</h3>' + item('💰', 'Prodat letadlo', `<span>Dostaneš ${fmtS(pl.price * .6)}</span>`, btn('sell', f.uid, 'Prodat', P.st !== 'park', 'red'));
    return [f.name, h];
  },
  staff() {
    let h = '<p>Zaměstnanci dostávají mzdu každý den. Bez pilotů letadla nevzlétnou.</p>';
    const need = S.fleet.reduce((a, f) => a + PLANES[f.type].pilots, 0);
    for (const k in STAFF) { const s = STAFF[k]; let extra = '';
      if (k === 'pilot') extra = `<span class="${S.staff.pilot >= need ? 'ok' : 'warn'}">Letadla potřebují ${need}</span>`;
      if (k === 'cook') { const n = countType('rest') + countType('cafe'); extra = `<span class="${S.staff.cook >= n ? 'ok' : 'warn'}">Restaurace a kavárny potřebují ${n}</span>`; }
      if (k === 'cleaner') extra = `<span>Hal: ${modules()}</span>`;
      if (k === 'checkin') extra = `<span>Odbaví až ${Math.round((.35 + .45 * S.staff.checkin) * 60)} lidí za minutu</span>`;
      h += item(s.ic, s.n, `<span>${s.d}</span><span>Mzda ${fmtS(s.pay)} za den</span>${extra}`, `<div class="stepper">${btn('staff', k, '−', S.staff[k] <= 0, 'sec', '-1')}<b>${S.staff[k]}</b>${btn('staff', k, '+', false, '', '1')}</div>`);
    }
    let pay = 0; for (const k in STAFF) pay += S.staff[k] * STAFF[k].pay; h += `<p>Všechny mzdy dohromady: <b>${fmtS(pay)}</b> za den.</p>`;
    return ['👷 Zaměstnanci', h];
  },
  bank() {
    let h = `<p>Na začátku ti banka půjčila peníze. Každý den se splácí kousek automaticky. Rychlejší splacení = méně starostí.</p>`;
    h += item('🏦', 'Dluh u banky', `<span>Zbývá splatit: <b>${fmtS(S.loan.left)}</b></span><span>Splátka: ${fmtS(S.loan.perDay)} za den</span>`);
    h += '<div class="row">' + [100000, 1000000, 10000000].map(v => btn('repay', v, 'Splatit ' + fmtS(v), S.loan.left < 1 || !canPay(Math.min(v, S.loan.left)), 'sec')).join('') + btn('repay', 'all', 'Splatit vše', S.loan.left < 1 || !canPay(S.loan.left), '') + '</div>';
    const lim = loanLimit(); h += '<h3>Nová půjčka</h3><p>Banka půjčí víc, když máš velké letiště. Vrátit musíš o desetinu víc během 100 dní.</p><div class="row">';
    h += [1000000, 5000000, 20000000, 50000000].map(v => btn('borrow', v, '+' + fmtS(v), v > lim)).join('') + '</div>';
    if (S.yday) h += `<h3>Včerejší den</h3><p>Příjmy: <b>${fmtS(S.yday.inc)}</b><br>Výdaje: <b>${fmtS(S.yday.exp)}</b><br>Zisk: <b>${fmtS(S.yday.inc - S.yday.exp)}</b></p>`;
    h += `<h3>Dnes zatím</h3><p>Příjmy: <b>${fmtS(S.today.inc)}</b> (z toho obchody a jídlo ${fmtS(S.today.shops || 0)})<br>Výdaje: <b>${fmtS(S.today.exp)}</b></p><p>Celkem přepraveno: <b>${S.stats.pax.toLocaleString('cs-CZ')}</b> cestujících, ${S.stats.flights} letů.</p>`;
    return ['🏦 Banka a peníze', h];
  },
  tasks() {
    let h = '<p>Za každý splněný úkol dostaneš odměnu.</p>';
    TASKS.forEach((t, i) => { h += item(i < S.task ? '✅' : i === S.task ? '⭐' : '🔒', t.t, `<span>${i <= S.task ? t.d : ''}</span><span>Odměna ${fmtS(t.r)}</span>`); });
    return ['⭐ Úkoly', h];
  },
  plot(id) {
    const p = PLOTS[id], b = S.built[id]; let h = '';
    if (p.kind === 'rw') {
      if (id === 'rw2') {
        if (b) return ['Druhá dráha', '<p>Dlouhá dráha se světly. Letadla mohou vzlétat a přistávat na dvou drahách.</p>'];
        const ok = runwayLvl('rw1') >= 2; h += `<p>Druhá dlouhá dráha pro všechna letadla. Více letadel najednou.</p>` + item('🛬', 'Druhá dráha', `<span>${fmtS(12e6)}</span>${ok ? '' : '<span class="warn">Nejdřív vylepši první dráhu na asfaltovou</span>'}`, btn('build', id, 'Postavit', !ok || !canPay(12e6), '', 'rw'));
        return ['🛬 Druhá dráha', h];
      }
      const l = b.lvl; h += `<p>Teď: <b>${RUNWAY[l].n}</b> (${RUNWAY[l].len} m). ${RUNWAY[l].d}</p>`;
      if (l < 3) { const n = RUNWAY[l + 1]; h += item('⬆️', n.n, `<span>${n.d}</span><span>${fmtS(n.cost)}</span>`, btn('upgrade', id, 'Vylepšit', !canPay(n.cost))); }
      else h += '<p class="ok">Dráha je vylepšená naplno.</p>';
      return ['🛬 Dráha', h];
    }
    if (b) {
      const t = BT[b.type]; h += `<p>${t.d}</p>`;
      if (b.type === 'stand') { const pl = S.fleet.find(f => f.home === id); h += `<p>${pl ? 'Parkuje tu: <b>' + esc(pl.name) + '</b>' : 'Stání je volné.'}</p>`;
        if (b.lvl < 2) h += item('🌉', 'Velké stání s nástupním mostem', '<span>Pro Orla a Albatros. Cestující nastupují krytým mostem.</span><span>' + fmtS(900000) + '</span>', btn('upgrade', id, 'Vylepšit', !canPay(900000))); else h += '<p class="ok">Velké stání s nástupním mostem.</p>'; }
      if (b.type === 'term') h += `<p>Všechny haly pojmou ${modules() * 150} čekajících cestujících.</p>`;
      if (p.kind === 'land') h += item('🧱', 'Zbourat', '<span>Uvolní místo pro jinou stavbu. Peníze se nevrací.</span>', btn('demolish', id, 'Zbourat', false, 'red'));
      return [t.ic + ' ' + t.n, h];
    }
    if (p.kind === 'stand' && !S.built['t' + p.mod]) return ['Stání', '<p class="warn">Nejdřív postav odbavovací halu vedle.</p>'];
    h += '<p>Co tu postavíme?</p>';
    for (const t of KIND_TYPES[p.kind]) { const bt = BT[t]; h += item(bt.ic, bt.n, `<span>${bt.d}</span><span>${fmtS(bt.cost)}</span>`, btn('build', id, 'Postavit', !canPay(bt.cost), '', t)); }
    return ['🏗️ Stavba', h];
  },
};
const ACTIONS = {
  plane: uid => openSheet('plane', uid),
  buyList: () => openSheet('buy'),
  back: k => openSheet(k),
  buy(t) {
    const pl = PLANES[t], home = freeHome(t); if (!home || !canPay(pl.price)) return;
    S.money -= pl.price; const n = S.fleet.filter(f => f.type === t).length + 1;
    const f = { uid: S.uid++, type: t, name: `${pl.n} „${NAMES[(S.uid * 7) % NAMES.length]}“`, home, route: null, upg: {}, color: LIVERY[S.uid % LIVERY.length], flights: 0 };
    S.fleet.push(f); const P = spawnPlane(f); crewCheck(); toast(`🎉 Koupil jsi ${pl.n}! Teď mu vyber trasu.`); ding(); save();
    openSheet('plane', f.uid); focusOn(P.x, P.z, pl.kind === 'heli' ? 60 : 40 + pl.m.L * 1.5);
  },
  route(uid, dest) { const f = S.fleet.find(f => f.uid == uid); f.route = dest || null; crewCheck(); if (dest) toast(`🗺️ ${f.name} bude létat do: ${DEST[dest].n}`); save(); },
  upg(uid, k) { const f = S.fleet.find(f => f.uid == uid), c = Math.round(PLANES[f.type].price * UPG[k].k); if (!canPay(c)) return; S.money -= c; f.upg[k] = 1; ding(); save(); },
  paint(uid, c) { const f = S.fleet.find(f => f.uid == uid); f.color = c; const P = planes.find(p => p.f === f); P.m.liv.color.set(c); save(); },
  sell(uid) { const P = planes.find(p => p.f.uid == uid); if (!P || P.st !== 'park') return; S.money += PLANES[P.f.type].price * .6; S.fleet.splice(S.fleet.indexOf(P.f), 1); removePlane(P); crewCheck(); openSheet('fleet'); save(); },
  follow(uid) { const P = planes.find(p => p.f.uid == uid); follow = P; toast('🎥 Kamera sleduje ' + P.f.name + '. Posunutím prstem sledování zrušíš.'); closeSheet(); },
  staff(k, d) { S.staff[k] = Math.max(0, S.staff[k] + Number(d)); crewCheck(); save(); },
  repay(v) { const a = v === 'all' ? S.loan.left : Math.min(Number(v), S.loan.left); if (!canPay(a)) return; S.money -= a; S.loan.left -= a; if (S.loan.left < 1) { S.loan.left = 0; toast('🎉 Půjčka je splacená!'); } save(); },
  borrow(v) { v = Number(v); if (v > loanLimit()) return; S.money += v; S.loan.left += v * 1.1; S.loan.perDay = Math.round(S.loan.left / 100); toast('🏦 Banka ti půjčila ' + fmtS(v)); save(); },
  build(id, type) {
    const cost = type === 'rw' ? 12e6 : BT[type].cost; if (!canPay(cost)) return;
    S.money -= cost; S.built[id] = { type, lvl: 1 }; refreshPlot(id); refreshMarkers(); ding(); toast('🏗️ Postaveno: ' + (type === 'rw' ? 'druhá dráha' : BT[type].n)); save(); closeSheet();
  },
  upgrade(id) {
    const b = S.built[id]; const cost = b.type === 'rw' ? RUNWAY[b.lvl + 1].cost : 900000; if (!canPay(cost)) return;
    S.money -= cost; b.lvl++; refreshPlot(id); refreshMarkers(); ding(); toast('⬆️ Vylepšeno!'); save(); closeSheet();
  },
  demolish(id) { delete S.built[id]; refreshPlot(id); refreshMarkers(); save(); closeSheet(); },
};
const NAMES = ['Olík', 'Blesk', 'Mráček', 'Rarášek', 'Sokol', 'Kometa', 'Čmelák', 'Hvězda', 'Duha', 'Rychlík', 'Tygr', 'Polárka', 'Medvídek', 'Vítr', 'Jiskra', 'Raketa'];

// ---------------------------------------------------------------- ovládání: ťuknutí, kamera
let buildMode = false, follow = null;
function setBuild(on) {
  buildMode = on; markers.visible = on; $('banner').hidden = !on; $('bBuild').classList.toggle('on', on);
  if (on) { refreshMarkers(); closeSheet(); $('bBuild').classList.add('on'); toast('Modrá místa = nová stavba, žlutá šipka = vylepšení'); }
}
const ray = new T.Raycaster(), ndc = new T.Vector2();
let down = null;
canvas.addEventListener('pointerdown', e => { audio(); down = { x: e.clientX, y: e.clientY, t: performance.now(), n: (down && down.n || 0) + 1 }; });
canvas.addEventListener('pointermove', e => { if (down && follow && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) follow = null; });
canvas.addEventListener('pointerup', e => {
  if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtm = performance.now() - down.t; down = null;
  if (moved > 10 || dtm > 500) return; tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', () => { down = null; });
function tap(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const targets = []; if (buildMode) targets.push(markers);
  for (const P of planes) if (P.m.g.visible) targets.push(P.m.g);
  for (const id in plotObj) if (plotObj[id]) targets.push(plotObj[id]);
  const hits = ray.intersectObjects(targets, true);
  for (const h of hits) {
    const u = h.object.userData;
    if (u.plane) { openSheet('plane', u.plane.f.uid); return; }
    if (u.plot) { if (buildMode || PLOTS[u.plot].kind !== 'rw') openSheet('plot', u.plot); return; }
  }
  if (sheetKind) closeSheet();
}
function focusOn(x, z, dist) {
  const off = camera.position.clone().sub(controls.target); off.setLength(dist || off.length());
  camAnim = { from: controls.target.clone(), to: new T.Vector3(x, 0, z), offFrom: camera.position.clone().sub(controls.target), offTo: off, t: 0 };
}
let camAnim = null;
const VIEWS = [[0, -60, new T.Vector3(150, 150, 190)], [0, -20, new T.Vector3(-90, 55, 150)], [-200, -220, new T.Vector3(-260, 60, 230)], [0, 60, new T.Vector3(0, 900, 300)]];
let viewI = 0;

// ---------------------------------------------------------------- tlačítka
$('bBuild').onclick = () => setBuild(!buildMode);
$('bannerX').onclick = () => setBuild(false);
$('bFleet').onclick = () => sheetKind === 'fleet' ? closeSheet() : openSheet('fleet');
$('bStaff').onclick = () => sheetKind === 'staff' ? closeSheet() : openSheet('staff');
$('bBank').onclick = () => sheetKind === 'bank' ? closeSheet() : openSheet('bank');
$('bTasks').onclick = () => sheetKind === 'tasks' ? closeSheet() : openSheet('tasks');
$('task').onclick = () => { const t = TASKS[S.task]; if (t) toast('⭐ ' + t.t + ': ' + t.d, 5000); };
$('bHome').onclick = () => { save(); location.href = '../'; };
$('sheetX').onclick = closeSheet;
let paused = false;
$('bPause').onclick = () => { paused = !paused; $('bPause').classList.toggle('on', paused); $('bPause').innerHTML = paused ? '<i>▶️</i>Hrát' : '<i>⏸</i>Pauza'; };
$('bSpeed').onclick = () => { S.set.speed = S.set.speed === 1 ? 2 : S.set.speed === 2 ? 4 : 1; $('bSpeed').innerHTML = `<i>⏩</i>${S.set.speed}×`; };
$('bView').onclick = () => { follow = null; viewI = (viewI + 1) % VIEWS.length; const [x, z, off] = VIEWS[viewI]; camAnim = { from: controls.target.clone(), to: new T.Vector3(x, 0, z), offFrom: camera.position.clone().sub(controls.target), offTo: off.clone(), t: 0 }; };
function applyQuality() { const hi = S.set.q === 'hi'; renderer.shadowMap.enabled = hi; sun.castShadow = hi; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); $('bQual').innerHTML = hi ? '<i>✨</i>Krásná' : '<i>⚡</i>Rychlá'; resize(); }
$('bQual').onclick = () => { S.set.q = S.set.q === 'hi' ? 'lo' : 'hi'; applyQuality(); toast(S.set.q === 'hi' ? 'Krásná grafika se stíny' : 'Rychlá grafika pro starší iPad'); save(); };
$('bSnd').onclick = () => { S.set.snd = !S.set.snd; audio(); $('bSnd').innerHTML = S.set.snd ? '<i>🔊</i>Zvuk' : '<i>🔇</i>Ticho'; save(); };

// ---------------------------------------------------------------- úvod: půjčka od banky
function startCard() {
  const opts = [[1500000, 'Malá', 'Menší dluh, opatrný začátek'], [3000000, 'Střední', 'Doporučeno pro začátek'], [6000000, 'Velká', 'Víc peněz, ale velký dluh']]; let pick = 1;
  const render = () => {
    $('card').innerHTML = `<h2>✈️ Olíčkovo letiště</h2><p>Vítej, pane řediteli! Koupil jsi malé letiště s travnatou dráhou a jednou halou. Na letadla zatím nemáš peníze, a tak jdeš do banky.</p><p><b>Kolik si půjčíš?</b> Bance vrátíš o desetinu víc, pomalu každý den.</p>
    <div class="opts">${opts.map((o, i) => `<button class="opt ${i === pick ? 'on' : ''}" data-i="${i}"><b>${fmtS(o[0])}</b>${o[1]}<br><span>${o[2]}</span></button>`).join('')}</div><button class="go" id="go">Půjčit a začít hrát</button>`;
    $('card').querySelectorAll('.opt').forEach(b => b.onclick = () => { pick = +b.dataset.i; render(); });
    $('go').onclick = () => { audio(); S = freshState(opts[pick][0]); save(); $('modal').hidden = true; boot(); setTimeout(() => toast('⭐ První úkol: ' + TASKS[0].d, 6000), 600); };
  };
  render(); $('modal').hidden = false;
}

// ---------------------------------------------------------------- hlavní smyčka
let last = performance.now(), hudT = 0, saveT = 0, slowT = 0, booted = false;
function boot() {
  booted = true; resize(); applyQuality();
  for (const id in S.built) refreshPlot(id);
  for (const f of S.fleet) { if (!S.built[f.home] || !homeOk(f, f.home)) { const h = freeHome(f.type); if (h) f.home = h; } spawnPlane(f); }
  crewCheck(); updateSky(true); updateHUD();
  $('bSpeed').innerHTML = `<i>⏩</i>${S.set.speed}×`; $('bSnd').innerHTML = S.set.snd ? '<i>🔊</i>Zvuk' : '<i>🔇</i>Ticho';
}
function simStep(dt) {
  S.t += dt; if (S.t >= DAY) { S.t -= DAY; newDay(); }
  econ(dt); for (let j = planes.length - 1; j >= 0; j--) updatePlane(planes[j], dt);
  updateCrowd(dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(.1, (now - last) / 1000); last = now;
  if (booted && S) {
    const sp = paused ? 0 : S.set.speed;
    // při velké rychlosti rozdělíme krok na menší, aby letadla nepřeskakovala body cesty
    const steps = sp; const dt = rdt;
    for (let i = 0; i < steps; i++) simStep(dt);
    slowT += rdt; if (slowT > 1) { slowT = 0; crewCheck(); checkTasks(); if (sheetKind && sheetKind !== 'plot' && sheetKind !== 'buy') renderSheet(); }
    hudT += rdt; if (hudT > .25) { hudT = 0; updateHUD(); updateSky(); }
    saveT += rdt; if (saveT > 5) { saveT = 0; save(); }
    if (follow) { if (!planes.includes(follow) || !follow.m.g.visible) { if (!planes.includes(follow) || follow.st === 'away') follow = null; } else { const tp = new T.Vector3(follow.x, follow.y, follow.z); const d = tp.sub(controls.target).multiplyScalar(Math.min(1, rdt * 4)); controls.target.add(d); camera.position.add(d); } }
  }
  if (camAnim) {
    camAnim.t = Math.min(1, camAnim.t + rdt * 1.2); const k = camAnim.t * camAnim.t * (3 - 2 * camAnim.t);
    controls.target.lerpVectors(camAnim.from, camAnim.to, k); camera.position.copy(controls.target).add(camAnim.offFrom.clone().lerp(camAnim.offTo, k)); if (camAnim.t >= 1) camAnim = null;
  }
  controls.target.x = clamp(controls.target.x, -1600, 1600); controls.target.z = clamp(controls.target.z, -1300, 900); controls.target.y = clamp(controls.target.y, 0, 400);
  controls.update(); updateShadow(); updateFlies(rdt);
  renderer.render(scene, camera);
}
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); last = performance.now(); });
try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => { }); } catch (e) { }

resize();
S = load();
if (S) boot(); else { S = freshState(0); updateSky(true); startCard(); S = null; }
requestAnimationFrame(frame);
$('loading').remove();
window.__letiste = { M, sun, hemi, sky, step(sec) { for (let t = 0; t < sec; t += .05) simStep(.05); crewCheck(); checkTasks(); updateHUD(); updateSky(true); }, get S() { return S; }, planes, PLOTS, ACTIONS, setBuild, tap, camera, controls, renderer, scene, openSheet, get paused() { return paused; } };
