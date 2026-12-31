<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import { notificationService } from '../../services/notifications'
import type { WorkoutExercise, WorkoutPlan } from '../../types'

const store = useDataStore()
const activeTab = ref<'workouts' | 'meditation'>('workouts')

// ---------- Workout Timer State ----------
const running = ref(false)
const paused = ref(false)
const phase = ref<'idle' | 'work' | 'rest' | 'done'>('idle')
const planIndex = ref(0)
const setIndex = ref(0)
const secondsLeft = ref(0)
const elapsedTotal = ref(0)
const levelUpMessage = ref('')
let interval: number | null = null

const activePlan = ref<WorkoutPlan | null>(null)
const activeSnapshot = ref<WorkoutExercise[]>([])

const currentExercise = computed(() => activeSnapshot.value[planIndex.value] ?? null)
const isLastExercise = computed(() => planIndex.value >= activeSnapshot.value.length - 1)
const isVideoUrl = (url?: string) => !!url && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url)

function startPlan(plan: WorkoutPlan) {
  if (!plan.exercises.length) return
  stopMeditation()
  levelUpMessage.value = ''
  activePlan.value = plan
  activeSnapshot.value = plan.exercises.map((e) => ({ ...e }))
  planIndex.value = 0
  setIndex.value = 0
  phase.value = 'work'
  secondsLeft.value = plan.exercises[0].durationSec || 30
  elapsedTotal.value = 0
  running.value = true
  paused.value = false
  tickLoop()
}

function tickLoop() {
  stopLoop()
  interval = window.setInterval(() => {
    if (paused.value) return
    elapsedTotal.value++
    secondsLeft.value--
    if (secondsLeft.value <= 0) advance()
  }, 1000)
}

function stopLoop() {
  if (interval !== null) {
    clearInterval(interval)
    interval = null
  }
}

function advance() {
  const ex = currentExercise.value
  if (!ex) return finish()
  if (phase.value === 'work') {
    const moreSets = setIndex.value < ex.sets - 1
    if (ex.restSec > 0 && (moreSets || !isLastExercise.value)) {
      phase.value = 'rest'
      secondsLeft.value = ex.restSec
      return
    }
    nextExercise()
    return
  }
  if (setIndex.value < ex.sets - 1) {
    setIndex.value++
    phase.value = 'work'
    secondsLeft.value = ex.durationSec || 30
  } else {
    nextExercise()
  }
}

function nextExercise() {
  if (isLastExercise.value) return finish()
  planIndex.value++
  setIndex.value = 0
  phase.value = 'work'
  secondsLeft.value = activeSnapshot.value[planIndex.value].durationSec || 30
}

function skip() { advance() }
function pauseResume() { paused.value = !paused.value }
function reset() {
  stopLoop()
  running.value = false
  paused.value = false
  phase.value = 'idle'
  secondsLeft.value = 0
}

function finish() {
  stopLoop()
  const plan = activePlan.value
  if (plan) {
    store.addWorkoutSession({
      id: crypto.randomUUID(),
      planId: plan.id,
      planName: plan.name,
      planSnapshot: activeSnapshot.value,
      startedAt: new Date(Date.now() - elapsedTotal.value * 1000).toISOString(),
      finishedAt: new Date().toISOString(),
      totalSeconds: elapsedTotal.value,
      exercisesCompleted: activeSnapshot.value.length,
    })

    // Progressive overload: automatically increase exercise duration as your body adapts.
    const completed = (plan.sessionsCompleted ?? 0) + 1
    const perLevel = plan.sessionsPerLevel ?? 2
    const step = plan.stepSec ?? 5
    const cap = plan.maxDurationSec ?? 90
    const nextLevel = plan.level ?? 1

    if (plan.autoProgress && completed % perLevel === 0) {
      const upgradedExercises = plan.exercises.map((ex) => ({
        ...ex,
        durationSec: Math.min(cap, ex.durationSec + step),
      }))
      const anyIncreased = upgradedExercises.some((ex, i) => ex.durationSec > plan.exercises[i].durationSec)
      store.updateWorkoutPlan(plan.id, {
        sessionsCompleted: completed,
        level: anyIncreased ? nextLevel + 1 : nextLevel,
        exercises: upgradedExercises,
      })
      if (anyIncreased) {
        levelUpMessage.value = `Level up! Your body is adapting — next session increased by +${step}s (capped at ${cap}s).`
      }
    } else {
      store.updateWorkoutPlan(plan.id, { sessionsCompleted: completed })
    }
    notificationService.previewTone('soft-chime')
  }
  running.value = false
  phase.value = 'done'
  activePlan.value = null
  activeSnapshot.value = []
}

// ---------- Plan Editor ----------
const showForm = ref(false)
const editingId = ref<string | null>(null)
const form = ref({
  name: '',
  autoProgress: true,
  stepSec: 5,
  maxDurationSec: 90,
  exercises: [] as WorkoutExercise[],
})

function openNew() {
  editingId.value = null
  form.value = {
    name: '',
    autoProgress: true,
    stepSec: 5,
    maxDurationSec: 90,
    exercises: [{ name: '', sets: 3, reps: 10, durationSec: 30, restSec: 30, mediaUrl: '', cue: '' }],
  }
  showForm.value = true
}

function openEdit(plan: WorkoutPlan) {
  editingId.value = plan.id
  form.value = {
    name: plan.name,
    autoProgress: plan.autoProgress ?? true,
    stepSec: plan.stepSec ?? 5,
    maxDurationSec: plan.maxDurationSec ?? 90,
    exercises: plan.exercises.map((e) => ({ ...e, mediaUrl: e.mediaUrl ?? '', cue: e.cue ?? '' })),
  }
  showForm.value = true
}

function addExercise() {
  form.value.exercises.push({ name: '', sets: 3, reps: 10, durationSec: 30, restSec: 30, mediaUrl: '', cue: '' })
}
function removeExercise(i: number) { form.value.exercises.splice(i, 1) }

function save() {
  if (!form.value.name.trim()) return
  const exercises = form.value.exercises
    .filter((e) => e.name.trim())
    .map((e) => ({
      ...e,
      name: e.name.trim(),
      mediaUrl: e.mediaUrl?.trim() || undefined,
      cue: e.cue?.trim() || undefined,
    }))
  const patch = {
    name: form.value.name.trim(),
    autoProgress: form.value.autoProgress,
    stepSec: form.value.stepSec,
    maxDurationSec: form.value.maxDurationSec,
    exercises,
  }
  if (editingId.value) store.updateWorkoutPlan(editingId.value, patch)
  else store.addWorkoutPlan({ ...patch, level: 1, sessionsCompleted: 0, sessionsPerLevel: 2 })
  showForm.value = false
}

// ---------- Guided Meditation (with spoken voice instructor) ----------
interface MeditationStep {
  label: string
  seconds: number
  cue: string
  scale: 'in' | 'hold' | 'out'
}
interface MeditationTechnique {
  id: string
  name: string
  subtitle: string
  rounds: number
  steps: MeditationStep[]
}

const meditations: MeditationTechnique[] = [
  {
    id: 'box-breathing',
    name: 'Box Breathing (4-4-4-4)',
    subtitle: 'Calm focus & unprovoked composure under pressure.',
    rounds: 5,
    steps: [
      { label: 'Inhale', seconds: 4, cue: 'Breathe in slowly through your nose.', scale: 'in' },
      { label: 'Hold', seconds: 4, cue: 'Hold gently. Keep your shoulders relaxed.', scale: 'hold' },
      { label: 'Exhale', seconds: 4, cue: 'Exhale smoothly through your mouth.', scale: 'out' },
      { label: 'Hold', seconds: 4, cue: 'Rest in stillness before the next breath.', scale: 'hold' },
    ],
  },
  {
    id: 'sleep-478',
    name: '4-7-8 Sleep Breathing',
    subtitle: 'Settles your nervous system before bedtime.',
    rounds: 4,
    steps: [
      { label: 'Inhale', seconds: 4, cue: 'Inhale quietly through your nose.', scale: 'in' },
      { label: 'Hold', seconds: 7, cue: 'Hold calmly and let tension melt away.', scale: 'hold' },
      { label: 'Exhale', seconds: 8, cue: 'Release a long, steady exhale.', scale: 'out' },
    ],
  },
  {
    id: 'body-scan',
    name: 'Body Scan Relaxation',
    subtitle: 'Release stored tension from head to toe.',
    rounds: 1,
    steps: [
      { label: 'Head & Jaw', seconds: 25, cue: 'Unclench your jaw, soften your forehead, and breathe steadily.', scale: 'in' },
      { label: 'Shoulders', seconds: 25, cue: 'Drop your shoulders away from your ears and feel them get heavy.', scale: 'out' },
      { label: 'Chest & Belly', seconds: 25, cue: 'Let your breath deepen into your stomach without forcing it.', scale: 'in' },
      { label: 'Legs & Feet', seconds: 25, cue: 'Relax your thighs, calves, and feet into the floor.', scale: 'out' },
    ],
  },
  {
    id: 'silence',
    name: 'Discipline of Silence',
    subtitle: 'Quiet mental noise and practice calm presence.',
    rounds: 3,
    steps: [
      { label: 'Sit tall', seconds: 15, cue: 'Sit upright, hands resting softly, eyes gently closed.', scale: 'hold' },
      { label: 'Observe', seconds: 30, cue: 'Notice thoughts passing like clouds. Do not chase or judge them.', scale: 'in' },
      { label: 'Release', seconds: 20, cue: 'Return to quiet breathing and remain unprovoked.', scale: 'out' },
    ],
  },
]

const voiceEnabled = ref(true)
const activeMed = ref<MeditationTechnique | null>(null)
const medRound = ref(0)
const medStepIdx = ref(0)
const medSecondsLeft = ref(0)
const medDone = ref(false)
let medInterval: number | null = null

const currentMedStep = computed(() =>
  activeMed.value ? activeMed.value.steps[medStepIdx.value] ?? null : null,
)

function speak(text: string) {
  if (!voiceEnabled.value || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.88
    utter.pitch = 0.95
    window.speechSynthesis.speak(utter)
  } catch {
    // Ignore speech synthesis errors on unsupported devices
  }
}

function startMeditation(tech: MeditationTechnique) {
  reset()
  stopMeditation()
  activeMed.value = tech
  medRound.value = 1
  medStepIdx.value = 0
  medDone.value = false
  medSecondsLeft.value = tech.steps[0].seconds
  speak(tech.steps[0].cue)

  medInterval = window.setInterval(() => {
    if (!activeMed.value) return
    medSecondsLeft.value--
    if (medSecondsLeft.value <= 0) {
      const nextStep = medStepIdx.value + 1
      if (nextStep < activeMed.value.steps.length) {
        medStepIdx.value = nextStep
      } else if (medRound.value < activeMed.value.rounds) {
        medRound.value++
        medStepIdx.value = 0
      } else {
        stopMeditation()
        medDone.value = true
        notificationService.previewTone('soft-chime')
        speak('Session complete. Carry this calm focus with you.')
        return
      }
      const step = activeMed.value.steps[medStepIdx.value]
      medSecondsLeft.value = step.seconds
      speak(step.cue)
    }
  }, 1000)
}

function stopMeditation() {
  if (medInterval !== null) {
    clearInterval(medInterval)
    medInterval = null
  }
  activeMed.value = null
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel() } catch { }
  }
}

onUnmounted(() => {
  stopLoop()
  stopMeditation()
})

// ---------- Helpers ----------
const history = computed(() => store.workoutSessions.slice().reverse())

function fmtDuration(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}m ${String(s).padStart(2, '0')}s`
}
function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
function sessionsUntilLevelUp(plan: WorkoutPlan): number {
  const per = plan.sessionsPerLevel ?? 2
  const done = plan.sessionsCompleted ?? 0
  return per - (done % per)
}
</script>

<template>
  <div class="space-y-5">
    <!-- Tab switch -->
    <div class="flex items-center gap-2 bg-surface-100 rounded-xl p-1 w-fit">
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
        :class="activeTab === 'workouts' ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-800'"
        @click="activeTab = 'workouts'"
      >
        Workouts &amp; Stretching
      </button>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
        :class="activeTab === 'meditation' ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-800'"
        @click="activeTab = 'meditation'"
      >
        Guided Meditation
      </button>
    </div>

    <!-- ==================== WORKOUTS TAB ==================== -->
    <template v-if="activeTab === 'workouts'">
      <!-- Active timer -->
      <div v-if="phase === 'work' || phase === 'rest' || (running && phase !== 'done')" class="card p-6 border-primary-200">
        <div class="text-center max-w-md mx-auto">
          <p class="text-xs font-semibold uppercase tracking-wider" :class="phase === 'rest' ? 'text-accent-600' : 'text-primary-600'">
            {{ phase === 'rest' ? 'Rest' : 'Work' }} · Set {{ setIndex + 1 }} of {{ currentExercise?.sets }}
          </p>
          <h3 class="text-xl font-semibold text-surface-900 mt-1">{{ currentExercise?.name }}</h3>
          <p class="text-sm text-surface-400 mt-1">
            <template v-if="currentExercise?.reps">{{ currentExercise.reps }} reps · </template>
            {{ currentExercise?.durationSec }}s work / {{ currentExercise?.restSec }}s rest
          </p>

          <!-- Optional looping exercise animation/video slot -->
          <div v-if="currentExercise?.mediaUrl" class="mt-4 rounded-xl overflow-hidden bg-surface-100 max-h-56 mx-auto">
            <video
              v-if="isVideoUrl(currentExercise.mediaUrl)"
              :src="currentExercise.mediaUrl"
              autoplay
              loop
              muted
              playsinline
              class="w-full max-h-56 object-contain"
            />
            <img v-else :src="currentExercise.mediaUrl" :alt="currentExercise.name" class="w-full max-h-56 object-contain mx-auto" />
          </div>

          <p v-if="currentExercise?.cue && phase === 'work'" class="mt-3 text-xs text-surface-600 bg-surface-50 border border-surface-200 rounded-xl px-3 py-2">
            {{ currentExercise.cue }}
          </p>

          <p class="text-6xl font-semibold tabular-nums my-6" :class="phase === 'rest' ? 'text-accent-600' : 'text-primary-600'">{{ fmtClock(secondsLeft) }}</p>
          <div class="flex flex-wrap justify-center gap-2">
            <button class="btn-primary" @click="pauseResume">{{ paused ? 'Resume' : 'Pause' }}</button>
            <button class="btn-secondary" @click="skip">Skip</button>
            <button class="btn-secondary" @click="nextExercise">Next exercise</button>
            <button class="btn-ghost" @click="reset">Reset</button>
          </div>
          <p class="text-xs text-surface-400 mt-4">Total elapsed: {{ fmtDuration(elapsedTotal) }}</p>
        </div>
      </div>

      <div v-else-if="phase === 'done'" class="card p-6 bg-accent-50 border-accent-200 text-center">
        <p class="text-lg font-semibold text-accent-800">Workout complete!</p>
        <p class="text-sm text-accent-700 mt-1">{{ fmtDuration(elapsedTotal) }} logged to your history.</p>
        <p v-if="levelUpMessage" class="text-sm font-medium text-primary-700 mt-2">{{ levelUpMessage }}</p>
        <button class="btn-secondary mt-4" @click="phase = 'idle'">Close</button>
      </div>

      <!-- Plans header -->
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-semibold text-surface-900">Workout &amp; stretching plans</h3>
          <p class="text-xs text-surface-400 mt-0.5">
            Plans with auto-progression increase work duration automatically as you complete sessions.
          </p>
        </div>
        <button class="btn-primary shrink-0" @click="openNew">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
          New plan
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div v-for="plan in store.workoutPlans" :key="plan.id" class="card p-5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="font-medium text-surface-900">{{ plan.name }}</h4>
                <span v-if="plan.autoProgress" class="text-[10px] font-semibold uppercase rounded-full px-2 py-0.5 bg-primary-50 text-primary-700">
                  Lv {{ plan.level ?? 1 }} · +{{ plan.stepSec ?? 5 }}s auto
                </span>
              </div>
              <p class="text-xs text-surface-400 mt-0.5">
                {{ plan.exercises.length }} exercises
                <template v-if="plan.autoProgress">
                  · {{ plan.sessionsCompleted ?? 0 }} done ({{ sessionsUntilLevelUp(plan) }} until next +{{ plan.stepSec ?? 5 }}s)
                </template>
              </p>
            </div>
            <div class="flex gap-1 shrink-0">
              <button class="btn-primary text-sm" :disabled="running" @click="startPlan(plan)">Start</button>
              <button class="btn-ghost px-2" title="Edit" @click="openEdit(plan)">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.4-9.4a2 2 0 112.8 2.8L11 14H8v-3l6.6-6.6z" /></svg>
              </button>
              <button class="btn-ghost px-2 text-surface-400 hover:text-red-500" title="Delete" @click="store.deleteWorkoutPlan(plan.id)">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.9 12a2 2 0 01-2 1.9H8a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M4 7h16" /></svg>
              </button>
            </div>
          </div>
          <div class="mt-3 divide-y divide-surface-100 text-sm">
            <div v-for="(e, i) in plan.exercises" :key="i" class="flex justify-between py-1.5 text-surface-600 gap-2">
              <span class="text-surface-800 truncate">{{ e.name }}</span>
              <span class="text-xs text-surface-400 shrink-0">
                {{ e.sets }} set{{ e.sets > 1 ? 's' : '' }}<template v-if="e.reps"> × {{ e.reps }}</template> · {{ e.durationSec }}s / rest {{ e.restSec }}s
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- History -->
      <h3 class="font-semibold text-surface-900 pt-2">History</h3>
      <p v-if="!history.length" class="card py-8 text-center text-sm text-surface-400">Completed workouts will appear here.</p>
      <div v-else class="card divide-y divide-surface-100">
        <div v-for="s in history" :key="s.id" class="px-4 py-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-sm font-medium text-surface-900 truncate">{{ s.planName }}</p>
            <p class="text-xs text-surface-400">
              {{ new Date(s.finishedAt ?? s.startedAt).toLocaleDateString() }} · {{ fmtDuration(s.totalSeconds) }} · {{ s.exercisesCompleted }} exercises
            </p>
          </div>
          <details class="shrink-0 text-xs text-primary-600">
            <summary class="cursor-pointer hover:underline">Settings used</summary>
            <div class="mt-2 w-56 text-left bg-surface-50 border border-surface-200 rounded-lg p-2 space-y-1">
              <p v-for="(e, i) in s.planSnapshot" :key="i" class="text-[11px] text-surface-600">{{ e.name }} — {{ e.sets }}×{{ e.reps }}, {{ e.durationSec }}s/{{ e.restSec }}s</p>
            </div>
          </details>
        </div>
      </div>
    </template>

    <!-- ==================== MEDITATION TAB ==================== -->
    <template v-else>
      <div class="flex items-center justify-between gap-3">
        <div>
          <h3 class="font-semibold text-surface-900">Guided meditation</h3>
          <p class="text-xs text-surface-400 mt-0.5">Spoken voice cues guide you step-by-step using your device's built-in voice.</p>
        </div>
        <label class="flex items-center gap-2 text-sm text-surface-700 cursor-pointer shrink-0">
          <input v-model="voiceEnabled" type="checkbox" class="w-4 h-4 accent-[#0072c7]" />
          <span>Voice instructor</span>
        </label>
      </div>

      <!-- Active meditation circle -->
      <div v-if="activeMed && currentMedStep" class="card p-8 text-center border-primary-200">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">
          {{ activeMed.name }} · Round {{ medRound }} of {{ activeMed.rounds }}
        </p>
        <div
          class="w-36 h-36 mx-auto my-8 rounded-full flex flex-col items-center justify-center transition-all duration-1000 border-4"
          :class="
            currentMedStep.scale === 'in'
              ? 'scale-110 bg-primary-100 border-primary-500 text-primary-900'
              : currentMedStep.scale === 'out'
                ? 'scale-90 bg-accent-50 border-accent-500 text-accent-900'
                : 'scale-100 bg-surface-100 border-primary-300 text-surface-800'
          "
        >
          <span class="text-sm font-semibold">{{ currentMedStep.label }}</span>
          <span class="text-3xl font-semibold tabular-nums">{{ medSecondsLeft }}s</span>
        </div>
        <p class="text-sm text-surface-700 max-w-md mx-auto mb-6">{{ currentMedStep.cue }}</p>
        <button class="btn-secondary" @click="stopMeditation">End session</button>
      </div>

      <div v-else-if="medDone" class="card p-6 bg-accent-50 border-accent-200 text-center">
        <p class="text-lg font-semibold text-accent-800">Session complete</p>
        <p class="text-sm text-accent-700 mt-1">Take a moment in stillness before returning to your day.</p>
        <button class="btn-secondary mt-4" @click="medDone = false">Done</button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div v-for="tech in meditations" :key="tech.id" class="card p-5 flex flex-col justify-between gap-4">
          <div>
            <h4 class="font-medium text-surface-900">{{ tech.name }}</h4>
            <p class="text-xs text-surface-500 mt-1">{{ tech.subtitle }}</p>
            <p class="text-[11px] text-surface-400 mt-2">
              {{ tech.rounds }} round{{ tech.rounds > 1 ? 's' : '' }} ·
              {{ fmtDuration(tech.rounds * tech.steps.reduce((s, st) => s + st.seconds, 0)) }}
            </p>
          </div>
          <button class="btn-primary text-sm w-full" @click="startMeditation(tech)">Start guided session</button>
        </div>
      </div>
    </template>

    <!-- Plan form modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showForm = false">
          <div class="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">{{ editingId ? 'Edit plan' : 'New workout plan' }}</h3>
            <form @submit.prevent="save" class="space-y-4">
              <div>
                <label class="label">Plan name</label>
                <input v-model="form.name" type="text" required class="input" placeholder="e.g. Morning calisthenics" />
              </div>
              <div class="grid grid-cols-3 gap-2 items-end">
                <label class="flex items-center gap-2 text-xs text-surface-700 col-span-1 pb-2 cursor-pointer">
                  <input v-model="form.autoProgress" type="checkbox" class="w-4 h-4 accent-[#0072c7]" />
                  <span>Auto-increase</span>
                </label>
                <div>
                  <label class="text-[11px] text-surface-400">+Seconds / level</label>
                  <input v-model.number="form.stepSec" type="number" min="1" max="30" class="input px-2 py-1.5" />
                </div>
                <div>
                  <label class="text-[11px] text-surface-400">Max sec cap</label>
                  <input v-model.number="form.maxDurationSec" type="number" min="15" max="300" class="input px-2 py-1.5" />
                </div>
              </div>
              <div class="space-y-3">
                <div v-for="(e, i) in form.exercises" :key="i" class="p-3 border border-surface-200 rounded-xl space-y-2">
                  <div class="flex items-center gap-2">
                    <input v-model="e.name" type="text" class="input" placeholder="Exercise name" />
                    <button v-if="form.exercises.length > 1" type="button" class="btn-ghost px-2 text-surface-400 hover:text-red-500" @click="removeExercise(i)">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                  <div class="grid grid-cols-4 gap-2">
                    <div>
                      <label class="text-[11px] text-surface-400">Sets</label>
                      <input v-model.number="e.sets" type="number" min="1" class="input px-2 py-1.5" />
                    </div>
                    <div>
                      <label class="text-[11px] text-surface-400">Reps</label>
                      <input v-model.number="e.reps" type="number" min="0" class="input px-2 py-1.5" />
                    </div>
                    <div>
                      <label class="text-[11px] text-surface-400">Work s</label>
                      <input v-model.number="e.durationSec" type="number" min="5" class="input px-2 py-1.5" />
                    </div>
                    <div>
                      <label class="text-[11px] text-surface-400">Rest s</label>
                      <input v-model.number="e.restSec" type="number" min="0" class="input px-2 py-1.5" />
                    </div>
                  </div>
                  <input v-model="e.cue" type="text" class="input px-2.5 py-1.5 text-xs" placeholder="Form tip (optional)" />
                  <input v-model="e.mediaUrl" type="text" class="input px-2.5 py-1.5 text-xs" placeholder="Demo path (optional, e.g. /exercises/pushups.webm)" />
                </div>
              </div>
              <button type="button" class="btn-secondary w-full" @click="addExercise">+ Add exercise</button>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showForm = false">Cancel</button>
                <button type="submit" class="btn-primary">{{ editingId ? 'Save changes' : 'Create plan' }}</button>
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
