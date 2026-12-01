<script setup lang="ts">
import type { BeatPosition } from '../notation/beat'

/**
 * The visual metronome: one light per beat, the first of the measure larger. The
 * current light flashes up on the beat and fades, so the eye can catch the pulse
 * while reading.
 */
const props = defineProps<{ position: BeatPosition | null; beatsPerMeasure: number }>()

function style(index: number) {
  if (props.position?.beat !== index) return {}
  return { opacity: String(1 - 0.6 * props.position.progress) }
}
</script>

<template>
  <div class="beats" role="img" :aria-label="position ? `Schlag ${position.beat + 1}` : 'Takt'">
    <span
      v-for="index in beatsPerMeasure"
      :key="index"
      class="beat"
      :class="{ first: index === 1, on: position?.beat === index - 1, countIn: position?.countIn }"
      :style="style(index - 1)"
      >{{ position?.countIn ? index : '' }}</span
    >
  </div>
</template>

<style scoped>
.beats {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.beat {
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  border: 2px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 1.1rem;
  color: var(--muted);
}
.beat.first {
  width: 2.8rem;
  height: 2.8rem;
}
.beat.on {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
</style>
