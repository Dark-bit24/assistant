export type Priority = 'low' | 'medium' | 'high'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'
export type HabitFrequency = 'daily' | 'weekdays' | 'custom'

export interface Task {
  id: string
  title: string
  description: string
  priority: Priority
  category: string
  dueDate: string | null      // YYYY-MM-DD
  dueTime: string | null      // HH:MM
  completed: boolean
  completedAt: string | null
  recurrence: Recurrence
  reminderMinutes: number | null
  reminderFired: boolean
  fromQuickCapture: boolean
  createdAt: string
}

export interface CalendarEvent {
  id: string
  title: string
  description: string
  category: string
  date: string                // YYYY-MM-DD (first occurrence)
  startTime: string           // HH:MM
  endTime: string             // HH:MM
  location: string
  recurrence: Recurrence
  reminders: number[]         // minutes before start; backend/store enforces >= 1
  reminderFiredKeys: string[] // occurrence keys already delivered
  createdAt: string
}

export interface QuickItem {
  id: string
  text: string
  createdAt: string
}

export interface Habit {
  id: string
  name: string
  frequency: HabitFrequency
  weekdays: number[]          // 0=Sun..6=Sat when frequency != daily
  reminderTime: string | null
  createdAt: string
  archived: boolean
}

export interface WorkoutExercise {
  name: string
  sets: number
  reps: number
  durationSec: number         // per set, 0 = reps-based
  restSec: number
  mediaUrl?: string           // optional looping mp4/webm/gif in /exercises/
  cue?: string                // brief form coaching tip
}

export interface WorkoutPlan {
  id: string
  name: string
  exercises: WorkoutExercise[]
  createdAt: string
  autoProgress?: boolean
  level?: number
  sessionsCompleted?: number
  sessionsPerLevel?: number
  stepSec?: number
  maxDurationSec?: number
}

export interface WorkoutSession {
  id: string
  planId: string
  planName: string
  planSnapshot: WorkoutExercise[]   // frozen copy so later plan edits don't change history
  startedAt: string
  finishedAt: string | null
  totalSeconds: number
  exercisesCompleted: number
}

export interface StudySubject {
  id: string
  name: string
  color: string
  examDate: string | null     // YYYY-MM-DD
  weeklyTargetHours: number
}

export interface StudySession {
  id: string
  subjectId: string
  date: string
  durationMin: number
  topic: string
  type: 'study' | 'revision'
  createdAt: string
}

export interface Assignment {
  id: string
  subjectId: string
  title: string
  dueDate: string
  done: boolean
}

export interface DayMeal {
  breakfast: string
  lunch: string
  dinner: string
  snacks: string
  notes: string
  waterGlasses: number
}

export interface ClothingItem {
  id: string
  name: string
  category: 'shirts' | 'trousers' | 'shoes' | 'jackets' | 'accessories'
  color: string
  occasion: string
  description: string
  photo: string | null        // data URL stored locally
  createdAt: string
}

export interface Milestone {
  id: string
  title: string
  done: boolean
}

export interface Goal {
  id: string
  title: string
  description: string
  targetDate: string | null
  milestones: Milestone[]
  createdAt: string
}

export interface Note {
  id: string
  title: string
  content: string
  updatedAt: string
}

export interface SavedQuote {
  id: string
  text: string
  author: string
  savedAt: string
}

export interface Reflection {
  id: string
  date: string
  mood: string
  content: string
  createdAt: string
}

export interface CenterNotification {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
  kind: 'reminder' | 'missed' | 'system'
  sourceId: string | null
}

export interface AiMessage {
  role: 'user' | 'assistant'
  content: string
  at: string
}

export interface Settings {
  onboarded: boolean
  displayName: string
  timezone: string
  schedulePreference: string
  toneId: string
  soundsEnabled: boolean
  browserNotificationsEnabled: boolean
  defaultReminderMinutes: number
  theme: 'light' | 'dark'
  // Daily routine & wellness
  morningVerseTime: string          // HH:MM
  bedtimeTime: string               // HH:MM (triggers bedtime verse + stretching reminder)
  stretchingReminderEnabled: boolean
  waterIntervalMinutes: number      // 0 = disabled, e.g. 90 or 120
  mealTimes: string[]               // HH:MM[] gentle eat reminders so you don't starve
  dailyVersesEnabled: boolean
  dailyQuotesEnabled: boolean
  // Non-repeating daily rotation tracking
  dailyDate: string                 // YYYY-MM-DD of current selection
  todayMorningVerseId: string
  todayBedtimeVerseId: string
  todayQuoteId: string
  shownMorningVerseIds: string[]
  shownBedtimeVerseIds: string[]
  shownQuoteIds: string[]
  // Live Gemini daily overrides (never repeat across days)
  customMorningVerse: { reference: string; text: string } | null
  customBedtimeVerse: { reference: string; text: string } | null
  customQuote: { text: string; author: string } | null
  seenVerseRefs: string[]
  seenQuoteTexts: string[]
}
