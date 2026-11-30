import type { KeyEvent } from './noteInputHub'

/** Echoes arrive within a few milliseconds over USB; a human can't hit that moment by chance. */
export const ECHO_WINDOW_MS = 30

/**
 * Some pianos send notes received on MIDI-Out back to their output (MIDI thru).
 * Such an echo of a note the app played must not count as a key press. An echo
 * repeats the note-on exactly (key and velocity) right away; its note-off is only
 * swallowed when the note-on was, so a real key can never get stuck.
 */
export class EchoGuard {
  private readonly sent = new Map<number, { velocity: number; time: number }>()
  private readonly echoing = new Set<number>()

  noteOnSent(midi: number, velocity: number, time: number): void {
    this.sent.set(midi, { velocity, time })
  }

  isEcho(event: KeyEvent): boolean {
    if (event.type === 'off') return this.echoing.delete(event.midi)
    const sent = this.sent.get(event.midi)
    if (!sent || sent.velocity !== event.velocity || event.time - sent.time > ECHO_WINDOW_MS) return false
    this.sent.delete(event.midi)
    this.echoing.add(event.midi)
    return true
  }
}

interface MidiPort {
  send(data: number[]): void
}

const NOTE_ON = 0x90
const NOTE_OFF = 0x80

/** Plays notes on the piano itself, so the app sounds like the instrument. */
export class MidiNoteOutput {
  constructor(
    private readonly port: MidiPort,
    private readonly guard: EchoGuard,
    private readonly now: () => number = () => performance.now(),
  ) {}

  noteOn(midi: number, velocity: number): void {
    const clamped = clampVelocity(velocity)
    this.guard.noteOnSent(midi, clamped, this.now())
    this.send([NOTE_ON, midi, clamped])
  }

  noteOff(midi: number): void {
    this.send([NOTE_OFF, midi, 0])
  }

  private send(data: number[]): void {
    try {
      this.port.send(data)
    } catch {
      // The cable was pulled; the connection notices and switches to the tablet's speaker.
    }
  }
}

function clampVelocity(velocity: number): number {
  return Math.min(127, Math.max(1, Math.round(velocity)))
}
