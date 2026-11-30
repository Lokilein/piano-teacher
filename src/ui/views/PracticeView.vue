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
    <template v-if="!snapshot">
      <header class="setup-header">
        <h2>{{ CATEGORY_LABELS[category] }}</h2>
        <button class="primary large" :disabled="taskCount === 0" @click="start">Start</button>
      </header>
      <FilterPanel v-if="filters" v-model="filters" :category="category" :task-count="taskCount" />
    </template>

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
.setup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.setup-header h2 {
  margin: 0;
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
