<script setup lang="ts">
import { computed, ref } from 'vue'
import { Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import type { ScoreDay } from '@/session'
import { formatDay, shortDay } from '../../format'
import { CHART_COLORS, TOOLTIP } from './chartSetup'

/** Sight-reading score: median per practice day as a line, the overall median as flat reference line. */
const props = defineProps<{ days: readonly ScoreDay[]; overall: number | null }>()
const showTable = ref(false)

const data = computed<ChartData<'line'>>(() => ({
  // Category axis: one slot per practice day, so days without practice leave no gap.
  labels: props.days.map((d) => shortDay(d.day)),
  datasets: [
    {
      label: 'Score je Übungstag',
      data: props.days.map((d) => d.median),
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
      label: 'Gesamt',
      data: props.days.map(() => props.overall ?? 0),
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
      callbacks: {
        title: (items) => formatDay(props.days[items[0].dataIndex].day),
        label: (item) => ` ${item.dataset.label}: ${item.raw as number}`,
        footer: (items) => {
          const count = props.days[items[0].dataIndex].count
          return `${count} ${count === 1 ? 'Stück' : 'Stücke'} (Median)`
        },
      },
    },
  },
  scales: {
    x: { grid: { display: false }, border: { color: CHART_COLORS.axis } },
    y: { min: 0, max: 100, grid: { color: CHART_COLORS.grid }, border: { display: false }, title: { display: true, text: 'Score' } },
  },
}))
</script>

<template>
  <div class="trend">
    <div class="legend">
      <span><i class="line series"></i>Score je Übungstag</span>
      <span><i class="line reference"></i>Gesamt {{ overall ?? '–' }}</span>
      <button type="button" class="link" @click="showTable = !showTable">{{ showTable ? 'Diagramm' : 'Tabelle' }}</button>
    </div>
    <table v-if="showTable" class="data-table">
      <thead>
        <tr><th>Übungstag</th><th class="num">Score (Median)</th><th class="num">Stücke</th></tr>
      </thead>
      <tbody>
        <tr v-for="d in [...days].reverse()" :key="d.day">
          <td>{{ formatDay(d.day) }}</td>
          <td class="num">{{ d.median }}</td>
          <td class="num">{{ d.count }}</td>
        </tr>
      </tbody>
    </table>
    <div v-else class="canvas" role="img" :aria-label="`Score je Übungstag, ${days.length} Tage`">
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
.canvas {
  position: relative;
  height: 200px;
}
</style>
