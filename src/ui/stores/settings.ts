import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { NamingSystem } from '@/theory'
import { DEFAULT_PROBLEM_POLICY, type ProblemPolicy } from '@/session'
import { storage } from '../services'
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
  /** Category trends use only random-mode attempts by default (problem mode skews them). */
  trendsRandomOnly: boolean
  /** Play the solution (and my own answer) as soon as the result page appears. */
  autoPlaySolution: boolean
  /** The key last chosen in the learning path on the start page. */
  pathKeyId: string
}

const DEFAULTS: AppSettings = {
  naming: 'german',
  showNoteNames: false,
  showKeyboard: true,
  showResult: true,
  midiInputId: null,
  problemWindow: DEFAULT_PROBLEM_POLICY.window,
  errorWindow: DEFAULT_PROBLEM_POLICY.errorWindow,
  trendsRandomOnly: true,
  autoPlaySolution: true,
  pathKeyId: 'C:major',
}

const STORAGE_KEY = 'app'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<AppSettings>({ ...DEFAULTS })
  const loaded = ref(false)

  async function load() {
    const stored = await storage.settings.get<Partial<AppSettings>>(STORAGE_KEY)
    settings.value = { ...DEFAULTS, ...stored }
    loaded.value = true
  }

  watch(
    settings,
    (value) => {
      if (loaded.value) void storage.settings.put(STORAGE_KEY, plainCopy(value))
    },
    { deep: true },
  )

  function problemPolicy(): ProblemPolicy {
    return { ...DEFAULT_PROBLEM_POLICY, window: settings.value.problemWindow, errorWindow: settings.value.errorWindow }
  }

  return { settings, loaded, load, problemPolicy }
})
