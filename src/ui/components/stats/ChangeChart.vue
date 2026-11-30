<script setup lang="ts">
import { computed } from 'vue'
import { Bar } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { TaskEvaluation } from '@/session'
import { useSettingsStore } from '../../stores/settings'
import { formatChange, formatSeconds } from '../../format'
import { taskTitle } from '../../taskText'
import { CHART_COLORS, TOOLTIP } from './chartSetup'

/** Diverging bars: how much faster or slower each task was on the day than overall. */
const props = defineProps<{ tasks: readonly TaskEvaluation[]; dayLabel: string }>()
const { settings } = useSettingsStore()

const ROW_HEIGHT = 30
const AXIS_BAND = 48

const rows = computed(() => props.tasks.filter((t) => t.change !== null))
const color = (t: TaskEvaluation) => (t.change! < 0 ? CHART_COLORS.faster : CHART_COLORS.slower)

const data = computed<ChartData<'bar'>>(() => ({
  labels: rows.value.map((t) => taskTitle(t.taskId, settings.naming)),
  datasets: [
    {
      data: rows.value.map((t) => Math.round(t.change! * 1000) / 10),
      backgroundColor: rows.value.map(color),
      borderRadius: 4,
      borderSkipped: 'start',
      maxBarThickness: 20,
    },
  ],
}))

const options = computed<ChartOptions<'bar'>>(() => ({
  indexAxis: 'y',
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    tooltip: {
      ...TOOLTIP,
      displayColors: false,
      callbacks: {
        label: (item) => {
          const t = rows.value[item.dataIndex]
          return [
            `${formatChange(t.change)} gegenüber gesamt`,
            `Median ${props.dayLabel}: ${formatSeconds(t.day!.median)}`,
            `Median gesamt: ${formatSeconds(t.overall.median)}`,
          ]
        },
      },
    },
  },
  scales: {
    x: {
      // The zero line is the baseline both arms grow from.
      grid: { color: (ctx) => (ctx.tick?.value === 0 ? CHART_COLORS.axis : CHART_COLORS.grid) },
      border: { display: false },
      ticks: { callback: (value) => formatChange(Number(value) / 100) },
    },
    y: { grid: { display: false }, border: { display: false }, ticks: { color: CHART_COLORS.ink } },
  },
}))
</script>

<template>
  <div>
    <div class="legend">
      <span><i class="swatch faster"></i>schneller als gesamt</span>
      <span><i class="swatch slower"></i>langsamer als gesamt</span>
    </div>
    <p v-if="rows.length === 0" class="empty">
      {{ dayLabel === 'Heute' ? 'Heute hast du in dieser Kategorie noch nicht geübt.' : 'An diesem Tag gibt es keine Aufgabe mit Vergleichswert.' }}
    </p>
    <div v-else class="canvas" :style="{ height: `${rows.length * ROW_HEIGHT + AXIS_BAND}px` }">
      <Bar :data="data" :options="options" />
    </div>
  </div>
</template>

<style scoped>
.legend {
  display: flex;
  gap: 1.25rem;
  font-size: 0.9rem;
  color: var(--muted);
  margin-bottom: 0.5rem;
}
.swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  margin-right: 0.4rem;
  vertical-align: -1px;
}
.swatch.faster {
  background: #257de0;
}
.swatch.slower {
  background: #ec4647;
}
.canvas {
  position: relative;
}
.empty {
  color: var(--muted);
}
</style>
