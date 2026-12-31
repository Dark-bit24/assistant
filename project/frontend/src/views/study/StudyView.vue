<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import { addDaysISO, prettyDate, todayISO, weekStart } from '../../utils/datetime'

const store = useDataStore()
const today = todayISO()

// ---------- Subjects ----------
const showSubjectForm = ref(false)
const subjectForm = ref({ name: '', examDate: '', weeklyTargetHours: 5 })
function saveSubject() {
  if (!subjectForm.value.name.trim()) return
  store.addSubject({
    name: subjectForm.value.name.trim(),
    examDate: subjectForm.value.examDate || null,
    weeklyTargetHours: subjectForm.value.weeklyTargetHours || 5,
  })
  showSubjectForm.value = false
}

// ---------- Sessions ----------
const sessionForm = ref({ subjectId: '', date: today, durationMin: 30, topic: '', type: 'study' as 'study' | 'revision' })
function logSession() {
  if (!sessionForm.value.subjectId || sessionForm.value.durationMin <= 0) return
  store.addStudySession({
    subjectId: sessionForm.value.subjectId,
    date: sessionForm.value.date,
    durationMin: sessionForm.value.durationMin,
    topic: sessionForm.value.topic.trim(),
    type: sessionForm.value.type,
  })
  sessionForm.value.topic = ''
  sessionForm.value.durationMin = 30
}

// ---------- Assignments ----------
const assignmentForm = ref({ subjectId: '', title: '', dueDate: today })
function addAssignment() {
  if (!assignmentForm.value.subjectId || !assignmentForm.value.title.trim()) return
  store.addAssignment({ ...assignmentForm.value, title: assignmentForm.value.title.trim() })
  assignmentForm.value.title = ''
}

// ---------- Planning views ----------
const weekDays = computed(() => Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart(today), i)))
const sessionsOn = (iso: string) => store.studySessions.filter((s) => s.date === iso)
const dayMinutes = (iso: string) => sessionsOn(iso).reduce((sum, s) => sum + s.durationMin, 0)

const todayMinutes = computed(() => dayMinutes(today))
const weekMinutes = computed(() => weekDays.value.reduce((sum, iso) => sum + dayMinutes(iso), 0))

const subjectById = (id: string) => store.subjects.find((s) => s.id === id)

const weeklyProgress = computed(() =>
  store.subjects.map((s) => {
    const done = store.studySessions
      .filter((sess) => sess.subjectId === s.id && weekDays.value.includes(sess.date))
      .reduce((sum, sess) => sum + sess.durationMin, 0)
    return { subject: s, doneMin: done, targetMin: s.weeklyTargetHours * 60, pct: s.weeklyTargetHours ? Math.min(100, (done / (s.weeklyTargetHours * 60)) * 100) : 0 }
  })
)

const upcomingExams = computed(() =>
  store.subjects
    .filter((s) => s.examDate && s.examDate >= today)
    .sort((a, b) => (a.examDate ?? '').localeCompare(b.examDate ?? ''))
)

const openAssignments = computed(() => store.assignments.filter((a) => !a.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)))

const recentSessions = computed(() => store.studySessions.slice().reverse().slice(0, 8))
</script>

<template>
  <div class="space-y-6">
    <!-- Subjects -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-semibold text-surface-900">Subjects</h3>
        <button class="btn-primary text-sm" @click="showSubjectForm = true">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
          Add subject
        </button>
      </div>
      <p v-if="!store.subjects.length" class="card py-8 text-center text-sm text-surface-400">Add your first subject to start tracking study time.</p>
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div v-for="s in store.subjects" :key="s.id" class="card p-4">
          <div class="flex items-start justify-between">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-3 h-3 rounded-full shrink-0" :style="{ backgroundColor: s.color }" />
              <h4 class="font-medium text-surface-900 truncate">{{ s.name }}</h4>
            </div>
            <button class="text-surface-300 hover:text-red-500 shrink-0" title="Remove subject" @click="store.deleteSubject(s.id)">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 1.9H8a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M4 7h16" /></svg>
            </button>
          </div>
          <div class="mt-2 text-xs text-surface-400 space-y-0.5">
            <p>Target: {{ s.weeklyTargetHours }}h / week</p>
            <p v-if="s.examDate">Exam: {{ prettyDate(s.examDate) }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Progress -->
    <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-1">Today</h4>
        <p class="text-2xl font-semibold text-surface-900">{{ todayMinutes }}<span class="text-sm text-surface-400 font-normal"> min</span></p>
      </div>
      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-1">This week</h4>
        <p class="text-2xl font-semibold text-surface-900">{{ Math.floor(weekMinutes / 60) }}h {{ weekMinutes % 60 }}m</p>
      </div>
      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-2">Upcoming exams</h4>
        <p v-if="!upcomingExams.length" class="text-sm text-surface-400">None scheduled.</p>
        <div v-else class="space-y-1.5">
          <p v-for="s in upcomingExams" :key="s.id" class="text-sm">
            <span class="font-medium text-surface-800">{{ s.name }}</span>
            <span class="text-surface-400"> — {{ prettyDate(s.examDate!) }}</span>
          </p>
        </div>
      </div>
    </section>

    <!-- Log a session + weekly plan -->
    <section class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-3">Log a session</h4>
        <form @submit.prevent="logSession" class="space-y-3">
          <select v-model="sessionForm.subjectId" required class="input">
            <option value="" disabled>Subject…</option>
            <option v-for="s in store.subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <div class="grid grid-cols-2 gap-2">
            <input v-model="sessionForm.date" type="date" class="input" />
            <input v-model.number="sessionForm.durationMin" type="number" min="5" step="5" class="input" placeholder="Minutes" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <select v-model="sessionForm.type" class="input">
              <option value="study">Study</option>
              <option value="revision">Revision</option>
            </select>
            <input v-model="sessionForm.topic" type="text" class="input" placeholder="Topic (optional)" />
          </div>
          <button type="submit" class="btn-primary w-full" :disabled="!store.subjects.length">Log session</button>
        </form>

        <h4 class="font-medium text-surface-900 mt-6 mb-3">Add assignment</h4>
        <form @submit.prevent="addAssignment" class="space-y-3">
          <select v-model="assignmentForm.subjectId" required class="input">
            <option value="" disabled>Subject…</option>
            <option v-for="s in store.subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <input v-model="assignmentForm.title" type="text" required class="input" placeholder="Assignment title" />
          <input v-model="assignmentForm.dueDate" type="date" class="input" />
          <button type="submit" class="btn-secondary w-full" :disabled="!store.subjects.length">Add assignment</button>
        </form>
      </div>

      <!-- Weekly plan -->
      <div class="card p-5 lg:col-span-2">
        <h4 class="font-medium text-surface-900 mb-3">This week's plan</h4>
        <div class="space-y-2">
          <div v-for="iso in weekDays" :key="iso" class="flex items-center gap-3 p-2.5 rounded-xl" :class="iso === today && 'bg-primary-50'">
            <span class="text-xs font-medium w-16 shrink-0" :class="iso === today ? 'text-primary-700' : 'text-surface-400'">
              {{ new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) }}
            </span>
            <div class="flex-1 min-w-0 flex flex-wrap gap-1.5">
              <span
                v-for="sess in sessionsOn(iso)"
                :key="sess.id"
                class="text-[11px] rounded-full px-2 py-0.5 font-medium"
                :style="{ backgroundColor: (subjectById(sess.subjectId)?.color ?? '#999') + '22', color: subjectById(sess.subjectId)?.color ?? '#666' }"
              >
                {{ subjectById(sess.subjectId)?.name ?? '?' }} {{ sess.durationMin }}min{{ sess.type === 'revision' ? ' · rev' : '' }}
              </span>
              <span v-if="!sessionsOn(iso).length" class="text-[11px] text-surface-300">—</span>
            </div>
            <span class="text-xs text-surface-400 shrink-0">{{ dayMinutes(iso) ? dayMinutes(iso) + 'm' : '' }}</span>
          </div>
        </div>

        <h4 class="font-medium text-surface-900 mt-6 mb-3">Weekly progress by subject</h4>
        <div class="space-y-3">
          <div v-for="p in weeklyProgress" :key="p.subject.id">
            <div class="flex justify-between text-xs mb-1">
              <span class="font-medium text-surface-700">{{ p.subject.name }}</span>
              <span class="text-surface-400">{{ Math.floor(p.doneMin / 60) }}h {{ p.doneMin % 60 }}m / {{ p.subject.weeklyTargetHours }}h</span>
            </div>
            <div class="h-2 bg-surface-100 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all" :style="{ width: p.pct + '%', backgroundColor: p.subject.color }" />
            </div>
          </div>
          <p v-if="!store.subjects.length" class="text-sm text-surface-400">Add subjects to see progress.</p>
        </div>
      </div>
    </section>

    <!-- Assignments & recent -->
    <section class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-3">Open assignments</h4>
        <p v-if="!openAssignments.length" class="text-sm text-surface-400 text-center py-4">Nothing due. Great!</p>
        <div v-else class="space-y-2">
          <div v-for="a in openAssignments" :key="a.id" class="flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-50">
            <input type="checkbox" class="w-4 h-4 accent-[#0c90ea]" @change="store.toggleAssignment(a.id)" />
            <span class="text-sm text-surface-800 min-w-0 flex-1 truncate">{{ a.title }}</span>
            <span class="text-xs shrink-0" :class="a.dueDate < today ? 'text-red-500 font-medium' : 'text-surface-400'">{{ prettyDate(a.dueDate) }}</span>
            <button class="text-surface-300 hover:text-red-500 shrink-0" @click="store.deleteAssignment(a.id)">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="card p-5">
        <h4 class="font-medium text-surface-900 mb-3">Recent sessions</h4>
        <p v-if="!recentSessions.length" class="text-sm text-surface-400 text-center py-4">No sessions logged yet.</p>
        <div v-else class="divide-y divide-surface-100">
          <div v-for="s in recentSessions" :key="s.id" class="py-2 flex items-center justify-between gap-2 text-sm">
            <span class="min-w-0 truncate">
              <span class="font-medium text-surface-800">{{ subjectById(s.subjectId)?.name ?? '?' }}</span>
              <span v-if="s.topic" class="text-surface-400"> — {{ s.topic }}</span>
            </span>
            <span class="text-xs text-surface-400 shrink-0">{{ prettyDate(s.date) }} · {{ s.durationMin }}m</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Subject form -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showSubjectForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showSubjectForm = false">
          <div class="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl p-6">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">Add subject</h3>
            <form @submit.prevent="saveSubject" class="space-y-4">
              <div>
                <label class="label">Subject name</label>
                <input v-model="subjectForm.name" type="text" required class="input" placeholder="e.g. Mathematics" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="label">Exam date <span class="text-surface-400 font-normal">(optional)</span></label>
                  <input v-model="subjectForm.examDate" type="date" class="input" />
                </div>
                <div>
                  <label class="label">Weekly target (h)</label>
                  <input v-model.number="subjectForm.weeklyTargetHours" type="number" min="1" class="input" />
                </div>
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showSubjectForm = false">Cancel</button>
                <button type="submit" class="btn-primary">Add subject</button>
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
