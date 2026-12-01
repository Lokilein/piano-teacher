<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref } from 'vue'
import { HANDS, LEVELS, NOTE_RANGES, RHYTHM_LEVELS, TEXTURES, type Level, matchingLevel } from '@/exercises'
import { TIME_SIGNATURES, timeSignatureId } from '@/theory'
import ChoiceChips from '../components/ChoiceChips.vue'
import MultiChips from '../components/MultiChips.vue'
import PianoKeyboard from '../components/PianoKeyboard.vue'
import PieceDisplay from '../components/PieceDisplay.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { pieceMarks } from '../notation/pieceMarks'
import { formatSeconds } from '../format'
import { HANDS_LABELS, RANGE_LABELS, RHYTHM_LABELS, TEXTURE_LABELS } from '../sightReadingText'
import { useMidiStore } from '../stores/midi'
import { useSettingsStore } from '../stores/settings'
import { type SightReadingSettings, useSightReadingStore } from '../stores/sightReading'

const store = useSightReadingStore()
const midi = useMidiStore()
const { settings: appSettings } = useSettingsStore()
const settings = ref<SightReadingSettings | null>(null)

onMounted(async () => {
  settings.value = await store.loadSettings()
})
onBeforeUnmount(() => store.stop())

const level = computed(() => (settings.value ? matchingLevel(settings.value) : null))
function chooseLevel(chosen: Level) {
  if (settings.value) settings.value = { ...settings.value, ...structuredClone(chosen.settings) }
}

const options = {
  measures: [1, 2, 3, 4].map((n) => ({ value: n, label: String(n) })),
  times: TIME_SIGNATURES.map((t) => ({ value: timeSignatureId(t), label: timeSignatureId(t) })),
  hands: HANDS.map((h) => ({ value: h, label: HANDS_LABELS[h] })),
  rhythm: RHYTHM_LEVELS.map((r) => ({ value: r, label: RHYTHM_LABELS[r] })),
  range: NOTE_RANGES.map((r) => ({ value: r, label: RANGE_LABELS[r] })),
  texture: TEXTURES.map((t) => ({ value: t, label: TEXTURE_LABELS[t] })),
  accidentals: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: n === 0 ? 'keine' : String(n) })),
  modes: [
    { value: 'major' as const, label: 'Dur' },
    { value: 'minor' as const, label: 'Moll' },
  ],
}

const snapshot = computed(() => store.snapshot)
const marks = computed(() => (snapshot.value ? pieceMarks(snapshot.value) : {}))
const result = computed(() => snapshot.value?.result ?? null)

function start() {
  if (settings.value) void store.start(settings.value)
}

/** Hands on the computer keyboard: Enter or space continue on the result page. */
function onKeydown(event: KeyboardEvent) {
  if (snapshot.value?.phase !== 'result' || (event.key !== 'Enter' && event.key !== ' ')) return
  event.preventDefault()
  store.next()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="sight-reading">
    <div v-if="!snapshot && settings" class="setup">
      <div class="setup-filters">
        <RouterLink to="/" class="back">‹ Übersicht</RouterLink>
        <h2>Vom Blatt spielen</h2>
        <p class="intro">
          Jedes Mal ein neues, kurzes Stück – zufällig, aber nach den Regeln der Harmonielehre. Im Modus „Warten“ geht
          es erst mit der richtigen Taste weiter.
        </p>

        <h3>Stufe</h3>
        <ol class="levels">
          <li v-for="l in LEVELS" :key="l.number">
            <button type="button" :class="{ active: level?.number === l.number }" @click="chooseLevel(l)">
              <span class="number">{{ l.number }}</span> {{ l.title }}
            </button>
          </li>
        </ol>
        <p v-if="!level" class="own">Eigene Einstellung</p>

        <div class="rows">
          <label>Takte</label>
          <SegmentedControl v-model="settings.measures" :options="options.measures" aria-label="Takte" />
          <label>Taktart</label>
          <MultiChips v-model="settings.timeSignatures" :options="options.times" aria-label="Taktart" />
          <label>Hände</label>
          <SegmentedControl v-model="settings.hands" :options="options.hands" aria-label="Hände" />
          <label>Rhythmus</label>
          <ChoiceChips v-model="settings.rhythm" :options="options.rhythm" aria-label="Rhythmus" />
          <label>Tonraum</label>
          <ChoiceChips v-model="settings.range" :options="options.range" aria-label="Tonraum" />
          <label>Satz</label>
          <ChoiceChips v-model="settings.texture" :options="options.texture" aria-label="Satz" />
          <label>Vorzeichen</label>
          <MultiChips v-model="settings.accidentals" :options="options.accidentals" aria-label="Vorzeichen" />
          <label>Tongeschlecht</label>
          <MultiChips v-model="settings.modes" :options="options.modes" aria-label="Tongeschlecht" />
          <label for="bpm">Tempo der Musterlösung</label>
          <span class="tempo"><input id="bpm" v-model.number="settings.bpm" type="range" min="40" max="160" step="5" /> {{ settings.bpm }} Viertel/min</span>
        </div>
      </div>
      <div class="setup-start">
        <button class="start-button" @click="start">Start</button>
      </div>
    </div>

    <template v-else-if="snapshot">
      <div class="toolbar">
        <span class="stat">Stück: <strong>{{ snapshot.pieceNumber }}</strong></span>
        <span class="stat">Fehler: <strong>{{ snapshot.errors }}</strong></span>
        <span v-if="snapshot.phase === 'reading'" class="hint">Los geht's mit der ersten Taste.</span>
        <span class="spacer" />
        <button @click="store.repeat()">Nochmal</button>
        <button @click="store.next()">Neues Stück</button>
        <button class="danger" @click="store.stop()">Beenden</button>
      </div>

      <div class="stage" :class="{ done: snapshot.phase === 'result' }">
        <PieceDisplay :piece="snapshot.piece" :marks="marks" />
      </div>

      <div v-if="result" class="result">
        <div class="scores">
          <div class="score"><span class="value">{{ result.noteAccuracy }} %</span><span class="label">Töne getroffen</span></div>
          <div class="score"><span class="value">{{ result.errors }}</span><span class="label">falsche Tasten</span></div>
          <div class="score"><span class="value">{{ formatSeconds(result.timeMs) }}</span><span class="label">Zeit</span></div>
        </div>
        <p class="legend">Grün: auf Anhieb getroffen · Rot: erst nach einer falschen Taste</p>
        <div class="listen">
          <button v-if="store.playing" @click="store.stopSound()">■ Stopp</button>
          <template v-else>
            <button v-if="result.hasOwnAnswer" @click="store.play('answer')">▶ Meine Aufnahme</button>
            <button @click="store.play('solution')">▶ Musterlösung</button>
          </template>
        </div>
        <div class="continue">
          <button class="primary large" @click="store.next()">Weiter</button>
          <span class="hint">oder beliebige Taste am Piano</span>
        </div>
      </div>

      <PianoKeyboard
        v-if="appSettings.showKeyboard"
        class="keys"
        :pressed="midi.held"
        :interactive="true"
        @press="midi.pressVirtual"
        @release="midi.releaseVirtual"
      />
    </template>
  </div>
</template>

<style scoped>
.sight-reading {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  height: 100%;
}
.setup {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(340px, 640px) 1fr;
  gap: 2rem;
}
.setup-filters {
  overflow-y: auto;
  padding-right: 0.5rem;
  padding-bottom: 1rem;
}
.back {
  color: var(--accent);
  text-decoration: none;
}
h2 {
  margin: 0 0 0.25rem;
}
h3 {
  margin: 1rem 0 0.5rem;
  font-size: 1rem;
}
.intro,
.own {
  margin: 0;
  color: var(--muted);
}
.levels {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.levels button {
  width: 100%;
  text-align: left;
  gap: 0.5rem;
}
.levels button.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.levels .number {
  font-weight: 700;
  min-width: 1.4em;
}
.rows {
  display: grid;
  grid-template-columns: max-content 1fr;
  align-items: center;
  gap: 0.75rem 1rem;
  margin-top: 1.25rem;
}
.rows label {
  color: var(--muted);
}
.tempo {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.setup-start {
  display: flex;
  align-items: center;
  justify-content: center;
}
.start-button {
  width: clamp(160px, 26vmin, 240px);
  height: clamp(160px, 26vmin, 240px);
  border-radius: 50%;
  border: none;
  background: var(--start);
  color: #fff;
  font-size: clamp(1.8rem, 5vmin, 2.6rem);
  font-weight: 700;
  justify-content: center;
  box-shadow: 0 10px 28px rgba(200, 40, 30, 0.35);
}
@media (max-width: 800px) {
  .setup {
    grid-template-columns: 1fr;
  }
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.stat,
.hint {
  color: var(--muted);
}
.stat strong {
  color: var(--text);
}
.spacer {
  flex: 1;
}
.stage {
  flex: 1;
  min-height: 0;
  border-radius: 12px;
  background: var(--surface);
  padding: 0.5rem;
}
.result {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem 2rem;
}
.scores {
  display: flex;
  gap: 1.5rem;
}
.score {
  display: flex;
  flex-direction: column;
}
.score .value {
  font-size: 1.6rem;
  font-weight: 700;
}
.score .label,
.legend {
  font-size: 0.85rem;
  color: var(--muted);
}
.legend {
  margin: 0;
}
.listen {
  display: flex;
  gap: 0.75rem;
}
.continue {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}
.keys {
  flex-shrink: 0;
}
</style>
