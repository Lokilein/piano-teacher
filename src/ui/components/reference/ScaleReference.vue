<script setup lang="ts">
import { computed, ref } from 'vue'
import { keyNotesOnPiano } from '@/exercises'
import { type Clef, type Pitch, isInRange, midiOf, parseKeyId, pitchClassName, pitchName, scalePitchClasses } from '@/theory'
import PianoKeyboard, { type KeyMark } from '../PianoKeyboard.vue'
import SegmentedControl from '../SegmentedControl.vue'
import StaffDisplay from '../StaffDisplay.vue'
import TipBox from './TipBox.vue'
import KeySelect from './KeySelect.vue'
import { useSettingsStore } from '../../stores/settings'
import { scaleInClef, scaleSteps } from '../../reference/referenceData'
import { KEY_SIGNATURE_TIPS, SCALE_TIPS } from '../../reference/referenceTips'

const { settings } = useSettingsStore()
const selectedKeyId = ref('C:major')
const clef = ref<Clef>('treble')
const view = ref<'scale' | 'all'>('scale')

const key = computed(() => parseKeyId(selectedKeyId.value))
const scalePitches = computed(() => scaleInClef(scalePitchClasses(key.value), clef.value === 'treble'))
const steps = computed(() => scaleSteps(scalePitches.value))

/** All notes of the key that are read in this clef, one row per octave. */
const rows = computed(() => {
  const notes = keyNotesOnPiano(selectedKeyId.value).filter((p) => isInRange(p, clef.value, { kind: 'keys', low: 21, high: 108 }))
  const byOctave = new Map<number, Pitch[]>()
  for (const p of notes) {
    const octave = Math.floor((midiOf(p) - 12) / 12)
    byOctave.set(octave, [...(byOctave.get(octave) ?? []), p])
  }
  return [...byOctave.values()]
})

const toStaffNotes = (pitches: Pitch[], withOctave: boolean) =>
  pitches.map((p) => ({ pitches: [p], label: withOctave ? pitchName(p, settings.naming) : pitchClassName(p, settings.naming) }))

const marks = computed(() => {
  const result: Partial<Record<number, KeyMark>> = {}
  for (const p of scalePitches.value) result[midiOf(p)] = 'solution'
  return result
})
</script>

<template>
  <div class="controls">
    <KeySelect v-model="selectedKeyId" />
    <SegmentedControl
      v-model="clef"
      :options="[
        { value: 'treble', label: 'Violin' },
        { value: 'bass', label: 'Bass' },
      ]"
    />
    <SegmentedControl
      v-model="view"
      :options="[
        { value: 'scale', label: 'Tonleiter' },
        { value: 'all', label: 'Alle Töne' },
      ]"
    />
  </div>

  <template v-if="view === 'scale'">
    <div class="staff-large">
      <StaffDisplay :clef="clef" :key-signature="key" :notes="toStaffNotes(scalePitches, false)" />
    </div>
    <div class="schema" aria-label="Schema aus Ganz- und Halbtönen">
      <template v-for="(p, i) in scalePitches" :key="i">
        <span class="note">{{ pitchClassName(p, settings.naming) }}</span>
        <span v-if="i < steps.length" class="step" :class="{ half: steps[i] === 'H' }">
          {{ steps[i] === 'H' ? 'Halbton' : 'Ganzton' }}
        </span>
      </template>
    </div>
    <PianoKeyboard :marks="marks" />
    <div class="tips">
      <TipBox :title="key.mode === 'major' ? 'Dur-Tonleiter' : 'Natürliches Moll'" :tips="SCALE_TIPS[key.mode]" />
      <TipBox title="Vorzeichen ablesen" :tips="KEY_SIGNATURE_TIPS" />
    </div>
  </template>

  <div v-else class="rows">
    <div v-for="(row, i) in rows" :key="i" class="row">
      <StaffDisplay :clef="clef" :key-signature="key" :notes="toStaffNotes(row, true)" />
    </div>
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
  height: 26vh;
}
.schema {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
}
.note {
  font-weight: 700;
  font-size: 1.15rem;
  min-width: 2rem;
  text-align: center;
}
.step {
  font-size: 0.8rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  background: #e8eef6;
  color: var(--text);
}
.step.half {
  background: #fde7c6;
  font-weight: 700;
}
.tips {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
.rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
  gap: 0.5rem;
}
.row {
  height: 180px;
}
</style>
