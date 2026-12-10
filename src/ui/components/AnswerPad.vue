<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Answer, Question } from '@/exercises'
import {
  type Accidental,
  type ChordQuality,
  type Degree,
  type Inversion,
  type Letter,
  type PitchClass,
  LETTERS,
  chordQualityName,
  intervalName,
  inversionName,
  keyName,
  pitchClassName,
  romanNumeral,
} from '@/theory'
import { useSettingsStore } from '../stores/settings'

/**
 * Answer buttons for naming without the piano. One-step answers are sent with the
 * tap; answers of several parts (chord: root, kind, inversion) with "Prüfen".
 * Parts with a single possible value are preselected and not shown.
 */
const props = defineProps<{ question: Question; errors: number; disabled: boolean }>()
const emit = defineEmits<{ answer: [answer: Answer] }>()
const { settings } = useSettingsStore()

const ACCIDENTALS: { value: Accidental; label: string }[] = [
  { value: -1, label: '♭' },
  { value: 0, label: '♮' },
  { value: 1, label: '♯' },
]

const accidental = ref<Accidental>(0)
const letter = ref<Letter | null>(null)
const quality = ref<ChordQuality | null>(null)
const inversion = ref<Inversion | null>(null)
const degree = ref<Degree | null>(null)
/** Spelling: the notes tapped so far. */
const tapped = ref<PitchClass[]>([])

const qualities = computed(() => (props.question.kind === 'chord' ? props.question.qualities : []))
const inversions = computed(() =>
  props.question.kind === 'chord' || props.question.kind === 'degree' ? props.question.inversions : [],
)
const degrees = computed(() => (props.question.kind === 'degree' ? props.question.degrees : []))

/** A new task or a wrong answer starts the choice afresh. */
function reset() {
  accidental.value = 0
  tapped.value = []
  letter.value = null
  quality.value = qualities.value.length === 1 ? qualities.value[0] : null
  inversion.value = inversions.value.length === 1 ? inversions.value[0] : null
  degree.value = degrees.value.length === 1 ? degrees.value[0] : null
}
watch(() => [props.question, props.errors], reset, { immediate: true })

const title = computed(() => {
  const q = props.question
  switch (q.kind) {
    case 'note':
      return 'Wie heißt der Ton?'
    case 'key':
      return `Welche ${q.mode === 'major' ? 'Dur' : 'Moll'}-Tonart?`
    case 'mode':
      return 'Dur oder Moll?'
    case 'interval':
      return 'Welches Intervall?'
    case 'chord':
      return 'Welcher Akkord?'
    case 'degree':
      return `Welche Stufe in ${keyName(q.key, settings.naming)}?`
    case 'spell':
      return q.heard ? HEARD_TITLES[q.target] : SPELL_TITLES[q.target]
  }
})

const SPELL_TITLES = {
  chord: 'Welche Töne? Vom tiefsten aufwärts',
  scale: 'Welche Töne hat die Tonleiter? Aufwärts',
  signature: 'Welche Vorzeichen? In ihrer Reihenfolge',
  interval: 'Welcher Ton?',
} as const

/** Dictation: what was heard is written down. */
const HEARD_TITLES = {
  chord: 'Welche Töne hörst du? Vom tiefsten aufwärts',
  scale: 'Welche Tonleiter hörst du? Ihre Töne aufwärts',
  signature: 'Welche Vorzeichen?',
  interval: 'Welche Töne hörst du? Der Reihe nach, zusammen von unten',
} as const

const tappedNames = computed(() => tapped.value.map((p) => pitchClassName(p, settings.naming)))

const pitchClass = (l: Letter): PitchClass => ({ letter: l, accidental: accidental.value })
/** In minor keys the German name is written in lower case ("fis-Moll"). */
function letterLabel(l: Letter): string {
  const name = pitchClassName(pitchClass(l), settings.naming)
  return props.question.kind === 'key' && props.question.mode === 'minor' && settings.naming === 'german' ? name.toLowerCase() : name
}

/** Note, key and a chord without other open parts are answered with the letter itself. */
const sendsWithLetter = computed(() => {
  const q = props.question
  return q.kind === 'note' || q.kind === 'key' || (q.kind === 'chord' && qualities.value.length <= 1 && inversions.value.length <= 1)
})

function chooseLetter(l: Letter) {
  const q = props.question
  if (q.kind === 'spell') {
    tapped.value = [...tapped.value, pitchClass(l)]
    // The accidental belongs to one note only.
    accidental.value = 0
    if (q.knownLength && tapped.value.length === q.expected.length) submit()
    return
  }
  letter.value = l
  if (sendsWithLetter.value) submit()
}

function chooseDegree(d: Degree) {
  degree.value = d
  if (inversions.value.length <= 1) submit()
}

/** With a single degree only the inversion is left to choose: then that choice answers. */
function chooseInversion(i: Inversion) {
  inversion.value = i
  if (props.question.kind === 'degree' && degrees.value.length <= 1) submit()
}

const complete = computed(() => {
  const q = props.question
  if (q.kind === 'chord') return letter.value !== null && quality.value !== null && inversion.value !== null
  if (q.kind === 'degree') return degree.value !== null && inversion.value !== null
  return false
})

function submit() {
  const q = props.question
  if (props.disabled) return
  if (q.kind === 'note' && letter.value) emit('answer', { kind: 'note', pitchClass: pitchClass(letter.value) })
  else if (q.kind === 'key' && letter.value) emit('answer', { kind: 'key', tonic: pitchClass(letter.value) })
  else if (q.kind === 'chord' && complete.value) {
    emit('answer', { kind: 'chord', root: pitchClass(letter.value!), quality: quality.value!, inversion: inversion.value! })
  } else if (q.kind === 'spell') {
    emit('answer', { kind: 'spell', pitchClasses: tapped.value })
  } else if (q.kind === 'degree' && complete.value) {
    emit('answer', { kind: 'degree', degree: degree.value!, inversion: inversion.value! })
  }
}

const usesLetters = computed(() => ['note', 'key', 'chord', 'spell'].includes(props.question.kind))
const needsCheck = computed(
  () =>
    (props.question.kind === 'chord' && !sendsWithLetter.value) ||
    (props.question.kind === 'degree' && degrees.value.length > 1 && inversions.value.length > 1),
)
</script>

<template>
  <div class="answer-pad" :class="{ error: errors > 0 }">
    <div class="title">
      {{ title }}
      <span v-if="errors > 0" class="wrong">Falsch – versuch es noch einmal</span>
    </div>

    <div v-if="question.kind === 'spell'" class="row tapped" aria-live="polite">
      <span class="label">Deine Töne</span>
      <span class="notes">{{ tappedNames.length > 0 ? tappedNames.join(' – ') : '…' }}</span>
      <button type="button" class="accidental" aria-label="Letzten Ton löschen" :disabled="tapped.length === 0" @click="tapped = tapped.slice(0, -1)">
        ⌫
      </button>
    </div>

    <template v-if="usesLetters">
      <div class="row" role="radiogroup" aria-label="Vorzeichen">
        <span class="label">{{ question.kind === 'chord' ? 'Grundton' : 'Vorzeichen' }}</span>
        <button
          v-for="a in ACCIDENTALS"
          :key="a.value"
          type="button"
          class="accidental"
          role="radio"
          :aria-checked="accidental === a.value"
          :class="{ active: accidental === a.value }"
          :aria-label="a.value === -1 ? 'b' : a.value === 1 ? 'Kreuz' : 'ohne'"
          @click="accidental = a.value"
        >
          {{ a.label }}
        </button>
      </div>
      <div class="row letters">
        <button
          v-for="l in LETTERS"
          :key="l"
          type="button"
          class="choice"
          :class="{ active: !sendsWithLetter && letter === l }"
          :disabled="disabled"
          @click="chooseLetter(l)"
        >
          {{ letterLabel(l) }}
        </button>
      </div>
    </template>

    <div v-if="question.kind === 'mode'" class="row">
      <button type="button" class="choice wide" :disabled="disabled" @click="emit('answer', { kind: 'mode', mode: 'major' })">Dur</button>
      <button type="button" class="choice wide" :disabled="disabled" @click="emit('answer', { kind: 'mode', mode: 'minor' })">Moll</button>
    </div>

    <div v-if="question.kind === 'interval'" class="row">
      <button
        v-for="i in question.options"
        :key="i"
        type="button"
        class="choice"
        :disabled="disabled"
        @click="emit('answer', { kind: 'interval', interval: i })"
      >
        {{ intervalName(i) }}
      </button>
    </div>

    <div v-if="degrees.length > 1" class="row">
      <span class="label">Stufe</span>
      <button
        v-for="d in degrees"
        :key="d"
        type="button"
        class="choice"
        :class="{ active: degree === d && inversions.length > 1 }"
        :disabled="disabled"
        @click="chooseDegree(d)"
      >
        {{ romanNumeral(d) }}
      </button>
    </div>

    <div v-if="qualities.length > 1" class="row">
      <span class="label">Art</span>
      <button
        v-for="q in qualities"
        :key="q"
        type="button"
        class="choice"
        :class="{ active: quality === q }"
        :disabled="disabled"
        @click="quality = q"
      >
        {{ chordQualityName(q) }}
      </button>
    </div>

    <div v-if="inversions.length > 1" class="row">
      <span class="label">Lage</span>
      <button
        v-for="i in inversions"
        :key="i"
        type="button"
        class="choice"
        :class="{ active: inversion === i }"
        :disabled="disabled"
        @click="chooseInversion(i)"
      >
        {{ inversionName(i) }}
      </button>
    </div>

    <div v-if="question.kind === 'spell' && !question.knownLength" class="row">
      <button type="button" class="primary large check" :disabled="disabled" @click="submit">
        {{ tapped.length === 0 ? 'Keine Vorzeichen' : 'Prüfen' }}
      </button>
    </div>

    <div v-if="needsCheck" class="row">
      <button type="button" class="primary large check" :disabled="disabled || !complete" @click="submit">Prüfen</button>
    </div>
  </div>
</template>

<style scoped>
.answer-pad {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}
.title {
  font-size: 1.2rem;
  font-weight: 600;
  display: flex;
  gap: 1rem;
  align-items: baseline;
}
.wrong {
  font-size: 1rem;
  font-weight: 400;
  color: var(--error);
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
}
.label {
  min-width: 5.5rem;
  text-align: right;
  color: var(--muted);
}
.choice {
  min-width: 3.6rem;
  min-height: 3rem;
  justify-content: center;
  font-size: 1.15rem;
}
.choice.wide {
  min-width: 8rem;
}
.accidental {
  min-width: 3rem;
  min-height: 2.6rem;
  justify-content: center;
  font-size: 1.3rem;
}
.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.tapped .notes {
  min-width: 12rem;
  font-size: 1.4rem;
  font-weight: 600;
  text-align: center;
}
.check {
  min-width: 12rem;
  justify-content: center;
}
</style>
