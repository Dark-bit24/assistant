<script setup lang="ts">
export interface Props {
  tones: {
    id: string
    name: string
    description: string
  }[]
  modelValue: string
  selectedToneId: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'preview', toneId: string): void
  (e: 'select', toneId: string): void
}>()
</script>

<template>
  <div class="space-y-3">
    <div
      v-for="tone in props.tones"
      :key="tone.id"
      class="card p-4 flex items-center gap-4 cursor-pointer transition-all duration-150 hover:shadow-card-hover"
      :class="props.modelValue === tone.id ? 'ring-2 ring-primary-500 border-primary-300' : ''"
      @click="emit('select', tone.id)"
      role="radio"
      :aria-checked="props.modelValue === tone.id"
      tabindex="0"
      @keydown.enter="emit('select', tone.id)"
      @keydown.space.prevent="emit('select', tone.id)"
    >
      <button
        type="button"
        class="w-11 h-11 shrink-0 rounded-full flex items-center justify-center transition-colors"
        :class="props.modelValue === tone.id ? 'bg-primary-600 text-white' : 'bg-surface-100 text-surface-600 hover:bg-surface-200'"
        :aria-label="`Preview ${tone.name}`"
        @click.stop="emit('preview', tone.id)"
      >
        <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M6.3 2.8A1 1 0 004 3.6v12.8a1 1 0 002.3.8l5.2-4.2h3a2 2 0 002-2v-2a2 2 0 00-2-2h-3L6.3 2.8z" />
        </svg>
      </button>

      <div class="flex-1 min-w-0">
        <p class="font-medium text-surface-900">{{ tone.name }}</p>
        <p class="text-sm text-surface-500">{{ tone.description }}</p>
      </div>

      <span
        v-if="props.selectedToneId === tone.id && props.modelValue !== tone.id"
        class="text-xs font-medium text-accent-700 bg-accent-50 border border-accent-200 rounded-full px-2.5 py-1 shrink-0"
      >
        Current
      </span>

      <span
        v-if="props.modelValue === tone.id"
        class="w-6 h-6 shrink-0 rounded-full bg-primary-600 flex items-center justify-center"
      >
        <svg class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </span>
    </div>
  </div>
</template>
