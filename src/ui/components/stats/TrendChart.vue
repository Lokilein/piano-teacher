<script setup lang="ts">
import { computed, ref } from 'vue'
import { Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { DayChange } from '@/session'
import { formatChange, formatDay, shortDay } from '../../format'
import { CHART_COLORS, TOOLTIP } from './chartSetup'

/**
 * Change per practice day against the usual time of each task, as a line;
 * zero (usual) is the flat reference line. Slower days are drawn higher.
 */
const props = defineProps<{ days: readonly DayChange[] }>()
const showTable = ref(false)

const percent = (change: number) => Math.round(change * 1000) / 10

function describe(change: number): string {
  const rounded = Math.round(change * 100)
  if (rounded === 0) return 'wie üblich'
  return `${formatChange(change)} ${rounded < 0 ? 'schneller' : 'langsamer'} als üblich`
}

const data = computed<ChartData<'line'>>(() => ({
  // Category axis: one slot per practice day, so days without practice leave no gap.
  labels: props.days.map((d) => shortDay(d.day)),
  datasets: [
    {
      label: 'Veränderung je Übungstag',
      data: props.days.map((d) => percent(d.change)),
      borderColor: CHART_COLORS.series,
      backgroundColor: CHART_COLORS.series,
      borderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBorderColor: CHART_COLORS.surface,
      pointBorderWidth: 2,
      pointHitRadius: 14,
      tension: 0,
    },
    {
      label: 'üblich',
      data: props.days.map(() => 0),
      borderColor: CHART_COLORS.reference,
      backgroundColor: CHART_COLORS.reference,
      borderWidth: 1.5,
      pointRadius: 0,
      pointHitRadius: 0,
    },
  ],
}))

const options = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  layout: { padding: { top: 8, right: 8 } },
  plugins: {
    tooltip: {
      ...TOOLTIP,
      displayColors: false,
      filter: (item) => item.datasetIndex === 0,
      callbacks: {
        title: (items) => formatDay(props.days[items[0].dataIndex].day),
        label: (item) => describe(props.days[item.dataIndex].change),
        footer: (items) => `${props.days[items[0].dataIndex].count} gemessene Antworten`,
      },
    },
  },
  scales: {
    x: { grid: { display: false }, border: { color: CHART_COLORS.axis } },
    y: {
      // At least ±20 %, so days close to usual do not blow up tiny differences.
      suggestedMin: -20,
      suggestedMax: 20,
      // The zero line is "usual", the baseline both directions grow from.
      grid: { color: (ctx) => (ctx.tick?.value === 0 ? CHART_COLORS.axis : CHART_COLORS.grid) },
      border: { display: false },
      title: { display: true, text: 'gegenüber üblich' },
      ticks: { callback: (value) => formatChange(Number(value) / 100) },
    },
  },
}))
</script>

<template>
  <div class="trend">
    <div class="legend">
      <span><i class="line series"></i>Veränderung je Übungstag</span>
      <span><i class="line reference"></i>üblich</span>
      <button type="button" class="link" @click="showTable = !showTable">{{ showTable ? 'Diagramm' : 'Tabelle' }}</button>
    </div>
    <p class="hint">Jede Antwort wird mit deiner üblichen Zeit für genau diese Aufgabe verglichen. Unten ist schneller.</p>
    <table v-if="showTable" class="data-table">
      <thead>
        <tr><th>Übungstag</th><th class="num">Veränderung</th><th class="num">Gemessene Antworten</th></tr>
      </thead>
      <tbody>
        <tr v-for="d in [...days].reverse()" :key="d.day">
          <td>{{ formatDay(d.day) }}</td>
          <td class="num">{{ describe(d.change) }}</td>
          <td class="num">{{ d.count }}</td>
        </tr>
      </tbody>
    </table>
    <div v-else class="canvas" role="img" :aria-label="`Veränderung je Übungstag, ${days.length} Tage`">
      <Line :data="data" :options="options" />
    </div>
  </div>
</template>

<style scoped>
.legend {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  font-size: 0.9rem;
  color: var(--muted);
  margin-bottom: 0.5rem;
}
.line {
  display: inline-block;
  width: 18px;
  height: 0;
  margin-right: 0.4rem;
  vertical-align: middle;
  border-top: 2px solid;
}
.line.series {
  border-color: #257de0;
}
.line.reference {
  border-color: #8a8a8a;
  border-top-width: 1.5px;
}
.hint {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: var(--muted);
}
.canvas {
  position: relative;
  height: 260px;
}
</style>
