import {
  Accidental,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  TextBracket,
  Voice,
} from 'vexflow/bravura'
import { type Clef, type Key, type Pitch, midiOf, pitchClassId, placeGroupOnStaff, printedAccidental } from '@/theory'

export interface GrandStaffColumn {
  /** Spelled pitches of one moment: a note or a chord. */
  pitches: Pitch[]
  /** Names shown below the system, highest first. */
  labels?: string[]
}

export interface GrandStaffOptions {
  keySignature: Key
  columns: GrandStaffColumn[]
  /** Fixed number of slots, so the notes keep their place while more are added. */
  slots: number
  /** Colour of the latest column, so the note just played stands out. */
  highlightLast: boolean
}

/** Notes from middle C up are written in the treble clef, the ones below in the bass clef. */
const SPLIT_MIDI = 60
const NOTE_SPACING = 56
const TREBLE_Y = 50
const BASS_Y = 170
const HEIGHT = 400
/** Below four ledger lines under the bass staff. */
const LABEL_Y = 338
const LABEL_LINE = 16
const HIGHLIGHT = '#2f6db3'
const INVISIBLE = 'rgba(0,0,0,0)'
const ACCIDENTAL_CODES: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: 'n', 1: '#', 2: '##' }
const PLACEHOLDER_KEYS: Record<Clef, string> = { treble: 'b/4', bass: 'd/3' }

function vexKey(p: Pitch): string {
  return `${p.letter.toLowerCase()}/${p.octave}`
}

/**
 * Draws a running line of notes and chords on a grand staff, without bar lines.
 * Empty slots hold invisible rests, so every column has its fixed place and the
 * names below line up.
 */
export function renderGrandStaff(container: HTMLElement, options: GrandStaffOptions): void {
  const canvas = document.createElement('div')
  container.replaceChildren(canvas)
  const keySpec = pitchClassId(options.keySignature.tonic) + (options.keySignature.mode === 'minor' ? 'm' : '')
  const width = 150 + options.slots * NOTE_SPACING
  const renderer = new Renderer(canvas, Renderer.Backends.SVG)
  renderer.resize(width + 20, HEIGHT)
  const context = renderer.getContext()

  const treble = new Stave(10, TREBLE_Y, width).addClef('treble').addKeySignature(keySpec)
  const bass = new Stave(10, BASS_Y, width).addClef('bass').addKeySignature(keySpec)
  treble.setContext(context).draw()
  bass.setContext(context).draw()
  for (const type of ['brace', 'singleLeft'] as const) new StaveConnector(treble, bass).setType(type).setContext(context).draw()

  const split = options.columns.map((c) => ({
    treble: c.pitches.filter((p) => midiOf(p) >= SPLIT_MIDI),
    bass: c.pitches.filter((p) => midiOf(p) < SPLIT_MIDI),
  }))
  const parts = (['treble', 'bass'] as const).map((clef) => {
    const notes: StaveNote[] = []
    // Each column gets its own ottava, so a single high note does not shift the whole line.
    const ottavas: number[] = []
    for (let slot = 0; slot < options.slots; slot++) {
      const pitches = split[slot]?.[clef] ?? []
      let note: StaveNote
      if (pitches.length > 0) {
        const { ottava } = placeGroupOnStaff(pitches, clef)
        note = writtenNote(pitches, ottava, clef, options.keySignature)
        ottavas.push(ottava)
        if (options.highlightLast && slot === options.columns.length - 1) note.setStyle({ fillStyle: HIGHLIGHT, strokeStyle: HIGHLIGHT })
      } else {
        // Only the rest itself is hidden; a name attached to it stays visible.
        note = new StaveNote({ keys: [PLACEHOLDER_KEYS[clef]], duration: 'wr', clef })
        note.setKeyStyle(0, { fillStyle: INVISIBLE, strokeStyle: INVISIBLE })
        ottavas.push(0)
      }
      notes.push(note)
    }
    const voice = new Voice({ numBeats: options.slots * 4, beatValue: 4 }).addTickables(notes)
    return { voice, notes, ottavas, stave: clef === 'treble' ? treble : bass }
  })

  const formatter = new Formatter()
  for (const part of parts) formatter.joinVoices([part.voice])
  formatter.format(
    parts.map((p) => p.voice),
    width - (treble.getNoteStartX() - 10) - 30,
  )
  for (const part of parts) {
    part.voice.draw(context, part.stave)
    for (const run of ottavaRuns(part.ottavas)) drawOttava(run.ottava, part.notes[run.start], part.notes[run.end], context)
  }
  drawLabels(canvas, options, parts[0].notes)

  fitToWidth(canvas)
}

function writtenNote(pitches: Pitch[], ottava: number, clef: Clef, key: Key): StaveNote {
  const written = pitches.map((p) => ({ ...p, octave: p.octave - ottava }))
  const note = new StaveNote({ keys: written.map(vexKey), duration: 'w', clef })
  pitches.forEach((p, index) => {
    const accidental = printedAccidental(p, key)
    if (accidental !== null) note.addModifier(new Accidental(ACCIDENTAL_CODES[accidental]), index)
  })
  return note
}

/**
 * The names form one row below the system, highest note on top, so they line up
 * whatever the notes' height. Written straight into the SVG: VexFlow does not draw
 * annotations on the hidden placeholder rests.
 */
function drawLabels(canvas: HTMLElement, options: GrandStaffOptions, slots: StaveNote[]) {
  const svg = canvas.querySelector('svg')
  if (!svg) return
  options.columns.forEach((column, index) => {
    const note = slots[index]
    const x = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2
    const last = options.highlightLast && index === options.columns.length - 1
    ;(column.labels ?? []).forEach((label, line) => {
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text')
      text.setAttribute('x', String(x))
      text.setAttribute('y', String(LABEL_Y + line * LABEL_LINE))
      text.setAttribute('text-anchor', 'middle')
      // Inline style, as VexFlow's own text styles would win over plain attributes.
      text.setAttribute('style', `font: ${last ? 600 : 400} 15px system-ui, sans-serif; fill: ${last ? HIGHLIGHT : '#333'}`)
      text.textContent = label
      svg.appendChild(text)
    })
  })
}

/** Neighbouring columns with the same ottava share one bracket. */
function ottavaRuns(ottavas: readonly number[]): { ottava: number; start: number; end: number }[] {
  const runs: { ottava: number; start: number; end: number }[] = []
  ottavas.forEach((ottava, index) => {
    const last = runs.at(-1)
    if (ottava === 0) return
    if (last && last.ottava === ottava && last.end === index - 1) last.end = index
    else runs.push({ ottava, start: index, end: index })
  })
  return runs
}

function drawOttava(ottava: number, start: StaveNote, stop: StaveNote, context: ReturnType<Renderer['getContext']>) {
  const above = ottava > 0
  const two = Math.abs(ottava) === 2
  new TextBracket({
    start,
    stop,
    text: two ? '15' : '8',
    superscript: two ? (above ? 'ma' : 'mb') : above ? 'va' : 'vb',
    position: above ? TextBracket.Position.TOP : TextBracket.Position.BOTTOM,
  })
    // Clear of notes on up to four ledger lines, which an ottava keeps them within.
    .setLine(4)
    .setContext(context)
    .draw()
}

/** Scales the drawing to the container's width with a fixed height, so nothing jumps while playing. */
function fitToWidth(container: HTMLElement) {
  const svg = container.querySelector('svg')
  if (!svg) return
  const box = svg.getBBox()
  const padding = 8
  svg.setAttribute('viewBox', `${box.x - padding} 0 ${box.width + 2 * padding} ${HEIGHT}`)
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.style.width = '100%'
  svg.style.height = '100%'
  container.style.width = '100%'
  container.style.height = '100%'
}
