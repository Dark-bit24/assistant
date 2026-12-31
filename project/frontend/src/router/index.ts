import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import { useDataStore } from '../stores/data'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/onboarding', name: 'onboarding', component: () => import('../views/onboarding/OnboardingLayout.vue') },
  { path: '/dashboard', name: 'dashboard', component: () => import('../views/DashboardView.vue') },
  {
    path: '/tasks',
    name: 'tasks',
    component: () => import('../views/tasks/TasksView.vue'),
  },
  {
    path: '/calendar',
    name: 'calendar',
    component: () => import('../views/calendar/CalendarView.vue'),
  },
  {
    path: '/habits',
    name: 'habits',
    component: () => import('../views/habits/HabitsView.vue'),
  },
  {
    path: '/workouts',
    name: 'workouts',
    component: () => import('../views/workouts/WorkoutsView.vue'),
  },
  {
    path: '/study',
    name: 'study',
    component: () => import('../views/study/StudyView.vue'),
  },
  {
    path: '/meals',
    name: 'meals',
    component: () => import('../views/meals/MealsView.vue'),
  },
  {
    path: '/personal',
    name: 'personal',
    component: () => import('../views/personal/PersonalView.vue'),
  },
  {
    path: '/assistant',
    name: 'assistant',
    component: () => import('../views/assistant/AssistantView.vue'),
  },
  {
    path: '/settings',
    component: () => import('../views/settings/SettingsLayout.vue'),
    children: [
      { path: '', redirect: { name: 'settings-profile' } },
      { path: 'profile', name: 'settings-profile', component: () => import('../views/settings/ProfileSettings.vue') },
      { path: 'notifications', name: 'settings-notifications', component: () => import('../views/settings/NotificationSettings.vue') },
      { path: 'data', name: 'settings-data', component: () => import('../views/settings/DataSettings.vue') },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const store = useDataStore()
  if (!store.loaded) {
    await store.load()
  }
  const publicRoutes = new Set(['home', 'onboarding', 'not-found'])
  if (!store.settings.onboarded && !publicRoutes.has(String(to.name))) {
    return { name: 'onboarding' }
  }
  if (store.settings.onboarded && to.name === 'onboarding') {
    return { name: 'dashboard' }
  }
})

export default router
