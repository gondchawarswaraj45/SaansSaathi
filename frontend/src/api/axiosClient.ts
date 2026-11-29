import axios from 'axios'
import { useAuthStore } from '@/store/authStore'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'

export const axiosClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

const isValidJwtFormat = (token: string | null): token is string =>
  typeof token === 'string' && token.split('.').length === 3 && !token.startsWith('demo-')

// Attach JWT access token to requests
axiosClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    if (isValidJwtFormat(token)) {
      if (config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } else {
      useAuthStore.getState().logout()
    }
  }
  return config
})

// Handle 401 unauthorized errors
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear stale/expired session without breaking public pages
      useAuthStore.getState().logout()
    }
    return Promise.reject(error)
  }
)
