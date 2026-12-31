<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import { getSupportedTimezones } from '../../utils/timezones'

const store = useDataStore()
const timezones = getSupportedTimezones()
const savedNotice = ref(false)
const googleClientId = import.meta.env?.VITE_GOOGLE_CLIENT_ID || ''
const googleBtnContainer = ref<HTMLElement | null>(null)

function loadGoogleButton() {
  if (!googleClientId || !googleBtnContainer.value) return
  const init = () => {
    const g = (window as unknown as {
      google?: {
        accounts: {
          id: {
            initialize: (cfg: { client_id: string; callback: (r: { credential: string }) => void }) => void
            renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void
          }
        }
      }
    }).google
    if (!g || !googleBtnContainer.value) return
    g.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (res) => {
        authError.value = ''
        try {
          await store.loginWithGoogle(res.credential)
        } catch {
          authError.value = 'Google sign-in failed. Verify your backend and Client ID.'
        }
      },
    })
    g.accounts.id.renderButton(googleBtnContainer.value, { theme: 'outline', size: 'large', width: 260 })
  }
  if ((window as unknown as { google?: unknown }).google) {
    init()
    return
  }
  const script = document.createElement('script')
  script.src = 'https://accounts.google.com/gsi/client'
  script.async = true
  script.defer = true
  script.onload = init
  document.head.appendChild(script)
}

onMounted(() => {
  loadGoogleButton()
})

function save() {
  store.updateSettings({
    displayName: store.settings.displayName.trim() || store.settings.displayName,
    timezone: store.settings.timezone,
    schedulePreference: store.settings.schedulePreference,
  })
  savedNotice.value = true
  window.setTimeout(() => (savedNotice.value = false), 2500)
}

// Optional Backend Account & Sync
const authMode = ref<'login' | 'register'>('login')
const authEmail = ref('')
const authPassword = ref('')
const authBusy = ref(false)
const authError = ref('')

async function submitAuth() {
  if (!authEmail.value.trim() || !authPassword.value) return
  authBusy.value = true
  authError.value = ''
  try {
    if (authMode.value === 'register') {
      await store.registerWithBackend(
        authEmail.value.trim(),
        authPassword.value,
        store.settings.displayName || 'Cove User',
      )
    } else {
      await store.loginWithBackend(authEmail.value.trim(), authPassword.value)
    }
    authPassword.value = ''
  } catch (err: unknown) {
    const msg =
      (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
      'Could not connect to the backend server.'
    authError.value = msg
  } finally {
    authBusy.value = false
  }
}
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Profile</h2>
      <p class="text-sm text-surface-500 mb-6">Your name, time zone, and schedule preference.</p>

      <form @submit.prevent="save" class="space-y-4">
        <div>
          <label for="displayName" class="label">Display name</label>
          <input id="displayName" v-model="store.settings.displayName" type="text" class="input" />
        </div>
        <div>
          <label for="timezone" class="label">Time zone</label>
          <select id="timezone" v-model="store.settings.timezone" class="input">
            <option v-for="tz in timezones" :key="tz" :value="tz">{{ tz }}</option>
          </select>
        </div>
        <div>
          <label for="schedule" class="label">Daily schedule preference</label>
          <select id="schedule" v-model="store.settings.schedulePreference" class="input">
            <option value="">No preference</option>
            <option value="early">Early riser (reminders start ~6 AM)</option>
            <option value="standard">Standard day (reminders start ~8 AM)</option>
            <option value="evening">Evening person (reminders start ~10 AM)</option>
          </select>
        </div>
        <div class="flex items-center gap-3">
          <button type="submit" class="btn-primary">Save changes</button>
          <span v-if="savedNotice" class="text-sm text-accent-700">Saved</span>
        </div>
      </form>
    </section>

    <section class="card p-6">
      <div class="flex items-center justify-between gap-3 mb-2">
        <div>
          <h2 class="text-lg font-semibold text-surface-900">Backend Sync</h2>
          <p class="text-sm text-surface-500">
            Optional account sync with the FastAPI + MariaDB backend. Everything always works offline locally too.
          </p>
        </div>
        <span
          class="text-xs font-medium rounded-full px-2.5 py-1 shrink-0"
          :class="store.backendOnline ? 'bg-accent-50 text-accent-700 border border-accent-200' : 'bg-surface-100 text-surface-600 border border-surface-200'"
        >
          {{ store.backendOnline ? 'Server online' : 'Local-only mode' }}
        </span>
      </div>

      <div v-if="store.authUser" class="mt-4 p-4 rounded-xl bg-surface-50 border border-surface-200 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <p class="text-sm font-medium text-surface-900">Signed in as {{ store.authUser.email }}</p>
            <p class="text-xs text-surface-500">
              Status: {{ store.syncStatus }}
              <template v-if="store.lastSyncedAt"> · Last synced {{ new Date(store.lastSyncedAt).toLocaleTimeString() }}</template>
            </p>
          </div>
          <div class="flex gap-2">
            <button type="button" class="btn-secondary text-xs" @click="store.pushToBackend()">Sync now</button>
            <button type="button" class="btn-ghost text-xs text-red-600" @click="store.logoutBackend()">Sign out</button>
          </div>
        </div>
      </div>

      <form v-else-if="store.backendOnline" @submit.prevent="submitAuth" class="mt-4 space-y-3">
        <div class="flex gap-2">
          <button
            type="button"
            class="text-xs font-medium px-3 py-1.5 rounded-lg border"
            :class="authMode === 'login' ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-surface-600 border-surface-300'"
            @click="authMode = 'login'"
          >
            Sign in
          </button>
          <button
            type="button"
            class="text-xs font-medium px-3 py-1.5 rounded-lg border"
            :class="authMode === 'register' ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-surface-600 border-surface-300'"
            @click="authMode = 'register'"
          >
            Create account
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input v-model="authEmail" type="email" required class="input" placeholder="Email" />
          <input v-model="authPassword" type="password" required minlength="8" class="input" placeholder="Password (min 8 chars)" />
        </div>
        <p v-if="authError" class="text-xs text-red-600">{{ authError }}</p>
        <button type="submit" class="btn-primary text-sm" :disabled="authBusy">
          {{ authBusy ? 'Connecting…' : authMode === 'register' ? 'Register & Sync' : 'Sign in & Sync' }}
        </button>

        <div class="pt-3 border-t border-surface-200 space-y-2">
          <div v-if="googleClientId" ref="googleBtnContainer" />
          <p v-else class="text-xs text-surface-500">
            To enable the Google Sign-In button, add <code>VITE_GOOGLE_CLIENT_ID</code> in your root <code>.env</code> and <code>GOOGLE_CLIENT_ID</code> in <code>backend/.env</code>.
          </p>
        </div>
      </form>

      <p v-else class="mt-3 text-xs text-surface-500">
        Backend API is not currently running on port 8000. Your plans, tasks, and notifications remain safely stored in this browser's IndexedDB.
      </p>
    </section>
  </div>
</template>
