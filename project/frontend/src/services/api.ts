import axios from 'axios'

const TOKEN_KEY = 'lifeos_auth_token'

export const apiClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || '/api/v1',
  timeout: 5000,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export interface ApiUser {
  id: string
  email: string
  displayName: string
  timezone: string
  schedulePreference?: string
  hasCompletedOnboarding: boolean
}

export interface AuthResponse {
  token: string
  user: ApiUser
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await apiClient.get<{ status: string }>('/health')
    return res.data?.status === 'ok'
  } catch {
    return false
  }
}

export async function registerAccount(
  email: string,
  password: string,
  displayName: string,
): Promise<AuthResponse> {
  const res = await apiClient.post<AuthResponse>('/auth/register', {
    email,
    password,
    display_name: displayName,
  })
  setAuthToken(res.data.token)
  return res.data
}

export async function loginAccount(email: string, password: string): Promise<AuthResponse> {
  const res = await apiClient.post<AuthResponse>('/auth/login', { email, password })
  setAuthToken(res.data.token)
  return res.data
}

export async function googleLoginAccount(credential: string): Promise<AuthResponse> {
  const res = await apiClient.post<AuthResponse>('/auth/google', { credential })
  setAuthToken(res.data.token)
  return res.data
}

export async function fetchMe(): Promise<ApiUser> {
  const res = await apiClient.get<ApiUser>('/auth/me')
  return res.data
}

export async function syncOnboarding(payload: {
  displayName: string
  timezone: string
  schedulePreference: string
  toneId: string
  soundsEnabled: boolean
  browserNotificationsEnabled: boolean
  defaultReminderMinutes: number
}): Promise<ApiUser> {
  const res = await apiClient.post<ApiUser>('/onboarding/complete', payload)
  return res.data
}

export async function syncProfile(payload: {
  displayName?: string
  timezone?: string
  schedulePreference?: string
}): Promise<ApiUser> {
  const res = await apiClient.put<ApiUser>('/users/me', payload)
  return res.data
}

export async function syncNotificationPrefs(payload: {
  soundsEnabled?: boolean
  selectedToneId?: string
  browserNotificationsEnabled?: boolean
  defaultReminderMinutes?: number
}) {
  const res = await apiClient.put('/preferences/notifications', payload)
  return res.data
}

export async function pullRemoteSnapshot(): Promise<{ data: Record<string, unknown> | null; updatedAt: string | null }> {
  const res = await apiClient.get<{ data: Record<string, unknown> | null; updatedAt: string | null }>('/sync')
  return res.data
}

export async function pushRemoteSnapshot(data: Record<string, unknown>): Promise<{ updatedAt: string }> {
  const res = await apiClient.put<{ updatedAt: string }>('/sync', { data })
  return res.data
}

export interface AiStatusResponse {
  configured: boolean
  provider: string | null
  model: string | null
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  try {
    const res = await apiClient.get<AiStatusResponse>('/ai/status')
    return res.data
  } catch {
    return { configured: false, provider: null, model: null }
  }
}

export async function callGeminiAi<T = Record<string, unknown>>(payload: {
  task: 'brain_dump' | 'study_plan' | 'outfit' | 'workout' | 'triage' | 'coaching' | 'daily_inspiration'
  prompt: string
  context: Record<string, unknown>
  max_output_tokens?: number
}): Promise<T> {
  const res = await apiClient.post<{ task: string; result: T }>('/ai/generate', payload, {
    timeout: 25000,
  })
  return res.data.result
}
