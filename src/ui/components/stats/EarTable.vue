<script setup lang="ts">
import { computed } from 'vue'
import type { TaskEvaluation, TaskStats } from '@/session'
import { useSettingsStore } from '../../stores/settings'
import { formatPercent } from '../../format'
import { taskTitle } from '../../taskText'

/** Ear-training tasks: no times, only how often they were right at the first go. */
const props = defineProps<{ tasks: readonly TaskEvaluation[]; problems: ReadonlyMap<string, TaskStats>; dayLabel: string }>()
const { settings } = useSettingsStore()

const REASONS = { noData: 'wenig Daten', slow: 'langsam', errors: 'Fehler zuletzt' } as const

/** Most mistakes first – those are the ones to practise. */
const rows = computed(() =>
  [...props.tasks]
    .sort((a, b) => b.overall.errorRate - a.overall.errorRate)
    .map((t) => ({
      taskId: t.taskId,
      title: taskTitle(t.taskId, settings.naming).replace(/ \(Gehör\)$/, ''),
      dayHits: t.day ? 1 - t.day.errorRate : null,
      dayAttempts: t.day?.attempts ?? 0,
      hits: 1 - t.overall.errorRate,
      attempts: t.overall.attempts,
      reasons: (props.problems.get(t.taskId)?.reasons ?? []).map((r) => REASONS[r]).join(', '),
    })),
)
</script>

<template>
  <div class="scroll">
    <table class="data-table">
      <thead>
        <tr>
          <th>Aufgabe</th>
          <th class="num">Richtig {{ dayLabel }}</th>
          <th class="num">Richtig gesamt</th>
          <th class="num">Versuche</th>
          <th>Problemfall</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.taskId">
          <td>{{ row.title }}</td>
          <td class="num">{{ row.dayHits === null ? '–' : `${formatPercent(row.dayHits)} (${row.dayAttempts})` }}</td>
          <td class="num">{{ formatPercent(row.hits) }}</td>
          <td class="num">{{ row.attempts }}</td>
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
.reasons {
  color: var(--muted);
}
</style>
