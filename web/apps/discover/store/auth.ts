'use client'

import { create } from 'zustand'
import type { UserProfile } from '@orange-tv/shared'
import {
  clientApi,
  clearTokens,
  getToken,
  isAuthSessionExpired,
  registerTokenListener,
  setToken as persistAccessToken,
  setRefreshToken as persistRefreshToken,
} from '@/lib/api'
import { ensureClientApiOrigin } from '@/lib/api-origin'

interface AuthState {
  token: string | null
  profile: UserProfile | null
  ready: boolean
  completeLogin: (accessToken: string, refreshToken: string, profile: UserProfile) => void
  loadProfile: () => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  profile: null,
  ready: false,
  completeLogin: (accessToken, refreshToken, profile) => {
    persistAccessToken(accessToken)
    persistRefreshToken(refreshToken)
    set({ token: accessToken, profile })
  },
  loadProfile: async () => {
    ensureClientApiOrigin()
    const token = getToken()
    if (!token) {
      clearTokens()
      set({ token: null, profile: null, ready: true })
      return
    }
    set({ token })
    try {
      const res = await clientApi.profile()
      set({ profile: res.data || null, ready: true })
    } catch (err) {
      if (isAuthSessionExpired(err)) {
        clearTokens()
        set({ token: null, profile: null, ready: true })
        return
      }
      set({ ready: true })
    }
  },
  logout: () => {
    clearTokens()
    set({ token: null, profile: null })
  },
}))

registerTokenListener((tokens) => {
  if (tokens) {
    // Keep existing profile on silent refresh; only clear on logout.
    useAuthStore.setState({ token: tokens.accessToken })
  } else {
    useAuthStore.setState({ token: null, profile: null })
  }
})
