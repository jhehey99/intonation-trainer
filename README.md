# Intonation Trainer

A short online lesson on rising and falling intonation in English, for adult learners at level A2 to B1.

Path: Guide, Pre-test, Lesson (Listen, Learn, Try), Try (record and compare), Speak (post-test), Results.

- Plain HTML, CSS and JavaScript. No build step. Hosted on GitHub Pages.
- The Predict and Explain activities in Try are H5P (MultiChoice, Essay), played with h5p-standalone (MIT).
- The site records the learner in the browser and scores the pitch movement at the end of each part (`js/scorer.js`). The teacher confirms each score on the Results page.
- Results and recordings stay in the learner's browser. Nothing is sent to a server.
- Audio: `audio/` holds the teacher's recordings. Files that the teacher has not recorded yet are computer voice placeholders (see `js/data.js`, `by: 'tts'`). To replace one, add the teacher's file with the same name.
