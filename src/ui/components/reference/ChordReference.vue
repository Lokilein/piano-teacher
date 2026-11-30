<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  type ChordQuality,
  type Inversion,
  CHORD_QUALITIES,
  C_MAJOR,
  chordQualityName,
  chordSymbol,
  chordVoicing,
  clefFor,
  inversionName,
  inversionsOf,
  midiOf,
  pitchClassId,
  pitchClassName,
  spelledIntervalName,
} from '@/theory'
import PianoKeyboard, { type KeyMark } from '../PianoKeyboard.vue'
import StaffDisplay from '../StaffDisplay.vue'
import TipBox from './TipBox.vue'
import { useSettingsStore } from '../../stores/settings'
import { chordFunctions, rootOptions } from '../../reference/referenceData'
import { CHORD_INFO, INVERSION_TIPS } from '../../reference/referenceTips'
import { functionsText } from '../../solutionText'

const { settings } = useSettingsStore()
const roots = rootOptions()
const rootId = ref('C')
const quality = ref<ChordQuality>('major')
const inversion = ref<Inversion>(0)

const root = computed(() => roots.find((r) => pitchClassId(r) === rootId.value)!)
const inversions = computed(() => inversionsOf(quality.value))
watch(inversions, (list) => {
  if (!list.includes(inversion.value)) inversion.value = 0
})

const voicing = computed(() => chordVoicing({ ...root.value, octave: 4 }, quality.value, inversion.value))
/** The intervals between neighbouring notes: "E –kleine Terz– G –reine Quarte– C". */
const steps = computed(() => voicing.value.slice(1).map((p, i) => spelledIntervalName(voicing.value[i], p)))
const functions = computed(() => chordFunctions(root.value, quality.value))
const info = computed(() => CHORD_INFO[quality.value])

const marks = computed(() => {
  const result: Partial<Record<number, KeyMark>> = {}
  for (const p of voicing.value) result[midiOf(p)] = 'solution'
  return result
})
</script>

<template>
  <div class="controls">
    <select v-model="rootId" aria-label="Grundton">
      <option v-for="r in roots" :key="pitchClassId(r)" :value="pitchClassId(r)">{{ pitchClassName(r, settings.naming) }}</option>
    </select>
    <select v-model="quality" aria-label="Akkordart">
      <option v-for="q in CHORD_QUALITIES" :key="q" :value="q">{{ chordQualityName(q) }}</option>
    </select>
    <select v-model.number="inversion" aria-label="Umkehrung">
      <option v-for="i in inversions" :key="i" :value="i">{{ inversionName(i) }}</option>
    </select>
  </div>

  <div class="layout">
    <div class="staff-large">
      <StaffDisplay :clef="clefFor(voicing)" :key-signature="C_MAJOR" :notes="[{ pitches: voicing }]" />
    </div>
    <div class="facts">
      <div class="name">{{ chordSymbol(root, quality, settings.naming) }}</div>
      <div class="muted">{{ chordQualityName(quality) }} · {{ inversionName(inversion) }}</div>
      <div class="notes">
        <template v-for="(p, i) in voicing" :key="i">
          <strong>{{ pitchClassName(p, settings.naming) }}</strong>
          <span v-if="i < steps.length" class="step">{{ steps[i] }}</span>
        </template>
      </div>
      <dl>
        <dt>Aufbau</dt>
        <dd>{{ info.formula }}</dd>
        <template v-if="info.derive">
          <dt>Herleiten</dt>
          <dd>{{ info.derive }}</dd>
        </template>
        <template v-if="info.tip">
          <dt>Merke</dt>
          <dd>{{ info.tip }}</dd>
        </template>
        <dt>Als Stufe</dt>
        <dd>{{ functions.length > 0 ? functionsText(functions, settings.naming) : 'in keiner Dur- oder natürlichen Moll-Tonart' }}</dd>
      </dl>
    </div>
  </div>
  <PianoKeyboard :marks="marks" />
  <TipBox title="Umkehrungen" :tips="INVERSION_TIPS" />
</template>

<style scoped>
.controls {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}
.layout {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 1.5rem;
  align-items: center;
}
.staff-large {
  height: 28vh;
}
.name {
  font-size: 2.2rem;
  font-weight: 700;
}
.muted {
  color: var(--muted);
}
.notes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin: 0.6rem 0;
  font-size: 1.3rem;
}
.step {
  font-size: 0.8rem;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: #e8eef6;
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 1rem;
  margin: 0;
}
dt {
  font-weight: 600;
  color: var(--muted);
}
dd {
  margin: 0;
}
</style>
