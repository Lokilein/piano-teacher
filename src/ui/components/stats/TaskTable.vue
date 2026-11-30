<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ProblemReason, TaskEvaluation, TaskStats } from '@/session'
import { useSettingsStore } from '../../stores/settings'
import { formatChange, formatPercent, formatSeconds } from '../../format'
import { taskTitle } from '../../taskText'

/** All tasks of a category with their figures – the table twin of the charts. */
const props = defineProps<{ tasks: readonly TaskEvaluation[]; problems: ReadonlyMap<string, TaskStats>; dayLabel: string }>()
const { settings } = useSettingsStore()

const REASONS: Record<ProblemReason, string> = { noData: 'wenig Daten', slow: 'langsam', errors: 'Fehler zuletzt' }

type Column = 'title' | 'dayMedian' | 'overallMedian' | 'change' | 'attempts' | 'errorRate'
const sortBy = ref<Column>('change')
const descending = ref(false)

const rows = computed(() =>
  props.tasks.map((t) => ({
    ...t,
    title: taskTitle(t.taskId, settings.naming),
    reasons: (props.problems.get(t.taskId)?.reasons ?? []).map((r) => REASONS[r]).join(', '),
  })),
)

function value(row: (typeof rows.value)[number], column: Column): string | number | null {
  switch (column) {
    case 'title':
      return row.title
    case 'dayMedian':
      return row.day?.median ?? null
    case 'overallMedian':
      return row.overall.median
    case 'change':
      return row.change
    case 'attempts':
      return row.overall.attempts
    case 'errorRate':
      return row.overall.errorRate
  }
}

const sorted = computed(() =>
  [...rows.value].sort((a, b) => {
    const [x, y] = [value(a, sortBy.value), value(b, sortBy.value)]
    // Missing values always go to the end.
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1
    const order = typeof x === 'string' ? x.localeCompare(String(y), 'de') : x - (y as number)
    return descending.value ? -order : order
  }),
)

function sort(column: Column) {
  if (sortBy.value === column) descending.value = !descending.value
  else [sortBy.value, descending.value] = [column, column !== 'title' && column !== 'change']
}

const arrow = (column: Column) => (sortBy.value === column ? (descending.value ? ' ▼' : ' ▲') : '')
</script>

<template>
  <div class="scroll">
    <table class="data-table">
      <thead>
        <tr>
          <th><button type="button" @click="sort('title')">Aufgabe{{ arrow('title') }}</button></th>
          <th class="num"><button type="button" @click="sort('dayMedian')">Median {{ dayLabel }}{{ arrow('dayMedian') }}</button></th>
          <th class="num">70 % {{ dayLabel }}</th>
          <th class="num"><button type="button" @click="sort('overallMedian')">Median gesamt{{ arrow('overallMedian') }}</button></th>
          <th class="num">70 % gesamt</th>
          <th class="num"><button type="button" @click="sort('change')">Veränderung{{ arrow('change') }}</button></th>
          <th class="num"><button type="button" @click="sort('attempts')">Versuche{{ arrow('attempts') }}</button></th>
          <th class="num"><button type="button" @click="sort('errorRate')">Fehlerquote{{ arrow('errorRate') }}</button></th>
          <th>Problemfall</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in sorted" :key="row.taskId">
          <td>{{ row.title }}</td>
          <td class="num">{{ formatSeconds(row.day?.median ?? null) }}</td>
          <td class="num">{{ formatSeconds(row.day?.p70 ?? null) }}</td>
          <td class="num">{{ formatSeconds(row.overall.median) }}</td>
          <td class="num">{{ formatSeconds(row.overall.p70) }}</td>
          <td class="num">{{ formatChange(row.change) }}</td>
          <td class="num">{{ row.overall.attempts }}</td>
          <td class="num">{{ formatPercent(row.overall.errorRate) }}</td>
          <td class="reasons">{{ row.reasons || '–' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.scroll {
  overflow-x: auto;
}
th button {
  min-height: 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
}
.reasons {
  color: var(--muted);
}
</style>
