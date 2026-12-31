<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDataStore } from '../../stores/data'
import { notificationService } from '../../services/notifications'
import { notificationTones } from '../../constants/tones'
import NotificationToneSelector from '../../components/NotificationToneSelector.vue'
import { startReminderEngine } from '../../services/reminders'
import { getSupportedTimezones } from '../../utils/timezones'

const store = useDataStore()
const router = useRouter()

const step = ref(1)
const totalSteps = 4

const displayName = ref(store.settings.displayName || '')
const timezone = ref('')
const schedulePreference = ref('')
const soundsEnabled = ref(true)
const selectedToneId = ref('gentle-bell')
const browserNotificationsEnabled = ref(false)

const timezones = getSupportedTimezones()

onMounted(() => {
  timezone.value = Intl.DateTimeFormat().resolvedOptions().timeZone
  notificationService.configure({ toneId: selectedToneId.value, soundsEnabled: soundsEnabled.value })
})

const canContinue = computed(() => step.value === 1 ? displayName.value.trim().length > 0 : true)

function next() {
  if (!canContinue.value) return
  step.value = Math.min(step.value + 1, totalSteps)
}
function back() {
  step.value = Math.max(step.value - 1, 1)
}
function previewTone(toneId: string) {
  notificationService.previewTone(toneId)
}
function selectTone(toneId: string) {
  selectedToneId.value = toneId
  notificationService.previewTone(toneId)
}
function toggleSounds(enabled: boolean) {
  soundsEnabled.value = enabled
  notificationService.configure({ soundsEnabled: enabled })
  if (enabled) notificationService.previewTone(selectedToneId.value)
}
async function requestNotificationPermission() {
  const result = await notificationService.requestPermission()
  browserNotificationsEnabled.value = result === 'granted'
  store.updateSettings({ browserNotificationsEnabled: browserNotificationsEnabled.value })
}
function finish() {
  store.completeOnboarding({
    displayName: displayName.value.trim(),
    timezone: timezone.value,
    schedulePreference: schedulePreference.value,
    toneId: selectedToneId.value,
    soundsEnabled: soundsEnabled.value,
    browserNotificationsEnabled: browserNotificationsEnabled.value,
    defaultReminderMinutes: 10,
  })
  startReminderEngine()
  router.push('/dashboard')
}

const toneOptions = notificationTones.map(({ id, name, description }) => ({ id, name, description }))
</script>

<template>
  <div class="min-h-screen bg-surface-50 flex flex-col items-center justify-center px-4 py-10">
    <div class="w-full max-w-lg">
      <div class="mb-8">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-medium text-surface-500">Step {{ step }} of {{ totalSteps }}</span>
          <span class="text-sm text-surface-400">{{ Math.round((step / totalSteps) * 100) }}%</span>
        </div>
        <div class="h-1.5 bg-surface-200 rounded-full overflow-hidden">
          <div class="h-full bg-primary-600 rounded-full transition-all duration-300" :style="{ width: `${(step / totalSteps) * 100}%` }" />
        </div>
      </div>

      <div class="card p-6 md:p-8">
        <div v-if="step === 1">
          <h1 class="text-2xl font-semibold text-surface-900 mb-1">What should we call you?</h1>
          <p class="text-sm text-surface-500 mb-6">This name appears in greetings and on your dashboard.</p>
          <label for="displayName" class="label">Display name</label>
          <input id="displayName" v-model="displayName" type="text" class="input" placeholder="Alex" @keyup.enter="next" />
        </div>

        <div v-else-if="step === 2">
          <h1 class="text-2xl font-semibold text-surface-900 mb-1">Where are you based?</h1>
          <p class="text-sm text-surface-500 mb-6">Reminders and schedules follow your local time.</p>
          <div class="space-y-4">
            <div>
              <label for="timezone" class="label">Time zone</label>
              <select id="timezone" v-model="timezone" class="input">
                <option v-for="tz in timezones" :key="tz" :value="tz">{{ tz }}</option>
              </select>
            </div>
            <div>
              <label for="schedule" class="label">Daily schedule preference <span class="text-surface-400 font-normal">(optional)</span></label>
              <select id="schedule" v-model="schedulePreference" class="input">
                <option value="">No preference</option>
                <option value="early">Early riser (reminders start ~6 AM)</option>
                <option value="standard">Standard day (reminders start ~8 AM)</option>
                <option value="evening">Evening person (reminders start ~10 AM)</option>
              </select>
            </div>
          </div>
        </div>

        <div v-else-if="step === 3">
          <h1 class="text-2xl font-semibold text-surface-900 mb-1">Pick your notification sound</h1>
          <p class="text-sm text-surface-500 mb-6">
            Preview each tone, then choose the one you'd like for in-app reminders.
            You can change this anytime in Settings.
          </p>
          <NotificationToneSelector
            v-model="selectedToneId"
            :tones="toneOptions"
            :selected-tone-id="selectedToneId"
            @preview="previewTone"
            @select="selectTone"
          />
          <div class="mt-5 flex items-center justify-between p-4 bg-surface-50 rounded-xl border border-surface-200">
            <div>
              <p class="text-sm font-medium text-surface-800">Notification sounds</p>
              <p class="text-xs text-surface-500">Play a sound with in-app reminders</p>
            </div>
            <button
              type="button"
              class="relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors"
              :class="soundsEnabled ? 'bg-primary-600' : 'bg-surface-300'"
              role="switch"
              :aria-checked="soundsEnabled"
              @click="toggleSounds(!soundsEnabled)"
            >
              <span class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform" :class="soundsEnabled ? 'translate-x-5' : 'translate-x-0.5'" />
            </button>
          </div>
        </div>

        <div v-else>
          <h1 class="text-2xl font-semibold text-surface-900 mb-1">Enable browser notifications?</h1>
          <p class="text-sm text-surface-500 mb-6">
            Your browser will ask for permission. Native system notifications use your
            operating system's own sound — your Cove tone plays for in-app notifications.
          </p>
          <div class="space-y-3">
            <div class="p-4 border border-surface-200 rounded-xl flex items-center justify-between gap-4">
              <div>
                <p class="text-sm font-medium text-surface-800">Browser notifications</p>
                <p class="text-xs text-surface-500">Show reminders outside the app window</p>
              </div>
              <button
                v-if="notificationService.permission() !== 'granted' || !browserNotificationsEnabled"
                type="button"
                class="btn-primary shrink-0"
                @click="requestNotificationPermission"
              >
                Enable
              </button>
              <span v-else class="text-sm font-medium text-accent-700 shrink-0">Enabled</span>
            </div>
            <div class="p-4 bg-surface-50 border border-surface-200 rounded-xl text-sm text-surface-600 space-y-1">
              <p><span class="font-medium text-surface-800">Summary:</span> {{ displayName }} · {{ timezone }}</p>
              <p>Tone: <span class="font-medium">{{ notificationTones.find(t => t.id === selectedToneId)?.name }}</span></p>
              <p v-if="schedulePreference" class="text-surface-500">Schedule: {{ schedulePreference }}</p>
            </div>
          </div>
        </div>

        <div class="mt-8 flex items-center justify-between">
          <button v-if="step > 1" type="button" class="btn-secondary" @click="back">Back</button>
          <span v-else />
          <button v-if="step < totalSteps" type="button" class="btn-primary" :disabled="!canContinue" @click="next">Continue</button>
          <button v-else type="button" class="btn-primary" @click="finish">Finish setup</button>
        </div>
      </div>
    </div>
  </div>
</template>
