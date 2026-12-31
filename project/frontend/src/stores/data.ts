import { defineStore } from 'pinia'
import { idbGet, idbSet, idbClear } from '../services/storage'
import { notificationService } from '../services/notifications'
import { bedtimeVerses, getVerseById, morningVerses } from '../constants/verses'
import { dailyQuotes, getQuoteById } from '../constants/quotes'
import {
  callGeminiAi,
  checkBackendHealth,
  fetchMe,
  getAuthToken,
  googleLoginAccount,
  loginAccount,
  pullRemoteSnapshot,
  pushRemoteSnapshot,
  registerAccount,
  setAuthToken,
  syncNotificationPrefs,
  syncOnboarding,
  syncProfile,
  type ApiUser,
} from '../services/api'
import type {
  AiMessage, Assignment, CalendarEvent, CenterNotification, ClothingItem, DayMeal,
  Goal, Habit, Note, QuickItem, SavedQuote, Settings, StudySession, StudySubject,
  Task, WorkoutPlan, WorkoutSession,
} from '../types'
import type { Reflection } from '../types'

interface DataState {
  settings: Settings
  tasks: Task[]
  quickItems: QuickItem[]
  events: CalendarEvent[]
  habits: Habit[]
  habitLogs: Record<string, string[]> // habitId -> ISO dates completed
  workoutPlans: WorkoutPlan[]
  workoutSessions: WorkoutSession[]
  subjects: StudySubject[]
  studySessions: StudySession[]
  assignments: Assignment[]
  meals: Record<string, DayMeal>      // ISO date -> meals
  clothing: ClothingItem[]
  goals: Goal[]
  notes: Note[]
  quotes: SavedQuote[]
  reflections: Reflection[]
  notifications: CenterNotification[]
  aiHistory: AiMessage[]
  loaded: boolean
  backendOnline: boolean
  authUser: ApiUser | null
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  lastSyncedAt: string | null
}

const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  displayName: '',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  schedulePreference: '',
  toneId: 'gentle-bell',
  soundsEnabled: true,
  browserNotificationsEnabled: false,
  defaultReminderMinutes: 10,
  theme: 'light',
  morningVerseTime: '07:00',
  bedtimeTime: '22:00',
  stretchingReminderEnabled: true,
  waterIntervalMinutes: 120,
  mealTimes: ['08:00', '13:00', '19:00'],
  dailyVersesEnabled: true,
  dailyQuotesEnabled: true,
  dailyDate: '',
  todayMorningVerseId: '',
  todayBedtimeVerseId: '',
  todayQuoteId: '',
  shownMorningVerseIds: [],
  shownBedtimeVerseIds: [],
  shownQuoteIds: [],
  customMorningVerse: null,
  customBedtimeVerse: null,
  customQuote: null,
  seenVerseRefs: [],
  seenQuoteTexts: [],
}

function initialState(): DataState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    tasks: [],
    quickItems: [],
    events: [],
    habits: [],
    habitLogs: {},
    workoutPlans: [],
    workoutSessions: [],
    subjects: [],
    studySessions: [],
    assignments: [],
    meals: {},
    clothing: [],
    goals: [],
    notes: [],
    quotes: [],
    reflections: [],
    notifications: [],
    aiHistory: [],
    loaded: false,
    backendOnline: false,
    authUser: null,
    syncStatus: 'idle',
    lastSyncedAt: null,
  }
}

let syncTimer: number | null = null

export const useDataStore = defineStore('data', {
  state: (): DataState => initialState(),
  getters: {
    pendingTasks: (s) => s.tasks.filter((t) => !t.completed).sort((a, b) => {
      if (!a.dueDate) return 1
      if (!b.dueDate) return -1
      return a.dueDate.localeCompare(b.dueDate)
    }),
    completedTasks: (s) => s.tasks.filter((t) => t.completed),
    todaysTasks: (s) => s.tasks.filter((t) => !t.completed && t.dueDate === isoToday()),
    upcomingEvents: (s) => s.events.filter((e) => e.date >= isoToday()).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)),
    unreadCount: (s) => s.notifications.filter((n) => !n.read).length,
    activeGoals: (s) => s.goals.filter((g) => g.milestones.some((m) => !m.done) || !g.milestones.length),
    todayMorningVerse: (s) =>
      s.settings.customMorningVerse
        ? { id: 'live-m', reference: s.settings.customMorningVerse.reference, text: s.settings.customMorningVerse.text, slot: 'morning' as const }
        : getVerseById(s.settings.todayMorningVerseId) ?? morningVerses[0],
    todayBedtimeVerse: (s) =>
      s.settings.customBedtimeVerse
        ? { id: 'live-b', reference: s.settings.customBedtimeVerse.reference, text: s.settings.customBedtimeVerse.text, slot: 'bedtime' as const }
        : getVerseById(s.settings.todayBedtimeVerseId) ?? bedtimeVerses[0],
    todayQuote: (s) =>
      s.settings.customQuote
        ? { id: 'live-q', text: s.settings.customQuote.text, author: s.settings.customQuote.author }
        : getQuoteById(s.settings.todayQuoteId) ?? dailyQuotes[0],
  },
  actions: {
    async load() {
      if (this.loaded) return
      const raw = await idbGet<Partial<DataState>>('state')
      if (raw) {
        const base = initialState()
        // Merge: keep defaults for any keys missing in older saved states.
        this.$patch({ ...base, ...raw, settings: { ...base.settings, ...(raw.settings ?? {}) }, loaded: false })
      }
      this.loaded = true
      this.ensureBedtimeStretchPlan()
      this.ensureDailyInspiration()
      this.applyTheme()
      this.applyNotificationConfig()
      void this.initBackendSync()
    },
    applyTheme() {
      if (typeof document === 'undefined') return
      document.documentElement.classList.toggle('dark', this.settings.theme === 'dark')
    },
    ensureBedtimeStretchPlan() {
      let changed = false

      if (!this.workoutPlans.some((p) => p.name.toLowerCase().includes('strength foundations'))) {
        this.workoutPlans.push({
          id: crypto.randomUUID(),
          name: 'Strength Foundations (Progressive)',
          autoProgress: true,
          level: 1,
          sessionsCompleted: 0,
          sessionsPerLevel: 2,
          stepSec: 5,
          maxDurationSec: 90,
          exercises: [
            {
              name: 'Push-ups',
              sets: 3,
              reps: 8,
              durationSec: 30,
              restSec: 45,
              cue: 'Keep your body in a straight line, elbows around 45 degrees, chest near the floor.',
            },
            {
              name: 'Pull-ups',
              sets: 3,
              reps: 4,
              durationSec: 25,
              restSec: 60,
              cue: 'Pull shoulders down and back, bring chin over the bar, lower slowly with control.',
            },
            {
              name: 'Squats',
              sets: 3,
              reps: 12,
              durationSec: 35,
              restSec: 40,
              cue: 'Feet shoulder-width apart, chest upright, hips back and down, push through heels.',
            },
            {
              name: 'Dead Hang',
              sets: 3,
              reps: 0,
              durationSec: 20,
              restSec: 60,
              cue: 'Grip firm, relax your neck and let your spine decompress while breathing steadily.',
            },
          ],
          createdAt: new Date().toISOString(),
        })
        changed = true
      }

      if (!this.workoutPlans.some((p) => p.name.toLowerCase() === 'full-body & bedtime stretching')) {
        this.workoutPlans.push({
          id: crypto.randomUUID(),
          name: 'Full-Body & Bedtime Stretching',
          autoProgress: true,
          level: 1,
          sessionsCompleted: 0,
          sessionsPerLevel: 2,
          stepSec: 5,
          maxDurationSec: 90,
          exercises: [
            {
              name: 'Cobra Stretch',
              sets: 2,
              reps: 0,
              durationSec: 30,
              restSec: 15,
              cue: 'Lie face down, press palms under shoulders, lift chest gently while hips stay grounded.',
            },
            {
              name: 'Cat-Cow Spine Stretch',
              sets: 2,
              reps: 0,
              durationSec: 40,
              restSec: 15,
              cue: 'Alternate slowly between arching and rounding your back with each breath.',
            },
            {
              name: 'Neck & Shoulder Rolls',
              sets: 2,
              reps: 0,
              durationSec: 30,
              restSec: 10,
              cue: 'Move slowly in wide, tension-free circles; reverse direction halfway.',
            },
            {
              name: 'Seated Forward Fold',
              sets: 2,
              reps: 0,
              durationSec: 40,
              restSec: 15,
              cue: 'Hinge at the hips with a long spine and breathe into your hamstrings.',
            },
            {
              name: 'Hip Flexor Stretch',
              sets: 2,
              reps: 0,
              durationSec: 35,
              restSec: 15,
              cue: 'Kneeling lunge, gently tuck your pelvis and shift forward; switch sides each set.',
            },
            {
              name: 'World’s Greatest Stretch',
              sets: 2,
              reps: 0,
              durationSec: 40,
              restSec: 15,
              cue: 'Deep lunge, lower inside elbow near ankle, then rotate arm toward the ceiling.',
            },
            {
              name: 'Child’s Pose & Deep Breathing',
              sets: 1,
              reps: 0,
              durationSec: 60,
              restSec: 0,
              cue: 'Sit hips back on heels, arms extended forward, slow nasal inhales and long exhales.',
            },
          ],
          createdAt: new Date().toISOString(),
        })
        changed = true
      }

      if (changed) this.persist()
    },
    async refreshDailyInspirationFromGemini(force = false): Promise<boolean> {
      const today = isoToday()
      if (!force && this.settings.dailyDate === today && this.settings.customMorningVerse && this.settings.customQuote) {
        return true
      }
      try {
        const res = await callGeminiAi<{
          morningVerse?: { reference: string; text: string }
          bedtimeVerse?: { reference: string; text: string }
          quote?: { text: string; author: string }
        }>({
          task: 'daily_inspiration',
          prompt: 'Provide fresh, unseen Bible verses for morning and bedtime, and one remarkable quote on walking with God, discipline, silence, purity, calm composure, and staying unprovoked.',
          context: {
            today,
            excludeReferences: (this.settings.seenVerseRefs ?? []).slice(-60),
            excludeQuotes: (this.settings.seenQuoteTexts ?? []).slice(-60),
          },
          max_output_tokens: 450,
        })
        if (res.morningVerse?.reference && res.bedtimeVerse?.reference && res.quote?.text) {
          this.settings = {
            ...this.settings,
            dailyDate: today,
            customMorningVerse: res.morningVerse,
            customBedtimeVerse: res.bedtimeVerse,
            customQuote: res.quote,
            seenVerseRefs: [
              ...(this.settings.seenVerseRefs ?? []),
              res.morningVerse.reference,
              res.bedtimeVerse.reference,
            ],
            seenQuoteTexts: [...(this.settings.seenQuoteTexts ?? []), res.quote.text],
          }
          this.persist()
          return true
        }
      } catch {
        // Offline or quota hit — local non-repeating pool remains active.
      }
      return false
    },
    async loginWithGoogle(credential: string) {
      const res = await googleLoginAccount(credential)
      this.authUser = res.user
      this.backendOnline = true
      const remote = await pullRemoteSnapshot()
      if (remote.data && (!this.settings.onboarded || (!this.tasks.length && !this.events.length))) {
        this.importSnapshot(remote.data as Partial<DataState>)
      } else {
        await this.pushToBackend()
      }
      this.syncStatus = 'synced'
      this.lastSyncedAt = new Date().toISOString()
    },
    /** Picks a new unseen morning verse, bedtime verse, and remarkable quote once per calendar day (no repeats). */
    ensureDailyInspiration() {
      const today = isoToday()
      if (
        this.settings.dailyDate === today &&
        this.settings.todayMorningVerseId &&
        this.settings.todayBedtimeVerseId &&
        this.settings.todayQuoteId
      ) {
        return
      }
      const pickNext = <T extends { id: string }>(pool: T[], shown: string[], currentId: string): { id: string; shown: string[] } => {
        const unseen = pool.filter((item) => !shown.includes(item.id))
        const candidates = unseen.length ? unseen : pool.filter((item) => item.id !== currentId)
        const list = candidates.length ? candidates : pool
        const picked = list[Math.floor(Math.random() * list.length)]
        const nextShown = unseen.length ? [...shown, picked.id] : [picked.id]
        return { id: picked.id, shown: nextShown }
      }
      const m = pickNext(morningVerses, this.settings.shownMorningVerseIds ?? [], this.settings.todayMorningVerseId)
      const b = pickNext(bedtimeVerses, this.settings.shownBedtimeVerseIds ?? [], this.settings.todayBedtimeVerseId)
      const q = pickNext(dailyQuotes, this.settings.shownQuoteIds ?? [], this.settings.todayQuoteId)
      this.settings = {
        ...this.settings,
        dailyDate: today,
        todayMorningVerseId: m.id,
        shownMorningVerseIds: m.shown,
        todayBedtimeVerseId: b.id,
        shownBedtimeVerseIds: b.shown,
        todayQuoteId: q.id,
        shownQuoteIds: q.shown,
      }
      this.persist()
    },
    snapshotPayload(): Record<string, unknown> {
      const { loaded, backendOnline, authUser, syncStatus, lastSyncedAt, ...rest } = this.$state
      return JSON.parse(JSON.stringify(rest)) as Record<string, unknown>
    },
    persist() {
      void idbSet('state', this.snapshotPayload())
      if (this.authUser && this.backendOnline) {
        if (syncTimer !== null) window.clearTimeout(syncTimer)
        syncTimer = window.setTimeout(() => {
          void this.pushToBackend()
        }, 800)
      }
    },
    importSnapshot(raw: Partial<DataState>) {
      const base = initialState()
      this.$patch({
        ...base,
        ...raw,
        settings: { ...base.settings, ...(raw.settings ?? {}) },
        loaded: true,
        backendOnline: this.backendOnline,
        authUser: this.authUser,
        syncStatus: this.syncStatus,
        lastSyncedAt: this.lastSyncedAt,
      })
      this.applyNotificationConfig()
      this.persist()
    },
    async initBackendSync() {
      const online = await checkBackendHealth()
      this.backendOnline = online
      if (!online) {
        this.syncStatus = 'offline'
        return
      }
      if (!getAuthToken()) {
        this.syncStatus = 'idle'
        return
      }
      try {
        const user = await fetchMe()
        this.authUser = user
        const remote = await pullRemoteSnapshot()
        if (remote.data && !this.settings.onboarded && !this.tasks.length && !this.events.length) {
          this.importSnapshot(remote.data as Partial<DataState>)
        }
        this.syncStatus = 'synced'
        this.lastSyncedAt = remote.updatedAt ?? new Date().toISOString()
      } catch {
        setAuthToken(null)
        this.authUser = null
        this.syncStatus = 'idle'
      }
    },
    async registerWithBackend(email: string, password: string, displayName: string) {
      const res = await registerAccount(email, password, displayName)
      this.authUser = res.user
      this.backendOnline = true
      if (this.settings.onboarded) {
        await syncOnboarding({
          displayName: this.settings.displayName || displayName,
          timezone: this.settings.timezone,
          schedulePreference: this.settings.schedulePreference,
          toneId: this.settings.toneId,
          soundsEnabled: this.settings.soundsEnabled,
          browserNotificationsEnabled: this.settings.browserNotificationsEnabled,
          defaultReminderMinutes: this.settings.defaultReminderMinutes,
        }).catch(() => undefined)
      }
      await this.pushToBackend()
    },
    async loginWithBackend(email: string, password: string) {
      const res = await loginAccount(email, password)
      this.authUser = res.user
      this.backendOnline = true
      const remote = await pullRemoteSnapshot()
      if (remote.data && (!this.settings.onboarded || (!this.tasks.length && !this.events.length))) {
        this.importSnapshot(remote.data as Partial<DataState>)
      } else {
        await this.pushToBackend()
      }
      this.syncStatus = 'synced'
      this.lastSyncedAt = new Date().toISOString()
    },
    logoutBackend() {
      setAuthToken(null)
      this.authUser = null
      this.syncStatus = 'idle'
    },
    async pushToBackend() {
      if (!this.authUser) return
      this.syncStatus = 'syncing'
      try {
        const res = await pushRemoteSnapshot(this.snapshotPayload())
        this.syncStatus = 'synced'
        this.lastSyncedAt = res.updatedAt
        this.backendOnline = true
      } catch {
        this.syncStatus = 'error'
      }
    },
    applyNotificationConfig() {
      notificationService.configure({
        toneId: this.settings.toneId,
        soundsEnabled: this.settings.soundsEnabled,
      })
    },

    // ---------- settings ----------
    updateSettings(patch: Partial<Settings>) {
      this.settings = { ...this.settings, ...patch }
      this.applyTheme()
      this.applyNotificationConfig()
      this.persist()
      if (this.authUser && this.backendOnline) {
        if (patch.displayName !== undefined || patch.timezone !== undefined || patch.schedulePreference !== undefined) {
          void syncProfile({
            displayName: this.settings.displayName,
            timezone: this.settings.timezone,
            schedulePreference: this.settings.schedulePreference,
          }).catch(() => undefined)
        }
        if (
          patch.toneId !== undefined ||
          patch.soundsEnabled !== undefined ||
          patch.browserNotificationsEnabled !== undefined ||
          patch.defaultReminderMinutes !== undefined
        ) {
          void syncNotificationPrefs({
            selectedToneId: this.settings.toneId,
            soundsEnabled: this.settings.soundsEnabled,
            browserNotificationsEnabled: this.settings.browserNotificationsEnabled,
            defaultReminderMinutes: this.settings.defaultReminderMinutes,
          }).catch(() => undefined)
        }
      }
    },
    completeOnboarding(payload: {
      displayName: string; timezone: string; schedulePreference: string;
      toneId: string; soundsEnabled: boolean; browserNotificationsEnabled: boolean;
      defaultReminderMinutes: number;
    }) {
      this.updateSettings({ ...payload, onboarded: true })
      if (this.authUser && this.backendOnline) {
        void syncOnboarding(payload).catch(() => undefined)
      }
      this.addNotification({
        title: 'Welcome to Cove',
        body: 'Your personal assistant is ready. Tell the AI your plans or add a task to get started.',
        kind: 'system',
      })
    },
    resetAll() {
      void idbClear()
      const fresh = initialState()
      fresh.backendOnline = this.backendOnline
      fresh.authUser = this.authUser
      this.$patch(fresh)
    },

    // ---------- tasks ----------
    addTask(partial: Partial<Task> & { title: string }) {
      const task: Task = {
        id: crypto.randomUUID(),
        description: '',
        priority: 'medium',
        category: 'general',
        dueDate: null,
        dueTime: null,
        completed: false,
        completedAt: null,
        recurrence: 'none',
        reminderMinutes: null,
        reminderFired: false,
        fromQuickCapture: false,
        createdAt: new Date().toISOString(),
        ...partial,
      }
      this.tasks.push(task)
      this.persist()
      return task
    },
    updateTask(id: string, patch: Partial<Task>) {
      const t = this.tasks.find((x) => x.id === id)
      if (!t) return
      Object.assign(t, patch)
      this.persist()
    },
    toggleTask(id: string) {
      const t = this.tasks.find((x) => x.id === id)
      if (!t) return
      if (!t.completed && t.recurrence !== 'none' && t.dueDate) {
        // Recurring: mark done and roll the due date to the next occurrence.
        const next = nextOccurrence(t.dueDate, t.recurrence)
        t.dueDate = next
        t.reminderFired = false
        this.persist()
        return
      }
      t.completed = !t.completed
      t.completedAt = t.completed ? new Date().toISOString() : null
      this.persist()
    },
    deleteTask(id: string) {
      this.tasks = this.tasks.filter((t) => t.id !== id)
      this.persist()
    },

    // ---------- quick capture ----------
    addQuickItem(text: string) {
      this.quickItems.unshift({ id: crypto.randomUUID(), text, createdAt: new Date().toISOString() })
      this.persist()
    },
    deleteQuickItem(id: string) {
      this.quickItems = this.quickItems.filter((q) => q.id !== id)
      this.persist()
    },

    // ---------- events ----------
    addEvent(partial: Partial<CalendarEvent> & { title: string; date: string; startTime: string; endTime: string }) {
      const ev: CalendarEvent = {
        id: crypto.randomUUID(),
        description: '',
        category: 'general',
        location: '',
        recurrence: 'none',
        reminders: [],
        reminderFiredKeys: [],
        createdAt: new Date().toISOString(),
        ...partial,
      }
      // Rule: every event gets at least one reminder. Default = event start,
      // or the user's configured default offset when set.
      if (!ev.reminders.length) {
        const def = this.settings.defaultReminderMinutes
        ev.reminders = [def > 0 ? def : 0]
      }
      this.events.push(ev)
      this.persist()
      return ev
    },
    updateEvent(id: string, patch: Partial<CalendarEvent>) {
      const ev = this.events.find((x) => x.id === id)
      if (!ev) return
      Object.assign(ev, patch)
      if (!ev.reminders.length) {
        const def = this.settings.defaultReminderMinutes
        ev.reminders = [def > 0 ? def : 0]
      }
      this.persist()
    },
    deleteEvent(id: string) {
      this.events = this.events.filter((e) => e.id !== id)
      this.persist()
    },
    markEventReminderFired(evId: string, key: string) {
      const ev = this.events.find((e) => e.id === evId)
      if (!ev) return
      if (!ev.reminderFiredKeys.includes(key)) {
        ev.reminderFiredKeys.push(key)
        this.persist()
      }
    },

    // ---------- habits ----------
    addHabit(partial: Partial<Habit> & { name: string }) {
      const habit: Habit = {
        id: crypto.randomUUID(),
        frequency: 'daily',
        weekdays: [],
        reminderTime: null,
        createdAt: new Date().toISOString(),
        archived: false,
        ...partial,
      }
      this.habits.push(habit)
      this.persist()
      return habit
    },
    toggleHabitToday(habitId: string, iso: string) {
      const log = this.habitLogs[habitId] ?? []
      const idx = log.indexOf(iso)
      if (idx >= 0) log.splice(idx, 1)
      else log.push(iso)
      this.habitLogs[habitId] = log
      this.persist()
    },
    deleteHabit(id: string) {
      delete this.habitLogs[id]
      this.habits = this.habits.filter((h) => h.id !== id)
      this.persist()
    },

    // ---------- workouts ----------
    addWorkoutPlan(partial: Partial<WorkoutPlan> & { name: string }) {
      const plan: WorkoutPlan = {
        id: crypto.randomUUID(),
        exercises: [],
        createdAt: new Date().toISOString(),
        ...partial,
      }
      this.workoutPlans.push(plan)
      this.persist()
      return plan
    },
    updateWorkoutPlan(id: string, patch: Partial<WorkoutPlan>) {
      const p = this.workoutPlans.find((x) => x.id === id)
      if (!p) return
      Object.assign(p, patch)
      this.persist()
    },
    deleteWorkoutPlan(id: string) {
      this.workoutPlans = this.workoutPlans.filter((p) => p.id !== id)
      this.persist()
    },
    addWorkoutSession(s: WorkoutSession) {
      this.workoutSessions.push(s)
      this.persist()
    },

    // ---------- study ----------
    addSubject(partial: Partial<StudySubject> & { name: string }) {
      const colors = ['#0c90ea', '#10b98b', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']
      const subject: StudySubject = {
        id: crypto.randomUUID(),
        color: colors[this.subjects.length % colors.length],
        examDate: null,
        weeklyTargetHours: 5,
        ...partial,
      }
      this.subjects.push(subject)
      this.persist()
      return subject
    },
    updateSubject(id: string, patch: Partial<StudySubject>) {
      const s = this.subjects.find((x) => x.id === id)
      if (!s) return
      Object.assign(s, patch)
      this.persist()
    },
    deleteSubject(id: string) {
      this.subjects = this.subjects.filter((s) => s.id !== id)
      this.studySessions = this.studySessions.filter((s) => s.subjectId !== id)
      this.assignments = this.assignments.filter((a) => a.subjectId !== id)
      this.persist()
    },
    addStudySession(partial: Partial<StudySession> & { subjectId: string; date: string; durationMin: number }) {
      const session: StudySession = {
        id: crypto.randomUUID(),
        topic: '',
        type: 'study',
        createdAt: new Date().toISOString(),
        ...partial,
      }
      this.studySessions.push(session)
      this.persist()
      return session
    },
    deleteStudySession(id: string) {
      this.studySessions = this.studySessions.filter((s) => s.id !== id)
      this.persist()
    },
    addAssignment(partial: Partial<Assignment> & { subjectId: string; title: string; dueDate: string }) {
      this.assignments.push({ id: crypto.randomUUID(), done: false, ...partial })
      this.persist()
    },
    toggleAssignment(id: string) {
      const a = this.assignments.find((x) => x.id === id)
      if (!a) return
      a.done = !a.done
      this.persist()
    },
    deleteAssignment(id: string) {
      this.assignments = this.assignments.filter((a) => a.id !== id)
      this.persist()
    },

    // ---------- meals ----------
    getMeal(iso: string): DayMeal {
      return this.meals[iso] ?? { breakfast: '', lunch: '', dinner: '', snacks: '', notes: '', waterGlasses: 0 }
    },
    saveMeal(iso: string, meal: DayMeal) {
      this.meals[iso] = meal
      this.persist()
    },

    // ---------- wardrobe ----------
    addClothing(partial: Partial<ClothingItem> & { name: string; category: ClothingItem['category'] }) {
      this.clothing.push({
        id: crypto.randomUUID(),
        color: '',
        occasion: '',
        description: '',
        photo: null,
        createdAt: new Date().toISOString(),
        ...partial,
      })
      this.persist()
    },
    deleteClothing(id: string) {
      this.clothing = this.clothing.filter((c) => c.id !== id)
      this.persist()
    },

    // ---------- goals / notes / quotes / reflections ----------
    addGoal(partial: Partial<Goal> & { title: string }) {
      const goal: Goal = {
        id: crypto.randomUUID(),
        description: '',
        targetDate: null,
        milestones: [],
        createdAt: new Date().toISOString(),
        ...partial,
      }
      this.goals.push(goal)
      this.persist()
      return goal
    },
    updateGoal(id: string, patch: Partial<Goal>) {
      const g = this.goals.find((x) => x.id === id)
      if (!g) return
      Object.assign(g, patch)
      this.persist()
    },
    deleteGoal(id: string) {
      this.goals = this.goals.filter((g) => g.id !== id)
      this.persist()
    },
    addNote(partial: Partial<Note> & { title: string }) {
      const note: Note = {
        id: crypto.randomUUID(),
        content: '',
        updatedAt: new Date().toISOString(),
        ...partial,
      }
      this.notes.unshift(note)
      this.persist()
      return note
    },
    updateNote(id: string, patch: Partial<Note>) {
      const n = this.notes.find((x) => x.id === id)
      if (!n) return
      Object.assign(n, patch, { updatedAt: new Date().toISOString() })
      this.persist()
    },
    deleteNote(id: string) {
      this.notes = this.notes.filter((n) => n.id !== id)
      this.persist()
    },
    addQuote(text: string, author: string) {
      this.quotes.unshift({ id: crypto.randomUUID(), text, author, savedAt: new Date().toISOString() })
      this.persist()
    },
    deleteQuote(id: string) {
      this.quotes = this.quotes.filter((q) => q.id !== id)
      this.persist()
    },
    addReflection(mood: string, content: string) {
      const reflection: Reflection = {
        id: crypto.randomUUID(),
        date: isoToday(),
        mood,
        content,
        createdAt: new Date().toISOString(),
      }
      this.reflections.unshift(reflection)
      this.persist()
      return reflection
    },
    deleteReflection(id: string) {
      this.reflections = this.reflections.filter((r) => r.id !== id)
      this.persist()
    },

    // ---------- notifications ----------
    addNotification(partial: { title: string; body: string; kind: CenterNotification['kind']; sourceId?: string | null }) {
      this.notifications.unshift({
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        read: false,
        sourceId: null,
        ...partial,
      })
      // Keep history bounded.
      if (this.notifications.length > 100) this.notifications.length = 100
      this.persist()
    },
    markNotificationRead(id: string) {
      const n = this.notifications.find((x) => x.id === id)
      if (n) { n.read = true; this.persist() }
    },
    markAllNotificationsRead() {
      this.notifications.forEach((n) => { n.read = true })
      this.persist()
    },
    clearNotifications() {
      this.notifications = []
      this.persist()
    },

    // ---------- AI ----------
    addAiMessage(m: AiMessage) {
      this.aiHistory.push(m)
      if (this.aiHistory.length > 100) this.aiHistory.splice(0, this.aiHistory.length - 100)
      this.persist()
    },
    clearAiHistory() {
      this.aiHistory = []
      this.persist()
    },
  },
})

function isoToday(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function nextOccurrence(iso: string, rec: string): string {
  const d = new Date(iso + 'T00:00:00')
  switch (rec) {
    case 'daily': d.setDate(d.getDate() + 1); break
    case 'weekly': d.setDate(d.getDate() + 7); break
    case 'monthly': d.setMonth(d.getMonth() + 1); break
  }
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
