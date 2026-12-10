<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { FreePlay, type PlayedColumn, VISIBLE_COLUMNS } from '@/session'
import { ALL_KEYS, C_MAJOR, type Key, keyId, keyName, parseKeyId, pitchName, spellInKey } from '@/theory'
import GrandStaffDisplay from '../components/GrandStaffDisplay.vue'
import PianoKeyboard from '../components/PianoKeyboard.vue'
import { createWakeLock } from '../composables/useWakeLock'
import { inputHub, sound } from '../services'
import { useMidiStore } from '../stores/midi'
import { useSettingsStore } from '../stores/settings'

/**
 * Free playing to try out melodies: every key is shown on the staff and on the
 * keyboard, and sounds (the piano by itself, the screen keyboard via the app).
 * No task, no end, no rating.
 */
const midi = useMidiStore()
const { settings } = useSettingsStore()

const freePlay = new FreePlay()
const columns = shallowRef<PlayedColumn[]>([])
const replaying = ref(false)
const wakeLock = createWakeLock()
const cleanup: (() => void)[] = []

onMounted(() => {
  cleanup.push(
    inputHub.subscribe((event) => {
      if (event.type === 'on') {
        // Playing on interrupts the replay, as on the result page.
        sound.stop()
        freePlay.press(event.midi, event.time, event.velocity, event.source !== 'screen')
      } else {
        freePlay.release(event.midi, event.time)
      }
      columns.value = freePlay.columnsShown
    }),
    sound.onPlayingChange((playing) => (replaying.value = playing)),
  )
  void wakeLock.enable()
})

onBeforeUnmount(() => {
  for (const off of cleanup) off()
  sound.stop()
  void wakeLock.disable()
})

const key = computed<Key>(() => {
  try {
    return parseKeyId(settings.freePlayKeyId)
  } catch {
    return C_MAJOR
  }
})
const keyOptions = computed(() => ALL_KEYS.map((k) => ({ id: keyId(k), label: keyName(k, settings.naming) })))

const names = (keys: readonly number[]) => keys.map((k) => pitchName(spellInKey(k, key.value), settings.naming))

const staffColumns = computed(() =>
  columns.value.map((c) => ({
    pitches: c.keys.map((k) => spellInKey(k, key.value)),
    labels: settings.freePlayNoteNames ? names(c.keys).reverse() : undefined,
  })),
)

/** What is held right now, or else what was played last. */
const current = computed(() => {
  const held = [...midi.held].sort((a, b) => a - b)
  const keys = held.length > 0 ? held : (columns.value.at(-1)?.keys ?? [])
  return names(keys).join(' · ')
})

function replay() {
  if (replaying.value) sound.stop()
  else void sound.play(freePlay.performance(performance.now()))
}

function startOver() {
  sound.stop()
  freePlay.clear()
  columns.value = []
}
</script>

<template>
  <div class="free-play">
    <div class="toolbar">
      <h2>Freies Spiel</h2>
      <label>
        Tonart
        <select v-model="settings.freePlayKeyId" aria-label="Tonart">
          <option v-for="k in keyOptions" :key="k.id" :value="k.id">{{ k.label }}</option>
        </select>
      </label>
      <label class="check">
        <input v-model="settings.freePlayNoteNames" type="checkbox" />
        Notennamen
      </label>
      <button type="button" :disabled="columns.length === 0" @click="replay">
        {{ replaying ? 'Stopp' : 'Anhören' }}
      </button>
      <button type="button" :disabled="columns.length === 0" @click="startOver">Neu beginnen</button>
    </div>

    <div class="staff">
      <GrandStaffDisplay :key-signature="key" :columns="staffColumns" :slots="VISIBLE_COLUMNS" :highlight-last="true" />
    </div>

    <p class="current" aria-live="polite">
      <template v-if="current">{{ current }}</template>
      <span v-else class="muted">Spiel einen Ton – am Piano oder auf der Tastatur unten.</span>
    </p>

    <PianoKeyboard
      class="keys"
      :pressed="midi.held"
      :interactive="true"
      @press="midi.pressVirtual"
      @release="midi.releaseVirtual"
    />
  </div>
</template>

<style scoped>
.free-play {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  height: 100%;
  min-height: 0;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.5rem;
}
.toolbar h2 {
  margin: 0 auto 0 0;
}
.toolbar label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.staff {
  flex: 1;
  min-height: 180px;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}
.current {
  margin: 0;
  min-height: 2.2rem;
  font-size: 1.6rem;
  font-weight: 600;
  text-align: center;
}
.muted {
  font-size: 1rem;
  font-weight: 400;
  color: var(--muted);
}
.keys {
  flex: none;
}
</style>
