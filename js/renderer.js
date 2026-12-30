import { at, bez, drawLeaf, drawMotif, eo, hash, jit, rng, spr } from './themes.js';

function vine(base, dir, len, amp, waves, ph, bend, n) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = base[0] + Math.sin(t * Math.PI * waves + ph) * amp * Math.sin(t * Math.PI) + bend * t * t;
    const y = base[1] + dir * len * t;
    P.push([x, y]);
  }
  return P;
}

function spiral(P, sign, rad) {
  const last = P[P.length - 1];
  const prev = P[P.length - 2];
  const a0 = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
  const out = [last];
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    const a = a0 + sign * t * Math.PI * 1.9;
    const r = rad * (1 - t * 0.65);
    out.push([last[0] + Math.cos(a) * r, last[1] + Math.sin(a) * r]);
  }
  return out;
}

function weave(r, startLayer) {
  const cuts = r() < 0.45 ? 1 : 2;
  const pts = [0];
  for (let i = 0; i < cuts; i++) pts.push(0.25 + r() * 0.5);
  pts.sort((a, b) => a - b);
  pts.push(1);
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({ a: pts[i], b: pts[i + 1], layer: (startLayer + i) % 2 });
  }
  return segs;
}

function layerAt(segs, u) {
  for (const s of segs) {
    if (u >= s.a && u <= s.b) return s.layer;
  }
  return 0;
}

function growBranch(r, E, nid, p, opts) {
  const { P, delay, dur, w, hasMotif, motifScale, world } = opts;
  const segs = weave(r, r() < 0.5 ? 0 : 1);
  const id = nid();
  E.push({ t: 'stem', id, pts: P, segs, delay, dur, w });

  // Side leaves / thorns / elemental shards
  const leafCount = world === 'halloween' ? 1 : 2;
  for (let k = 0; k < leafCount; k++) {
    if (r() < 0.72) {
      const u = 0.32 + r() * 0.45;
      const [pt, ang] = at(P, u);
      const side = r() < 0.5 ? -1 : 1;
      E.push({
        t: 'leaf',
        id: nid(),
        x: pt[0],
        y: pt[1],
        a: ang + side * (0.65 + r() * 0.4),
        L: (0.14 + r() * 0.1) * p.scale,
        bend: (r() - 0.5) * 0.8,
        delay: delay + dur * u,
        layer: layerAt(segs, u)
      });
    }
  }

  const tip = P[P.length - 1];
  const tipAng = at(P, 0.96)[1];
  if (hasMotif) {
    E.push({
      t: 'motif',
      id: nid(),
      x: tip[0],
      y: tip[1],
      R: (0.18 + r() * 0.12) * p.scale * motifScale,
      rot: tipAng + Math.PI / 2 + (r() - 0.5) * 0.5,
      delay: delay + dur * 0.78,
      layer: r() < 0.75 ? 0 : 1
    });
  } else if (r() < 0.65) {
    const cPts = spiral(P, r() < 0.5 ? -1 : 1, 0.08 + r() * 0.06);
    E.push({
      t: 'stem',
      id: nid(),
      pts: cPts,
      segs: [{ a: 0, b: 1, layer: layerAt(segs, 1) }],
      delay: delay + dur * 0.85,
      dur: 220,
      w: w * 0.85
    });
  }
}

export function generateLetterBotany(l, world, randFn) {
  const r = randFn || Math.random;
  const p = {
    scale: 0.92 + (hash(l.ws) * 0.28),
    curvy: (world === 'halloween' || world === 'horror') ? 1.35 : 1.0
  };
  let localId = 1;
  const nid = () => l.id * 100 + localId++;
  l.els = [];

  // Upward stem(s)
  const upCount = r() < 0.55 ? 2 : 1;
  for (let i = 0; i < upCount; i++) {
    const bx = (r() - 0.5) * 0.34;
    const by = -0.18 - r() * 0.45;
    const len = 0.42 + r() * 0.44;
    const amp = (0.04 + r() * 0.07) * p.curvy;
    const bend = (r() - 0.5) * 0.26;
    const P = vine([bx, by], -1, len, amp, 1.2 + r() * 0.8, r() * 6.28, bend, 14);
    growBranch(r, l.els, nid, p, {
      P,
      delay: i * 90,
      dur: 340 + r() * 140,
      w: 0.022 + r() * 0.01,
      hasMotif: i === 0 || r() < 0.65,
      motifScale: i === 0 ? 1.05 : 0.85,
      world
    });
  }

  // Optional downward tendril
  if (r() < 0.52) {
    const bx = (r() - 0.5) * 0.3;
    const P = vine([bx, 0.04], 1, 0.26 + r() * 0.24, 0.04 * p.curvy, 1.3, r() * 6.28, (r() - 0.5) * 0.18, 10);
    growBranch(r, l.els, nid, p, {
      P,
      delay: 110,
      dur: 280,
      w: 0.018,
      hasMotif: r() < 0.45,
      motifScale: 0.78,
      world
    });
  }

  // Bridge to previous letter in the same word
  if (l.prev && r() < 0.5) {
    const a = [-0.45, -0.3 - r() * 0.3];
    const d = [0.05, -0.25 - r() * 0.35];
    const b = [-0.3, -0.6 - r() * 0.25];
    const c = [-0.1, -0.15 - r() * 0.2];
    const P = bez(a, b, c, d, 12);
    l.els.push({
      t: 'stem',
      id: nid(),
      pts: P,
      segs: weave(r, 0),
      delay: 40,
      dur: 260,
      w: 0.016
    });
  }
}

export function generateWordEndBlooms(l, rel, world, randFn) {
  const r = randFn || Math.random;
  l.endEls = [];
  const count = 1 + Math.floor(r() * 2);
  for (let i = 0; i < count; i++) {
    const P = vine([0.18 + i * 0.08, -0.25 - r() * 0.25], -1, 0.32 + r() * 0.25, 0.06, 1.4, r() * 6.28, 0.16 + r() * 0.14, 10);
    growBranch(r, l.endEls, () => l.id * 100 + 80 + i * 5, { scale: 1 }, {
      P,
      delay: rel + i * 70,
      dur: 260,
      w: 0.018,
      hasMotif: true,
      motifScale: 0.9,
      world
    });
  }
}

export function renderGarden(B, now, st) {
  const { letters, S, C, world, style, boil, wither = 260, textAll, warp, rotw, perchOut, pointer } = st;
  const f = boil ? Math.floor(now / 120) : 0;
  const amp = boil ? S * 0.004 : 0;

  const wpt = (l, x, y) => {
    let wx = l.x + x * S;
    let wy = l.y + y * S;
    if (warp) [wx, wy] = warp(wx, wy, l);
    else if (pointer) {
      const dx = pointer[0] - wx;
      const dy = pointer[1] - wy;
      const dist = Math.hypot(dx, dy) || 1;
      const inf = Math.max(0, 1 - dist / (S * 3.2));
      const h = Math.max(0, (l.y - wy) / S);
      wx += (dx / dist) * inf * inf * S * 0.14 * h;
      wy += (dy / dist) * inf * inf * S * 0.05 * h;
    }
    return [wx, wy];
  };

  const drawElementsLayer = (layer) => {
    for (const l of letters) {
      if (l.ch === ' ') continue;
      const age = now - l.birth;
      if (age < 0) continue;
      const wf = l.dead ? 1 - eo((now - l.dead) / wither) : 1;
      if (wf <= 0.01) continue;

      const all = l.endEls ? [...l.els, ...l.endEls] : l.els;
      for (const e of all) {
        const ea = age - e.delay;
        if (ea <= 0) continue;
        const j = jit(e.id, f, amp);

        if (e.t === 'stem') {
          const prog = eo(ea / e.dur) * wf;
          if (prog <= 0.02) continue;
          const maxIdx = Math.max(1, Math.floor((e.pts.length - 1) * prog));
          for (const seg of e.segs) {
            if (seg.layer !== layer) continue;
            const i0 = Math.floor(seg.a * (e.pts.length - 1));
            const i1 = Math.min(maxIdx, Math.ceil(seg.b * (e.pts.length - 1)));
            if (i1 <= i0) continue;
            const pts = [];
            for (let i = i0; i <= i1; i++) {
              const [wx, wy] = wpt(l, e.pts[i][0], e.pts[i][1]);
              pts.push([wx + j[0], wy + j[1]]);
            }
            B.stroke(pts, C.secondary, Math.max(1, e.w * S * wf));
          }
        } else if (e.t === 'leaf' && e.layer === layer) {
          const sc = spr(ea / 550) * wf;
          if (sc <= 0.02) continue;
          const [wx, wy] = wpt(l, e.x, e.y);
          drawLeaf(B, wx + j[0], wy + j[1], e.a + j[2], e.L * S * sc, e.bend, world, C);
        } else if (e.t === 'motif' && e.layer === layer) {
          const open = spr(ea / 650);
          const sc = Math.max(0, open) * wf;
          if (sc <= 0.02) continue;
          const [wx, wy] = wpt(l, e.x, e.y);
          const rExtra = rotw ? rotw({ id: e.id, x: wx, y: wy }) : 0;
          if (perchOut && layer === 0) perchOut.push({ x: wx, y: wy, R: e.R * S });
          drawMotif(B, world, style, e.id, wx + j[0], wy + j[1], e.R * S * sc, e.rot + j[2] + rExtra, Math.min(1, ea / 450), C);
        }
      }
    }
  };

  // Pass 0: Behind glyphs
  drawElementsLayer(0);

  // Pass 1: Typography glyphs
  for (const l of letters) {
    if (l.ch === ' ') continue;
    const age = now - l.birth;
    if (!textAll && age < 0) continue;
    const wf = l.dead ? 1 - eo((now - l.dead) / wither) : 1;
    if (wf <= 0.02) continue;
    const sc = l.dead ? wf : Math.min(1, eo(Math.max(0, age) / 140));
    if (sc <= 0.02) continue;
    B.text(l.ch, l.x, l.y, S * (0.88 + 0.12 * sc), C.text);
  }

  // Pass 2: In front of glyphs
  drawElementsLayer(1);
}
