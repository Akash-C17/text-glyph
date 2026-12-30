import { FONT_STACK } from './config.js';
import { drawPosterFrame } from './poster.js';
import { renderGarden } from './renderer.js';
import { drawEffects, smoothPath } from './themes.js';

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function exportPNG(canvas, paintFn) {
  paintFn(performance.now(), false);
  canvas.toBlob(b => b && downloadBlob(b, 'flowerytext.png'));
}

export function exportSVG({ W, H, state, pal, renderState }) {
  const parts = [];
  const n = v => Math.round(v * 100) / 100;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const pb = () => ({
    d: '',
    moveTo(x, y) { this.d += `M${n(x)} ${n(y)}`; },
    lineTo(x, y) { this.d += `L${n(x)} ${n(y)}`; },
    quadraticCurveTo(a, b, x, y) { this.d += `Q${n(a)} ${n(b)} ${n(x)} ${n(y)}`; },
    closePath() { this.d += 'Z'; }
  });

  const B = {
    fill: (p, col) => {
      const b = pb();
      smoothPath(b, p, true);
      parts.push(`<path d="${b.d}" fill="${col}"/>`);
    },
    stroke: (p, col, w) => {
      const b = pb();
      smoothPath(b, p, false);
      parts.push(`<path d="${b.d}" fill="none" stroke="${col}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    },
    rect: () => {},
    text: (ch, x, y, S, col) => {
      parts.push(`<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-family="${esc(FONT_STACK)}" font-weight="700" font-size="${n(S)}" fill="${col}">${esc(ch)}</text>`);
    },
    dot: (x, y, r, col, alpha = 1) => {
      const a = alpha < 1 ? ` fill-opacity="${n(alpha)}"` : '';
      parts.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${col}"${a}/>`);
    }
  };

  const now = performance.now();
  renderGarden(B, now, renderState);
  drawEffects(B, state.world, W, H, now, 6000, state.seed, { ...pal.C, bg: pal.bg }, state.effects);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}" height="${n(H)}" viewBox="0 0 ${n(W)} ${n(H)}"><rect width="100%" height="100%" fill="${pal.bg}"/>${parts.join('')}</svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `flowerytext-${state.world}.svg`);
}

function posterFilename(state) {
  const sz = state.posterSize && state.posterSize !== '1:1' ? '-' + state.posterSize.replace(':', 'x') : '';
  const slug = (state.text || 'loop').trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 24) || 'loop';
  return `flowerytext-${state.world}-${slug}-${state.preset}${sz}`;
}

export async function exportPosterVideo(P, state, pal, onStatus) {
  const vmime = typeof MediaRecorder !== 'undefined'
    ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m))
    : null;
  if (!vmime) {
    onStatus('Video export not supported in this browser — use PNG Frames.');
    return;
  }

  const c = document.createElement('canvas');
  c.width = P.W || 1080;
  c.height = P.H || 1080;
  const g = c.getContext('2d');
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: vmime, videoBitsPerSecond: 14e6 });
  const chunks = [];
  rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
  const done = new Promise(r => { rec.onstop = r; });

  onStatus('Recording loop…');
  drawPosterFrame(g, P, 0, state, pal);
  rec.start();

  const N = Math.round((P.T / 1000) * 30);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    drawPosterFrame(g, P, (i * 1000) / 30, state, pal);
    if (track.requestFrame) track.requestFrame();
    if (i % 15 === 0) onStatus(`Recording ${Math.round((i / N) * 100)}%`);
    await wait(Math.max(0, t0 + ((i + 1) * 1000) / 30 - performance.now()));
  }

  rec.stop();
  await done;
  const ext = vmime.includes('mp4') ? 'mp4' : 'webm';
  downloadBlob(new Blob(chunks, { type: vmime.split(';')[0] }), `${posterFilename(state)}.${ext}`);
  onStatus(`Saved ${ext.toUpperCase()} · ${N} frames`);
}

let crcTable = null;
function crc32(data) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZip(files) {
  const enc = new TextEncoder();
  const parts = [];
  const cen = [];
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name);
    const cr = crc32(f.data);
    const sz = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(12, 33, true);
    h.setUint32(14, cr, true);
    h.setUint32(18, sz, true);
    h.setUint32(22, sz, true);
    h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, f.data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(14, 33, true);
    c.setUint32(16, cr, true);
    c.setUint32(20, sz, true);
    c.setUint32(24, sz, true);
    c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true);
    cen.push(c.buffer, nm);
    off += 30 + nm.length + sz;
  }
  const cs = cen.reduce((s, b) => s + b.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true);
  e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
}

export async function exportPosterFrames(P, state, pal, onStatus) {
  const c = document.createElement('canvas');
  c.width = P.W || 1080;
  c.height = P.H || 1080;
  const g = c.getContext('2d');
  const N = Math.round((P.T / 1000) * 30);
  const files = [];
  onStatus('Rendering frames…');
  for (let i = 0; i < N; i++) {
    drawPosterFrame(g, P, (i * 1000) / 30, state, pal);
    const b = await new Promise(r => c.toBlob(r, 'image/png'));
    files.push({ name: `frame_${String(i + 1).padStart(4, '0')}.png`, data: new Uint8Array(await b.arrayBuffer()) });
    if (i % 10 === 0) onStatus(`Rendering ${Math.round((i / N) * 100)}%`);
  }
  downloadBlob(buildZip(files), `${posterFilename(state)}-frames.zip`);
  onStatus(`Saved ${N} PNG frames · 30 fps`);
}
