<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { Category, ExerciseFilters } from '@/exercises'
import { joinNames } from '@/theory'
import FilterPanel from '../components/FilterPanel.vue'
import PianoKeyboard, { type KeyMark } from '../components/PianoKeyboard.vue'
import PromptView from '../components/PromptView.vue'
import { CATEGORY_LABELS } from '../categories'
import { useMidiStore } from '../stores/midi'
import { usePracticeStore } from '../stores/practice'
import { useSettingsStore } from '../stores/settings'
import type { StaffStatus } from '../notation/renderStaff'

const route = useRoute()
const category = computed(() => route.params.category as Category)
const practice = usePracticeStore()
const midi = useMidiStore()
const { settings } = useSettingsStore()

const filters = ref<ExerciseFilters | null>(null)
const taskCount = computed(() => (filters.value ? practice.generateTasks(category.value, filters.value).length : 0))

onMounted(async () => {
  filters.value = await practice.loadFilters(category.value)
})
onBeforeUnmount(() => practice.stop())
watch(category, async (value) => {
  practice.stop()
  filters.value = await practice.loadFilters(value)
})

async function start() {
  if (filters.value && taskCount.value > 0) await practice.start(category.value, filters.value)
}

const snapshot = computed(() => practice.snapshot)

const status = computed<StaffStatus>(() => {
  if (snapshot.value?.phase === 'success') return 'success'
  if (snapshot.value?.showingError) return 'error'
  return 'neutral'
})

const keyMarks = computed(() => {
  const marks: Partial<Record<number, KeyMark>> = {}
  for (const key of snapshot.value?.solution?.midi ?? []) marks[key] = 'solution'
  return marks
})

const solutionNames = computed(() => {
  const solution = snapshot.value?.solution
  return solution ? joinNames(solution.pitches, settings.naming) : ''
})

function formatSeconds(ms: number | null): string {
  return ms === null ? '–' : `${(ms / 1000).toFixed(2).replace('.', ',')} s`
}
</script>

<template>
  <div class="practice">
    <div v-if="!snapshot" class="setup">
      <div class="setup-filters">
        <h2>{{ CATEGORY_LABELS[category] }}</h2>
        <FilterPanel
          v-if="filters"
          v-model="filters"
          :category="category"
          :defaults="practice.defaultFilters(category)"
        />
      </div>
      <div class="setup-start">
        <button class="start-button" :disabled="taskCount === 0" @click="start">Start</button>
        <p class="count" :class="{ empty: taskCount === 0 }">
          {{ taskCount === 0 ? 'Keine Aufgaben für diese Auswahl' : `${taskCount} ${taskCount === 1 ? 'Aufgabe' : 'Aufgaben'}` }}
        </p>
      </div>
    </div>

    <template v-else>
      <div class="toolbar">
        <span class="stat">Erledigt: <strong>{{ snapshot.completed }}</strong></span>
        <span class="stat">Letzte Zeit: <strong>{{ formatSeconds(snapshot.lastTimeMs) }}</strong></span>
        <span class="stat">Fehler: <strong>{{ snapshot.errors }}</strong></span>
        <span class="spacer" />
        <template v-if="snapshot.phase !== 'solution'">
          <button v-if="snapshot.phase === 'paused'" class="primary" @click="practice.resume()">Fortsetzen</button>
          <button v-else @click="practice.pause()">Pause</button>
          <button @click="practice.skipInvalid()" title="Unterbrechung – zählt nicht">Ungültig</button>
          <button @click="practice.giveUp()" title="Zählt als Fehlversuch">Weiß ich nicht</button>
        </template>
        <button class="danger" @click="practice.stop()">Beenden</button>
      </div>

      <div class="stage">
        <div v-if="snapshot.phase === 'paused'" class="paused">Pause – die Uhr steht.</div>
        <PromptView v-else :prompt="snapshot.prompt" :status="status" />
      </div>

      <div v-if="snapshot.phase === 'solution'" class="solution">
        <span>Lösung: <strong>{{ solutionNames }}</strong></span>
        <button class="primary large" @click="practice.continueAfterSolution()">Weiter</button>
      </div>

      <PianoKeyboard
        v-if="settings.showKeyboard || snapshot.phase === 'solution'"
        class="keys"
        :pressed="midi.held"
        :marks="keyMarks"
        :interactive="true"
        @press="midi.pressVirtual"
        @release="midi.releaseVirtual"
      />
    </template>
  </div>
</template>

<style scoped>
.practice {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  height: 100%;
}
.setup {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(340px, 560px) 1fr;
  gap: 2rem;
}
.setup-filters {
  overflow-y: auto;
  padding-right: 0.5rem;
}
.setup-filters h2 {
  margin: 0 0 0.5rem;
}
.setup-start {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}
.start-button {
  width: clamp(160px, 26vmin, 240px);
  height: clamp(160px, 26vmin, 240px);
  border-radius: 50%;
  border: none;
  background: var(--start);
  color: #fff;
  font-size: clamp(1.8rem, 5vmin, 2.6rem);
  font-weight: 700;
  letter-spacing: 0.04em;
  justify-content: center;
  box-shadow: 0 10px 28px rgba(200, 40, 30, 0.35);
  transition: transform 0.1s, box-shadow 0.1s;
}
.start-button:active:not(:disabled) {
  transform: scale(0.96);
  box-shadow: 0 4px 12px rgba(200, 40, 30, 0.35);
}
.start-button:disabled {
  background: #c9c4bc;
  box-shadow: none;
}
.count {
  margin: 0;
  font-size: 1.1rem;
  color: var(--muted);
}
.count.empty {
  color: var(--error);
}
@media (max-width: 800px) {
  .setup {
    grid-template-columns: 1fr;
  }
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.stat {
  color: var(--muted);
}
.stat strong {
  color: var(--text);
}
.spacer {
  flex: 1;
}
.stage {
  flex: 1;
  min-height: 0;
}
.paused {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  color: var(--muted);
}
.solution {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
  font-size: 1.5rem;
}
.keys {
  flex-shrink: 0;
}
</style>
