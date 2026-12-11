// Shared helpers: header, sentence with pitch cues, audio, recorder, storage.
import { TIMES } from './timing.js';
const NS = 'http://www.w3.org/2000/svg';

export const ICON = {
  speaker: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
  play: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  stop: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  mic: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  logo: '<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#B8520E"/><path d="M12 28 L27 13 M18 13 H27 V22" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}

const PAGES = [['guide.html', 'Guide'], ['pretest.html', 'Pre-test'], ['lesson.html', 'Lesson'], ['try.html', 'Try'], ['speak.html', 'Speak'], ['results.html', 'Results']];
export function header(active) {
  const top = document.getElementById('top');
  top.className = 'wrap top';
  top.innerHTML = `<a class="brand" href="index.html">${ICON.logo}Intonation Trainer</a>
  <nav class="nav" aria-label="Lesson path">${PAGES.map(([href, name]) => `<a href="${href}"${name === active ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>`;
}

// ---------- sentence with the four cues ----------
export function describe(item) {
  return item.moves.length === 1
    ? `The voice ${item.moves[0] === 'rise' ? 'rises' : 'falls'} at the end.`
    : `The voice moves: ${item.moves.map((m) => (m === 'rise' ? 'up' : 'down')).join(', ')}.`;
}

export function sentence(item, opts = {}) {
  const cues = opts.cues !== false;
  const el = h('div', { class: 'sent ' + (opts.size || '') + (cues ? '' : ' plain') });
  const words = h('div', { class: 'words' });
  item.words.forEach((w, i) => words.append(h('span', { class: 'w' + (cues && item.focus[i] ? ' f' : '') }, w)));
  if (!cues) { el.style.paddingTop = '0'; el.append(words); return el; }
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'line');
  svg.setAttribute('aria-hidden', 'true');
  el.append(svg, words, h('span', { class: 'sr' }, describe(item)));
  const draw = () => drawLine(el, svg, words, item, opts.animate);
  requestAnimationFrame(draw);
  new ResizeObserver(() => draw()).observe(el);
  el.redraw = (anim) => drawLine(el, svg, words, item, anim);
  el.follow = (audio) => follow(el, words, item, audio);
  return el;
}

// Word times for this recording; without them, split the voice by word length.
function wordTimes(item, duration) {
  const t = TIMES[item.id];
  if (t && t.length === item.words.length) return t.map(([a, b]) => [Math.min(a, b - 0.05), b]);
  const a = 0.2, b = Math.max(a + 0.3, (duration || 1.5) - 0.3);
  const len = item.words.map((w) => w.length + 1), sum = len.reduce((x, y) => x + y, 0);
  let c = a;
  return len.map((l) => { const s = c; c += ((b - a) * l) / sum; return [s, c]; });
}

// Draw the line in step with the voice and highlight the word being spoken.
function follow(el, words, item, audio) {
  cancelAnimationFrame(el._raf);
  const spans = [...words.children];
  const finish = () => { el._reveal = null; if (el._rect) el._rect.setAttribute('width', 99999); spans.forEach((w) => w.classList.remove('now')); };
  const step = () => {
    const P = el._pos;
    if (!P) return finish();
    const T = wordTimes(item, audio.duration);
    const K = [[0, el._x0]];
    T.forEach(([a, b], i) => { K.push([a, P[i].l]); K.push([b, P[i].r]); });
    K.push([T[T.length - 1][1] + 0.3, el._xEnd]);
    const t = audio.currentTime;
    let x = K[K.length - 1][1];
    for (let i = 1; i < K.length; i++) {
      if (t <= K[i][0]) { const [t0, x0] = K[i - 1], [t1, x1] = K[i]; x = x0 + (x1 - x0) * Math.max(0, Math.min(1, (t - t0) / ((t1 - t0) || 1))); break; }
    }
    el._reveal = x;
    if (el._rect) el._rect.setAttribute('width', x);
    spans.forEach((w, i) => w.classList.toggle('now', t >= T[i][0] && t < T[i][1]));
    if (audio.paused || audio.ended) return finish();
    el._raf = requestAnimationFrame(step);
  };
  el._reveal = el._x0 || 0;
  if (el._rect) el._rect.setAttribute('width', el._reveal);
  if (!audio.paused && audio.currentTime > 0) el._raf = requestAnimationFrame(step);
  else audio.addEventListener('playing', () => { el._raf = requestAnimationFrame(step); }, { once: true });
  audio.addEventListener('ended', finish, { once: true });
}

let markerSeq = 0;
function drawLine(el, svg, words, item, animate) {
  const box = el.getBoundingClientRect();
  if (!box.width) return;
  const H = svg.getBoundingClientRect().height || 80;
  const spans = [...words.children];
  const pos = spans.map((s) => { const r = s.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, c: (r.left + r.right) / 2 - box.left }; });
  const base = H * 0.66, high = H * 0.2, low = H * 0.96, top = H * 0.04;
  const fIdx = Object.keys(item.focus).map(Number).sort((a, b) => a - b);
  const last = fIdx[fIdx.length - 1];
  const lastMove = item.focus[last];
  const pts = [[pos[0].l - 8, base]];
  const quick = [], red = [];
  for (let i = 0; i <= last; i++) {
    const m = item.focus[i], p = pos[i];
    if (!m) { pts.push([p.c, base]); quick.push([p.c, base]); continue; }
    if (m === 'fall') {
      pts.push([p.c, high]); red.push([p.c, high]);
      if (i !== last) pts.push([p.r + 6, base + H * 0.12]);
    } else {
      pts.push([p.c, base]); red.push([p.c, base]);
      if (i !== last) pts.push([p.r + 4, high + H * 0.1]);
    }
  }
  const endY = lastMove === 'fall' ? low : top;
  const fromY = lastMove === 'fall' ? high : base;
  const n = spans.length - 1;
  for (let j = last + 1; j <= n; j++) pts.push([pos[j].c, fromY + (endY - fromY) * ((j - last) / (n - last + 1))]);
  pts.push([Math.min(pos[n].r + 26, box.width - 12), endY]);
  const id = 'ah' + (++markerSeq);
  el._pos = pos;
  el._x0 = pts[0][0] - 6;
  el._xEnd = pts[pts.length - 1][0] + 18;
  const w = el._reveal == null ? 99999 : el._reveal;
  svg.innerHTML = `<defs><marker id="${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#5AA4DD"/></marker>
  <clipPath id="c${id}"><rect x="-40" y="-40" width="${w}" height="${H + 80}"/></clipPath></defs>
  <g clip-path="url(#c${id})"><polyline class="${animate ? 'draw' : ''}" points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#5AA4DD" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#${id})"/>
  ${quick.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#FFD84D" stroke="#fff" stroke-width="2.5"/>`).join('')}
  ${red.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="#FFD7D4"/><circle cx="${x}" cy="${y}" r="8.5" fill="#F23A3A" stroke="#fff" stroke-width="2.5"/>`).join('')}</g>`;
  el._rect = svg.querySelector('clipPath rect');
}

// Inline marks for read-aloud lines: "My name is ●ANNA ↘."
export function marked(item) {
  const span = h('span', {});
  item.words.forEach((w, i) => {
    if (i) span.append(' ');
    const m = item.focus[i];
    if (!m) { span.append(w); return; }
    const core = w.replace(/[.,?!]+$/, ''), tail = w.slice(core.length);
    span.append(h('span', { class: 'mk' }, core), h('span', { class: 'ar ' + m, 'aria-label': m === 'rise' ? 'rises' : 'falls' }, m === 'rise' ? '↗' : '↘'), tail);
  });
  return span;
}

// ---------- audio ----------
// One Audio element per file, loaded as soon as a play button appears, so play starts at once.
const cache = new Map();
export function preload(src) {
  if (!src || src.startsWith('blob:')) return null;
  let a = cache.get(src);
  if (!a) { a = new Audio(); a.preload = 'auto'; a.src = src; a.load(); cache.set(src, a); }
  return a;
}
let snd = null, sndBtn = null;
export function play(src, btn, onend) {
  if (snd) { snd.pause(); if (sndBtn) sndBtn.classList.remove('playing'); }
  snd = preload(src) || new Audio(src);
  snd.currentTime = 0;
  sndBtn = btn || null;
  if (btn) btn.classList.add('playing');
  snd.onended = () => { if (btn) btn.classList.remove('playing'); if (onend) onend(); };
  return snd.play().catch(() => { if (btn) btn.classList.remove('playing'); });
}
export function playBtn(src, label, cls = '', onplay) {
  preload(src);
  const b = h('button', { class: 'icon-btn ' + cls, type: 'button', 'aria-label': label, html: ICON.speaker });
  b.addEventListener('click', () => { play(src, b); if (onplay) onplay(preload(src)); });
  return b;
}

// ---------- recorder ----------
export class Recorder {
  async start(maxMs = 10000) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const type = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    this.mr = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
    this.chunks = [];
    this.mr.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.mr.start();
    this.timer = setTimeout(() => this.onauto && this.onauto(), maxMs);
  }
  stop() {
    clearTimeout(this.timer);
    return new Promise((res) => {
      this.mr.onstop = () => {
        this.stream.getTracks().forEach((t) => t.stop());
        res(new Blob(this.chunks, { type: this.mr.mimeType || 'audio/webm' }));
      };
      this.mr.stop();
    });
  }
}

export async function decode(blobOrUrl) {
  const buf = typeof blobOrUrl === 'string' ? await (await fetch(blobOrUrl)).arrayBuffer() : await blobOrUrl.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const audio = await new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej));
  const samples = new Float32Array(audio.getChannelData(0));
  const sampleRate = audio.sampleRate;
  ctx.close();
  return { samples, sampleRate };
}

// Draw a pitch track (from the scorer) as a small line.
export function trackSvg(track, color, label) {
  const W = 400, H = 44;
  if (!track || track.length < 2) return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}: no voice found"><text x="8" y="28" font-size="14" fill="#8A6A50">No voice found</text></svg>`;
  const t0 = track[0].t, t1 = track[track.length - 1].t || t0 + 1;
  const sts = track.map((p) => p.st);
  const lo = Math.min(-6, ...sts), hi = Math.max(6, ...sts);
  const pts = track.map((p) => `${(((p.t - t0) / (t1 - t0)) * (W - 8) + 4).toFixed(1)},${(H - 4 - ((p.st - lo) / (hi - lo)) * (H - 8)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${label}"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

// ---------- storage ----------
export const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('it:' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('it:' + k, JSON.stringify(v)); },
};
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('intonation-trainer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('rec');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveRec(key, blob) {
  const db = await idb();
  await new Promise((res, rej) => { const tx = db.transaction('rec', 'readwrite'); tx.objectStore('rec').put(blob, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}
export async function loadRec(key) {
  const db = await idb();
  return new Promise((res) => { const q = db.transaction('rec').objectStore('rec').get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
}

export function footer() {
  const f = document.getElementById('foot');
  if (f) { f.className = 'wrap foot'; f.textContent = 'Intonation Trainer. Level A2 to B1. Model voices: your teacher.'; }
}
