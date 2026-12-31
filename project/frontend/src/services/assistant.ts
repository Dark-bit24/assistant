import { useDataStore } from '../stores/data'
import { checkRemindersNow } from './reminders'
import {
  addDaysISO,
  eventOccursOn,
  minutesToTime,
  prettyDate,
  prettyDateLong,
  prettyTime,
  timeToMinutes,
  todayISO,
} from '../utils/datetime'
import type { HabitFrequency, Priority } from '../types'

/**
 * Smart on-device LifeOS AI Planner & Assistant.
 *
 * Capabilities:
 * - Multi-item daily/tomorrow plan parsing: directly schedules events and tasks
 *   with automatic reminders and an instant Undo option.
 * - Cross-module actions: habits (with reminder times), water & meals logging,
 *   study sessions, goals, notes, reflections, and rescheduling.
 * - Day/week briefings, overdue check, free-slot finder, and task auto-scheduler.
 */

export interface AssistantLink {
  label: string
  to: string
}

export interface AssistantReply {
  reply: string
  confirm?: {
    label: string
    run: () => string
  }
  undo?: {
    label: string
    run: () => string
  }
  links?: AssistantLink[]
}

export function handleAssistantInput(input: string): AssistantReply {
  const text = input.trim()
  const lower = text.toLowerCase()
  const store = useDataStore()

  // ---- Help / capabilities ----
  if (/^(help|what can you do|options|commands|\?)$/.test(lower)) {
    return { reply: helpMessage() }
  }

  // ---- Daily Bible Verse & Remarkable Quote ----
  if (/\b(bible verse|morning verse|bedtime verse|verse of the day|today'?s verse)\b/.test(lower)) {
    store.ensureDailyInspiration()
    const v = /\b(bed|bedtime|night|sleep|evening)\b/.test(lower)
      ? store.todayBedtimeVerse
      : store.todayMorningVerse
    return {
      reply: `${v.slot === 'bedtime' ? 'Bedtime' : 'Morning'} Bible Verse — ${v.reference}:\n"${v.text}"`,
    }
  }
  if (/\b(daily quote|quote of the day|today'?s quote|motivate me|motivation|tesla)\b/.test(lower)) {
    store.ensureDailyInspiration()
    const q = store.todayQuote
    return {
      reply: `Daily Quote:\n"${q.text}"\n— ${q.author}`,
    }
  }

  // ---- Overdue tasks ----
  if (/\boverdue\b|\bmissed\b/.test(lower)) {
    return summarizeOverdue(store)
  }

  // ---- Free time / availability ----
  if (/\b(free\s*(time|slots?)|when am i free|availability|open slots?)\b/.test(lower)) {
    const dateInfo = extractDate(lower)
    return summarizeFreeSlots(store, dateInfo.iso)
  }

  // ---- Auto-schedule pending tasks ----
  if (/\b(auto[- ]?schedule|fill my day|organize my tasks|schedule my (?:pending )?tasks)\b/.test(lower)) {
    const dateInfo = extractDate(lower)
    return proposeAutoSchedule(store, dateInfo.iso)
  }

  // ---- Queries & Briefings (today / tomorrow / date / week) ----
  const isQuery =
    /\b(what(?:'s| is| do i have)|show|list|briefing|summary|check)\b/.test(lower) ||
    /^(today|tomorrow|this week|my schedule|tomorrow'?s plan|today'?s plan)\??$/.test(lower)
  if (isQuery && !/\b(add|create|schedule|set up|remind|log)\b/.test(lower)) {
    if (/\bweek\b/.test(lower)) {
      return { reply: summarizeWeek(store), links: [{ label: 'Open Calendar', to: '/calendar' }] }
    }
    const dateInfo = extractDate(lower)
    return {
      reply: summarizeDay(store, dateInfo.iso),
      links: [
        { label: 'Calendar', to: '/calendar' },
        { label: 'Tasks', to: '/tasks' },
      ],
    }
  }

  // ---- Water & Meals logging ----
  const waterReply = tryHandleWater(lower)
  if (waterReply) return waterReply

  const mealReply = tryHandleMeal(text)
  if (mealReply) return mealReply

  // ---- Habits ----
  const habitReply = tryHandleHabit(text)
  if (habitReply) return habitReply

  // ---- Study session logging ----
  const studyReply = tryHandleStudySession(lower)
  if (studyReply) return studyReply

  // ---- Personal: Goals, Notes, Reflections ----
  const personalReply = tryHandlePersonal(text, lower)
  if (personalReply) return personalReply

  // ---- Moving / Rescheduling ----
  const moveMatch = text.match(/move\s+(?:my\s+)?(.+?)\s+to\s+(.+)/i)
  if (moveMatch) {
    return handleMove(moveMatch[1], moveMatch[2])
  }

  // ---- Completing tasks ----
  const doneMatch = lower.match(
    /^(?:mark|complete|finish|done)\s+(?:the\s+)?(?:task\s+)?(.+?)(?:\s+(?:as\s+)?(?:done|complete|completed))?$/,
  )
  if (doneMatch) {
    const task = findTaskByFuzzy(store, doneMatch[1])
    if (!task) return { reply: `I couldn't find an open task matching "${doneMatch[1].trim()}".` }
    return {
      reply: `Mark "${task.title}" as completed?`,
      confirm: {
        label: 'Mark complete',
        run: () => {
          store.toggleTask(task.id)
          return `Done — "${task.title}" is marked complete.`
        },
      },
    }
  }

  // ---- Deleting (always needs confirmation) ----
  const deleteMatch = lower.match(/^(?:delete|remove|cancel)\s+(?:the\s+)?(?:task|event)?\s*(.+)/)
  if (deleteMatch) {
    const q = deleteMatch[1].trim()
    const task = findTaskByFuzzy(store, q)
    if (task) {
      return {
        reply: `Delete task "${task.title}"? This cannot be undone.`,
        confirm: {
          label: 'Delete task',
          run: () => {
            store.deleteTask(task.id)
            return `Task "${task.title}" was deleted.`
          },
        },
      }
    }
    const ev = store.events.find((e) => e.title.toLowerCase().includes(q.toLowerCase()))
    if (ev) {
      return {
        reply: `Delete event "${ev.title}" on ${prettyDate(ev.date)}? This cannot be undone.`,
        confirm: {
          label: 'Delete event',
          run: () => {
            store.deleteEvent(ev.id)
            return `Event "${ev.title}" was deleted.`
          },
        },
      }
    }
    return { reply: `I couldn't find a task or event matching "${q}".` }
  }

  // ---- "Plan my tomorrow" prompt without items ----
  if (/^(?:help me )?plan (?:my )?(today|tomorrow)$/.test(lower)) {
    const dateInfo = extractDate(lower)
    return {
      reply: [
        summarizeDay(store, dateInfo.iso),
        '',
        `Tell me your plans for ${prettyDate(dateInfo.iso)} in one message — for example:`,
        `"${dateInfo.iso === todayISO() ? 'Today' : "Tomorrow's"} plan: 8am gym, 10am study math for 2 hours, 2pm dentist appointment, 5pm buy groceries"`,
        `I'll add everything directly to your plan and set reminders automatically.`,
      ].join('\n'),
      links: [{ label: 'Calendar', to: '/calendar' }],
    }
  }

  // ---- Multi-item daily plan or single item scheduling ----
  if (looksLikePlanOrSchedule(text, lower)) {
    return handlePlanOrSchedule(text)
  }

  return { reply: helpMessage() }
}

// ---------------------------------------------------------------------------
// Multi-item Daily / Tomorrow Plan Engine
// ---------------------------------------------------------------------------

function looksLikePlanOrSchedule(text: string, lower: string): boolean {
  if (
    /(?:schedule|add|create|remind me|plan|set up|setup|put|book)\b/.test(lower) ||
    /^(?:my )?(?:today'?s?|tomorrow'?s?) plans?\b/.test(lower) ||
    /\b(?:today|tomorrow|day after tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(lower)
  ) {
    return true
  }
  if (/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/.test(lower) || /\bat\s+\d{1,2}(?::\d{2})?\b/.test(lower)) {
    return true
  }
  return text.includes('\n')
}

function handlePlanOrSchedule(rawInput: string): AssistantReply {
  const store = useDataStore()

  // Extract global context date & header-level reminder preference.
  const globalDate = extractDate(rawInput.toLowerCase())
  const headerPart = rawInput.includes(':') ? rawInput.split(':')[0] : ''
  const headerReminder = headerPart ? extractReminderOffset(headerPart.toLowerCase()) : { minutes: null, consumed: [] }
  const defaultReminder =
    headerReminder.minutes !== null
      ? headerReminder.minutes
      : store.settings.defaultReminderMinutes > 0
        ? store.settings.defaultReminderMinutes
        : 10

  // Strip common leading prefixes like "Tomorrow's plans:" / "Set up my plan for tomorrow:"
  let cleaned = rawInput
    .replace(
      /^(?:please\s+)?(?:set\s*up|setup|create|make|add|save|organize|schedule)?\s*(?:my\s+)?(?:daily\s+)?(?:plans?\s+(?:for\s+)?(?:today|tomorrow|day after tomorrow)|(?:today'?s?|tomorrow'?s?)\s+plans?|plan\s+my\s+(?:today|tomorrow))\s*[:\-–]?\s*/i,
      '',
    )
    .replace(/^(?:tomorrow|today)\s+(?:i\s+(?:have|need to|want to|will|'ll)\s+)/i, '')
    .trim()

  if (!cleaned) cleaned = rawInput.trim()

  const clauses = splitPlanClauses(cleaned)
  const createdEvents: { id: string; title: string; date: string; startTime: string; endTime: string; reminder: number }[] = []
  const createdTasks: { id: string; title: string; dueDate: string; dueTime: string | null; reminder: number | null }[] = []

  for (const rawClause of clauses) {
    const item = parsePlanClause(rawClause, globalDate.iso, defaultReminder)
    if (!item) continue

    if (item.kind === 'event') {
      const ev = store.addEvent({
        title: item.title,
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
        location: item.location,
        category: item.category,
        reminders: [item.reminderMinutes],
      })
      createdEvents.push({
        id: ev.id,
        title: ev.title,
        date: ev.date,
        startTime: ev.startTime,
        endTime: ev.endTime,
        reminder: ev.reminders[0] ?? item.reminderMinutes,
      })
    } else {
      const task = store.addTask({
        title: item.title,
        dueDate: item.date,
        dueTime: item.dueTime,
        priority: item.priority,
        category: item.category,
        reminderMinutes: item.reminderMinutes,
      })
      createdTasks.push({
        id: task.id,
        title: task.title,
        dueDate: item.date,
        dueTime: task.dueTime,
        reminder: task.reminderMinutes,
      })
    }
  }

  if (!createdEvents.length && !createdTasks.length) {
    return {
      reply: 'I could not extract any tasks or events from that. Try something like: "Tomorrow: 8am gym, 2pm dentist, 5pm buy groceries".',
    }
  }

  // Trigger an immediate reminder check in case something was scheduled for right now.
  checkRemindersNow()

  const lines: string[] = []
  const total = createdEvents.length + createdTasks.length
  lines.push(
    total === 1
      ? `Set up on your plan with notification enabled:`
      : `Set up ${total} items on your plan with notifications enabled:`,
  )

  for (const ev of createdEvents) {
    const remLabel = ev.reminder === 0 ? 'at start' : `${ev.reminder} min before`
    lines.push(
      `• Event: ${ev.title} — ${prettyDate(ev.date)}, ${prettyTime(ev.startTime)}–${prettyTime(ev.endTime)} (bell ${remLabel})`,
    )
  }
  for (const t of createdTasks) {
    const remLabel =
      t.reminder === null ? 'no reminder' : t.reminder === 0 ? 'at due time' : `${t.reminder} min before`
    lines.push(
      `• Task: ${t.title} — ${prettyDate(t.dueDate)}${t.dueTime ? ` at ${prettyTime(t.dueTime)}` : ''} (bell ${remLabel})`,
    )
  }

  return {
    reply: lines.join('\n'),
    links: [
      ...(createdEvents.length ? [{ label: 'View Calendar', to: '/calendar' }] : []),
      ...(createdTasks.length ? [{ label: 'View Tasks', to: '/tasks' }] : []),
    ],
    undo: {
      label: total === 1 ? 'Undo' : `Undo all (${total})`,
      run: () => {
        for (const ev of createdEvents) store.deleteEvent(ev.id)
        for (const t of createdTasks) store.deleteTask(t.id)
        return `Removed ${total} item${total === 1 ? '' : 's'} from your plan.`
      },
    },
  }
}

function splitPlanClauses(text: string): string[] {
  // Split on newlines, semicolons, bullets, and commas first.
  const primary = text
    .split(/[\n;]+|,\s*/)
    .map((s) => s.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)

  // Further split clauses joined by " and " or " then " when the right side starts a new timed/action item.
  const result: string[] = []
  for (const part of primary) {
    const subParts = part.split(
      /\s+(?:then|and\s+(?:also\s+)?)(?=(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|at\s+\d{1,2}\b|(?:schedule|add|remind|buy|finish|submit|study|workout|gym|meet|call|go|have|do)\b)/i,
    )
    for (const sp of subParts) {
      const trimmed = sp.trim()
      if (trimmed) result.push(trimmed)
    }
  }
  return result
}

type ParsedPlanItem =
  | {
      kind: 'event'
      title: string
      date: string
      startTime: string
      endTime: string
      location: string
      category: string
      reminderMinutes: number
    }
  | {
      kind: 'task'
      title: string
      date: string
      dueTime: string | null
      priority: Priority
      category: string
      reminderMinutes: number | null
    }

function parsePlanClause(raw: string, fallbackDate: string, fallbackReminder: number): ParsedPlanItem | null {
  let text = raw
    .replace(/^(?:schedule|add|create|plan|put|book|remind me (?:about|to))\s+(?:a\s+|an\s+)?/i, '')
    .trim()
  if (!text) return null

  const lower = text.toLowerCase()
  const dateInfo = extractDate(lower, fallbackDate)
  const reminderInfo = extractReminderOffset(lower)
  const rangeInfo = extractTimeRangeOrDuration(lower)
  const singleTime = rangeInfo.startMinutes !== null ? null : extractTime(lower)

  const startMinutes = rangeInfo.startMinutes ?? singleTime?.minutes ?? null
  const durationMinutes = rangeInfo.durationMinutes ?? 60

  // Priority & Category
  let priority: Priority = 'medium'
  if (/\b(urgent|high priority|important|asap|critical)\b/.test(lower)) priority = 'high'
  else if (/\b(low priority|whenever|optional)\b/.test(lower)) priority = 'low'

  const category = inferCategory(lower)

  // Location extraction: "at City Clinic" (non-time "at ...")
  let location = ''
  const locMatch = text.match(/\bat\s+([A-Z][A-Za-z0-9\s&'.-]{2,30})(?=\s*(?:for|from|remind|$|\())/)
  if (locMatch && !/^\d/.test(locMatch[1])) {
    location = locMatch[1].trim()
  }

  // Strip parsed metadata fragments to get a clean title.
  let title = text
  for (const frag of [...dateInfo.consumed, ...reminderInfo.consumed, ...rangeInfo.consumed, ...(singleTime?.consumed ?? [])]) {
    if (frag) {
      title = title.replace(new RegExp(escapeRegex(frag), 'i'), ' ')
    }
  }
  if (location) {
    title = title.replace(new RegExp(`\\bat\\s+${escapeRegex(location)}`, 'i'), ' ')
  }
  title = title
    .replace(/\((?:high|medium|low)\s+priority\)/gi, ' ')
    .replace(/\b(?:high|medium|low)\s+priority\b/gi, ' ')
    .replace(/\b(?:urgent|important|asap)\b/gi, ' ')
    .replace(/\b(?:remind(?:\s+me)?|reminder|to)\b\s*$/i, ' ')
    .replace(/^\s*(?:to|at|on|for|from|in)\b\s*/i, '')
    .replace(/\b(?:at|on|for|from)\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()

  if (!title) title = text.trim()
  title = capitalize(title)

  const reminderMinutes = reminderInfo.minutes ?? fallbackReminder

  const looksLikeTaskVerb =
    /^(?:buy|get|pick up|order|finish|complete|submit|send|email|reply|pay|clean|wash|write|prepare|check|fix|update|upload|download|pack|return)\b/i.test(
      title,
    )
  const looksLikeEventWord =
    /\b(session|meeting|sync|standup|appointment|class|lecture|event|revision|study|workout|gym|run|jog|yoga|lesson|call|lunch|dinner|breakfast|exam|practice|therapy|dentist|doctor)\b/i.test(
      lower,
    )

  const hasRangeOrDuration = rangeInfo.durationMinutes !== null || rangeInfo.endMinutes !== null

  if ((startMinutes !== null && !looksLikeTaskVerb) || hasRangeOrDuration || (startMinutes !== null && looksLikeEventWord)) {
    const start = startMinutes ?? 9 * 60
    const end = rangeInfo.endMinutes ?? (start + durationMinutes) % (24 * 60)
    return {
      kind: 'event',
      title,
      date: dateInfo.iso,
      startTime: minutesToTime(start),
      endTime: minutesToTime(end === start ? start + 60 : end),
      location,
      category,
      reminderMinutes,
    }
  }

  return {
    kind: 'task',
    title,
    date: dateInfo.iso,
    dueTime: startMinutes !== null ? minutesToTime(startMinutes) : null,
    priority,
    category,
    reminderMinutes,
  }
}

// ---------------------------------------------------------------------------
// Cross-Module Handlers (Water, Meals, Habits, Study, Personal)
// ---------------------------------------------------------------------------

function tryHandleWater(lower: string): AssistantReply | null {
  const m = lower.match(/\b(?:log|add|drank|drink)\s+(?:(\d+)\s+)?(?:glass(?:es)?\s+(?:of\s+)?)?water\b/)
  if (!m) return null
  if (/\bhabit\b/.test(lower)) return null

  const store = useDataStore()
  const iso = todayISO()
  const count = m[1] ? Math.max(1, Math.min(12, parseInt(m[1], 10))) : 1
  const prev = store.getMeal(iso)
  const nextGlasses = Math.min(12, prev.waterGlasses + count)
  store.saveMeal(iso, { ...prev, waterGlasses: nextGlasses })

  return {
    reply: `Logged ${count} glass${count > 1 ? 'es' : ''} of water for today (${nextGlasses}/8 glasses).`,
    links: [{ label: 'Meals & Water', to: '/meals' }],
    undo: {
      label: 'Undo',
      run: () => {
        store.saveMeal(iso, prev)
        return `Reverted water intake back to ${prev.waterGlasses}/8 glasses.`
      },
    },
  }
}

function tryHandleMeal(text: string): AssistantReply | null {
  const m = text.match(/\b(?:log|add|had)\s+(breakfast|lunch|dinner|snacks?)\s*[:\-]?\s+(.+)/i)
  if (!m) return null
  const store = useDataStore()
  const iso = todayISO()
  const slot = m[1].toLowerCase().startsWith('snack') ? 'snacks' : (m[1].toLowerCase() as 'breakfast' | 'lunch' | 'dinner')
  const entry = m[2].trim()
  const prev = store.getMeal(iso)
  store.saveMeal(iso, { ...prev, [slot]: prev[slot] ? `${prev[slot]}, ${entry}` : entry })
  return {
    reply: `Logged ${slot}: "${entry}" for today.`,
    links: [{ label: 'Meals & Water', to: '/meals' }],
    undo: {
      label: 'Undo',
      run: () => {
        store.saveMeal(iso, prev)
        return `Reverted ${slot} entry.`
      },
    },
  }
}

function tryHandleHabit(text: string): AssistantReply | null {
  const m = text.match(/(?:add|create|new|start)\s+(?:a\s+)?habit\s+(.+)/i)
  if (!m) return null
  const store = useDataStore()
  let name = m[1].trim()
  const timeInfo = extractTime(name.toLowerCase())
  for (const frag of timeInfo.consumed) {
    name = name.replace(new RegExp(escapeRegex(frag), 'i'), ' ')
  }
  let frequency: HabitFrequency = 'daily'
  if (/\bweekdays?\b/i.test(name)) {
    frequency = 'weekdays'
    name = name.replace(/\b(?:on\s+)?weekdays?\b/i, ' ')
  } else {
    name = name.replace(/\b(?:every\s+day|daily)\b/i, ' ')
  }
  name = capitalize(name.replace(/\b(?:at|on)\s*$/i, '').replace(/\s{2,}/g, ' ').trim())
  if (!name) return null

  const reminderTime = timeInfo.minutes !== null ? minutesToTime(timeInfo.minutes) : null
  const habit = store.addHabit({ name, frequency, reminderTime })
  return {
    reply: `Added habit "${habit.name}" (${frequency}${reminderTime ? `, reminder at ${prettyTime(reminderTime)}` : ''}).`,
    links: [{ label: 'View Habits', to: '/habits' }],
    undo: {
      label: 'Undo',
      run: () => {
        store.deleteHabit(habit.id)
        return `Removed habit "${habit.name}".`
      },
    },
  }
}

function tryHandleStudySession(lower: string): AssistantReply | null {
  const m = lower.match(
    /(?:log|studied|revised)\s+(?:a\s+)?(?:(\d+)\s*(?:min|mins|minutes|h|hr|hrs|hours)\s+(?:of\s+)?)?(.+?)\s*(?:study|revision)\s*(?:session)?(?:\s+for\s+(\d+)\s*(min|mins|minutes|h|hr|hrs|hours))?$/,
  )
  if (!m || /\b(tomorrow|next|at\s+\d)\b/.test(lower)) return null

  const store = useDataStore()
  const rawDuration = m[1] ?? m[3]
  const unit = m[4] ?? (lower.includes('hour') || /\b\d+\s*h\b/.test(lower) ? 'h' : 'min')
  const mins = rawDuration ? parseInt(rawDuration, 10) * (unit.startsWith('h') ? 60 : 1) : 30
  const subjectName = capitalize((m[2] || 'General').trim())

  let subject = store.subjects.find((s) => s.name.toLowerCase() === subjectName.toLowerCase())
  let createdSubject = false
  if (!subject) {
    subject = store.addSubject({ name: subjectName })
    createdSubject = true
  }
  const session = store.addStudySession({
    subjectId: subject.id,
    date: todayISO(),
    durationMin: mins,
    type: lower.includes('revision') || lower.includes('revised') ? 'revision' : 'study',
  })

  return {
    reply: `Logged ${mins} min ${session.type} session for ${subject.name}.`,
    links: [{ label: 'Open Study', to: '/study' }],
    undo: {
      label: 'Undo',
      run: () => {
        store.deleteStudySession(session.id)
        if (createdSubject && subject) store.deleteSubject(subject.id)
        return `Removed ${mins} min study session.`
      },
    },
  }
}

function tryHandlePersonal(text: string, lower: string): AssistantReply | null {
  const store = useDataStore()

  const goalMatch = text.match(/^(?:add|create|set|new)\s+(?:a\s+)?goal\s*[:\-]?\s+(.+)/i)
  if (goalMatch) {
    const dateInfo = extractDate(goalMatch[1].toLowerCase(), '')
    let title = goalMatch[1]
    for (const frag of dateInfo.consumed) {
      title = title.replace(new RegExp(escapeRegex(frag), 'i'), ' ')
    }
    title = capitalize(title.replace(/\b(?:by|for|on)\s*$/i, '').trim())
    const goal = store.addGoal({ title, targetDate: dateInfo.iso || null })
    return {
      reply: `Added goal "${goal.title}"${goal.targetDate ? ` (target ${prettyDate(goal.targetDate)})` : ''}.`,
      links: [{ label: 'Personal', to: '/personal' }],
      undo: {
        label: 'Undo',
        run: () => {
          store.deleteGoal(goal.id)
          return `Removed goal "${goal.title}".`
        },
      },
    }
  }

  const noteMatch = text.match(/^(?:save|add|create|write)\s+(?:a\s+)?note\s*[:\-]?\s+(.+)/i)
  if (noteMatch) {
    const parts = noteMatch[1].split(/:\s+|\s+-\s+/)
    const title = capitalize(parts[0].trim())
    const content = parts.slice(1).join(': ').trim()
    const note = store.addNote({ title, content })
    return {
      reply: `Saved note "${note.title}".`,
      links: [{ label: 'Personal', to: '/personal' }],
      undo: {
        label: 'Undo',
        run: () => {
          store.deleteNote(note.id)
          return `Deleted note "${note.title}".`
        },
      },
    }
  }

  const reflMatch = text.match(/^(?:reflect|reflection|journal)\s*[:\-]\s*(.+)/i)
  if (reflMatch) {
    const content = reflMatch[1].trim()
    const mood = /\b(great|amazing|happy|awesome)\b/.test(lower)
      ? 'great'
      : /\b(tired|sad|stressed|bad|low)\b/.test(lower)
        ? 'low'
        : 'good'
    const ref = store.addReflection(mood, content)
    return {
      reply: `Saved today's reflection (${mood}).`,
      links: [{ label: 'Personal', to: '/personal' }],
      undo: {
        label: 'Undo',
        run: () => {
          store.deleteReflection(ref.id)
          return `Removed reflection.`
        },
      },
    }
  }

  return null
}

// ---------------------------------------------------------------------------
// Auto-Schedule & Free Slot Finder
// ---------------------------------------------------------------------------

function getFreeSlots(store: ReturnType<typeof useDataStore>, iso: string): { start: number; end: number }[] {
  const pref = store.settings.schedulePreference
  const dayStart = pref === 'early' ? 6 * 60 : pref === 'evening' ? 10 * 60 : 8 * 60
  const dayEnd = pref === 'early' ? 21 * 60 : pref === 'evening' ? 23 * 60 : 22 * 60

  const busy = store.events
    .filter((e) => eventOccursOn(e, iso))
    .map((e) => {
      const s = timeToMinutes(e.startTime)
      let end = timeToMinutes(e.endTime)
      if (end <= s) end = dayEnd
      return { start: Math.max(dayStart, s), end: Math.min(dayEnd, end) }
    })
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start)

  const slots: { start: number; end: number }[] = []
  let cursor = dayStart
  for (const b of busy) {
    if (b.start - cursor >= 30) {
      slots.push({ start: cursor, end: b.start })
    }
    cursor = Math.max(cursor, b.end)
  }
  if (dayEnd - cursor >= 30) {
    slots.push({ start: cursor, end: dayEnd })
  }
  return slots
}

function summarizeFreeSlots(store: ReturnType<typeof useDataStore>, iso: string): AssistantReply {
  const slots = getFreeSlots(store, iso)
  if (!slots.length) {
    return { reply: `Your schedule on ${prettyDateLong(iso)} is completely booked.` }
  }
  const lines = [`Open time slots on ${prettyDateLong(iso)}:`]
  for (const s of slots) {
    lines.push(`• ${prettyTime(minutesToTime(s.start))} – ${prettyTime(minutesToTime(s.end))} (${s.end - s.start} min)`)
  }
  return { reply: lines.join('\n'), links: [{ label: 'Calendar', to: '/calendar' }] }
}

function proposeAutoSchedule(store: ReturnType<typeof useDataStore>, iso: string): AssistantReply {
  const candidates = store.tasks
    .filter((t) => !t.completed && !t.dueTime && (!t.dueDate || t.dueDate <= iso))
    .sort((a, b) => {
      const pOrder: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
      return pOrder[a.priority] - pOrder[b.priority]
    })
    .slice(0, 6)

  if (!candidates.length) {
    return { reply: 'You have no unscheduled pending tasks to auto-schedule.' }
  }

  const slots = getFreeSlots(store, iso)
  const assignments: { taskId: string; title: string; start: number }[] = []
  let slotIdx = 0
  let cursor = slots[0]?.start ?? 0

  for (const t of candidates) {
    while (slotIdx < slots.length && cursor + 45 > slots[slotIdx].end) {
      slotIdx++
      cursor = slots[slotIdx]?.start ?? 0
    }
    if (slotIdx >= slots.length) break
    assignments.push({ taskId: t.id, title: t.title, start: cursor })
    cursor += 60 // 45m task + 15m buffer
  }

  if (!assignments.length) {
    return { reply: `No free slots found on ${prettyDate(iso)} for your pending tasks.` }
  }

  const reminder = store.settings.defaultReminderMinutes > 0 ? store.settings.defaultReminderMinutes : 10
  const lines = [`Suggested time slots on ${prettyDate(iso)} (with ${reminder} min reminders):`]
  for (const a of assignments) {
    lines.push(`• ${prettyTime(minutesToTime(a.start))}: ${a.title}`)
  }

  return {
    reply: lines.join('\n'),
    confirm: {
      label: `Schedule ${assignments.length} tasks`,
      run: () => {
        for (const a of assignments) {
          store.updateTask(a.taskId, {
            dueDate: iso,
            dueTime: minutesToTime(a.start),
            reminderMinutes: reminder,
            reminderFired: false,
          })
        }
        checkRemindersNow()
        return `Scheduled ${assignments.length} tasks on ${prettyDate(iso)} with reminders enabled.`
      },
    },
  }
}

// ---------------------------------------------------------------------------
// Move / Briefings
// ---------------------------------------------------------------------------

function handleMove(what: string, when: string): AssistantReply {
  const store = useDataStore()
  const lowerWhen = when.toLowerCase()
  const dateInfo = extractDate(lowerWhen)
  const timeInfo = extractTime(lowerWhen)

  const ev = store.events
    .filter((e) => e.date >= todayISO())
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .find(
      (e) =>
        e.title.toLowerCase().includes(what.trim().toLowerCase()) ||
        e.title.toLowerCase().includes(what.trim().toLowerCase().split(/\s+/)[0]) ||
        (what.toLowerCase().includes('session') && e.title.toLowerCase().includes('session')),
    )
  const task = !ev ? findTaskByFuzzy(store, what) : undefined
  if (!ev && !task) return { reply: `I couldn't find anything matching "${what.trim()}" to move.` }

  if (ev) {
    const newStart = timeInfo.minutes !== null ? minutesToTime(timeInfo.minutes) : ev.startTime
    const dur = Math.max(30, timeToMinutes(ev.endTime) - timeToMinutes(ev.startTime))
    const newEnd = timeInfo.minutes !== null ? minutesToTime(timeInfo.minutes + dur) : ev.endTime
    return {
      reply: `Move "${ev.title}" (${prettyDate(ev.date)}) to ${prettyDate(dateInfo.iso)}${timeInfo.minutes !== null ? ` at ${prettyTime(newStart)}` : ''}?`,
      confirm: {
        label: 'Move event',
        run: () => {
          store.updateEvent(ev.id, {
            date: dateInfo.iso,
            startTime: newStart,
            endTime: newEnd,
            reminderFiredKeys: [],
          })
          return `"${ev.title}" moved to ${prettyDate(dateInfo.iso)} at ${prettyTime(newStart)}. Reminders reset.`
        },
      },
    }
  }

  const newDueTime = timeInfo.minutes !== null ? minutesToTime(timeInfo.minutes) : task!.dueTime
  return {
    reply: `Move "${task!.title}" to ${prettyDate(dateInfo.iso)}${newDueTime ? ` at ${prettyTime(newDueTime)}` : ''}?`,
    confirm: {
      label: 'Move task',
      run: () => {
        store.updateTask(task!.id, {
          dueDate: dateInfo.iso,
          dueTime: newDueTime,
          reminderFired: false,
        })
        return `"${task!.title}" moved to ${prettyDate(dateInfo.iso)}.`
      },
    },
  }
}

function summarizeDay(store: ReturnType<typeof useDataStore>, iso: string): string {
  const events = store.events
    .filter((e) => eventOccursOn(e, iso))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const tasks = store.tasks.filter((t) => !t.completed && t.dueDate === iso)
  const wd = new Date(iso + 'T00:00:00').getDay()
  const habitsDue = store.habits.filter(
    (h) => !h.archived && (h.frequency === 'daily' || (h.frequency === 'weekdays' ? wd >= 1 && wd <= 5 : h.weekdays.includes(wd))),
  )
  const assignments = store.assignments.filter((a) => !a.done && a.dueDate === iso)

  if (!events.length && !tasks.length && !habitsDue.length && !assignments.length) {
    return `Nothing scheduled for ${prettyDateLong(iso)} — a clear day.`
  }

  const lines = [`Plan for ${prettyDateLong(iso)}:`]
  for (const e of events) {
    lines.push(`• ${prettyTime(e.startTime)}–${prettyTime(e.endTime)}: ${e.title}${e.location ? ` (${e.location})` : ''}`)
  }
  for (const t of tasks) {
    lines.push(`• Task: ${t.title}${t.dueTime ? ` (at ${prettyTime(t.dueTime)})` : ''}`)
  }
  for (const a of assignments) {
    lines.push(`• Assignment due: ${a.title}`)
  }
  if (habitsDue.length) {
    const doneCount = habitsDue.filter((h) => (store.habitLogs[h.id] ?? []).includes(iso)).length
    lines.push(`• Habits: ${doneCount}/${habitsDue.length} completed`)
  }
  if (iso === todayISO()) {
    const water = store.meals[iso]?.waterGlasses ?? 0
    lines.push(`• Water: ${water}/8 glasses`)
  }
  return lines.join('\n')
}

function summarizeWeek(store: ReturnType<typeof useDataStore>): string {
  const start = todayISO()
  const lines = ['Your next 7 days:']
  let found = 0
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(start, i)
    const events = store.events
      .filter((e) => eventOccursOn(e, iso))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    const tasks = store.tasks.filter((t) => !t.completed && t.dueDate === iso)
    if (!events.length && !tasks.length) continue
    found += events.length + tasks.length
    lines.push(`${prettyDate(iso)}:`)
    for (const e of events) lines.push(`  • ${prettyTime(e.startTime)} ${e.title}`)
    for (const t of tasks) lines.push(`  • Task: ${t.title}${t.dueTime ? ` (${prettyTime(t.dueTime)})` : ''}`)
  }
  if (!found) return 'Your next 7 days are clear — nothing scheduled.'
  return lines.join('\n')
}

function summarizeOverdue(store: ReturnType<typeof useDataStore>): AssistantReply {
  const today = todayISO()
  const overdue = store.tasks.filter((t) => !t.completed && t.dueDate && t.dueDate < today)
  if (!overdue.length) {
    return { reply: 'You have no overdue tasks — all caught up!' }
  }
  const lines = [`You have ${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}:`]
  for (const t of overdue) {
    lines.push(`• ${t.title} (was due ${prettyDate(t.dueDate!)})`)
  }
  return {
    reply: lines.join('\n'),
    links: [{ label: 'View Tasks', to: '/tasks' }],
    confirm: {
      label: 'Move overdue to today',
      run: () => {
        for (const t of overdue) {
          store.updateTask(t.id, { dueDate: today, reminderFired: false })
        }
        return `Moved ${overdue.length} overdue task${overdue.length > 1 ? 's' : ''} to today.`
      },
    },
  }
}

function helpMessage(): string {
  return [
    'Here is what I can set up and manage for you:',
    '• Tomorrow/daily plan: "Tomorrow: 8am gym, 10am math study for 2 hours, 2pm dentist, 5pm buy groceries"',
    '• Single reminder: "Remind me 30 mins before to call the dentist tomorrow at 9 AM"',
    '• Briefings: "What\'s my plan for tomorrow?" or "What\'s on this week?"',
    '• Smart scheduling: "Find free time tomorrow" or "Auto-schedule my tasks for tomorrow"',
    '• Habits & wellness: "Add habit Drink water daily at 9am", "Log 2 glasses of water", "Log breakfast eggs"',
    '• Study & goals: "Log 45 min math study session", "Add goal Run 5K by next Friday"',
    '• Manage: "Move dentist to Friday at 3pm", "Mark groceries as done", "Show overdue tasks"',
  ].join('\n')
}

// ---------------------------------------------------------------------------
// Parsing Helpers
// ---------------------------------------------------------------------------

function findTaskByFuzzy(store: ReturnType<typeof useDataStore>, query: string) {
  const q = query.trim().toLowerCase().replace(/\b(the|my|a|an)\b/g, '').trim()
  return (
    store.tasks.find((t) => !t.completed && t.title.toLowerCase().includes(q)) ??
    store.tasks.find((t) => !t.completed && q.split(/\s+/).some((w) => w.length > 2 && t.title.toLowerCase().includes(w))) ??
    store.tasks.find((t) => t.title.toLowerCase().includes(q))
  )
}

function extractDate(lower: string, fallback = todayISO()): { iso: string; consumed: string[] } {
  const today = todayISO()
  const patterns: [RegExp, () => string][] = [
    [/\bday after tomorrow\b/, () => addDaysISO(today, 2)],
    [/\btoday\b/, () => today],
    [/\btonight\b/, () => today],
    [/\btomorrow(?:'?s)?\b/, () => addDaysISO(today, 1)],
    [/\bnext (mon|tues|wednes|thurs|fri|satur|sun)day\b/, () => nextWeekday(lower, true)],
    [/\b(?:on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/, () => nextWeekday(lower, false)],
  ]
  for (const [re, isoFn] of patterns) {
    const m = lower.match(re)
    if (m) {
      return { iso: isoFn(), consumed: [m[0]] }
    }
  }
  const iso = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (iso) return { iso: iso[1], consumed: [iso[1]] }
  return { iso: fallback, consumed: [] }
}

function nextWeekday(lower: string, next: boolean): string {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const today = new Date()
  let target = -1
  for (let i = 0; i < days.length; i++) {
    if (lower.includes(days[i])) {
      target = i
      break
    }
  }
  if (target < 0) return todayISO()
  let diff = (target - today.getDay() + 7) % 7
  if (next && diff === 0) diff = 7
  if (!next && diff === 0) diff = 7
  return addDaysISO(todayISO(), diff)
}

function extractReminderOffset(lower: string): { minutes: number | null; consumed: string[] } {
  const atStart = lower.match(/\(?(?:remind(?:er)?(?:\s+me)?\s+)?at\s+(?:event\s+)?start\)?/)
  if (atStart) {
    return { minutes: 0, consumed: [atStart[0]] }
  }
  const m = lower.match(
    /\(?(?:remind(?:er)?(?:\s+me)?\s+)?(\d+)\s*(min|mins|minute|minutes|h|hr|hrs|hour|hours)\s+before\)?/,
  )
  if (!m) return { minutes: null, consumed: [] }
  const val = parseInt(m[1], 10)
  const mins = m[2].startsWith('h') ? val * 60 : val
  return { minutes: mins, consumed: [m[0]] }
}

function extractTimeRangeOrDuration(lower: string): {
  startMinutes: number | null
  endMinutes: number | null
  durationMinutes: number | null
  consumed: string[]
} {
  const consumed: string[] = []
  let startMinutes: number | null = null
  let endMinutes: number | null = null
  let durationMinutes: number | null = null

  // Range: "8am-9:30am" or "from 10:00 to 11:30" or "2pm to 3pm"
  const rangeMatch = lower.match(
    /\b(?:from\s+|at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/,
  )
  if (rangeMatch && (rangeMatch[3] || rangeMatch[6] || rangeMatch[2] || rangeMatch[5])) {
    const endMeridiem = rangeMatch[6] ?? rangeMatch[3]
    const startMeridiem = rangeMatch[3] ?? endMeridiem
    startMinutes = toMins(parseInt(rangeMatch[1], 10), rangeMatch[2] ? parseInt(rangeMatch[2], 10) : 0, startMeridiem)
    endMinutes = toMins(parseInt(rangeMatch[4], 10), rangeMatch[5] ? parseInt(rangeMatch[5], 10) : 0, endMeridiem)
    if (endMinutes <= startMinutes && !rangeMatch[3] && rangeMatch[6]) {
      // e.g. "11 to 1pm" -> 11am to 1pm
      startMinutes = toMins(parseInt(rangeMatch[1], 10), rangeMatch[2] ? parseInt(rangeMatch[2], 10) : 0, 'am')
    }
    consumed.push(rangeMatch[0].trim())
  }

  // Duration: "for 2 hours" / "for 45 mins"
  const durMatch = lower.match(/\bfor\s+(\d+(?:\.\d+)?)\s*(min|mins|minute|minutes|h|hr|hrs|hour|hours)\b/)
  if (durMatch) {
    const n = parseFloat(durMatch[1])
    durationMinutes = Math.round(durMatch[2].startsWith('h') ? n * 60 : n)
    consumed.push(durMatch[0].trim())
  }

  if (startMinutes === null && durationMinutes !== null) {
    const single = extractTime(lower.replace(durMatch![0], ''))
    if (single.minutes !== null) {
      startMinutes = single.minutes
      consumed.push(...single.consumed)
    }
  }

  return { startMinutes, endMinutes, durationMinutes, consumed }
}

function extractTime(lower: string): { minutes: number | null; consumed: string[] } {
  // Scan all numeric tokens and pick the first valid time (requires "at", ":MM", or "am/pm")
  // so numbers like "20 mins" or "5k" before "at 9pm" don't shadow the clock time.
  const re = /\b(?:(at)\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/g
  for (const m of lower.matchAll(re)) {
    const hasAt = Boolean(m[1])
    const hasColon = Boolean(m[3])
    const hasMeridiem = Boolean(m[4])
    if (!hasAt && !hasColon && !hasMeridiem) continue
    const hour = parseInt(m[2], 10)
    const min = m[3] ? parseInt(m[3], 10) : 0
    if (hour > 23 || min > 59) continue
    return { minutes: toMins(hour, min, m[4]), consumed: [m[0].trim()] }
  }
  return { minutes: null, consumed: [] }
}

function toMins(hour: number, min: number, meridiem?: string): number {
  let h = hour
  if (meridiem === 'pm' && h < 12) h += 12
  if (meridiem === 'am' && h === 12) h = 0
  if (h > 23) h = 23
  return h * 60 + min
}

function inferCategory(lower: string): string {
  if (/\b(study|math|physics|chemistry|biology|exam|revision|homework|assignment|class|lecture|read)\b/.test(lower)) {
    return 'study'
  }
  if (/\b(gym|workout|run|jog|yoga|dentist|doctor|clinic|medicine|health|sleep)\b/.test(lower)) {
    return 'health'
  }
  if (/\b(meeting|sync|standup|report|client|project|email|presentation|work|office)\b/.test(lower)) {
    return 'work'
  }
  if (/\b(buy|grocer|shop|errand|bank|pay|bill|post|pick up)\b/.test(lower)) {
    return 'errands'
  }
  if (/\b(clean|laundry|cook|dinner|lunch|breakfast|home|dishes)\b/.test(lower)) {
    return 'home'
  }
  return 'general'
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
