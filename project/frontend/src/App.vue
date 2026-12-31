<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDataStore } from './stores/data'
import { type AssistantLink } from './services/assistant'
import { handleHybridAssistant } from './services/gemini'
import { canInstallPwa, initPwaInstall, isInstalledPwa, promptInstallPwa } from './services/install'
import { notificationService, type InAppToast } from './services/notifications'

const store = useDataStore()
const route = useRoute()
const router = useRouter()

const sidebarOpen = ref(true)
const mobileMenuOpen = ref(false)
const notifOpen = ref(false)
const assistantOpen = ref(false)
const assistantInput = ref('')
const drawerBottom = ref<HTMLElement | null>(null)

const toasts = ref<InAppToast[]>([])
let unsubToast: (() => void) | null = null

function unlockAudioOnce() {
  notificationService.unlockAudio()
  window.removeEventListener('pointerdown', unlockAudioOnce)
  window.removeEventListener('keydown', unlockAudioOnce)
}

onMounted(async () => {
  initPwaInstall()
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true })
  window.addEventListener('keydown', unlockAudioOnce, { passive: true })

  unsubToast = notificationService.onToast((toast) => {
    toasts.value.push(toast)
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== toast.id)
    }, 6500)
  })

  if (!store.loaded) {
    await store.load()
  }
  if (!store.settings.onboarded && route.path !== '/' && route.path !== '/onboarding') {
    await router.push('/onboarding')
  }
})

onUnmounted(() => {
  unsubToast?.()
  window.removeEventListener('pointerdown', unlockAudioOnce)
  window.removeEventListener('keydown', unlockAudioOnce)
})

const navGroups = [
  {
    label: 'Plan',
    items: [
      { name: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'grid' },
      { name: 'tasks', label: 'Tasks', to: '/tasks', icon: 'check' },
      { name: 'calendar', label: 'Calendar', to: '/calendar', icon: 'calendar' },
      { name: 'habits', label: 'Habits', to: '/habits', icon: 'flame' },
      { name: 'assistant', label: 'AI Assistant', to: '/assistant', icon: 'spark' },
    ],
  },
  {
    label: 'Grow',
    items: [
      { name: 'workouts', label: 'Workouts', to: '/workouts', icon: 'dumbbell' },
      { name: 'study', label: 'Study', to: '/study', icon: 'book' },
      { name: 'personal', label: 'Personal', to: '/personal', icon: 'target' },
    ],
  },
  {
    label: 'Life',
    items: [
      { name: 'meals', label: 'Hydration', to: '/meals', icon: 'cup' },
      { name: 'settings-profile', label: 'Settings', to: '/settings/profile', icon: 'gear' },
    ],
  },
]

const pageTitle = computed(() => {
  for (const group of navGroups) {
    const match = group.items.find((item) => route.path.startsWith(item.to) && item.to !== '/')
    if (match) return match.label
  }
  if (route.path === '/dashboard') return 'Dashboard'
  return 'Cove'
})

function icon(name: string): string {
  const paths: Record<string, string> = {
    grid: 'M4 5a1 1 0 011-1h5v6H5a1 1 0 01-1-1V5zM14 4h5a1 1 0 011 1v4h-6V4zM4 14h6v6H5a1 1 0 01-1-1v-5zM14 14h6v5a1 1 0 01-1 1h-5v-6z',
    check: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
    calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    flame: 'M17.7 14.7A5.5 5.5 0 0012 8a5.5 5.5 0 00-5.7 6.7c.3 1.3 1 2.4 2 3.2A6 6 0 1017.7 14.7z',
    spark: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
    dumbbell: 'M6.5 6.5l11 11M17.5 6.5l-11 11M21 14l-3-3M3 10l3 3',
    book: 'M12 6.253v13m0-13C10.832 5.477 9.306 5 7.514 5H4v14h3.514c1.792 0 3.318.477 4.486 1.253m0-13C13.168 5.477 14.694 5 16.486 5H20v14h-3.514c-1.792 0-3.318.477-4.486 1.253',
    target: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-4a5 5 0 100-10 5 5 0 000 10zm0-4a1 1 0 100-2 1 1 0 000 2z',
    cup: 'M5 11h14v2a7 7 0 01-14 0v-2zM8 7V5m4 2V3m4 4V5',
    shirt: 'M9 3l3 3 3-3 4 3-2 3v12H7V9L5 6l4-3z',
    gear: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
    bell: 'M15 17h5l-1.4-1.6A2 2 0 0118 14V11a6 6 0 10-12 0v3a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  }
  return paths[name] ?? paths.grid
}

const recentNotifications = computed(() => store.notifications.slice(0, 8))

function openAssistant() {
  assistantOpen.value = true
  void nextTick(() => drawerBottom.value?.scrollIntoView({ behavior: 'auto' }))
}

const pendingConfirm = ref<{ reply: string; run: () => string; label: string } | null>(null)
const pendingUndo = ref<{ run: () => string; label: string } | null>(null)
const quickLinks = ref<AssistantLink[]>([])

watch(
  () => store.aiHistory.length,
  async () => {
    if (!assistantOpen.value) return
    await nextTick()
    drawerBottom.value?.scrollIntoView({ behavior: 'smooth' })
  },
)

async function sendAssistant(preset?: string) {
  const text = (preset ?? assistantInput.value).trim()
  if (!text) return
  if (!preset) assistantInput.value = ''

  store.addAiMessage({ role: 'user', content: text, at: new Date().toISOString() })
  const { reply, confirm, undo, links } = await handleHybridAssistant(text)
  store.addAiMessage({ role: 'assistant', content: reply, at: new Date().toISOString() })
  pendingConfirm.value = confirm ? { reply, run: confirm.run, label: confirm.label } : null
  pendingUndo.value = undo ?? null
  quickLinks.value = links ?? []
}

function acceptConfirm() {
  if (!pendingConfirm.value) return
  const result = pendingConfirm.value.run()
  store.addAiMessage({ role: 'assistant', content: result, at: new Date().toISOString() })
  pendingConfirm.value = null
}

function runUndo() {
  if (!pendingUndo.value) return
  const result = pendingUndo.value.run()
  store.addAiMessage({ role: 'assistant', content: result, at: new Date().toISOString() })
  pendingUndo.value = null
  quickLinks.value = []
}

const quickPrompts = [
  "What's my plan for tomorrow?",
  'Find free time tomorrow',
  'Auto-schedule my tasks for tomorrow',
]

function toggleTheme() {
  store.updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
}

function handleToastAction(toast: InAppToast) {
  if (toast.actionType === 'water') {
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const cur = store.getMeal(iso)
    store.saveMeal(iso, { ...cur, waterGlasses: Math.min(12, cur.waterGlasses + 1) })
  } else if (toast.actionType === 'stretch') {
    void router.push('/workouts')
  }
  toasts.value = toasts.value.filter((x) => x.id !== toast.id)
}

const mobileTabs = [
  { label: 'Home', to: '/dashboard', icon: 'grid' },
  { label: 'Tasks', to: '/tasks', icon: 'check' },
  { label: 'Calendar', to: '/calendar', icon: 'calendar' },
  { label: 'AI', to: '/assistant', icon: 'spark' },
  { label: 'Water', to: '/meals', icon: 'cup' },
]
</script>

<template>
  <div class="min-h-screen bg-surface-50 flex" v-if="store.settings.onboarded && route.path !== '/' && route.path !== '/onboarding'">
    <!-- Sidebar (desktop) -->
    <aside
      class="hidden md:flex flex-col border-r border-surface-200 bg-white transition-all duration-200"
      :class="sidebarOpen ? 'w-60' : 'w-16'"
    >
      <div class="flex items-center gap-3 h-16 px-4 border-b border-surface-200 shrink-0">
        <div class="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center shrink-0">
          <svg class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <span v-if="sidebarOpen" class="font-semibold text-surface-900">Cove</span>
      </div>

      <nav class="flex-1 overflow-y-auto p-2 space-y-4">
        <div v-for="group in navGroups" :key="group.label">
          <p v-if="sidebarOpen" class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400">{{ group.label }}</p>
          <div class="space-y-0.5">
            <RouterLink
              v-for="item in group.items"
              :key="item.name"
              :to="item.to"
              class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-surface-600 hover:bg-surface-100 hover:text-surface-900 transition-colors"
              active-class="bg-primary-50 text-primary-700"
              :title="item.label"
            >
              <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" :d="icon(item.icon)" />
              </svg>
              <span v-if="sidebarOpen">{{ item.label }}</span>
            </RouterLink>
          </div>
        </div>
      </nav>

      <div class="p-2 border-t border-surface-200 space-y-0.5">
        <button
          v-if="canInstallPwa && !isInstalledPwa"
          type="button"
          class="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 transition-colors"
          title="Install Cove as an app"
          @click="promptInstallPwa"
        >
          <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span v-if="sidebarOpen">Install app</span>
        </button>
        <a
          v-if="!isInstalledPwa"
          href="/Cove-Setup.exe"
          download="Cove-Setup.exe"
          class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-surface-600 hover:bg-surface-100 hover:text-surface-900 transition-colors"
          title="Download Cove Windows setup (.exe)"
        >
          <svg class="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" />
          </svg>
          <span v-if="sidebarOpen">Download setup</span>
        </a>
        <button
          @click="sidebarOpen = !sidebarOpen"
          class="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-surface-400 hover:bg-surface-100 transition-colors"
          :title="sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'"
        >
          <svg class="w-5 h-5 shrink-0 transition-transform" :class="!sidebarOpen && 'rotate-180'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
          <span v-if="sidebarOpen">Collapse</span>
        </button>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex-1 flex flex-col min-w-0">
      <header class="h-16 border-b border-surface-200 bg-white flex items-center justify-between px-4 md:px-6 shrink-0 sticky top-0 z-30">
        <div class="flex items-center gap-3">
          <button class="md:hidden btn-ghost px-2" @click="mobileMenuOpen = true" aria-label="Open menu">
            <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 class="text-lg font-semibold text-surface-900">{{ pageTitle }}</h1>
        </div>
        <div class="flex items-center gap-2">
          <button
            class="btn-ghost px-2"
            :title="store.settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
            @click="toggleTheme"
          >
            <svg v-if="store.settings.theme === 'dark'" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m8.66-9H21M3 12h1m15.36 6.36l-.71-.71M6.34 6.34l-.71-.71m12.73 0l-.71.71M6.34 17.66l-.71.71M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <svg v-else class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
            </svg>
          </button>
          <button
            class="btn-ghost relative"
            title="Notifications"
            @click="notifOpen = !notifOpen"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" :d="icon('bell')" />
            </svg>
            <span v-if="store.unreadCount" class="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-red-500 text-white rounded-full flex items-center justify-center">
              {{ store.unreadCount > 9 ? '9+' : store.unreadCount }}
            </span>
          </button>
          <button class="btn-primary" @click="openAssistant">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <span class="hidden sm:inline">Ask AI</span>
          </button>
        </div>
      </header>

      <!-- Notification dropdown -->
      <Teleport to="body">
        <div v-if="notifOpen" class="fixed inset-0 z-40" @click="notifOpen = false" />
        <Transition name="fade">
          <div v-if="notifOpen" class="fixed top-16 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] card p-0 overflow-hidden">
            <div class="flex items-center justify-between px-4 py-3 border-b border-surface-200 bg-surface-50">
              <p class="font-medium text-sm text-surface-900">Notifications</p>
              <button v-if="store.unreadCount" class="text-xs text-primary-600 hover:underline" @click.stop="store.markAllNotificationsRead()">
                Mark all read
              </button>
            </div>
            <div class="max-h-80 overflow-y-auto divide-y divide-surface-100">
              <p v-if="!recentNotifications.length" class="px-4 py-8 text-center text-sm text-surface-400">You're all caught up.</p>
              <button
                v-for="n in recentNotifications"
                :key="n.id"
                class="w-full text-left px-4 py-3 hover:bg-surface-50 transition-colors flex gap-3"
                :class="!n.read && 'bg-primary-50/50'"
                @click.stop="store.markNotificationRead(n.id)"
              >
                <span class="w-2 h-2 mt-1.5 rounded-full shrink-0" :class="n.kind === 'missed' ? 'bg-amber-500' : n.read ? 'bg-surface-300' : 'bg-primary-500'" />
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-surface-900 truncate">{{ n.title }}</span>
                  <span class="block text-xs text-surface-500">{{ n.body }}</span>
                </span>
              </button>
            </div>
            <RouterLink to="/settings/notifications" class="block text-center py-2.5 text-sm text-primary-600 hover:bg-surface-50" @click="notifOpen = false">
              Notification settings
            </RouterLink>
          </div>
        </Transition>
      </Teleport>

      <main class="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto pb-24 md:pb-8">
        <RouterView />
      </main>
    </div>

    <!-- Mobile bottom navigation bar -->
    <nav class="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-surface-200 flex items-center justify-around px-1">
      <RouterLink
        v-for="tab in mobileTabs"
        :key="tab.to"
        :to="tab.to"
        class="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-surface-500 px-3 py-1.5 rounded-xl"
        active-class="text-primary-600 bg-primary-50"
      >
        <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" :d="icon(tab.icon)" />
        </svg>
        <span>{{ tab.label }}</span>
      </RouterLink>
    </nav>

    <!-- Mobile drawer -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="mobileMenuOpen" class="fixed inset-0 z-40 bg-surface-900/40 md:hidden" @click="mobileMenuOpen = false" />
      </Transition>
      <Transition name="slide">
        <aside v-if="mobileMenuOpen" class="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-xl md:hidden flex flex-col">
          <div class="flex items-center gap-3 h-16 px-4 border-b border-surface-200">
            <div class="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
              <svg class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span class="font-semibold text-surface-900">Cove</span>
          </div>
          <nav class="flex-1 overflow-y-auto p-2">
            <div v-for="group in navGroups" :key="group.label" class="mb-3">
              <p class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-surface-400">{{ group.label }}</p>
              <RouterLink
                v-for="item in group.items"
                :key="item.name"
                :to="item.to"
                class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-surface-600 hover:bg-surface-100 transition-colors"
                active-class="bg-primary-50 text-primary-700"
                @click="mobileMenuOpen = false"
              >
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                  <path stroke-linecap="round" stroke-linejoin="round" :d="icon(item.icon)" />
                </svg>
                {{ item.label }}
              </RouterLink>
            </div>
          </nav>
        </aside>
      </Transition>

      <!-- AI assistant drawer -->
      <Transition name="fade">
        <div v-if="assistantOpen" class="fixed inset-0 z-40 bg-surface-900/40" @click="assistantOpen = false" />
      </Transition>
      <Transition name="slide-right">
        <div v-if="assistantOpen" class="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-white shadow-xl flex flex-col">
          <div class="flex items-center justify-between h-16 px-4 border-b border-surface-200 shrink-0">
            <div>
              <p class="font-semibold text-surface-900">AI Planner</p>
              <p class="text-xs text-surface-400">Sets up daily plans &amp; reminders automatically</p>
            </div>
            <div class="flex items-center gap-1">
              <RouterLink to="/assistant" class="text-xs text-primary-600 hover:underline px-2" @click="assistantOpen = false">
                Full view
              </RouterLink>
              <button class="btn-ghost px-2" @click="assistantOpen = false" aria-label="Close assistant">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
          <div class="flex-1 overflow-y-auto p-4 space-y-3">
            <p v-if="!store.aiHistory.length" class="text-sm text-surface-400 text-center py-6">
              Tell me your tomorrow's plans in one message — e.g. "Tomorrow: 8am gym, 10am math study for 2 hours, 2pm dentist, 5pm buy groceries" — and I'll schedule them with notifications.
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
              <p class="text-sm text-surface-800 mb-3">Confirm this action to continue.</p>
              <div class="flex gap-2">
                <button class="btn-primary text-sm" @click="acceptConfirm">{{ pendingConfirm.label }}</button>
                <button class="btn-secondary text-sm" @click="pendingConfirm = null">Cancel</button>
              </div>
            </div>
            <div v-if="pendingUndo || quickLinks.length" class="flex flex-wrap gap-2 pt-1">
              <button v-if="pendingUndo" class="btn-secondary text-xs py-1.5 px-3" @click="runUndo">
                {{ pendingUndo.label }}
              </button>
              <RouterLink
                v-for="link in quickLinks"
                :key="link.to"
                :to="link.to"
                class="btn-ghost text-xs py-1.5 px-3 text-primary-600 bg-primary-50"
                @click="assistantOpen = false"
              >
                {{ link.label }} →
              </RouterLink>
            </div>
            <div ref="drawerBottom" />
          </div>
          <div class="px-3 pt-2 flex flex-wrap gap-1.5 border-t border-surface-100">
            <button
              v-for="p in quickPrompts"
              :key="p"
              type="button"
              class="text-[11px] rounded-full border border-surface-200 px-2.5 py-1 text-surface-600 hover:border-primary-400 hover:text-primary-600 transition-colors"
              @click="sendAssistant(p)"
            >
              {{ p }}
            </button>
          </div>
          <form class="p-3 flex gap-2 shrink-0" @submit.prevent="sendAssistant()">
            <input v-model="assistantInput" type="text" class="input" placeholder="Tell me tomorrow's plans…" />
            <button type="submit" class="btn-primary px-3">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>
        </div>
      </Transition>
    </Teleport>
  </div>

  <!-- Not onboarded or landing/onboarding routes -->
  <RouterView v-else />

  <!-- Live in-app reminder toast stack -->
  <Teleport to="body">
    <div v-if="toasts.length" class="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="card p-4 shadow-lg border-l-4 flex items-start gap-3"
        :class="t.kind === 'missed' ? 'border-l-amber-500' : 'border-l-primary-600'"
      >
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-surface-900">{{ t.title }}</p>
          <p v-if="t.body" class="text-xs text-surface-500 mt-0.5">{{ t.body }}</p>
          <button
            v-if="t.actionLabel"
            type="button"
            class="mt-2 text-xs font-semibold text-primary-600 hover:underline"
            @click="handleToastAction(t)"
          >
            {{ t.actionLabel }}
          </button>
        </div>
        <button
          class="text-surface-400 hover:text-surface-700 shrink-0"
          aria-label="Dismiss notification"
          @click="toasts = toasts.filter((x) => x.id !== t.id)"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.slide-enter-active, .slide-leave-active { transition: transform 0.25s ease; }
.slide-enter-from, .slide-leave-to { transform: translateX(-100%); }
.slide-right-enter-active, .slide-right-leave-active { transition: transform 0.25s ease; }
.slide-right-enter-from, .slide-right-leave-to { transform: translateX(100%); }
</style>
