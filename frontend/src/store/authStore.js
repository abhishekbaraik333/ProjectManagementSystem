import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../api/client'

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      register: async (userData) => {
        set({ isLoading: true, error: null })
        try {
          const res = await api.post('/auth/register', userData)
          set({ isLoading: false })
          return { success: true, data: res.data }
        } catch (err) {
          const message = err.response?.data?.message || 'Registration failed'
          set({ isLoading: false, error: message })
          return { success: false, error: message }
        }
      },

      login: async (credentials) => {
        set({ isLoading: true, error: null })
        try {
          const res = await api.post('/auth/login', credentials)
          const { user, accessToken } = res.data.data
          localStorage.setItem('accessToken', accessToken)
          set({ user, accessToken, isAuthenticated: true, isLoading: false })
          return { success: true }
        } catch (err) {
          const message = err.response?.data?.message || 'Login failed'
          const isUnverified =
            err.response?.status === 403 ||
            message.toLowerCase().includes('verify your email')
          set({ isLoading: false, error: message })
          return { success: false, error: message, isUnverified }
        }
      },

      logout: async () => {
        try {
          await api.post('/auth/logout')
        } finally {
          localStorage.removeItem('accessToken')
          set({ user: null, accessToken: null, isAuthenticated: false })
        }
      },

      verifyEmail: async (token) => {
        set({ isLoading: true, error: null })
        try {
          const res = await api.get(`/auth/verify-email/${token}`)
          const currentUser = get().user
          if (currentUser) {
            set({ user: { ...currentUser, isEmailVerified: true } })
          }
          set({ isLoading: false })
          return {
            success: true,
            data: res.data,
            alreadyVerified: !!res.data?.data?.alreadyVerified,
            message: res.data?.message,
          }
        } catch (err) {
          const message =
            err.response?.data?.message ||
            'Email verification failed. The link may be invalid or expired.'
          const isAlreadyVerified =
            message.toLowerCase().includes('already verified')
          set({ isLoading: false, error: message })
          return {
            success: isAlreadyVerified,
            alreadyVerified: isAlreadyVerified,
            error: message,
          }
        }
      },

      resendVerificationEmail: async (email) => {
        try {
          const payload = email ? { email } : {}
          const res = await api.post('/auth/resend-email-verification', payload)
          return {
            success: true,
            message: res.data?.message || 'Verification email sent successfully',
          }
        } catch (err) {
          const message =
            err.response?.data?.message || 'Failed to resend verification email'
          return { success: false, error: message }
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

export default useAuthStore
