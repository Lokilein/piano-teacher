import {
  Accidental,
  BarlineType,
  Beam,
  Dot,
  Formatter,
  Fraction,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Voice,
} from 'vexflow/bravura'
import type { Hand, Piece, PieceEvent } from '@/exercises'
import { type Key, type Pitch, measureTicks, pitchClassId, timeSignatureId } from '@/theory'

/** How a note of the piece is shown: done, to be played now, played wrong, or hit but off the beat. */
export type EventMark = 'done' | 'current' | 'error' | 'off'

export const eventKey = (hand: Hand, index: number) => `${hand}:${index}`

export interface PieceRenderOptions {
  piece: Piece
  /** By eventKey(); unmarked notes are black. */
  marks: Readonly<Record<string, EventMark>>
}

const MARK_COLORS: Record<EventMark, string> = {
  done: '#2e8b57',
  current: '#2f6db3',
  error: '#c0392b',
  off: '#d68910',
}

const ACCIDENTAL_CODES: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }
const DURATION_CODES: Record<number, string> = { 1: '16', 2: '8', 3: '8d', 4: 'q', 6: 'qd', 8: 'h', 12: 'hd', 16: 'w' }
const DOTTED = new Set([3, 6, 12])
/** Where a rest sits: the middle line of each clef. */
const REST_KEYS = { treble: 'b/4', bass: 'd/3' }

/** Room per note; a measure of sixteenths gets wider than one whole note. */
const NOTE_SPACING = 38
const MIN_MEASURE_WIDTH = 120
/** Clef, key and time signature at the start of the first measure. */
const BEGIN_WIDTH = 110
/** From the top of one staff to the next in the grand staff: room for ledger lines of both hands. */
const STAFF_DISTANCE = 115
const TOP = 20

function vexKey(p: Pitch): string {
  return `${p.letter.toLowerCase()}${ACCIDENTAL_CODES[p.accidental]}/${p.octave}`
}

function vexKeySignature(key: Key): string {
  return pitchClassId(key.tonic) + (key.mode === 'minor' ? 'm' : '')
}

/**
 * Draws a piece into the container as SVG: one staff per hand, joined by a brace
 * when both hands play. All measures stand in one row; CSS scales it to fit.
 */
export function renderPiece(container: HTMLElement, { piece, marks }: PieceRenderOptions): void {
  const canvas = document.createElement('div')
  container.replaceChildren(canvas)
  const renderer = new Renderer(canvas, Renderer.Backends.SVG)
  const ticksPerMeasure = measureTicks(piece.time)
  const keySpec = vexKeySignature(piece.key)

  const eventsIn = (events: PieceEvent[], measure: number) =>
    events.map((event, index) => ({ event, index })).filter(({ event }) => Math.floor(event.tick / ticksPerMeasure) === measure)

  const widths = Array.from({ length: piece.measures }, (_, m) => {
    const notes = Math.max(...piece.parts.map((part) => eventsIn(part.events, m).length))
    return Math.max(MIN_MEASURE_WIDTH, 40 + notes * NOTE_SPACING) + (m === 0 ? BEGIN_WIDTH : 0)
  })
  const totalWidth = widths.reduce((a, b) => a + b, 0)
  const height = TOP + STAFF_DISTANCE * piece.parts.length + 40
  renderer.resize(totalWidth + 20, height)
  const context = renderer.getContext()

  let x = 10
  for (let m = 0; m < piece.measures; m++) {
    const staves = piece.parts.map((part, p) => {
      const stave = new Stave(x, TOP + p * STAFF_DISTANCE, widths[m])
      if (m === 0) stave.addClef(part.clef).addKeySignature(keySpec).addTimeSignature(timeSignatureId(piece.time))
      if (m === piece.measures - 1) stave.setEndBarType(BarlineType.END)
      return stave
    })
    // Clef, key and time signature line up in both staves, so the notes do too.
    if (m === 0) Stave.formatBegModifiers(staves)
    for (const stave of staves) stave.setContext(context).draw()
    if (staves.length === 2) drawConnectors(staves[0], staves[1], m === 0, m === piece.measures - 1, context)

    const voices: Voice[] = []
    const beams: Beam[] = []
    piece.parts.forEach((part, p) => {
      const notes = eventsIn(part.events, m).map(({ event, index }) => staveNote(event, part.clef, marks[eventKey(part.hand, index)]))
      const voice = new Voice({ numBeats: piece.time.beats, beatValue: piece.time.beatValue }).addTickables(notes)
      Accidental.applyAccidentals([voice], keySpec)
      // Beams per beat, so that the beat stays visible in groups of eighths and sixteenths.
      beams.push(...Beam.generateBeams(notes, { groups: [new Fraction(1, 4)] }))
      voice.setStave(staves[p])
      voices.push(voice)
    })
    const noteWidth = Math.min(...staves.map((s) => s.getNoteEndX() - s.getNoteStartX())) - 20
    const formatter = new Formatter()
    for (const voice of voices) formatter.joinVoices([voice])
    formatter.format(voices, noteWidth)
    voices.forEach((voice, p) => voice.draw(context, staves[p]))
    for (const beam of beams) beam.setContext(context).draw()
    x += widths[m]
  }

  fitToWidth(canvas, height)
}

function staveNote(event: PieceEvent, clef: 'treble' | 'bass', mark: EventMark | undefined): StaveNote {
  const rest = event.pitches.length === 0
  const note = new StaveNote({
    keys: rest ? [REST_KEYS[clef]] : event.pitches.map(vexKey),
    duration: DURATION_CODES[event.duration] + (rest ? 'r' : ''),
    clef,
  })
  if (DOTTED.has(event.duration)) Dot.buildAndAttach([note], { all: true })
  if (mark) {
    const color = MARK_COLORS[mark]
    note.setStyle({ fillStyle: color, strokeStyle: color })
  }
  return note
}

function drawConnectors(top: Stave, bottom: Stave, first: boolean, last: boolean, context: ReturnType<Renderer['getContext']>) {
  const types: ('brace' | 'singleLeft' | 'singleRight' | 'boldDoubleRight')[] = [last ? 'boldDoubleRight' : 'singleRight']
  if (first) types.push('brace', 'singleLeft')
  for (const type of types) new StaveConnector(top, bottom).setType(type).setContext(context).draw()
}

/** Scales the drawing to the container's width; the height follows. */
function fitToWidth(container: HTMLElement, height: number) {
  const svg = container.querySelector('svg')
  if (!svg) return
  const box = svg.getBBox()
  const padding = 8
  svg.setAttribute('viewBox', `${box.x - padding} 0 ${box.width + 2 * padding} ${height}`)
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.style.width = '100%'
  svg.style.height = '100%'
  container.style.width = '100%'
  container.style.height = '100%'
}
