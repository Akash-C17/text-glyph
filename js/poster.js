import { FONT_STACK, POSTER_SIZES, PRESETS } from './config.js';
import { layoutLetters } from './layout.js';
import { generateLetterBotany, generateWordEndBlooms, renderGarden } from './renderer.js';
import { createCanvasBackend, drawEffects, rng } from './themes.js';

export function buildPosterModel(ctx, state) {
  const preset = PRESETS.find(p => p.id === state.preset) || PRESETS[0];
  const sz = POSTER_SIZES.find(s => s.id === state.posterSize) || POSTER_SIZES[0];
  const PW = sz.w;
  const PH = sz.h;
  const text = (state.text || '').slice(0, 40);

  if (!text.trim()) {
    return { letters: [], S: Math.min(PW, PH) * 0.14, T: preset.T, preset: preset.id, W: PW, H: PH, empty: true };
  }

  const r = rng(state.seed * 7919 + 1);
  const L = [];
  let prev = null;
  let uid = 1;

  for (const ch of text) {
    if (ch === ' ') {
      const sp = { ch: ' ', id: 9000 + uid++, els: [] };
      L.push(sp);
      prev = sp;
      continue;
    }
    const same = prev && prev.ch !== ' ';
    const l = {
      ch,
      id: 9000 + uid++,
      ws: same ? prev.ws : Math.floor(r() * 1e9),
      wi: same ? prev.wi + 1 : 0,
      prev: same ? prev : null
    };
    generateLetterBotany(l, state.world, r);
    L.push(l);
    prev = l;
  }

  const n = L.length;
  const step = preset.id === 'grow' ? Math.min(110, 3000 / n) : preset.id === 'typed' ? Math.min(85, 3600 / n) : 0;
  const off = preset.id === 'grow' ? 200 : preset.id === 'typed' ? 300 : 0;
  L.forEach((l, i) => { l.b = off + i * step; });

  if (preset.id === 'scatter') {
    const sr = rng(state.seed * 31 + 5);
    L.forEach(l => { l.b = 150 + sr() * 2400; });
  }

  const wd = Math.min(60, 900 / n);
  L.forEach((l, i) => {
    l.d = preset.id === 'scatter' ? 4700 + i * 8 : 4200 + (n - 1 - i) * wd;
    const nx = L[i + 1];
    l.cutRel = null;
    if (preset.id !== 'scatter' && l.ch !== ' ' && nx && nx.ch === ' ') {
      l.cutRel = Math.max(30, nx.b - l.b);
      generateWordEndBlooms(l, l.cutRel, state.world, r);
    }
  });

  const res = layoutLetters(ctx, L, PW, PH, false);
  const S = res.S;

  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const addP = (l, x, y, rad) => {
    const X = l.tx + x * S;
    const Y = l.ty + y * S;
    const R = (rad || 0) * S;
    x0 = Math.min(x0, X - R);
    x1 = Math.max(x1, X + R);
    y0 = Math.min(y0, Y - R);
    y1 = Math.max(y1, Y + R);
  };

  for (const l of L) {
    if (l.ch === ' ') continue;
    addP(l, -l.tw / S / 2, -0.75);
    addP(l, l.tw / S / 2, 0.1);
    for (const e of [...l.els, ...(l.endEls || [])]) {
      if (e.t === 'stem') e.pts.forEach(q => addP(l, q[0], q[1], 0.02));
      else if (e.t === 'leaf') addP(l, e.x, e.y, e.L);
      else addP(l, e.x, e.y, e.R * 1.15);
    }
  }

  let tx0 = 1e9, tx1 = -1e9, ty0 = 1e9, ty1 = -1e9;
  for (const l of L) {
    if (l.ch !== ' ') {
      tx0 = Math.min(tx0, l.tx - l.tw / 2);
      tx1 = Math.max(tx1, l.tx + l.tw / 2);
      ty0 = Math.min(ty0, l.ty - 0.72 * S);
      ty1 = Math.max(ty1, l.ty);
    }
  }

  const halfX = PW * 0.44;
  const halfY = PH * 0.44;
  const bcx = (tx0 + tx1) / 2;
  const bcy = (ty0 + ty1) / 2;
  const k = Math.min(1.25, halfX / Math.max(1, bcx - x0, x1 - bcx), halfY / Math.max(1, bcy - y0, y1 - bcy));

  L.forEach(l => {
    l.tx = PW / 2 + (l.tx - bcx) * k;
    l.ty = PH / 2 + (l.ty - bcy) * k;
    l.tw *= k;
    l.x = l.tx;
    l.y = l.ty;
  });

  return { letters: L, S: S * k, T: preset.T, preset: preset.id, W: PW, H: PH, empty: false };
}

export function drawPosterFrame(g, P, t, state, pal) {
  if (!P) return;
  const PW = P.W || 1080;
  const PH = P.H || 1080;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = pal.bg;
  g.fillRect(0, 0, PW, PH);

  const B = createCanvasBackend(g);
  const C = { ...pal.C, bg: pal.bg };

  if (P.empty) {
    const label = 'try typing';
    g.font = `700 100px ${FONT_STACK}`;
    const unitW = g.measureText(label).width / 100 || 5;
    const ps = Math.min(PH * 0.14, (PW * 0.72) / unitW);
    g.save();
    g.globalAlpha = 0.35;
    g.font = `700 ${ps}px ${FONT_STACK}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = C.text;
    g.fillText(label, PW / 2, PH / 2);
    g.restore();
    drawEffects(B, state.world, PW, PH, t, P.T, state.seed, C, state.effects);
    return;
  }

  const tt = ((t % P.T) + P.T) % P.T;
  const L = P.letters;
  const st = {
    letters: L,
    S: P.S,
    C,
    world: state.world,
    style: state.style,
    boil: true,
    wither: 600,
    textAll: true
  };

  L.forEach(l => { l.x = l.tx; l.y = l.ty; l.dead = null; });
  const setBirth = base => L.forEach(l => {
    l.birth = base + l.b;
    l.cut = l.cutRel != null ? l.birth + l.cutRel : null;
  });

  let lightPos = null;
  if (P.preset === 'breathe') {
    setBirth(-1e5);
    const ph = (tt / P.T) * Math.PI * 2;
    const S = P.S;
    st.warp = (x, y, l) => {
      const h = Math.max(0, (l.y - y) / S);
      return [
        x + Math.sin(ph + l.x * 0.004 + h * 1.1) * S * 0.03 * h,
        y + Math.cos(ph + x * 0.003) * S * 0.008 * h
      ];
    };
    st.rotw = e => Math.sin(ph + e.id * 0.7) * 0.12;
  } else if (P.preset === 'grow' || P.preset === 'scatter') {
    setBirth(0);
    L.forEach(l => { if (tt >= l.d) l.dead = l.d; });
  } else if (P.preset === 'wind') {
    setBirth(-1e5);
    const S = P.S;
    const front = -0.35 + (tt / P.T) * 1.9;
    st.warp = (x, y, l) => {
      const hh = Math.max(0, (l.y - y) / S);
      const d = l.x / PW - front;
      const gWave = d < 0 ? Math.exp(d * 2.2) * Math.cos(-d * 9) : Math.exp(-d * d * 30);
      const idle = Math.sin((tt / 1000) * 1.6 + l.x * 0.01) * 0.012;
      return [
        x + (gWave * 0.13 + idle) * S * (hh * hh * 0.6 + hh * 0.4),
        y + Math.abs(gWave) * 0.02 * S * hh
      ];
    };
    st.rotw = e => {
      const d = e.x / PW - front;
      return (d < 0 ? Math.exp(d * 2.2) * Math.cos(-d * 9) : Math.exp(-d * d * 30)) * 0.35;
    };
  } else if (P.preset === 'reach') {
    setBirth(-1e5);
    const S = P.S;
    const ph = (tt / P.T) * Math.PI * 2;
    const lx = PW / 2 + Math.sin(ph) * (PW * 0.4);
    const ly = PH / 2 + Math.sin(ph * 2) * (PH * 0.24);
    lightPos = [lx, ly];
    st.warp = (x, y, l) => {
      const dx = lx - l.x;
      const dy = ly - (l.y - S * 0.6);
      const d = Math.hypot(dx, dy) || 1;
      const w = Math.max(0, 1 - d / 560);
      const s = w * w * (3 - 2 * w);
      const hh = Math.min(2.5, Math.max(0, (l.y - y) / S));
      return [x + (dx / d) * s * S * 0.12 * hh, y + (dy / d) * s * S * 0.06 * hh];
    };
    st.rotw = e => Math.sin(Math.atan2(ly - e.y, lx - e.x)) * 0.15;
  } else {
    // typed
    if (tt >= 4400) return;
    setBirth(0);
    st.letters = L.filter(l => tt >= l.birth);
    st.textAll = false;
  }

  renderGarden(B, tt, st);
  drawEffects(B, state.world, PW, PH, tt, P.T, state.seed, C, state.effects);

  if (lightPos) {
    B.dot(lightPos[0], lightPos[1], P.S * 0.09, C.highlight, 0.9);
  }

  if (P.preset === 'typed') {
    const born = st.letters;
    const last = born[born.length - 1];
    const S = P.S;
    if (Math.floor(tt / 400) % 2 === 0 || (last && tt - last.birth < 300)) {
      const cx = last ? last.tx + last.tw / 2 + 0.07 * S : PW / 2;
      const cy = last ? last.ty - 0.33 * S : PH / 2;
      const w = Math.max(2, S * 0.03);
      B.rect(cx - w / 2, cy - 0.4 * S, w, 0.8 * S, C.text);
    }
  }
}
