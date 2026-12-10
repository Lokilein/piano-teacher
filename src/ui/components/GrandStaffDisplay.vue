<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { type GrandStaffOptions, renderGrandStaff } from '../notation/renderGrandStaff'

const props = defineProps<GrandStaffOptions>()
const container = ref<HTMLDivElement>()

// VexFlow ships its music font embedded; drawing before it is loaded measures wrong glyphs.
const fontsReady = document.fonts?.ready ?? Promise.resolve()

async function draw() {
  await fontsReady
  if (container.value) renderGrandStaff(container.value, props)
}

onMounted(draw)
watch(() => [props.keySignature, props.columns, props.slots, props.highlightLast], draw, { deep: true })
</script>

<template>
  <div ref="container" class="grand-staff" />
</template>

<style scoped>
.grand-staff {
  width: 100%;
  height: 100%;
}
</style>
