<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { type Category, CATEGORIES } from '@/exercises'
import {
  analyzeCategory,
  categoryOverview,
  dailyMedians,
  earOnly,
  evaluateTasks,
  hitRate,
  keyHeat,
  median,
  onlyRandom,
  practiceDays,
  slowestTasks,
  withoutEar,
} from '@/session'
import { type AttemptRecord, localDay } from '@/storage'
import { storage } from '../services'
import { useSettingsStore } from '../stores/settings'
import { CATEGORY_LABELS } from '../categories'
import { formatDay, formatPercent, formatSeconds } from '../format'
import { taskTitle } from '../taskText'
import '../components/stats/chartSetup'
import StatTile from '../components/stats/StatTile.vue'
import TrendChart from '../components/stats/TrendChart.vue'
import ChangeChart from '../components/stats/ChangeChart.vue'
import KeyHeatmap from '../components/stats/KeyHeatmap.vue'
import TaskTable from '../components/stats/TaskTable.vue'
import EarTable from '../components/stats/EarTable.vue'

const RANKING_SIZE = 5
const settingsStore = useSettingsStore()
const { settings } = settingsStore

const attempts = ref<AttemptRecord[] | null>(null)
onMounted(async () => (attempts.value = await storage.attempts.all()))

const category = ref<Category>('notes')
const day = ref<string>(localDay(new Date()))

const ofCategoryAll = computed(() => (attempts.value ?? []).filter((a) => a.category === category.value))
/** Times only come from reading tasks; ear training is right or wrong and shown on its own. */
const ofCategory = computed(() => withoutEar(ofCategoryAll.value))
const heard = computed(() => earOnly(ofCategoryAll.value))
/** Category-wide figures may leave out problem-case practice, which picks slow tasks on purpose. */
const forTrends = (list: readonly AttemptRecord[]) => (settings.trendsRandomOnly ? onlyRandom(list) : list)

const overviews = computed(() =>
  CATEGORIES.map((c) => categoryOverview(c, attempts.value ?? [], today, settings.trendsRandomOnly)),
)
const today = localDay(new Date())
/** Today is always selectable, even before practising; earlier days only if practised. */
const days = computed(() => [today, ...practiceDays(ofCategoryAll.value).reverse().filter((d) => d !== today)])

// Choose the most practised category first.
watch(attempts, (list) => {
  const counts = CATEGORIES.map((c) => (list ?? []).filter((a) => a.category === c).length)
  if (Math.max(...counts) > 0) category.value = CATEGORIES[counts.indexOf(Math.max(...counts))]
})

const trend = computed(() => {
  const list = forTrends(ofCategory.value)
  const timed = list.filter((a) => !a.gaveUp && a.timeMs !== null).map((a) => a.timeMs!)
  return { days: dailyMedians(list), overall: median(timed) }
})

const tasks = computed(() => evaluateTasks(ofCategory.value, day.value))
const onDay = computed(() => tasks.value.filter((t) => t.day !== null))
/** With few tasks both lists share them out, so no task is "slowest" and "fastest" at once. */
const ranking = computed(() => {
  const all = slowestTasks(tasks.value)
  const slow = all.slice(0, Math.min(RANKING_SIZE, Math.ceil(all.length / 2)))
  const fast = [...all].reverse().slice(0, Math.min(RANKING_SIZE, Math.floor(all.length / 2)))
  return { slow, fast }
})
const problems = computed(() =>
  analyzeCategory(ofCategory.value, tasks.value.map((t) => t.taskId), settingsStore.problemPolicy()),
)
const heat = computed(() => keyHeat(ofCategory.value))
const earTasks = computed(() => evaluateTasks(heard.value, day.value))
const earProblems = computed(() =>
  analyzeCategory(heard.value, earTasks.value.map((t) => t.taskId), settingsStore.problemPolicy()),
)
const earHits = computed(() => ({
  day: hitRate(heard.value.filter((a) => a.day === day.value)),
  overall: hitRate(heard.value),
}))
const dayLabel = computed(() => formatDay(day.value))
</script>

<template>
  <div class="stats">
    <p v-if="attempts === null">Lade …</p>
    <div v-else-if="attempts.length === 0" class="empty">
      <h2>Auswertung</h2>
      <p>Noch keine Daten. Übe eine Runde, dann siehst du hier deine Zeiten.</p>
      <RouterLink to="/" class="button">Zum Üben</RouterLink>
    </div>

    <template v-else>
      <div class="filter-row">
        <h2>Auswertung</h2>
        <label>
          Übungstag
          <select v-model="day">
            <option v-for="d in days" :key="d" :value="d">{{ formatDay(d) }}</option>
          </select>
        </label>
        <label class="check">
          <input v-model="settings.trendsRandomOnly" type="checkbox" />
          Kategorie-Werte nur aus dem Zufallsmodus
        </label>
      </div>

      <div class="tiles">
        <StatTile
          v-for="overview in overviews"
          :key="overview.category"
          :overview="overview"
          :selected="overview.category === category"
          @select="category = overview.category"
        />
      </div>

      <p v-if="ofCategoryAll.length === 0" class="empty">In „{{ CATEGORY_LABELS[category] }}“ hast du noch nicht geübt.</p>
      <template v-if="ofCategory.length > 0">
        <div class="row">
          <section class="card wide">
            <h3>{{ CATEGORY_LABELS[category] }}: Median je Übungstag</h3>
            <TrendChart v-if="trend.days.length > 0" :days="trend.days" :overall="trend.overall" />
            <p v-else class="muted">Keine Zeiten aus dem Zufallsmodus. Schalte oben den Filter aus, um alle Versuche zu sehen.</p>
          </section>
          <section class="card">
            <h3>Langsamste Aufgaben</h3>
            <ol class="ranking">
              <li v-for="t in ranking.slow" :key="t.taskId">
                <span>{{ taskTitle(t.taskId, settings.naming) }}</span>
                <span class="num">{{ formatSeconds(t.overall.median) }}</span>
              </li>
            </ol>
            <h3 v-if="ranking.fast.length > 0">Schnellste Aufgaben</h3>
            <ol class="ranking">
              <li v-for="t in ranking.fast" :key="t.taskId">
                <span>{{ taskTitle(t.taskId, settings.naming) }}</span>
                <span class="num">{{ formatSeconds(t.overall.median) }}</span>
              </li>
            </ol>
          </section>
        </div>

        <section class="card">
          <h3>Veränderung je Aufgabe: {{ dayLabel }} gegen gesamt</h3>
          <ChangeChart :tasks="onDay" :day-label="dayLabel" />
        </section>

        <section v-if="heat.byKey.size + heat.byPitchClass.size > 0" class="card">
          <h3>Reaktionszeit je Taste</h3>
          <KeyHeatmap :heat="heat" />
        </section>

        <section class="card">
          <h3>Alle Aufgaben</h3>
          <p class="muted">
            {{ tasks.length }} Aufgaben · Fehlerquote gesamt
            {{ formatPercent(ofCategory.filter((a) => a.gaveUp || a.errors > 0).length / ofCategory.length) }}
          </p>
          <TaskTable :tasks="tasks" :problems="problems" :day-label="dayLabel" />
        </section>
      </template>

      <section v-if="heard.length > 0" class="card">
        <h3>{{ CATEGORY_LABELS[category] }} nach Gehör</h3>
        <p class="muted">
          Beim ersten Versuch richtig: {{ dayLabel }}
          {{ earHits.day === null ? '–' : formatPercent(earHits.day) }} · gesamt {{ formatPercent(earHits.overall!) }}
        </p>
        <EarTable :tasks="earTasks" :problems="earProblems" :day-label="dayLabel" />
      </section>
    </template>
  </div>
</template>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding-bottom: 2rem;
}
h2 {
  margin: 0;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.5rem;
}
.filter-row h2 {
  margin-right: auto;
}
.filter-row label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}
.row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 1rem;
}
.card {
  padding: 1rem 1.25rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  min-width: 0;
}
.card h3 {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
}
.card h3 + .ranking + h3 {
  margin-top: 1rem;
}
.ranking {
  margin: 0;
  padding-left: 1.4rem;
  font-size: 0.92rem;
}
.ranking li {
  padding: 0.2rem 0;
}
.ranking li span:first-child {
  display: inline-block;
  max-width: calc(100% - 4.5rem);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.ranking .num {
  float: right;
  font-variant-numeric: tabular-nums;
}
.muted,
.empty {
  color: var(--muted);
}
</style>
