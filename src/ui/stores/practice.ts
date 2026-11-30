import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { type Category, type ExerciseFilters, type Task, exerciseFor } from '@/exercises'
import { PracticeSession, type SessionSnapshot } from '@/session'
import { createWakeLock } from '../composables/useWakeLock'
import { inputHub, storage } from '../services'
import { useSettingsStore } from './settings'
import { plainCopy } from '../plainCopy'

const filterKey = (category: Category) => `filters:${category}`

/** Connects a PracticeSession with the input hub, storage and screen wake lock. */
export const usePracticeStore = defineStore('practice', () => {
  const snapshot = shallowRef<SessionSnapshot | null>(null)
  const isActive = computed(() => snapshot.value !== null)
  let session: PracticeSession | null = null
  let cleanup: (() => void)[] = []
  const wakeLock = createWakeLock()

  async function loadFilters(category: Category): Promise<ExerciseFilters> {
    const stored = await storage.settings.get<Partial<ExerciseFilters>>(filterKey(category))
    return { ...defaultFilters(category), ...stored }
  }

  function defaultFilters(category: Category): ExerciseFilters {
    return plainCopy(exerciseFor(category).defaultFilters)
  }

  function generateTasks(category: Category, filters: ExerciseFilters): Task[] {
    return exerciseFor(category).generate(filters)
  }

  async function start(category: Category, filters: ExerciseFilters) {
    stop()
    await storage.settings.put(filterKey(category), plainCopy(filters))
    const tasks = generateTasks(category, filters)
    session = new PracticeSession({
      tasks,
      exerciseFor: (task) => exerciseFor(task.category),
      selection: filters.selection,
      history: await storage.attempts.byCategory(category),
      record: (attempt) => storage.attempts.add(attempt),
      now: () => performance.now(),
      schedule: (callback, ms) => void setTimeout(callback, ms),
      random: Math.random,
      policy: useSettingsStore().problemPolicy(),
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
    loadFilters,
    defaultFilters,
    generateTasks,
    start,
    stop,
    pause: () => session?.pause(),
    resume: () => session?.resume(),
    skipInvalid: () => session?.skipInvalid(),
    giveUp: () => session?.giveUp(),
    continueAfterSolution: () => session?.continue(),
  }
})
