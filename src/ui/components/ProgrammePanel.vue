<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { Programme, ProgrammePart, SelectionMode } from '@/exercises'
import { CATEGORY_LABELS } from '../categories'
import { PROMPT_LABELS, SELECTION_LABELS, keysSummary } from '../filterSummary'
import { programmeDescription } from '../programmeText'
import { usePracticeStore } from '../stores/practice'
import { useSettingsStore } from '../stores/settings'
import ChoiceChips from './ChoiceChips.vue'

const props = defineProps<{ programme: Programme }>()
const selection = defineModel<SelectionMode>('selection', { required: true })
const { settings } = useSettingsStore()
const practice = usePracticeStore()
const router = useRouter()

const selectionOptions = (Object.keys(SELECTION_LABELS) as SelectionMode[]).map((value) => ({ value, label: SELECTION_LABELS[value] }))

function partSummary(part: ProgrammePart): string {
  return `${PROMPT_LABELS[part.category][part.filters.prompt]} · ${keysSummary(part.filters, settings.naming)}`
}

/** Opens the full filters of this category, starting from the programme's choice. */
async function customise(part: ProgrammePart) {
  await practice.adoptFilters(part.category, part.filters)
  await router.push(`/practice/${part.category}`)
}
</script>

<template>
  <div class="programme">
    <p class="description">{{ programmeDescription(props.programme) }}</p>
    <h3>Inhalt</h3>
    <ul class="parts">
      <li v-for="part in programme.parts" :key="part.category">
        <span>
          <strong>{{ CATEGORY_LABELS[part.category] }}</strong>
          <span class="summary">{{ partSummary(part) }}</span>
        </span>
        <button type="button" class="link" @click="customise(part)">Anpassen</button>
      </li>
    </ul>
    <h3>Auswahl</h3>
    <ChoiceChips v-model="selection" :options="selectionOptions" />
    <p class="hint">
      Problemfälle: langsamste 30 %, noch zu wenige Versuche oder kürzlich Fehler. „Anpassen“ übernimmt die Auswahl in
      deine eigenen Einstellungen der Kategorie.
    </p>
  </div>
</template>

<style scoped>
.programme {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.description {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
}
h3 {
  margin: 0.75rem 0 0.25rem;
  font-size: 1rem;
  color: var(--muted);
}
.parts {
  list-style: none;
  margin: 0;
  padding: 0;
}
.parts li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.6rem 0;
  border-bottom: 1px solid var(--border);
}
.summary {
  display: block;
  color: var(--muted);
  font-size: 0.9rem;
}
.link {
  border: none;
  background: none;
  color: var(--accent);
}
.hint {
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
