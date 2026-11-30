<script setup lang="ts">
import { CATEGORY_LABELS, CATEGORY_TILES } from '../categories'
</script>

<template>
  <div class="home">
    <h2>Was möchtest du üben?</h2>
    <div class="tiles">
      <RouterLink
        v-for="tile in CATEGORY_TILES"
        :key="tile.mode"
        :to="`/practice/${tile.mode}`"
        class="tile"
        :class="{ mix: tile.mode === 'mix' }"
      >
        <h3>{{ CATEGORY_LABELS[tile.mode] }}</h3>
        <p>{{ tile.description }}</p>
      </RouterLink>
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
.tile:hover {
  border-color: var(--accent);
}
.tile.mix {
  border-style: dashed;
}
.tile h3 {
  margin: 0 0 0.5rem;
}
.tile p {
  margin: 0;
  color: var(--muted);
}
</style>
