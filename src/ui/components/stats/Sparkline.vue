<script setup lang="ts">
import { computed } from 'vue'
import { CHART_COLORS } from './chartSetup'

/** A tiny trend without axes; the latest point is highlighted. */
const props = defineProps<{ values: readonly number[] }>()

const WIDTH = 120
const HEIGHT = 36
const PAD = 5

const points = computed(() => {
  const min = Math.min(...props.values)
  const max = Math.max(...props.values)
  const span = max - min || 1
  const step = props.values.length > 1 ? (WIDTH - 2 * PAD) / (props.values.length - 1) : 0
  // Slower (higher) times are drawn higher, like in the trend chart.
  return props.values.map((v, i) => ({ x: PAD + i * step, y: HEIGHT - PAD - ((v - min) / span) * (HEIGHT - 2 * PAD) }))
})
</script>

<template>
  <svg v-if="values.length > 0" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" class="sparkline" aria-hidden="true">
    <polyline
      v-if="points.length > 1"
      :points="points.map((p) => `${p.x},${p.y}`).join(' ')"
      fill="none"
      :stroke="CHART_COLORS.reference"
      stroke-width="2"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    <circle :cx="points.at(-1)!.x" :cy="points.at(-1)!.y" r="4" :fill="CHART_COLORS.series" :stroke="CHART_COLORS.surface" stroke-width="2" />
  </svg>
</template>

<style scoped>
.sparkline {
  width: 120px;
  height: 36px;
  overflow: visible;
}
</style>
