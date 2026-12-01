/**
 * Helpers for the MIDI monitor ("Einstellungen → Debug"): shows what the piano
 * sends besides notes, e.g. whether its own metronome emits a MIDI clock.
 */

export interface RawMidiMessage {
  /** Name of the input port it came from. */
  port: string
  bytes: number[]
  /** Same time base as performance.now(). */
  time: number
}

export type RawMidiListener = (message: RawMidiMessage) => void

/** A change of a MIDI port, e.g. the cable pulled or the piano switched off. */
export interface PortEvent {
  name: string
  type: 'input' | 'output'
  /** "connected" / "disconnected": whether the device is there at all. */
  state: string
  /** "open" / "closed" / "pending": whether the app uses it. */
  connection: string
  time: number
}

export type PortListener = (event: PortEvent) => void

export const CLOCK = 0xf8
export const ACTIVE_SENSING = 0xfe
/** MIDI clock runs at 24 pulses per quarter note. */
export const CLOCKS_PER_QUARTER = 24

const REALTIME: Record<number, string> = {
  0xf8: 'Clock (Taktgeber)',
  0xfa: 'Start',
  0xfb: 'Continue (weiter)',
  0xfc: 'Stop',
  0xfe: 'Active Sensing (Lebenszeichen)',
  0xff: 'Reset',
}

const CONTROLLERS: Record<number, string> = {
  0: 'Bank Select MSB',
  1: 'Modulation',
  7: 'Lautstärke',
  10: 'Panorama',
  11: 'Expression',
  32: 'Bank Select LSB',
  64: 'Sustain-Pedal',
  66: 'Sostenuto-Pedal',
  67: 'Soft-Pedal',
  91: 'Hall-Anteil',
  93: 'Chorus-Anteil',
  120: 'All Sound Off',
  121: 'Reset All Controllers',
  122: 'Local Control',
  123: 'All Notes Off',
}

export function hex(bytes: readonly number[]): string {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
}

/** A readable German description of one MIDI message. */
export function describeMidiMessage(bytes: readonly number[]): string {
  const status = bytes[0] ?? 0
  if (status >= 0xf8) return REALTIME[status] ?? `System Realtime ${hex([status])}`
  if (status === 0xf0) return `System Exclusive (${bytes.length} Bytes)`
  if (status >= 0xf0) return `System Common ${hex([status])}`
  const channel = (status & 0x0f) + 1
  const [, a = 0, b = 0] = bytes
  switch (status & 0xf0) {
    case 0x80:
      return `Note aus · Kanal ${channel} · Taste ${a}`
    case 0x90:
      return b === 0 ? `Note aus · Kanal ${channel} · Taste ${a}` : `Note an · Kanal ${channel} · Taste ${a} · Stärke ${b}`
    case 0xa0:
      return `Polyphoner Druck · Kanal ${channel} · Taste ${a} · ${b}`
    case 0xb0:
      return `Controller ${a}${CONTROLLERS[a] ? ` (${CONTROLLERS[a]})` : ''} = ${b} · Kanal ${channel}`
    case 0xc0:
      return `Klangwechsel (Program Change) ${a + 1} · Kanal ${channel}`
    case 0xd0:
      return `Kanaldruck ${a} · Kanal ${channel}`
    case 0xe0:
      return `Pitch Bend ${(b << 7) + a - 8192} · Kanal ${channel}`
    default:
      return 'Unbekannt'
  }
}

/** Pulses closer together than this belong to one running clock. */
const CLOCK_TIMEOUT_MS = 500
/** Averaging over one quarter note smooths out the jitter of single pulses. */
const WINDOW = CLOCKS_PER_QUARTER

/** Turns MIDI clock pulses into a tempo in quarter notes per minute. */
export class ClockMeter {
  private times: number[] = []
  private total = 0

  pulse(time: number): void {
    const last = this.times[this.times.length - 1]
    if (last !== undefined && time - last > CLOCK_TIMEOUT_MS) this.times = []
    this.times.push(time)
    if (this.times.length > WINDOW + 1) this.times.shift()
    this.total++
  }

  get pulses(): number {
    return this.total
  }

  /** Null until enough pulses arrived, or when the clock stopped. */
  bpm(now: number): number | null {
    const n = this.times.length
    if (n < 3 || now - this.times[n - 1] > CLOCK_TIMEOUT_MS) return null
    const perPulse = (this.times[n - 1] - this.times[0]) / (n - 1)
    return Math.round((60_000 / (perPulse * CLOCKS_PER_QUARTER)) * 10) / 10
  }

  reset(): void {
    this.times = []
    this.total = 0
  }
}
