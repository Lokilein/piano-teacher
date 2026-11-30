<script setup lang="ts">
import { computed, ref } from 'vue'
import { keyNotesOnPiano } from '@/exercises'
import {
  ALL_KEYS,
  type Clef,
  type Pitch,
  isInRange,
  keyId,
  keyName,
  letterIndex,
  midiOf,
  parseKeyId,
  pitchClassName,
  pitchName,
  scalePitchClasses,
  signatureFifths,
} from '@/theory'
import PianoKeyboard, { type KeyMark } from '../components/PianoKeyboard.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import StaffDisplay from '../components/StaffDisplay.vue'
import { useSettingsStore } from '../stores/settings'

const { settings } = useSettingsStore()
const selectedKeyId = ref('C:major')
const clef = ref<Clef>('treble')
const view = ref<'scale' | 'all'>('scale')

const key = computed(() => parseKeyId(selectedKeyId.value))
const keyOptions = computed(() =>
  [...ALL_KEYS]
    .sort((a, b) => signatureFifths(a) - signatureFifths(b) || a.mode.localeCompare(b.mode))
    .map((k) => ({ id: keyId(k), label: keyName(k, settings.naming) })),
)

/** One octave upwards from the tonic, placed comfortably inside the chosen clef. */
const scalePitches = computed<Pitch[]>(() => {
  const scale = scalePitchClasses(key.value)
  const startOctave = clef.value === 'treble' ? 4 : letterIndex(scale[0].letter) >= letterIndex('E') ? 2 : 3
  let octave = startOctave
  const pitches = [...scale, scale[0]].map((pc, i, all) => {
    if (i > 0 && letterIndex(pc.letter) <= letterIndex(all[i - 1].letter)) octave++
    return { ...pc, octave }
  })
  return pitches
})

/** All notes of the key that are read in this clef, one row per octave. */
const rows = computed(() => {
  const notes = keyNotesOnPiano(selectedKeyId.value).filter((p) =>
    isInRange(p, clef.value, { kind: 'keys', low: 21, high: 108 }),
  )
  const byOctave = new Map<number, Pitch[]>()
  for (const p of notes) {
    const octave = Math.floor((midiOf(p) - 12) / 12)
    byOctave.set(octave, [...(byOctave.get(octave) ?? []), p])
  }
  return [...byOctave.values()]
})

const toStaffNotes = (pitches: Pitch[], withOctave: boolean) =>
  pitches.map((p) => ({
    pitches: [p],
    label: withOctave ? pitchName(p, settings.naming) : pitchClassName(p, settings.naming),
  }))

const marks = computed(() => {
  const result: Partial<Record<number, KeyMark>> = {}
  for (const p of scalePitches.value) result[midiOf(p)] = 'solution'
  return result
})
</script>

<template>
  <div class="reference">
    <div class="controls">
      <select v-model="selectedKeyId">
        <option v-for="option in keyOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
      </select>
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
      <PianoKeyboard :marks="marks" />
    </template>

    <div v-else class="rows">
      <div v-for="(row, i) in rows" :key="i" class="row">
        <StaffDisplay :clef="clef" :key-signature="key" :notes="toStaffNotes(row, true)" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.reference {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.controls {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: center;
}
.staff-large {
  height: 40vh;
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
