<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { type AnswerMode, type Category, type ExerciseFilters, type SelectionMode, programmeById, solutionKeys } from '@/exercises'
import FilterPanel from '../components/FilterPanel.vue'
import MixPanel from '../components/MixPanel.vue'
import ProgrammePanel from '../components/ProgrammePanel.vue'
import { programmeTitle } from '../programmeText'
import PianoKeyboard, { type KeyMark } from '../components/PianoKeyboard.vue'
import PromptView from '../components/PromptView.vue'
import AnswerPad from '../components/AnswerPad.vue'
import ResultPanel from '../components/ResultPanel.vue'
import { formatSeconds } from '../format'
import { CATEGORY_LABELS, type PracticeMode } from '../categories'
import { useMidiStore } from '../stores/midi'
import { type MixSettings, usePracticeStore } from '../stores/practice'
import { useSettingsStore } from '../stores/settings'
import type { StaffStatus } from '../notation/renderStaff'

const route = useRoute()
/** A ready-made programme, or my own settings of one category or the mix. */
const programme = computed(() => (route.params.id ? programmeById(String(route.params.id)) : null))
const mode = computed(() => (route.params.category as PracticeMode | undefined) ?? null)
const category = computed(() => (mode.value === null || mode.value === 'mix' ? null : (mode.value as Category)))
const title = computed(() => (programme.value ? programmeTitle(programme.value, settings.naming) : CATEGORY_LABELS[mode.value ?? 'mix']))
/** The category of the current task is shown when tasks come from several categories. */
const showsCategory = computed(() => mode.value === 'mix' || (programme.value?.parts.length ?? 0) > 1)
const practice = usePracticeStore()
const midi = useMidiStore()
const { settings } = useSettingsStore()

const filters = ref<ExerciseFilters | null>(null)
const mix = ref<MixSettings | null>(null)
const allFilters = ref<Record<Category, ExerciseFilters> | null>(null)
const programmeSelection = ref<SelectionMode>('random')
const programmeAnswer = ref<AnswerMode>('play')

const taskCount = computed(() => {
  if (programme.value) {
    return programme.value.parts.reduce(
      (sum, part) => sum + practice.generateTasks(part.category, { ...part.filters, answer: programmeAnswer.value }).length,
      0,
    )
  }
  if (category.value && filters.value) return practice.generateTasks(category.value, filters.value).length
  if (mix.value && allFilters.value) return practice.generateMixTasks(mix.value, allFilters.value).length
  return 0
})

async function load() {
  practice.stop()
  filters.value = null
  mix.value = null
  if (programme.value) {
    programmeSelection.value = await practice.loadProgrammeSelection()
    programmeAnswer.value = await practice.loadProgrammeAnswer()
  } else if (category.value) {
    filters.value = await practice.loadFilters(category.value)
  } else {
    allFilters.value = await practice.loadAllFilters()
    mix.value = await practice.loadMixSettings()
  }
}

onMounted(load)
onBeforeUnmount(() => practice.stop())
watch(() => route.fullPath, load)

async function start() {
  if (taskCount.value === 0) return
  if (programme.value) await practice.startProgramme(programme.value, programmeSelection.value, programmeAnswer.value)
  else if (category.value && filters.value) await practice.start(category.value, filters.value)
  else if (mix.value) await practice.startMix(mix.value)
}

const snapshot = computed(() => practice.snapshot)

const status = computed<StaffStatus>(() => {
  if (snapshot.value?.phase === 'success') return 'success'
  if (snapshot.value?.showingError) return 'error'
  return 'neutral'
})

const keyMarks = computed(() => {
  const marks: Partial<Record<number, KeyMark>> = {}
  const result = snapshot.value?.result
  if (result) {
    // After a correct answer the keys actually played are shown, otherwise the solution.
    const keys = result.outcome === 'correct' ? result.playedKeys : solutionKeys(result.solution)
    for (const key of keys) marks[key] = result.outcome === 'correct' ? 'correct' : 'solution'
    return marks
  }
  // Keys of the current run stay marked, so a chord can be clicked note by note.
  for (const key of snapshot.value?.progress?.keys ?? []) marks[key] = 'correct'
  return marks
})

/** Hands on the computer keyboard: Enter or space continue on the result page. */
function onKeydown(event: KeyboardEvent) {
  if (snapshot.value?.phase !== 'result' || (event.key !== 'Enter' && event.key !== ' ')) return
  event.preventDefault()
  practice.continueAfterSolution()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

</script>

<template>
  <div class="practice">
    <div v-if="!snapshot" class="setup">
      <div class="setup-filters">
        <RouterLink to="/" class="back">‹ Übersicht</RouterLink>
        <h2>{{ title }}</h2>
        <ProgrammePanel
          v-if="programme"
          v-model:selection="programmeSelection"
          v-model:answer="programmeAnswer"
          :programme="programme"
        />
        <p v-else-if="route.params.id" class="count empty">Dieses Programm gibt es nicht (mehr).</p>
        <FilterPanel
          v-else-if="category && filters"
          :key="category"
          v-model="filters"
          :category="category"
          :defaults="practice.defaultFilters(category)"
        />
        <MixPanel v-else-if="mix" v-model="mix" />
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
        <span v-if="showsCategory" class="stat"><strong>{{ CATEGORY_LABELS[snapshot.task.category] }}</strong></span>
        <span class="stat">Erledigt: <strong>{{ snapshot.completed }}</strong></span>
        <span v-if="snapshot.prompt.kind !== 'listen'" class="stat">Letzte Zeit: <strong>{{ formatSeconds(snapshot.lastTimeMs) }}</strong></span>
        <span class="stat">Fehler: <strong>{{ snapshot.errors }}</strong></span>
        <span class="spacer" />
        <template v-if="snapshot.phase !== 'result'">
          <button v-if="snapshot.phase === 'paused'" class="primary" @click="practice.resume()">Fortsetzen</button>
          <button v-else @click="practice.pause()">Pause</button>
          <button @click="practice.skipInvalid()" title="Unterbrechung – zählt nicht">Ungültig</button>
          <button @click="practice.giveUp()" title="Zählt als Fehlversuch">Weiß ich nicht</button>
        </template>
        <button class="danger" @click="practice.stop()">Beenden</button>
      </div>

      <div class="stage">
        <div v-if="snapshot.phase === 'paused'" class="paused">Pause – die Uhr steht.</div>
        <ResultPanel
          v-else-if="snapshot.result"
          :result="snapshot.result"
          :playing="practice.playing"
          @play="practice.play"
          @stop="practice.stopSound()"
        />
        <PromptView
          v-else
          :prompt="snapshot.prompt"
          :status="status"
          :playing="practice.playing"
          :hide-names="snapshot.question !== null"
          :hide-sub="snapshot.question?.kind === 'spell' && snapshot.prompt.kind === 'scaleName'"
          @listen="practice.listen()"
        />
      </div>

      <AnswerPad
        v-if="snapshot.question && snapshot.phase !== 'result' && snapshot.phase !== 'paused'"
        class="answers"
        :question="snapshot.question"
        :errors="snapshot.errors"
        :disabled="snapshot.phase !== 'running'"
        @answer="practice.answer"
      />

      <!-- Outside the result panel and centred above the keys: never covered, and within reach of either hand. -->
      <div v-if="snapshot.phase === 'result'" class="continue">
        <button class="primary large" @click="practice.continueAfterSolution()">Weiter</button>
        <span class="hint">oder beliebige Taste am Piano</span>
      </div>

      <div v-if="snapshot.progress && snapshot.progress.total > 1 && snapshot.phase === 'running' && !snapshot.question" class="progress" aria-label="Fortschritt">
        <span
          v-for="i in snapshot.progress.total"
          :key="i"
          class="dot"
          :class="{ done: i <= snapshot.progress.done, error: snapshot.showingError }"
        />
      </div>


      <!-- Naming needs no keyboard; on the result page it shows the solution. -->
      <PianoKeyboard
        v-if="(settings.showKeyboard && !snapshot.question) || snapshot.phase === 'result'"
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
.back {
  color: var(--accent);
  text-decoration: none;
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
  overflow-y: auto;
}
.continue {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}
.continue button {
  min-width: min(320px, 40vw);
  justify-content: center;
}
.continue .hint {
  font-size: 0.85rem;
  color: var(--muted);
}
.paused {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  color: var(--muted);
}
.keys,
.answers {
  flex-shrink: 0;
}
.progress {
  display: flex;
  justify-content: center;
  gap: 0.6rem;
}
.dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--border);
  background: var(--surface);
}
.dot.done {
  background: var(--success);
  border-color: var(--success);
}
.dot.error {
  border-color: var(--error);
}
</style>
