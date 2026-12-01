import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { type MidiDevice, type MidiStatus, type PortListener, type RawMidiListener, WebMidiConnection } from '@/midi'
import { inputHub, sound } from '../services'
import { useSettingsStore } from './settings'

const SCREEN_KEY_VELOCITY = 80

export const useMidiStore = defineStore('midi', () => {
  const status = ref<MidiStatus>({ state: 'idle' })
  const devices = ref<MidiDevice[]>([])
  /** Mirror of the hub's held keys for display. */
  const held = shallowRef<ReadonlySet<number>>(new Set())
  /** The app's sound comes from the piano (MIDI-Out) instead of the tablet. */
  const soundOnPiano = ref(false)

  inputHub.subscribe((event) => {
    held.value = event.held
  })

  const connection = new WebMidiConnection(inputHub, {
    onStatusChange(newStatus, newDevices) {
      status.value = newStatus
      devices.value = newDevices
    },
    onOutputChange(output) {
      sound.setExternal(output)
      soundOnPiano.value = output !== null
    },
  })

  async function start() {
    await connection.start(useSettingsStore().settings.midiInputId)
  }

  function selectDevice(id: string) {
    useSettingsStore().settings.midiInputId = id
    connection.selectDevice(id)
  }

  /** On-screen keyboard input goes through the same hub as the piano; unlike the piano it needs a sound. */
  function pressVirtual(midi: number) {
    sound.keyDown(midi, SCREEN_KEY_VELOCITY)
    inputHub.push({ type: 'on', midi, time: performance.now(), source: 'screen' })
  }

  function releaseVirtual(midi: number) {
    sound.keyUp(midi)
    inputHub.push({ type: 'off', midi, time: performance.now(), source: 'screen' })
  }

  return {
    status,
    devices,
    held,
    soundOnPiano,
    start,
    selectDevice,
    pressVirtual,
    releaseVirtual,
    /** For the MIDI monitor under "Debug". */
    addRawListener: (listener: RawMidiListener) => connection.addRawListener(listener),
    addPortListener: (listener: PortListener) => connection.addPortListener(listener),
    ports: () => connection.ports(),
  }
})
