import { parseMidiMessage } from './midiMessage'
import { EchoGuard, MidiNoteOutput } from './midiOutput'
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
  /** The piano's MIDI-Out port, or null – then sound comes from the tablet. */
  onOutputChange?(output: MidiNoteOutput | null): void
}

/**
 * Connects the Web MIDI API to the input hub. Remembers the preferred device so
 * that it is re-attached automatically when the cable was briefly unplugged.
 */
export class WebMidiConnection {
  private access: MIDIAccess | null = null
  private activeInput: MIDIInput | null = null
  private activeOutput: MIDIOutput | null = null
  private preferredId: string | null = null
  private readonly echoGuard = new EchoGuard()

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
          if (event && !this.echoGuard.isEcho(event)) this.hub.push(event)
        }
      }
    }
    this.attachOutput(target)
    const deviceList = inputs.map(toDevice)
    this.events.onStatusChange(target ? { state: 'connected', device: toDevice(target) } : { state: 'noDevice' }, deviceList)
  }

  /**
   * The output of the same instrument as the input: a piano names both ports alike.
   * A single output is taken as well, since then there is nothing to mix up.
   */
  private attachOutput(input: MIDIInput | null): void {
    const outputs = this.access ? [...(this.access.outputs?.values() ?? [])].filter((o) => o.state === 'connected') : []
    const target = input ? (outputs.find((o) => o.name === input.name) ?? (outputs.length === 1 ? outputs[0] : null)) : null
    if (target === this.activeOutput) return
    this.activeOutput = target
    this.events.onOutputChange?.(target ? new MidiNoteOutput(target, this.echoGuard) : null)
  }
}

function toDevice(input: MIDIInput): MidiDevice {
  return { id: input.id, name: input.name ?? 'MIDI-Gerät' }
}
