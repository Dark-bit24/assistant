<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDataStore } from '../../stores/data'
import { prettyDateLong, prettyTime, todayISO } from '../../utils/datetime'

const store = useDataStore()
const today = todayISO()
const date = ref(today)

const meal = computed(() => store.getMeal(date.value))
const local = ref({ ...meal.value })

function loadDay() {
  local.value = { ...store.getMeal(date.value) }
}
watch(() => [date.value, store.loaded], () => {
  loadDay()
})

function save() {
  store.saveMeal(date.value, { ...local.value })
}

function addWater() {
  local.value.waterGlasses = Math.min(12, local.value.waterGlasses + 1)
  save()
}
function removeWater() {
  local.value.waterGlasses = Math.max(0, local.value.waterGlasses - 1)
  save()
}

const weekDays = computed(() => {
  const out: string[] = []
  const d = new Date(today + 'T00:00:00')
  for (let i = 6; i >= 0; i--) {
    const x = new Date(d)
    x.setDate(x.getDate() - i)
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`)
  }
  return out
})
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col sm:flex-row sm:items-center gap-3">
      <input v-model="date" type="date" class="input sm:max-w-56" @change="loadDay" />
      <p class="text-sm text-surface-500">{{ prettyDateLong(date) }}</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Water -->
      <div class="card p-5 flex flex-col">
        <h3 class="font-semibold text-surface-900 mb-1">Water intake</h3>
        <p class="text-xs text-surface-500 mb-4">
          Regular reminders help keep your body hydrated throughout the day.
          <template v-if="store.settings.waterIntervalMinutes > 0">
            Reminding every {{ store.settings.waterIntervalMinutes }} min.
          </template>
        </p>
        <div class="flex flex-wrap gap-2 mb-4">
          <div
            v-for="i in 8"
            :key="i"
            class="w-9 h-12 rounded-lg border-2 transition-colors"
            :class="i <= local.waterGlasses ? 'bg-primary-200 border-primary-400' : 'bg-surface-50 border-surface-200'"
          />
        </div>
        <p class="text-sm text-surface-600 mb-4">
          {{ local.waterGlasses }} of 8 glasses {{ local.waterGlasses >= 8 ? '— daily goal reached!' : '' }}
        </p>
        <div class="flex gap-2 mt-auto">
          <button class="btn-secondary flex-1" @click="removeWater">− Glass</button>
          <button class="btn-primary flex-1" @click="addWater">+ Glass</button>
        </div>
      </div>

      <!-- Meal-time reminder schedule (no food logging) -->
      <div class="card p-5 flex flex-col">
        <h3 class="font-semibold text-surface-900 mb-1">Eating-window reminders</h3>
        <p class="text-xs text-surface-500 mb-4">
          Gentle nudges based on your preferred eating hours so you never starve yourself while busy.
        </p>
        <div v-if="store.settings.mealTimes.length" class="space-y-2 mb-4">
          <div
            v-for="t in store.settings.mealTimes"
            :key="t"
            class="flex items-center justify-between p-3 rounded-xl bg-surface-50 border border-surface-200 text-sm"
          >
            <span class="font-medium text-surface-800">Time to eat</span>
            <span class="text-primary-700 font-semibold">{{ prettyTime(t) }}</span>
          </div>
        </div>
        <p v-else class="text-sm text-surface-400 mb-4">No meal reminder hours configured yet.</p>
        <RouterLink to="/settings/notifications" class="btn-secondary text-sm text-center mt-auto">
          Edit routine &amp; hydration times
        </RouterLink>
      </div>
    </div>

    <!-- Last 7 days hydration -->
    <div class="card p-5">
      <h3 class="font-semibold text-surface-900 mb-3">Last 7 days hydration</h3>
      <div class="grid grid-cols-7 gap-2">
        <div v-for="iso in weekDays" :key="iso" class="text-center">
          <p class="text-[11px] text-surface-400 mb-1.5">{{ new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }) }}</p>
          <div class="flex justify-center gap-0.5 mb-1">
            <span
              v-for="i in 8"
              :key="i"
              class="w-1.5 h-4 rounded-sm"
              :class="i <= (store.meals[iso]?.waterGlasses ?? 0) ? 'bg-primary-300' : 'bg-surface-100'"
            />
          </div>
          <p class="text-[10px] text-surface-400">{{ store.meals[iso]?.waterGlasses ?? 0 }}/8</p>
        </div>
      </div>
    </div>
  </div>
</template>
