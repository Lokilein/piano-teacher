<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type {
  AnswerMode,
  Category,
  ClefFilter,
  DegreePromptFilter,
  DirectionFilter,
  EarOctave,
  ExerciseFilters,
  PlayMode,
  PromptFilter,
  SelectionMode,
} from '@/exercises'
import type { PresetRecord } from '@/storage'
import {
  ALL_KEYS,
  type ChordSize,
  type ChordStyle,
  DEGREES,
  type Mode,
  HIGHEST_PIANO_KEY,
  INTERVAL_NAMES,
  INVERSIONS,
  LOWEST_PIANO_KEY,
  intervalName,
  inversionName,
  keyId,
  keyName,
  romanNumeral,
  signatureFifths,
} from '@/theory'
import { storage } from '../services'
import { useSettingsStore } from '../stores/settings'
import { plainCopy } from '../plainCopy'
import {
  ANSWER_LABELS,
  CHORD_SIZE_LABELS,
  CHORD_STYLE_LABELS,
  CLEF_LABELS,
  EAR_HINT_LABELS,
  EAR_REFERENCE_LABELS,
  EAR_OCTAVE_LABELS,
  DEGREE_PROMPT_LABELS,
  DIRECTION_LABELS,
  MODE_LABELS,
  PLAY_MODE_LABELS,
  PROMPT_LABELS,
  SELECTION_LABELS,
  chordSizesSummary,
  degreesSummary,
  intervalsSummary,
  inversionsSummary,
  keyLabel,
  keysSummary,
  modesSummary,
  rangeSummary,
} from '../filterSummary'
import ChoiceChips from './ChoiceChips.vue'
import FilterSection from './FilterSection.vue'
import MultiChips from './MultiChips.vue'

const props = defineProps<{ category: Category; defaults: ExerciseFilters }>()
const filters = defineModel<ExerciseFilters>({ required: true })
const { settings } = useSettingsStore()

type SectionId =
  | 'answer'
  | 'keys'
  | 'modes'
  | 'inversions'
  | 'chordSizes'
  | 'degrees'
  | 'degreePrompts'
  | 'intervals'
  | 'direction'
  | 'playMode'
  | 'diatonic'
  | 'prompt'
  | 'earOctave'
  | 'earHint'
  | 'earReference'
  | 'chordStyle'
  | 'clef'
  | 'range'
  | 'selection'
  | 'presets'

/** Which filters apply to which category, in display order. */
const SECTIONS: Record<Category, SectionId[]> = {
  notes: ['answer', 'keys', 'prompt', 'earReference', 'earOctave', 'clef', 'range', 'selection', 'presets'],
  scales: ['answer', 'keys', 'modes', 'prompt', 'earHint', 'clef', 'range', 'selection', 'presets'],
  chords: [
    'answer', 'keys', 'modes', 'chordSizes', 'degrees', 'inversions', 'prompt', 'chordStyle', 'earOctave', 'earHint',
    'degreePrompts', 'clef', 'range', 'selection', 'presets',
  ],
  intervals: [
    'answer', 'keys', 'intervals', 'direction', 'playMode', 'diatonic', 'prompt', 'earOctave', 'earHint', 'clef', 'range',
    'selection', 'presets',
  ],
}

/** Rows that only matter for ear training, and rows that only matter for reading. */
const EAR_ONLY: SectionId[] = ['earOctave', 'earHint', 'earReference', 'chordStyle']
const NOT_BY_EAR: SectionId[] = ['degreePrompts']

/** Only one row is open at a time, so the list stays short. */
const openSection = ref<SectionId | null>(null)
const toggle = (id: SectionId) => (openSection.value = openSection.value === id ? null : id)
const naming = computed(() => filters.value.answer === 'name')
/** Spelling shows names only: no staff, nothing to hear. */
const spelling = computed(() => filters.value.answer === 'spell')
const byEar = computed(() => filters.value.prompt === 'ear')
/** Chords asked only by degree have no staff and no name prompts. */
const onlyDegrees = computed(() => props.category === 'chords' && !byEar.value && filters.value.degreePrompts === 'only')
/** By ear, clef and range set where the notes are played. Scales use the range only by ear. */
const usesStaff = computed(() => byEar.value || (!spelling.value && (naming.value || (filters.value.prompt !== 'name' && !onlyDegrees.value))))
const shows = (id: SectionId) => {
  if (!SECTIONS[props.category].includes(id)) return false
  // Naming and spelling have no octave to play in.
  if (id === 'earOctave' && (naming.value || spelling.value)) return false
  if (EAR_ONLY.includes(id)) return byEar.value
  if (NOT_BY_EAR.includes(id)) return !byEar.value
  if (id === 'range' && props.category === 'scales') return byEar.value
  return id === 'clef' || id === 'range' ? usesStaff.value : true
}

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
const clefOptions = options<ClefFilter>(CLEF_LABELS)
/** Naming needs something to see or hear: a name prompt would already be the answer. */
const promptOptions = computed(() => {
  if (spelling.value) return options(spellLabels.value as Record<PromptFilter, string>)
  return options<PromptFilter>(PROMPT_LABELS[props.category]).filter((o) => !naming.value || o.value === 'staff' || o.value === 'ear')
})
/** The play settings stay as they are; naming shows "name" and "both" as reading the staff. */
const promptChoice = computed<PromptFilter>({
  get: () => {
    if (spelling.value) {
      if (props.category === 'scales' || filters.value.prompt === 'ear') return filters.value.prompt
      return 'name'
    }
    return naming.value && filters.value.prompt !== 'ear' ? 'staff' : filters.value.prompt
  },
  set: (value) => (filters.value.prompt = value),
})
/** A single note has nothing to spell: its name would just be repeated. */
const answerOptions = computed(() => options<AnswerMode>(ANSWER_LABELS).filter((o) => o.value !== 'spell' || props.category !== 'notes'))
/** Tapping: what is named, or a dictation by ear. Scales also choose their notes or the accidentals of their key. */
const spellLabels = computed<Partial<Record<PromptFilter, string>>>(() =>
  props.category === 'scales'
    ? { name: 'Töne der Tonleiter', staff: 'Vorzeichen', both: 'Beides', ear: 'Hören (Diktat)' }
    : { name: 'Als Name', ear: 'Hören (Diktat)' },
)
const selectionOptions = options<SelectionMode>(SELECTION_LABELS)
const modeOptions = options<Mode>(MODE_LABELS)
const directionOptions = options<DirectionFilter>(DIRECTION_LABELS)
const playModeOptions = options<PlayMode>(PLAY_MODE_LABELS)
const earOctaveOptions = options<EarOctave>(EAR_OCTAVE_LABELS)
const earHintOptions = [true, false].map((value) => ({ value, label: EAR_HINT_LABELS[`${value}`] }))
const earReferenceOptions = [true, false].map((value) => ({ value, label: EAR_REFERENCE_LABELS[`${value}`] }))
const chordStyleOptions = options<ChordStyle>(CHORD_STYLE_LABELS)
/** What the hint shows depends on the category. */
const hintTarget = computed(() =>
  props.category === 'chords' ? 'den tiefsten Ton des Akkords' : props.category === 'scales' ? 'den Grundton' : 'den Startton',
)
const inversionOptions = INVERSIONS.map((value) => ({
  value,
  label: value === 3 ? `${inversionName(value)} (nur Septakkorde)` : inversionName(value),
}))
const chordSizeOptions = options<ChordSize>(CHORD_SIZE_LABELS)
const degreeOptions = DEGREES.map((value) => ({ value, label: romanNumeral(value) }))
const degreePromptOptions = options<DegreePromptFilter>(DEGREE_PROMPT_LABELS)
const intervalOptions = INTERVAL_NAMES.map((value) => ({ value, label: intervalName(value) }))

/** A single key (from older saved filters) is shown as a choice of one. */
const keyMode = computed({
  get: () => (filters.value.keys.kind === 'maxAccidentals' ? 'maxAccidentals' : 'list'),
  set: (kind) => {
    filters.value.keys = kind === 'list' ? { kind, keyIds: ['C:major'] } : { kind, max: 2 }
  },
})
const chosenKeyIds = computed({
  get: () => {
    const keys = filters.value.keys
    return keys.kind === 'list' ? keys.keyIds : keys.kind === 'single' ? [keys.keyId] : []
  },
  set: (keyIds: string[]) => {
    filters.value.keys = { kind: 'list', keyIds }
  },
})

const accidentalOptions = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: n === 0 ? 'keine' : String(n) }))

const keysByMode = (mode: Mode) =>
  ALL_KEYS.filter((k) => k.mode === mode)
    .sort((a, b) => signatureFifths(a) - signatureFifths(b))
    .map((k) => ({ value: keyId(k), label: keyName(k, settings.naming) }))
const majorKeys = computed(() => keysByMode('major'))
const minorKeys = computed(() => keysByMode('minor'))

const rangeMode = computed({
  get: () => filters.value.range.kind,
  set: (kind) => {
    filters.value.range = kind === 'ledger' ? { kind, ledgerLines: 2 } : { kind, low: 48, high: 84 }
  },
})
const ledgerOptions = [0, 1, 2, 3, 4].map((n) => ({ value: n, label: n === 0 ? 'keine' : String(n) }))

const pianoKeys = computed(() => {
  const keys = []
  for (let midi = LOWEST_PIANO_KEY; midi <= HIGHEST_PIANO_KEY; midi++) keys.push({ midi, label: keyLabel(midi, settings.naming) })
  return keys
})

// Presets
const presets = ref<PresetRecord[]>([])
const presetName = ref('')

async function loadPresets() {
  presets.value = await storage.presets.list(props.category)
}

async function savePreset() {
  const name = presetName.value.trim()
  if (!name) return
  const existing = presets.value.find((p) => p.name === name)
  await storage.presets.save({ id: existing?.id, name, category: props.category, filters: plainCopy(filters.value) })
  presetName.value = ''
  await loadPresets()
}

function applyPreset(preset: PresetRecord) {
  filters.value = plainCopy(preset.filters as ExerciseFilters)
  openSection.value = null
}

async function removePreset(preset: PresetRecord) {
  if (preset.id !== undefined && confirm(`Vorlage „${preset.name}“ löschen?`)) {
    await storage.presets.remove(preset.id)
    await loadPresets()
  }
}

function resetToDefaults() {
  filters.value = plainCopy(props.defaults)
  openSection.value = null
}

onMounted(loadPresets)
</script>

<template>
  <div class="filters">
    <FilterSection
      v-if="shows('answer')"
      title="Antwort"
      :summary="ANSWER_LABELS[filters.answer]"
      :open="openSection === 'answer'"
      @toggle="toggle('answer')"
    >
      <ChoiceChips v-model="filters.answer" :options="answerOptions" />
      <span class="hint">
        Ohne Klavier: Beim Benennen nennst du, was du siehst oder hörst. Beim Antippen siehst du einen Namen (z. B.
        „D-Dur, 2. Umkehrung“) und tippst seine Töne der Reihe nach. Beides wird getrennt ausgewertet.
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('keys')"
      title="Tonarten"
      :summary="keysSummary(filters, settings.naming)"
      :open="openSection === 'keys'"
      @toggle="toggle('keys')"
    >
      <span v-if="category === 'chords'" class="hint">Geübt werden die Akkorde auf den gewählten Stufen jeder Tonart.</span>
      <ChoiceChips
        v-model="keyMode"
        :options="[
          { value: 'maxAccidentals', label: 'Nach Anzahl Vorzeichen' },
          { value: 'list', label: 'Ausgewählte Tonarten' },
        ]"
      />
      <template v-if="filters.keys.kind === 'maxAccidentals'">
        <span class="hint">Höchstens so viele Vorzeichen:</span>
        <ChoiceChips v-model="filters.keys.max" :options="accidentalOptions" />
      </template>
      <template v-else>
        <span class="hint">Dur</span>
        <MultiChips v-model="chosenKeyIds" :options="majorKeys" />
        <span class="hint">Moll</span>
        <MultiChips v-model="chosenKeyIds" :options="minorKeys" />
      </template>
    </FilterSection>

    <FilterSection
      v-if="shows('modes')"
      title="Tongeschlecht"
      :summary="modesSummary(filters.modes)"
      :open="openSection === 'modes'"
      @toggle="toggle('modes')"
    >
      <MultiChips v-model="filters.modes" :options="modeOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('chordSizes')"
      title="Akkordarten"
      :summary="chordSizesSummary(filters.chordSizes)"
      :open="openSection === 'chordSizes'"
      @toggle="toggle('chordSizes')"
    >
      <MultiChips v-model="filters.chordSizes" :options="chordSizeOptions" />
      <span class="hint">Septakkord: Dreiklang plus eine weitere Terz obendrauf, z. B. G–H–D–F.</span>
      <span class="hint">
        sus-Akkord: Sekunde (sus2, C–D–G) oder Quarte (sus4, C–F–G) statt der Terz. Nur in Grundstellung, denn
        umgekehrt wird daraus ein anderer sus-Akkord.
      </span>
      <span class="hint">
        Übermäßiger Dreiklang: zwei große Terzen (C–E–Gis), gebaut auf den Tönen der gewählten Stufen. Nur in
        Grundstellung und nicht nach Stufe abfragbar, denn in Dur und natürlichem Moll ist er keine Stufe.
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('degrees')"
      title="Stufen"
      :summary="degreesSummary(filters.degrees)"
      :open="openSection === 'degrees'"
      @toggle="toggle('degrees')"
    >
      <MultiChips v-model="filters.degrees" :options="degreeOptions" />
      <span class="hint">
        Die Akkorde auf den Tönen der Tonleiter, nur aus leitereigenen Tönen. In C-Dur: I = C-Dur, II = d-Moll,
        V = G-Dur, VII = h-vermindert.
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('inversions')"
      title="Umkehrungen"
      :summary="inversionsSummary(filters.inversions)"
      :open="openSection === 'inversions'"
      @toggle="toggle('inversions')"
    >
      <MultiChips v-model="filters.inversions" :options="inversionOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('intervals')"
      title="Intervalle"
      :summary="intervalsSummary(filters.intervals)"
      :open="openSection === 'intervals'"
      @toggle="toggle('intervals')"
    >
      <MultiChips v-model="filters.intervals" :options="intervalOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('direction')"
      title="Richtung"
      :summary="DIRECTION_LABELS[filters.direction]"
      :open="openSection === 'direction'"
      @toggle="toggle('direction')"
    >
      <ChoiceChips v-model="filters.direction" :options="directionOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('playMode')"
      title="Spielweise"
      :summary="PLAY_MODE_LABELS[filters.playMode]"
      :open="openSection === 'playMode'"
      @toggle="toggle('playMode')"
    >
      <ChoiceChips v-model="filters.playMode" :options="playModeOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('diatonic')"
      title="Leitereigen"
      :summary="filters.diatonicOnly ? 'Nur leitereigene' : 'Alle'"
      :open="openSection === 'diatonic'"
      @toggle="toggle('diatonic')"
    >
      <ChoiceChips
        v-model="filters.diatonicOnly"
        :options="[
          { value: false, label: 'Alle Intervalle' },
          { value: true, label: 'Nur leitereigene' },
        ]"
      />
      <span class="hint">Leitereigen: Beide Töne gehören zur Tonart.</span>
    </FilterSection>

    <FilterSection
      v-if="shows('prompt')"
      title="Abfrageart"
      :summary="spelling ? spellLabels[promptChoice] ?? '' : PROMPT_LABELS[category][promptChoice]"
      :open="openSection === 'prompt'"
      @toggle="toggle('prompt')"
    >
      <ChoiceChips v-model="promptChoice" :options="promptOptions" />
      <span v-if="byEar" class="hint">
        Hören: Die Aufgabe wird vorgespielt, du {{ naming ? 'benennst sie' : spelling ? 'tippst die gehörten Töne' : 'spielst sie nach' }}. Bei einem Fehler
        hörst du sie noch einmal. Gewertet wird nur richtig oder falsch, nicht die Zeit.
      </span>
      <span v-if="byEar && spelling" class="hint">
        Mit Hinweis muss die Schreibweise passen (vom gezeigten Ton aus), ohne Hinweis zählt jede Schreibweise.
      </span>
      <span v-else-if="spelling && category === 'scales'" class="hint">
        Zur Tonart tippst du die Töne der Tonleiter aufwärts oder die Vorzeichen in ihrer Reihenfolge (Fis, Cis, … bzw. B,
        Es, …).
      </span>
      <span v-else-if="naming && category === 'scales'" class="hint">
        Du siehst die Vorzeichen und ob Dur oder Moll, und nennst die Tonart. Nach Gehör: Dur oder Moll?
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('chordStyle')"
      title="Vorspielen"
      :summary="CHORD_STYLE_LABELS[filters.chordStyle]"
      :open="openSection === 'chordStyle'"
      @toggle="toggle('chordStyle')"
    >
      <ChoiceChips v-model="filters.chordStyle" :options="chordStyleOptions" />
      <span class="hint">Nachspielen darfst du immer zusammen oder gebrochen.</span>
    </FilterSection>

    <FilterSection
      v-if="shows('earReference')"
      title="Bezugston"
      :summary="EAR_REFERENCE_LABELS[`${filters.earReference}`]"
      :open="openSection === 'earReference'"
      @toggle="toggle('earReference')"
    >
      <ChoiceChips v-model="filters.earReference" :options="earReferenceOptions" />
      <span class="hint">
        Mit Bezugston hörst du den Ton im Verhältnis zum Grundton – so lernt man Hören. Ohne braucht es absolutes
        Gehör, das ist die schwerste Stufe.
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('earOctave')"
      title="Oktave"
      :summary="EAR_OCTAVE_LABELS[filters.earOctave]"
      :open="openSection === 'earOctave'"
      @toggle="toggle('earOctave')"
    >
      <ChoiceChips v-model="filters.earOctave" :options="earOctaveOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('earHint')"
      title="Hinweis"
      :summary="EAR_HINT_LABELS[`${filters.earHint}`]"
      :open="openSection === 'earHint'"
      @toggle="toggle('earHint')"
    >
      <ChoiceChips v-model="filters.earHint" :options="earHintOptions" />
      <span class="hint">Mit Hinweis siehst du {{ hintTarget }} und hörst den Rest heraus.</span>
    </FilterSection>

    <FilterSection
      v-if="shows('degreePrompts')"
      title="Nach Stufe fragen"
      :summary="DEGREE_PROMPT_LABELS[filters.degreePrompts]"
      :open="openSection === 'degreePrompts'"
      @toggle="toggle('degreePrompts')"
    >
      <ChoiceChips v-model="filters.degreePrompts" :options="degreePromptOptions" />
      <span class="hint">Zum Beispiel „Stufe II in C-Dur“ – den Akkord musst du dir aus der Tonart herleiten.</span>
    </FilterSection>

    <FilterSection
      v-if="shows('clef')"
      title="Schlüssel"
      :summary="CLEF_LABELS[filters.clef]"
      :open="openSection === 'clef'"
      @toggle="toggle('clef')"
    >
      <ChoiceChips v-model="filters.clef" :options="clefOptions" />
    </FilterSection>

    <FilterSection
      v-if="shows('range')"
      title="Tonumfang"
      :summary="rangeSummary(filters, settings.naming)"
      :open="openSection === 'range'"
      @toggle="toggle('range')"
    >
      <ChoiceChips
        v-model="rangeMode"
        :options="[
          { value: 'ledger', label: 'Notenzeile + Hilfslinien' },
          { value: 'keys', label: 'Tastenbereich' },
        ]"
      />
      <template v-if="filters.range.kind === 'ledger'">
        <span class="hint">Hilfslinien über und unter der Notenzeile:</span>
        <ChoiceChips v-model="filters.range.ledgerLines" :options="ledgerOptions" />
      </template>
      <div v-else class="range">
        <select v-model.number="filters.range.low" aria-label="Tiefste Taste">
          <option v-for="k in pianoKeys" :key="k.midi" :value="k.midi">{{ k.label }}</option>
        </select>
        <span>bis</span>
        <select v-model.number="filters.range.high" aria-label="Höchste Taste">
          <option v-for="k in pianoKeys" :key="k.midi" :value="k.midi">{{ k.label }}</option>
        </select>
      </div>
    </FilterSection>

    <FilterSection
      v-if="shows('selection')"
      title="Auswahl"
      :summary="SELECTION_LABELS[filters.selection]"
      :open="openSection === 'selection'"
      @toggle="toggle('selection')"
    >
      <ChoiceChips v-model="filters.selection" :options="selectionOptions" />
      <span class="hint">
        Problemfälle: langsamste 30 %, noch zu wenige Versuche oder kürzlich Fehler.
        Gewichteter Zufall: langsame Aufgaben kommen häufiger, schnelle seltener.
      </span>
    </FilterSection>

    <FilterSection
      v-if="shows('presets')"
      title="Vorlagen"
      :summary="presets.length === 0 ? 'keine' : `${presets.length} gespeichert`"
      :open="openSection === 'presets'"
      @toggle="toggle('presets')"
    >
      <div v-if="presets.length > 0" class="preset-list">
        <span v-for="preset in presets" :key="preset.id" class="preset">
          <button type="button" @click="applyPreset(preset)">{{ preset.name }}</button>
          <button type="button" class="remove" :aria-label="`${preset.name} löschen`" @click="removePreset(preset)">×</button>
        </span>
      </div>
      <form class="save-preset" @submit.prevent="savePreset">
        <input v-model="presetName" placeholder="Aktuelle Auswahl speichern als …" />
        <button type="submit" :disabled="!presetName.trim()">Speichern</button>
      </form>
    </FilterSection>

    <button type="button" class="reset" @click="resetToDefaults">Auf Standard zurücksetzen</button>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-direction: column;
}
.hint {
  color: var(--muted);
  font-size: 0.9rem;
}
.range {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.preset-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.preset {
  display: inline-flex;
}
.preset button:first-child {
  border-radius: 999px 0 0 999px;
}
.preset .remove {
  border-radius: 0 999px 999px 0;
  border-left: none;
}
.save-preset {
  display: flex;
  gap: 0.5rem;
}
.save-preset input {
  flex: 1;
}
.reset {
  align-self: flex-start;
  margin-top: 1rem;
  border: none;
  background: none;
  color: var(--accent);
  padding-left: 0.25rem;
}
</style>
