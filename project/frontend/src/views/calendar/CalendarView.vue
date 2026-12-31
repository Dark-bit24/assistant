<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import type { CalendarEvent, Recurrence } from '../../types'
import { addDaysISO, eventOccursOn, prettyDate, prettyTime, todayISO, weekStart } from '../../utils/datetime'

const store = useDataStore()
const today = todayISO()

type ViewMode = 'day' | 'week' | 'month'
const view = ref<ViewMode>('week')
const anchor = ref(today) // ISO date the view is centered on

const showForm = ref(false)
const editingId = ref<string | null>(null)

const form = ref({
  title: '', description: '', category: 'general', location: '',
  date: today, startTime: '09:00', endTime: '10:00',
  recurrence: 'none' as Recurrence,
  reminders: [] as number[],
  customReminder: '',
})

const reminderChoices = [
  { value: 0, label: 'At start' },
  { value: 10, label: '10 min before' },
  { value: 30, label: '30 min before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
]

function openNew(date?: string, startTime?: string) {
  editingId.value = null
  const start = startTime ?? '09:00'
  const endHour = Math.min(Number(start.split(':')[0]) + 1, 23)
  form.value = {
    title: '', description: '', category: 'general', location: '',
    date: date ?? anchor.value,
    startTime: start,
    endTime: `${String(endHour).padStart(2, '0')}:${start.split(':')[1]}`,
    recurrence: 'none',
    reminders: [],
    customReminder: '',
  }
  showForm.value = true
}
function openEdit(ev: CalendarEvent) {
  editingId.value = ev.id
  form.value = {
    title: ev.title, description: ev.description, category: ev.category, location: ev.location,
    date: ev.date, startTime: ev.startTime, endTime: ev.endTime, recurrence: ev.recurrence,
    reminders: [...ev.reminders], customReminder: '',
  }
  showForm.value = true
}
function toggleReminder(v: number) {
  const i = form.value.reminders.indexOf(v)
  if (i >= 0) form.value.reminders.splice(i, 1)
  else form.value.reminders.push(v)
}
function save() {
  if (!form.value.title.trim()) return
  const reminders = form.value.reminders.slice()
  if (form.value.customReminder !== '' && !reminders.includes(Number(form.value.customReminder))) {
    reminders.push(Number(form.value.customReminder))
  }
  const payload = {
    title: form.value.title.trim(),
    description: form.value.description.trim(),
    category: form.value.category,
    location: form.value.location.trim(),
    date: form.value.date,
    startTime: form.value.startTime,
    endTime: form.value.endTime,
    recurrence: form.value.recurrence,
    reminders,
    reminderFiredKeys: [] as string[],
  }
  if (editingId.value) store.updateEvent(editingId.value, payload)
  else store.addEvent(payload)
  showForm.value = false
}

// ---------- Week view ----------
const weekDays = computed(() => {
  const start = weekStart(anchor.value)
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
})

const eventsOn = (iso: string) =>
  store.events.filter((e) => eventOccursOn(e, iso)).sort((a, b) => a.startTime.localeCompare(b.startTime))

const dayLabel = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' })
const dayNum = (iso: string) => new Date(iso + 'T00:00:00').getDate()

// ---------- Month view ----------
const monthLabel = computed(() =>
  new Date(anchor.value + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
)
const monthGrid = computed(() => {
  const first = anchor.value.slice(0, 8) + '01'
  const start = weekStart(first)
  const cells: { iso: string; inMonth: boolean }[] = []
  for (let i = 0; i < 42; i++) {
    const iso = addDaysISO(start, i)
    cells.push({ iso, inMonth: iso.slice(0, 7) === anchor.value.slice(0, 7) })
  }
  return cells
})

// ---------- Day view ----------
const dayTitle = computed(() => prettyDate(anchor.value))

function shift(dir: number) {
  if (view.value === 'month') {
    const d = new Date(anchor.value + 'T00:00:00')
    d.setMonth(d.getMonth() + dir)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    anchor.value = `${y}-${m}-${day}`
    return
  }
  const step = view.value === 'day' ? dir : dir * 7
  anchor.value = addDaysISO(anchor.value, step)
}
function goToday() { anchor.value = todayISO() }

const viewLabels: Record<ViewMode, string> = { day: 'Day', week: 'Week', month: 'Month' }
const categories = ['general', 'work', 'health', 'personal', 'family', 'other']
</script>

<template>
  <div class="space-y-5">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex gap-1 bg-surface-100 rounded-xl p-1">
        <button
          v-for="(label, mode) in viewLabels"
          :key="mode"
          class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
          :class="view === mode ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-700'"
          @click="view = mode as ViewMode"
        >{{ label }}</button>
      </div>
      <div class="flex items-center gap-1">
        <button class="btn-secondary px-2.5 py-2" @click="shift(-1)" aria-label="Previous">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>
        <button class="btn-secondary text-sm" @click="goToday">Today</button>
        <button class="btn-secondary px-2.5 py-2" @click="shift(1)" aria-label="Next">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <button class="btn-primary sm:ml-auto" @click="openNew()">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
        New event
      </button>
    </div>

    <!-- DAY view -->
    <div v-if="view === 'day'" class="card p-5">
      <h3 class="font-semibold text-surface-900 mb-4">{{ dayTitle }}</h3>
      <p v-if="!eventsOn(anchor).length" class="text-sm text-surface-400 text-center py-8">Nothing scheduled this day.</p>
      <div v-else class="space-y-2">
        <button v-for="e in eventsOn(anchor)" :key="e.id" class="w-full text-left flex gap-3 p-3 rounded-xl hover:bg-surface-50 transition-colors" @click="openEdit(e)">
          <span class="text-xs font-semibold text-primary-700 bg-primary-50 rounded-lg px-2 py-1 shrink-0 h-fit">{{ prettyTime(e.startTime) }}</span>
          <span class="min-w-0">
            <span class="block text-sm font-medium text-surface-900">{{ e.title }}</span>
            <span class="block text-xs text-surface-400">
              until {{ prettyTime(e.endTime) }}
              <template v-if="e.location"> · {{ e.location }}</template>
              <template v-if="e.reminders.length"> · bell {{ e.reminders.join(', ') }} min</template>
            </span>
          </span>
        </button>
      </div>
    </div>

    <!-- WEEK view -->
    <div v-else-if="view === 'week'" class="grid grid-cols-1 sm:grid-cols-7 gap-2">
      <div
        v-for="iso in weekDays"
        :key="iso"
        class="card p-3 min-h-32"
        :class="iso === today && 'border-primary-300 ring-1 ring-primary-200'"
      >
        <div class="flex items-baseline justify-between mb-2">
          <span class="text-xs font-medium text-surface-400">{{ dayLabel(iso) }}</span>
          <span class="text-sm font-semibold" :class="iso === today ? 'text-primary-600' : 'text-surface-700'">{{ dayNum(iso) }}</span>
        </div>
        <div class="space-y-1.5">
          <p v-if="!eventsOn(iso).length" class="text-[11px] text-surface-300">—</p>
          <button
            v-for="e in eventsOn(iso)"
            :key="e.id"
            class="w-full text-left text-[11px] rounded-lg px-2 py-1.5 bg-primary-50 text-primary-800 hover:bg-primary-100 transition-colors"
            :title="e.title"
            @click="openEdit(e)"
          >
            <span class="block font-semibold truncate">{{ prettyTime(e.startTime) }}</span>
            <span class="block truncate">{{ e.title }}</span>
          </button>
        </div>
        <button class="mt-2 w-full text-[11px] text-surface-300 hover:text-primary-600 transition-colors" @click="openNew(iso)">+ add</button>
      </div>
    </div>

    <!-- MONTH view -->
    <div v-else class="card p-4">
      <h3 class="font-semibold text-surface-900 mb-3">{{ monthLabel }}</h3>
      <div class="grid grid-cols-7 gap-1 mb-1">
        <span v-for="d in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="d" class="text-[11px] font-medium text-surface-400 text-center py-1">{{ d }}</span>
      </div>
      <div class="grid grid-cols-7 gap-1">
        <div
          v-for="cell in monthGrid"
          :key="cell.iso"
          class="min-h-16 sm:min-h-20 rounded-lg border p-1 text-left transition-colors"
          :class="[
            cell.inMonth ? 'border-surface-200 bg-white' : 'border-transparent bg-surface-50 opacity-50',
            cell.iso === today && 'border-primary-400 ring-1 ring-primary-200',
          ]"
        >
          <button class="text-[11px] font-medium text-surface-500 hover:text-primary-600 w-5 h-5 flex items-center justify-center rounded-full" @click="openNew(cell.iso)">
            {{ dayNum(cell.iso) }}
          </button>
          <div class="space-y-0.5 mt-0.5">
            <button
              v-for="e in eventsOn(cell.iso).slice(0, 2)"
              :key="e.id"
              class="w-full text-left text-[10px] leading-tight rounded px-1 py-0.5 bg-primary-100 text-primary-800 truncate hover:bg-primary-200"
              @click="openEdit(e)"
            >{{ e.title }}</button>
            <span v-if="eventsOn(cell.iso).length > 2" class="text-[10px] text-surface-400 px-1">+{{ eventsOn(cell.iso).length - 2 }} more</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Event form modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showForm = false">
          <div class="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">{{ editingId ? 'Edit event' : 'New event' }}</h3>
            <form @submit.prevent="save" class="space-y-4">
              <div>
                <label class="label">Title</label>
                <input v-model="form.title" type="text" required class="input" placeholder="Event name" />
              </div>
              <div class="grid grid-cols-3 gap-3">
                <div>
                  <label class="label">Date</label>
                  <input v-model="form.date" type="date" required class="input" />
                </div>
                <div>
                  <label class="label">Start</label>
                  <input v-model="form.startTime" type="time" required class="input" />
                </div>
                <div>
                  <label class="label">End</label>
                  <input v-model="form.endTime" type="time" required class="input" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="label">Location</label>
                  <input v-model="form.location" type="text" class="input" placeholder="Where?" />
                </div>
                <div>
                  <label class="label">Category</label>
                  <select v-model="form.category" class="input">
                    <option v-for="c in categories" :key="c" :value="c" class="capitalize">{{ c }}</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="label">Repeat</label>
                <select v-model="form.recurrence" class="input">
                  <option value="none">Never</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label class="label">Reminders</label>
                <p class="text-xs text-surface-400 mb-2">
                  Every event always gets at least one reminder — if none selected, one is added at
                  {{ store.settings.defaultReminderMinutes > 0 ? store.settings.defaultReminderMinutes + ' min before start' : 'event start' }}.
                </p>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="r in reminderChoices"
                    :key="r.value"
                    type="button"
                    class="text-xs font-medium rounded-full px-3 py-1.5 border transition-colors"
                    :class="form.reminders.includes(r.value) ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-surface-600 border-surface-300 hover:border-primary-400'"
                    @click="toggleReminder(r.value)"
                  >{{ r.label }}</button>
                </div>
                <div class="mt-2 flex items-center gap-2">
                  <input v-model="form.customReminder" type="number" min="0" class="input max-w-28" placeholder="Custom" />
                  <span class="text-xs text-surface-400">minutes before start</span>
                </div>
              </div>
              <div>
                <label class="label">Description <span class="text-surface-400 font-normal">(optional)</span></label>
                <textarea v-model="form.description" class="input" rows="2" />
              </div>
              <div class="flex justify-between gap-2 pt-2">
                <button v-if="editingId" type="button" class="text-sm text-red-500 hover:text-red-600" @click="store.deleteEvent(editingId); showForm = false">Delete</button>
                <span v-else />
                <div class="flex gap-2">
                  <button type="button" class="btn-secondary" @click="showForm = false">Cancel</button>
                  <button type="submit" class="btn-primary">{{ editingId ? 'Save changes' : 'Add event' }}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
