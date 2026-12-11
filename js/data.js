// Every sentence in the site. words: display words. focus: {wordIndex: 'rise'|'fall'}.
// by: who recorded the model ('teacher' or 'tts' placeholder). No src = no model audio.
const T = 'teacher', V = 'tts';
// Raise this number after you replace audio files, so browsers fetch the new files.
export const AUDIO_VERSION = 3;
const it = (text, words, focus, by, src) => ({ text, words, focus, by, src });

export const ITEMS = {
  L02a: it('Really.', ['Really.'], { 0: 'fall' }, T),
  L02b: it('Really?', ['Really?'], { 0: 'rise' }, T),
  L05: it('I live in London.', ['I', 'live', 'in', 'London.'], { 3: 'fall' }, T),
  L06a: it('She is a teacher.', ['She', 'is', 'a', 'teacher.'], { 3: 'fall' }, T),
  L06b: it('Where do you live?', ['Where', 'do', 'you', 'live?'], { 3: 'fall' }, T),
  L06c: it('Sit down.', ['Sit', 'down.'], { 1: 'fall' }, T),
  L07: it('Do you live in London?', ['Do', 'you', 'live', 'in', 'London?'], { 4: 'rise' }, T),
  L08a: it('Do you like coffee?', ['Do', 'you', 'like', 'coffee?'], { 3: 'rise' }, T),
  L08b: it('You are from Hanoi?', ['You', 'are', 'from', 'Hanoi?'], { 3: 'rise' }, T),
  L08c: it('Could you help me?', ['Could', 'you', 'help', 'me?'], { 2: 'rise' }, T),
  L09: it('I bought apples, oranges and bananas.', ['I', 'bought', 'apples,', 'oranges', 'and', 'bananas.'], { 2: 'rise', 3: 'rise', 5: 'fall' }, T),
  L10: it('Would you like tea or coffee?', ['Would', 'you', 'like', 'tea', 'or', 'coffee?'], { 3: 'rise', 5: 'fall' }, T),
  L11a: it("You're leaving.", ["You're", 'leaving.'], { 1: 'fall' }, T),
  L11b: it("You're leaving?", ["You're", 'leaving?'], { 1: 'rise' }, T),
  L13: it('Where is the station?', ['Where', 'is', 'the', 'station?'], { 3: 'fall' }, T),
  L15: it('Is this seat free?', ['Is', 'this', 'seat', 'free?'], { 3: 'rise' }, T),
  L17: it('Close the door.', ['Close', 'the', 'door.'], { 2: 'fall' }, T),
  L18a: it('My name is Anna.', ['My', 'name', 'is', 'Anna.'], { 3: 'fall' }, T),
  L18b: it('What time is the lesson?', ['What', 'time', 'is', 'the', 'lesson?'], { 4: 'fall' }, T),
  L18c: it('Open your books.', ['Open', 'your', 'books.'], { 2: 'fall' }, T),
  L18d: it('Why are you late?', ['Why', 'are', 'you', 'late?'], { 3: 'fall' }, T),
  L18e: it('How much is this shirt?', ['How', 'much', 'is', 'this', 'shirt?'], { 4: 'fall' }, T),
  L19a: it('Are you ready?', ['Are', 'you', 'ready?'], { 2: 'rise' }, T),
  L19c: it('Do you have a pen?', ['Do', 'you', 'have', 'a', 'pen?'], { 4: 'rise' }, T),
  L19d: it('Can I sit here?', ['Can', 'I', 'sit', 'here?'], { 2: 'rise' }, T),
  L19e: it('Could you repeat that?', ['Could', 'you', 'repeat', 'that?'], { 2: 'rise' }, T),
  L20a: it('I need a pen, a ruler and some paper.', ['I', 'need', 'a', 'pen,', 'a', 'ruler', 'and', 'some', 'paper.'], { 3: 'rise', 5: 'rise', 8: 'fall' }, T),
  L20b: it('Do you want rice or noodles?', ['Do', 'you', 'want', 'rice', 'or', 'noodles?'], { 3: 'rise', 5: 'fall' }, T),
  L20c: it("If you're tired, go to bed.", ['If', "you're", 'tired,', 'go', 'to', 'bed.'], { 2: 'rise', 5: 'fall' }, T),
  L20d: it('Is it hot or cold today?', ['Is', 'it', 'hot', 'or', 'cold', 'today?'], { 2: 'rise', 4: 'fall' }, T),
  // Speak (post-test): no model audio
  S1: it('What is your name?', ['What', 'is', 'your', 'name?'], { 3: 'fall' }),
  S2: it('Is this your bag?', ['Is', 'this', 'your', 'bag?'], { 3: 'rise' }),
  S3: it('Where is the station?', ['Where', 'is', 'the', 'station?'], { 3: 'fall' }),
  S4: it('We need eggs, milk and bread.', ['We', 'need', 'eggs,', 'milk', 'and', 'bread.'], { 2: 'rise', 3: 'rise', 5: 'fall' }),
  S5: it('Do you want pizza or pasta?', ['Do', 'you', 'want', 'pizza', 'or', 'pasta?'], { 3: 'rise', 5: 'fall' }),
};
for (const [id, x] of Object.entries(ITEMS)) {
  x.id = id;
  if (x.by && !x.src) x.src = 'audio/' + id + '.mp3?v=' + AUDIO_VERSION;
  x.moves = Object.keys(x.focus).map(Number).sort((a, b) => a - b).map((k) => x.focus[k]);
}

export const moveLabel = (m) => (m === 'rise' ? 'Rises ↗' : 'Falls ↘');
export const movesLabel = (ms) => (ms.length === 1 ? moveLabel(ms[0]) : ms.map((m) => (m === 'rise' ? 'rise' : 'fall')).join(', '));

// Pre-test and post-test share the hearing items. Speaking: 2 items before, 5 after.
export const HEARING = ['L18d', 'L19c', 'L18c', 'L19d', 'L18e'];
export const PRE_SPEAK = ['L19a', 'L18a'];
export const POST_SPEAK = ['S1', 'S2', 'S3', 'S4', 'S5'];
export const TRY = ['L06b', 'L15', 'L06c', 'L08c', 'L08b', 'L06a', 'L10', 'L09'];

export const WHY = {
  L06b: 'It starts with "where" and asks for a fact, so the voice falls.',
  L15: 'You can answer yes or no, so the voice rises.',
  L06c: 'It is a command, so the voice falls.',
  L08c: 'It is a polite request, so the voice rises.',
  L08b: 'You are checking what you think, so the voice rises.',
  L06a: 'It is a statement. The sentence is finished, so the voice falls.',
  L10: 'The first choice rises. The last choice falls.',
  L09: 'More is coming, so the voice rises. The last one is the end, so it falls.',
};

// Lesson slides, following the teacher's deck. stage: Listen | Learn | Try | Speak
export const SLIDES = [
  { stage: 'Listen', type: 'title', title: 'Intonation Trainer', sub: 'When does your voice go down ↘ and when does it go up ↗?', note: 'Warm-up: say "Really." three ways: bored and falling, surprised and rising, and flat. What changed?' },
  { stage: 'Listen', type: 'pair', title: 'Same word. Different voice.', items: ['L02a', 'L02b'], means: ['I agree', 'I am surprised'] },
  { stage: 'Listen', type: 'moves', title: 'Your voice has two moves' },
  { stage: 'Listen', type: 'cues', title: 'Four cues to follow' },
  { stage: 'Learn', type: 'single', title: 'Falling ↘', item: 'L05', why: 'The sentence is finished, so the voice falls.' },
  { stage: 'Learn', type: 'three', title: 'Three times we fall ↘', items: ['L06a', 'L06b', 'L06c'], kinds: ['Statement', 'Wh-question', 'Command'], rule: 'Facts and answers fall.' },
  { stage: 'Learn', type: 'single', title: 'Rising ↗', item: 'L07', why: 'The question is open, so the voice rises.' },
  { stage: 'Learn', type: 'three', title: 'Three times we rise ↗', items: ['L08a', 'L08b', 'L08c'], kinds: ['Yes/no question', 'Checking', 'Polite request'], rule: 'Open questions rise.' },
  { stage: 'Learn', type: 'single', title: 'Lists: rise, rise, fall', item: 'L09', why: 'More is coming, so rise. The last one is the end, so fall.' },
  { stage: 'Learn', type: 'single', title: 'Choices: rise, then fall', item: 'L10', why: 'The first choice rises. The last choice falls.' },
  { stage: 'Learn', type: 'pair', title: 'Same words. The arrow changes the meaning.', items: ['L11a', 'L11b'], means: ['Statement', 'Question'] },
  { stage: 'Try', type: 'check', title: 'Quick check 1: which way?', item: 'L13', why: 'A wh-question asks for a fact, so it falls.' },
  { stage: 'Try', type: 'check', title: 'Quick check 2: which way?', item: 'L15', why: 'A yes/no question is open, so it rises.' },
  { stage: 'Try', type: 'check', title: 'Quick check 3: which way?', item: 'L17', why: 'A command is an order, so it falls.' },
  { stage: 'Try', type: 'read', title: 'Read aloud: falling ↘', items: ['L18a', 'L18b', 'L18c', 'L18d', 'L18e'] },
  { stage: 'Try', type: 'read', title: 'Read aloud: rising ↗', items: ['L19a', 'L15', 'L19c', 'L19d', 'L19e'] },
  { stage: 'Try', type: 'read', title: 'Read aloud: both arrows', items: ['L20a', 'L20b', 'L20c', 'L20d'] },
  { stage: 'Try', type: 'practice', title: 'Practise with your own voice' },
  { stage: 'Speak', type: 'remember', title: 'Remember' },
];

// The pre-test and Speak listening items have their own teacher recordings.
export const hearSrc = (mode, id) => `audio/${mode}-${id}.mp3?v=${AUDIO_VERSION}`;
