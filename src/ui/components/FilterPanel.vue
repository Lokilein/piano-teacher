<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Category, ClefFilter, ExerciseFilters, PromptFilter, SelectionMode } from '@/exercises'
import type { PresetRecord } from '@/storage'
import {
  ALL_KEYS,
  C_MAJOR,
  HIGHEST_PIANO_KEY,
  LOWEST_PIANO_KEY,
  keyId,
  keyName,
  pitchName,
  signatureFifths,
  spellInKey,
} from '@/theory'
import { storage } from '../services'
import { plainCopy } from '../plainCopy'
import { useSettingsStore } from '../stores/settings'
import SegmentedControl from './SegmentedControl.vue'

const props = defineProps<{ category: Category; taskCount: number }>()
const filters = defineModel<ExerciseFilters>({ required: true })
const { settings } = useSettingsStore()

const keyOptions = computed(() =>
  [...ALL_KEYS]
    .sort((a, b) => signatureFifths(a) - signatureFifths(b) || a.mode.localeCompare(b.mode))
    .map((key) => ({ id: keyId(key), label: `${keyName(key, settings.naming)} (${signatureLabel(signatureFifths(key))})` })),
)

function signatureLabel(fifths: number): string {
  if (fifths === 0) return 'keine Vorzeichen'
  return `${Math.abs(fifths)} ${fifths > 0 ? '♯' : '♭'}`
}

const pianoKeys = computed(() => {
  const keys = []
  for (let midi = LOWEST_PIANO_KEY; midi <= HIGHEST_PIANO_KEY; midi++) {
    keys.push({ midi, label: pitchName(spellInKey(midi, C_MAJOR), settings.naming) })
  }
  return keys
})

const clefOptions: { value: ClefFilter; label: string }[] = [
  { value: 'treble', label: 'Violin' },
  { value: 'bass', label: 'Bass' },
  { value: 'both', label: 'Beide' },
]
const promptOptions: { value: PromptFilter; label: string }[] = [
  { value: 'staff', label: 'Als Note' },
  { value: 'name', label: 'Als Name' },
  { value: 'both', label: 'Beides' },
]
const selectionOptions: { value: SelectionMode; label: string }[] = [
  { value: 'random', label: 'Zufall' },
  { value: 'problems', label: 'Problemfälle' },
  { value: 'weighted', label: 'Gewichtet' },
]

const keyMode = computed({
  get: () => filters.value.keys.kind,
  set: (kind) => {
    filters.value.keys = kind === 'single' ? { kind, keyId: keyId(C_MAJOR) } : { kind, max: 0 }
  },
})

const rangeMode = computed({
  get: () => filters.value.range.kind,
  set: (kind) => {
    filters.value.range = kind === 'ledger' ? { kind, ledgerLines: 1 } : { kind, low: 48, high: 84 }
  },
})

// Presets
const presets = ref<PresetRecord[]>([])
const presetName = ref('')

async function loadPresets() {
  presets.value = await storage.presets.list(props.category)
}

async function savePreset() {
  const name = presetName.value.trim()
  if (!name) return
  const existing = presets.value.find((p) => p.name === name)
  await storage.presets.save({ id: existing?.id, name, category: props.category, filters: plainCopy(filters.value) })
  presetName.value = ''
  await loadPresets()
}

function applyPreset(preset: PresetRecord) {
  filters.value = plainCopy(preset.filters as ExerciseFilters)
}

async function removePreset(preset: PresetRecord) {
  if (preset.id !== undefined && confirm(`Vorlage „${preset.name}“ löschen?`)) {
    await storage.presets.remove(preset.id)
    await loadPresets()
  }
}

onMounted(loadPresets)

const maxAccidentalChoices = [0, 1, 2, 3, 4, 5, 6, 7]
</script>

<template>
  <div class="filters">
    <section>
      <h3>Tonarten</h3>
      <SegmentedControl
        v-model="keyMode"
        :options="[
          { value: 'maxAccidentals', label: 'Bis n Vorzeichen' },
          { value: 'single', label: 'Einzelne Tonart' },
        ]"
      />
      <select v-if="filters.keys.kind === 'maxAccidentals'" v-model.number="filters.keys.max">
        <option v-for="n in maxAccidentalChoices" :key="n" :value="n">
          {{ n === 0 ? 'Keine Vorzeichen (C-Dur/a-Moll)' : `bis ${n} Vorzeichen` }}
        </option>
      </select>
      <select v-else v-model="filters.keys.keyId">
        <option v-for="option in keyOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
      </select>
    </section>

    <section>
      <h3>Abfrageart</h3>
      <SegmentedControl v-model="filters.prompt" :options="promptOptions" />
    </section>

    <section v-if="filters.prompt !== 'name'">
      <h3>Schlüssel</h3>
      <SegmentedControl v-model="filters.clef" :options="clefOptions" />
    </section>

    <section v-if="filters.prompt !== 'name'">
      <h3>Tonumfang</h3>
      <SegmentedControl
        v-model="rangeMode"
        :options="[
          { value: 'ledger', label: 'Notenzeile + Hilfslinien' },
          { value: 'keys', label: 'Tastenbereich' },
        ]"
      />
      <select v-if="filters.range.kind === 'ledger'" v-model.number="filters.range.ledgerLines">
        <option v-for="n in [0, 1, 2, 3, 4]" :key="n" :value="n">
          {{ n === 0 ? 'Nur die fünf Linien' : `bis ${n} Hilfslinie${n > 1 ? 'n' : ''}` }}
        </option>
      </select>
      <div v-else class="range">
        <select v-model.number="filters.range.low">
          <option v-for="k in pianoKeys" :key="k.midi" :value="k.midi">{{ k.label }}</option>
        </select>
        <span>bis</span>
        <select v-model.number="filters.range.high">
          <option v-for="k in pianoKeys" :key="k.midi" :value="k.midi">{{ k.label }}</option>
        </select>
      </div>
    </section>

    <section>
      <h3>Auswahl</h3>
      <SegmentedControl v-model="filters.selection" :options="selectionOptions" />
    </section>

    <p class="count" :class="{ empty: taskCount === 0 }">
      {{ taskCount === 0 ? 'Keine Aufgaben für diese Filter.' : `${taskCount} ${taskCount === 1 ? 'Aufgabe' : 'Aufgaben'}` }}
    </p>

    <section class="presets">
      <h3>Vorlagen</h3>
      <div class="preset-list">
        <span v-for="preset in presets" :key="preset.id" class="preset">
          <button type="button" @click="applyPreset(preset)">{{ preset.name }}</button>
          <button type="button" class="remove" :aria-label="`${preset.name} löschen`" @click="removePreset(preset)">×</button>
        </span>
        <span v-if="presets.length === 0" class="hint">Noch keine Vorlagen gespeichert.</span>
      </div>
      <form class="save-preset" @submit.prevent="savePreset">
        <input v-model="presetName" placeholder="Name, z. B. „Bass, max. 2 Vorzeichen“" />
        <button type="submit" :disabled="!presetName.trim()">Speichern</button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem 2rem;
}
section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  align-items: flex-start;
}
h3 {
  margin: 0;
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
}
.range {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.count {
  grid-column: 1 / -1;
  margin: 0;
  font-weight: 600;
}
.count.empty {
  color: var(--error);
}
.presets {
  grid-column: 1 / -1;
}
.preset-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.preset {
  display: inline-flex;
}
.preset button:first-child {
  border-radius: 8px 0 0 8px;
}
.preset .remove {
  border-radius: 0 8px 8px 0;
  border-left: none;
}
.save-preset {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  max-width: 560px;
}
.save-preset input {
  flex: 1;
}
.hint {
  color: var(--muted);
}
</style>
