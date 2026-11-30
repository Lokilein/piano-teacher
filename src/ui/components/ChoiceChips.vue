<script setup lang="ts" generic="T extends string | number | boolean">
defineProps<{ options: { value: T; label: string }[] }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="chips" role="radiogroup">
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
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
button {
  border-radius: 999px;
  padding: 0.4rem 1rem;
}
button.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
</style>
