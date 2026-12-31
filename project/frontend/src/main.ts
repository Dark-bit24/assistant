import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { startReminderEngine } from './services/reminders'
import './style.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)

app.mount('#app')

// Load persisted data, then start watching for due reminders.
import { useDataStore } from './stores/data'
const store = useDataStore()
store.load().then(() => {
  if (store.settings.onboarded) {
    startReminderEngine()
  }
})
