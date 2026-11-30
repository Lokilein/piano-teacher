<script setup lang="ts">
import { computed, ref } from 'vue'
import type { KeyHeat } from '@/session'
import { pitchClassName, pitchName, spellInKey, C_MAJOR } from '@/theory'
import { useSettingsStore } from '../../stores/settings'
import { formatSeconds } from '../../format'
import PianoKeyboard from '../PianoKeyboard.vue'
import { HEAT_RAMP } from './chartSetup'

/** The keyboard coloured by reaction time: the darker, the slower. */
const props = defineProps<{ heat: KeyHeat }>()
const { settings } = useSettingsStore()
/** Touch screens have no hover: tapping a key shows its value. */
const picked = ref('')

/** Both keyboards share one scale, so their colours compare. */
const scale = computed(() => {
  const values = [...props.heat.byKey.values(), ...props.heat.byPitchClass.values()]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const step = (max - min) / HEAT_RAMP.length
  const colorOf = (ms: number) => HEAT_RAMP[Math.min(HEAT_RAMP.length - 1, step === 0 ? 0 : Math.floor((ms - min) / step))]
  const bins = HEAT_RAMP.map((color, i) => ({ color, from: min + i * step }))
  return { colorOf, bins, max }
})

function paint(entries: [number, number][], name: (key: number) => string) {
  const fills: Record<number, string> = {}
  const titles: Record<number, string> = {}
  for (const [key, ms] of entries) {
    fills[key] = scale.value.colorOf(ms)
    titles[key] = `${name(key)}: Median ${formatSeconds(ms)}`
  }
  return { fills, titles }
}

const staff = computed(() => paint([...props.heat.byKey], (midi) => pitchName(spellInKey(midi, C_MAJOR), settings.naming)))
// Name tasks are shown on one octave starting at middle C.
const names = computed(() =>
  paint(
    [...props.heat.byPitchClass].map(([pc, ms]) => [60 + pc, ms]),
    (midi) => pitchClassName(spellInKey(midi, C_MAJOR), settings.naming),
  ),
)
</script>

<template>
  <div class="heatmap">
    <div class="legend" aria-label="Farbskala">
      <span>schnell</span>
      <span v-for="bin in scale.bins" :key="bin.color" class="bin">
        <i :style="{ background: bin.color }"></i>ab {{ formatSeconds(bin.from) }}
      </span>
      <span>langsam</span>
    </div>
    <template v-if="heat.byKey.size > 0">
      <h4>Als Note in der Notenzeile</h4>
      <PianoKeyboard :fills="staff.fills" :titles="staff.titles" interactive @press="(m) => (picked = staff.titles[m] ?? '')" />
    </template>
    <template v-if="heat.byPitchClass.size > 0">
      <h4>Als Name (jede Oktave)</h4>
      <div class="octave">
        <PianoKeyboard
          :low="60"
          :high="71"
          :fills="names.fills"
          :titles="names.titles"
          interactive
          @press="(m) => (picked = names.titles[m] ?? '')"
        />
      </div>
    </template>
    <p class="picked" aria-live="polite">{{ picked || 'Tippe auf eine farbige Taste für ihren Wert. Tasten ohne Farbe wurden noch nicht abgefragt.' }}</p>
  </div>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.9rem;
  font-size: 0.85rem;
  color: var(--muted);
}
.bin i {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  margin-right: 0.3rem;
  vertical-align: -2px;
}
h4 {
  margin: 1rem 0 0.4rem;
  font-size: 0.95rem;
  font-weight: 600;
}
.octave {
  max-width: 220px;
}
.picked {
  font-size: 0.85rem;
  color: var(--muted);
}
</style>
