<script setup lang="ts">
import { computed } from 'vue'
import type { Result } from '@/session'
import { clefFor } from '@/theory'
import { useSettingsStore } from '../stores/settings'
import { solutionDetails, solutionNotes, solutionTitle } from '../solutionText'
import { formatSeconds } from '../format'
import StaffDisplay from './StaffDisplay.vue'

const props = defineProps<{ result: Result; playing: boolean }>()
defineEmits<{ continue: []; play: [which: 'solution' | 'answer']; stop: [] }>()
const { settings } = useSettingsStore()

const solution = computed(() => props.result.solution)
const clef = computed(() => solution.value.clef ?? clefFor(solution.value.chords.flat()))
const staffNotes = computed(() => solution.value.chords.map((pitches) => ({ pitches })))

/** "C-Dur-Akkord" must not wrap at its hyphens. */
const unbreakable = (text: string) => text.replaceAll('-', '\u2011')

const heading = computed(() => {
  switch (props.result.outcome) {
    case 'correct':
      if (!props.result.ear) return `Richtig! ${formatSeconds(props.result.timeMs)}`
      if (props.result.errors === 0) return 'Richtig gehört!'
      return `Richtig – nach ${props.result.errors} ${props.result.errors === 1 ? 'Fehlversuch' : 'Fehlversuchen'}`
    case 'gaveUp':
      return 'Lösung'
    case 'skipped':
      return 'Lösung (zählt nicht)'
  }
})
</script>

<template>
  <div class="result" :class="result.outcome">
    <div class="text">
      <div class="heading">{{ heading }}</div>
      <div class="title">{{ unbreakable(solutionTitle(solution, settings.naming)) }}</div>
      <div v-for="line in solutionDetails(solution, settings.naming)" :key="line" class="detail">{{ line }}</div>
      <div class="notes">{{ solutionNotes(solution, settings.naming) }}</div>
      <div class="listen">
        <button v-if="playing" @click="$emit('stop')">■ Stopp</button>
        <template v-else>
          <button @click="$emit('play', 'solution')">▶ Musterlösung</button>
          <button v-if="result.hasOwnAnswer" @click="$emit('play', 'answer')">▶ Meine Antwort</button>
        </template>
      </div>
      <button class="primary large" @click="$emit('continue')">Weiter</button>
      <div class="hint">oder beliebige Taste am Piano, Enter oder Leertaste</div>
    </div>
    <div class="staff">
      <StaffDisplay :clef="clef" :key-signature="solution.key" :notes="staffNotes" />
    </div>
  </div>
</template>

<style scoped>
.result {
  height: 100%;
  display: grid;
  grid-template-columns: minmax(300px, 1fr) 1.2fr;
  align-items: center;
  gap: 2rem;
  padding: 1rem 2rem;
  border-radius: 12px;
  background: var(--surface);
}
.result.correct {
  background: var(--success-bg);
}
.text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
}
.heading {
  font-size: 1.3rem;
  font-weight: 600;
  color: var(--muted);
}
.correct .heading {
  color: var(--success);
}
.title {
  font-size: clamp(2rem, 6vh, 3.5rem);
  font-weight: 700;
  line-height: 1.15;
}
.detail {
  font-size: clamp(1.1rem, 3vh, 1.5rem);
  color: var(--muted);
}
.notes {
  font-size: clamp(1.4rem, 4vh, 2.2rem);
  margin-bottom: 0.75rem;
}
.listen {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}
.hint {
  font-size: 0.9rem;
  color: var(--muted);
}
.staff {
  height: 100%;
  min-height: 0;
}
</style>
