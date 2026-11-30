import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './ui/App.vue'
import { router } from './ui/router'
import { useMidiStore } from './ui/stores/midi'
import { useSettingsStore } from './ui/stores/settings'
import { requestPersistentStorage } from './storage'
import './ui/styles.css'

async function bootstrap() {
  const app = createApp(App).use(createPinia()).use(router)
  // Settings first: the MIDI connection needs the preferred device.
  await useSettingsStore().load()
  void useMidiStore().start()
  void requestPersistentStorage()
  app.mount('#app')
}

void bootstrap()
