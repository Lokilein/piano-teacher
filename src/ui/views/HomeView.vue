<script setup lang="ts">
import { computed } from 'vue'
import { type PathGroup, earPath, learningPath, pathSteps } from '@/exercises'
import { type Key, accidentalCount, keyId, keyName } from '@/theory'
import { CATEGORY_LABELS, CATEGORY_TILES } from '../categories'
import { accidentalsLabel, keyNames, tileText } from '../programmeText'
import { useSettingsStore } from '../stores/settings'

const { settings } = useSettingsStore()
const path = learningPath()
const ear = earPath()

const isSelected = (key: Key) => settings.pathKeyIds.includes(keyId(key))
const selectedKeys = computed(() => {
  const keys = path.flatMap((g) => g.keys).filter(isSelected)
  return keys.length > 0 ? keys : [path[0].keys[0]]
})
const steps = computed(() => pathSteps(selectedKeys.value))
/** The review covers everything up to the selected key with the most accidentals. */
const review = computed(() => {
  const most = Math.max(...selectedKeys.value.map(accidentalCount))
  return path.find((g) => g.accidentals === most)!.review
})

/** Several keys can be practised together, e.g. all keys with one accidental. */
function toggleKey(key: Key) {
  const id = keyId(key)
  const ids = selectedKeys.value.map(keyId)
  if (!ids.includes(id)) settings.pathKeyIds = [...ids, id]
  else if (ids.length > 1) settings.pathKeyIds = ids.filter((k) => k !== id)
}

/** Tapping the group name selects exactly its keys; more can be added one by one. */
function selectGroup(group: PathGroup) {
  settings.pathKeyIds = group.keys.map(keyId)
}
</script>

<template>
  <div class="home">
    <section>
      <h2>Lernpfad</h2>
      <p class="intro">
        Tonart für Tonart durch den Quintenzirkel, jede Dur-Tonart mit ihrer parallelen Moll-Tonart. In jeder Tonart
        erst die Töne, dann die Tonleiter, die Dreiklänge und die Intervalle. Mehrere Tonarten lassen sich zusammen
        üben: mehrere antippen, oder die Überschrift einer Gruppe für alle Tonarten mit so vielen Vorzeichen.
      </p>
      <div class="keys">
        <div v-for="group in path" :key="group.accidentals" class="key-group">
          <button type="button" class="group-label" @click="selectGroup(group)">{{ accidentalsLabel(group.accidentals) }}</button>
          <span class="chips" role="group" :aria-label="accidentalsLabel(group.accidentals)">
            <button
              v-for="key in group.keys"
              :key="keyId(key)"
              type="button"
              role="checkbox"
              class="chip"
              :class="{ selected: isSelected(key) }"
              :aria-checked="isSelected(key)"
              @click="toggleKey(key)"
            >
              {{ keyName(key, settings.naming) }}
            </button>
          </span>
        </div>
      </div>
      <p class="chosen">Gewählt: <strong>{{ keyNames(selectedKeys, settings.naming) }}</strong></p>
      <ol class="steps">
        <li v-for="step in steps" :key="step.id">
          <RouterLink :to="`/programme/${step.id}`" class="tile">
            <h3>{{ tileText(step).title }}</h3>
            <p>{{ tileText(step).description }}</p>
          </RouterLink>
        </li>
        <li class="review">
          <RouterLink :to="`/programme/${review.id}`" class="tile">
            <h3>{{ tileText(review).title }}</h3>
            <p>{{ tileText(review).description }}</p>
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
      <h2>Vom Blatt spielen</h2>
      <p class="intro">Kurze, immer neue Stücke von einem Ton bis zu beiden Händen mit Akkorden.</p>
      <div class="custom">
        <RouterLink to="/sight-reading" class="tile">
          <h3>Vom Blatt spielen</h3>
          <p>1–4 Takte nach Stufen, einhändig oder zweihändig</p>
        </RouterLink>
      </div>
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
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  font-size: 0.8rem;
  color: var(--muted);
  text-decoration: underline dotted;
}
.chosen {
  margin: 0 0 0.75rem;
  color: var(--muted);
}
.chosen strong {
  color: var(--text);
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
