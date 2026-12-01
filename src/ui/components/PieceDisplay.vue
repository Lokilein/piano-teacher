<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { Piece } from '@/exercises'
import { type EventMark, renderPiece } from '../notation/renderPiece'

const props = defineProps<{ piece: Piece; marks: Record<string, EventMark> }>()

const container = ref<HTMLDivElement>()

// VexFlow ships its music font embedded; drawing before it is loaded measures wrong glyphs.
const fontsReady = document.fonts?.ready ?? Promise.resolve()

async function draw() {
  await fontsReady
  if (container.value) renderPiece(container.value, props)
}

onMounted(draw)
watch(() => [props.piece, props.marks], draw, { deep: true })
</script>

<template>
  <div ref="container" class="piece" />
</template>

<style scoped>
.piece {
  width: 100%;
  height: 100%;
}
</style>
