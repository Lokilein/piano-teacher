<script setup lang="ts">
import { computed } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useMidiStore } from './stores/midi'
import { usePracticeStore } from './stores/practice'
import { useSightReadingStore } from './stores/sightReading'

const midi = useMidiStore()
const practice = usePracticeStore()
const sightReading = useSightReadingStore()
const version = __APP_VERSION__

// Updates wait for confirmation so a running exercise is never interrupted.
const { needRefresh, updateServiceWorker } = useRegisterSW()

const midiLabel = computed(() => {
  const s = midi.status
  if (s.state === 'connected') return s.device.name
  if (s.state === 'noDevice') return 'Kein Piano'
  if (s.state === 'idle') return 'MIDI …'
  return 'Kein MIDI'
})
</script>

<template>
  <div class="app" :class="{ practising: practice.isActive || sightReading.isActive }">
    <header>
      <h1><RouterLink to="/">Klavier-Trainer</RouterLink></h1>
      <nav>
        <RouterLink to="/">Üben</RouterLink>
        <RouterLink to="/free-play">Freies Spiel</RouterLink>
        <RouterLink to="/stats">Auswertung</RouterLink>
        <RouterLink to="/reference">Nachschlagen</RouterLink>
        <RouterLink to="/settings">Einstellungen</RouterLink>
      </nav>
      <RouterLink to="/settings" class="midi" :class="midi.status.state">● {{ midiLabel }}</RouterLink>
    </header>

    <div v-if="needRefresh" class="update">
      Neue Version verfügbar.
      <button class="primary" @click="updateServiceWorker(true)">Jetzt aktualisieren</button>
      <button @click="needRefresh = false">Später</button>
    </div>

    <main>
      <RouterView />
    </main>

    <footer>Version {{ version }}</footer>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100dvh;
}
header {
  display: flex;
  align-items: center;
  gap: 2rem;
  padding: 0.5rem 1.5rem;
  background: var(--header);
  color: #fff;
}
header a {
  color: inherit;
  text-decoration: none;
}
h1 {
  margin: 0;
  font-size: 1.25rem;
}
nav {
  display: flex;
  gap: 1.25rem;
  flex: 1;
}
nav a {
  opacity: 0.75;
  padding: 0.5rem 0;
}
nav a.router-link-exact-active {
  opacity: 1;
  border-bottom: 2px solid var(--highlight);
}
.midi {
  font-size: 0.9rem;
  opacity: 0.9;
}
.midi.connected {
  color: #8fd8a8;
}
.midi.noDevice,
.midi.denied,
.midi.unsupported {
  color: #f0b2a8;
}
.update {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.5rem 1.5rem;
  background: #fff4d6;
}
main {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 1rem 1.5rem;
}
.practising main {
  overflow: hidden;
}
footer {
  padding: 0.25rem 1.5rem;
  font-size: 0.75rem;
  color: var(--muted);
  text-align: right;
}
</style>
