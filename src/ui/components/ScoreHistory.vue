<script setup lang="ts">
import { computed, ref } from 'vue'
import { type SightReadingMode, scoreHistory } from '@/session'
import type { PieceRecord } from '@/storage'
import { parseKeyId, keyName } from '@/theory'
import ScoreChart from './stats/ScoreChart.vue'
import SegmentedControl from './SegmentedControl.vue'
import { formatDay } from '../format'
import { HANDS_LABELS } from '../sightReadingText'
import { useSettingsStore } from '../stores/settings'
import type { Hands } from '@/exercises'

/**
 * The small, separate history of "Vom Blatt spielen": how the score develops.
 * The two modes are scored differently, so each has its own history.
 */
const props = defineProps<{ records: readonly PieceRecord[]; initialMode: SightReadingMode }>()
const { settings } = useSettingsStore()

const mode = ref<SightReadingMode>(props.initialMode)
const includeRepeats = ref(false)
const history = computed(() => scoreHistory(props.records, { mode: mode.value, includeRepeats: includeRepeats.value }))

const modes = [
  { value: 'wait' as const, label: 'Warten' },
  { value: 'playThrough' as const, label: 'Durchspielen' },
]

function describe(record: PieceRecord): string {
  const level = record.level === null ? 'Eigene' : `Stufe ${record.level}`
  return `${level} · ${keyName(parseKeyId(record.keyId), settings.naming)} · ${record.timeSignature} · ${HANDS_LABELS[record.hands as Hands]}`
}
</script>

<template>
  <section class="history">
    <div class="header">
      <h3>Verlauf</h3>
      <SegmentedControl v-model="mode" :options="modes" aria-label="Verlauf für Modus" />
    </div>
    <p v-if="history.count === 0" class="empty">Noch keine Stücke in diesem Modus.</p>
    <template v-else>
      <ScoreChart :days="history.days" :overall="history.overall" />
      <label class="repeats"><input v-model="includeRepeats" type="checkbox" /> Wiederholungen mitzählen</label>
      <h4>Letzte Stücke</h4>
      <table class="data-table">
        <tbody>
          <tr v-for="record in history.recent" :key="record.id">
            <td>{{ formatDay(record.day) }}</td>
            <td>{{ describe(record) }}<span v-if="record.repeat" class="repeat"> · Wiederholung</span></td>
            <td class="num"><strong>{{ record.score }}</strong></td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<style scoped>
.history {
  width: 100%;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}
h3,
h4 {
  margin: 0;
}
h4 {
  margin-top: 1rem;
  font-size: 0.95rem;
}
.empty,
.repeat {
  color: var(--muted);
}
.repeats {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
  font-size: 0.9rem;
  color: var(--muted);
}
</style>
