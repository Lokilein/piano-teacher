import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { NamingSystem } from '@/theory'
import { DEFAULT_PROBLEM_POLICY, type ProblemPolicy } from '@/session'
import { sound, storage } from '../services'
import { plainCopy } from '../plainCopy'

export interface AppSettings {
  naming: NamingSystem
  /** Show the note name below the staff note. */
  showNoteNames: boolean
  /** Show the keyboard with the pressed keys below the staff. */
  showKeyboard: boolean
  midiInputId: string | null
  /** Last n attempts per task for problem cases; null = all. */
  problemWindow: number | null
  errorWindow: number
  /** Result page after every task; off = short green flash and straight on. */
  showResult: boolean
  /** Play the solution (and my own answer) as soon as the result page appears. */
  autoPlaySolution: boolean
  /** The keys last chosen in the learning path on the start page. */
  pathKeyIds: string[]
  /** Loudness of everything the app plays, in percent. */
  volume: number
  /** Loudness of the replay of my own answer (its loudest note), in percent. */
  answerVolume: number
  /**
   * Audible click in "Durchspielen", off by default: the beat is shown visually,
   * and a piano that is a USB audio device gets the click over the same cable.
   */
  metronomeClick: boolean
  /** Free play: the key used to spell the notes, and whether their names are shown. */
  freePlayKeyId: string
  freePlayNoteNames: boolean
}

const DEFAULTS: AppSettings = {
  naming: 'german',
  showNoteNames: false,
  showKeyboard: true,
  showResult: true,
  midiInputId: null,
  problemWindow: DEFAULT_PROBLEM_POLICY.window,
  errorWindow: DEFAULT_PROBLEM_POLICY.errorWindow,
  autoPlaySolution: true,
  pathKeyIds: ['C:major'],
  volume: 100,
  answerVolume: 100,
  metronomeClick: false,
  freePlayKeyId: 'C:major',
  freePlayNoteNames: true,
}

const STORAGE_KEY = 'app'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<AppSettings>({ ...DEFAULTS })
  const loaded = ref(false)

  async function load() {
    const stored = await storage.settings.get<Partial<AppSettings> & { pathKeyId?: string; trendsRandomOnly?: boolean }>(
      STORAGE_KEY,
    )
    // Before several keys could be chosen, only one was stored. The random-only filter
    // of the trends is gone: they compare every task with itself now.
    const { pathKeyId, trendsRandomOnly: _, ...rest } = stored ?? {}
    settings.value = { ...DEFAULTS, ...(pathKeyId ? { pathKeyIds: [pathKeyId] } : {}), ...rest }
    loaded.value = true
  }

  watch(
    settings,
    (value) => {
      if (loaded.value) void storage.settings.put(STORAGE_KEY, plainCopy(value))
    },
    { deep: true },
  )

  watch(() => settings.value.volume, (volume) => sound.setVolume(volume / 100), { immediate: true })

  function problemPolicy(): ProblemPolicy {
    return { ...DEFAULT_PROBLEM_POLICY, window: settings.value.problemWindow, errorWindow: settings.value.errorWindow }
  }

  return { settings, loaded, load, problemPolicy }
})
