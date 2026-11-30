import {
  Accidental,
  Annotation,
  Formatter,
  Renderer,
  Stave,
  StaveNote,
  TextBracket,
  Voice,
} from 'vexflow/bravura'
import { type Clef, type Key, type Pitch, pitchClassId, placeGroupOnStaff } from '@/theory'

export interface StaffNote {
  /** One pitch = single note, several = chord. */
  pitches: Pitch[]
  label?: string
}

export type StaffStatus = 'neutral' | 'success' | 'error'

export interface StaffOptions {
  clef: Clef
  keySignature: Key
  notes: StaffNote[]
  status: StaffStatus
}

const STATUS_COLORS: Record<StaffStatus, string | null> = {
  neutral: null,
  success: '#2e8b57',
  error: '#c0392b',
}

const ACCIDENTAL_CODES: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }
const NOTE_SPACING = 56

function vexKey(p: Pitch): string {
  return `${p.letter.toLowerCase()}${ACCIDENTAL_CODES[p.accidental]}/${p.octave}`
}

function vexKeySignature(key: Key): string {
  return pitchClassId(key.tonic) + (key.mode === 'minor' ? 'm' : '')
}

function ottavaText(ottava: number): { text: string; superscript: string } {
  const above = ottava > 0
  return Math.abs(ottava) === 2
    ? { text: '15', superscript: above ? 'ma' : 'mb' }
    : { text: '8', superscript: above ? 'va' : 'vb' }
}

/**
 * Draws a staff into the container as SVG. All notes share one ottava, so a chord
 * or a reference row is shifted as a whole instead of note by note.
 */
export function renderStaff(container: HTMLElement, options: StaffOptions): void {
  // VexFlow fixes the size of the element it draws into, so it gets its own canvas element.
  const canvas = document.createElement('div')
  container.replaceChildren(canvas)
  const allPitches = options.notes.flatMap((n) => n.pitches)
  const { ottava } = placeGroupOnStaff(allPitches, options.clef)
  const shift = (p: Pitch): Pitch => ({ ...p, octave: p.octave - ottava })

  const keySpec = vexKeySignature(options.keySignature)
  const width = 150 + Math.max(1, options.notes.length) * NOTE_SPACING
  const renderer = new Renderer(canvas, Renderer.Backends.SVG)
  renderer.resize(width + 20, 260)
  const context = renderer.getContext()

  const stave = new Stave(10, 70, width)
  stave.addClef(options.clef).addKeySignature(keySpec)
  stave.setContext(context).draw()

  if (options.notes.length > 0) {
    const color = STATUS_COLORS[options.status]
    const staveNotes = options.notes.map((note) => {
      const staveNote = new StaveNote({
        keys: note.pitches.map((p) => vexKey(shift(p))),
        duration: 'w',
        clef: options.clef,
        // A lone note (or chord) reads better in the middle of the staff.
        alignCenter: options.notes.length === 1,
      })
      if (note.label) {
        staveNote.addModifier(new Annotation(note.label).setVerticalJustification(Annotation.VerticalJustify.BOTTOM), 0)
      }
      if (color) staveNote.setStyle({ fillStyle: color, strokeStyle: color })
      return staveNote
    })

    const voice = new Voice({ numBeats: staveNotes.length * 4, beatValue: 4 })
    voice.addTickables(staveNotes)
    Accidental.applyAccidentals([voice], keySpec)
    new Formatter().joinVoices([voice]).format([voice], width - (stave.getNoteStartX() - 10) - 30)
    voice.draw(context, stave)

    if (ottava !== 0) {
      const { text, superscript } = ottavaText(ottava)
      new TextBracket({
        start: staveNotes[0],
        stop: staveNotes[staveNotes.length - 1],
        text,
        superscript,
        position: ottava > 0 ? TextBracket.Position.TOP : TextBracket.Position.BOTTOM,
      })
        .setContext(context)
        .draw()
    }
  }

  fitToContent(canvas)
}

/**
 * Crops the SVG horizontally to what was drawn and lets CSS scale it. The vertical
 * window is fixed (room for four ledger lines and an ottava bracket) so the staff
 * does not jump up and down between tasks.
 */
const VISIBLE_TOP = 10
const VISIBLE_HEIGHT = 240

function fitToContent(container: HTMLElement) {
  const svg = container.querySelector('svg')
  if (!svg) return
  const box = svg.getBBox()
  const padding = 8
  svg.setAttribute('viewBox', `${box.x - padding} ${VISIBLE_TOP} ${box.width + 2 * padding} ${VISIBLE_HEIGHT}`)
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.style.width = '100%'
  svg.style.height = '100%'
  container.style.width = '100%'
  container.style.height = '100%'
}
