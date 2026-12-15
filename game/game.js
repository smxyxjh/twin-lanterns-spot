'use strict';
/* Twin Lanterns — an original spot-the-difference game.
   Three hand-drawn procedural scenes, each painted twice side by side with a
   handful of quiet changes. Pure canvas + WebAudio, no libraries, no network. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const PW = 580, PH = 492, PY = 112, LX = 28, RX = 672;   // picture panels
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');                          // start | play | play2 | end

/* ---------- deterministic scatter (both pictures must match exactly) ---------- */
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function scatter(seed, n, fn) {
  const rnd = mulberry(seed), out = [];
  for (let i = 0; i < n; i++) out.push(fn(rnd, i));
  return out;
}
const STARS = scatter(101, 90, r => ({ x: r() * PW, y: r() * 230, s: 0.7 + r() * 1.7, p: r() * 6.28 }));
const GLINTS = scatter(202, 70, r => ({ x: 10 + r() * (PW - 20), y: 352 + r() * 92, w: 8 + r() * 30, p: r() * 6.28 }));
const PETALS = scatter(303, 46, r => ({ x: r() * PW, y: 300 + r() * 180, s: 2 + r() * 3.4, a: r() * 6.28 }));
const GRASS = scatter(404, 80, r => ({ x: r() * PW, y: 408 + r() * 76, h: 7 + r() * 12, lean: (r() - 0.5) * 6 }));
const FLOWERS = scatter(505, 34, r => ({ x: 14 + r() * (PW - 28), y: 424 + r() * 58, c: ['#ff8fab', '#ffd166', '#f4f1de', '#c084fc'][i4(r)], s: 2.6 + r() * 2.2 }));
function i4(r) { return Math.floor(r() * 4); }
const DAWN_STARS = scatter(606, 40, r => ({ x: r() * PW, y: r() * 150, s: 0.7 + r() * 1.4, p: r() * 6.28 }));

/* ---------- tiny drawing helpers (g = panel-local context) ---------- */
function circ(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = fill; g.fill(); }
function ell(g, x, y, rx, ry, fill, rot) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 6.2832); g.fillStyle = fill; g.fill();
}
function rr(g, x, y, w, h, r, fill) {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill();
}
function poly(g, pts, fill) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fillStyle = fill; g.fill();
}
function seg(g, x1, y1, x2, y2, color, width) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
  g.strokeStyle = color; g.lineWidth = width || 2; g.lineCap = 'round'; g.stroke();
}
function vgrad(g, y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
function glow(g, x, y, r, color) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
}
/* a paper lantern with ribs, caps and a tassel */
function lantern(g, x, y, s, body, rib) {
  glow(g, x, y, s * 2.6, 'rgba(255,190,90,0.20)');
  ell(g, x, y, s, s * 0.82, body);
  g.strokeStyle = rib; g.lineWidth = 1.1;
  for (const f of [-0.62, -0.3, 0, 0.3, 0.62]) {
    g.beginPath(); g.ellipse(x, y, Math.abs(f) * s + 1.5, s * 0.82, 0, 0, 6.2832); g.stroke();
  }
  g.beginPath(); g.ellipse(x, y, s, s * 0.82, 0, 0, 6.2832); g.stroke();
  rr(g, x - s * 0.34, y - s * 0.98, s * 0.68, s * 0.2, 2, '#7c4a21');
  rr(g, x - s * 0.34, y + s * 0.78, s * 0.68, s * 0.2, 2, '#7c4a21');
  seg(g, x, y + s * 0.98, x, y + s * 1.45, '#d9a441', 2);
  circ(g, x, y + s * 1.5, s * 0.12, '#d9a441');
}
function cloud(g, x, y, s, color) {
  ell(g, x, y, 34 * s, 13 * s, color); ell(g, x - 24 * s, y + 4 * s, 24 * s, 10 * s, color);
  ell(g, x + 26 * s, y + 4 * s, 26 * s, 11 * s, color); ell(g, x + 2 * s, y - 8 * s, 22 * s, 12 * s, color);
}
function bird(g, x, y, s, color) {
  g.strokeStyle = color; g.lineWidth = 2.2; g.lineCap = 'round';
  g.beginPath(); g.arc(x - 7 * s, y, 7 * s, 3.6, 6.0); g.stroke();
  g.beginPath(); g.arc(x + 7 * s, y, 7 * s, 3.4, 5.8); g.stroke();
}
function cat(g, x, y, s, fur) {
  ell(g, x, y, 15 * s, 10 * s, fur);                       // body
  circ(g, x + 13 * s, y - 8 * s, 8.5 * s, fur);            // head
  poly(g, [[x + 6 * s, y - 14 * s], [x + 9 * s, y - 22 * s], [x + 12 * s, y - 14 * s]], fur);
  poly(g, [[x + 14 * s, y - 15 * s], [x + 18 * s, y - 22 * s], [x + 20 * s, y - 13 * s]], fur);
  g.strokeStyle = fur; g.lineWidth = 4.4 * s; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 14 * s, y + 2 * s);
  g.quadraticCurveTo(x - 26 * s, y - 4 * s, x - 22 * s, y - 16 * s); g.stroke();
  circ(g, x + 16 * s, y - 9 * s, 1.4 * s, '#ffd166');      // eye glint
}

/* ---------- WebAudio synth (no audio files) ---------- */
const AudioFX = {
  ac: null, muted: false,
  ensure() {
    if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },
  tone(freq, t0, dur, type, vol, slideTo) {
    if (!this.ac || this.muted) return;
    const o = this.ac.createOscillator(), gn = this.ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gn.gain.setValueAtTime(0, t0);
    gn.gain.linearRampToValueAtTime(vol || 0.16, t0 + 0.015);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn).connect(this.ac.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  },
  now() { return this.ac ? this.ac.currentTime : 0; },
  found(combo) { const t = this.now(), base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, t, 0.22, 'sine', 0.18); this.tone(base * 1.5, t + 0.07, 0.3, 'sine', 0.15);
    this.tone(base * 2, t + 0.14, 0.36, 'triangle', 0.1); },
  miss() { const t = this.now(); this.tone(170, t, 0.24, 'square', 0.06, 110); },
  hint() { const t = this.now(); [1180, 1560, 2090].forEach((f, i) => this.tone(f, t + i * 0.09, 0.4, 'sine', 0.07)); },
  click() { this.tone(520, this.now(), 0.08, 'triangle', 0.08); },
  fanfare() { const t = this.now();
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.13, 0.42, 'triangle', 0.14)); },
};

/* ---------- game state ---------- */
const LEVELS = [
  { name: 'Lantern Harbor at Dusk', par: 150, draw: drawHarbor, diffs: [
    { x: 478, y: 64, r: 40, label: 'the moon changed phase' },
    { x: 512, y: 168, r: 38, label: 'the lighthouse lamp' },
    { x: 120, y: 204, r: 38, label: 'the big tea-house lantern' },
    { x: 196, y: 262, r: 36, label: 'a tea-house window went dark' },
    { x: 254, y: 118, r: 34, label: 'one bulb on the string' },
    { x: 352, y: 92, r: 36, label: 'a bird flew off' },
    { x: 310, y: 362, r: 42, label: 'the sail stripe' },
    { x: 433, y: 318, r: 34, label: 'the little boat flag' },
    { x: 452, y: 452, r: 40, label: 'the dock cat' },
  ]},
  { name: 'The Tea Garden', par: 140, draw: drawGarden, diffs: [
    { x: 96, y: 72, r: 40, label: 'the sun behind a cloud' },
    { x: 452, y: 150, r: 44, label: 'a blossom cluster changed colour' },
    { x: 290, y: 238, r: 38, label: 'the pavilion lantern' },
    { x: 150, y: 330, r: 38, label: 'the stone lantern flame' },
    { x: 392, y: 372, r: 40, label: 'a koi changed colour' },
    { x: 250, y: 428, r: 38, label: 'the teapot' },
    { x: 478, y: 438, r: 38, label: 'the frog' },
    { x: 322, y: 330, r: 36, label: 'the dragonfly' },
  ]},
  { name: 'Clocktower Rooftops', par: 180, draw: drawRooftops, diffs: [
    { x: 290, y: 128, r: 44, label: 'the clock hands' },
    { x: 96, y: 84, r: 40, label: 'the balloon' },
    { x: 516, y: 204, r: 38, label: 'the weather vane' },
    { x: 155, y: 262, r: 40, label: 'a shirt on the laundry line' },
    { x: 438, y: 232, r: 40, label: 'the chimney smoke' },
    { x: 175, y: 348, r: 36, label: 'a lit window' },
    { x: 368, y: 330, r: 40, label: 'the rooftop cat' },
    { x: 104, y: 418, r: 42, label: 'the awning stripes' },
    { x: 492, y: 404, r: 38, label: 'a pigeon' },
    { x: 300, y: 446, r: 38, label: 'the shop sign' },
  ]},
];

const S = {
  mode: 'start',            // start | play | clear | win
  level: 0, found: new Set(), hints: 3, mistakes: 0,
  score: 0, levelScore0: 0, elapsed: 0, totalTime: 0, totalMistakes: 0,
  combo: 0, lastFindAt: -99, message: '', messageUntil: 0,
  hintDiff: -1, hintUntil: 0, marks: [], particles: [], shake: 0,
  cross: { x: 290, y: 246, on: false }, hover: null, startedAt: 0,
};
function level() { return LEVELS[S.level]; }
function remaining() { return level().diffs.length - S.found.size; }
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}

/* ---------- scene 1: Lantern Harbor at Dusk ---------- */
function drawHarbor(g, v, t) {
  g.fillStyle = vgrad(g, 0, PH, [[0, '#1b1740'], [0.38, '#4a2a63'], [0.62, '#b5533c'], [0.72, '#e88a4e'], [1, '#2c2a55']]);
  g.fillRect(0, 0, PW, PH);
  for (const s of STARS) {
    g.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.9 + s.p)) * (1 - s.y / 260);
    circ(g, s.x, s.y, s.s, '#ffeecf');
  }
  g.globalAlpha = 1;
  /* moon: crescent vs full */
  glow(g, 478, 64, 74, 'rgba(255,236,190,0.35)');
  circ(g, 478, 64, 27, '#f7e8bd');
  if (v === 0) { circ(g, 492, 55, 24, '#241c4b'); }
  else { circ(g, 468, 56, 5, '#e3cf9c'); circ(g, 486, 74, 4, '#e3cf9c'); circ(g, 476, 66, 3, '#e3cf9c'); }
  cloud(g, 120, 58, 1.0, 'rgba(70,48,105,0.85)');
  cloud(g, 330, 42, 0.8, 'rgba(84,54,112,0.8)');
  cloud(g, 540, 128, 0.7, 'rgba(96,58,104,0.75)');
  bird(g, 210, 108, 1, '#241a3e'); bird(g, 246, 122, 0.8, '#241a3e');
  if (v === 0) bird(g, 352, 92, 1.15, '#1d1433');
  bird(g, 398, 116, 0.85, '#241a3e');
  /* far mountains */
  poly(g, [[0, 340], [0, 268], [90, 224], [170, 282], [250, 238], [340, 296], [430, 252], [520, 306], [580, 272], [580, 340]], '#3a2a5e');
  poly(g, [[0, 340], [0, 302], [120, 262], [230, 314], [360, 276], [470, 322], [580, 300], [580, 340]], '#2c2050');
  /* lighthouse hill + tower */
  poly(g, [[440, 348], [486, 300], [580, 312], [580, 348]], '#241a44');
  poly(g, [[496, 332], [503, 190], [523, 190], [530, 332]], '#e8ddcb');
  poly(g, [[500, 286], [502, 248], [525, 248], [527, 286]], '#c4453c');
  poly(g, [[503, 222], [503, 196], [523, 196], [524, 222]], '#c4453c');
  rr(g, 497, 182, 32, 8, 2, '#33254f');
  if (v === 0) { /* beam sweeping the water */
    const bg = g.createLinearGradient(513, 168, 300, 330);
    bg.addColorStop(0, 'rgba(255,230,160,0.5)'); bg.addColorStop(1, 'rgba(255,230,160,0)');
    poly(g, [[513, 160], [513, 178], [292, 344]], bg);
  }
  rr(g, 501, 152, 24, 30, 3, v === 0 ? '#ffd98a' : '#7fd4c9');
  seg(g, 513, 152, 513, 182, '#33254f', 3);
  poly(g, [[496, 154], [513, 132], [530, 154]], '#33254f');
  circ(g, 513, 130, 3.4, '#ffd98a');
  glow(g, 513, 167, 46, v === 0 ? 'rgba(255,215,140,0.4)' : 'rgba(127,212,201,0.35)');
  /* tea house, left */
  rr(g, 46, 216, 196, 132, 4, '#5d3a4a');
  rr(g, 46, 216, 196, 132, 4, 'rgba(255,170,110,0.10)');
  for (let i = 0; i < 6; i++) seg(g, 46, 238 + i * 20, 242, 238 + i * 20, 'rgba(0,0,0,0.16)', 2);
  poly(g, [[28, 220], [66, 172], [222, 172], [260, 220]], '#2e2148');
  poly(g, [[28, 220], [66, 172], [222, 172], [260, 220], [248, 220], [214, 184], [74, 184], [40, 220]], '#43305f');
  seg(g, 66, 172, 222, 172, '#d9a441', 3);
  const win = (x, y, lit) => {
    rr(g, x, y, 36, 36, 3, lit ? '#ffca7a' : '#241a38');
    if (lit) glow(g, x + 18, y + 18, 34, 'rgba(255,190,100,0.28)');
    seg(g, x + 18, y, x + 18, y + 36, '#4a2c3a', 3); seg(g, x, y + 18, x + 36, y + 18, '#4a2c3a', 3);
    g.strokeStyle = '#38202e'; g.lineWidth = 3; g.strokeRect(x, y, 36, 36);
  };
  win(62, 244, true); win(120, 244, true); win(178, 244, v === 0);
  win(62, 296, true); win(178, 296, true);
  rr(g, 120, 292, 40, 56, 4, '#3c2438'); circ(g, 152, 322, 3, '#d9a441');
  seg(g, 120, 196, 120, 182, '#1d1433', 2.4);
  lantern(g, 120, 206, 23, v === 0 ? '#e4572e' : '#9b5de5', 'rgba(90,20,10,0.45)');
  lantern(g, 64, 232, 11, '#f2b138', 'rgba(120,60,10,0.4)');
  lantern(g, 228, 232, 11, '#ef6f6c', 'rgba(120,30,30,0.4)');
  /* string of bulbs across the sky */
  const bulbs = [];
  for (let i = 0; i <= 14; i++) bulbs.push([36 + i * 36.4, 74 + 42 * Math.sin(Math.PI * i / 14)]);
  g.strokeStyle = 'rgba(20,12,36,0.85)'; g.lineWidth = 1.8; g.beginPath();
  bulbs.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y - 7) : g.lineTo(x, y - 7));
  g.stroke();
  bulbs.forEach(([x, y], i) => {
    const special = i === 6;
    const c = special && v === 1 ? '#4cc9f0' : ['#ffd166', '#ef6f6c', '#f4a261', '#ffe8b6'][i % 4];
    seg(g, x, y - 7, x, y - 2, '#1d1433', 1.6);
    glow(g, x, y + 3, 17, 'rgba(255,205,110,0.30)');
    circ(g, x, y + 3, 5, c);
  });
  /* water */
  g.fillStyle = vgrad(g, 340, 460, [[0, '#7a4460'], [0.25, '#4a3068'], [1, '#23204e']]);
  g.fillRect(0, 340, PW, 118);
  for (const s of GLINTS) {
    g.globalAlpha = 0.14 + 0.3 * Math.abs(Math.sin(t * 1.4 + s.p));
    rr(g, s.x + 4 * Math.sin(t + s.p), s.y, s.w, 2.4, 1.2, '#ffc98a');
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 9; i++) /* moon path on the water */
    rr(g, 452 + (i % 3) * 14 - i * 1.5, 350 + i * 11, 34 - i * 1.6, 3, 1.5, 'rgba(247,232,189,0.35)');
  /* main sailboat */
  seg(g, 298, 296, 298, 396, '#2c1e3e', 4);
  poly(g, [[302, 302], [302, 388], [352, 388]], '#f4ead8');
  poly(g, [[294, 312], [294, 388], [254, 388]], '#e9dcc4');
  if (v === 0) poly(g, [[302, 340], [330, 388], [302, 388]], '#c4453c');
  else poly(g, [[302, 340], [330, 388], [302, 388]], '#2a9d8f');
  poly(g, [[302, 302], [330, 312], [302, 322]], '#e4572e');
  poly(g, [[248, 392], [360, 392], [338, 416], [268, 416]], '#6d3b47');
  rr(g, 248, 388, 112, 7, 3, '#8a4f56');
  lantern(g, 348, 378, 9, '#f2b138', 'rgba(120,60,10,0.4)');
  ell(g, 304, 424, 58, 5, 'rgba(255,190,120,0.20)');
  /* little fishing boat, right */
  seg(g, 420, 306, 420, 376, '#2c1e3e', 3.4);
  if (v === 0) poly(g, [[420, 308], [448, 317], [420, 328]], '#ffd166');
  poly(g, [[424, 330], [424, 374], [456, 374]], '#dfe6ea');
  poly(g, [[382, 378], [464, 378], [448, 398], [396, 398]], '#37505e');
  rr(g, 382, 374, 82, 6, 3, '#4c6a78');
  circ(g, 406, 366, 6, '#e8b08a'); poly(g, [[398, 372], [414, 372], [418, 380], [394, 380]], '#c4453c');
  ell(g, 423, 405, 42, 4, 'rgba(255,190,120,0.16)');
  /* rowboat, left */
  poly(g, [[66, 402], [168, 402], [150, 422], [84, 422]], '#54406b');
  rr(g, 66, 398, 102, 6, 3, '#6d5585');
  seg(g, 150, 404, 188, 388, '#8a6a4a', 3.4);
  lantern(g, 86, 388, 10, '#ef6f6c', 'rgba(120,30,30,0.4)');
  /* dock foreground */
  g.fillStyle = vgrad(g, 450, PH, [[0, '#4c3350'], [1, '#2e1f3d']]); g.fillRect(0, 450, PW, PH - 450);
  for (let i = 0; i < 12; i++) seg(g, i * 52, 452, i * 52 - 14, PH, 'rgba(0,0,0,0.30)', 3);
  seg(g, 0, 452, PW, 452, '#6d4a63', 4);
  /* crates + barrels */
  rr(g, 52, 416, 40, 36, 3, '#8a5a3b'); rr(g, 96, 426, 34, 26, 3, '#75502f'); rr(g, 62, 388, 32, 30, 3, '#9a6a45');
  g.strokeStyle = 'rgba(40,20,10,0.5)'; g.lineWidth = 2.4;
  g.strokeRect(52, 416, 40, 36); g.strokeRect(96, 426, 34, 26); g.strokeRect(62, 388, 32, 30);
  seg(g, 52, 416, 92, 452, 'rgba(40,20,10,0.4)', 2); seg(g, 92, 416, 52, 452, 'rgba(40,20,10,0.4)', 2);
  ell(g, 168, 420, 15, 6, '#6d4a2f'); rr(g, 153, 420, 30, 32, 5, '#7d5636');
  seg(g, 153, 432, 183, 432, '#4c3350', 3); seg(g, 153, 444, 183, 444, '#4c3350', 3);
  /* lantern pole, right foreground */
  seg(g, 548, 470, 548, 356, '#241a38', 6);
  seg(g, 548, 362, 516, 362, '#241a38', 5);
  seg(g, 522, 362, 522, 376, '#241a38', 2.4);
  lantern(g, 522, 396, 17, '#f2b138', 'rgba(120,60,10,0.4)');
  seg(g, 250, 470, 250, 398, '#241a38', 5);
  lantern(g, 250, 384, 13, '#ef6f6c', 'rgba(120,30,30,0.4)');
  if (v === 0) cat(g, 452, 452, 1.05, '#1d1433');
  else { ell(g, 446, 462, 5, 3, 'rgba(255,220,180,0.25)'); ell(g, 462, 466, 5, 3, 'rgba(255,220,180,0.2)'); }
}

/* ---------- scene 2: The Tea Garden ---------- */
function koi(g, x, y, s, body, patch, flip) {
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
  ell(g, 0, 0, 26, 10, body);
  poly(g, [[-24, 0], [-40, -11], [-38, 0], [-40, 11]], body);
  ell(g, 8, -2, 10, 6, patch); ell(g, -10, 3, 7, 4.5, patch);
  circ(g, 19, -3, 2.2, '#20303a');
  g.restore();
}
function drawGarden(g, v, t) {
  g.fillStyle = vgrad(g, 0, PH, [[0, '#aee3f5'], [0.45, '#dff3e4'], [0.7, '#b7ddb0'], [1, '#7fb069']]);
  g.fillRect(0, 0, PW, PH);
  glow(g, 96, 72, 86, 'rgba(255,224,130,0.55)');
  circ(g, 96, 72, 30, '#ffd95e'); circ(g, 96, 72, 24, '#ffe89a');
  if (v === 1) cloud(g, 104, 78, 1.15, 'rgba(255,255,255,0.96)');
  cloud(g, 300, 52, 0.9, 'rgba(255,255,255,0.9)');
  cloud(g, 500, 40, 0.75, 'rgba(255,255,255,0.85)');
  bird(g, 210, 96, 0.9, '#4a6b7a'); bird(g, 248, 112, 0.7, '#4a6b7a');
  /* distant hills + pagoda silhouette */
  poly(g, [[0, 300], [0, 210], [110, 160], [220, 226], [330, 178], [450, 240], [580, 196], [580, 300]], '#8fc7a8');
  poly(g, [[0, 320], [0, 262], [150, 216], [300, 276], [440, 232], [580, 282], [580, 320]], '#6fae86');
  g.fillStyle = '#4e7d68';
  for (let i = 0; i < 4; i++) { const w = 44 - i * 8, y = 238 - i * 26; poly(g, [[66 - w / 2 - 8, y], [66, y - 15], [66 + w / 2 + 8, y]], '#41685a'); g.fillRect(66 - w / 2, y, w, 16); }
  seg(g, 66, 122, 66, 104, '#41685a', 3); circ(g, 66, 102, 3.4, '#41685a');
  /* bamboo groves at both edges */
  const bamboo = (x0, n, seedH) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 17, hgt = seedH + (i % 3) * 34;
      seg(g, x, 470, x + (i % 2 ? 5 : -4), 470 - hgt, i % 2 ? '#4e9a51' : '#5cab60', 7);
      for (let y = 452; y > 478 - hgt; y -= 44) seg(g, x - 4, y, x + 5, y, '#3c7d40', 2.4);
      for (let j = 0; j < 5; j++) {
        const ly = 470 - hgt + j * 26;
        ell(g, x + (j % 2 ? 17 : -17), ly, 17, 4.6, '#66bb6a', j % 2 ? 0.55 : -0.55);
      }
    }
  };
  bamboo(14, 4, 300); bamboo(516, 4, 268);
  /* cherry tree, right */
  g.strokeStyle = '#5d4037'; g.lineCap = 'round';
  g.lineWidth = 15; g.beginPath(); g.moveTo(468, 356); g.quadraticCurveTo(458, 270, 446, 208); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(452, 244); g.quadraticCurveTo(408, 206, 382, 176); g.stroke();
  g.beginPath(); g.moveTo(450, 228); g.quadraticCurveTo(496, 196, 522, 168); g.stroke();
  const blossom = (x, y, r, c) => { circ(g, x, y, r, c); circ(g, x - r * 0.55, y + r * 0.3, r * 0.66, c); circ(g, x + r * 0.55, y + r * 0.28, r * 0.7, c); };
  blossom(398, 158, 34, '#f7b8c4'); blossom(500, 140, 36, '#f9c5d1'); blossom(452, 104, 38, '#fbd0da');
  blossom(452, 150, 30, v === 0 ? '#f28bb4' : '#b8a9e8');
  blossom(404, 196, 24, '#f7b8c4'); blossom(512, 190, 25, '#f9c5d1');
  for (let i = 0; i < 16; i++) circ(g, 392 + (i * 37) % 150, 96 + (i * 53) % 116, 3.2, 'rgba(255,255,255,0.65)');
  /* pavilion, centre */
  rr(g, 196, 306, 188, 16, 4, '#8d6e63');
  for (const px of [214, 262, 318, 360]) rr(g, px, 222, 11, 88, 3, '#a13d3d');
  rr(g, 204, 262, 172, 44, 4, 'rgba(255,243,214,0.92)');
  for (let i = 0; i < 5; i++) seg(g, 238 + i * 27, 262, 238 + i * 27, 306, '#c9a87c', 3);
  seg(g, 204, 284, 376, 284, '#c9a87c', 3);
  poly(g, [[178, 226], [222, 168], [358, 168], [402, 226]], '#37505e');
  poly(g, [[178, 226], [222, 168], [358, 168], [402, 226], [386, 226], [350, 182], [230, 182], [194, 226]], '#47687c');
  for (let i = 0; i < 9; i++) seg(g, 206 + i * 21, 222, 232 + i * 15, 176, 'rgba(0,0,0,0.18)', 2.4);
  seg(g, 222, 168, 358, 168, '#d9a441', 4);
  circ(g, 290, 158, 7, '#d9a441'); seg(g, 290, 168, 290, 158, '#8a6a2a', 3);
  poly(g, [[178, 226], [164, 210], [190, 214]], '#37505e'); poly(g, [[402, 226], [416, 210], [390, 214]], '#37505e');
  seg(g, 290, 222, 290, 210, '#5d4037', 2.2);
  lantern(g, 290, 238, 15, '#e4572e', 'rgba(90,20,10,0.4)');
  lantern(g, 216, 246, 10, '#f2b138', 'rgba(120,60,10,0.4)');
  lantern(g, 364, 246, 10, '#f2b138', 'rgba(120,60,10,0.4)');
  /* lawn + path */
  g.fillStyle = vgrad(g, 318, PH, [[0, '#8fce7e'], [1, '#5d9c52']]); g.fillRect(0, 318, PW, PH - 318);
  poly(g, [[262, 322], [318, 322], [348, 470], [232, 470]], '#e7d8b7');
  for (let i = 0; i < 5; i++) ell(g, 290 + (i % 2 ? 9 : -9), 344 + i * 30, 24 + i * 3, 8, '#d9c69c');
  /* pond */
  ell(g, 300, 418, 252, 66, '#7fc8bc');
  ell(g, 300, 412, 244, 60, '#93d8c8');
  ell(g, 210, 396, 90, 26, 'rgba(255,255,255,0.20)');
  for (let i = 0; i < 7; i++) {
    g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 1.6 + i * 1.7);
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(140 + i * 62, 392 + (i % 3) * 30, 20 + (i % 2) * 9, 5, 0, 0.3, 2.8); g.stroke();
  }
  g.globalAlpha = 1;
  koi(g, 392, 372, 1.0, v === 0 ? '#f4842c' : '#4a7fd4', '#fff6ea', false);
  koi(g, 196, 438, 0.85, '#f6f1e7', '#e4572e', true);
  koi(g, 300, 452, 0.75, '#e4572e', '#fff6ea', false);
  koi(g, 470, 404, 0.7, '#f2b138', '#fff6ea', true);
  /* lily pads + lotus */
  const lily = (x, y, r) => { circ(g, x, y, r, '#4e9a51'); poly(g, [[x, y], [x + r, y - r * 0.4], [x + r, y + r * 0.35]], '#93d8c8'); };
  lily(478, 442, 26); lily(120, 404, 20); lily(348, 428, 17);
  ell(g, 120, 398, 7, 10, '#f28bb4'); ell(g, 111, 402, 6, 8, '#f7b8c4', -0.5); ell(g, 129, 402, 6, 8, '#f7b8c4', 0.5);
  if (v === 0) { /* frog on the big lily */
    ell(g, 478, 436, 18, 12, '#58b368'); circ(g, 490, 427, 9, '#58b368');
    circ(g, 486, 420, 4.4, '#58b368'); circ(g, 496, 420, 4.4, '#58b368');
    circ(g, 486, 420, 2.2, '#20303a'); circ(g, 496, 420, 2.2, '#20303a');
    ell(g, 462, 444, 9.5, 5.2, '#479a56'); ell(g, 484, 445, 11, 4.8, '#eaf7d8');
    g.strokeStyle = '#2e6b3a'; g.lineWidth = 2;
    g.beginPath(); g.arc(491, 430, 5.5, 0.25, 2.6); g.stroke();
  }
  /* arched bridge over the pond's left arm */
  g.strokeStyle = '#a13d3d'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.arc(196, 392, 86, 3.55, 5.9); g.stroke();
  g.strokeStyle = '#c4554d'; g.lineWidth = 4;
  g.beginPath(); g.arc(196, 392, 100, 3.62, 5.83); g.stroke();
  for (let i = 0; i <= 6; i++) {
    const a = 3.62 + i * (2.21 / 6);
    seg(g, 196 + 86 * Math.cos(a), 392 + 86 * Math.sin(a), 196 + 100 * Math.cos(a), 392 + 100 * Math.sin(a), '#a13d3d', 4);
  }
  /* stone lantern, left */
  rr(g, 132, 356, 36, 10, 3, '#8a9494'); rr(g, 144, 330, 12, 28, 3, '#9aa5a5');
  rr(g, 134, 304, 32, 27, 4, '#aeb8b8');
  rr(g, 142, 310, 16, 15, 2, v === 0 ? '#ffd98a' : '#3c4a4a');
  if (v === 0) glow(g, 150, 317, 34, 'rgba(255,205,110,0.45)');
  poly(g, [[128, 306], [150, 284], [172, 306]], '#7d8a8a'); circ(g, 150, 282, 4.6, '#7d8a8a');
  /* dragonfly */
  if (v === 0) {
    const dx = 322 + 4 * Math.sin(t * 2.2), dy = 330 + 3 * Math.cos(t * 2.7);
    ell(g, dx - 13, dy - 8, 15, 4.6, 'rgba(190,230,255,0.75)', -0.5);
    ell(g, dx + 13, dy - 8, 15, 4.6, 'rgba(190,230,255,0.75)', 0.5);
    ell(g, dx - 11, dy + 6, 12, 3.8, 'rgba(190,230,255,0.55)', 0.45);
    ell(g, dx + 11, dy + 6, 12, 3.8, 'rgba(190,230,255,0.55)', -0.45);
    seg(g, dx, dy - 6, dx, dy + 20, '#2a7f9e', 4.4); circ(g, dx, dy - 9, 5, '#2a7f9e');
  }
  /* tea table in the foreground */
  ell(g, 250, 466, 74, 12, 'rgba(40,80,40,0.25)');
  rr(g, 192, 440, 116, 10, 4, '#7d5636');
  seg(g, 204, 450, 198, 474, '#5d4037', 6); seg(g, 296, 450, 302, 474, '#5d4037', 6);
  const pot = v === 0 ? '#c4453c' : '#3d6fb8';
  ell(g, 250, 428, 24, 16, pot);
  poly(g, [[228, 424], [210, 414], [226, 434]], pot);
  g.strokeStyle = pot; g.lineWidth = 5; g.beginPath(); g.arc(276, 426, 11, -1.2, 1.2); g.stroke();
  ell(g, 250, 414, 11, 5, pot); circ(g, 250, 409, 4, '#5d4037');
  g.globalAlpha = 0.55; g.strokeStyle = '#ffffff'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(216, 408); g.quadraticCurveTo(210, 394, 218, 384); g.stroke(); g.globalAlpha = 1;
  for (const cx of [206, 292]) { rr(g, cx - 9, 430, 18, 11, 3, '#fff6ea'); ell(g, cx, 430, 9, 3, '#b5763a'); }
  /* grass, flowers, drifting petals */
  for (const b of GRASS) seg(g, b.x, b.y, b.x + b.lean, b.y - b.h, 'rgba(46,110,52,0.7)', 2);
  for (const f of FLOWERS) { circ(g, f.x, f.y, f.s, f.c); circ(g, f.x, f.y, f.s * 0.42, '#fff3c4'); }
  for (const p of PETALS) ell(g, p.x + 6 * Math.sin(t * 0.7 + p.a), p.y, p.s, p.s * 0.55, 'rgba(249,197,209,0.8)', p.a);
}

/* ---------- scene 3: Clocktower Rooftops ---------- */
function drawRooftops(g, v, t) {
  g.fillStyle = vgrad(g, 0, PH, [[0, '#8d7fc4'], [0.4, '#e8a2b8'], [0.68, '#f7c58f'], [1, '#f2d5a7']]);
  g.fillRect(0, 0, PW, PH);
  for (const s of DAWN_STARS) { g.globalAlpha = 0.5 * (1 - s.y / 170); circ(g, s.x, s.y, s.s, '#fff6ea'); }
  g.globalAlpha = 1;
  glow(g, 520, 300, 130, 'rgba(255,205,140,0.5)');
  circ(g, 520, 300, 34, '#ffd9a0');
  cloud(g, 210, 66, 0.9, 'rgba(255,226,214,0.85)');
  cloud(g, 420, 150, 0.7, 'rgba(255,214,205,0.8)');
  bird(g, 330, 70, 0.9, '#5a4a72'); bird(g, 366, 88, 0.7, '#5a4a72');
  /* hot-air balloon */
  if (v === 0) {
    const bx = 96 + 3 * Math.sin(t * 0.5), by = 84 + 3 * Math.cos(t * 0.4);
    ell(g, bx, by, 30, 34, '#e4572e');
    ell(g, bx, by, 17, 34, '#f2b138'); ell(g, bx, by, 6.5, 34, '#f7e8bd');
    poly(g, [[bx - 12, by + 30], [bx + 12, by + 30], [bx + 8, by + 44], [bx - 8, by + 44]], '#8a5a3b');
    seg(g, bx - 14, by + 26, bx - 8, by + 44, '#5a4a72', 1.8);
    seg(g, bx + 14, by + 26, bx + 8, by + 44, '#5a4a72', 1.8);
    rr(g, bx - 9, by + 44, 18, 13, 2, '#a9744a');
  } else cloud(g, 96, 88, 0.95, 'rgba(255,226,214,0.9)');
  /* far skyline */
  g.fillStyle = '#7a6aa8';
  const sky = [[0, 250, 70], [62, 222, 56], [150, 258, 64], [356, 240, 58], [420, 214, 66], [500, 248, 80]];
  for (const [x, y, w] of sky) g.fillRect(x, y, w, 492 - y);
  /* clocktower */
  rr(g, 254, 168, 72, 236, 4, '#b87a6b');
  rr(g, 254, 168, 72, 236, 4, 'rgba(255,210,170,0.14)');
  for (let y = 196; y < 400; y += 26) seg(g, 254, y, 326, y, 'rgba(90,45,40,0.22)', 2);
  poly(g, [[244, 172], [290, 92], [336, 172]], '#37505e');
  poly(g, [[244, 172], [290, 92], [336, 172], [322, 172], [290, 112], [258, 172]], '#47687c');
  seg(g, 290, 92, 290, 66, '#37505e', 4); circ(g, 290, 62, 5, '#d9a441');
  poly(g, [[290, 66], [312, 72], [290, 79]], '#e4572e');
  circ(g, 290, 128, 37, '#f7ead2'); circ(g, 290, 128, 37, 'rgba(0,0,0,0)');
  g.strokeStyle = '#5d4037'; g.lineWidth = 5; g.beginPath(); g.arc(290, 128, 36, 0, 6.2832); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    seg(g, 290 + 29 * Math.sin(a), 128 - 29 * Math.cos(a), 290 + 33 * Math.sin(a), 128 - 33 * Math.cos(a), '#5d4037', i % 3 === 0 ? 3.4 : 1.8);
  }
  const hand = (ang, len, wdt) => seg(g, 290, 128, 290 + len * Math.sin(ang), 128 - len * Math.cos(ang), '#33254f', wdt);
  if (v === 0) { hand(5.85, 19, 5); hand(0.52, 28, 3.6); }        /* about 11:05 */
  else { hand(3.05, 19, 5); hand(3.35, 28, 3.6); }                 /* about 5:32 */
  circ(g, 290, 128, 4.4, '#c4453c');
  rr(g, 276, 196, 28, 44, 13, '#ffd98a'); seg(g, 290, 196, 290, 240, '#8a5a4a', 3);
  rr(g, 276, 268, 28, 44, 13, '#4a3a5e'); seg(g, 290, 268, 290, 312, '#8a5a4a', 3);
  rr(g, 268, 348, 44, 56, 20, '#5d4037'); circ(g, 304, 378, 3.4, '#d9a441');
  /* left buildings */
  rr(g, 0, 268, 150, 224, 0, '#c98a6b'); rr(g, 140, 300, 118, 192, 0, '#b87a8a');
  poly(g, [[-6, 272], [70, 216], [156, 272]], '#6d3b47');
  poly(g, [[132, 304], [198, 256], [264, 304]], '#54406b');
  for (let i = 0; i < 7; i++) seg(g, 8 + i * 20, 266 - Math.abs(i - 3) * -2, 70, 222, 'rgba(0,0,0,0.14)', 2);
  const winB = (x, y, lit) => {
    rr(g, x, y, 26, 36, 3, lit ? '#ffd98a' : '#4a3a5e');
    if (lit) glow(g, x + 13, y + 18, 28, 'rgba(255,205,110,0.30)');
    seg(g, x + 13, y, x + 13, y + 36, 'rgba(60,35,45,0.8)', 2.6);
    seg(g, x, y + 18, x + 26, y + 18, 'rgba(60,35,45,0.8)', 2.6);
    rr(g, x - 3, y + 36, 32, 6, 2, '#8a5a4a');
  };
  winB(24, 296, true); winB(84, 296, false); winB(24, 356, false); winB(84, 356, true);
  winB(162, 330, v === 0); winB(212, 330, true); winB(162, 392, false);
  /* laundry line between the left roofs */
  g.strokeStyle = 'rgba(70,50,80,0.9)'; g.lineWidth = 2; g.beginPath();
  g.moveTo(38, 222); g.quadraticCurveTo(150, 252, 252, 232); g.stroke();
  const cloth = (x, y, w, h, c) => { rr(g, x, y, w, h, 3, c); seg(g, x + 4, y - 5, x + 4, y + 2, '#8a6a4a', 3); seg(g, x + w - 4, y - 5, x + w - 4, y + 2, '#8a6a4a', 3); };
  cloth(62, 234, 30, 38, '#f4ead8');
  cloth(104, 242, 26, 30, '#ef6f6c');
  /* the shirt that changes colour */
  rr(g, 138, 244, 34, 40, 4, v === 0 ? '#2a9d8f' : '#e9c46a');
  poly(g, [[138, 248], [126, 262], [138, 268]], v === 0 ? '#2a9d8f' : '#e9c46a');
  poly(g, [[172, 248], [184, 262], [172, 268]], v === 0 ? '#2a9d8f' : '#e9c46a');
  seg(g, 146, 238, 146, 246, '#8a6a4a', 3); seg(g, 164, 238, 164, 246, '#8a6a4a', 3);
  cloth(192, 240, 28, 34, '#a8c5e8'); cloth(226, 234, 22, 26, '#f7b8c4');
  /* right buildings */
  rr(g, 332, 316, 128, 176, 0, '#c9a06b'); rr(g, 452, 286, 128, 206, 0, '#a87a9a');
  poly(g, [[324, 320], [396, 266], [468, 320]], '#7a4a3a');
  poly(g, [[444, 290], [516, 232], [588, 290]], '#4c3a63');
  for (let i = 0; i < 6; i++) seg(g, 340 + i * 22, 314, 396, 272, 'rgba(0,0,0,0.14)', 2);
  winB(356, 344, true); winB(410, 344, false); winB(476, 318, false); winB(528, 318, true); winB(528, 380, false);
  /* chimney + smoke */
  rr(g, 418, 262, 26, 44, 3, '#9a5a4a'); rr(g, 414, 254, 34, 10, 3, '#7d463a');
  if (v === 0) {
    for (let i = 0; i < 4; i++) {
      const sx = 431 + i * 9 + 3 * Math.sin(t * 0.8 + i), sy = 244 - i * 17;
      circ(g, sx, sy, 9 + i * 3.4, 'rgba(250,240,235,' + (0.75 - i * 0.15) + ')');
    }
  }
  /* weather vane on the right peak */
  seg(g, 516, 234, 516, 196, '#33254f', 3.4);
  const dir = v === 0 ? 1 : -1;
  seg(g, 516 - 22 * dir, 204, 516 + 22 * dir, 204, '#33254f', 3);
  poly(g, [[516 + 22 * dir, 204], [516 + 8 * dir, 197], [516 + 8 * dir, 211]], '#d9a441');
  poly(g, [[516 - 22 * dir, 204], [516 - 12 * dir, 196], [516 - 12 * dir, 212]], '#c4453c');
  circ(g, 516, 204, 3.6, '#33254f');
  seg(g, 516, 222, 502, 222, '#33254f', 2.2); seg(g, 516, 222, 530, 222, '#33254f', 2.2);
  /* rooftop cat + pigeons */
  cat(g, 368, 332, 0.95, '#33254f');
  const pigeon = (x, y) => {
    ell(g, x, y, 11, 7.5, '#8d99b8'); circ(g, x + 10, y - 6, 5, '#6d7a9e');
    poly(g, [[x - 10, y - 2], [x - 20, y - 7], [x - 18, y + 3]], '#6d7a9e');
    circ(g, x + 11.5, y - 7, 1.3, '#20303a'); seg(g, x, y + 7, x, y + 11, '#e4572e', 2);
  };
  pigeon(452, 398); pigeon(522, 398);
  if (v === 0) pigeon(492, 404);
  seg(g, 440, 410, 560, 410, '#7d5a72', 5);
  /* street level: shops */
  g.fillStyle = '#6d5570'; g.fillRect(0, 456, PW, 36);
  for (let i = 0; i < 14; i++) ell(g, 24 + i * 42, 472 + (i % 2) * 9, 17, 5, 'rgba(255,230,210,0.16)');
  /* awning, bottom left */
  for (let i = 0; i < 6; i++) {
    poly(g, [[44 + i * 20, 404], [64 + i * 20, 404], [70 + i * 20, 432], [50 + i * 20, 432]],
      i % 2 === 0 ? (v === 0 ? '#c4453c' : '#2a9d8f') : '#f7ead2');
  }
  rr(g, 52, 432, 104, 34, 3, '#ffd98a'); seg(g, 104, 432, 104, 466, '#8a5a4a', 3.4);
  glow(g, 104, 448, 52, 'rgba(255,205,110,0.25)');
  /* hanging shop sign, centre */
  seg(g, 300, 404, 300, 424, '#33254f', 3.4);
  if (v === 0) { circ(g, 300, 446, 21, '#d9a441'); circ(g, 300, 446, 15, '#f7ead2'); lantern(g, 300, 446, 9, '#e4572e', 'rgba(90,20,10,0.4)'); }
  else { rr(g, 278, 426, 44, 40, 5, '#2a7f9e'); rr(g, 284, 432, 32, 28, 3, '#f7ead2'); circ(g, 300, 446, 8, '#2a7f9e'); }
  rr(g, 356, 420, 92, 46, 3, '#ffe3ae'); seg(g, 402, 420, 402, 466, '#8a5a4a', 3.4);
  glow(g, 402, 442, 50, 'rgba(255,205,110,0.22)');
  /* street lamps */
  for (const lx of [180, 500]) {
    seg(g, lx, 478, lx, 410, '#33254f', 4.4);
    glow(g, lx, 402, 36, 'rgba(255,215,140,0.4)'); circ(g, lx, 402, 8, '#ffd98a');
    poly(g, [[lx - 11, 398], [lx, 386], [lx + 11, 398]], '#33254f');
  }
}

/* ---------- rendering: frame, HUD, overlays ---------- */
let buttons = [];
function text(str, x, y, size, color, align, weight, font) {
  ctx.font = (weight || '600') + ' ' + size + 'px ' + (font || '"Segoe UI", system-ui, sans-serif');
  ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, accent) {
  const hot = S.hover && S.hover.x >= x && S.hover.x <= x + w && S.hover.y >= y && S.hover.y <= y + h;
  rr(ctx, x, y, w, h, 12, accent ? (hot ? '#f0764a' : '#e4572e') : (hot ? '#46356b' : '#372a56'));
  ctx.strokeStyle = accent ? '#ffb59a' : '#6d5a9e'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 19, '#fff6ea');
  buttons.push({ id, x, y, w, h });
}
function drawPanel(px, v, t) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  rr(ctx, px - 5, PY - 5, PW + 10, PH + 10, 16, '#241a3e');
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(px, PY, PW, PH, 12); ctx.clip();
  ctx.translate(px + (S.shake > 0 ? Math.sin(t * 70) * S.shake * 4 : 0), PY);
  level().draw(ctx, v, t);
  /* found rings */
  for (const i of S.found) {
    const d = level().diffs[i];
    const pulse = 1 + 0.05 * Math.sin(t * 3 + i);
    ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(d.x, d.y, (d.r - 6) * pulse, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(228,87,46,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(d.x, d.y, (d.r - 1) * pulse, 0, 6.2832); ctx.stroke();
    circ(ctx, d.x + (d.r - 6) * 0.72, d.y - (d.r - 6) * 0.72, 10, '#e4572e');
    text('✓', d.x + (d.r - 6) * 0.72, d.y - (d.r - 6) * 0.72 + 1, 13, '#fff6ea');
  }
  /* hint pulse */
  if (S.hintDiff >= 0 && performance.now() < S.hintUntil) {
    const d = level().diffs[S.hintDiff];
    const k = (S.hintUntil - performance.now()) / 2200;
    ctx.strokeStyle = 'rgba(76,201,240,' + (0.35 + 0.6 * Math.abs(Math.sin(t * 6))) + ')';
    ctx.lineWidth = 4; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 14 * (1 - k), 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);
  }
  /* miss marks */
  const now = performance.now();
  for (const m of S.marks) {
    if (m.side !== v || now > m.until) continue;
    const a = Math.min(1, (m.until - now) / 350);
    ctx.strokeStyle = 'rgba(255,90,90,' + a + ')'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - 13, m.y - 13); ctx.lineTo(m.x + 13, m.y + 13);
    ctx.moveTo(m.x + 13, m.y - 13); ctx.lineTo(m.x - 13, m.y + 13);
    ctx.stroke();
  }
  /* particles (drawn on both pictures, mirrored) */
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    circ(ctx, p.x, p.y, p.s, p.c);
  }
  ctx.globalAlpha = 1;
  /* mouse magnifier ring, mirrored on the twin picture so eyes can compare */
  if (S.mode === 'play' && S.hover && !SHOT) {
    for (const px0 of [LX, RX]) {
      if (S.hover.x >= px0 && S.hover.x <= px0 + PW && S.hover.y >= PY && S.hover.y <= PY + PH) {
        const hx = S.hover.x - px0, hy = S.hover.y - PY;
        ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(hx, hy, 24, 0, 6.2832); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,246,234,0.5)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(hx, hy, 29, 0, 6.2832); ctx.stroke();
        circ(ctx, hx, hy, 2.2, 'rgba(255,209,102,0.9)');
      }
    }
  }
  /* keyboard crosshair, mirrored */
  if (S.cross.on && S.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,246,234,0.95)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(S.cross.x, S.cross.y, 17, 0, 6.2832); ctx.stroke();
    seg(ctx, S.cross.x - 26, S.cross.y, S.cross.x - 10, S.cross.y, '#fff6ea', 2.6);
    seg(ctx, S.cross.x + 10, S.cross.y, S.cross.x + 26, S.cross.y, '#fff6ea', 2.6);
    seg(ctx, S.cross.x, S.cross.y - 26, S.cross.x, S.cross.y - 10, '#fff6ea', 2.6);
    seg(ctx, S.cross.x, S.cross.y + 10, S.cross.x, S.cross.y + 26, '#fff6ea', 2.6);
    circ(ctx, S.cross.x, S.cross.y, 2.6, '#e4572e');
  }
  ctx.restore();
  /* picture tag */
  rr(ctx, px + 14, PY + 12, 104, 30, 15, 'rgba(20,14,38,0.72)');
  text(v === 0 ? 'PICTURE A' : 'PICTURE B', px + 66, PY + 28, 14, '#ffe8b6', 'center', '700');
}
function drawHUD(t) {
  text('Twin Lanterns', 42, 40, 27, '#fff6ea', 'left', '700', 'Georgia, "Times New Roman", serif');
  text('Scene ' + (S.level + 1) + ' of 3 · ' + level().name, 42, 72, 16.5, '#cbb8e8', 'left', '500');
  /* centre counter pill — the heart of the game */
  const cx = W / 2;
  rr(ctx, cx - 196, 14, 392, 76, 20, '#2c2050');
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cx - 196, 14, 392, 76, 20); ctx.stroke();
  text(String(remaining()), cx - 146, 53, 48, '#ffd166', 'center', '800');
  text(remaining() === 1 ? 'difference' : 'differences', cx - 104, 40, 16.5, '#fff6ea', 'left', '600');
  text('left to find', cx - 104, 64, 16.5, '#fff6ea', 'left', '600');
  /* found pips */
  const pipX = cx + 34, pipStep = 16;
  level().diffs.forEach((d, i) => {
    circ(ctx, pipX + i * pipStep, 38, 6.4, S.found.has(i) ? '#ffd166' : '#4a3a6e');
    if (S.found.has(i)) text('✓', pipX + i * pipStep, 39, 9, '#7a4a10');
  });
  text(S.found.size + ' / ' + level().diffs.length + ' found',
    pipX + (level().diffs.length - 1) * pipStep / 2, 66, 14.5, '#cbb8e8');
  /* right stats */
  text('⏱ ' + fmtTime(S.elapsed), W - 34, 38, 25, '#fff6ea', 'right', '700');
  text('Score ' + S.score + (S.combo > 1 ? '   🔥×' + Math.min(S.combo, 5) : ''), W - 34, 70, 17, '#ffd166', 'right', '600');
  /* bottom bar */
  button('hint', 34, 630, 196, 52, '💡 Hint (H) · ' + S.hints);
  button('restart', 246, 630, 176, 52, '↺ Restart (R)');
  button('menu', 438, 630, 150, 52, '☰ Scenes');
  const now = performance.now();
  if (S.message && now < S.messageUntil) {
    const a = Math.min(1, (S.messageUntil - now) / 400);
    ctx.globalAlpha = a;
    rr(ctx, 616, 630, 630, 52, 14, 'rgba(44,32,80,0.94)');
    text(S.message, 931, 657, 19, '#ffe8b6');
    ctx.globalAlpha = 1;
  } else {
    text('Click a difference in either picture · wrong click +3s · arrows + Enter also work',
      931, 657, 16.5, '#a892cc');
  }
}
function overlayCard(w, h) {
  ctx.fillStyle = 'rgba(16,10,32,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  rr(ctx, x, y, w, h, 24, '#2c2050'); ctx.restore();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 24); ctx.stroke();
  return { x, y };
}
function drawStart(t) {
  const { x, y } = overlayCard(640, 520);
  lantern(ctx, x + 86, y + 84, 30, '#e4572e', 'rgba(90,20,10,0.45)');
  lantern(ctx, x + 554, y + 84, 30, '#f2b138', 'rgba(120,60,10,0.4)');
  text('Twin Lanterns', W / 2, y + 78, 58, '#fff6ea', 'center', '700', 'Georgia, "Times New Roman", serif');
  text('S P O T   T H E   D I F F E R E N C E', W / 2, y + 122, 17, '#ffd166', 'center', '700');
  text('Two pictures hang side by side — almost twins.', W / 2, y + 164, 19, '#e8dcff');
  text('A moon changed phase. A cat slipped away. A teapot turned blue.', W / 2, y + 194, 18.5, '#e8dcff');
  text('Click every difference, in either picture, before your eyes give up.', W / 2, y + 224, 18.5, '#e8dcff');
  const rows = [
    '🏮  Lantern Harbor at Dusk — 9 differences',
    '🍵  The Tea Garden — 8 differences',
    '🕰  Clocktower Rooftops — 10 differences',
  ];
  rows.forEach((r, i) => {
    rr(ctx, x + 92, y + 252 + i * 46, 456, 38, 12, '#372a56');
    text(r, W / 2, y + 272 + i * 46, 18.5, '#ffe8b6');
  });
  text('Wrong click: +3 seconds · H = hint · arrows + Enter = keyboard play', W / 2, y + 404, 16, '#a892cc');
  button('start', W / 2 - 130, y + 428, 260, 58, '▶  Start hunting', true);
}
function starsFor(score, time, mistakes) {
  if (mistakes <= 3 && time <= 420) return 3;
  if (mistakes <= 9) return 2;
  return 1;
}
function drawClear(t) {
  const { x, y } = overlayCard(560, 400);
  text('🎉 Scene complete!', W / 2, y + 66, 42, '#fff6ea', 'center', '700', 'Georgia, serif');
  text(level().name, W / 2, y + 112, 20, '#ffd166');
  text('All ' + level().diffs.length + ' differences found in ' + fmtTime(S.elapsed), W / 2, y + 158, 21, '#e8dcff');
  text('Mistakes: ' + S.mistakes + '      Scene score: ' + (S.score - S.levelScore0), W / 2, y + 196, 20, '#e8dcff');
  text('Total score: ' + S.score, W / 2, y + 234, 22, '#ffd166', 'center', '700');
  const last = S.level >= LEVELS.length - 1;
  button(last ? 'finish' : 'next', W / 2 - 140, y + 272, 280, 58,
    last ? '🏆 See final verdict' : 'Next scene ▶', true);
  button('menu', W / 2 - 90, y + 342, 180, 44, '☰ Scenes');
}
function drawWin(t) {
  const { x, y } = overlayCard(600, 470);
  const stars = starsFor(S.score, S.totalTime, S.totalMistakes);
  text('🏮', W / 2, y + 58, 44, '#ffd166');
  text('Every twin unmasked!', W / 2, y + 112, 44, '#fff6ea', 'center', '700', 'Georgia, serif');
  text('★'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, y + 164, 46, '#ffd166');
  text(['A patient eye — the lanterns approve.', 'Sharp eyes! The twins barely stood a chance.',
        'Legendary lantern-keeper vision!'][stars - 1], W / 2, y + 206, 20, '#e8dcff');
  const lines = [
    '27 differences found across 3 scenes',
    'Total time: ' + fmtTime(S.totalTime) + '      Mistakes: ' + S.totalMistakes,
  ];
  lines.forEach((l, i) => text(l, W / 2, y + 252 + i * 36, 20, '#e8dcff'));
  text('Final score: ' + S.score, W / 2, y + 340, 30, '#ffd166', 'center', '800');
  button('again', W / 2 - 140, y + 378, 280, 58, '↺ Play again', true);
}
function render(t) {
  buttons = [];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241a45'); bg.addColorStop(0.6, '#1a1233'); bg.addColorStop(1, '#120c24');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  /* hanging lanterns in the page corners */
  seg(ctx, 18, 0, 18, 26, '#0e0a1e', 3); lantern(ctx, 18, 44, 15, '#e4572e', 'rgba(90,20,10,0.45)');
  seg(ctx, W - 18, 0, W - 18, 26, '#0e0a1e', 3); lantern(ctx, W - 18, 44, 15, '#f2b138', 'rgba(120,60,10,0.4)');
  drawPanel(LX, 0, t);
  drawPanel(RX, 1, t);
  /* centre divider medallion */
  circ(ctx, W / 2, PY + PH / 2, 27, '#2c2050');
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(W / 2, PY + PH / 2, 27, 0, 6.2832); ctx.stroke();
  text('vs', W / 2, PY + PH / 2 + 1, 20, '#ffd166', 'center', '700', 'Georgia, serif');
  drawHUD(t);
  if (S.mode === 'start') drawStart(t);
  else if (S.mode === 'clear') drawClear(t);
  else if (S.mode === 'win') drawWin(t);
}

/* ---------- game logic ---------- */
function say(msg, ms) { S.message = msg; S.messageUntil = performance.now() + (ms || 2600); }
function startLevel(i, keepScore) {
  S.level = i; S.found = new Set(); S.hints = 3; S.mistakes = 0;
  S.elapsed = 0; S.combo = 0; S.lastFindAt = -99; S.hintDiff = -1;
  S.marks = []; S.particles = []; S.cross.on = false;
  if (!keepScore) { S.score = 0; S.totalTime = 0; S.totalMistakes = 0; }
  S.levelScore0 = S.score;
  S.mode = 'play';
  say('Scene ' + (i + 1) + ': ' + level().name + ' — find ' + level().diffs.length + ' differences!', 3000);
}
function burst(x, y) {
  const colors = ['#ffd166', '#f0764a', '#fff6ea', '#4cc9f0'];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.2832 + Math.random() * 0.3, sp = 40 + Math.random() * 110;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 34,
      s: 2 + Math.random() * 3.2, c: colors[i % 4], life: 1 });
  }
}
function pick(px, py) {           // px,py in panel-local coordinates
  if (S.mode !== 'play') return;
  const diffs = level().diffs;
  let best = -1, bestDist = 1e9;
  diffs.forEach((d, i) => {
    if (S.found.has(i)) return;
    const dist = Math.hypot(px - d.x, py - d.y);
    if (dist <= d.r && dist < bestDist) { best = i; bestDist = dist; }
  });
  if (best >= 0) {
    S.found.add(best);
    const quick = S.elapsed - S.lastFindAt < 9;
    S.combo = quick ? S.combo + 1 : 1;
    S.lastFindAt = S.elapsed;
    const gain = 100 * Math.min(S.combo, 5);
    S.score += gain;
    burst(diffs[best].x, diffs[best].y);
    AudioFX.found(S.combo);
    if (remaining() === 0) {
      const bonus = Math.max(0, Math.round((level().par - S.elapsed) * 2));
      S.score += bonus;
      S.totalTime += S.elapsed; S.totalMistakes += S.mistakes;
      S.mode = 'clear';
      AudioFX.fanfare();
      say('Scene complete! Time bonus +' + bonus);
    } else {
      say('Found: ' + diffs[best].label + '  +' + gain +
        (S.combo > 1 ? '  (combo ×' + Math.min(S.combo, 5) + ')' : '') +
        ' — ' + remaining() + ' to go');
    }
  } else {
    S.mistakes++; S.combo = 0; S.elapsed += 3;
    S.score = Math.max(0, S.score - 30);
    S.shake = 1;
    AudioFX.miss();
    say('Not there… +3 seconds, −30 points. ' + remaining() + ' still hiding.');
  }
}
function useHint() {
  if (S.mode !== 'play') return;
  if (S.hints <= 0) { say('No hints left in this scene — trust your eyes!'); return; }
  const open = level().diffs.map((d, i) => i).filter(i => !S.found.has(i));
  if (!open.length) return;
  S.hints--; S.score = Math.max(0, S.score - 50);
  S.hintDiff = open[Math.floor(Math.random() * open.length)];
  S.hintUntil = performance.now() + 2200;
  AudioFX.hint();
  say('Hint: something changed inside the blue ring… (−50)');
}
function act(id) {
  AudioFX.ensure(); AudioFX.click();
  if (id === 'start' || id === 'again') startLevel(0, false);
  else if (id === 'next') startLevel(S.level + 1, true);
  else if (id === 'finish') { S.mode = 'win'; AudioFX.fanfare(); }
  else if (id === 'hint') useHint();
  else if (id === 'restart') { S.score = S.levelScore0; startLevel(S.level, true); }
  else if (id === 'menu') { S.mode = 'start'; S.found = new Set(); }
}

/* ---------- input ---------- */
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointermove', ev => { S.hover = toGame(ev); });
canvas.addEventListener('pointerdown', ev => {
  AudioFX.ensure();
  const p = toGame(ev);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { act(b.id); return; }
  }
  if (S.mode !== 'play') return;
  for (const [px, side] of [[LX, 0], [RX, 1]]) {
    if (p.x >= px && p.x <= px + PW && p.y >= PY && p.y <= PY + PH) {
      const lx = p.x - px, ly = p.y - PY;
      const before = S.found.size;
      pick(lx, ly);
      if (S.found.size === before) S.marks.push({ x: lx, y: ly, side, until: performance.now() + 750 });
      return;
    }
  }
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  const step = ev.shiftKey ? 4 : 16;
  const move = (dx, dy) => {
    S.cross.on = true;
    S.cross.x = Math.max(8, Math.min(PW - 8, S.cross.x + dx));
    S.cross.y = Math.max(8, Math.min(PH - 8, S.cross.y + dy));
    ev.preventDefault();
  };
  if (k === 'arrowleft' || k === 'a') move(-step, 0);
  else if (k === 'arrowright' || k === 'd') move(step, 0);
  else if (k === 'arrowup' || k === 'w') move(0, -step);
  else if (k === 'arrowdown' || k === 's') move(0, step);
  else if (k === 'enter' || k === ' ') {
    AudioFX.ensure();
    if (S.mode === 'play' && S.cross.on) {
      const before = S.found.size;
      pick(S.cross.x, S.cross.y);
      if (S.found.size === before)
        S.marks.push({ x: S.cross.x, y: S.cross.y, side: 0, until: performance.now() + 750 },
                     { x: S.cross.x, y: S.cross.y, side: 1, until: performance.now() + 750 });
    } else if (S.mode === 'start') act('start');
    else if (S.mode === 'clear') act(S.level >= LEVELS.length - 1 ? 'finish' : 'next');
    else if (S.mode === 'win') act('again');
    ev.preventDefault();
  }
  else if (k === 'h') { AudioFX.ensure(); useHint(); }
  else if (k === 'r' && (S.mode === 'play' || S.mode === 'clear')) act('restart');
  else if (k === 'n' && S.mode === 'clear') act(S.level >= LEVELS.length - 1 ? 'finish' : 'next');
  else if (k === 'm') { AudioFX.muted = !AudioFX.muted; say(AudioFX.muted ? 'Sound off' : 'Sound on'); }
  else if ((k === '1' || k === '2' || k === '3') && S.mode === 'start') startLevel(Number(k) - 1, false);
});

/* ---------- screenshot poses (deterministic, frozen clock) ---------- */
function applyShot() {
  if (!SHOT) return false;
  if (SHOT === 'start') { S.mode = 'start'; S.level = 0; }
  else if (SHOT === 'play') {
    S.mode = 'play'; S.level = 0; S.found = new Set([0, 2, 6]);
    S.elapsed = 83; S.score = 1240; S.combo = 3; S.hints = 2;
    say('Found: the sail stripe  +300  (combo ×3) — 6 to go', 1e9);
  } else if (SHOT === 'play2') {
    S.mode = 'play'; S.level = 1; S.found = new Set([4, 5]);
    S.elapsed = 57; S.score = 2180; S.combo = 2; S.hints = 3;
    say('Found: the teapot  +200  (combo ×2) — 6 to go', 1e9);
  } else if (SHOT === 'end') {
    S.mode = 'win'; S.level = 2;
    S.found = new Set(LEVELS[2].diffs.map((d, i) => i));
    S.elapsed = 164; S.score = 5940; S.totalTime = 402; S.totalMistakes = 4;
  }
  S.messageUntil = performance.now() + 1e9;
  return true;
}
const frozen = applyShot();

/* ---------- main loop ---------- */
let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!frozen) {
    if (S.mode === 'play') S.elapsed += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 3.2);
    for (const p of S.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt * 1.15;
    }
    S.particles = S.particles.filter(p => p.life > 0);
    S.marks = S.marks.filter(m => nowMs < m.until);
  }
  render(frozen ? 2.4 : nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
