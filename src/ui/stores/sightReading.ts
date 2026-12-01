import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { type PieceSettings, LEVELS, generatePiece, piecePerformance } from '@/exercises'
import { SightReadingSession, type SightReadingSnapshot, atLoudness } from '@/session'
import { createWakeLock } from '../composables/useWakeLock'
import { inputHub, sound, storage } from '../services'
import { plainCopy } from '../plainCopy'
import { useSettingsStore } from './settings'

export interface SightReadingSettings extends PieceSettings {
  /** Tempo of the model solution, in quarter notes per minute. */
  bpm: number
}

export const DEFAULT_SIGHT_READING: SightReadingSettings = {
  measures: 2,
  timeSignatures: ['4/4'],
  hands: 'right',
  ...LEVELS[0].settings,
  bpm: 80,
}

const SETTINGS_KEY = 'sightReading'
/** Silence between my own playing and the model solution. */
const ANSWER_PAUSE_MS = 700

export type SightReadingPlayback = 'solution' | 'answer' | 'both'

/** Connects a SightReadingSession with the input hub, the sound output and the wake lock. */
export const useSightReadingStore = defineStore('sightReading', () => {
  const snapshot = shallowRef<SightReadingSnapshot | null>(null)
  const isActive = computed(() => snapshot.value !== null)
  const playing = ref(false)
  sound.onPlayingChange((value) => (playing.value = value))
  let session: SightReadingSession | null = null
  let cleanup: (() => void)[] = []
  let playbackId = 0
  let bpm = DEFAULT_SIGHT_READING.bpm
  const wakeLock = createWakeLock()

  async function loadSettings(): Promise<SightReadingSettings> {
    const stored = await storage.settings.get<Partial<SightReadingSettings>>(SETTINGS_KEY)
    return { ...plainCopy(DEFAULT_SIGHT_READING), ...stored }
  }

  async function start(settings: SightReadingSettings) {
    stop()
    await storage.settings.put(SETTINGS_KEY, plainCopy(settings))
    const pieceSettings = plainCopy(settings)
    bpm = settings.bpm
    const current = new SightReadingSession({ generate: () => generatePiece(pieceSettings, Math.random), now: () => performance.now() })
    session = current
    let previous: SightReadingSnapshot | null = null
    cleanup = [
      current.subscribe((s) => {
        snapshot.value = s
        if (s.phase === 'result' && previous?.phase !== 'result' && useSettingsStore().settings.autoPlaySolution) void play('both')
        if (s.phase !== 'result' && previous?.phase === 'result') stopSound()
        previous = s
      }),
      inputHub.subscribe((event) => current.handleInput(event)),
    ]
    void wakeLock.enable()
  }

  /** My own playing first, as it is still in my ear, then the model solution to compare. */
  async function play(which: SightReadingPlayback) {
    stopSound()
    const id = playbackId
    const current = session
    const piece = snapshot.value?.piece
    if (!current || !piece) return
    const answer = current.answerPerformance()
    const playAnswer = () => sound.play(atLoudness(answer, useSettingsStore().settings.answerVolume / 100), 1)
    const playSolution = () => sound.play(piecePerformance(piece, bpm))
    if (which === 'answer') return playAnswer()
    if (which === 'solution' || answer.length === 0) return playSolution()
    await playAnswer()
    if (id !== playbackId) return
    await new Promise((resolve) => setTimeout(resolve, ANSWER_PAUSE_MS))
    if (id !== playbackId) return
    await playSolution()
  }

  function stopSound() {
    playbackId++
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
    playing,
    loadSettings,
    start,
    stop,
    play,
    stopSound,
    next: () => session?.next(),
    repeat: () => session?.repeat(),
  }
})
