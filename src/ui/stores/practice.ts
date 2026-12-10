import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import {
  type Answer,
  type Category,
  type ExerciseFilters,
  type AnswerMode,
  type Programme,
  type Prompt,
  type SelectionMode,
  type Task,
  CATEGORIES,
  exerciseFor,
  tasksFor,
} from '@/exercises'
import type { AttemptRecord } from '@/storage'
import { PracticeSession, type SessionPhase, type SessionSnapshot, atLoudness, solutionPerformance } from '@/session'
import { createWakeLock } from '../composables/useWakeLock'
import type { PracticeMode } from '../categories'
import { inputHub, sound, storage } from '../services'
import { useSettingsStore } from './settings'
import { plainCopy } from '../plainCopy'

/** The mix uses each category's own last filters; only the categories and selection are chosen here. */
export interface MixSettings {
  categories: Category[]
  selection: SelectionMode
}

export const DEFAULT_MIX: MixSettings = { categories: [...CATEGORIES], selection: 'random' }

const settingsKey = (mode: PracticeMode) => `filters:${mode}`
const PROGRAMME_SELECTION_KEY = 'programme-selection'
const PROGRAMME_ANSWER_KEY = 'programme-answer'

/** Silence between my own answer and the solution, so the two are heard as separate. */
const ANSWER_PAUSE_MS = 700
/** Ear training: a short silence before a new task, so it is not heard as part of the last. */
const NEW_TASK_DELAY_MS = 400
/** Ear training: after a mistake the task is played again, unless I keep playing. */
const REPLAY_DELAY_MS = 900

export type Playback = 'solution' | 'answer' | 'both'

/** Connects a PracticeSession with the input hub, storage and screen wake lock. */
export const usePracticeStore = defineStore('practice', () => {
  const snapshot = shallowRef<SessionSnapshot | null>(null)
  const isActive = computed(() => snapshot.value !== null)
  let session: PracticeSession | null = null
  let cleanup: (() => void)[] = []
  const wakeLock = createWakeLock()
  const playing = ref(false)
  sound.onPlayingChange((value) => (playing.value = value))
  /** Every new playback or stop increments it, so an older playback does not continue. */
  let playbackId = 0
  let pendingPlayback: ReturnType<typeof setTimeout> | null = null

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
    return tasksFor(category, filters)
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

  async function loadProgrammeSelection(): Promise<SelectionMode> {
    return (await storage.settings.get<SelectionMode>(PROGRAMME_SELECTION_KEY)) ?? 'random'
  }

  async function loadProgrammeAnswer(): Promise<AnswerMode> {
    return (await storage.settings.get<AnswerMode>(PROGRAMME_ANSWER_KEY)) ?? 'play'
  }

  /** A programme brings its own filters; only how tasks are chosen and answered is up to me. */
  async function startProgramme(programme: Programme, selection: SelectionMode, answer: AnswerMode = 'play') {
    await storage.settings.put(PROGRAMME_SELECTION_KEY, selection)
    await storage.settings.put(PROGRAMME_ANSWER_KEY, answer)
    const tasks = programme.parts.flatMap((part) => generateTasks(part.category, { ...part.filters, selection, answer }))
    await run(tasks, selection, [...new Set(programme.parts.map((part) => part.category))])
  }

  /** "Anpassen": a programme's filters become my own filters of that category. */
  async function adoptFilters(category: Category, filters: ExerciseFilters) {
    await storage.settings.put(settingsKey(category), plainCopy(filters))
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
    let previous: SessionSnapshot | null = null
    cleanup = [
      // Registered before the session: a key cancels a pending replay, but not the one its own mistake asks for.
      inputHub.subscribe((event) => {
        if (event.type === 'on' && snapshot.value?.phase === 'running') stopSound()
      }),
      current.subscribe((s) => {
        snapshot.value = s
        onSnapshot(s, previous)
        previous = s
      }),
      inputHub.subscribe((event) => current.handleInput(event)),
    ]
    void wakeLock.enable()
  }

  function onSnapshot(s: SessionSnapshot, previous: SessionSnapshot | null) {
    const phase: SessionPhase | null = previous?.phase ?? null
    if (s.phase === 'result' && phase !== 'result') {
      if (useSettingsStore().settings.autoPlaySolution) void play('both')
      return
    }
    if ((s.phase !== 'result' && phase === 'result') || s.phase === 'paused') stopSound()
    if (s.phase !== 'running' || s.prompt.kind !== 'listen') return
    if (s.prompt !== previous?.prompt) playLater(s.prompt, NEW_TASK_DELAY_MS)
    else if (s.listenAgain > previous.listenAgain) playLater(s.prompt, REPLAY_DELAY_MS)
  }

  function playLater(prompt: Prompt & { kind: 'listen' }, ms: number) {
    stopSound()
    const id = playbackId
    pendingPlayback = setTimeout(() => {
      pendingPlayback = null
      if (id === playbackId) void sound.play(prompt.performance)
    }, ms)
  }

  /** Ear training: "Nochmal anhören". */
  function listen() {
    const prompt = snapshot.value?.prompt
    if (prompt?.kind !== 'listen') return
    stopSound()
    void sound.play(prompt.performance)
  }

  /**
   * Result page: the solution, my own answer from the piano, or both – my answer
   * first, as it is still in my ear, then the solution to compare it with.
   */
  async function play(which: Playback) {
    stopSound()
    const id = playbackId
    const result = snapshot.value?.result
    const current = session
    if (!result || !current) return
    const answer = () => sound.play(atLoudness(current.answerPerformance(), answerLevel()), 1)
    const solution = () => sound.play(solutionPerformance(result.solution))
    if (which === 'answer') return answer()
    if (which === 'solution' || !result.hasOwnAnswer) return solution()
    await answer()
    if (id !== playbackId) return
    await new Promise((resolve) => setTimeout(resolve, ANSWER_PAUSE_MS))
    if (id !== playbackId) return
    await solution()
  }

  /** "Meine Antwort" is brought to its own level, independent of the app's volume. */
  function answerLevel(): number {
    return useSettingsStore().settings.answerVolume / 100
  }

  function stopSound() {
    playbackId++
    if (pendingPlayback !== null) clearTimeout(pendingPlayback)
    pendingPlayback = null
    sound.stop()
  }

  function stop() {
    stopSound()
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
    loadProgrammeSelection,
    loadProgrammeAnswer,
    startProgramme,
    adoptFilters,
    stop,
    pause: () => session?.pause(),
    resume: () => session?.resume(),
    skipInvalid: () => session?.skipInvalid(),
    giveUp: () => session?.giveUp(),
    answer: (answer: Answer) => session?.answer(answer),
    continueAfterSolution: () => session?.continue(),
    playing,
    play,
    listen,
    stopSound,
  }
})
