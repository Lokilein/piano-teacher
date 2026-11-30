<script setup lang="ts">
import { computed } from 'vue'
import { HIGHEST_PIANO_KEY, LOWEST_PIANO_KEY, isBlackKey } from '@/theory'

export type KeyMark = 'solution' | 'correct' | 'wrong'

const props = withDefaults(
  defineProps<{
    low?: number
    high?: number
    /** Keys currently held down. */
    pressed?: ReadonlySet<number>
    marks?: Partial<Record<number, KeyMark>>
    /** Free colours per key, e.g. for the reaction-time heatmap. */
    fills?: Partial<Record<number, string>>
    /** Hover text per key. */
    titles?: Partial<Record<number, string>>
    /** Fallback input when no piano is connected. */
    interactive?: boolean
  }>(),
  { low: LOWEST_PIANO_KEY, high: HIGHEST_PIANO_KEY, pressed: () => new Set(), marks: () => ({}), fills: () => ({}), titles: () => ({}), interactive: false },
)

const emit = defineEmits<{ press: [midi: number]; release: [midi: number] }>()

const WHITE_WIDTH = 24
const WHITE_HEIGHT = 120
const BLACK_WIDTH = 14
const BLACK_HEIGHT = 76

interface KeyShape {
  midi: number
  black: boolean
  x: number
}

const layout = computed(() => {
  const keys: KeyShape[] = []
  let whiteIndex = 0
  for (let midi = props.low; midi <= props.high; midi++) {
    if (isBlackKey(midi)) {
      keys.push({ midi, black: true, x: whiteIndex * WHITE_WIDTH - BLACK_WIDTH / 2 })
    } else {
      keys.push({ midi, black: false, x: whiteIndex * WHITE_WIDTH })
      whiteIndex++
    }
  }
  return { whites: keys.filter((k) => !k.black), blacks: keys.filter((k) => k.black), width: whiteIndex * WHITE_WIDTH }
})

function keyClass(key: KeyShape) {
  return [key.black ? 'black' : 'white', props.marks[key.midi], { pressed: props.pressed.has(key.midi) }]
}

/** Each finger (pointer) holds one key, so chords can be played on the touch screen. */
const activePointers = new Map<number, number>()

function onDown(event: PointerEvent, midi: number) {
  if (!props.interactive) return
  ;(event.currentTarget as Element).releasePointerCapture?.(event.pointerId)
  activePointers.set(event.pointerId, midi)
  emit('press', midi)
}

function onUp(event: PointerEvent) {
  const midi = activePointers.get(event.pointerId)
  if (midi === undefined) return
  activePointers.delete(event.pointerId)
  emit('release', midi)
}
</script>

<template>
  <svg
    class="keyboard"
    :class="{ interactive }"
    :viewBox="`0 0 ${layout.width} ${WHITE_HEIGHT}`"
    preserveAspectRatio="xMidYMin meet"
    @pointerup="onUp"
    @pointercancel="onUp"
    @pointerleave="onUp"
  >
    <rect
      v-for="key in layout.whites"
      :key="key.midi"
      :x="key.x"
      y="0"
      :width="WHITE_WIDTH"
      :height="WHITE_HEIGHT"
      rx="3"
      :class="keyClass(key)"
      :style="fills[key.midi] ? { fill: fills[key.midi] } : undefined"
      @pointerdown="onDown($event, key.midi)"
    >
      <title v-if="titles[key.midi]">{{ titles[key.midi] }}</title>
    </rect>
    <rect
      v-for="key in layout.blacks"
      :key="key.midi"
      :x="key.x"
      y="0"
      :width="BLACK_WIDTH"
      :height="BLACK_HEIGHT"
      rx="2"
      :class="keyClass(key)"
      :style="fills[key.midi] ? { fill: fills[key.midi] } : undefined"
      @pointerdown="onDown($event, key.midi)"
    >
      <title v-if="titles[key.midi]">{{ titles[key.midi] }}</title>
    </rect>
    <!-- Marks middle C for orientation. -->
    <circle
      v-if="60 >= low && 60 <= high"
      :cx="layout.whites.find((k) => k.midi === 60)!.x + WHITE_WIDTH / 2"
      :cy="WHITE_HEIGHT - 10"
      r="3"
      class="middle-c"
    />
  </svg>
</template>

<style scoped>
.keyboard {
  width: 100%;
  display: block;
  touch-action: none;
  user-select: none;
}
.white {
  fill: #fff;
  stroke: #555;
  stroke-width: 1;
}
.black {
  fill: #222;
  stroke: #000;
}
.interactive rect {
  cursor: pointer;
}
.pressed.white {
  fill: #9cc3e6;
}
.pressed.black {
  fill: #3b78b0;
}
.solution {
  fill: #e0a43c !important;
}
.correct {
  fill: #6cc28f !important;
}
.wrong {
  fill: #e57373 !important;
}
.middle-c {
  fill: #aaa;
  pointer-events: none;
}
</style>
