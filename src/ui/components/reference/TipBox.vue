<script setup lang="ts">
/** A short list of rules of thumb next to the reference data. */
defineProps<{ title: string; tips: readonly string[] }>()
</script>

<template>
  <section class="tip-box">
    <h3>{{ title }}</h3>
    <ul>
      <li v-for="tip in tips" :key="tip">{{ tip }}</li>
    </ul>
  </section>
</template>

<style scoped>
.tip-box {
  padding: 0.9rem 1.1rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}
h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}
ul {
  margin: 0;
  padding-left: 1.2rem;
}
li {
  margin: 0.3rem 0;
  line-height: 1.4;
}
</style>
