import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { type MidiDevice, type MidiStatus, WebMidiConnection } from '@/midi'
import { inputHub } from '../services'
import { useSettingsStore } from './settings'

export const useMidiStore = defineStore('midi', () => {
  const status = ref<MidiStatus>({ state: 'idle' })
  const devices = ref<MidiDevice[]>([])
  /** Mirror of the hub's held keys for display. */
  const held = shallowRef<ReadonlySet<number>>(new Set())

  inputHub.subscribe((event) => {
    held.value = event.held
  })

  const connection = new WebMidiConnection(inputHub, {
    onStatusChange(newStatus, newDevices) {
      status.value = newStatus
      devices.value = newDevices
    },
  })

  async function start() {
    await connection.start(useSettingsStore().settings.midiInputId)
  }

  function selectDevice(id: string) {
    useSettingsStore().settings.midiInputId = id
    connection.selectDevice(id)
  }

  /** On-screen keyboard input goes through the same hub as the piano. */
  function pressVirtual(midi: number) {
    inputHub.push({ type: 'on', midi, time: performance.now() })
  }

  function releaseVirtual(midi: number) {
    inputHub.push({ type: 'off', midi, time: performance.now() })
  }

  return { status, devices, held, start, selectDevice, pressVirtual, releaseVirtual }
})
