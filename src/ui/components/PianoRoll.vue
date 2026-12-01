<script setup lang="ts">
import { computed } from 'vue'
import type { PerformanceRating } from '@/exercises'
import { isBlackKey } from '@/theory'

/**
 * What should have been played (grey bars) against what was played (thin
 * coloured bars on top), time running to the right, pitch upwards.
 */
const props = defineProps<{ rating: PerformanceRating; beatMs: number; beatsPerMeasure: number; measures: number }>()

const ROW = 10
const PX_PER_BEAT = 60
const LEFT = 8

const layout = computed(() => {
  const midis = [...props.rating.expected, ...props.rating.played].map((n) => n.midi)
  const low = Math.min(...midis) - 1
  const high = Math.max(...midis) + 1
  const beats = props.measures * props.beatsPerMeasure
  const lastPlayed = Math.max(0, ...props.rating.played.map((n) => n.startMs + n.durationMs))
  const totalBeats = Math.max(beats, Math.ceil(lastPlayed / props.beatMs))
  const x = (ms: number) => LEFT + (Math.max(-0.1 * props.beatMs, ms) / props.beatMs) * PX_PER_BEAT
  const y = (midi: number) => (high - midi) * ROW
  return {
    low,
    high,
    width: LEFT + (totalBeats + 0.5) * PX_PER_BEAT,
    height: (high - low + 1) * ROW,
    x,
    y,
    beatLines: Array.from({ length: totalBeats + 1 }, (_, i) => ({ x: LEFT + i * PX_PER_BEAT, measure: i % props.beatsPerMeasure === 0 })),
  }
})

const rows = computed(() => {
  const result: { midi: number; black: boolean }[] = []
  for (let midi = layout.value.high; midi >= layout.value.low; midi--) result.push({ midi, black: isBlackKey(midi) })
  return result
})

const barWidth = (ms: number) => Math.max(4, (ms / props.beatMs) * PX_PER_BEAT - 2)
</script>

<template>
  <div class="roll">
    <svg :viewBox="`0 0 ${layout.width} ${layout.height}`" preserveAspectRatio="none" role="img" aria-label="Vergleich Soll und gespielt">
      <rect v-for="row in rows" :key="row.midi" x="0" :y="layout.y(row.midi)" :width="layout.width" :height="ROW" :class="row.black ? 'row-black' : 'row-white'" />
      <line
        v-for="(line, i) in layout.beatLines"
        :key="i"
        :x1="line.x"
        :x2="line.x"
        y1="0"
        :y2="layout.height"
        :class="line.measure ? 'measure-line' : 'beat-line'"
      />
      <rect
        v-for="(note, i) in rating.expected"
        :key="`e${i}`"
        class="expected"
        :class="{ missed: note.timing === null }"
        :x="layout.x(note.startMs)"
        :y="layout.y(note.midi)"
        :width="barWidth(note.durationMs)"
        :height="ROW"
        rx="2"
      />
      <rect
        v-for="(note, i) in rating.played"
        :key="`p${i}`"
        class="played"
        :class="note.timing"
        :x="layout.x(note.startMs)"
        :y="layout.y(note.midi) + ROW * 0.25"
        :width="barWidth(note.durationMs)"
        :height="ROW * 0.5"
        rx="2"
      />
    </svg>
    <p class="legend">
      <span class="swatch expected" /> Soll
      <span class="swatch onTime" /> im Takt
      <span class="swatch off" /> zu früh / zu spät
      <span class="swatch extra" /> falsche Taste
      <span class="swatch missed" /> nicht gespielt
    </p>
  </div>
</template>

<style scoped>
.roll {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
svg {
  flex: 1;
  min-height: 0;
  width: 100%;
}
.row-white {
  fill: #fbfaf7;
}
.row-black {
  fill: #f0eee9;
}
.beat-line {
  stroke: #e2ded6;
  stroke-width: 1;
}
.measure-line {
  stroke: #9a958c;
  stroke-width: 1.5;
}
.expected {
  fill: #c9c4bc;
}
.expected.missed {
  fill: none;
  stroke: var(--error);
  stroke-width: 1.5;
  stroke-dasharray: 3 2;
}
.played.onTime {
  fill: var(--success);
}
.played.early,
.played.late {
  fill: #d68910;
}
.played.extra {
  fill: var(--error);
}
.legend {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: var(--muted);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem 0.5rem;
}
.swatch {
  display: inline-block;
  width: 18px;
  height: 10px;
  border-radius: 2px;
  margin-left: 0.5rem;
}
.swatch.expected {
  background: #c9c4bc;
}
.swatch.onTime {
  background: var(--success);
}
.swatch.off {
  background: #d68910;
}
.swatch.extra {
  background: var(--error);
}
.swatch.missed {
  border: 1.5px dashed var(--error);
}
</style>
