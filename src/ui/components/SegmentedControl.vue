<script setup lang="ts" generic="T extends string | number | boolean | null">
defineProps<{ options: { value: T; label: string }[] }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="segmented" role="radiogroup">
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      role="radio"
      :aria-checked="model === option.value"
      :class="{ active: model === option.value }"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.segmented {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
}
button {
  border: none;
  border-radius: 0;
  background: var(--surface);
  padding: 0.5rem 0.9rem;
  min-height: 44px;
}
button + button {
  border-left: 1px solid var(--border);
}
button.active {
  background: var(--accent);
  color: #fff;
}
</style>
