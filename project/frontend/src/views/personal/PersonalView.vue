<script setup lang="ts">
import { ref } from 'vue'
import { useDataStore } from '../../stores/data'
import { prettyDate } from '../../utils/datetime'

const store = useDataStore()

// Goals
const showGoalForm = ref(false)
const goalForm = ref({ title: '', description: '', targetDate: '' })
function saveGoal() {
  if (!goalForm.value.title.trim()) return
  store.addGoal({
    title: goalForm.value.title.trim(),
    description: goalForm.value.description.trim(),
    targetDate: goalForm.value.targetDate || null,
  })
  goalForm.value = { title: '', description: '', targetDate: '' }
  showGoalForm.value = false
}
function addMilestone(goalId: string, event: Event) {
  const input = (event.target as HTMLElement).querySelector('input') as HTMLInputElement
  const text = input.value.trim()
  if (!text) return
  const goal = store.goals.find((g) => g.id === goalId)
  if (!goal) return
  goal.milestones.push({ id: crypto.randomUUID(), title: text, done: false })
  store.persist()
  input.value = ''
}

// Quotes
const quoteForm = ref({ text: '', author: '' })
function saveQuote() {
  if (!quoteForm.value.text.trim()) return
  store.addQuote(quoteForm.value.text.trim(), quoteForm.value.author.trim() || 'Unknown')
  quoteForm.value = { text: '', author: '' }
}

// Notes
const noteForm = ref({ title: '', content: '' })
function saveNote() {
  if (!noteForm.value.title.trim()) return
  store.addNote({ title: noteForm.value.title.trim(), content: noteForm.value.content.trim() })
  noteForm.value = { title: '', content: '' }
}

// Reflections
const reflectionForm = ref({ mood: 'good', content: '' })
function saveReflection() {
  if (!reflectionForm.value.content.trim()) return
  store.addReflection(reflectionForm.value.mood, reflectionForm.value.content.trim())
  reflectionForm.value.content = ''
}

const moods = [
  { key: 'great', label: 'Great', emoji: '😄' },
  { key: 'good', label: 'Good', emoji: '🙂' },
  { key: 'okay', label: 'Okay', emoji: '😐' },
  { key: 'low', label: 'Low', emoji: '😔' },
]
</script>

<template>
  <div class="space-y-6">
    <!-- Goals -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-semibold text-surface-900">Personal goals</h3>
        <button class="btn-primary text-sm" @click="showGoalForm = true">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
          New goal
        </button>
      </div>
      <p v-if="!store.goals.length" class="card py-8 text-center text-sm text-surface-400">No goals yet — set one to start making progress.</p>
      <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div v-for="g in store.goals" :key="g.id" class="card p-5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h4 class="font-medium text-surface-900">{{ g.title }}</h4>
              <p v-if="g.targetDate" class="text-xs text-surface-400 mt-0.5">Target: {{ prettyDate(g.targetDate) }}</p>
              <p v-if="g.description" class="text-sm text-surface-500 mt-1">{{ g.description }}</p>
            </div>
            <button class="text-surface-300 hover:text-red-500 shrink-0" title="Delete goal" @click="store.deleteGoal(g.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 1.9H8a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M4 7h16" /></svg>
            </button>
          </div>
          <div class="mt-3 space-y-1.5">
            <label v-for="m in g.milestones" :key="m.id" class="flex items-center gap-2.5 text-sm cursor-pointer group">
              <input
                type="checkbox"
                class="w-4 h-4 accent-[#10b98b]"
                :checked="m.done"
                @change="m.done = !m.done; store.persist()"
              />
              <span :class="m.done ? 'text-surface-400 line-through' : 'text-surface-700'">{{ m.title }}</span>
            </label>
          </div>
          <form class="mt-2 flex gap-2" @submit.prevent="addMilestone(g.id, $event)">
            <input type="text" class="input py-1.5 text-sm" placeholder="Add milestone…" />
            <button type="submit" class="btn-secondary text-sm px-3">Add</button>
          </form>
        </div>
      </div>
    </section>

    <!-- Quotes -->
    <section class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="card p-5">
        <h3 class="font-semibold text-surface-900 mb-3">Save a quote</h3>
        <form @submit.prevent="saveQuote" class="space-y-3">
          <textarea v-model="quoteForm.text" rows="2" class="input" placeholder="Quote text…" />
          <div class="flex gap-2">
            <input v-model="quoteForm.author" type="text" class="input" placeholder="Author (optional)" />
            <button type="submit" class="btn-primary shrink-0">Save</button>
          </div>
        </form>
        <div v-if="store.quotes.length" class="mt-4 space-y-2 max-h-72 overflow-y-auto">
          <div v-for="q in store.quotes" :key="q.id" class="group flex items-start gap-2 p-3 bg-surface-50 border border-surface-200 rounded-xl">
            <div class="min-w-0 flex-1">
              <p class="text-sm text-surface-800 italic">"{{ q.text }}"</p>
              <p class="text-xs text-surface-400 mt-1">— {{ q.author }}</p>
            </div>
            <button class="text-surface-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" @click="store.deleteQuote(q.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Notes -->
      <div class="card p-5">
        <h3 class="font-semibold text-surface-900 mb-3">Personal notes</h3>
        <form @submit.prevent="saveNote" class="space-y-3">
          <input v-model="noteForm.title" type="text" class="input" placeholder="Note title" />
          <textarea v-model="noteForm.content" rows="3" class="input" placeholder="Write something…" />
          <button type="submit" class="btn-primary">Add note</button>
        </form>
        <div v-if="store.notes.length" class="mt-4 space-y-2 max-h-72 overflow-y-auto">
          <div v-for="n in store.notes" :key="n.id" class="group p-3 bg-surface-50 border border-surface-200 rounded-xl">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm font-medium text-surface-900">{{ n.title }}</p>
              <button class="text-surface-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" @click="store.deleteNote(n.id)">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <p class="text-sm text-surface-600 mt-1 whitespace-pre-line">{{ n.content }}</p>
            <p class="text-[11px] text-surface-400 mt-2">{{ prettyDate(n.updatedAt.slice(0, 10)) }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Reflection journal -->
    <section class="card p-5">
      <h3 class="font-semibold text-surface-900 mb-1">Reflection journal</h3>
      <p class="text-sm text-surface-400 mb-4">A quick check-in with yourself. How was your day?</p>
      <form @submit.prevent="saveReflection" class="space-y-3">
        <div class="flex gap-2">
          <button
            v-for="m in moods"
            :key="m.key"
            type="button"
            class="flex-1 rounded-xl border py-2.5 text-sm transition-colors"
            :class="reflectionForm.mood === m.key ? 'border-primary-500 bg-primary-50 text-primary-800 font-medium' : 'border-surface-200 text-surface-500 hover:border-surface-300'"
            @click="reflectionForm.mood = m.key"
          >
            <span class="text-lg block">{{ m.emoji }}</span>
            {{ m.label }}
          </button>
        </div>
        <textarea v-model="reflectionForm.content" rows="3" class="input" placeholder="What went well? What could be better?" />
        <button type="submit" class="btn-primary">Save reflection</button>
      </form>

      <div v-if="store.reflections.length" class="mt-5 space-y-3">
        <div v-for="r in store.reflections.slice(0, 5)" :key="r.id" class="p-4 bg-surface-50 border border-surface-200 rounded-xl">
          <div class="flex items-center justify-between">
            <p class="text-xs font-medium text-surface-500">{{ prettyDate(r.date) }} · <span class="capitalize">{{ r.mood }}</span></p>
            <button class="text-surface-300 hover:text-red-500" @click="store.deleteReflection(r.id)">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <p class="text-sm text-surface-700 mt-1.5 whitespace-pre-line">{{ r.content }}</p>
        </div>
      </div>
    </section>

    <!-- Goal form -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showGoalForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showGoalForm = false">
          <div class="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl p-6">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">New goal</h3>
            <form @submit.prevent="saveGoal" class="space-y-4">
              <div>
                <label class="label">Goal</label>
                <input v-model="goalForm.title" type="text" required class="input" placeholder="e.g. Run a 10K" />
              </div>
              <div>
                <label class="label">Description <span class="text-surface-400 font-normal">(optional)</span></label>
                <textarea v-model="goalForm.description" rows="2" class="input" />
              </div>
              <div>
                <label class="label">Target date <span class="text-surface-400 font-normal">(optional)</span></label>
                <input v-model="goalForm.targetDate" type="date" class="input" />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showGoalForm = false">Cancel</button>
                <button type="submit" class="btn-primary">Create goal</button>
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
