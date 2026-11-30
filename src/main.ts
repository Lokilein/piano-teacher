import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './ui/App.vue'
import { router } from './ui/router'
import { useMidiStore } from './ui/stores/midi'
import { useSettingsStore } from './ui/stores/settings'
import { requestPersistentStorage } from './storage'
import { speaker } from './ui/services'
import './ui/styles.css'

async function bootstrap() {
  const app = createApp(App).use(createPinia()).use(router)
  // Settings first: the MIDI connection needs the preferred device.
  await useSettingsStore().load()
  void useMidiStore().start()
  void requestPersistentStorage()
  void speaker.load()
  // Browsers start audio only after a user gesture; any tap or key will do.
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => speaker.unlock(), { capture: true })
  app.mount('#app')
}

void bootstrap()
