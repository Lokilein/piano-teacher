import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import {
  type Category,
  type ExerciseFilters,
  type SelectionMode,
  type Task,
  CATEGORIES,
  exerciseFor,
} from '@/exercises'
import type { AttemptRecord } from '@/storage'
import { PracticeSession, type SessionSnapshot } from '@/session'
import { createWakeLock } from '../composables/useWakeLock'
import type { PracticeMode } from '../categories'
import { inputHub, storage } from '../services'
import { useSettingsStore } from './settings'
import { plainCopy } from '../plainCopy'

/** The mix uses each category's own last filters; only the categories and selection are chosen here. */
export interface MixSettings {
  categories: Category[]
  selection: SelectionMode
}

export const DEFAULT_MIX: MixSettings = { categories: [...CATEGORIES], selection: 'random' }

const settingsKey = (mode: PracticeMode) => `filters:${mode}`

/** Connects a PracticeSession with the input hub, storage and screen wake lock. */
export const usePracticeStore = defineStore('practice', () => {
  const snapshot = shallowRef<SessionSnapshot | null>(null)
  const isActive = computed(() => snapshot.value !== null)
  let session: PracticeSession | null = null
  let cleanup: (() => void)[] = []
  const wakeLock = createWakeLock()

  function defaultFilters(category: Category): ExerciseFilters {
    return plainCopy(exerciseFor(category).defaultFilters)
  }

  async function loadFilters(category: Category): Promise<ExerciseFilters> {
    const stored = await storage.settings.get<Partial<ExerciseFilters>>(settingsKey(category))
    return { ...defaultFilters(category), ...stored }
  }

  async function loadMixSettings(): Promise<MixSettings> {
    const stored = await storage.settings.get<Partial<MixSettings>>(settingsKey('mix'))
    return { ...plainCopy(DEFAULT_MIX), ...stored }
  }

  async function loadAllFilters(): Promise<Record<Category, ExerciseFilters>> {
    const entries = await Promise.all(CATEGORIES.map(async (c) => [c, await loadFilters(c)] as const))
    return Object.fromEntries(entries) as Record<Category, ExerciseFilters>
  }

  function generateTasks(category: Category, filters: ExerciseFilters): Task[] {
    return exerciseFor(category).generate(filters)
  }

  function generateMixTasks(mix: MixSettings, filtersByCategory: Record<Category, ExerciseFilters>): Task[] {
    return mix.categories.flatMap((category) => generateTasks(category, filtersByCategory[category]))
  }

  async function start(category: Category, filters: ExerciseFilters) {
    await storage.settings.put(settingsKey(category), plainCopy(filters))
    await run(generateTasks(category, filters), filters.selection, [category])
  }

  async function startMix(mix: MixSettings) {
    await storage.settings.put(settingsKey('mix'), plainCopy(mix))
    await run(generateMixTasks(mix, await loadAllFilters()), mix.selection, mix.categories)
  }

  async function run(tasks: Task[], selection: SelectionMode, categories: Category[]) {
    stop()
    const history: AttemptRecord[] = (await Promise.all(categories.map((c) => storage.attempts.byCategory(c)))).flat()
    session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection,
      history,
      record: (attempt) => storage.attempts.add(attempt),
      now: () => performance.now(),
      schedule: (callback, ms) => void setTimeout(callback, ms),
      random: Math.random,
      policy: useSettingsStore().problemPolicy(),
      showResult: useSettingsStore().settings.showResult,
    })
    const current = session
    cleanup = [
      current.subscribe((s) => (snapshot.value = s)),
      inputHub.subscribe((event) => current.handleInput(event)),
    ]
    void wakeLock.enable()
  }

  function stop() {
    cleanup.forEach((fn) => fn())
    cleanup = []
    session = null
    snapshot.value = null
    void wakeLock.disable()
  }

  return {
    snapshot,
    isActive,
    defaultFilters,
    loadFilters,
    loadMixSettings,
    loadAllFilters,
    generateTasks,
    generateMixTasks,
    start,
    startMix,
    stop,
    pause: () => session?.pause(),
    resume: () => session?.resume(),
    skipInvalid: () => session?.skipInvalid(),
    giveUp: () => session?.giveUp(),
    continueAfterSolution: () => session?.continue(),
  }
})
