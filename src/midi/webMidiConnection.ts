import { parseMidiMessage } from './midiMessage'
import type { NoteInputHub } from './noteInputHub'

export interface MidiDevice {
  id: string
  name: string
}

export type MidiStatus =
  | { state: 'unsupported' }
  | { state: 'idle' }
  | { state: 'denied'; message: string }
  | { state: 'noDevice' }
  | { state: 'connected'; device: MidiDevice }

export interface MidiConnectionEvents {
  onStatusChange(status: MidiStatus, devices: MidiDevice[]): void
}

/**
 * Connects the Web MIDI API to the input hub. Remembers the preferred device so
 * that it is re-attached automatically when the cable was briefly unplugged.
 */
export class WebMidiConnection {
  private access: MIDIAccess | null = null
  private activeInput: MIDIInput | null = null
  private preferredId: string | null = null

  constructor(
    private readonly hub: NoteInputHub,
    private readonly events: MidiConnectionEvents,
  ) {}

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator
  }

  async start(preferredId: string | null): Promise<void> {
    this.preferredId = preferredId
    if (!WebMidiConnection.isSupported()) {
      this.events.onStatusChange({ state: 'unsupported' }, [])
      return
    }
    try {
      this.access = await navigator.requestMIDIAccess()
    } catch (error) {
      this.events.onStatusChange({ state: 'denied', message: String(error) }, [])
      return
    }
    this.access.onstatechange = () => this.attach()
    this.attach()
  }

  selectDevice(id: string): void {
    this.preferredId = id
    this.attach()
  }

  private devices(): MIDIInput[] {
    return this.access ? [...this.access.inputs.values()].filter((i) => i.state === 'connected') : []
  }

  /** Picks the preferred device if present, otherwise the first one. */
  private attach(): void {
    const inputs = this.devices()
    const target = inputs.find((i) => i.id === this.preferredId) ?? inputs[0] ?? null
    if (target !== this.activeInput) {
      if (this.activeInput) this.activeInput.onmidimessage = null
      this.hub.releaseAll(performance.now())
      this.activeInput = target
      if (target) {
        target.onmidimessage = (message) => {
          if (!message.data) return
          const event = parseMidiMessage(message.data, message.timeStamp)
          if (event) this.hub.push(event)
        }
      }
    }
    const deviceList = inputs.map(toDevice)
    this.events.onStatusChange(target ? { state: 'connected', device: toDevice(target) } : { state: 'noDevice' }, deviceList)
  }
}

function toDevice(input: MIDIInput): MidiDevice {
  return { id: input.id, name: input.name ?? 'MIDI-Gerät' }
}
