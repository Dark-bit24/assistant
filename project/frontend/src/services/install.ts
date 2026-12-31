import { ref } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null)
export const canInstallPwa = ref(false)
export const isInstalledPwa = ref(false)

let initialized = false

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  if (window.matchMedia?.('(display-mode: standalone)').matches) {
    isInstalledPwa.value = true
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt.value = e as BeforeInstallPromptEvent
    canInstallPwa.value = true
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    canInstallPwa.value = false
    isInstalledPwa.value = true
  })
}

export async function promptInstallPwa(): Promise<boolean> {
  const evt = deferredPrompt.value
  if (!evt) return false
  await evt.prompt()
  const { outcome } = await evt.userChoice
  if (outcome === 'accepted') {
    deferredPrompt.value = null
    canInstallPwa.value = false
    return true
  }
  return false
}
