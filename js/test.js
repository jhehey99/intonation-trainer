import { ITEMS, HEARING, PRE_SPEAK, POST_SPEAK, hearSrc } from './data.js';
import { header, footer, sentence, playBtn, h, store } from './ui.js';
import { recWidget } from './recwidget.js';

// The same page runs the pre-test and the post-test (Speak). speak.html sets window.TEST = 'post'.
const MODE = window.TEST || 'pre';
const SPEAKING = MODE === 'pre' ? PRE_SPEAK : POST_SPEAK;
header(MODE === 'pre' ? 'Pre-test' : 'Speak');
footer();
document.getElementById('nrec').textContent = String(SPEAKING.length);
document.getElementById('about').textContent = MODE === 'pre'
  ? 'It shows where you start. There is no grade, and you do not see the answers yet. After Speak, you do a test like this again.'
  : 'Now you show what you learned. No arrows, no dots and no model. The site scores each move of your voice, and your teacher checks the score.';

const Q = [...HEARING.map((id) => ({ kind: 'hear', id })), ...SPEAKING.map((id) => ({ kind: 'say', id }))];
const ans = {};
const said = {};
let i = 0;
const box = document.getElementById('q');

function progress() {
  return h('ol', { class: 'dots', 'aria-hidden': 'true' }, Q.map((_, k) => h('li', { class: k < i ? 'done' : k === i ? 'now' : '' })));
}
function nav(canNext) {
  const back = h('button', { class: 'btn line', type: 'button', disabled: i === 0, onclick: () => { i--; render(); } }, 'Back');
  const last = i === Q.length - 1;
  const next = h('button', { class: 'btn dark', type: 'button', disabled: !canNext, onclick: () => { if (last) finish(); else { i++; render(); } } }, last ? 'Finish' : 'Next question');
  return h('div', { class: 'row', style: 'justify-content: space-between; margin-top: 22px; padding-top: 22px; border-top: 2px solid #F6E7C6' }, back, next);
}
function render() {
  const q = Q[i], item = ITEMS[q.id];
  const head = h('div', { class: 'row', style: 'justify-content: space-between; align-items: center' },
    h('p', { style: 'font-weight: 600; color: var(--ink3)' }, `${MODE === 'pre' ? 'Pre-test' : 'Speak'}: question ${i + 1} of ${Q.length}`), progress());
  if (q.kind === 'hear') {
    const out = h('p', { role: 'status', class: 'muted', style: 'min-height: 26px; margin-top: 16px' }, ans[q.id] ? 'Answer saved. You can change it until you go on.' : '');
    let nextBtn;
    const choose = (m, b) => {
      ans[q.id] = m;
      [...group.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      out.textContent = 'Answer saved. You can change it until you go on.';
      nextBtn.querySelector('.btn.dark').disabled = false;
    };
    const group = h('div', { class: 'choice', role: 'group', 'aria-label': 'Your answer', style: 'margin-top: 34px' },
      h('button', { class: 'f', type: 'button', 'aria-pressed': String(ans[q.id] === 'fall'), onclick: (e) => choose('fall', e.currentTarget) }, 'Falls ↘'),
      h('button', { class: 'r', type: 'button', 'aria-pressed': String(ans[q.id] === 'rise'), onclick: (e) => choose('rise', e.currentTarget) }, 'Rises ↗'));
    nextBtn = nav(!!ans[q.id]);
    box.replaceChildren(head,
      h('h1', { style: 'font-size: 22px; font-weight: 500; color: var(--ink2); margin-top: 34px' }, 'Listen. Does the voice go down or up at the end?'),
      h('div', { style: 'display: flex; align-items: center; gap: 22px; flex-wrap: wrap; margin-top: 18px' },
        playBtn(hearSrc(MODE, q.id), 'Play the sentence', 'big'), h('p', { style: 'font-size: clamp(30px, 4vw, 48px); font-weight: 700; line-height: 1.1' }, item.text)),
      group, out, nextBtn);
  } else {
    let nextBtn;
    const w = recWidget({ item, key: `${MODE}:${q.id}`, onResult: (res) => { said[q.id] = res; nextBtn.querySelector('.btn.dark').disabled = false; } });
    nextBtn = nav(!!said[q.id]);
    box.replaceChildren(head,
      h('h1', { style: 'font-size: 22px; font-weight: 500; color: var(--ink2); margin-top: 34px' }, 'Read this sentence aloud and record it.'),
      h('div', { class: 'scrollx', style: 'margin: 22px 0 26px' }, sentence(item, { cues: false, size: '' })),
      w, nextBtn);
  }
}
function finish() {
  const hearing = HEARING.filter((id) => ans[id] === ITEMS[id].moves[0]).length;
  const items = {};
  let points = 0, max = 0;
  for (const id of SPEAKING) {
    const r = said[id];
    items[id] = { moves: r.moves, points: r.points, max: r.max, confident: r.confident };
    points += r.points; max += r.max;
  }
  store.set(MODE, { at: new Date().toISOString(), hearing, hearingMax: HEARING.length, answers: ans, items, points, max });
  if (MODE === 'post') store.set('confirm', {});
  if (MODE === 'post') { location.href = 'results.html'; return; }
  box.replaceChildren(
    h('h1', { style: 'font-size: 34px' }, 'Thank you. Your start point is saved.'),
    h('p', { class: 'muted', style: 'font-size: 19px; margin-top: 12px; max-width: 46ch' }, 'You will see your results after Speak, next to your new score. Now start the lesson.'),
    h('a', { class: 'btn primary big', href: 'lesson.html', style: 'margin-top: 26px' }, 'Start the lesson'));
}
render();
