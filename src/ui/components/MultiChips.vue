<script setup lang="ts" generic="T extends string | number">
defineProps<{ options: { value: T; label: string }[] }>()
const model = defineModel<T[]>({ required: true })

/** At least one option stays selected – an empty selection would yield no tasks. */
function toggle(value: T) {
  if (model.value.includes(value)) {
    if (model.value.length > 1) model.value = model.value.filter((v) => v !== value)
  } else {
    model.value = [...model.value, value]
  }
}
</script>

<template>
  <div class="chips" role="group">
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      role="checkbox"
      :aria-checked="model.includes(option.value)"
      :class="{ active: model.includes(option.value) }"
      @click="toggle(option.value)"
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
