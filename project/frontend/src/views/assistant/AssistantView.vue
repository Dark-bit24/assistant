<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useDataStore } from '../../stores/data'
import { type AssistantLink } from '../../services/assistant'
import { handleHybridAssistant } from '../../services/gemini'
import { fetchAiStatus } from '../../services/api'

const store = useDataStore()
const input = ref('')
const busy = ref(false)
const geminiReady = ref(false)
const pendingConfirm = ref<{ run: () => string; label: string } | null>(null)
const pendingUndo = ref<{ run: () => string; label: string } | null>(null)
const quickLinks = ref<AssistantLink[]>([])
const bottom = ref<HTMLElement | null>(null)

onMounted(async () => {
  const status = await fetchAiStatus()
  geminiReady.value = status.configured
})

watch(
  () => store.aiHistory.length,
  async () => {
    await nextTick()
    bottom.value?.scrollIntoView({ behavior: 'smooth' })
  },
)

async function send(preset?: string) {
  const text = (preset ?? input.value).trim()
  if (!text || busy.value) return
  if (!preset) input.value = ''

  store.addAiMessage({ role: 'user', content: text, at: new Date().toISOString() })
  busy.value = true
  try {
    const { reply, confirm, undo, links } = await handleHybridAssistant(text)
    store.addAiMessage({ role: 'assistant', content: reply, at: new Date().toISOString() })
    pendingConfirm.value = confirm ? { run: confirm.run, label: confirm.label } : null
    pendingUndo.value = undo ?? null
    quickLinks.value = links ?? []
  } finally {
    busy.value = false
  }
}

function accept() {
  if (!pendingConfirm.value) return
  const result = pendingConfirm.value.run()
  store.addAiMessage({ role: 'assistant', content: result, at: new Date().toISOString() })
  pendingConfirm.value = null
}

function undoLast() {
  if (!pendingUndo.value) return
  const result = pendingUndo.value.run()
  store.addAiMessage({ role: 'assistant', content: result, at: new Date().toISOString() })
  pendingUndo.value = null
  quickLinks.value = []
}

const suggestions = [
  "Tomorrow's plan: 8am gym workout, 10am study math for 2 hours, 2pm project prep, 5pm call friend",
  "Today's Bible verse",
  'Daily quote',
  'Build my study plan for this week',
  'Create a 20-minute bodyweight leg workout',
  'Organize my quick capture inbox',
  'Give me my weekly coaching review',
]

// Voice input (Web Speech API)
const listening = ref(false)
type SpeechRecCtor = new () => {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
function toggleVoiceInput() {
  const w = window as unknown as { SpeechRecognition?: SpeechRecCtor; webkitSpeechRecognition?: SpeechRecCtor }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Ctor || listening.value) return
  const rec = new Ctor()
  rec.lang = 'en-US'
  rec.interimResults = false
  listening.value = true
  rec.onresult = (e) => {
    const transcript = e.results?.[0]?.[0]?.transcript ?? ''
    if (transcript) input.value = input.value ? `${input.value} ${transcript}` : transcript
  }
  rec.onerror = () => { listening.value = false }
  rec.onend = () => { listening.value = false }
  rec.start()
}
</script>

<template>
  <div class="max-w-3xl mx-auto flex flex-col h-[calc(100vh-11rem)]">
    <div class="card p-4 mb-4 text-xs text-surface-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <span>
        Tell me your tomorrow's plans in natural language and I'll add events &amp; tasks directly with reminders enabled. Also supports habits, water/meals, study logs, free slots, and briefings.
      </span>
      <div class="flex items-center gap-2 shrink-0 self-start sm:self-center">
        <span
          class="text-[11px] font-medium rounded-full px-2 py-0.5 border"
          :class="geminiReady ? 'bg-accent-50 text-accent-700 border-accent-200' : 'bg-surface-100 text-surface-500 border-surface-200'"
        >
          {{ geminiReady ? 'Hybrid Gemini ON' : 'Local Mode' }}
        </span>
        <button type="button" class="text-primary-600 font-medium hover:underline" @click="send('help')">
          See all options
        </button>
      </div>
    </div>

    <div class="flex-1 overflow-y-auto card p-4 space-y-3">
      <p v-if="!store.aiHistory.length" class="text-sm text-surface-400 text-center py-8">
        Try telling me your tomorrow's plan, or pick one of the quick actions below.
      </p>
      <div
        v-for="(m, i) in store.aiHistory"
        :key="i"
        class="flex"
        :class="m.role === 'user' ? 'justify-end' : 'justify-start'"
      >
        <div
          class="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-line"
          :class="m.role === 'user' ? 'bg-primary-600 text-white rounded-br-sm' : 'bg-surface-100 text-surface-800 rounded-bl-sm'"
        >
          {{ m.content }}
        </div>
      </div>

      <div v-if="pendingConfirm" class="card p-4 border-amber-300 bg-amber-50">
        <p class="text-sm text-surface-800 mb-3">Confirm the action above to continue.</p>
        <div class="flex gap-2">
          <button class="btn-primary text-sm" @click="accept">{{ pendingConfirm.label }}</button>
          <button class="btn-secondary text-sm" @click="pendingConfirm = null">Cancel</button>
        </div>
      </div>

      <div v-if="pendingUndo || quickLinks.length" class="flex flex-wrap gap-2 pt-1">
        <button v-if="pendingUndo" class="btn-secondary text-xs py-1.5 px-3" @click="undoLast">
          {{ pendingUndo.label }}
        </button>
        <RouterLink
          v-for="link in quickLinks"
          :key="link.to"
          :to="link.to"
          class="btn-ghost text-xs py-1.5 px-3 text-primary-600 bg-primary-50"
        >
          {{ link.label }} →
        </RouterLink>
      </div>

      <div ref="bottom" />
    </div>

    <div class="mt-3 flex flex-wrap gap-2">
      <button
        v-for="s in suggestions"
        :key="s"
        class="text-xs rounded-full border border-surface-200 px-3 py-1.5 text-surface-600 hover:border-primary-400 hover:text-primary-600 transition-colors text-left"
        @click="send(s)"
      >
        {{ s }}
      </button>
    </div>

    <form class="mt-3 flex gap-2 shrink-0" @submit.prevent="send()">
      <button
        type="button"
        class="btn-secondary px-3"
        :class="listening ? 'border-red-400 text-red-600 bg-red-50' : ''"
        title="Speak your plan"
        @click="toggleVoiceInput"
      >
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 10v2a7 7 0 01-14 0v-2M12 19v4m-4 0h8" />
        </svg>
      </button>
      <input
        v-model="input"
        type="text"
        class="input"
        placeholder="e.g. Tomorrow: 8am workout, 11am study, 4pm project prep…"
      />
      <button type="submit" class="btn-primary px-4">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
        </svg>
      </button>
    </form>
    <button v-if="store.aiHistory.length" class="mt-2 text-xs text-surface-400 hover:text-red-500 self-center" @click="store.clearAiHistory()">
      Clear conversation
    </button>
  </div>
</template>
