import { FONT_STACK, INITIAL_STATE, POSTER_SIZES, PRESETS, SENTINEL, WORLDS } from './config.js';
import { exportPNG, exportPosterFrames, exportPosterVideo, exportSVG } from './export.js';
import { clearWidthCache, layoutLetters } from './layout.js';
import { buildPosterModel, drawPosterFrame } from './poster.js';
import { generateLetterBotany, generateWordEndBlooms, renderGarden } from './renderer.js';
import { createCanvasBackend, drawEffects, drawVisitor, eo } from './themes.js';

const STORAGE_KEY = 'flowerytext.v1';

class FloweryApp {
  constructor() {
    this.appEl = document.getElementById('app');
    this.cv = document.getElementById('main-canvas');
    this.ctx = this.cv.getContext('2d');
    this.pcv = document.getElementById('poster-canvas');
    this.pctx = this.pcv.getContext('2d');
    this.inp = document.getElementById('hidden-input');
    this.posterStudio = document.getElementById('poster-studio');
    this.posterStatus = document.getElementById('poster-status');

    this.state = this.loadState();
    this.letters = [];
    this.uid = 1;
    this.wrapped = false;
    this.Sd = 0;
    this.St = 0;
    this.cx = 0;
    this.cy = 0;
    this.ctx_ = 0;
    this.cty = 0;
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.t0 = performance.now();
    this.pt0 = performance.now();
    this.lt = performance.now();
    this.lastKey = 0;
    this.pointer = null;
    this.visitors = [];
    this.openMenu = null;
    this.composing = false;
    this.iv = SENTINEL;
    this.inp.value = SENTINEL;
    this.P = null;

    this.bindEvents();
    this.resize();
    if (this.state.text) this.seedLettersFromText(this.state.text);
    this.rebuildPoster();
    this.syncUI();

    if (document.fonts) {
      document.fonts.load(`700 100px ${FONT_STACK}`).then(() => {
        clearWidthCache();
        this.layout(true);
        this.rebuildPoster();
      }).catch(() => {});
    }

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  loadState() {
    const base = structuredClone(INITIAL_STATE);
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') Object.assign(base, saved);
    } catch {}
    const params = new URLSearchParams(location.search);
    if (params.get('world') && WORLDS[params.get('world')]) base.world = params.get('world');
    if (params.get('style')) base.style = params.get('style');
    if (params.get('text')) base.text = params.get('text').slice(0, 40);
    if (params.get('mode') === 'poster') base.mode = 'poster';
    if (!WORLDS[base.world]) base.world = 'flower';
    const worldCfg = WORLDS[base.world];
    if (!worldCfg.styles.some(s => s.id === base.style)) base.style = worldCfg.styles[0].id;
    return base;
  }

  saveState() {
    try {
      const { busy, ...persist } = this.state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persist));
    } catch {}
  }

  worldCfg() {
    return WORLDS[this.state.world] || WORLDS.flower;
  }

  currentPal() {
    if (this.state.paletteIdx === -1) {
      const c = this.state.customPal;
      return { name: 'Custom', bg: c[0], C: { primary: c[1], secondary: c[2], highlight: c[3], text: c[4] } };
    }
    const list = this.worldCfg().palettes;
    const p = list[this.state.paletteIdx] || list[0];
    return { name: p[0], bg: p[1], C: { primary: p[2], secondary: p[3], highlight: p[4], text: p[5] } };
  }

  seedLettersFromText(text) {
    this.letters = [];
    const now = performance.now() - 800;
    for (const ch of text) this.addChar(ch, now, true);
    this.layout(true);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', e => this.onKey(e));
    window.addEventListener('pointermove', e => { this.pointer = [e.clientX, e.clientY]; });
    document.addEventListener('pointerleave', () => { this.pointer = null; });
    window.addEventListener('pointerdown', e => {
      if (this.openMenu && !e.target.closest('[data-menu]')) {
        this.openMenu = null;
        this.syncMenus();
      }
      if (e.target === this.cv && this.state.mode === 'type') {
        this.spawnVisitor(e.clientX, e.clientY);
        this.inp.focus({ preventScroll: true });
      }
    });

    this.inp.addEventListener('compositionstart', () => { this.composing = true; });
    this.inp.addEventListener('compositionend', () => {
      this.composing = false;
      setTimeout(() => !this.composing && this.inputDiff(), 0);
    });
    this.inp.addEventListener('input', () => this.inputDiff());

    document.querySelectorAll('.world-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setWorld(btn.dataset.world));
    });
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    const menuButtons = [
      ['btn-variant', 'variant'],
      ['btn-palette', 'palette'],
      ['btn-effects', 'effects'],
      ['btn-p-variant', 'p-variant'],
      ['btn-p-palette', 'p-palette'],
      ['btn-p-effects', 'p-effects'],
      ['btn-p-size', 'p-size']
    ];
    for (const [id, name] of menuButtons) {
      document.getElementById(id).addEventListener('click', e => {
        e.stopPropagation();
        this.openMenu = this.openMenu === name ? null : name;
        this.syncMenus();
      });
    }

    document.getElementById('btn-png').addEventListener('click', () => exportPNG(this.cv, (t, c) => this.paintType(t, c)));
    document.getElementById('btn-svg').addEventListener('click', () => exportSVG({
      W: this.W,
      H: this.H,
      state: this.state,
      pal: this.currentPal(),
      renderState: this.typeRenderState()
    }));

    document.getElementById('btn-regrow').addEventListener('click', () => {
      this.state.seed = Math.floor(Math.random() * 1e6);
      this.saveState();
      this.rebuildPoster();
    });

    document.getElementById('btn-export-video').addEventListener('click', async () => {
      if (this.state.busy || !this.P) return;
      this.state.busy = true;
      this.syncUI();
      await exportPosterVideo(this.P, this.state, this.currentPal(), msg => { this.posterStatus.textContent = msg; });
      this.state.busy = false;
      this.syncUI();
    });

    document.getElementById('btn-export-zip').addEventListener('click', async () => {
      if (this.state.busy || !this.P) return;
      this.state.busy = true;
      this.syncUI();
      await exportPosterFrames(this.P, this.state, this.currentPal(), msg => { this.posterStatus.textContent = msg; });
      this.state.busy = false;
      this.syncUI();
    });
  }

  setWorld(worldId) {
    if (!WORLDS[worldId] || this.state.world === worldId) return;
    const cfg = WORLDS[worldId];
    this.state.world = worldId;
    this.state.style = cfg.styles[0].id;
    this.state.paletteIdx = 0;
    this.visitors = [];
    this.openMenu = null;
    // Regenerate active letters for the new world
    const txt = this.liveText();
    if (txt) this.seedLettersFromText(txt);
    this.saveState();
    this.rebuildPoster();
    this.syncUI();
  }

  setMode(mode) {
    if (this.state.mode === mode) return;
    if (mode === 'poster') {
      const live = this.liveText();
      if (live) this.state.text = live;
    }
    this.state.mode = mode;
    this.openMenu = null;
    this.saveState();
    if (mode === 'poster') this.rebuildPoster();
    else this.resize();
    this.syncUI();
  }

  liveText() {
    return this.letters.filter(l => !l.dead).map(l => l.ch).join('').trim();
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    if (!r.width) return;
    this.W = r.width;
    this.H = r.height;
    this.dpr = window.devicePixelRatio || 1;
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
    this.layout(true);
  }

  layout(snap = false) {
    if (!this.W) return;
    const A = this.letters.filter(l => !l.dead);
    const res = layoutLetters(this.ctx, A, this.W, this.H, this.wrapped);
    this.wrapped = res.wrapped;
    A.forEach(l => { if (l.x == null) { l.x = l.tx; l.y = l.ty; } });
    this.St = res.S;
    const last = A[A.length - 1];
    this.ctx_ = last ? last.tx + last.tw / 2 + 0.07 * res.S : this.W / 2;
    this.cty = last ? last.ty - 0.33 * res.S : this.H / 2;
    if (snap || !this.Sd) {
      this.Sd = res.S;
      this.cx = this.ctx_;
      this.cy = this.cty;
      A.forEach(l => { l.x = l.tx; l.y = l.ty; });
    }
  }

  addChar(ch, now, silent = false) {
    const A = this.letters.filter(l => !l.dead);
    const last = A[A.length - 1];
    if (ch === ' ') {
      if (last && last.ch !== ' ') {
        last.cut = now;
        generateWordEndBlooms(last, now - last.birth, this.state.world, Math.random);
      }
      this.letters.push({ ch: ' ', id: this.uid++, birth: now, els: [] });
      if (!silent) this.layout();
      return;
    }
    const same = last && last.ch !== ' ';
    const l = {
      ch,
      id: this.uid++,
      birth: now,
      ws: same ? last.ws : Math.floor(Math.random() * 1e9),
      wi: same ? last.wi + 1 : 0,
      prev: same ? last : null
    };
    generateLetterBotany(l, this.state.world, Math.random);
    this.letters.push(l);
    if (!silent) this.layout();
  }

  witherLast(now) {
    const A = this.letters.filter(l => !l.dead);
    const last = A[A.length - 1];
    if (!last) return;
    last.dead = now;
    const pv = A[A.length - 2];
    if (pv && pv.ch !== ' ') {
      pv.cut = null;
      pv.endEls = null;
    }
    this.layout();
  }

  onKey(e) {
    if (e.key === 'Escape' && this.openMenu) {
      this.openMenu = null;
      this.syncMenus();
      return;
    }
    if (e.target && e.target.tagName === 'INPUT' && e.target !== this.inp) return;
    if (e.metaKey || e.ctrlKey || e.altKey) {
      if (this.state.mode === 'type' && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) {
          exportSVG({ W: this.W, H: this.H, state: this.state, pal: this.currentPal(), renderState: this.typeRenderState() });
        } else {
          exportPNG(this.cv, (t, c) => this.paintType(t, c));
        }
      }
      return;
    }
    if (e.target && e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;

    this._kd = true;
    setTimeout(() => { this._kd = false; }, 0);
    this.lastKey = performance.now();

    if (this.state.mode === 'poster') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        this.state.text = (this.state.text || '').slice(0, -1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.state.text = '';
      } else if (e.key.length === 1 && (this.state.text || '').length < 40) {
        e.preventDefault();
        this.state.text = (this.state.text || '') + e.key;
      } else return;
      this.saveState();
      this.rebuildPoster();
      return;
    }

    const now = performance.now();
    if (e.key === 'Backspace') {
      e.preventDefault();
      this.witherLast(now);
      this.state.text = this.liveText();
      this.saveState();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.letters = [];
      this.state.text = '';
      this.layout();
      this.saveState();
    } else if (e.key.length === 1) {
      e.preventDefault();
      this.addChar(e.key, now);
      this.state.text = this.liveText();
      this.saveState();
    }
  }

  inputDiff() {
    if (this._kd) {
      this.iv = this.composing ? this.inp.value : SENTINEL;
      if (!this.composing) this.inp.value = SENTINEL;
      return;
    }
    const old = this.iv ?? SENTINEL;
    const cur = this.inp.value;
    let p = 0;
    while (p < old.length && p < cur.length && old[p] === cur[p]) p++;
    let dels = old.length - p;
    if (p === 0 && old[0] === SENTINEL && old.length > 1) dels -= 1;
    const now = performance.now();
    this.lastKey = now;

    if (this.state.mode === 'poster') {
      let t = this.state.text || '';
      if (dels > 0) t = t.slice(0, Math.max(0, t.length - dels));
      for (const ch of cur.slice(p)) {
        if (ch === SENTINEL) continue;
        if (ch.charCodeAt(0) === 10) t = '';
        else if (t.length < 40) t += ch;
      }
      this.state.text = t;
      this.saveState();
      this.rebuildPoster();
    } else {
      for (let i = 0; i < dels; i++) this.witherLast(now);
      for (const ch of cur.slice(p)) {
        if (ch === SENTINEL) continue;
        if (ch.charCodeAt(0) === 10) {
          this.letters = [];
          this.layout();
        } else {
          this.addChar(ch, now);
        }
      }
      this.state.text = this.liveText();
      this.saveState();
    }

    if (this.composing) this.iv = cur;
    else { this.inp.value = SENTINEL; this.iv = SENTINEL; }
  }

  spawnVisitor(x, y) {
    if (this.visitors.length >= 6) this.visitors.shift();
    this.visitors.push({
      x,
      y,
      tx: x + (Math.random() - 0.5) * 140,
      ty: y - 40 - Math.random() * 100,
      birth: performance.now(),
      phase: Math.random() * 6.28
    });
  }

  rebuildPoster() {
    this.P = buildPosterModel(this.pctx, this.state);
    this.pt0 = performance.now();
    this.pcv.width = this.P.W;
    this.pcv.height = this.P.H;
    this.pcv.style.aspectRatio = `${this.P.W} / ${this.P.H}`;
  }

  typeRenderState() {
    const pal = this.currentPal();
    return {
      letters: this.letters,
      S: this.Sd,
      C: { ...pal.C, bg: pal.bg },
      world: this.state.world,
      style: this.state.style,
      boil: true,
      wither: 260,
      pointer: this.pointer
    };
  }

  paintType(now, showCaret = true) {
    const g = this.ctx;
    const pal = this.currentPal();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = pal.bg;
    g.fillRect(0, 0, this.W, this.H);

    const B = createCanvasBackend(g);
    const st = this.typeRenderState();
    renderGarden(B, now, st);

    // Draw click-spawned visitors (Butterflies / Bats / Wisps)
    for (const v of this.visitors) {
      const t = (now - v.birth) / 1000;
      const vx = v.x + (v.tx - v.x) * Math.min(1, t * 0.8) + Math.sin(t * 3 + v.phase) * 18;
      const vy = v.y + (v.ty - v.y) * Math.min(1, t * 0.8) + Math.cos(t * 4 + v.phase) * 14;
      const open = Math.abs(Math.cos(t * 9 + v.phase));
      const vSize = Math.max(12, this.Sd * (this.state.world === 'halloween' ? 0.11 : 0.09));
      drawVisitor(B, this.state.world, vx, vy, vSize, Math.sin(t * 3) * 0.25, open, st.C);
    }

    drawEffects(B, this.state.world, this.W, this.H, now, 6000, this.state.seed, st.C, this.state.effects);

    if (showCaret) {
      if (!this.letters.length) {
        const label = 'try typing';
        g.font = `700 100px ${FONT_STACK}`;
        const uw = g.measureText(label).width / 100 || 5;
        const ps = Math.min(this.H * 0.14, (this.W * 0.72) / uw);
        g.save();
        g.globalAlpha = 0.35;
        g.font = `700 ${ps}px ${FONT_STACK}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = st.C.text;
        g.fillText(label, this.W / 2, this.H / 2);
        g.restore();
      } else {
        const on = now - this.lastKey < 500 || Math.floor(now / 530) % 2 === 0;
        const hf = eo((now - this.t0) / 600);
        if (on && hf > 0) {
          const h = 0.8 * this.Sd * hf;
          const w = Math.max(2, this.Sd * 0.03);
          B.rect(this.cx - w / 2, this.cy - h / 2, w, h, st.C.text);
        }
      }
    }
  }

  loop(now) {
    const dt = Math.min(64, now - this.lt);
    this.lt = now;

    if (this.state.mode === 'poster') {
      if (!this.state.busy && this.P) {
        drawPosterFrame(this.pctx, this.P, now - this.pt0, this.state, this.currentPal());
      }
      requestAnimationFrame(this.loop);
      return;
    }

    const k = 1 - Math.exp(-dt / 80);
    this.Sd += (this.St - this.Sd) * k;
    this.cx += (this.ctx_ - this.cx) * k;
    this.cy += (this.cty - this.cy) * k;
    for (const l of this.letters) {
      if (!l.dead && l.tx != null) {
        l.x += (l.tx - l.x) * k;
        l.y += (l.ty - l.y) * k;
      }
    }
    this.letters = this.letters.filter(l => !(l.dead && now - l.dead > 300));
    this.paintType(now, true);
    requestAnimationFrame(this.loop);
  }

  syncUI() {
    const pal = this.currentPal();
    const cfg = this.worldCfg();
    this.appEl.dataset.mode = this.state.mode;
    this.appEl.style.backgroundColor = pal.bg;
    this.posterStudio.hidden = this.state.mode !== 'poster';

    document.querySelectorAll('.world-btn').forEach(b => b.classList.toggle('active', b.dataset.world === this.state.world));
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === this.state.mode));

    const styleObj = cfg.styles.find(s => s.id === this.state.style) || cfg.styles[0];
    document.getElementById('lbl-variant').textContent = styleObj.label;
    document.getElementById('lbl-p-variant').textContent = styleObj.label;
    document.getElementById('lbl-palette').textContent = pal.name;
    document.getElementById('swatch-palette').style.background = pal.C.primary;
    document.getElementById('swatch-p-palette').style.background = pal.C.primary;
    document.getElementById('lbl-p-size').textContent = this.state.posterSize;

    const efCount = (this.state.effects.primary ? 1 : 0) + (this.state.effects.secondary ? 1 : 0);
    const efLabel = efCount ? `Effects (${efCount})` : 'Effects';
    document.getElementById('btn-effects').textContent = efLabel;
    document.getElementById('btn-p-effects').textContent = efLabel;

    document.getElementById('btn-export-video').disabled = this.state.busy;
    document.getElementById('btn-export-zip').disabled = this.state.busy;

    this.renderPresets();
    this.renderPopovers();
    this.syncMenus();
  }

  renderPresets() {
    const grid = document.getElementById('preset-grid');
    grid.innerHTML = '';
    for (const p of PRESETS) {
      const btn = document.createElement('button');
      btn.className = 'preset-btn' + (this.state.preset === p.id ? ' active' : '');
      btn.textContent = p.label;
      btn.title = p.sub;
      btn.addEventListener('click', () => {
        this.state.preset = p.id;
        this.saveState();
        this.rebuildPoster();
        this.syncUI();
      });
      grid.appendChild(btn);
    }
  }

  renderPopovers() {
    const cfg = this.worldCfg();

    const fillStylePop = id => {
      const el = document.getElementById(id);
      el.innerHTML = `<div class="popover-title">${cfg.label} Style</div><div class="pop-grid"></div>`;
      const grid = el.querySelector('.pop-grid');
      for (const s of cfg.styles) {
        const b = document.createElement('button');
        b.className = 'pop-item' + (this.state.style === s.id ? ' active' : '');
        b.textContent = s.label;
        b.addEventListener('click', e => {
          e.stopPropagation();
          this.state.style = s.id;
          this.openMenu = null;
          this.saveState();
          this.rebuildPoster();
          this.syncUI();
        });
        grid.appendChild(b);
      }
    };
    fillStylePop('pop-variant');
    fillStylePop('pop-p-variant');

    const fillPalettePop = id => {
      const el = document.getElementById(id);
      el.innerHTML = `<div class="popover-title">${cfg.label} Palettes</div><div class="pop-grid"></div><div class="custom-row"></div>`;
      const grid = el.querySelector('.pop-grid');
      cfg.palettes.forEach((p, idx) => {
        const b = document.createElement('button');
        b.className = 'pop-item' + (this.state.paletteIdx === idx ? ' active' : '');
        b.innerHTML = `<span class="pop-swatch"><span>${p[0]}</span></span><span class="pop-dots"><span style="background:${p[1]}"></span><span style="background:${p[2]}"></span><span style="background:${p[3]}"></span></span>`;
        b.addEventListener('click', e => {
          e.stopPropagation();
          this.state.paletteIdx = idx;
          this.saveState();
          this.syncUI();
        });
        grid.appendChild(b);
      });
      const crow = el.querySelector('.custom-row');
      ['Bg', 'Main', 'Stem', 'Glow', 'Text'].forEach((lbl, idx) => {
        const label = document.createElement('label');
        label.className = 'color-chip';
        label.innerHTML = `<input type="color" value="${this.state.customPal[idx]}"><span>${lbl}</span>`;
        label.querySelector('input').addEventListener('input', e => {
          this.state.customPal[idx] = e.target.value;
          this.state.paletteIdx = -1;
          this.saveState();
          this.syncUI();
        });
        crow.appendChild(label);
      });
    };
    fillPalettePop('pop-palette');
    fillPalettePop('pop-p-palette');

    const fillEffectsPop = id => {
      const el = document.getElementById(id);
      el.innerHTML = `<div class="popover-title">Ambient Effects</div><div class="pop-grid"></div>`;
      const grid = el.querySelector('.pop-grid');
      for (const ef of cfg.effects) {
        const on = !!this.state.effects[ef.id];
        const b = document.createElement('button');
        b.className = 'pop-item' + (on ? ' active' : '');
        b.innerHTML = `<span>${ef.label}</span><span>${on ? 'On' : 'Off'}</span>`;
        b.addEventListener('click', e => {
          e.stopPropagation();
          this.state.effects[ef.id] = !this.state.effects[ef.id];
          this.saveState();
          this.syncUI();
        });
        grid.appendChild(b);
      }
    };
    fillEffectsPop('pop-effects');
    fillEffectsPop('pop-p-effects');

    const sizeEl = document.getElementById('pop-p-size');
    sizeEl.innerHTML = `<div class="popover-title">Poster Size</div><div class="pop-grid"></div>`;
    const sgrid = sizeEl.querySelector('.pop-grid');
    for (const sz of POSTER_SIZES) {
      const b = document.createElement('button');
      b.className = 'pop-item' + (this.state.posterSize === sz.id ? ' active' : '');
      b.textContent = sz.label;
      b.addEventListener('click', e => {
        e.stopPropagation();
        this.state.posterSize = sz.id;
        this.openMenu = null;
        this.saveState();
        this.rebuildPoster();
        this.syncUI();
      });
      sgrid.appendChild(b);
    }
  }

  syncMenus() {
    const map = {
      variant: ['btn-variant', 'pop-variant'],
      palette: ['btn-palette', 'pop-palette'],
      effects: ['btn-effects', 'pop-effects'],
      'p-variant': ['btn-p-variant', 'pop-p-variant'],
      'p-palette': ['btn-p-palette', 'pop-p-palette'],
      'p-effects': ['btn-p-effects', 'pop-p-effects'],
      'p-size': ['btn-p-size', 'pop-p-size']
    };
    for (const [key, [btnId, popId]] of Object.entries(map)) {
      const open = this.openMenu === key;
      document.getElementById(btnId).setAttribute('aria-expanded', String(open));
      document.getElementById(popId).hidden = !open;
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new FloweryApp();
});
