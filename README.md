# Klavier-Trainer

A private practice app that runs in the browser. It quizzes notes, scales, chords and intervals on a digital piano connected via USB MIDI (Web MIDI API).
The user interface is in German.

The start page offers ready-made programmes: a learning path through the circle of fifths (per key: notes, scale, primary triads, inversions, all degrees, intervals, everything mixed, plus reviews) and an ear-training path in 13 levels. Under "Eigene Einstellungen" every category can be configured freely.

With the query type "Hören" (ear training) every category can also be practised by ear: the app plays the task, you play it back. Ear training is not timed; it counts right or wrong and is evaluated separately.

"Vom Blatt spielen" (sight-reading) generates a new short piece every time: 1–4 measures in 2/4, 3/4 or 4/4, for the right hand, the left hand or both. The pieces are random but follow tonal harmony: one chord per measure from functional progressions ending in a cadence, chord tones on strong beats, scale steps in between (harmonic minor for the dominant). Ten levels lead from a single note in quarters and rests to both hands with chords and sixteenths. In mode "Warten" the piece only moves on with the right keys. In mode "Durchspielen" the app counts in one measure and shows the beat as flashing lights (an audible click can be switched on in the settings; on a piano that is a USB audio device it goes over the same cable) and every key counts: the result rates notes hit and timing (0–100 % each, a constant delay is forgiven) and compares the piece with what was played in a piano roll. Your own recording and the model solution can be played back, and any piece can be repeated as often as wanted. Every piece gets a score (0–100: notes in "Warten", notes and timing half and half in "Durchspielen"); a small history on the sight-reading page shows the median score per practice day for each mode, kept apart from the other statistics. Repeated pieces are left out by default, as they are no longer read at sight. The pieces are part of the JSON backup (format version 2; version 1 backups can still be imported).

Every category can also be practised without the piano ("Antwort: Benennen"): the app shows notes, chords, intervals or a key signature (or plays them) and you name them with buttons – note names spelled to the key, chord root, kind and inversion, scale degree, interval, key. The other way round ("Töne antippen") a name is shown and you tap its notes in order: a chord from its lowest note (D major, 2nd inversion → A D F♯, also by degree), a scale, the accidentals of a key in their order, or the target of an interval. As a dictation by ear, the task is played and you tap the notes you hear ("ear:spell:…"). Named and spelled tasks have IDs of their own ("name:…", "spell:…") and are evaluated separately from played ones.

The tab "Freies Spiel" (free play) is a keyboard for trying out melodies, without tasks or rating: every key played on the piano or on the screen keyboard sounds and is shown on a grand staff with its name, spelled in a chosen key. The last 16 notes or chords stay visible and can be played back with their original timing.

Every attempt is timed and stored on the device only (IndexedDB). The statistics page ("Auswertung") shows per category how much faster or slower today and every practice day were than usual, comparing each answer with the usual time of its own task, so practising only problem cases does not make a day look slow. It also shows the change per task, the slowest and fastest tasks, error rates, problem cases and a keyboard heatmap of reaction times.

## Requirements

- Node.js 20 or newer (tested with Node 24) and npm
- Chrome or Chromium (the only browsers with Web MIDI support)

## Run locally (development)

```bash
npm install        # once: install dependencies
npm run dev        # start the dev server
```

Then open http://localhost:8080 in the browser. A piano connected via USB is detected automatically.
Without a piano, the on-screen keyboard works as a fallback input.

Web MIDI only works on `localhost` or over HTTPS. It does not work when another device opens the app via its Wi-Fi IP address.

## Preview the production build

```bash
npm run build      # typecheck + build into dist/
npm run preview    # serve dist/ on http://localhost:8080
```

Only the production build contains the service worker, so offline use and PWA installation need the build.

## Tests

```bash
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright, with a simulated MIDI piano)
npm run typecheck  # type check (vue-tsc)
```

Before the first `npm run test:e2e`, install the test browser once: `npx playwright install chromium`.
The end-to-end tests start the dev server themselves, or reuse one that is already running.

## Run on the tablet

1. `npm run build`
2. Copy the `dist` folder to the tablet, e.g. to `Documents/piano-trainer`.
3. Point a static web server (e.g. "Simple HTTP Server") at that folder, using port **8080** and, if possible, binding to `127.0.0.1` only.
4. Open `http://localhost:8080` in Chrome and install the app ("Add to Home screen").
5. Stop the server afterwards. The app keeps working offline.

**Always use the same port.** Stored data is tied to the address and port.
To update: copy the new `dist` over the old one, start the server, open the app, confirm "Jetzt aktualisieren" and stop the server again.

## Sound

With the piano connected, the app plays through the piano itself (MIDI-Out): the solution on the result page, the on-screen keyboard and the replay of your own answer. Without a piano it uses piano samples through the tablet's speaker; they are part of the build and work offline.
Keys played on the piano are never echoed. If a piano sends the app's notes back (MIDI thru), these echoes are ignored.

## Miscellaneous

- `npm run icons` regenerates the PWA icons from `public/favicon.svg`.
- JSON backup export and import are in the app under "Einstellungen → Daten".

## License

The code is licensed under the [MIT License](LICENSE). Third-party content keeps its own license, see below.

## Third-party content

- Piano samples: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (see `public/samples/LICENSE.txt`).
- Music fonts embedded by VexFlow: Bravura, Petaluma (Steinberg Media Technologies), Academico and Gonville, licensed under the [SIL Open Font License 1.1](https://openfontlicense.org).
- Libraries: Vue, Pinia, Vue Router, VexFlow, Chart.js, vue-chartjs, Workbox (MIT) and Dexie (Apache 2.0). Every build writes their license texts to `dist/licenses.md`.
- The app icon was made for this project.
