<script setup lang="ts">
import { computed } from 'vue'
import type { Prompt } from '@/exercises'
import { pitchClassName } from '@/theory'
import { useSettingsStore } from '../stores/settings'
import type { StaffStatus } from '../notation/renderStaff'
import StaffDisplay from './StaffDisplay.vue'

const props = defineProps<{ prompt: Prompt; status: StaffStatus }>()
const { settings } = useSettingsStore()

const staffNotes = computed(() => {
  if (props.prompt.kind !== 'staff') return []
  const label = settings.showNoteNames
    ? props.prompt.pitches.map((p) => pitchClassName(p, settings.naming)).join(' ')
    : undefined
  return [{ pitches: props.prompt.pitches, label }]
})
</script>

<template>
  <div class="prompt" :class="status">
    <StaffDisplay
      v-if="prompt.kind === 'staff'"
      :clef="prompt.clef"
      :key-signature="prompt.key"
      :notes="staffNotes"
      :status="status"
    />
    <div v-else-if="prompt.kind === 'noteName'" class="text-prompt">
      {{ pitchClassName(prompt.pitchClass, settings.naming) }}
    </div>
  </div>
</template>

<style scoped>
.prompt {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  transition: background-color 0.15s;
}
.prompt.success {
  background: var(--success-bg);
}
.prompt.error {
  background: var(--error-bg);
}
.text-prompt {
  font-size: clamp(4rem, 14vh, 9rem);
  font-weight: 600;
}
.success .text-prompt {
  color: var(--success);
}
.error .text-prompt {
  color: var(--error);
}
</style>
