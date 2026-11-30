<script setup lang="ts">
defineProps<{ title: string; summary: string; open: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <section class="filter-section" :class="{ open }">
    <button type="button" class="header" :aria-expanded="open" @click="$emit('toggle')">
      <span class="title">{{ title }}</span>
      <span class="summary">{{ summary }}</span>
      <span class="chevron" aria-hidden="true">›</span>
    </button>
    <div v-if="open" class="body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.filter-section {
  border-bottom: 1px solid var(--border);
}
.header {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 1rem;
  border: none;
  border-radius: 0;
  background: none;
  padding: 0.9rem 0.25rem;
  min-height: 60px;
  text-align: left;
}
.title {
  flex: 1;
  color: var(--muted);
}
.summary {
  font-weight: 600;
}
.chevron {
  font-size: 1.6rem;
  line-height: 1;
  color: var(--muted);
  transition: transform 0.15s;
}
.open .chevron {
  transform: rotate(90deg);
}
.body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 0.25rem 1rem;
}
</style>
