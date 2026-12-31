<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import type { Priority, Recurrence, Task } from '../../types'
import { prettyDate, todayISO } from '../../utils/datetime'

const store = useDataStore()
const today = todayISO()

const showForm = ref(false)
const editingId = ref<string | null>(null)
const filter = ref<'all' | 'today' | 'upcoming' | 'done'>('all')
const search = ref('')

const form = ref({
  title: '', description: '', priority: 'medium' as Priority, category: 'general',
  dueDate: '', dueTime: '', recurrence: 'none' as Recurrence, reminderMinutes: '' ,
})

function openNew() {
  editingId.value = null
  form.value = { title: '', description: '', priority: 'medium', category: 'general', dueDate: today, dueTime: '', recurrence: 'none', reminderMinutes: String(store.settings.defaultReminderMinutes) }
  showForm.value = true
}
function promoteQuick(id: string, text: string) {
  store.addTask({ title: text, fromQuickCapture: true })
  store.deleteQuickItem(id)
}
function openEdit(t: Task) {
  editingId.value = t.id
  form.value = {
    title: t.title, description: t.description, priority: t.priority, category: t.category,
    dueDate: t.dueDate ?? '', dueTime: t.dueTime ?? '', recurrence: t.recurrence,
    reminderMinutes: t.reminderMinutes === null ? '' : String(t.reminderMinutes),
  }
  showForm.value = true
}
function save() {
  if (!form.value.title.trim()) return
  const payload = {
    title: form.value.title.trim(),
    description: form.value.description.trim(),
    priority: form.value.priority,
    category: form.value.category,
    dueDate: form.value.dueDate || null,
    dueTime: form.value.dueTime || null,
    recurrence: form.value.recurrence,
    reminderMinutes: form.value.reminderMinutes === '' ? null : Number(form.value.reminderMinutes),
    reminderFired: false,
  }
  if (editingId.value) store.updateTask(editingId.value, payload)
  else store.addTask(payload)
  showForm.value = false
}

const filtered = computed(() => {
  let list = store.tasks.slice()
  if (filter.value === 'all') list = list.filter((t) => !t.completed)
  else if (filter.value === 'today') list = list.filter((t) => !t.completed && t.dueDate === today)
  else if (filter.value === 'upcoming') list = list.filter((t) => !t.completed && t.dueDate && t.dueDate > today)
  else if (filter.value === 'done') list = list.filter((t) => t.completed)
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    list = list.filter((t) => t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
  }
  return list.sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
})

const quickInbox = computed(() => store.quickItems)

const categories = ['general', 'home', 'work', 'health', 'errands', 'finance']
const reminderOptions = [
  { value: '', label: 'No reminder' },
  { value: '0', label: 'At due time' },
  { value: '5', label: '5 min before' },
  { value: '10', label: '10 min before' },
  { value: '30', label: '30 min before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
]
</script>

<template>
  <div class="space-y-5">
    <!-- Quick capture inbox -->
    <div v-if="quickInbox.length" class="card p-4">
      <h3 class="text-sm font-semibold text-surface-700 mb-3">Quick capture inbox</h3>
      <div class="flex flex-wrap gap-2">
        <div v-for="q in quickInbox" :key="q.id" class="flex items-center gap-2 bg-surface-50 border border-surface-200 rounded-xl px-3 py-2 text-sm">
          <span class="text-surface-700">{{ q.text }}</span>
          <button class="text-xs font-medium text-primary-600 hover:underline" @click="promoteQuick(q.id, q.text)">To task</button>
          <button class="text-surface-400 hover:text-red-500" @click="store.deleteQuickItem(q.id)">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Toolbar -->
    <div class="flex flex-col sm:flex-row gap-3 sm:items-center">
      <div class="flex gap-1 bg-surface-100 rounded-xl p-1">
        <button
          v-for="f in (['all', 'today', 'upcoming', 'done'] as const)"
          :key="f"
          class="px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors"
          :class="filter === f ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-700'"
          @click="filter = f"
        >{{ f }}</button>
      </div>
      <input v-model="search" type="search" class="input sm:max-w-xs" placeholder="Search tasks…" />
      <button class="btn-primary sm:ml-auto" @click="openNew">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
        New task
      </button>
    </div>

    <!-- Task list -->
    <div class="card divide-y divide-surface-100">
      <p v-if="!filtered.length" class="py-10 text-center text-sm text-surface-400">
        {{ filter === 'done' ? 'No completed tasks yet.' : 'No tasks here — add one to get started.' }}
      </p>
      <div v-for="t in filtered" :key="t.id" class="flex items-center gap-3 px-4 py-3 hover:bg-surface-50 transition-colors group">
        <button
          class="w-5 h-5 rounded-full border-2 shrink-0 transition-colors flex items-center justify-center"
          :class="t.completed ? 'bg-accent-500 border-accent-500' : 'border-surface-300 hover:border-primary-500'"
          @click="store.toggleTask(t.id)"
          :aria-label="t.completed ? 'Mark incomplete' : 'Mark complete'"
        >
          <svg v-if="t.completed" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
        </button>
        <button class="min-w-0 flex-1 text-left" @click="openEdit(t)">
          <span class="block text-sm font-medium truncate" :class="t.completed ? 'text-surface-400 line-through' : 'text-surface-900'">{{ t.title }}</span>
          <span class="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-surface-400">
            <span v-if="t.dueDate" :class="!t.completed && t.dueDate < today ? 'text-red-500 font-medium' : ''">
              {{ t.dueDate < today && !t.completed ? 'Overdue · ' : '' }}{{ prettyDate(t.dueDate) }}{{ t.dueTime ? ' · ' + t.dueTime : '' }}
            </span>
            <span class="capitalize">{{ t.category }}</span>
            <span v-if="t.recurrence !== 'none'" class="capitalize">↻ {{ t.recurrence }}</span>
            <span v-if="t.reminderMinutes !== null">bell · {{ t.reminderMinutes >= 1440 ? '1 day' : t.reminderMinutes + ' min' }}</span>
            <span v-if="t.fromQuickCapture" class="text-primary-500">from quick capture</span>
          </span>
        </button>
        <span
          class="text-[10px] font-semibold uppercase rounded-full px-2 py-0.5 shrink-0"
          :class="t.priority === 'high' ? 'bg-red-100 text-red-700' : t.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-surface-100 text-surface-500'"
        >{{ t.priority }}</span>
        <button class="opacity-0 group-hover:opacity-100 text-surface-400 hover:text-red-500 transition-opacity shrink-0" title="Delete task" @click="store.deleteTask(t.id)">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 1.9H8a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M4 7h16M10 4h4a1 1 0 011 1v2H9V5a1 1 0 011-1z" /></svg>
        </button>
      </div>
    </div>

    <!-- Form modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showForm = false">
          <div class="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">{{ editingId ? 'Edit task' : 'New task' }}</h3>
            <form @submit.prevent="save" class="space-y-4">
              <div>
                <label class="label">Title</label>
                <input v-model="form.title" type="text" required class="input" placeholder="What needs doing?" />
              </div>
              <div>
                <label class="label">Description <span class="text-surface-400 font-normal">(optional)</span></label>
                <textarea v-model="form.description" class="input" rows="2" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="label">Due date</label>
                  <input v-model="form.dueDate" type="date" class="input" />
                </div>
                <div>
                  <label class="label">Due time</label>
                  <input v-model="form.dueTime" type="time" class="input" />
                </div>
                <div>
                  <label class="label">Priority</label>
                  <select v-model="form.priority" class="input">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label class="label">Category</label>
                  <select v-model="form.category" class="input">
                    <option v-for="c in categories" :key="c" :value="c" class="capitalize">{{ c }}</option>
                  </select>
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
                  <label class="label">Reminder</label>
                  <select v-model="form.reminderMinutes" class="input">
                    <option v-for="o in reminderOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
                  </select>
                </div>
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showForm = false">Cancel</button>
                <button type="submit" class="btn-primary">{{ editingId ? 'Save changes' : 'Add task' }}</button>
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
