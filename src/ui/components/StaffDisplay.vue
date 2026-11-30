<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { Clef, Key } from '@/theory'
import { type StaffNote, type StaffStatus, renderStaff } from '../notation/renderStaff'

const props = withDefaults(
  defineProps<{ clef: Clef; keySignature: Key; notes: StaffNote[]; status?: StaffStatus }>(),
  { status: 'neutral' },
)

const container = ref<HTMLDivElement>()

// VexFlow ships its music font embedded; drawing before it is loaded measures wrong glyphs.
const fontsReady = document.fonts?.ready ?? Promise.resolve()

async function draw() {
  await fontsReady
  if (container.value) renderStaff(container.value, props)
}

onMounted(draw)
watch(() => [props.clef, props.keySignature, props.notes, props.status], draw, { deep: true })
</script>

<template>
  <div ref="container" class="staff" />
</template>

<style scoped>
.staff {
  width: 100%;
  height: 100%;
}
</style>
