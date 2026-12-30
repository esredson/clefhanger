# Clefhanger

A small Android app for music training, built like flashcards: quick rounds, a speed-based
level, history, and weak cards that come back more often.

Three looks, picked at the top of the screen. Each has its own colours, type, notation style,
instrument and level names:

| Look | Notation | Sound | Levels |
|---|---|---|---|
| Classical | engraved (Bravura) | piano | Pupil to Maestro |
| Rock | engraved, heavy lines | overdriven guitar | Roadie to Rock legend |
| Jazz | handwritten (Petaluma) | vibraphone | Newcomer to Jazz giant |

## Note reading

Choose a clef (treble, bass, alto, tenor), then an exercise:

- **Name the note**: a note appears on the staff, tap its letter (A to G).
- **Place the note**: a letter and octave appear (C4 is middle C), tap its line or space.
  Hold and slide to adjust before letting go.

Notes can stay on the staff or go up to two ledger lines above and below.

## Levels

Correct answers per minute. Sessions under 30 seconds count as 30 seconds.
*Place the note* needs 20% less, because aiming takes longer.

| pp | p | mp | mf | f | ff |
|---|---|---|---|---|---|
| 0+ | 8+ | 14+ | 20+ | 28+ | 36+ |

Each combination of exercise, clef and range has its own history and chart.
Notes you have never answered come first, in random order, so you see all of them before any repeats.
A missed note returns after three others, and weak notes from earlier sessions are slipped in every few cards.
Once every note has been seen, Leitner boxes take over and weak notes come up more often (see `Deck` in `core.js`).

## Code

The screens are plain HTML, CSS and JavaScript in `app/src/main/assets`, with no libraries.
`MainActivity.java` shows them in a WebView and stores the data. The app works offline and
asks for no permissions. To see it while editing, open `assets/index.html` in a browser.

| File | What it does |
|---|---|
| `js/core.js` | storage, flashcard deck, score and levels |
| `js/music.js` | clefs, ranges, positions to notes |
| `js/staff.js`, `js/chart.js` | drawing |
| `js/themes.js`, `css/themes.css` | the three looks |
| `js/app.js` | home, results, navigation |
| `js/features/` | one file per exercise |

### Adding a feature

Create `js/features/my-feature.js`, load it in `index.html` before `app.js`, and register it:

```js
CH.features.push({
  id: 'intervals', title: 'Intervals', blurb: 'One line for the home screen',
  setup() { /* returns the options screen; CH.app.go('practice', id) starts */ },
  practice() { /* returns { view, start, stop, cleanup }; stop calls CH.app.finish(id, session) */ },
  trackName(track) { /* name in the history */ }, factor(track) { return 1; },
});
```

A session is `{ track: 'intervals/...', at, correct, wrong, ms }`. Home, history, levels and results
then work without changes.

## Build

- **GitHub**: every push to `main` runs `.github/workflows/build.yml`, which publishes `Clefhanger.apk` under Releases.
- **Ubuntu, no Android Studio**: `tools/build_apk.sh`.
- **Android Studio**: open the folder and press Run.

All of them sign with `app/debug.keystore`, so a new build installs over the old one and keeps
your history. It is a public debug key: fine for personal use, not for the Play Store.

`tools/test_app.py` plays full sessions in a browser and checks every answer.

## Licences

Bravura and Petaluma (Steinberg), Bodoni Moda, EB Garamond, Anton, Barlow and Jost are under the
SIL Open Font License. Texts are in `licenses/`.
