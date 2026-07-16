import { defineStore } from 'pinia';
import { getUserInfo, heartbeat, login, logout, register } from '@/api/auth';

export const SESSION_STORAGE_KEY = 'tennis_web_session';

function isPublicPathname(pathname) {
  if (!pathname) return true;
  return pathname === '/login' || pathname === '/register' || pathname.startsWith('/login/') || pathname.startsWith('/register/');
}

function redirectToLoginReplaceIfProtectedRoute() {
  if (typeof window === 'undefined') return;
  const pathname = window.location?.pathname || '';
  if (isPublicPathname(pathname)) return;
  window.location.replace('/login');
}

function isAuthSessionInvalidError(error) {
  const status = error?.response?.status ?? error?.status;
  if (status === 401 || status === 403) {
    return true;
  }

  const code = error?.response?.data?.code ?? error?.code;
  if (typeof code === 'string') {
    const normalizedCode = code.trim().toUpperCase();
    if (
      normalizedCode === 'UNAUTHORIZED' ||
      normalizedCode === 'FORBIDDEN' ||
      normalizedCode === 'SESSION_EXPIRED' ||
      normalizedCode === 'INVALID_SESSION' ||
      normalizedCode === 'AUTH_EXPIRED' ||
      normalizedCode === 'TOKEN_EXPIRED'
    ) {
      return true;
    }
  }

  const message = String(error?.response?.data?.message ?? error?.message ?? '').toLowerCase();
  if (
    message.includes('unauthorized') ||
    message.includes('forbidden') ||
    (message.includes('session') && (message.includes('expired') || message.includes('invalid')))
  ) {
    return true;
  }

  return false;
}

export function resolveHomePath(role) {
  return role === 'teacher' ? '/teacher' : '/';
}

export const useSessionStore = defineStore('session', {
  state: () => ({
    token: '',
    sessionId: '',
    user: null,
    ready: false,
    loading: false,
    heartbeatTimer: null
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token && state.sessionId && state.user),
    role: (state) => state.user?.role || 'guest',
    isStudent: (state) => state.user?.role === 'student',
    isTeacher: (state) => state.user?.role === 'teacher'
  },
  actions: {
    clearLocalAuth() {
      this.token = '';
      this.sessionId = '';
      this.user = null;
      localStorage.removeItem(SESSION_STORAGE_KEY);
    },
    persist() {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          token: this.token,
          sessionId: this.sessionId,
          user: this.user
        })
      );
    },
    hydrate() {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) {
        this.ready = true;
        return;
      }

      let data = null;
      try {
        data = JSON.parse(raw);
      } catch (error) {
        this.stopHeartbeat();
        this.clearLocalAuth();
        this.ready = true;
        return;
      }

      const restoredToken = data?.token || '';
      const restoredSessionId = data?.sessionId || '';
      const restoredUser = data?.user || null;
      const restoredComplete = Boolean(restoredToken && restoredSessionId && restoredUser);
      if (!restoredComplete) {
        this.stopHeartbeat();
        this.clearLocalAuth();
        this.ready = true;
        return;
      }

      this.token = restoredToken;
      this.sessionId = restoredSessionId;
      this.user = restoredUser;
      this.startHeartbeat();
      this.ready = true;
    },
    startHeartbeat() {
      this.stopHeartbeat();
      if (!this.sessionId) {
        return;
      }

      this.heartbeatTimer = window.setInterval(() => {
        const currentSessionId = this.sessionId;
        if (!currentSessionId) {
          return;
        }
        heartbeat(currentSessionId).catch((error) => {
          // Session changed while request in-flight; ignore the result.
          if (currentSessionId !== this.sessionId) {
            return;
          }

          if (isAuthSessionInvalidError(error)) {
            this.stopHeartbeat();
            this.clearLocalAuth();
            redirectToLoginReplaceIfProtectedRoute();
            return;
          }

          // Swallow transient errors.
        });
      }, 30_000);
    },
    stopHeartbeat() {
      if (this.heartbeatTimer != null) {
        window.clearInterval(this.heartbeatTimer);
      }
      this.heartbeatTimer = null;
    },
    async signIn(payload) {
      this.loading = true;
      try {
        const result = await login(payload);
        this.token = result.token;
        this.sessionId = result.sessionId || '';
        this.user = result.user;
        this.persist();
        this.startHeartbeat();
        return result.user;
      } finally {
        this.loading = false;
      }
    },
    async signUp(payload) {
      this.loading = true;
      try {
        const result = await register(payload);
        this.token = result.token;
        this.sessionId = result.sessionId || '';
        this.user = result.user;
        this.persist();
        this.startHeartbeat();
        return result.user;
      } finally {
        this.loading = false;
      }
    },
    async refreshProfile() {
      if (!this.user?.id) {
        return null;
      }
      const profile = await getUserInfo(this.user.id);
      this.user = profile;
      this.persist();
      return profile;
    },
    async signOut() {
      const sessionId = this.sessionId;
      const userId = this.user?.id ?? null;
      const payload = {};
      if (sessionId) {
        payload.sessionId = sessionId;
      }
      if (userId != null) {
        payload.userId = userId;
      }

      this.stopHeartbeat();

      try {
        await logout(payload);
      } catch (error) {
        // Swallow logout errors: client must still clear state to avoid a stuck session.
      } finally {
        this.clearLocalAuth();
      }
    }
  }
});
