import { FONT_STACK } from './config.js';

export function hash(n) {
  const x = Math.sin(n) * 43758.5453;
  return x - Math.floor(x);
}

export function spr(t, k = 7, w = 16) {
  if (t <= 0) return 0;
  return 1 - Math.exp(-t * k) * Math.cos(t * w);
}

export function eo(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3);
}

export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bez(a, b, c, d, n) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    P.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]
    ]);
  }
  return P;
}

export function at(P, u) {
  const n = P.length;
  const i = Math.min(n - 2, Math.max(1, Math.round(u * (n - 1))));
  return [P[i], Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0])];
}

export function jit(id, f, amp) {
  if (!amp) return [0, 0, 0];
  return [
    (hash(id * 1.37 + f * 7.13) * 2 - 1) * amp,
    (hash(id * 2.71 + f * 3.11) * 2 - 1) * amp,
    (hash(id * 5.3 + f * 1.7) * 2 - 1) * 0.035
  ];
}

export function smoothPath(c, p, closed) {
  const n = p.length;
  if (n < 2) return;
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const s = m(p[n - 1], p[0]);
    c.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) {
      const q = m(p[i], p[(i + 1) % n]);
      c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]);
    }
    c.closePath();
  } else {
    c.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const q = m(p[i], p[i + 1]);
      c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]);
    }
    c.lineTo(p[n - 1][0], p[n - 1][1]);
  }
}

export function createCanvasBackend(g) {
  return {
    fill: (p, col) => {
      g.beginPath();
      smoothPath(g, p, true);
      g.fillStyle = col;
      g.fill();
    },
    stroke: (p, col, w) => {
      g.beginPath();
      smoothPath(g, p, false);
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();
    },
    rect: (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    },
    text: (ch, x, y, S, col) => {
      g.font = `700 ${S}px ${FONT_STACK}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = col;
      g.fillText(ch, x, y);
    },
    dot: (x, y, r, col, alpha = 1) => {
      g.save();
      g.globalAlpha *= alpha;
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };
}

function xf(cx, cy, R, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return (x, y) => [cx + (x * c - y * s) * R, cy + (x * s + y * c) * R];
}

function polyCircle(pt, cx, cy, r, n = 12) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return out;
}

// ---------- Leaf / Thorn / Accent ----------
export function drawLeaf(B, bx, by, a, L, bend, world, C) {
  if (L < 1) return;
  const pt = xf(bx, by, L, a);
  if (world === 'halloween' || world === 'horror') {
    // Crooked bat-wing / thorn-leaf silhouette
    const p = [pt(0, 0), pt(0.3, -0.35 + bend * 0.2), pt(0.75, -0.15), pt(1, 0), pt(0.65, 0.25), pt(0.25, 0.15)];
    B.fill(p, C.secondary);
    B.stroke([pt(0.05, 0), pt(0.85, 0)], C.bg, Math.max(0.7, L * 0.04));
    return;
  }
  // Botanical leaf
  const w = 0.28;
  const p = [
    pt(0, 0),
    pt(0.3, -w + bend * 0.25),
    pt(0.72, -w * 0.72 + bend * 0.35),
    pt(1, bend * 0.2),
    pt(0.72, w * 0.72 + bend * 0.35),
    pt(0.3, w + bend * 0.25)
  ];
  B.fill(p, C.secondary);
  B.stroke([pt(0.05, 0), pt(0.5, bend * 0.2), pt(0.92, bend * 0.18)], C.bg, Math.max(0.7, L * 0.045));
}

// ---------- 1. FLOWER WORLD ----------
const FLOWER_POOL = ['rose', 'tulip', 'sunflower', 'daisy', 'lotus', 'cherry'];

function drawFlowerMotif(B, kind, cx, cy, R, rot, e, C) {
  const pt = xf(cx, cy, R, rot);
  if (kind === 'tulip') {
    const o = 0.75 + 0.25 * e;
    B.fill([pt(0, 0.45), pt(-0.62 * o, 0.12), pt(-0.56 * o, -0.58), pt(-0.18, -0.28), pt(0, -0.78), pt(0.18, -0.28), pt(0.56 * o, -0.58), pt(0.62 * o, 0.12)], C.primary);
    B.stroke([pt(-0.35 * o, 0.28), pt(-0.4 * o, -0.35)], C.highlight, Math.max(0.9, R * 0.05));
    B.stroke([pt(0, 0.32), pt(0, -0.58)], C.highlight, Math.max(0.9, R * 0.05));
    B.stroke([pt(0.35 * o, 0.28), pt(0.4 * o, -0.35)], C.highlight, Math.max(0.9, R * 0.05));
    return;
  }
  if (kind === 'sunflower') {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = xf(cx, cy, R, rot + a);
      B.fill([p(0.28, -0.11), p(0.96, -0.05), p(1.06, 0), p(0.96, 0.05), p(0.28, 0.11)], i % 2 ? C.primary : C.highlight);
    }
    B.fill(polyCircle(pt, 0, 0, 0.38, 14), C.secondary);
    B.dot(cx, cy, R * 0.18, C.bg, 0.55);
    return;
  }
  if (kind === 'daisy') {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = xf(cx, cy, R, rot + a);
      B.fill([p(0.2, -0.12), p(0.88, -0.14), p(1.02, 0), p(0.88, 0.14), p(0.2, 0.12)], C.primary);
    }
    B.fill(polyCircle(pt, 0, 0, 0.26, 12), C.highlight);
    return;
  }
  if (kind === 'lotus') {
    for (const s of [-1, 1]) {
      B.fill([pt(0, 0.38), pt(s * 0.92, 0.15), pt(s * 0.72, -0.42), pt(s * 0.2, -0.08)], C.primary);
      B.fill([pt(0, 0.35), pt(s * 0.55, -0.05), pt(s * 0.38, -0.68), pt(0, -0.18)], C.highlight);
    }
    B.fill([pt(0, 0.36), pt(-0.24, -0.22), pt(0, -0.82), pt(0.24, -0.22)], C.primary);
    return;
  }
  if (kind === 'cherry') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const p = xf(cx, cy, R, rot + a);
      B.fill([p(0.12, 0), p(0.55, -0.34), p(0.95, -0.14), p(0.82, 0), p(0.95, 0.14), p(0.55, 0.34)], C.primary);
    }
    B.dot(cx, cy, R * 0.16, C.highlight);
    return;
  }
  // Default: Rose
  const layers = 3;
  for (let l = 0; l < layers; l++) {
    const cnt = 5 - l;
    const rad = 1 - l * 0.24;
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + l * 0.45;
      const p = xf(cx, cy, R * rad, rot + a);
      B.fill([p(0.1, 0), p(0.45, -0.48), p(0.95, -0.22), p(0.95, 0.22), p(0.45, 0.48)], l === 1 ? C.highlight : C.primary);
    }
  }
  B.stroke(polyCircle(pt, 0, 0, 0.25, 10), C.bg, Math.max(0.9, R * 0.06));
}

// ---------- 2. HALLOWEEN WORLD ----------
const HALLOWEEN_POOL = ['pumpkin', 'bat', 'ghost', 'skull', 'moon'];

function drawHalloweenMotif(B, kind, cx, cy, R, rot, e, C) {
  const pt = xf(cx, cy, R, rot);
  if (kind === 'bat') {
    const flap = 0.78 + 0.22 * Math.sin(e * Math.PI);
    const w = [
      pt(0, -0.18), pt(0.15, -0.35), pt(0.22, -0.15),
      pt(0.95, -0.48 * flap), pt(1.05, 0.05), pt(0.68, 0.12),
      pt(0.45, 0.28), pt(0.2, 0.14), pt(0, 0.26),
      pt(-0.2, 0.14), pt(-0.45, 0.28), pt(-0.68, 0.12),
      pt(-1.05, 0.05), pt(-0.95, -0.48 * flap),
      pt(-0.22, -0.15), pt(-0.15, -0.35)
    ];
    B.fill(w, C.primary);
    B.dot(...pt(-0.1, -0.06), R * 0.07, C.highlight);
    B.dot(...pt(0.1, -0.06), R * 0.07, C.highlight);
    return;
  }
  if (kind === 'ghost') {
    const body = [
      pt(0, -0.82), pt(0.55, -0.65), pt(0.62, 0.15), pt(0.68, 0.72),
      pt(0.38, 0.52), pt(0.15, 0.75), pt(-0.15, 0.52), pt(-0.42, 0.75),
      pt(-0.68, 0.52), pt(-0.62, 0.15), pt(-0.55, -0.65)
    ];
    B.fill(body, C.primary);
    B.dot(...pt(-0.2, -0.22), R * 0.11, C.bg);
    B.dot(...pt(0.2, -0.22), R * 0.11, C.bg);
    B.dot(...pt(0, 0.04), R * 0.09, C.bg);
    return;
  }
  if (kind === 'skull') {
    B.fill(polyCircle(pt, 0, -0.12, 0.64, 14), C.primary);
    B.fill([pt(-0.34, 0.25), pt(0.34, 0.25), pt(0.26, 0.72), pt(-0.26, 0.72)], C.primary);
    B.dot(...pt(-0.24, -0.08), R * 0.15, C.bg);
    B.dot(...pt(0.24, -0.08), R * 0.15, C.bg);
    B.fill([pt(0, 0.08), pt(-0.08, 0.26), pt(0.08, 0.26)], C.bg);
    for (const tx of [-0.14, 0, 0.14]) {
      B.stroke([pt(tx, 0.45), pt(tx, 0.68)], C.bg, Math.max(1, R * 0.06));
    }
    return;
  }
  if (kind === 'moon') {
    // Crescent moon + spiderweb lines
    const moon = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      moon.push(pt(Math.cos(a) * 0.75, Math.sin(a) * 0.75));
    }
    for (let i = 10; i >= 0; i--) {
      const a = -Math.PI * 0.65 + (i / 10) * Math.PI * 1.3;
      moon.push(pt(0.26 + Math.cos(a) * 0.56, Math.sin(a) * 0.56));
    }
    B.fill(moon, C.highlight);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.stroke([pt(0, 0), pt(Math.cos(a) * 0.9, Math.sin(a) * 0.9)], C.secondary, Math.max(0.8, R * 0.04));
    }
    return;
  }
  // Default: Jack-o'-lantern
  B.fill([pt(-0.08, -0.52), pt(0.06, -0.88), pt(0.2, -0.82), pt(0.08, -0.5)], C.secondary);
  B.fill(polyCircle(pt, -0.25, 0.06, 0.55, 12), C.primary);
  B.fill(polyCircle(pt, 0.25, 0.06, 0.55, 12), C.primary);
  B.fill(polyCircle(pt, 0, 0.06, 0.58, 12), C.primary);
  B.fill([pt(-0.32, -0.05), pt(-0.14, -0.24), pt(-0.06, -0.04)], C.highlight);
  B.fill([pt(0.32, -0.05), pt(0.14, -0.24), pt(0.06, -0.04)], C.highlight);
  B.fill([pt(-0.34, 0.2), pt(-0.14, 0.36), pt(0, 0.26), pt(0.14, 0.36), pt(0.34, 0.2), pt(0.18, 0.44), pt(-0.18, 0.44)], C.highlight);
}

// ---------- 3. GHOST / HORROR WORLD ----------
const HORROR_POOL = ['phantom', 'poltergeist', 'banshee', 'reaper', 'eye'];

function drawHorrorMotif(B, kind, cx, cy, R, rot, e, C) {
  const pt = xf(cx, cy, R, rot);
  if (kind === 'poltergeist') {
    // Jagged wailing spirit with wide screaming mouth
    B.fill([
      pt(0, -0.88), pt(0.42, -0.68), pt(0.65, -0.15), pt(0.55, 0.35),
      pt(0.78, 0.78), pt(0.32, 0.55), pt(0, 0.85), pt(-0.32, 0.55),
      pt(-0.78, 0.78), pt(-0.55, 0.35), pt(-0.65, -0.15), pt(-0.42, -0.68)
    ], C.primary);
    B.dot(...pt(-0.22, -0.26), R * 0.13, C.bg);
    B.dot(...pt(0.22, -0.26), R * 0.13, C.bg);
    B.fill(polyCircle(pt, 0, 0.14, 0.2, 10), C.bg);
    return;
  }
  if (kind === 'banshee') {
    // Veiled wraith with glowing aura & hollow stare
    B.fill([pt(0, -0.92), pt(0.52, -0.45), pt(0.68, 0.65), pt(0.25, 0.48), pt(0, 0.82), pt(-0.25, 0.48), pt(-0.68, 0.65), pt(-0.52, -0.45)], C.secondary);
    B.fill(polyCircle(pt, 0, -0.25, 0.34, 12), C.primary);
    B.dot(...pt(-0.12, -0.28), R * 0.08, C.highlight);
    B.dot(...pt(0.12, -0.28), R * 0.08, C.highlight);
    return;
  }
  if (kind === 'reaper') {
    // Hooded cloak + curved scythe blade
    B.fill([pt(0, -0.82), pt(0.45, -0.32), pt(0.55, 0.72), pt(-0.55, 0.72), pt(-0.45, -0.32)], C.secondary);
    B.fill(polyCircle(pt, 0, -0.32, 0.26, 10), C.bg);
    B.dot(...pt(-0.08, -0.34), R * 0.05, C.highlight);
    B.dot(...pt(0.08, -0.34), R * 0.05, C.highlight);
    B.stroke([pt(0.32, 0.72), pt(0.42, -0.78)], C.primary, Math.max(1.2, R * 0.08));
    B.fill([pt(0.42, -0.78), pt(-0.32, -0.92), pt(-0.58, -0.58), pt(0.36, -0.62)], C.primary);
    return;
  }
  if (kind === 'eye') {
    // Haunted watching eye with radiating veins
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      B.stroke([pt(Math.cos(a) * 0.45, Math.sin(a) * 0.35), pt(Math.cos(a) * 0.88, Math.sin(a) * 0.72)], C.secondary, Math.max(0.8, R * 0.04));
    }
    B.fill([pt(-0.85, 0), pt(-0.35, -0.45), pt(0.35, -0.45), pt(0.85, 0), pt(0.35, 0.45), pt(-0.35, 0.45)], C.primary);
    B.dot(cx, cy, R * 0.26, C.highlight);
    B.dot(cx, cy, R * 0.12, C.bg);
    return;
  }
  // Default: Phantom (flowing spectral ghost)
  B.fill([
    pt(0, -0.85), pt(0.54, -0.66), pt(0.62, 0.14), pt(0.68, 0.74),
    pt(0.36, 0.52), pt(0.14, 0.78), pt(-0.14, 0.52), pt(-0.42, 0.78),
    pt(-0.68, 0.52), pt(-0.62, 0.14), pt(-0.54, -0.66)
  ], C.primary);
  B.dot(...pt(-0.2, -0.22), R * 0.11, C.bg);
  B.dot(...pt(0.2, -0.22), R * 0.11, C.bg);
  B.dot(...pt(0, 0.04), R * 0.09, C.bg);
}

// ---------- Unified Motif Dispatcher ----------
export function drawMotif(B, world, style, id, cx, cy, R, rot, e, C) {
  if (R < 1) return;
  let kind = style;
  if (world === 'flower') {
    if (!kind || kind === 'mixed') kind = FLOWER_POOL[Math.abs(id) % FLOWER_POOL.length];
    drawFlowerMotif(B, kind, cx, cy, R, rot, e, C);
  } else if (world === 'halloween') {
    if (!kind || kind === 'mixed') kind = HALLOWEEN_POOL[Math.abs(id) % HALLOWEEN_POOL.length];
    drawHalloweenMotif(B, kind, cx, cy, R, rot, e, C);
  } else {
    if (!kind || kind === 'mixed') kind = HORROR_POOL[Math.abs(id) % HORROR_POOL.length];
    drawHorrorMotif(B, kind, cx, cy, R, rot, e, C);
  }
}

// ---------- Click-Spawned Visitor (Butterfly / Bat / Ghost) ----------
export function drawVisitor(B, world, x, y, s, ang, open, C) {
  const pt = xf(x, y, s, ang);
  if (world === 'halloween') {
    // Detailed flapping bat with pointed ears and scalloped wings
    const w = 0.5 + 0.75 * open;
    const wingY = -0.55 * open + 0.15 * (1 - open);
    B.fill([
      pt(0, -0.22), pt(0.14, -0.48), pt(0.24, -0.18),
      pt(0.85 * w, wingY - 0.25), pt(1.32 * w, wingY + 0.15),
      pt(0.88 * w, 0.22), pt(0.55 * w, 0.36), pt(0.25 * w, 0.2),
      pt(0, 0.32),
      pt(-0.25 * w, 0.2), pt(-0.55 * w, 0.36), pt(-0.88 * w, 0.22),
      pt(-1.32 * w, wingY + 0.15), pt(-0.85 * w, wingY - 0.25),
      pt(-0.24, -0.18), pt(-0.14, -0.48)
    ], C.primary);
    B.dot(...pt(-0.1, -0.05), s * 0.08, C.highlight);
    B.dot(...pt(0.1, -0.05), s * 0.08, C.highlight);
    return;
  }
  if (world === 'horror') {
    // Drifting spectral ghost
    const sway = (open - 0.5) * 0.25;
    B.fill([
      pt(0, -0.9), pt(0.55, -0.68), pt(0.65, 0.15),
      pt(0.7 + sway, 0.78), pt(0.35 + sway, 0.54), pt(0.1, 0.8),
      pt(-0.18 + sway, 0.54), pt(-0.48 + sway, 0.8), pt(-0.7, 0.5),
      pt(-0.65, 0.15), pt(-0.55, -0.68)
    ], C.primary);
    B.dot(...pt(-0.18, -0.24), s * 0.12, C.bg);
    B.dot(...pt(0.18, -0.24), s * 0.12, C.bg);
    B.dot(...pt(0, 0.04), s * 0.1, C.bg);
    return;
  }
  // Butterfly
  const w = 0.3 + 0.7 * open;
  for (const dir of [-1, 1]) {
    B.fill([pt(0, 0), pt(dir * 0.9 * w, -0.65), pt(dir * 1.0 * w, -0.1), pt(dir * 0.35 * w, 0.1)], C.primary);
    B.fill([pt(0, 0.08), pt(dir * 0.68 * w, 0.15), pt(dir * 0.52 * w, 0.68), pt(0, 0.35)], C.highlight);
  }
  B.stroke([pt(0, -0.35), pt(0, 0.4)], C.text, Math.max(1, s * 0.12));
}

// ---------- Seamless Looping Ambient Effects ----------
export function drawEffects(B, world, W, H, t, T, seed, C, effects) {
  if (!effects || (!effects.primary && !effects.secondary)) return;
  const r = rng(seed * 997 + 13);
  const sec = T / 1000;
  const ph = (t % T) / T;

  const scale = Math.max(0.9, Math.min(W, H) / 900);

  if (effects.primary) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const x0 = r() * W;
      const y0 = r() * H;
      const speedY = Math.max(1, Math.round(1 + r() * 2));
      const ampX = (24 + r() * 36) * scale;
      const sz = (6 + r() * 7) * scale;
      const dir = world === 'horror' ? -1 : 1; // ghosts float up, petals/bats drift down
      const y = ((y0 + dir * ph * speedY * H) % H + H) % H;
      const x = x0 + Math.sin((ph * 2 + r()) * Math.PI * 2) * ampX;
      const rot = ph * Math.PI * 2 * (r() > 0.5 ? 1 : -1);

      if (world === 'halloween') {
        const flap = Math.abs(Math.cos((ph * 8 + i) * Math.PI * 2));
        drawVisitor(B, 'halloween', x, y, sz * 1.15, Math.sin(ph * Math.PI * 2) * 0.2, flap, C);
      } else if (world === 'horror') {
        const sway = Math.abs(Math.sin((ph * 3 + i) * Math.PI * 2));
        drawVisitor(B, 'horror', x, y, sz * 1.1, Math.sin(ph * Math.PI * 2) * 0.12, sway, C);
      } else {
        const p = xf(x, y, sz, rot);
        B.fill([p(-0.6, 0), p(0, -0.45), p(0.7, 0), p(0, 0.45)], i % 2 ? C.primary : C.highlight);
      }
    }
  }

  if (effects.secondary) {
    const count = 20;
    for (let i = 0; i < count; i++) {
      const cx = r() * W;
      const cy = r() * H;
      const rx = 20 + r() * 45;
      const ry = 15 + r() * 35;
      const fx = Math.max(1, Math.round(1 + r() * 2));
      const fy = Math.max(1, Math.round(1 + r() * 2));
      const x = cx + Math.sin((ph * fx + r()) * Math.PI * 2) * rx;
      const y = cy + Math.cos((ph * fy + r()) * Math.PI * 2) * ry;
      const glow = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin((ph * Math.max(2, Math.round(sec / 2)) + i) * Math.PI * 2));
      const col = world === 'halloween' ? C.primary : C.highlight;
      B.dot(x, y, (2.2 + (i % 3)) * scale, col, glow);
    }
  }
}
