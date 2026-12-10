<script setup lang="ts">
import { computed } from 'vue'
import type { CategoryOverview, TodayStatus } from '@/session'
import { CATEGORY_LABELS } from '../../categories'
import { formatChange, formatPercent, formatSeconds } from '../../format'
import Sparkline from './Sparkline.vue'

const props = defineProps<{ overview: CategoryOverview; selected: boolean }>()
defineEmits<{ select: [] }>()

const TODAY_TEXT: Record<TodayStatus, string> = {
  timed: 'Median heute',
  notPractised: 'Heute noch nicht geübt',
  notRandom: 'Heute nicht im Zufallsmodus',
  untimed: 'Heute ohne gemessene Zeit',
}

/** Faster is better: a negative change is shown as an improvement. */
const direction = computed(() => {
  const change = props.overview.change
  if (change === null || Math.round(change * 100) === 0) return 'same'
  return change < 0 ? 'faster' : 'slower'
})
</script>

<template>
  <button type="button" class="tile" :class="{ selected }" :aria-pressed="selected" @click="$emit('select')">
    <span class="label">{{ CATEGORY_LABELS[overview.category] }}</span>
    <template v-if="overview.hasData">
      <span class="value">{{ formatSeconds(overview.medianToday) }}</span>
      <span class="sub">
        {{ TODAY_TEXT[overview.today] }} · gesamt
        {{ formatSeconds(overview.medianOverall) }}
      </span>
      <span class="bottom">
        <span v-if="overview.medianToday === null" class="delta"></span>
        <span v-else class="delta" :class="direction">
          <template v-if="direction === 'faster'">▼ {{ formatChange(overview.change) }} schneller</template>
          <template v-else-if="direction === 'slower'">▲ {{ formatChange(overview.change) }} langsamer</template>
          <template v-else>● wie gesamt</template>
        </span>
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
.delta {
  white-space: nowrap;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--muted);
}
.delta.faster {
  color: #006c10;
}
.delta.slower {
  color: var(--error);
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
