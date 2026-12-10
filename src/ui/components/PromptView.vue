<script setup lang="ts">
import { computed } from 'vue'
import type { Prompt } from '@/exercises'
import { chordQualityName, chordSymbol, degreeChordKindName, intervalName, inversionName, keyName, pitchClassName, romanNumeral } from '@/theory'
import { useSettingsStore } from '../stores/settings'
import type { StaffStatus } from '../notation/renderStaff'
import StaffDisplay from './StaffDisplay.vue'
import type { Category } from '@/exercises'

const LISTEN_TITLES: Record<Category, string> = {
  notes: 'Welcher Ton?',
  scales: 'Welche Tonleiter?',
  chords: 'Welcher Akkord?',
  intervals: 'Welches Intervall?',
}
/** Scales start on the tonic, a chord is found from its lowest note. */
const HINT_ROLES: Record<Category, Record<'start' | 'lowest' | 'reference', string>> = {
  notes: { start: 'Start', lowest: 'Tiefster Ton', reference: 'Bezugston' },
  scales: { start: 'Grundton', lowest: 'Grundton', reference: 'Bezugston' },
  chords: { start: 'Start', lowest: 'Tiefster Ton', reference: 'Bezugston' },
  intervals: { start: 'Startton', lowest: 'Tiefster Ton', reference: 'Bezugston' },
}

const props = withDefaults(
  /**
   * `hideNames`: when the task is to name the notes, the names must not be shown.
   * `hideSub`: the small line would describe the wrong task (tapping a key's accidentals).
   */
  defineProps<{ prompt: Prompt; status: StaffStatus; playing?: boolean; hideNames?: boolean; hideSub?: boolean }>(),
  { playing: false, hideNames: false, hideSub: false },
)
defineEmits<{ listen: [] }>()
const { settings } = useSettingsStore()

const staffNotes = computed(() => {
  if (props.prompt.kind !== 'staff') return []
  return props.prompt.chords.map((pitches) => ({
    pitches,
    label: settings.showNoteNames && !props.hideNames ? pitches.map((p) => pitchClassName(p, settings.naming)).join(' ') : undefined,
  }))
})

/** Text prompts: a big main line and a smaller hint below. */
const text = computed<{ main: string; sub?: string } | null>(() => {
  const p = props.prompt
  const naming = settings.naming
  switch (p.kind) {
    case 'noteName':
      return { main: pitchClassName(p.pitchClass, naming) }
    case 'scaleName':
      return { main: keyName(p.key, naming), sub: 'Tonleiter, eine Oktave aufwärts' }
    case 'chordName': {
      const triad = p.quality === 'major' || p.quality === 'minor'
      const sub = triad ? inversionName(p.inversion) : `${chordQualityName(p.quality)} · ${inversionName(p.inversion)}`
      return { main: chordSymbol(p.root, p.quality, naming), sub }
    }
    case 'chordDegree':
      return {
        main: `Stufe ${romanNumeral(p.degree)} in ${keyName(p.key, naming)}`,
        sub: `${degreeChordKindName(p.chordKind)} · ${inversionName(p.inversion)}`,
      }
    case 'intervalName':
      return {
        main: intervalName(p.interval),
        sub: `${p.direction === 'up' ? 'aufwärts' : 'abwärts'} von ${pitchClassName(p.start, naming)}`,
      }
    case 'listen': {
      const hint = p.hint && `${HINT_ROLES[p.category][p.hint.role]}: ${pitchClassName(p.hint.pitchClass, naming)}${p.hint.role === 'reference' ? ' (zuerst gespielt)' : ''}`
      return { main: LISTEN_TITLES[p.category], sub: hint ?? undefined }
    }
    default:
      return null
  }
})
</script>

<template>
  <div class="prompt" :class="status">
    <StaffDisplay
      v-if="prompt.kind === 'staff'"
      :clef="prompt.clef"
      :key-signature="prompt.key"
      :notes="staffNotes"
      :status="status"
    />
    <div v-else-if="prompt.kind === 'keySignature'" class="signature">
      <div class="signature-staff">
        <StaffDisplay :clef="prompt.clef" :key-signature="prompt.key" :notes="[]" />
      </div>
      <div class="text-prompt">{{ prompt.key.mode === 'major' ? 'Dur' : 'Moll' }}</div>
    </div>
    <div v-else-if="text" class="text">
      <div class="text-prompt" :class="{ listen: prompt.kind === 'listen' }">{{ text.main }}</div>
      <div v-if="text.sub && !hideSub" class="sub">{{ text.sub }}</div>
      <button v-if="prompt.kind === 'listen'" class="listen-again large" :disabled="playing" @click="$emit('listen')">
        {{ playing ? '♪ Spielt …' : '▶ Nochmal anhören' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.prompt {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  transition: background-color 0.15s;
}
.prompt.success {
  background: var(--success-bg);
}
.prompt.error {
  background: var(--error-bg);
}
.text {
  text-align: center;
}
.text-prompt {
  font-size: clamp(3.5rem, 12vh, 8rem);
  font-weight: 600;
  line-height: 1.1;
}
.text-prompt.listen {
  font-size: clamp(2.5rem, 9vh, 5.5rem);
}
.listen-again {
  margin-top: 1.5rem;
}
.sub {
  font-size: clamp(1.4rem, 4vh, 2.4rem);
  color: var(--muted);
  margin-top: 0.5rem;
}
.signature {
  height: 100%;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
}
.signature-staff {
  height: 100%;
  width: 40%;
}
.success .text-prompt {
  color: var(--success);
}
.error .text-prompt {
  color: var(--error);
}
</style>
