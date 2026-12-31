<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useDataStore } from '../stores/data'
import { handleAssistantInput } from '../services/assistant'
import { addDaysISO, eventOccursOn, prettyDateLong, prettyTime, todayISO } from '../utils/datetime'

const store = useDataStore()
const today = todayISO()
const tomorrow = addDaysISO(today, 1)
const refreshingInspiration = ref(false)
const savedQuoteMsg = ref('')

onMounted(() => {
  void store.refreshDailyInspirationFromGemini(false)
})

async function refreshInspiration() {
  refreshingInspiration.value = true
  try {
    const ok = await store.refreshDailyInspirationFromGemini(true)
    if (!ok) {
      store.settings.dailyDate = ''
      store.ensureDailyInspiration()
    }
  } finally {
    refreshingInspiration.value = false
  }
}

function saveQuoteToFavorites() {
  const q = store.todayQuote
  store.addQuote(q.text, q.author)
  savedQuoteMsg.value = 'Saved!'
  window.setTimeout(() => (savedQuoteMsg.value = ''), 2000)
}

const greeting = computed(() => {
  const hour = new Date().getHours()
  const name = store.settings.displayName ? `, ${store.settings.displayName}` : ''
  if (hour < 12) return `Good morning${name}`
  if (hour < 18) return `Good afternoon${name}`
  return `Good evening${name}`
})

const dateLabel = prettyDateLong(today)

const isEvening = computed(() => new Date().getHours() >= 19)
const activeVerse = computed(() =>
  isEvening.value ? store.todayBedtimeVerse : store.todayMorningVerse,
)
const activeQuote = computed(() => store.todayQuote)

function addWaterGlass() {
  const cur = store.getMeal(today)
  store.saveMeal(today, { ...cur, waterGlasses: Math.min(12, cur.waterGlasses + 1) })
}

const todayEvents = computed(() =>
  store.events.filter((e) => eventOccursOn(e, today)).sort((a, b) => a.startTime.localeCompare(b.startTime))
)
const todaysTasks = computed(() => store.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate <= today))
const upcoming = computed(() =>
  store.events
    .filter((e) => e.date > today)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .slice(0, 3)
)

const habitsToday = computed(() =>
  store.habits.filter((h) => !h.archived && habitDue(h, today))
)
function habitDue(h: { frequency: string; weekdays: number[] }, iso: string): boolean {
  if (h.frequency === 'daily') return true
  const wd = new Date(iso + 'T00:00:00').getDay()
  if (h.frequency === 'weekdays') return wd >= 1 && wd <= 5
  return h.weekdays.includes(wd)
}
const habitsDone = computed(() => habitsToday.value.filter((h) => (store.habitLogs[h.id] ?? []).includes(today)).length)

const quickText = ref('')
function quickCapture() {
  const text = quickText.value.trim()
  if (!text) return
  store.addQuickItem(text)
  quickText.value = ''
}
function promoteQuick(id: string) {
  const item = store.quickItems.find((q) => q.id === id)
  if (!item) return
  store.addTask({ title: item.text, fromQuickCapture: true })
  store.deleteQuickItem(id)
}

const waterToday = computed(() => store.meals[today]?.waterGlasses ?? 0)

const tomorrowEvents = computed(() =>
  store.events.filter((e) => eventOccursOn(e, tomorrow)).sort((a, b) => a.startTime.localeCompare(b.startTime)),
)
const tomorrowTasks = computed(() => store.tasks.filter((t) => !t.completed && t.dueDate === tomorrow))

const aiPlanInput = ref('')
const aiPlanFeedback = ref('')
function planWithAi() {
  const text = aiPlanInput.value.trim()
  if (!text) return
  const res = handleAssistantInput(text)
  store.addAiMessage({ role: 'user', content: text, at: new Date().toISOString() })
  store.addAiMessage({ role: 'assistant', content: res.reply, at: new Date().toISOString() })
  aiPlanInput.value = ''
  aiPlanFeedback.value = res.reply.split('\n')[0] || 'Updated your plan.'
  window.setTimeout(() => {
    aiPlanFeedback.value = ''
  }, 6000)
}
</script>

<template>
  <div class="space-y-6">
    <!-- Greeting -->
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <h2 class="text-2xl md:text-3xl font-semibold text-surface-900">{{ greeting }}</h2>
        <p class="text-sm text-surface-500 mt-1">{{ dateLabel }}</p>
      </div>
      <RouterLink to="/assistant" class="btn-secondary text-sm self-start sm:self-auto">
        Open AI Planner
      </RouterLink>
    </div>

    <!-- AI Daily Plan Quick Bar -->
    <div class="card p-5 border-primary-100 bg-primary-50/40">
      <div class="flex items-center justify-between gap-2 mb-2">
        <h3 class="font-medium text-surface-900">Tell AI your tomorrow's plan</h3>
        <span class="text-xs text-surface-500">
          Tomorrow: {{ tomorrowEvents.length }} events · {{ tomorrowTasks.length }} tasks
        </span>
      </div>
      <form class="flex flex-col sm:flex-row gap-2" @submit.prevent="planWithAi">
        <input
          v-model="aiPlanInput"
          type="text"
          class="input"
          placeholder="e.g. Tomorrow: 8am gym, 10am study math 2 hours, 2pm dentist, 5pm buy groceries"
        />
        <button type="submit" class="btn-primary shrink-0">Schedule with reminders</button>
      </form>
      <p v-if="aiPlanFeedback" class="mt-2 text-xs text-primary-700 font-medium">{{ aiPlanFeedback }}</p>
    </div>

    <!-- Quick capture + quote row -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-5 lg:col-span-2">
        <div class="flex items-center gap-2 mb-3">
          <svg class="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <h3 class="font-medium text-surface-900">Quick capture</h3>
        </div>
        <form class="flex gap-2" @submit.prevent="quickCapture">
          <input v-model="quickText" type="text" class="input" placeholder="Jot a task or idea…" />
          <button type="submit" class="btn-primary shrink-0">Add</button>
        </form>
        <div v-if="store.quickItems.length" class="mt-4 space-y-2">
          <div v-for="q in store.quickItems.slice(0, 4)" :key="q.id" class="flex items-center gap-2 p-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm">
            <span class="flex-1 min-w-0 truncate text-surface-700">{{ q.text }}</span>
            <button class="text-xs font-medium text-primary-600 hover:underline shrink-0" @click="promoteQuick(q.id)">Make task</button>
            <button class="text-surface-400 hover:text-red-500 shrink-0" title="Remove" @click="store.deleteQuickItem(q.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="card p-5 bg-primary-50 border-primary-100 flex flex-col justify-between gap-4">
        <div v-if="store.settings.dailyVersesEnabled">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-600 mb-1">
            {{ isEvening ? 'Bedtime Bible Verse' : 'Morning Bible Verse' }}
          </p>
          <p class="text-primary-900 font-medium text-sm leading-relaxed">"{{ activeVerse.text }}"</p>
          <p class="text-primary-700 text-xs mt-1">— {{ activeVerse.reference }}</p>
        </div>
        <div v-if="store.settings.dailyQuotesEnabled" class="pt-3 border-t border-primary-100">
          <div class="flex items-center justify-between gap-2 mb-1">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-600">
              Daily Quote
            </p>
            <div class="flex items-center gap-2 text-[11px]">
              <button type="button" class="text-primary-600 hover:underline" @click="saveQuoteToFavorites">
                {{ savedQuoteMsg || 'Save' }}
              </button>
              <button type="button" class="text-surface-500 hover:text-primary-600" :disabled="refreshingInspiration" @click="refreshInspiration">
                {{ refreshingInspiration ? 'Loading…' : 'New' }}
              </button>
            </div>
          </div>
          <p class="text-surface-800 text-sm leading-relaxed">"{{ activeQuote.text }}"</p>
          <p class="text-surface-500 text-xs mt-1">— {{ activeQuote.author }}</p>
        </div>
      </div>
    </div>

    <!-- Schedule + tasks row -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-medium text-surface-900">Today's schedule</h3>
          <RouterLink to="/calendar" class="text-xs text-primary-600 hover:underline">Calendar</RouterLink>
        </div>
        <p v-if="!todayEvents.length" class="text-sm text-surface-400 py-4 text-center">Nothing scheduled today.</p>
        <div v-else class="space-y-2.5">
          <div v-for="e in todayEvents" :key="e.id" class="flex gap-3 items-start p-2.5 rounded-xl hover:bg-surface-50 transition-colors">
            <span class="text-xs font-semibold text-primary-700 bg-primary-50 rounded-lg px-2 py-1 shrink-0">{{ prettyTime(e.startTime) }}</span>
            <span class="min-w-0">
              <span class="block text-sm font-medium text-surface-900 truncate">{{ e.title }}</span>
              <span v-if="e.location" class="block text-xs text-surface-400 truncate">{{ e.location }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-medium text-surface-900">Pending tasks</h3>
          <RouterLink to="/tasks" class="text-xs text-primary-600 hover:underline">All tasks</RouterLink>
        </div>
        <p v-if="!todaysTasks.length" class="text-sm text-surface-400 py-4 text-center">No pending tasks. Nice work.</p>
        <div v-else class="space-y-2">
          <button
            v-for="t in todaysTasks.slice(0, 5)"
            :key="t.id"
            class="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-50 transition-colors text-left"
            @click="store.toggleTask(t.id)"
          >
            <span class="w-5 h-5 rounded-full border-2 border-surface-300 shrink-0 hover:border-primary-500 transition-colors" />
            <span class="text-sm text-surface-800 min-w-0 truncate">{{ t.title }}</span>
            <span
              class="ml-auto text-[10px] font-semibold uppercase rounded-full px-2 py-0.5 shrink-0"
              :class="t.priority === 'high' ? 'bg-red-100 text-red-700' : t.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-surface-100 text-surface-500'"
            >
              {{ t.priority }}
            </span>
          </button>
        </div>
      </div>

      <div class="card p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-medium text-surface-900">Upcoming</h3>
        </div>
        <p v-if="!upcoming.length" class="text-sm text-surface-400 py-4 text-center">No upcoming events.</p>
        <div v-else class="space-y-3">
          <div v-for="e in upcoming" :key="e.id" class="flex items-start gap-3">
            <span class="w-2 h-2 mt-1.5 rounded-full bg-accent-500 shrink-0" />
            <span class="min-w-0">
              <span class="block text-sm font-medium text-surface-900 truncate">{{ e.title }}</span>
              <span class="block text-xs text-surface-400">{{ prettyDateLong(e.date) }} · {{ prettyTime(e.startTime) }}</span>
            </span>
          </div>
        </div>
        <div class="mt-4 pt-3 border-t border-surface-100 flex items-center justify-between text-sm">
          <span class="text-surface-500">Water today</span>
          <div class="flex items-center gap-2">
            <span class="font-medium text-surface-800">{{ waterToday }}/8 glasses</span>
            <button type="button" class="text-xs font-medium text-primary-600 hover:underline" @click="addWaterGlass">
              +1
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Progress row -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <RouterLink to="/habits" class="card p-5 hover:shadow-card-hover transition-shadow">
        <div class="flex items-center justify-between mb-2">
          <h3 class="font-medium text-surface-900">Habit progress</h3>
          <svg class="w-5 h-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M17.7 14.7A5.5 5.5 0 0012 8a5.5 5.5 0 00-5.7 6.7c.3 1.3 1 2.4 2 3.2A6 6 0 1017.7 14.7z" /></svg>
        </div>
        <p v-if="!habitsToday.length" class="text-sm text-surface-400">No habits scheduled today.</p>
        <template v-else>
          <p class="text-2xl font-semibold text-surface-900">{{ habitsDone }}<span class="text-base text-surface-400 font-normal">/{{ habitsToday.length }}</span></p>
          <div class="mt-2 h-2 bg-surface-100 rounded-full overflow-hidden">
            <div class="h-full bg-accent-500 rounded-full transition-all" :style="{ width: `${habitsToday.length ? (habitsDone / habitsToday.length) * 100 : 0}%` }" />
          </div>
        </template>
      </RouterLink>

      <RouterLink to="/workouts" class="card p-5 hover:shadow-card-hover transition-shadow">
        <div class="flex items-center justify-between mb-2">
          <h3 class="font-medium text-surface-900">Workouts</h3>
          <svg class="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
        </div>
        <p class="text-2xl font-semibold text-surface-900">{{ store.workoutSessions.length }}</p>
        <p class="text-xs text-surface-400 mt-1">sessions completed</p>
      </RouterLink>

      <RouterLink to="/study" class="card p-5 hover:shadow-card-hover transition-shadow">
        <div class="flex items-center justify-between mb-2">
          <h3 class="font-medium text-surface-900">Study</h3>
          <svg class="w-5 h-5 text-accent-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.306 5 7.514 5H4v14h3.514c1.792 0 3.318.477 4.486 1.253m0-13C13.168 5.477 14.694 5 16.486 5H20v14h-3.514c-1.792 0-3.318.477-4.486 1.253" /></svg>
        </div>
        <p class="text-2xl font-semibold text-surface-900">{{ store.studySessions.reduce((sum, s) => sum + s.durationMin, 0) }}</p>
        <p class="text-xs text-surface-400 mt-1">minutes studied total</p>
      </RouterLink>
    </div>
  </div>
</template>
