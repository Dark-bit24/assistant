<script setup lang="ts">
import { onMounted } from 'vue'
import { canInstallPwa, initPwaInstall, promptInstallPwa } from '../services/install'

onMounted(() => {
  initPwaInstall()
})
</script>

<template>
  <div class="min-h-screen bg-surface-50 flex flex-col">
    <!-- Hero -->
    <header class="max-w-5xl w-full mx-auto px-4 md:px-8 py-6 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-9 h-9 rounded-xl bg-primary-600 flex items-center justify-center">
          <svg class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <span class="text-xl font-semibold text-surface-900">Cove</span>
      </div>
      <div class="flex gap-3">
        <RouterLink to="/dashboard" class="btn-primary">Open app</RouterLink>
      </div>
    </header>

    <main class="flex-1 flex items-center">
      <div class="max-w-5xl w-full mx-auto px-4 md:px-8 py-16 text-center">
        <h1 class="text-4xl md:text-5xl font-semibold text-surface-900 tracking-tight max-w-2xl mx-auto leading-tight">
          Your personal life, intelligently organized
        </h1>
      <p class="mt-5 text-lg text-surface-500 max-w-xl mx-auto">
          Tasks, calendar, habits, workouts, study planning — one clean assistant,
          private to you and stored on your own device.
        </p>
        <div class="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <RouterLink to="/dashboard" class="btn-primary px-6 py-3 text-base">Open Cove</RouterLink>
          <button v-if="canInstallPwa" type="button" class="btn-secondary px-6 py-3 text-base" @click="promptInstallPwa">
            Install app
          </button>
          <a href="/Cove-Setup.exe" download="Cove-Setup.exe" class="btn-secondary px-6 py-3 text-base">
            Download Windows setup (.exe)
          </a>
        </div>
        <p class="mt-3 text-xs text-surface-400">
          On Windows, if SmartScreen appears for the local installer, click <strong>More info → Run anyway</strong> (or use <strong>Install app</strong> above when available).
        </p>

        <div class="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          <div class="card p-5">
            <h3 class="font-medium text-surface-900 mb-1">Plan your day</h3>
            <p class="text-sm text-surface-500">Tasks, events, and smart reminders that follow your local time.</p>
          </div>
          <div class="card p-5">
            <h3 class="font-medium text-surface-900 mb-1">Build routines</h3>
            <p class="text-sm text-surface-500">Habits, workouts, and study sessions with gentle, positive tracking.</p>
          </div>
          <div class="card p-5">
            <h3 class="font-medium text-surface-900 mb-1">Own your data</h3>
            <p class="text-sm text-surface-500">Installable as an app, works offline, and syncs when you're back online.</p>
          </div>
        </div>
      </div>
    </main>

    <footer class="border-t border-surface-200 py-6 text-center text-sm text-surface-400">
      Cove keeps the same account on the website and the Windows app.
    </footer>
  </div>
</template>
