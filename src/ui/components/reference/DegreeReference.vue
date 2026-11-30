<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  type Clef,
  DEGREES,
  chordQualityName,
  chordSymbol,
  chordTones,
  diatonicChord,
  joinNames,
  parseKeyId,
  romanNumeral,
} from '@/theory'
import SegmentedControl from '../SegmentedControl.vue'
import StaffDisplay from '../StaffDisplay.vue'
import TipBox from './TipBox.vue'
import KeySelect from './KeySelect.vue'
import { useSettingsStore } from '../../stores/settings'
import { DEGREE_TIPS } from '../../reference/referenceTips'

const { settings } = useSettingsStore()
const selectedKeyId = ref('C:major')
const kind = ref<'triad' | 'seventh'>('triad')
const clef = ref<Clef>('treble')

const key = computed(() => parseKeyId(selectedKeyId.value))

/** The seven degree chords in root position, rising through the octave. */
const chords = computed(() =>
  DEGREES.map((degree) => {
    const chord = diatonicChord(key.value, degree, kind.value)!
    const tonicLetter = key.value.tonic.letter
    // Stay in one octave above the tonic so the chords climb like the scale.
    const octave = (clef.value === 'treble' ? 4 : 3) + (letterAfterTonic(chord.root.letter, tonicLetter) ? 0 : 1)
    return { ...chord, tones: chordTones({ ...chord.root, octave }, chord.quality) }
  }),
)

const LETTERS = 'CDEFGAB'
function letterAfterTonic(letter: string, tonic: string) {
  return LETTERS.indexOf(letter) >= LETTERS.indexOf(tonic)
}

const staffNotes = computed(() => chords.value.map((c) => ({ pitches: c.tones, label: romanNumeral(c.degree) })))
</script>

<template>
  <div class="controls">
    <KeySelect v-model="selectedKeyId" />
    <SegmentedControl
      v-model="kind"
      :options="[
        { value: 'triad', label: 'Dreiklänge' },
        { value: 'seventh', label: 'Septakkorde' },
      ]"
    />
    <SegmentedControl
      v-model="clef"
      :options="[
        { value: 'treble', label: 'Violin' },
        { value: 'bass', label: 'Bass' },
      ]"
    />
  </div>

  <div class="staff-large">
    <StaffDisplay :clef="clef" :key-signature="key" :notes="staffNotes" />
  </div>

  <div class="columns">
    <table class="data-table">
      <thead>
        <tr><th>Stufe</th><th>Akkord</th><th>Töne</th><th>Art</th></tr>
      </thead>
      <tbody>
        <tr v-for="c in chords" :key="c.degree">
          <td class="degree">{{ romanNumeral(c.degree) }}</td>
          <td>{{ chordSymbol(c.root, c.quality, settings.naming) }}</td>
          <td>{{ joinNames(c.tones, settings.naming) }}</td>
          <td class="muted">{{ chordQualityName(c.quality) }}</td>
        </tr>
      </tbody>
    </table>
    <TipBox :title="key.mode === 'major' ? 'Stufen in Dur' : 'Stufen in Moll'" :tips="DEGREE_TIPS[key.mode]" />
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: center;
}
.staff-large {
  height: 30vh;
}
.columns {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 1rem;
  align-items: start;
}
.degree {
  font-weight: 700;
}
.muted {
  color: var(--muted);
}
</style>
