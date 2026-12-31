import { useDataStore } from '../stores/data'
import { callGeminiAi } from './api'
import { handleAssistantInput, type AssistantReply } from './assistant'
import { checkRemindersNow } from './reminders'
import { addDaysISO, prettyDate, prettyTime, todayISO } from '../utils/datetime'
import type { Priority, WorkoutExercise } from '../types'

/**
 * Hybrid AI Router for LifeOS.
 * - Uses the free local rule engine first for simple/predictable commands (0 tokens).
 * - Uses Gemini (via backend /api/v1/ai/generate) only for complex reasoning,
 *   messy brain dumps, study plans, wardrobe outfits, workouts, inbox triage,
 *   and weekly coaching — sending only compact, relevant context slices.
 */

export async function handleHybridAssistant(input: string): Promise<AssistantReply> {
  const text = input.trim()
  const lower = text.toLowerCase()

  // ---- Tier 2 explicit feature triggers (token-efficient) ----
  if (/\b(workout plan|create (?:a )?workout|generate (?:a )?workout|leg workout|arm workout|bodyweight workout)\b/.test(lower)) {
    return runWorkoutGenerator(text)
  }
  if (/\b(study plan|exam plan|revision plan|build my study)\b/.test(lower)) {
    return runStudyPlanGenerator(text)
  }
  if (/\b(triage|organize (?:my )?quick(?:\s+capture)?|sort (?:my )?inbox)\b/.test(lower)) {
    return runQuickCaptureTriage()
  }
  if (/\b(coach|coaching|weekly summary|weekly review|reflection summary|how am i doing)\b/.test(lower)) {
    return runWeeklyCoaching()
  }

  // ---- Tier 1: Local engine for simple/structured commands (0 tokens) ----
  const isMessyBrainDump = text.length > 90 && !/^(what|show|list|help|find|auto)/.test(lower)
  if (!isMessyBrainDump) {
    const localReply = handleAssistantInput(text)
    if (!localReply.reply.startsWith('Here is what I can set up and manage')) {
      return localReply
    }
  }

  // ---- Tier 2 fallback: Gemini brain-dump -> structured daily plan ----
  return runBrainDumpPlanner(text)
}

async function runBrainDumpPlanner(prompt: string): Promise<AssistantReply> {
  const store = useDataStore()
  const today = todayISO()
  const tomorrow = addDaysISO(today, 1)
  const defRem = store.settings.defaultReminderMinutes > 0 ? store.settings.defaultReminderMinutes : 10

  const context = {
    today,
    tomorrow,
    schedulePreference: store.settings.schedulePreference || 'standard',
    defaultReminderMinutes: defRem,
    existingEvents: store.events
      .filter((e) => e.date >= today && e.date <= tomorrow)
      .map((e) => ({ title: e.title, date: e.date, startTime: e.startTime, endTime: e.endTime })),
  }

  try {
    const res = await callGeminiAi<{
      summary?: string
      events?: {
        title: string
        date: string
        startTime: string
        endTime: string
        location?: string
        category?: string
        reminderMinutes?: number
      }[]
      tasks?: {
        title: string
        dueDate: string
        dueTime?: string | null
        priority?: Priority
        category?: string
        reminderMinutes?: number
      }[]
    }>({ task: 'brain_dump', prompt, context, max_output_tokens: 700 })

    const createdEvents: string[] = []
    const createdTasks: string[] = []

    for (const ev of res.events ?? []) {
      const created = store.addEvent({
        title: ev.title,
        date: ev.date || tomorrow,
        startTime: ev.startTime || '09:00',
        endTime: ev.endTime || '10:00',
        location: ev.location ?? '',
        category: ev.category ?? 'general',
        reminders: [ev.reminderMinutes ?? defRem],
      })
      createdEvents.push(created.id)
    }

    for (const t of res.tasks ?? []) {
      const created = store.addTask({
        title: t.title,
        dueDate: t.dueDate || tomorrow,
        dueTime: t.dueTime ?? null,
        priority: t.priority ?? 'medium',
        category: t.category ?? 'general',
        reminderMinutes: t.reminderMinutes ?? defRem,
      })
      createdTasks.push(created.id)
    }

    if (createdEvents.length || createdTasks.length) {
      checkRemindersNow()
      const total = createdEvents.length + createdTasks.length
      const lines = [res.summary || `Gemini scheduled ${total} items with reminders:`]
      for (const ev of res.events ?? []) {
        lines.push(`• Event: ${ev.title} — ${prettyDate(ev.date || tomorrow)}, ${prettyTime(ev.startTime)}–${prettyTime(ev.endTime)}`)
      }
      for (const t of res.tasks ?? []) {
        lines.push(`• Task: ${t.title} — ${prettyDate(t.dueDate || tomorrow)}${t.dueTime ? ` at ${prettyTime(t.dueTime)}` : ''}`)
      }
      return {
        reply: lines.join('\n'),
        links: [
          ...(createdEvents.length ? [{ label: 'Calendar', to: '/calendar' }] : []),
          ...(createdTasks.length ? [{ label: 'Tasks', to: '/tasks' }] : []),
        ],
        undo: {
          label: `Undo (${total})`,
          run: () => {
            for (const id of createdEvents) store.deleteEvent(id)
            for (const id of createdTasks) store.deleteTask(id)
            return `Removed ${total} Gemini-scheduled item(s).`
          },
        },
      }
    }
    return { reply: res.summary || 'I understood your note, but no new tasks or events were added.' }
  } catch (err) {
    // Graceful fallback to local engine if backend is offline or quota exceeded.
    const local = handleAssistantInput(prompt)
    if (!local.reply.startsWith('Here is what I can set up and manage')) {
      return local
    }
    return { reply: formatAiError(err) }
  }
}

export async function runStudyPlanGenerator(prompt = 'Build my study plan for this week'): Promise<AssistantReply> {
  const store = useDataStore()
  if (!store.subjects.length) {
    return {
      reply: 'Add at least one subject in Study first so Gemini can build your exam study plan.',
      links: [{ label: 'Open Study', to: '/study' }],
    }
  }
  const today = todayISO()
  const defRem = store.settings.defaultReminderMinutes > 0 ? store.settings.defaultReminderMinutes : 15
  const context = {
    today,
    schedulePreference: store.settings.schedulePreference || 'standard',
    subjects: store.subjects.map((s) => ({
      name: s.name,
      examDate: s.examDate,
      weeklyTargetHours: s.weeklyTargetHours,
    })),
    openAssignments: store.assignments
      .filter((a) => !a.done)
      .slice(0, 8)
      .map((a) => ({ title: a.title, dueDate: a.dueDate })),
    busyEvents: store.events
      .filter((e) => e.date >= today && e.date <= addDaysISO(today, 7))
      .map((e) => ({ date: e.date, startTime: e.startTime, endTime: e.endTime })),
  }

  try {
    const res = await callGeminiAi<{
      summary?: string
      events?: { title: string; date: string; startTime: string; endTime: string; reminderMinutes?: number }[]
    }>({ task: 'study_plan', prompt, context, max_output_tokens: 700 })

    const createdIds: string[] = []
    for (const ev of res.events ?? []) {
      const created = store.addEvent({
        title: ev.title,
        date: ev.date,
        startTime: ev.startTime,
        endTime: ev.endTime,
        category: 'study',
        reminders: [ev.reminderMinutes ?? defRem],
      })
      createdIds.push(created.id)
    }
    checkRemindersNow()

    const lines = [res.summary || `Scheduled ${createdIds.length} study sessions:`]
    for (const ev of res.events ?? []) {
      lines.push(`• ${prettyDate(ev.date)} ${prettyTime(ev.startTime)}–${prettyTime(ev.endTime)}: ${ev.title}`)
    }
    return {
      reply: lines.join('\n'),
      links: [{ label: 'Calendar', to: '/calendar' }, { label: 'Study', to: '/study' }],
      undo: createdIds.length
        ? {
            label: `Undo (${createdIds.length})`,
            run: () => {
              for (const id of createdIds) store.deleteEvent(id)
              return `Removed ${createdIds.length} study sessions.`
            },
          }
        : undefined,
    }
  } catch (err) {
    return { reply: formatAiError(err) }
  }
}

export async function runOutfitRecommendation(prompt = 'Suggest an outfit for today'): Promise<AssistantReply> {
  const store = useDataStore()
  if (!store.clothing.length) {
    return {
      reply: 'Add a few clothing items in Wardrobe first so I can recommend an outfit.',
      links: [{ label: 'Open Wardrobe', to: '/wardrobe' }],
    }
  }
  // Never send base64 photos — only compact metadata to save tokens!
  const context = {
    clothing: store.clothing.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      color: c.color,
      occasion: c.occasion,
    })),
    upcomingEvents: store.events
      .filter((e) => e.date >= todayISO() && e.date <= addDaysISO(todayISO(), 1))
      .slice(0, 4)
      .map((e) => ({ title: e.title, date: e.date })),
  }

  try {
    const res = await callGeminiAi<{ summary?: string; itemIds?: string[]; tip?: string }>({
      task: 'outfit',
      prompt,
      context,
      max_output_tokens: 300,
    })
    const picked = store.clothing.filter((c) => res.itemIds?.includes(c.id))
    const lines = [res.summary || 'Here is your recommended outfit:']
    for (const item of picked) {
      lines.push(`• ${item.name} (${item.category}${item.color ? `, ${item.color}` : ''})`)
    }
    if (res.tip) lines.push(`Tip: ${res.tip}`)
    return { reply: lines.join('\n'), links: [{ label: 'Open Wardrobe', to: '/wardrobe' }] }
  } catch (err) {
    return { reply: formatAiError(err) }
  }
}

export async function runWorkoutGenerator(prompt: string): Promise<AssistantReply> {
  const store = useDataStore()
  try {
    const res = await callGeminiAi<{
      summary?: string
      name?: string
      exercises?: WorkoutExercise[]
    }>({ task: 'workout', prompt, context: {}, max_output_tokens: 550 })

    const exercises = (res.exercises ?? []).filter((e) => e.name)
    if (!exercises.length) {
      return { reply: res.summary || 'Could not generate exercises for that workout request.' }
    }
    const plan = store.addWorkoutPlan({
      name: res.name || 'AI Workout Plan',
      exercises: exercises.map((e) => ({
        name: e.name,
        sets: Math.max(1, e.sets || 3),
        reps: Math.max(0, e.reps || 10),
        durationSec: Math.max(5, e.durationSec || 30),
        restSec: Math.max(0, e.restSec || 15),
      })),
    })
    const lines = [res.summary || `Created workout plan "${plan.name}":`]
    for (const ex of plan.exercises) {
      lines.push(`• ${ex.name} — ${ex.sets}×${ex.reps} (${ex.durationSec}s work / ${ex.restSec}s rest)`)
    }
    return {
      reply: lines.join('\n'),
      links: [{ label: 'Start Workout', to: '/workouts' }],
      undo: {
        label: 'Undo',
        run: () => {
          store.deleteWorkoutPlan(plan.id)
          return `Removed workout plan "${plan.name}".`
        },
      },
    }
  } catch (err) {
    return { reply: formatAiError(err) }
  }
}

export async function runQuickCaptureTriage(): Promise<AssistantReply> {
  const store = useDataStore()
  if (!store.quickItems.length) {
    return { reply: 'Your Quick Capture inbox is empty!' }
  }
  const items = store.quickItems.slice(0, 12).map((q) => ({ id: q.id, text: q.text }))
  try {
    const res = await callGeminiAi<{
      summary?: string
      items?: {
        id: string
        type: 'task' | 'event' | 'goal' | 'note'
        title: string
        dueDate?: string | null
        startTime?: string | null
        priority?: Priority
      }[]
    }>({
      task: 'triage',
      prompt: 'Categorize each quick capture item into task, event, goal, or note.',
      context: { today: todayISO(), items },
      max_output_tokens: 500,
    })

    let count = 0
    for (const out of res.items ?? []) {
      const exists = store.quickItems.find((q) => q.id === out.id)
      if (!exists) continue
      if (out.type === 'event' && out.dueDate && out.startTime) {
        store.addEvent({
          title: out.title,
          date: out.dueDate,
          startTime: out.startTime,
          endTime: out.startTime,
        })
      } else if (out.type === 'goal') {
        store.addGoal({ title: out.title, targetDate: out.dueDate ?? null })
      } else if (out.type === 'note') {
        store.addNote({ title: out.title, content: exists.text })
      } else {
        store.addTask({
          title: out.title,
          dueDate: out.dueDate ?? todayISO(),
          priority: out.priority ?? 'medium',
          fromQuickCapture: true,
        })
      }
      store.deleteQuickItem(out.id)
      count++
    }
    return {
      reply: res.summary || `Organized ${count} quick-capture item(s) across your app.`,
      links: [{ label: 'Tasks', to: '/tasks' }],
    }
  } catch (err) {
    return { reply: formatAiError(err) }
  }
}

export async function runWeeklyCoaching(): Promise<AssistantReply> {
  const store = useDataStore()
  const today = todayISO()
  const weekAgo = addDaysISO(today, -6)
  // Send aggregated stats + last 3 reflections ONLY (tiny token footprint)
  const context = {
    tasksCompleted: store.tasks.filter((t) => t.completed).length,
    tasksPending: store.tasks.filter((t) => !t.completed).length,
    tasksOverdue: store.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < today).length,
    activeHabits: store.habits.filter((h) => !h.archived).length,
    workoutSessionsTotal: store.workoutSessions.length,
    studyMinutesThisWeek: store.studySessions
      .filter((s) => s.date >= weekAgo)
      .reduce((sum, s) => sum + s.durationMin, 0),
    recentReflections: store.reflections.slice(0, 3).map((r) => ({ mood: r.mood, content: r.content.slice(0, 140) })),
  }

  try {
    const res = await callGeminiAi<{
      summary?: string
      highlights?: string[]
      adjustments?: string[]
    }>({
      task: 'coaching',
      prompt: 'Give a short, honest weekly coaching review with highlights and adjustments.',
      context,
      max_output_tokens: 400,
    })
    const lines = [res.summary || 'Weekly check-in:']
    if (res.highlights?.length) {
      lines.push('\nWins:')
      for (const h of res.highlights) lines.push(`• ${h}`)
    }
    if (res.adjustments?.length) {
      lines.push('\nSuggested adjustments:')
      for (const a of res.adjustments) lines.push(`• ${a}`)
    }
    return { reply: lines.join('\n') }
  } catch (err) {
    return { reply: formatAiError(err) }
  }
}

function formatAiError(err: unknown): string {
  const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
  if (detail) return detail
  return 'Gemini backend is currently offline. Local commands (like "Tomorrow: 8am gym, 5pm buy groceries") still work right away.'
}
