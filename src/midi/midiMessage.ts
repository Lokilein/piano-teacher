import type { KeyEvent } from './noteInputHub'

const NOTE_OFF = 0x80
const NOTE_ON = 0x90

/**
 * Translates a raw MIDI message into a key event. All channels are accepted
 * because pianos differ in which channel they send on. Note-on with velocity 0
 * is a note-off by MIDI convention (running status optimisation).
 */
export function parseMidiMessage(data: Uint8Array, time: number): KeyEvent | null {
  if (data.length < 3) return null
  const command = data[0] & 0xf0
  const midi = data[1]
  const velocity = data[2]
  if (command === NOTE_ON && velocity > 0) return { type: 'on', midi, time, velocity, source: 'piano' }
  if (command === NOTE_OFF || (command === NOTE_ON && velocity === 0)) return { type: 'off', midi, time, source: 'piano' }
  return null
}
