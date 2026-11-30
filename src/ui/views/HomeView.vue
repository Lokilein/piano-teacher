<script setup lang="ts">
import { CATEGORY_LABELS, CATEGORY_TILES } from '../categories'
</script>

<template>
  <div class="home">
    <h2>Was möchtest du üben?</h2>
    <div class="tiles">
      <component
        :is="tile.available ? 'RouterLink' : 'div'"
        v-for="tile in CATEGORY_TILES"
        :key="tile.category"
        :to="`/practice/${tile.category}`"
        class="tile"
        :class="{ disabled: !tile.available }"
      >
        <h3>{{ CATEGORY_LABELS[tile.category] }}</h3>
        <p>{{ tile.description }}</p>
        <span v-if="!tile.available" class="soon">kommt bald</span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
}
.tile {
  display: block;
  padding: 1.5rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: inherit;
  text-decoration: none;
  min-height: 140px;
}
a.tile:hover {
  border-color: var(--accent);
}
.tile h3 {
  margin: 0 0 0.5rem;
}
.tile p {
  margin: 0;
  color: var(--muted);
}
.disabled {
  opacity: 0.55;
}
.soon {
  display: inline-block;
  margin-top: 0.75rem;
  font-size: 0.85rem;
  color: var(--muted);
}
</style>
