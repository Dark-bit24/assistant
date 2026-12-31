import { useDataStore } from '../stores/data'
import { notificationService } from './notifications'
import { eventOccursOn, prettyDateLong, prettyTime, timeToMinutes, todayISO } from '../utils/datetime'

/**
 * Reminder engine: checks tasks, events, habits, daily Bible verses,
 * bedtime stretching, regular hydration, and meal-hour reminders every 30s
 * while the app is open, and records missed reminders when the user returns.
 */
let timer: number | null = null

export function startReminderEngine() {
  if (timer !== null) return
  checkAndFire() // run once immediately
  timer = window.setInterval(checkAndFire, 30_000)
}

export function checkRemindersNow() {
  checkAndFire()
}

function fire(
  title: string,
  body: string,
  kind: 'reminder' | 'missed',
  sourceId: string | null,
  action?: { label: string; type: 'water' | 'stretch' },
) {
  const store = useDataStore()
  notificationService.playInApp(title, body, kind, action)
  store.addNotification({ title, body, kind, sourceId })
}

function preferredDayStartMinutes(pref: string): number {
  if (pref === 'early') return 6 * 60
  if (pref === 'evening') return 10 * 60
  return 8 * 60
}

function checkAndFire() {
  const store = useDataStore()
  if (!store.loaded) return
  store.ensureDailyInspiration()

  const now = new Date()
  const today = todayISO()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const alreadyFired = (key: string) => store.notifications.some((n) => n.sourceId === key)

  // ---- Tasks ----
  for (const task of store.tasks) {
    if (task.completed || task.reminderMinutes === null || task.reminderFired) continue
    if (!task.dueDate) continue

    if (task.dueDate === today && task.dueTime) {
      const dueAt = timeToMinutes(task.dueTime) - task.reminderMinutes
      if (nowMinutes >= dueAt) {
        task.reminderFired = true
        store.persist()
        fire(`Task reminder: ${task.title}`, `Due ${prettyTime(task.dueTime)} today`, 'reminder', task.id)
      }
    } else if (task.dueDate === today && !task.dueTime) {
      const morningAt = preferredDayStartMinutes(store.settings.schedulePreference)
      if (nowMinutes >= morningAt) {
        task.reminderFired = true
        store.persist()
        fire(`Task for today: ${task.title}`, `Scheduled for today`, 'reminder', task.id)
      }
    } else if (task.dueDate < today) {
      task.reminderFired = true
      store.persist()
      fire(`Missed: ${task.title}`, `Was due ${prettyDateLong(task.dueDate)}`, 'missed', task.id)
    }
  }

  // ---- Events ----
  for (const ev of store.events) {
    if (!eventOccursOn(ev, today)) continue
    const startMins = timeToMinutes(ev.startTime)
    let endMins = timeToMinutes(ev.endTime)
    if (endMins <= startMins) endMins += 24 * 60

    for (const minsBefore of ev.reminders) {
      const key = `${today}:${minsBefore}`
      if (ev.reminderFiredKeys.includes(key)) continue
      const fireAt = startMins - minsBefore
      if (nowMinutes >= fireAt && nowMinutes < endMins) {
        store.markEventReminderFired(ev.id, key)
        fire(
          `Upcoming: ${ev.title}`,
          `Starts ${prettyTime(ev.startTime)} — ${ev.location || prettyDateLong(today)}`,
          'reminder',
          ev.id,
        )
      } else if (nowMinutes >= endMins) {
        store.markEventReminderFired(ev.id, key)
        fire(`Missed event: ${ev.title}`, `Was scheduled ${prettyTime(ev.startTime)} today`, 'missed', ev.id)
      }
    }
  }

  // ---- Habits with reminder times ----
  for (const habit of store.habits) {
    if (!habit.reminderTime || habit.archived) continue
    if (!habitAppliesToday(habit, today)) continue
    const key = `habit:${habit.id}:${today}`
    if (alreadyFired(key)) continue
    if (nowMinutes >= timeToMinutes(habit.reminderTime)) {
      const doneToday = (store.habitLogs[habit.id] ?? []).includes(today)
      if (!doneToday) {
        fire(`Habit reminder: ${habit.name}`, `Time for your daily habit`, 'reminder', key)
      }
    }
  }

  // ---- Morning Bible Verse ----
  if (store.settings.dailyVersesEnabled && store.settings.morningVerseTime) {
    const key = `verse:morning:${today}`
    const morningMins = timeToMinutes(store.settings.morningVerseTime)
    if (!alreadyFired(key) && nowMinutes >= morningMins && nowMinutes < morningMins + 180) {
      const v = store.todayMorningVerse
      fire(`Morning Verse — ${v.reference}`, v.text, 'reminder', key)
    }
  }

  // ---- Bedtime Bible Verse & Stretching Reminder ----
  if (store.settings.bedtimeTime) {
    const bedMins = timeToMinutes(store.settings.bedtimeTime)
    if (nowMinutes >= bedMins && nowMinutes < bedMins + 180) {
      if (store.settings.dailyVersesEnabled) {
        const vKey = `verse:bedtime:${today}`
        if (!alreadyFired(vKey)) {
          const v = store.todayBedtimeVerse
          fire(`Bedtime Verse — ${v.reference}`, v.text, 'reminder', vKey)
        }
      }
      if (store.settings.stretchingReminderEnabled) {
        const sKey = `stretch:bedtime:${today}`
        if (!alreadyFired(sKey)) {
          fire(
            'Time to stretch before sleep',
            'Take 5 minutes for gentle stretching to relax your body before bed.',
            'reminder',
            sKey,
            { label: 'Start Stretch', type: 'stretch' },
          )
        }
      }
    }
  }

  // ---- Regular Hydration Reminders ----
  const waterInterval = store.settings.waterIntervalMinutes
  if (waterInterval > 0) {
    const wakeMins = store.settings.morningVerseTime ? timeToMinutes(store.settings.morningVerseTime) : 7 * 60
    const bedMins = store.settings.bedtimeTime ? timeToMinutes(store.settings.bedtimeTime) : 22 * 60
    if (nowMinutes >= wakeMins && nowMinutes <= bedMins) {
      const slot = Math.floor((nowMinutes - wakeMins) / waterInterval)
      if (slot >= 1) {
        const key = `water:${today}:${slot}`
        if (!alreadyFired(key)) {
          const glasses = store.meals[today]?.waterGlasses ?? 0
          fire(
            'Hydration reminder',
            `Drink a glass of water to stay hydrated (${glasses}/8 today).`,
            'reminder',
            key,
            { label: '+1 Water', type: 'water' },
          )
        }
      }
    }
  }

  // ---- Eating-Window Reminders (so you don't starve yourself) ----
  for (const mealTime of store.settings.mealTimes ?? []) {
    const mins = timeToMinutes(mealTime)
    const key = `meal:${today}:${mealTime}`
    if (!alreadyFired(key) && nowMinutes >= mins && nowMinutes < mins + 90) {
      fire(
        'Time to eat',
        `Scheduled meal window (${prettyTime(mealTime)}) — fuel your body so you don't get too hungry.`,
        'reminder',
        key,
      )
    }
  }
}

function habitAppliesToday(habit: { frequency: string; weekdays: number[] }, iso: string): boolean {
  if (habit.frequency === 'daily') return true
  const wd = new Date(iso + 'T00:00:00').getDay()
  if (habit.frequency === 'weekdays') return wd >= 1 && wd <= 5
  return habit.weekdays.includes(wd)
}
