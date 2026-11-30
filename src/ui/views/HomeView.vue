<script setup lang="ts">
import { computed } from 'vue'
import { earPath, learningPath } from '@/exercises'
import { keyId, keyName } from '@/theory'
import { CATEGORY_LABELS, CATEGORY_TILES } from '../categories'
import { accidentalsLabel, tileText } from '../programmeText'
import { useSettingsStore } from '../stores/settings'

const { settings } = useSettingsStore()
const path = learningPath()
const ear = earPath()

const selectedGroup = computed(() => path.find((g) => g.keys.some((k) => keyId(k.key) === settings.pathKeyId)) ?? path[0])
const selectedKey = computed(() => selectedGroup.value.keys.find((k) => keyId(k.key) === settings.pathKeyId) ?? selectedGroup.value.keys[0])
</script>

<template>
  <div class="home">
    <section>
      <h2>Lernpfad</h2>
      <p class="intro">
        Tonart für Tonart durch den Quintenzirkel, jede Dur-Tonart mit ihrer parallelen Moll-Tonart. In jeder Tonart
        erst die Töne, dann die Tonleiter, die Dreiklänge und die Intervalle.
      </p>
      <div class="keys">
        <div v-for="group in path" :key="group.accidentals" class="key-group">
          <span class="group-label">{{ accidentalsLabel(group.accidentals) }}</span>
          <span class="chips" role="radiogroup" :aria-label="accidentalsLabel(group.accidentals)">
            <button
              v-for="entry in group.keys"
              :key="keyId(entry.key)"
              type="button"
              role="radio"
              class="chip"
              :class="{ selected: entry === selectedKey }"
              :aria-checked="entry === selectedKey"
              @click="settings.pathKeyId = keyId(entry.key)"
            >
              {{ keyName(entry.key, settings.naming) }}
            </button>
          </span>
        </div>
      </div>
      <ol class="steps">
        <li v-for="step in selectedKey.steps" :key="step.id">
          <RouterLink :to="`/programme/${step.id}`" class="tile">
            <h3>{{ tileText(step).title }}</h3>
            <p>{{ tileText(step).description }}</p>
          </RouterLink>
        </li>
        <li class="review">
          <RouterLink :to="`/programme/${selectedGroup.review.id}`" class="tile">
            <h3>{{ tileText(selectedGroup.review).title }}</h3>
            <p>{{ tileText(selectedGroup.review).description }}</p>
          </RouterLink>
        </li>
      </ol>
    </section>

    <section>
      <h2>Gehörbildung</h2>
      <p class="intro">Hören und nachspielen, Stufe für Stufe schwerer. Gewertet wird nur richtig oder falsch.</p>
      <ol class="steps">
        <li v-for="level in ear" :key="level.id">
          <RouterLink :to="`/programme/${level.id}`" class="tile">
            <h3>{{ tileText(level).title }}</h3>
            <p>{{ tileText(level).description }}</p>
          </RouterLink>
        </li>
      </ol>
    </section>

    <section>
      <h2>Eigene Einstellungen</h2>
      <p class="intro">Jede Kategorie mit allen Filtern, und der Mix daraus.</p>
      <div class="custom">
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
    </section>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 2rem;
  padding-bottom: 2rem;
}
h2 {
  margin: 0 0 0.25rem;
}
.intro {
  margin: 0 0 1rem;
  color: var(--muted);
}
.keys {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  margin-bottom: 1rem;
}
.key-group {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.group-label {
  font-size: 0.8rem;
  color: var(--muted);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.chip {
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
}
.chip.selected {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.steps {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
}
.steps li {
  counter-increment: step;
}
.steps li:not(.review) h3::before {
  content: counter(step) '. ';
  color: var(--muted);
}
.custom {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.75rem;
}
.tile {
  display: block;
  height: 100%;
  box-sizing: border-box;
  padding: 1rem 1.25rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: inherit;
  text-decoration: none;
}
.tile:hover {
  border-color: var(--accent);
}
.review .tile,
.tile.mix {
  border-style: dashed;
}
.tile h3 {
  margin: 0 0 0.35rem;
  font-size: 1.05rem;
}
.tile p {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
