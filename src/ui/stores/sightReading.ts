import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { type PieceSettings, LEVELS, generatePiece, matchingLevel, piecePerformance } from '@/exercises'
import { type PieceOutcome, SightReadingSession, type SightReadingMode, type SightReadingSnapshot, atLoudness } from '@/session'
import { type PieceRecord, localDay } from '@/storage'
import { TICKS_PER_QUARTER, keyId, tickMs, timeSignatureId } from '@/theory'
import { createWakeLock } from '../composables/useWakeLock'
import { inputHub, metronome, sound, storage } from '../services'
import { plainCopy } from '../plainCopy'
import { useSettingsStore } from './settings'

export interface SightReadingSettings extends PieceSettings {
  mode: SightReadingMode
  /** Quarter notes per minute: metronome, rhythm rating and model solution. */
  bpm: number
  /** "Durchspielen": the metronome keeps clicking after the count-in. */
  metronome: boolean
  /** Loudness of the metronome in percent, independent of the app's volume. */
  metronomeVolume: number
}

export const DEFAULT_SIGHT_READING: SightReadingSettings = {
  measures: 2,
  timeSignatures: ['4/4'],
  hands: 'right',
  ...LEVELS[0].settings,
  mode: 'wait',
  bpm: 80,
  metronome: true,
  metronomeVolume: 100,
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
  let options = DEFAULT_SIGHT_READING
  const wakeLock = createWakeLock()

  async function loadSettings(): Promise<SightReadingSettings> {
    const stored = await storage.settings.get<Partial<SightReadingSettings>>(SETTINGS_KEY)
    return { ...plainCopy(DEFAULT_SIGHT_READING), ...stored }
  }

  async function start(settings: SightReadingSettings) {
    stop()
    await storage.settings.put(SETTINGS_KEY, plainCopy(settings))
    options = plainCopy(settings)
    // Called from the start button: a tap allows the metronome to sound later on.
    metronome.unlock()
    const current = new SightReadingSession({
      generate: () => generatePiece(options, Math.random),
      now: () => performance.now(),
      mode: settings.mode,
      bpm: settings.bpm,
      record: (outcome) => void storage.pieces.add(pieceRecord(outcome)),
      schedule: (callback, ms) => {
        const handle = setTimeout(callback, Math.max(0, ms))
        return () => clearTimeout(handle)
      },
    })
    session = current
    let previous: SightReadingSnapshot | null = null
    cleanup = [
      current.subscribe((s) => {
        snapshot.value = s
        onSnapshot(s, previous)
        previous = s
      }),
      inputHub.subscribe((event) => current.handleInput(event)),
      () => current.dispose(),
    ]
    void wakeLock.enable()
  }

  function pieceRecord({ mode, piece, bpm, result, repeat }: PieceOutcome): PieceRecord {
    const now = new Date()
    return {
      mode,
      level: matchingLevel(options)?.number ?? null,
      hands: options.hands,
      measures: piece.measures,
      keyId: keyId(piece.key),
      timeSignature: timeSignatureId(piece.time),
      bpm,
      score: result.score,
      noteAccuracy: result.noteAccuracy,
      rhythmAccuracy: result.rhythmAccuracy,
      errors: result.errors,
      missed: result.missed,
      repeat,
      at: now.getTime(),
      day: localDay(now),
    }
  }

  function loadHistory(): Promise<PieceRecord[]> {
    return storage.pieces.all()
  }

  function onSnapshot(s: SightReadingSnapshot, previous: SightReadingSnapshot | null) {
    const changed = s.phase !== previous?.phase || s.pieceNumber !== previous?.pieceNumber
    if (!changed) return
    if (s.phase === 'countIn') startMetronome(s)
    else if (s.phase !== 'playing') metronome.stop()
    if (s.phase === 'result' && useSettingsStore().settings.autoPlaySolution) void play('both')
    if (s.phase !== 'result' && previous?.phase === 'result') stopSound()
  }

  /** One measure count-in; with the metronome on, it keeps the beat to the end of the piece. */
  function startMetronome(s: SightReadingSnapshot) {
    const beats = s.piece.time.beats
    const pieceBeats = options.metronome ? s.piece.measures * beats : 0
    metronome.start({ firstBeatAt: s.countInAt!, beatMs: tickMs(s.bpm) * TICKS_PER_QUARTER, beatsPerMeasure: beats, beats: beats + pieceBeats, volume: options.metronomeVolume / 100 })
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
    const playSolution = () => sound.play(piecePerformance(piece, options.bpm))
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
    metronome.stop()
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
    loadHistory,
    start,
    stop,
    play,
    stopSound,
    begin: () => {
      metronome.unlock()
      session?.begin()
    },
    next: () => session?.next(),
    repeat: () => session?.repeat(),
  }
})
