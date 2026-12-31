<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDataStore } from '../../stores/data'
import type { ClothingItem } from '../../types'

const store = useDataStore()

const categoryLabels: Record<ClothingItem['category'], string> = {
  shirts: 'Shirts',
  trousers: 'Trousers',
  shoes: 'Shoes',
  jackets: 'Jackets',
  accessories: 'Accessories',
}
const categories = Object.keys(categoryLabels) as ClothingItem['category'][]

const filter = ref<'all' | ClothingItem['category']>('all')

const showForm = ref(false)
const form = ref({
  name: '', category: 'shirts' as ClothingItem['category'], color: '', occasion: '', description: '', photo: null as string | null,
})

function openNew() {
  form.value = { name: '', category: 'shirts', color: '', occasion: '', description: '', photo: null }
  showForm.value = true
}

function onPhotoChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  // Read locally as a data URL — nothing is uploaded anywhere.
  const reader = new FileReader()
  reader.onload = () => { form.value.photo = reader.result as string }
  reader.readAsDataURL(file)
}

function save() {
  if (!form.value.name.trim()) return
  store.addClothing({
    name: form.value.name.trim(),
    category: form.value.category,
    color: form.value.color.trim(),
    occasion: form.value.occasion.trim(),
    description: form.value.description.trim(),
    photo: form.value.photo,
  })
  showForm.value = false
}

const filtered = computed(() =>
  filter.value === 'all' ? store.clothing : store.clothing.filter((c) => c.category === filter.value)
)
const countFor = (cat: ClothingItem['category']) => store.clothing.filter((c) => c.category === cat).length
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="flex gap-1 bg-surface-100 rounded-xl p-1 overflow-x-auto">
        <button
          class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          :class="filter === 'all' ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-700'"
          @click="filter = 'all'"
        >All ({{ store.clothing.length }})</button>
        <button
          v-for="cat in categories"
          :key="cat"
          class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          :class="filter === cat ? 'bg-white text-surface-900 shadow-sm' : 'text-surface-500 hover:text-surface-700'"
          @click="filter = cat"
        >{{ categoryLabels[cat] }} ({{ countFor(cat) }})</button>
      </div>
      <button class="btn-primary sm:ml-auto shrink-0" @click="openNew">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
        Add item
      </button>
    </div>

    <p v-if="!filtered.length" class="card py-12 text-center text-sm text-surface-400">
      No items{{ filter !== 'all' ? ' in this category' : ' yet' }}. Add your clothing with a photo, color, and occasion.
    </p>

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      <div v-for="item in filtered" :key="item.id" class="card overflow-hidden group">
        <div class="aspect-square bg-surface-100 relative">
          <img v-if="item.photo" :src="item.photo" :alt="item.name" class="w-full h-full object-cover" />
          <div v-else class="w-full h-full flex items-center justify-center text-surface-300">
            <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 3l3 3 3-3 4 3-2 3v12H7V9L5 6l4-3z" /></svg>
          </div>
          <button
            class="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 text-surface-400 hover:text-red-500 shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            title="Remove item"
            @click="store.deleteClothing(item.id)"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="p-3">
          <p class="text-sm font-medium text-surface-900 truncate">{{ item.name }}</p>
          <p class="text-xs text-surface-400 mt-0.5">
            {{ categoryLabels[item.category] }}<template v-if="item.color"> · {{ item.color }}</template>
          </p>
          <p v-if="item.occasion" class="text-[11px] text-primary-600 mt-1">{{ item.occasion }}</p>
        </div>
      </div>
    </div>

    <div class="card p-4 bg-surface-50 border-surface-200 text-xs text-surface-500">
      Outfit recommendations based on your wardrobe, occasion, and weather are planned for a later
      phase — automatic photo recognition is not active; details you enter are stored as-is.
    </div>

    <!-- Add form -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showForm" class="fixed inset-0 z-50 bg-surface-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" @click.self="showForm = false">
          <div class="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
            <h3 class="text-lg font-semibold text-surface-900 mb-4">Add clothing item</h3>
            <form @submit.prevent="save" class="space-y-4">
              <div>
                <label class="label">Photo <span class="text-surface-400 font-normal">(optional, stored on this device)</span></label>
                <input type="file" accept="image/*" class="input" @change="onPhotoChange" />
              </div>
              <div>
                <label class="label">Name</label>
                <input v-model="form.name" type="text" required class="input" placeholder="e.g. Blue oxford shirt" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="label">Category</label>
                  <select v-model="form.category" class="input">
                    <option v-for="cat in categories" :key="cat" :value="cat">{{ categoryLabels[cat] }}</option>
                  </select>
                </div>
                <div>
                  <label class="label">Color</label>
                  <input v-model="form.color" type="text" class="input" placeholder="e.g. Navy" />
                </div>
              </div>
              <div>
                <label class="label">Occasion</label>
                <input v-model="form.occasion" type="text" class="input" placeholder="e.g. Work, casual, formal" />
              </div>
              <div>
                <label class="label">Description <span class="text-surface-400 font-normal">(optional)</span></label>
                <textarea v-model="form.description" rows="2" class="input" />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button type="button" class="btn-secondary" @click="showForm = false">Cancel</button>
                <button type="submit" class="btn-primary">Add item</button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
