// A record / replay / redo control that scores each take with the pitch scorer.
import { h, ICON, Recorder, decode, play, saveRec } from './ui.js';
import { score } from './scorer.js';

export function feedbackText(res) {
  if (!res.track || res.track.length < 5) return { cls: 'no', text: 'We could not hear a voice. Move closer to the microphone and record again.' };
  if (res.moves.length === 1) {
    const m = res.moves[0];
    const d = Math.abs(m.deltaSt).toFixed(1);
    const went = m.detected === 'flat' ? 'stayed almost flat' : `went ${m.detected === 'rise' ? 'up' : 'down'} ${d} semitones`;
    const want = m.expected === 'rise' ? 'Rises ↗' : 'Falls ↘';
    if (m.points === 2) return { cls: 'ok', text: `Your voice ${went} at the end. ${want}, like the model.` };
    if (m.points === 1) return { cls: 'mid', text: `Your voice ${went} at the end. Right way, but make the move bigger.` };
    return { cls: 'no', text: `Your voice ${went} at the end. This sentence ${m.expected === 'rise' ? 'rises ↗' : 'falls ↘'}. Listen again and try once more.` };
  }
  const parts = res.moves.map((m) => `${m.expected === 'rise' ? 'rise' : 'fall'} ${m.points === 2 ? '✓' : m.points === 1 ? '(small)' : '✗'}`).join(', ');
  const all = res.points === res.max;
  return { cls: all ? 'ok' : res.points ? 'mid' : 'no', text: `Moves: ${parts}.` };
}

// opts: { item, key, label, onResult(res) }
export function recWidget(opts) {
  const rec = new Recorder();
  let blob = null, url = null, busy = false;
  const main = h('button', { class: 'btn rec', type: 'button' });
  const mine = h('button', { class: 'btn line', type: 'button', hidden: true, html: ICON.play + 'Play yours' });
  const status = h('p', { class: 'small muted', role: 'status', style: 'min-height: 24px' });
  const setIdle = () => { main.className = 'btn rec'; main.innerHTML = ICON.mic + (blob ? 'Record again' : 'Record'); busy = false; };
  setIdle();
  mine.addEventListener('click', () => url && play(url, null));
  main.addEventListener('click', async () => {
    if (busy === 'rec') { await finish(); return; }
    if (busy) return;
    try {
      await rec.start(12000);
    } catch (e) {
      status.textContent = 'The browser blocked the microphone. Allow it in the address bar, then try again.';
      return;
    }
    busy = 'rec';
    rec.onauto = () => finish();
    main.className = 'btn dark';
    main.innerHTML = '<span class="recdot" aria-hidden="true"></span>Stop';
    status.textContent = 'Recording. Read the sentence, then press Stop.';
  });
  async function finish() {
    if (busy !== 'rec') return;
    busy = 'work';
    main.disabled = true;
    status.textContent = 'Checking your voice…';
    blob = await rec.stop();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    mine.hidden = false;
    let res;
    try {
      const { samples, sampleRate } = await decode(blob);
      res = score(samples, sampleRate, opts.item.moves);
    } catch (e) {
      res = { moves: opts.item.moves.map((m) => ({ expected: m, detected: 'flat', deltaSt: 0, points: 0 })), points: 0, max: opts.item.moves.length * 2, confident: false, track: [] };
    }
    if (opts.key) { try { await saveRec(opts.key, blob); } catch (e) { /* storage full: keep going */ } }
    main.disabled = false;
    setIdle();
    status.textContent = 'Saved. You can play it or record again.';
    opts.onResult && opts.onResult(res, blob);
  }
  return h('div', { style: 'display: flex; flex-direction: column; gap: 10px' },
    h('div', { style: 'display: flex; flex-wrap: wrap; gap: 10px; align-items: center' }, main, mine), status);
}
