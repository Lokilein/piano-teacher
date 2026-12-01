<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { backupFileName, requestPersistentStorage } from '@/storage'
import MidiMonitor from '../components/MidiMonitor.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { sound, storage } from '../services'
import { performChord } from '@/theory'
import { useMidiStore } from '../stores/midi'
import { useSettingsStore } from '../stores/settings'

const settingsStore = useSettingsStore()
const settings = computed(() => settingsStore.settings)
const midi = useMidiStore()
const persisted = ref<boolean | null>(null)
const backupMessage = ref('')

onMounted(async () => {
  persisted.value = (await navigator.storage?.persisted?.()) ?? null
})

const windowChoice = computed({
  get: () => (settings.value.problemWindow === null ? 'all' : String(settings.value.problemWindow)),
  set: (value: string) => {
    settings.value.problemWindow = value === 'all' ? null : Number(value)
  },
})

async function askPersistence() {
  persisted.value = await requestPersistentStorage()
}

async function exportBackup() {
  const data = await storage.exportAll()
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = backupFileName()
  link.click()
  URL.revokeObjectURL(link.href)
  backupMessage.value = `${data.attempts.length} Versuche exportiert.`
}

async function importBackup(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const data = JSON.parse(await file.text())
    if (!confirm('Alle aktuellen Daten werden durch das Backup ersetzt. Fortfahren?')) return
    await storage.importAll(data)
    await settingsStore.load()
    backupMessage.value = `${data.attempts.length} Versuche importiert.`
  } catch (error) {
    backupMessage.value = error instanceof Error ? error.message : String(error)
  } finally {
    ;(event.target as HTMLInputElement).value = ''
  }
}

const statusText = computed(() => {
  const s = midi.status
  switch (s.state) {
    case 'connected':
      return `Verbunden mit ${s.device.name}`
    case 'noDevice':
      return 'Kein MIDI-Gerät gefunden – Kabel prüfen (Anschluss „USB to Host“).'
    case 'denied':
      return `MIDI-Zugriff verweigert: ${s.message}`
    case 'unsupported':
      return 'Dieser Browser unterstützt kein Web MIDI (Chrome verwenden, über localhost oder HTTPS).'
    default:
      return 'Wird verbunden …'
  }
})
</script>

<template>
  <div class="settings">
    <section>
      <h2>MIDI</h2>
      <p>{{ statusText }}</p>
      <button v-if="midi.status.state !== 'connected'" @click="midi.start()">Erneut verbinden</button>
      <label v-if="midi.devices.length > 1">
        Eingang
        <select :value="midi.status.state === 'connected' ? midi.status.device.id : ''" @change="midi.selectDevice(($event.target as HTMLSelectElement).value)">
          <option v-for="device in midi.devices" :key="device.id" :value="device.id">{{ device.name }}</option>
        </select>
      </label>
    </section>

    <section>
      <h2>Anzeige</h2>
      <label class="row">
        Notennamen
        <SegmentedControl
          v-model="settings.naming"
          :options="[
            { value: 'german', label: 'Deutsch (H)' },
            { value: 'english', label: 'Englisch (B)' },
          ]"
        />
      </label>
      <label class="row"><input v-model="settings.showNoteNames" type="checkbox" /> Notennamen unter der Note anzeigen</label>
      <label class="row"><input v-model="settings.showKeyboard" type="checkbox" /> Klaviatur unter der Notenzeile anzeigen</label>
      <label class="row"><input v-model="settings.showResult" type="checkbox" /> Nach jeder Aufgabe die Auflösung zeigen</label>
    </section>

    <section>
      <h2>Ton</h2>
      <p>
        {{ midi.soundOnPiano ? 'Die App spielt über das Piano (MIDI-Out).' : 'Die App spielt über den Lautsprecher des Tablets.' }}
        <button @click="sound.play(performChord([60, 64, 67], 'togetherThenBroken'))">▶ Testton</button>
      </p>
      <label class="row">
        <span class="volume-label">Lautstärke</span>
        <input v-model.number="settings.volume" type="range" min="10" max="100" step="5" class="volume" aria-label="Lautstärke" />
        <span class="volume-value">{{ settings.volume }} %</span>
      </label>
      <p class="note">Für Musterlösung, Aufgaben beim Hören und die Bildschirm-Tastatur.</p>
      <label class="row">
        <span class="volume-label">Meine Antwort</span>
        <input v-model.number="settings.answerVolume" type="range" min="10" max="100" step="5" class="volume" aria-label="Lautstärke meiner Antwort" />
        <span class="volume-value">{{ settings.answerVolume }} %</span>
      </label>
      <p class="note">
        Die Wiedergabe deiner Antwort wird auf diese Lautstärke angehoben, auch wenn du leise gespielt hast; laut und
        leise innerhalb deines Spiels bleiben erhalten. Dein Spiel am Piano selbst bleibt immer unverändert.
      </p>
      <label class="row"><input v-model="settings.autoPlaySolution" type="checkbox" /> Auflösung automatisch vorspielen (erst meine Antwort vom Piano, dann die Musterlösung)</label>
    </section>

    <section>
      <h2>Problemfälle</h2>
      <label class="row">
        Zeit-Median aus den letzten
        <select v-model="windowChoice">
          <option v-for="n in ['10', '20', '50']" :key="n" :value="n">{{ n }} Versuchen</option>
          <option value="all">allen Versuchen</option>
        </select>
      </label>
      <label class="row">
        Problemfall bei Fehlern in den letzten
        <select v-model.number="settings.errorWindow">
          <option v-for="n in [1, 2, 3, 5, 10]" :key="n" :value="n">{{ n }} Versuchen</option>
        </select>
      </label>
    </section>

    <section>
      <h2>Daten</h2>
      <p>
        Die Daten liegen nur auf diesem Gerät und hängen an Adresse und Port (immer denselben Port verwenden).
        <template v-if="persisted === true">Dauerhafte Speicherung ist aktiv.</template>
      </p>
      <div class="buttons">
        <button v-if="persisted === false" @click="askPersistence">Dauerhafte Speicherung anfragen</button>
        <button @click="exportBackup">Backup exportieren</button>
        <label class="button">
          Backup importieren
          <input type="file" accept="application/json,.json" hidden @change="importBackup" />
        </label>
      </div>
      <p v-if="backupMessage">{{ backupMessage }}</p>
    </section>

    <section class="debug">
      <h2>Debug</h2>
      <details>
        <summary>MIDI-Monitor</summary>
        <p class="note">
          Zeigt alles, was über MIDI ankommt, auch Nachrichten, die die App sonst ignoriert, und wann ein Anschluss
          verschwindet oder wiederkommt. Mit „Als Text kopieren“ lässt sich das Protokoll weitergeben.
        </p>
        <MidiMonitor />
      </details>
    </section>
  </div>
</template>

<style scoped>
.settings {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
  gap: 1.5rem 3rem;
}
section.debug {
  grid-column: 1 / -1;
}
summary {
  cursor: pointer;
  font-weight: 600;
  min-height: 44px;
  display: flex;
  align-items: center;
}
section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  align-items: flex-start;
}
h2 {
  margin: 0;
}
p {
  margin: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.volume {
  width: min(320px, 50vw);
}
.volume-label {
  min-width: 7.5em;
}
.volume-value {
  min-width: 3.5em;
}
.note {
  margin: 0.25rem 0 0;
  color: var(--muted);
  font-size: 0.9rem;
}
.buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
</style>
