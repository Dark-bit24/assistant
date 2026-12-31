import { getTone } from '../constants/tones'

/**
 * Notification delivery abstraction.
 *
 * Platform reality: browsers cannot force a custom sound on native OS
 * notifications. Windows/Android notification sounds are controlled by the
 * OS and system settings, not by the web app. So:
 *  - In-app notifications: we play the user's chosen tone ourselves (full control)
 *    and show an interactive in-app toast banner.
 *  - Browser notifications: we request permission and show native toasts; the OS
 *    decides the sound.
 */

type PermissionState = 'granted' | 'denied' | 'default' | 'unsupported'

export interface InAppToast {
  id: string
  title: string
  body: string
  kind: 'reminder' | 'missed' | 'system'
  actionLabel?: string
  actionType?: 'water' | 'stretch'
}

type ToastListener = (toast: InAppToast) => void

let currentToneId = 'gentle-bell'
let soundsEnabled = true
let audioContext: AudioContext | null = null
const toastListeners = new Set<ToastListener>()

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioContext = new Ctor()
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume()
  }
  return audioContext
}

function playTone(toneId: string) {
  const ctx = getAudioContext()
  if (!ctx) return

  const now = ctx.currentTime
  // Each tone is a small original motif synthesized locally — no external assets.
  const motifs: Record<string, { freq: number; start: number; dur: number; type: OscillatorType }[]> = {
    'gentle-bell': [
      { freq: 880, start: 0, dur: 0.5, type: 'sine' },
      { freq: 1320, start: 0.05, dur: 0.4, type: 'sine' },
    ],
    'soft-chime': [
      { freq: 1047, start: 0, dur: 0.3, type: 'triangle' },
      { freq: 1568, start: 0.25, dur: 0.35, type: 'triangle' },
    ],
    'digital-pulse': [
      { freq: 1200, start: 0, dur: 0.08, type: 'square' },
      { freq: 1200, start: 0.18, dur: 0.08, type: 'square' },
    ],
    'classic-alert': [
      { freq: 660, start: 0, dur: 0.15, type: 'sawtooth' },
      { freq: 660, start: 0.2, dur: 0.2, type: 'sawtooth' },
    ],
    'morning-reminder': [
      { freq: 523, start: 0, dur: 0.2, type: 'sine' },
      { freq: 659, start: 0.18, dur: 0.2, type: 'sine' },
      { freq: 784, start: 0.36, dur: 0.35, type: 'sine' },
    ],
  }
  const motif = motifs[toneId] ?? motifs['gentle-bell']

  for (const note of motif) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = note.type
    osc.frequency.value = note.freq
    gain.gain.setValueAtTime(0.0001, now + note.start)
    gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + note.start)
    osc.stop(now + note.start + note.dur + 0.05)
  }
}

export const notificationService = {
  configure(options: { toneId?: string; soundsEnabled?: boolean }) {
    if (options.toneId !== undefined) currentToneId = options.toneId
    if (options.soundsEnabled !== undefined) soundsEnabled = options.soundsEnabled
  },

  /** Unlock Web Audio on first user gesture so scheduled reminders can play sound. */
  unlockAudio() {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume()
    }
  },

  onToast(listener: ToastListener): () => void {
    toastListeners.add(listener)
    return () => toastListeners.delete(listener)
  },

  /** True when the browser supports the Notification API at all. */
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window
  },

  permission(): PermissionState {
    if (!this.isSupported()) return 'unsupported'
    return Notification.permission as PermissionState
  },

  /** Must be called from a user gesture (e.g. onboarding button). */
  async requestPermission(): Promise<PermissionState> {
    if (!this.isSupported()) return 'unsupported'
    try {
      return (await Notification.requestPermission()) as PermissionState
    } catch {
      return 'denied'
    }
  },

  /** Show a browser notification (OS decides the sound — cannot be overridden). */
  showBrowserNotification(title: string, body?: string): boolean {
    if (!this.isSupported() || Notification.permission !== 'granted') return false
    try {
      new Notification(title, { body, icon: '/favicon.svg', badge: '/favicon.svg' })
      return true
    } catch {
      return false
    }
  },

  /** In-app notification: plays chosen tone, shows toast banner, and fires native notification if granted. */
  playInApp(
    title: string,
    body = '',
    kind: InAppToast['kind'] = 'reminder',
    action?: { label: string; type: 'water' | 'stretch' },
  ): boolean {
    if (soundsEnabled) playTone(currentToneId)
    const toast: InAppToast = {
      id: crypto.randomUUID(),
      title,
      body,
      kind,
      actionLabel: action?.label,
      actionType: action?.type,
    }
    for (const listener of toastListeners) {
      listener(toast)
    }
    return this.showBrowserNotification(title, body)
  },

  previewTone(toneId: string) {
    playTone(toneId)
  },

  toneName(toneId: string): string {
    return getTone(toneId)?.name ?? 'Unknown tone'
  },
}
