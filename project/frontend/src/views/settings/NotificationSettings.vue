<script setup lang="ts">
import { ref } from 'vue'
import { useDataStore } from '../../stores/data'
import { notificationService } from '../../services/notifications'
import { notificationTones } from '../../constants/tones'
import NotificationToneSelector from '../../components/NotificationToneSelector.vue'

const store = useDataStore()

const soundsEnabled = ref(store.settings.soundsEnabled)
const selectedToneId = ref(store.settings.toneId)
const defaultReminderMinutes = ref(store.settings.defaultReminderMinutes)
const morningVerseTime = ref(store.settings.morningVerseTime || '07:00')
const bedtimeTime = ref(store.settings.bedtimeTime || '22:00')
const stretchingReminderEnabled = ref(store.settings.stretchingReminderEnabled ?? true)
const waterIntervalMinutes = ref(store.settings.waterIntervalMinutes ?? 120)
const mealTimesText = ref((store.settings.mealTimes ?? ['08:00', '13:00', '19:00']).join(', '))
const dailyVersesEnabled = ref(store.settings.dailyVersesEnabled ?? true)
const dailyQuotesEnabled = ref(store.settings.dailyQuotesEnabled ?? true)
const permissionStatus = ref(notificationService.permission())
const testMessage = ref('')
const savedNotice = ref(false)

const reminderOptions = [
  { value: 0, label: 'At event start' },
  { value: 5, label: '5 minutes before' },
  { value: 10, label: '10 minutes before' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
]

function previewTone(toneId: string) {
  notificationService.previewTone(toneId)
}
function selectTone(toneId: string) {
  selectedToneId.value = toneId
  notificationService.previewTone(toneId)
}
function toggleSounds(enabled: boolean) {
  soundsEnabled.value = enabled
  store.updateSettings({ soundsEnabled: enabled })
}
function save() {
  const parsedMeals = mealTimesText.value
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d{2}:\d{2}$/.test(s))
  store.updateSettings({
    toneId: selectedToneId.value,
    soundsEnabled: soundsEnabled.value,
    defaultReminderMinutes: defaultReminderMinutes.value,
    morningVerseTime: morningVerseTime.value,
    bedtimeTime: bedtimeTime.value,
    stretchingReminderEnabled: stretchingReminderEnabled.value,
    waterIntervalMinutes: waterIntervalMinutes.value,
    mealTimes: parsedMeals,
    dailyVersesEnabled: dailyVersesEnabled.value,
    dailyQuotesEnabled: dailyQuotesEnabled.value,
  })
  savedNotice.value = true
  window.setTimeout(() => (savedNotice.value = false), 2500)
}
async function requestPermission() {
  permissionStatus.value = await notificationService.requestPermission()
  store.updateSettings({ browserNotificationsEnabled: permissionStatus.value === 'granted' })
}
async function sendTestNotification() {
  const toneName = notificationTones.find((t) => t.id === selectedToneId.value)?.name ?? 'Notification'
  const delivered = notificationService.playInApp(
    'Cove Test Notification',
    `Tone: ${toneName}`,
    'system',
  )
  testMessage.value = delivered
    ? 'Test sent: browser notification shown and tone played in-app.'
    : 'Browser notification unavailable (permission not granted) — in-app toast shown and tone played.'
  setTimeout(() => (testMessage.value = ''), 4000)
}

const permissionLabels: Record<string, string> = {
  granted: 'Granted',
  denied: 'Blocked — enable notifications in your browser settings',
  default: 'Not asked yet',
  unsupported: 'Not supported by this browser',
}
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Notification tone</h2>
      <p class="text-sm text-surface-500 mb-5">Used for in-app notifications. Preview before you pick.</p>
      <NotificationToneSelector
        v-model="selectedToneId"
        :tones="notificationTones"
        :selected-tone-id="selectedToneId"
        @preview="previewTone"
        @select="selectTone"
      />
      <div class="mt-5 flex items-center justify-between p-4 bg-surface-50 rounded-xl border border-surface-200">
        <div>
          <p class="text-sm font-medium text-surface-800">Notification sounds</p>
          <p class="text-xs text-surface-500">Play your tone with in-app notifications</p>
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
    </section>

    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Browser notifications</h2>
      <p class="text-sm text-surface-500 mb-5">
        Native notifications outside the app. Note: your operating system chooses the sound
        for these — Cove tones apply to in-app notifications.
      </p>
      <div class="flex items-center justify-between p-4 bg-surface-50 rounded-xl border border-surface-200">
        <div>
          <p class="text-sm font-medium text-surface-800">Permission status</p>
          <p class="text-xs text-surface-500">{{ permissionLabels[permissionStatus] }}</p>
        </div>
        <button v-if="permissionStatus === 'default'" type="button" class="btn-primary shrink-0" @click="requestPermission">Enable</button>
        <span
          v-else
          class="text-xs font-medium rounded-full px-2.5 py-1 shrink-0"
          :class="permissionStatus === 'granted' ? 'bg-accent-50 text-accent-700 border border-accent-200' : 'bg-surface-100 text-surface-600 border border-surface-200'"
        >
          {{ permissionStatus === 'granted' ? 'Active' : 'Off' }}
        </span>
      </div>
      <div class="mt-4 flex items-center justify-between">
        <p class="text-sm text-surface-600">Send a test notification</p>
        <button type="button" class="btn-secondary" @click="sendTestNotification">Test now</button>
      </div>
      <p v-if="testMessage" class="mt-3 text-sm text-primary-700">{{ testMessage }}</p>
    </section>

    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Reminder preferences</h2>
      <p class="text-sm text-surface-500 mb-5">Default timing applied when you create events and tasks.</p>
      <label for="reminder" class="label">Default reminder</label>
      <select id="reminder" v-model="defaultReminderMinutes" class="input">
        <option v-for="opt in reminderOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
      </select>
      <p class="text-xs text-surface-400 mt-2">Every new event always gets at least one reminder — this default fills it in when you don't pick one.</p>
    </section>

    <section class="card p-6 space-y-4">
      <div>
        <h2 class="text-lg font-semibold text-surface-900 mb-1">Daily routine &amp; wellness</h2>
        <p class="text-sm text-surface-500">Bible verses, remarkable quotes, bedtime stretching, hydration, and meal-window reminders.</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label for="morningVerseTime" class="label">Morning Bible verse time</label>
          <input id="morningVerseTime" v-model="morningVerseTime" type="time" class="input" />
        </div>
        <div>
          <label for="bedtimeTime" class="label">Bedtime time (verse + stretch)</label>
          <input id="bedtimeTime" v-model="bedtimeTime" type="time" class="input" />
        </div>
        <div>
          <label for="waterInterval" class="label">Hydration reminder interval</label>
          <select id="waterInterval" v-model.number="waterIntervalMinutes" class="input">
            <option :value="0">Off</option>
            <option :value="60">Every 1 hour</option>
            <option :value="90">Every 1.5 hours</option>
            <option :value="120">Every 2 hours</option>
            <option :value="180">Every 3 hours</option>
          </select>
        </div>
        <div>
          <label for="mealTimes" class="label">Meal hours (HH:MM, comma-separated)</label>
          <input id="mealTimes" v-model="mealTimesText" type="text" class="input" placeholder="08:00, 13:00, 19:00" />
        </div>
      </div>
      <div class="space-y-2 pt-1 text-sm text-surface-700">
        <label class="flex items-center gap-2.5 cursor-pointer">
          <input v-model="dailyVersesEnabled" type="checkbox" class="w-4 h-4 accent-[#0072c7]" />
          <span>Show &amp; notify daily Bible verses (morning &amp; bedtime, no repeats)</span>
        </label>
        <label class="flex items-center gap-2.5 cursor-pointer">
          <input v-model="dailyQuotesEnabled" type="checkbox" class="w-4 h-4 accent-[#0072c7]" />
          <span>Show daily quotes from remarkable people (e.g., Nikola Tesla)</span>
        </label>
        <label class="flex items-center gap-2.5 cursor-pointer">
          <input v-model="stretchingReminderEnabled" type="checkbox" class="w-4 h-4 accent-[#0072c7]" />
          <span>Remind me to stretch before going to sleep</span>
        </label>
      </div>
    </section>

    <div class="flex items-center gap-3">
      <button type="button" class="btn-primary" @click="save">Save changes</button>
      <span v-if="savedNotice" class="text-sm text-accent-700">Saved</span>
    </div>
  </div>
</template>
