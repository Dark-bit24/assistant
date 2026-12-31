export interface NotificationTone {
  id: string
  name: string
  description: string
  fileName: string
}

export const notificationTones: NotificationTone[] = [
  {
    id: 'gentle-bell',
    name: 'Gentle Bell',
    description: 'A soft, warm bell tone for calm, unobtrusive reminders.',
    fileName: 'gentle-bell.wav',
  },
  {
    id: 'soft-chime',
    name: 'Soft Chime',
    description: 'Two light chime notes, ideal for events and calendar alerts.',
    fileName: 'soft-chime.wav',
  },
  {
    id: 'digital-pulse',
    name: 'Digital Pulse',
    description: 'A crisp modern pulse with a subtle futuristic feel.',
    fileName: 'digital-pulse.wav',
  },
  {
    id: 'classic-alert',
    name: 'Classic Alert',
    description: 'A familiar short alert you will not miss, even in noisy rooms.',
    fileName: 'classic-alert.wav',
  },
  {
    id: 'morning-reminder',
    name: 'Morning Reminder',
    description: 'A rising three-note motif to start the day with energy.',
    fileName: 'morning-reminder.wav',
  },
]

export function getTone(id: string): NotificationTone | undefined {
  return notificationTones.find((tone) => tone.id === id)
}
