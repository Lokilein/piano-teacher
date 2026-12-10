<script setup lang="ts">
import { computed } from 'vue'
import type { CategoryOverview, TodayStatus } from '@/session'
import { CATEGORY_LABELS } from '../../categories'
import { formatChange, formatPercent, formatSeconds } from '../../format'
import Sparkline from './Sparkline.vue'

const props = defineProps<{ overview: CategoryOverview; selected: boolean }>()
defineEmits<{ select: [] }>()

/** Why there is no comparison today; with one, the direction says it. */
const TODAY_TEXT: Record<Exclude<TodayStatus, 'compared'>, string> = {
  notPractised: 'Heute noch nicht geübt',
  untimed: 'Heute ohne gemessene Zeit',
  noReference: 'Heute nur neue Aufgaben, noch kein Vergleich',
}

/** Faster is better: a negative change is shown as an improvement. */
const direction = computed(() => {
  const change = props.overview.change
  if (change === null || Math.round(change * 100) === 0) return 'same'
  return change < 0 ? 'faster' : 'slower'
})

const DIRECTION_TEXT = { faster: 'heute schneller als üblich', slower: 'heute langsamer als üblich', same: 'heute wie üblich' }
const ARROW = { faster: '▼', slower: '▲', same: '●' }

const medians = computed(() => {
  const { medianToday, medianOverall } = props.overview
  const overall = `gesamt ${formatSeconds(medianOverall)}`
  return medianToday === null ? `Median ${overall}` : `Median heute ${formatSeconds(medianToday)} · ${overall}`
})
</script>

<template>
  <button type="button" class="tile" :class="{ selected }" :aria-pressed="selected" @click="$emit('select')">
    <span class="label">{{ CATEGORY_LABELS[overview.category] }}</span>
    <template v-if="overview.hasData">
      <template v-if="overview.today === 'compared'">
        <span class="value" :class="direction">{{ ARROW[direction] }} {{ formatChange(overview.change) }}</span>
        <span class="sub">{{ DIRECTION_TEXT[direction] }}</span>
      </template>
      <template v-else>
        <span class="value">–</span>
        <span class="sub">{{ TODAY_TEXT[overview.today] }}</span>
      </template>
      <span class="bottom">
        <span class="medians">{{ medians }}</span>
        <Sparkline :values="overview.trend" />
      </span>
    </template>
    <span v-else-if="!overview.ear" class="empty">Noch keine Daten</span>
    <span v-if="overview.ear" class="ear">
      Gehör: {{ formatPercent(overview.ear.overall) }} richtig
      <template v-if="overview.ear.today !== null"> · heute {{ formatPercent(overview.ear.today) }}</template>
    </span>
  </button>
</template>

<style scoped>
.tile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.2rem;
  padding: 0.9rem 1rem;
  border-radius: 12px;
  text-align: left;
  min-height: 140px;
}
.tile.selected {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}
.label {
  font-size: 0.95rem;
  color: var(--muted);
}
.value {
  font-size: 1.9rem;
  font-weight: 600;
}
.sub {
  font-size: 0.85rem;
  color: var(--muted);
}
.bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.25rem 0.5rem;
  margin-top: auto;
}
.value.faster {
  color: #006c10;
}
.value.slower {
  color: var(--error);
}
.medians {
  font-size: 0.85rem;
  color: var(--muted);
}
.ear {
  font-size: 0.85rem;
  color: var(--muted);
}
.empty {
  margin-top: auto;
  color: var(--muted);
}
</style>
