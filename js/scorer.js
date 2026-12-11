// Intonation scorer: pitch track (YIN) + rise/fall per expected move.
// Plain ES module, no dependencies. Works in the browser and in Node.

const HOP_S = 0.01;        // 10 ms hop
const WIN_S = 0.04;        // 40 ms window
const FMIN = 70;
const FMAX = 500;
const YIN_THRESHOLD = 0.15; // first dip under this is the period
const APERIODIC_MAX = 0.3;  // frames above this are unvoiced
const GATE_DB = -20;        // drop frames quieter than p95 RMS - 20 dB (silence, hum)
const TAIL_GATE_DB = -32;   // a voice tail may go down to p95 RMS - 32 dB
const TAIL_APERIODIC_MAX = 0.45; // a creaky tail is less periodic
const TAIL_STEP_ST = 2;     // tail pitch must move smoothly, <= 2 st per 10 ms
const TAIL_MAX = 40;        // extend at most 400 ms
const SPIKE_ST = 7;         // drop frames this far from the local median
const MIN_RUN = 3;          // a voiced run needs >= 3 frames (30 ms)
const BRIDGE = 2;           // join runs split by <= 2 unvoiced frames
const OCTAVE_LO = 9;        // a run this far (st) from the median is suspect
const OCTAVE_HI = 15;       // up to here it is an octave error and is shifted; beyond, dropped
const MIN_MOVE_FRAMES = 5;  // a part needs >= 5 voiced frames to measure a move
const FLAT_ST = 0.5;        // |delta| below this = flat
const STRONG_ST = 2;        // |delta| at or above this = 2 points

function median(a) {
  if (!a.length) return NaN;
  const s = Float64Array.from(a).sort();
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function percentile(a, p) {
  const s = Float64Array.from(a).sort();
  if (!s.length) return 0;
  return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))];
}

// YIN on one frame. Returns { hz, aperiodicity }.
function yin(x, start, sr, tauMin, tauMax, integ, d) {
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < integ; i++) {
      const v = x[start + i] - x[start + i + tau];
      sum += v * v;
    }
    d[tau] = sum;
  }
  // cumulative mean normalised difference
  d[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += d[tau];
    d[tau] = run > 0 ? (d[tau] * tau) / run : 1;
  }
  let best = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (d[tau] < YIN_THRESHOLD) {
      while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) {
    let m = Infinity;
    for (let tau = tauMin; tau <= tauMax; tau++) if (d[tau] < m) { m = d[tau]; best = tau; }
  }
  // parabolic interpolation
  let t = best;
  if (best > tauMin && best < tauMax) {
    const a = d[best - 1], b = d[best], c = d[best + 1];
    const den = a + c - 2 * b;
    if (den !== 0) t = best + (a - c) / (2 * den);
  }
  return { hz: sr / t, aperiodicity: d[best] };
}

export function analyse(samples, sampleRate) {
  const sr = sampleRate;
  const hop = Math.round(HOP_S * sr);
  const win = Math.round(WIN_S * sr);
  const tauMin = Math.floor(sr / FMAX);
  const tauMax = Math.ceil(sr / FMIN);
  const integ = Math.max(win - tauMax, Math.round(0.02 * sr));
  const need = integ + tauMax + 1;
  const d = new Float64Array(tauMax + 2);

  // 1. RMS per frame and the energy gate
  const nFrames = Math.max(0, Math.floor((samples.length - need) / hop) + 1);
  const rms = new Float64Array(nFrames);
  for (let f = 0; f < nFrames; f++) {
    const s = f * hop;
    let e = 0;
    for (let i = 0; i < win && s + i < samples.length; i++) e += samples[s + i] * samples[s + i];
    rms[f] = Math.sqrt(e / win);
  }
  const gate = percentile(rms, 95) * Math.pow(10, GATE_DB / 20);

  // 2. YIN on frames that pass the gate
  const raw = new Array(nFrames).fill(null);
  for (let f = 0; f < nFrames; f++) {
    if (rms[f] < gate || rms[f] === 0) continue;
    const r = yin(samples, f * hop, sr, tauMin, tauMax, integ, d);
    if (r.aperiodicity <= APERIODIC_MAX && r.hz >= FMIN && r.hz <= FMAX) raw[f] = r.hz;
  }

  // 2b. Keep quiet tails. A fall often ends soft and creaky, so its last frames
  //     miss the strict gate above. Extend each voiced stretch forward while the
  //     frame is still somewhat loud, still periodic, and the pitch moves smoothly
  //     (no jump over 2 st per frame). Without this, a fall on a short last word
  //     can look like the small step up onto that word.
  const softGate = percentile(rms, 95) * Math.pow(10, TAIL_GATE_DB / 20);
  for (let f = 1; f < nFrames; f++) {
    if (raw[f] !== null || raw[f - 1] === null) continue;
    let prev = raw[f - 1];
    for (let g = f; g < nFrames && g < f + TAIL_MAX; g++) {
      if (raw[g] !== null || rms[g] < softGate || rms[g] === 0) break;
      const r = yin(samples, g * hop, sr, tauMin, tauMax, integ, d);
      if (r.aperiodicity > TAIL_APERIODIC_MAX || r.hz < FMIN || r.hz > FMAX) break;
      if (Math.abs(12 * Math.log2(r.hz / prev)) > TAIL_STEP_ST) break;
      raw[g] = r.hz;
      prev = r.hz;
    }
  }

  // 3. Runs of voiced frames (bridge tiny gaps), drop very short runs
  let runs = [];
  let cur = null, gap = 0;
  for (let f = 0; f < nFrames; f++) {
    if (raw[f] !== null) {
      if (cur && gap <= BRIDGE) cur.end = f; else { if (cur) runs.push(cur); cur = { start: f, end: f }; }
      gap = 0;
    } else if (cur) gap++;
  }
  if (cur) runs.push(cur);
  runs = runs.filter((r) => r.end - r.start + 1 >= MIN_RUN);

  // 4. Clean: median filter in semitones, drop spikes / octave jumps
  const inRun = new Uint8Array(nFrames);
  runs.forEach((r) => { for (let f = r.start; f <= r.end; f++) inRun[f] = 1; });
  const st0 = raw.map((hz, f) => (hz !== null && inRun[f] ? 12 * Math.log2(hz) : null));
  const clean = new Array(nFrames).fill(null);
  for (let f = 0; f < nFrames; f++) {
    if (st0[f] === null) continue;
    const nb = [];
    for (let k = f - 3; k <= f + 3; k++) if (k >= 0 && k < nFrames && st0[k] !== null) nb.push(st0[k]);
    const m = median(nb);
    if (Math.abs(st0[f] - m) > SPIKE_ST) continue;
    const nb5 = [];
    for (let k = f - 2; k <= f + 2; k++) if (k >= 0 && k < nFrames && st0[k] !== null) nb5.push(st0[k]);
    clean[f] = median(nb5);
  }

  // 5. Octave fix per run: a run ~12 st away from the utterance median is an
  //    octave error of the tracker; shift it back. Runs further off are dropped.
  const segs = [];
  let sg = null;
  for (let f = 0; f < nFrames; f++) {
    if (clean[f] === null) continue;
    if (sg && f - sg.end <= BRIDGE + 1) sg.end = f; else { if (sg) segs.push(sg); sg = { start: f, end: f }; }
  }
  if (sg) segs.push(sg);
  const gmed = median(clean.filter((v) => v !== null));
  segs.forEach((s) => {
    const vals = [];
    for (let f = s.start; f <= s.end; f++) if (clean[f] !== null) vals.push(clean[f]);
    const diff = median(vals) - gmed;
    if (Math.abs(diff) < OCTAVE_LO) return;
    const shift = Math.abs(diff) <= OCTAVE_HI ? -12 * Math.sign(diff) : null;
    for (let f = s.start; f <= s.end; f++) if (clean[f] !== null) clean[f] = shift === null ? null : clean[f] + shift;
  });

  // 6. Rebuild runs after cleaning, semitones re speaker median
  const all = clean.filter((v) => v !== null);
  const ref = median(all);
  const track = [];
  for (let f = 0; f < nFrames; f++) {
    if (clean[f] === null) continue;
    track.push({ t: +(f * HOP_S).toFixed(2), f, hz: Math.pow(2, clean[f] / 12), st: clean[f] - ref });
  }
  const voicedRuns = [];
  let r0 = null;
  for (let i = 0; i < track.length; i++) {
    const fr = track[i].f;
    if (r0 && fr - r0.endF <= BRIDGE + 1) { r0.endF = fr; r0.endI = i; }
    else { if (r0) voicedRuns.push(r0); r0 = { startF: fr, endF: fr, startI: i, endI: i }; }
  }
  if (r0) voicedRuns.push(r0);

  return {
    track: track.map(({ t, hz, st }) => ({ t, hz: +hz.toFixed(1), st: +st.toFixed(2) })),
    voicedRuns: voicedRuns.map((r) => ({ start: +(r.startF * HOP_S).toFixed(2), end: +(r.endF * HOP_S).toFixed(2), startI: r.startI, endI: r.endI })),
  };
}

// The move at the end of one part. The end level (median of the last 15%)
// is compared with the low (p10) and high (p90) of the part before it.
// A rise also needs the end above the part's median, a fall below it.
function moveOf(sts) {
  const n = sts.length;
  if (n < MIN_MOVE_FRAMES) return { detected: 'flat', deltaSt: 0, ok: false };
  const endN = Math.max(3, Math.round(n * 0.15));
  const end = median(sts.slice(n - endN));
  const body = sts.slice(0, Math.max(2, n - endN));
  const lo = percentile(body, 10), hi = percentile(body, 90), med = median(sts);
  const rise = end > med ? end - lo : 0;
  const fall = end < med ? hi - end : 0;
  let delta = rise >= fall ? rise : -fall;
  if (Math.abs(delta) < FLAT_ST) delta = 0;
  const detected = delta > 0 ? 'rise' : delta < 0 ? 'fall' : 'flat';
  return { detected, deltaSt: +delta.toFixed(1), ok: true };
}

// The move inside the last word (last voiced run): end minus start.
// In English the main move sits on the stressed last word: a high fall can
// step UP onto the word and then fall inside it ("Open your BOOKS"). The
// sentence-level measure above sees only the step up, so when the two disagree
// and the word itself moves clearly, the word decides.
const NUCLEUS_MIN_FRAMES = 8;
const NUCLEUS_ST = 0.8;
function nucleusDelta(st, run) {
  if (!run) return null;
  const raw = st.slice(run.startI, run.endI + 1);
  const mid = median(raw);
  const seg = raw.filter((v) => Math.abs(v - mid) <= 6); // drop octave errors (about 12 st off)
  if (seg.length < NUCLEUS_MIN_FRAMES) return null;
  return median(seg.slice(-3)) - median(seg.slice(0, 3));
}
function resolve(m, r) {
  if (r === null || !m.ok || Math.abs(r) < NUCLEUS_ST) return m;
  if (Math.sign(r) === Math.sign(m.deltaSt)) return m;
  return { detected: r > 0 ? 'rise' : 'fall', deltaSt: +r.toFixed(1), ok: true };
}

function pointsFor(expected, detected, delta) {
  if (detected !== expected) return 0;
  return Math.abs(delta) >= STRONG_ST ? 2 : 1;
}

function toMove(expected, m) {
  return { expected, detected: m.detected, deltaSt: m.deltaSt, points: pointsFor(expected, m.detected, m.deltaSt) };
}

export function score(samples, sampleRate, expected) {
  const { track, voicedRuns } = analyse(samples, sampleRate);
  const n = expected.length;
  const st = track.map((p) => p.st);
  let confident = track.length >= 15;
  let moves;
  const lastRun = voicedRuns[voicedRuns.length - 1];
  const rLast = nucleusDelta(st, lastRun);

  if (n === 1) {
    const m = resolve(moveOf(st), rLast);
    if (!m.ok) confident = false;
    moves = [toMove(expected[0], m)];
  } else {
    // Lists and choices. Each voiced run (a word or phrase between pauses) has
    // its own end move. Pick n-1 runs, in time order and before the last run,
    // that best match the earlier expected moves (dynamic programming). The
    // final move is measured on everything after the last picked run.
    // Without word timing this search is lenient (it can find a matching
    // wobble in a wrong reading), so a list/choice score is never confident:
    // the teacher must check it.
    confident = false;
    const runs = voicedRuns.map((r) => ({ ...r, m: moveOf(st.slice(r.startI, r.endI + 1)) }));
    const cand = runs.slice(0, -1);
    const k = n - 1;
    if (cand.length < k) {
      moves = [];
      for (let i = 0; i < n; i++) {
        const s = Math.round((i * st.length) / n), e = Math.round(((i + 1) * st.length) / n);
        moves.push(toMove(expected[i], moveOf(st.slice(s, e))));
      }
    } else {
      const val = (ci, j) => {
        const p = pointsFor(expected[j], cand[ci].m.detected, cand[ci].m.deltaSt);
        return p * 100 + (p > 0 ? Math.min(99, Math.abs(cand[ci].m.deltaSt) * 5) : 0);
      };
      const NEG = -1e9;
      const best = Array.from({ length: cand.length + 1 }, () => new Array(k + 1).fill(NEG));
      const pick = Array.from({ length: cand.length + 1 }, () => new Array(k + 1).fill(false));
      for (let i = 0; i <= cand.length; i++) best[i][0] = 0;
      for (let i = 1; i <= cand.length; i++) {
        for (let j = 1; j <= Math.min(i, k); j++) {
          const skip = best[i - 1][j];
          const take = best[i - 1][j - 1] + val(i - 1, j - 1);
          if (take >= skip) { best[i][j] = take; pick[i][j] = true; } else best[i][j] = skip;
        }
      }
      const chosen = [];
      for (let i = cand.length, j = k; j > 0; i--) {
        if (pick[i][j]) { chosen.unshift(i - 1); j--; }
      }
      moves = chosen.map((ci, j) => toMove(expected[j], cand[ci].m));
      const tailStart = cand[chosen[chosen.length - 1]].endI + 1;
      moves.push(toMove(expected[n - 1], resolve(moveOf(st.slice(tailStart)), rLast)));
    }
  }
  return { moves, points: moves.reduce((a, m) => a + m.points, 0), max: 2 * n, confident, track };
}
