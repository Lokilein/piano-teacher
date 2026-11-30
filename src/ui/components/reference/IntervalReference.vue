<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  type IntervalName,
  C_MAJOR,
  INTERVAL_NAMES,
  clefFor,
  intervalName,
  intervalSemitones,
  midiOf,
  pitchClassId,
  pitchClassName,
  transpose,
} from '@/theory'
import PianoKeyboard, { type KeyMark } from '../PianoKeyboard.vue'
import SegmentedControl from '../SegmentedControl.vue'
import StaffDisplay from '../StaffDisplay.vue'
import TipBox from './TipBox.vue'
import { useSettingsStore } from '../../stores/settings'
import { rootOptions } from '../../reference/referenceData'
import { INTERVAL_INFO, INTERVAL_TIPS } from '../../reference/referenceTips'

const { settings } = useSettingsStore()
const starts = rootOptions()
const startId = ref('C')
const direction = ref<'up' | 'down'>('up')
const selected = ref<IntervalName>('M3')

const start = computed(() => ({ ...starts.find((s) => pitchClassId(s) === startId.value)!, octave: 4 }))

/** Every interval from the chosen start; some would need a triple accidental and are left out. */
const rows = computed(() =>
  INTERVAL_NAMES.map((name) => ({ name, target: transpose(start.value, name, direction.value) })).filter((r) => r.target),
)
const current = computed(() => rows.value.find((r) => r.name === selected.value) ?? rows.value[0])
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const marks = computed(() => {
  const result: Partial<Record<number, KeyMark>> = {}
  result[midiOf(start.value)] = 'solution'
  result[midiOf(current.value.target!)] = 'correct'
  return result
})
const notes = computed(() => [{ pitches: [start.value] }, { pitches: [current.value.target!] }])
</script>

<template>
  <div class="controls">
    <label>
      Startton
      <select v-model="startId">
        <option v-for="s in starts" :key="pitchClassId(s)" :value="pitchClassId(s)">{{ pitchClassName(s, settings.naming) }}</option>
      </select>
    </label>
    <SegmentedControl
      v-model="direction"
      :options="[
        { value: 'up', label: 'Aufwärts' },
        { value: 'down', label: 'Abwärts' },
      ]"
    />
  </div>

  <div class="layout">
    <table class="data-table intervals">
      <thead>
        <tr><th>Intervall</th><th class="num">Halbtöne</th><th>Beispiel</th><th>In der Notenzeile</th><th>Liedanfang</th></tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.name"
          :class="{ selected: row.name === current.name }"
          tabindex="0"
          @click="selected = row.name"
          @keydown.enter="selected = row.name"
        >
          <td>{{ capitalize(intervalName(row.name)) }}</td>
          <td class="num">{{ intervalSemitones(row.name) }}</td>
          <td>{{ pitchClassName(start, settings.naming) }} → {{ pitchClassName(row.target!, settings.naming) }}</td>
          <td class="muted">{{ INTERVAL_INFO[row.name].staff }}</td>
          <td class="muted">{{ INTERVAL_INFO[row.name].song }}</td>
        </tr>
      </tbody>
    </table>
    <div class="side">
      <div class="staff">
        <StaffDisplay :clef="clefFor([start])" :key-signature="C_MAJOR" :notes="notes" />
      </div>
      <div class="caption">{{ capitalize(intervalName(current.name)) }} {{ direction === 'up' ? 'aufwärts' : 'abwärts' }}</div>
    </div>
  </div>
  <PianoKeyboard :marks="marks" />
  <TipBox title="Merksätze" :tips="INTERVAL_TIPS" />
</template>

<style scoped>
.controls {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: center;
}
.controls label {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.layout {
  display: grid;
  grid-template-columns: 1.8fr 1fr;
  gap: 1rem;
  align-items: start;
}
.intervals tbody tr {
  cursor: pointer;
}
.intervals td {
  white-space: normal;
}
.intervals td:nth-child(-n + 3) {
  white-space: nowrap;
}
.intervals tr.selected {
  background: #e8eef6;
}
.muted {
  color: var(--muted);
}
.staff {
  height: 200px;
}
.caption {
  text-align: center;
  font-weight: 600;
}
</style>
