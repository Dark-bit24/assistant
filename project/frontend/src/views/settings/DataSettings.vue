<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'

const store = useDataStore()

const confirmReset = ref(false)
const exported = ref(false)
const importStatus = ref('')
const importError = ref('')

function exportData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    data: JSON.parse(JSON.stringify({ ...store.$state, loaded: undefined })),
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cove-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
  exported.value = true
  setTimeout(() => (exported.value = false), 3000)
}

async function importData(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  importError.value = ''
  importStatus.value = ''
  try {
    const text = await file.text()
    const parsed = JSON.parse(text)
    const data = parsed?.data ?? parsed
    if (!data || typeof data !== 'object' || !data.settings) {
      throw new Error('Invalid LifeOS backup file.')
    }
    store.importSnapshot(data)
    importStatus.value = 'Backup restored successfully.'
  } catch (err) {
    importError.value = err instanceof Error ? err.message : 'Failed to import backup.'
  } finally {
    input.value = ''
  }
}

function resetAll() {
  store.resetAll()
  window.location.href = '/onboarding'
}

const counts = computed(() => [
  { label: 'Tasks', value: store.tasks.length },
  { label: 'Events', value: store.events.length },
  { label: 'Habits', value: store.habits.length },
  { label: 'Workout plans', value: store.workoutPlans.length },
  { label: 'Workout sessions', value: store.workoutSessions.length },
  { label: 'Subjects', value: store.subjects.length },
  { label: 'Study sessions', value: store.studySessions.length },
  { label: 'Goals', value: store.goals.length },
  { label: 'Notes', value: store.notes.length },
  { label: 'Saved quotes', value: store.quotes.length },
  { label: 'Reflections', value: store.reflections.length },
])
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Your data</h2>
      <p class="text-sm text-surface-500 mb-5">
        Everything is stored locally on this device. Counts by module:
      </p>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div v-for="c in counts" :key="c.label" class="p-3 bg-surface-50 border border-surface-200 rounded-xl text-center">
          <p class="text-lg font-semibold text-surface-900">{{ c.value }}</p>
          <p class="text-[11px] text-surface-400">{{ c.label }}</p>
        </div>
      </div>
    </section>

    <section class="card p-6">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Export &amp; backup</h2>
      <p class="text-sm text-surface-500 mb-4">Download all your data as a JSON file or restore from a previous backup.</p>
      <div class="flex flex-wrap items-center gap-3">
        <button class="btn-primary" @click="exportData">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          Download backup
        </button>
        <label class="btn-secondary cursor-pointer">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
          Restore backup
          <input type="file" accept="application/json" class="hidden" @change="importData" />
        </label>
      </div>
      <p v-if="exported" class="text-sm text-accent-700 mt-3">Backup downloaded.</p>
      <p v-if="importStatus" class="text-sm text-accent-700 mt-3">{{ importStatus }}</p>
      <p v-if="importError" class="text-sm text-red-600 mt-3">{{ importError }}</p>
    </section>

    <section class="card p-6 border-red-200">
      <h2 class="text-lg font-semibold text-surface-900 mb-1">Reset app</h2>
      <p class="text-sm text-surface-500 mb-4">Permanently erase all locally stored LifeOS data on this device and start over. This cannot be undone.</p>
      <button v-if="!confirmReset" class="btn bg-red-600 text-white hover:bg-red-700" @click="confirmReset = true">Reset everything</button>
      <div v-else class="flex gap-2">
        <button class="btn bg-red-600 text-white hover:bg-red-700" @click="resetAll">Yes, erase everything</button>
        <button class="btn-secondary" @click="confirmReset = false">Cancel</button>
      </div>
    </section>
  </div>
</template>
