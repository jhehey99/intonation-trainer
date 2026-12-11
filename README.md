# Intonation Trainer

A short online lesson on rising and falling intonation in English, for adult learners at level A2 to B1.

Path: Guide, Pre-test, Lesson (Listen, Learn, Try), Try (record and compare), Speak (post-test), Results.

- Plain HTML, CSS and JavaScript. No build step. Hosted on GitHub Pages.
- The Predict and Explain activities in Try are H5P (MultiChoice, Essay), played with h5p-standalone (MIT).
- The site records the learner in the browser and scores the pitch movement at the end of each part (`js/scorer.js`). The teacher confirms each score on the Results page.
- Results and recordings stay in the learner's browser. Nothing is sent to a server.
- Audio: `audio/` holds the teacher's recordings. Files that the teacher has not recorded yet are computer voice placeholders (see `js/data.js`, `by: 'tts'`). To replace one, add the teacher's file with the same name.

## Adding or replacing a recording

1. Put the teacher's raw file in a folder, named as in the recording list (for example `L18a.mp3`).
2. Run `python tools/clean_audio.py <raw-folder> audio` (needs Python with librosa and soundfile, and ffmpeg). It removes hum, trims the silence before and after the voice, drops clicks, and evens the volume.
3. Raise `AUDIO_VERSION` in `js/data.js`, and change `by` for that sentence from `'tts'` to `'teacher'`.
