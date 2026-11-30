<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Category, type SelectionMode, CATEGORIES } from '@/exercises'
import { CATEGORY_LABELS } from '../categories'
import { SELECTION_LABELS } from '../filterSummary'
import { DEFAULT_MIX, type MixSettings } from '../stores/practice'
import { plainCopy } from '../plainCopy'
import ChoiceChips from './ChoiceChips.vue'
import FilterSection from './FilterSection.vue'
import MultiChips from './MultiChips.vue'

const mix = defineModel<MixSettings>({ required: true })

const openSection = ref<'categories' | 'selection' | null>(null)
const toggle = (id: 'categories' | 'selection') => (openSection.value = openSection.value === id ? null : id)

const categoryOptions = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }))
const selectionOptions = (Object.keys(SELECTION_LABELS) as SelectionMode[]).map((value) => ({
  value,
  label: SELECTION_LABELS[value],
}))

const categoriesSummary = computed(() =>
  mix.value.categories.length === CATEGORIES.length
    ? 'Alle'
    : CATEGORIES.filter((c: Category) => mix.value.categories.includes(c))
        .map((c) => CATEGORY_LABELS[c])
        .join(', '),
)
</script>

<template>
  <div class="filters">
    <FilterSection title="Kategorien" :summary="categoriesSummary" :open="openSection === 'categories'" @toggle="toggle('categories')">
      <MultiChips v-model="mix.categories" :options="categoryOptions" />
      <span class="hint">Jede Kategorie nutzt die Auswahl, mit der du sie zuletzt geübt hast.</span>
    </FilterSection>

    <FilterSection
      title="Auswahl"
      :summary="SELECTION_LABELS[mix.selection]"
      :open="openSection === 'selection'"
      @toggle="toggle('selection')"
    >
      <ChoiceChips v-model="mix.selection" :options="selectionOptions" />
    </FilterSection>

    <button type="button" class="reset" @click="mix = plainCopy(DEFAULT_MIX)">Auf Standard zurücksetzen</button>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-direction: column;
}
.hint {
  color: var(--muted);
  font-size: 0.9rem;
}
.reset {
  align-self: flex-start;
  margin-top: 1rem;
  border: none;
  background: none;
  color: var(--accent);
  padding-left: 0.25rem;
}
</style>
