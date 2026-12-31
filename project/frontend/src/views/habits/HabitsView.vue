<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import type { HabitFrequency } from '../../types'
import { addDaysISO, todayISO, weekdayOf, weekStart } from '../../utils/datetime'

const store = useDataStore()
const today = todayISO()

const showForm = ref(false)
const editingId = ref<string | null>(null)
const form = ref({ name: '', frequency: 'daily' as HabitFrequency, weekdays: [] as number[], reminderTime: '' })

const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function openNew() {
  editingId.value = null
  form.value = { name: '', frequency: 'daily', weekdays: [], reminderTime: '' }
  showForm.value = true
}
function openEdit(id: string) {
  const h = store.habits.find((x) => x.id === id)
  if (!h) return
  editingId.value = h.id
  form.value = { name: h.name, frequency: h.frequency, weekdays: [...h.weekdays], reminderTime: h.reminderTime ?? '' }
  showForm.value = true
}
function toggleWeekday(d: number) {
  const i = form.value.weekdays.indexOf(d)
  if (i >= 0) form.value.weekdays.splice(i, 1)
  else form.value.weekdays.push(d)
}
function save() {
  if (!form.value.name.trim()) return
  const payload = {
    name: form.value.name.trim(),
    frequency: form.value.frequency,
    weekdays: form.value.frequency === 'custom' ? form.value.weekdays : [],
    reminderTime: form.value.reminderTime || null,
  }
  if (editingId.value) {
    const h = store.habits.find((x) => x.id === editingId.value)
    if (h) Object.assign(h, payload)
    store.persist()
  } else {
    store.addHabit(payload)
  }
  showForm.value = false
}

function dueToday(h: { frequency: string; weekdays: number[] }): boolean {
  if (h.frequency === 'daily') return true
  const wd = weekdayOf(today)
  if (h.frequency === 'weekdays') return wd >= 1 && wd <= 5
  return h.weekdays.includes(wd)
}

const activeHabits = computed(() => store.habits.filter((h) => !h.archived))

function currentStreak(habitId: string): number {
  const log = store.habitLogs[habitId] ?? []
  let streak = 0
  let cursor = today
  // Today counts if done, otherwise start from yesterday (a missed today doesn't break history).
  if (!log.includes(cursor)) cursor = addDaysISO(cursor, -1)
  while (log.includes(cursor)) {
    streak++
    cursor = addDaysISO(cursor, -1)
  }
  return streak
}

const weekDays = computed(() => Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart(today), i)))

function doneOn(habitId: string, iso: string): boolean {
  return (store.habitLogs[habitId] ?? []).includes(iso)
}
function monthRate(habitId: string): number {
  const log = store.habitLogs[habitId] ?? []
  const month = today.slice(0, 7)
  const daysThisMonth = log.filter((d) => d.slice(0, 7) === month)
  return daysThisMonth.length
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between">
      <p class="text-sm text-surface-500">Build routines gently — missing a day never erases your history.</p>
      <button class="btn-primary" @click="openNew">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
        New habit
      </button>
    </div>

    <p v-if="!activeHabits.length" class="card py-12 text-center text-sm text-surface-400">
      No habits yet. Start with something small — "Drink water" or "Read 10 minutes".
    </p>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div v-for="h in activeHabits" :key="h.id" class="card p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="font-medium text-surface-900 truncate">{{ h.name }}</h3>
            <p class="text-xs text-surface-400 mt-0.5">
              <span class="capitalize">{{ h.frequency === 'custom' ? h.weekdays.map((d) => weekdayNames[d]).join(', ') : h.frequency }}</span>
              <template v-if="h.reminderTime"> · reminds {{ h.reminderTime }}</template>
            </p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-1">
              {{ currentStreak(h.id) }} day streak
            </span>
            <button class="btn-ghost px-2 py-1.5" title="Edit" @click="openEdit(h.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.4-9.4a2 2 0 112.8 2.8L11 14H8v-3l6.6-6.6z" /></svg>
            </button>
            <button class="btn-ghost px-2 py-1.5 text-surface-400 hover:text-red-500" title="Delete" @click="store.deleteHabit(h.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 1.9H8a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M4 7h16" /></svg>
            </button>
          </div>
        </div>

        <button
          v-if="dueToday(h)"
          class="mt-4 w-full rounded-xl py-2.5 text-sm font-medium transition-colors"
          :class="doneOn(h.id, today) ? 'bg-accent-500 text-white hover:bg-accent-600' : 'bg-surface-100 text-surface-700 hover:bg-surface-200'"
          @click="store.toggleHabitToday(h.id, today)"
        >
          <span v-if="doneOn(h.id, today)">Done for today — great job</span>
          <span v-else>Mark done for today</span>
        </button>
        <p v-else class="mt-4 text-xs text-surface-300 text-center py-2">Not scheduled today</p>

        <!-- This week -->
        <div class="mt-4 flex items-center justify-between">
          <div class="flex gap-1.5">
            <div v-for="iso in weekDays" :key="iso" class="flex flex-col items-center gap-1">
              <span class="text-[10px] text-surface-400">{{ weekdayNames[weekdayOf(iso)] }}</span>
              <span
                class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-medium"
                :class="doneOn(h.id, iso) ? 'bg-accent-500 text-white' : 'bg-surface-100 text-surface-400'"
              >
                <svg v-if="doneOn(h.id, iso)" class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
              </span>
            </div>
          </div>
          <span class="text-xs text-surface-400 shrink-0">{{ monthRate(h.id) }} days this month</span>
        </div>
      </div>
    </div>

    <!-- Form modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showForm = false">
          <div class="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl p-6">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">{{ editingId ? 'Edit habit' : 'New habit' }}</h3>
            <form @submit.prevent="save" class="space-y-4">
              <div>
                <label class="label">Habit name</label>
                <input v-model="form.name" type="text" required class="input" placeholder="e.g. Morning stretch" />
              </div>
              <div>
                <label class="label">Frequency</label>
                <select v-model="form.frequency" class="input">
                  <option value="daily">Every day</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="custom">Specific days</option>
                </select>
              </div>
              <div v-if="form.frequency === 'custom'">
                <label class="label">Days</label>
                <div class="flex gap-1.5">
                  <button
                    v-for="(d, i) in weekdayNames"
                    :key="d"
                    type="button"
                    class="flex-1 text-xs font-medium rounded-lg py-2 border transition-colors"
                    :class="form.weekdays.includes(i) ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-surface-600 border-surface-300'"
                    @click="toggleWeekday(i)"
                  >{{ d }}</button>
                </div>
              </div>
              <div>
                <label class="label">Gentle reminder <span class="text-surface-400 font-normal">(optional)</span></label>
                <input v-model="form.reminderTime" type="time" class="input" />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showForm = false">Cancel</button>
                <button type="submit" class="btn-primary">{{ editingId ? 'Save changes' : 'Add habit' }}</button>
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
