import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types'

interface AuthState {
  user: User | null
  token: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  needsOnboarding: boolean
  setAuth: (user: User, token: string, refreshToken?: string, needsOnboarding?: boolean) => void
  completeOnboarding: () => void
  logout: () => void
  updateUser: (user: Partial<User>) => void
}

const hasValidJwt = (token: string | null | undefined): token is string =>
  typeof token === 'string' && token.split('.').length === 3 && !token.startsWith('demo-')

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      needsOnboarding: false,
      setAuth: (user, token, refreshToken, needsOnboarding = false) => {
        if (!token || token.startsWith('demo-')) {
          set({
            user: null,
            token: null,
            refreshToken: null,
            isAuthenticated: false,
            needsOnboarding: false,
          })
          return
        }
        set({
          user,
          token,
          refreshToken: refreshToken || null,
          isAuthenticated: true,
          needsOnboarding,
        })
      },
      completeOnboarding: () => set({ needsOnboarding: false }),
      logout: () =>
        set({
          user: null,
          token: null,
          refreshToken: null,
          isAuthenticated: false,
          needsOnboarding: false,
        }),
      updateUser: (updated) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updated } : null,
        })),
    }),
    {
      name: 'saanssaathi-auth',
      onRehydrateStorage: () => (state) => {
        if (state && !hasValidJwt(state.token)) {
          state.logout()
        }
      },
    }
  )
)
