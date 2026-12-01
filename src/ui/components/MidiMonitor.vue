<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { ACTIVE_SENSING, CLOCK, ClockMeter, type PortInfo, type RawMidiMessage, describeMidiMessage, hex } from '@/midi'
import { useMidiStore } from '../stores/midi'

/**
 * Shows everything that arrives over MIDI, plus port changes. Clock and active
 * sensing come many times a second; they are counted instead of listed, unless
 * asked for.
 */
const midi = useMidiStore()

interface LogLine {
  time: number
  port: string
  bytes: string
  text: string
}

const MAX_LINES = 300
const running = ref(false)
const showFrequent = ref(false)
const lines = shallowRef<LogLine[]>([])
const ports = shallowRef<PortInfo[]>([])
const clock = new ClockMeter()
const clockPulses = ref(0)
const sensing = ref(0)
const now = ref(performance.now())
let startedAt = performance.now()
let stopListening: (() => void)[] = []
let timer: ReturnType<typeof setInterval> | null = null

function add(line: Omit<LogLine, 'time'> & { time: number }) {
  lines.value = [{ ...line, time: line.time - startedAt }, ...lines.value].slice(0, MAX_LINES)
}

function onMessage(message: RawMidiMessage) {
  const status = message.bytes[0]
  if (status === CLOCK) {
    clock.pulse(message.time)
    clockPulses.value = clock.pulses
    if (!showFrequent.value) return
  }
  if (status === ACTIVE_SENSING) {
    sensing.value++
    if (!showFrequent.value) return
  }
  add({ time: message.time, port: message.port, bytes: hex(message.bytes), text: describeMidiMessage(message.bytes) })
}

function start() {
  if (running.value) return
  running.value = true
  ports.value = midi.ports()
  stopListening = [
    midi.addRawListener(onMessage),
    midi.addPortListener((event) => {
      ports.value = midi.ports()
      add({ time: event.time, port: event.name, bytes: '', text: `Anschluss (${event.type === 'input' ? 'Eingang' : 'Ausgang'}): ${event.state}, ${event.connection}` })
    }),
  ]
  timer = setInterval(() => (now.value = performance.now()), 250)
}

function stop() {
  stopListening.forEach((fn) => fn())
  stopListening = []
  if (timer !== null) clearInterval(timer)
  timer = null
  running.value = false
}

function clear() {
  lines.value = []
  clock.reset()
  clockPulses.value = 0
  sensing.value = 0
  startedAt = performance.now()
}

onUnmounted(stop)

const bpm = computed(() => {
  void now.value
  void clockPulses.value
  return clock.bpm(performance.now())
})

const seconds = (ms: number) => (ms / 1000).toFixed(3).replace('.', ',')

/** The whole log as text, to paste into a message. */
const copied = ref(false)
async function copy() {
  const header = [
    `Anschlüsse: ${ports.value.map((p) => `${p.type} "${p.name}" (${p.manufacturer}) ${p.state}/${p.connection}`).join('; ')}`,
    `Clock-Impulse: ${clockPulses.value}${bpm.value ? `, ${bpm.value} BPM` : ''} · Active Sensing: ${sensing.value}`,
  ]
  const body = [...lines.value].reverse().map((l) => `${seconds(l.time)} s  ${l.port}  ${l.bytes}  ${l.text}`)
  await navigator.clipboard.writeText([...header, ...body].join('\n'))
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <div class="monitor">
    <div class="controls">
      <button v-if="!running" class="primary" @click="start">Monitor starten</button>
      <button v-else @click="stop">Monitor stoppen</button>
      <button @click="clear">Leeren</button>
      <button :disabled="lines.length === 0 && clockPulses === 0" @click="copy">{{ copied ? 'Kopiert ✓' : 'Als Text kopieren' }}</button>
      <label><input v-model="showFrequent" type="checkbox" /> Clock und Active Sensing einzeln auflisten</label>
    </div>

    <div v-if="running || lines.length > 0" class="summary">
      <span>MIDI-Clock: <strong>{{ clockPulses === 0 ? 'keiner' : bpm ? `läuft, ${String(bpm).replace('.', ',')} BPM` : 'steht' }}</strong> ({{ clockPulses }} Impulse)</span>
      <span>Active Sensing: <strong>{{ sensing }}</strong></span>
    </div>

    <table v-if="ports.length > 0" class="data-table ports">
      <thead>
        <tr><th>Anschluss</th><th>Richtung</th><th>Hersteller</th><th>Zustand</th></tr>
      </thead>
      <tbody>
        <tr v-for="(port, i) in ports" :key="i">
          <td>{{ port.name }}</td>
          <td>{{ port.type === 'input' ? 'Eingang' : 'Ausgang' }}</td>
          <td>{{ port.manufacturer }}</td>
          <td>{{ port.state }} / {{ port.connection }}</td>
        </tr>
      </tbody>
    </table>

    <div class="log">
      <p v-if="running && lines.length === 0" class="empty">Warte auf MIDI-Nachrichten … z. B. das Metronom am Piano starten.</p>
      <table v-else-if="lines.length > 0" class="data-table">
        <thead>
          <tr><th class="num">Zeit</th><th>Anschluss</th><th>Bytes</th><th>Bedeutung</th></tr>
        </thead>
        <tbody>
          <tr v-for="(line, i) in lines" :key="lines.length - i">
            <td class="num">{{ seconds(line.time) }} s</td>
            <td>{{ line.port }}</td>
            <td class="bytes">{{ line.bytes }}</td>
            <td>{{ line.text }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.monitor {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.summary {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  color: var(--muted);
}
.summary strong {
  color: var(--text);
}
.log {
  max-height: 360px;
  overflow-y: auto;
}
.bytes {
  font-family: ui-monospace, monospace;
  white-space: nowrap;
}
.empty {
  color: var(--muted);
}
</style>
