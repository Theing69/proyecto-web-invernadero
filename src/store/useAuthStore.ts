// src/store/useAuthStore.ts
import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ActiveScreen, UserProfile } from '../types/auth.types';
import { logAction } from '../services/auditService';
import {
  acquireSessionLock,
  clearStoredSessionToken,
  HEARTBEAT_INTERVAL_MS,
  releaseSessionLock,
  releaseSessionLockKeepalive,
  sendSessionHeartbeat,
  SESSION_REVOKED_MSG,
  subscribeToSessionChanges,
} from '../services/sessionLockService';

interface AuthState {
  session: Session | null;
  profile: UserProfile | null;
  sessionToken: string | null;
  usersList: UserProfile[];
  isInitialized: boolean;
  isLoadingAuth: boolean;
  isLoadingUsers: boolean;
  authError: string | null;

  // Navegación interna y Drawer Hamburguesa
  activeScreen: ActiveScreen;
  isMenuOpen: boolean;

  // Acciones de Navegación
  setActiveScreen: (screen: ActiveScreen) => void;
  setMenuOpen: (open: boolean) => void;
  clearAuthError: () => void;

  // Acciones de Autenticación
  initializeAuth: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;

  // Acciones de Gestión de Usuarios (RBAC)
  fetchAllProfiles: () => Promise<void>;
  createOperatorAccount: (payload: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateUserAccount: (payload: {
    userId: string;
    fullName: string;
    isActive: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteUserAccount: (userId: string) => Promise<{ ok: boolean; error?: string }>;
}

// Recursos activos del guardián de sesión única (heartbeat + Realtime + beforeunload)
let heartbeatTimerId: number | null = null;
let unsubscribeRealtime: (() => void) | null = null;
let beforeUnloadHandler: (() => void) | null = null;
let isVerifyingLogin = false;
let authListenerRegistered = false;

const stopSessionGuard = () => {
  if (heartbeatTimerId !== null) {
    window.clearInterval(heartbeatTimerId);
    heartbeatTimerId = null;
  }
  if (unsubscribeRealtime) {
    unsubscribeRealtime();
    unsubscribeRealtime = null;
  }
  if (beforeUnloadHandler) {
    window.removeEventListener('beforeunload', beforeUnloadHandler);
    beforeUnloadHandler = null;
  }
};

export const useAuthStore = create<AuthState>((set, get) => {
  const forceLocalSignOut = async (reasonMessage: string) => {
    stopSessionGuard();
    clearStoredSessionToken();
    await supabase.auth.signOut({ scope: 'local' });
    set({
      session: null,
      profile: null,
      sessionToken: null,
      usersList: [],
      activeScreen: 'DASHBOARD',
      isMenuOpen: false,
      isLoadingAuth: false,
      authError: reasonMessage,
    });
  };

  const startSessionGuard = (userId: string, sessionToken: string) => {
    stopSessionGuard();

    // 1. Heartbeat cada 15s que actualiza last_seen_at solo si el token sigue vigente
    heartbeatTimerId = window.setInterval(async () => {
      const current = get();
      if (!current.session || current.sessionToken !== sessionToken) {
        stopSessionGuard();
        return;
      }

      const stillValid = await sendSessionHeartbeat(userId, sessionToken);
      if (!stillValid) {
        await forceLocalSignOut(SESSION_REVOKED_MSG);
      }
    }, HEARTBEAT_INTERVAL_MS);

    // 2. Suscripción Realtime para detectar invalidación inmediata
    unsubscribeRealtime = subscribeToSessionChanges(userId, sessionToken, () => {
      void forceLocalSignOut(SESSION_REVOKED_MSG);
    });

    // 3. Limpieza best-effort al cerrar pestaña/ventana
    beforeUnloadHandler = () => {
      const currentSession = get().session;
      if (currentSession?.access_token) {
        releaseSessionLockKeepalive(
          userId,
          sessionToken,
          currentSession.access_token
        );
      }
    };
    window.addEventListener('beforeunload', beforeUnloadHandler);
  };

  return {
    session: null,
    profile: null,
    sessionToken: null,
    usersList: [],
    isInitialized: false,
    isLoadingAuth: false,
    isLoadingUsers: false,
    authError: null,
    activeScreen: 'DASHBOARD',
    isMenuOpen: false,

    setActiveScreen: (screen) => set({ activeScreen: screen, isMenuOpen: false }),
    setMenuOpen: (open) => set({ isMenuOpen: open }),
    clearAuthError: () => set({ authError: null }),

    initializeAuth: async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();

          if (profile && !profile.is_active) {
            await supabase.auth.signOut({ scope: 'local' });
            clearStoredSessionToken();
            set({
              session: null,
              profile: null,
              sessionToken: null,
              isInitialized: true,
              authError: 'Tu cuenta ha sido desactivada por el Administrador.',
            });
            return;
          }

          // Validar/renovar candado de sesión única (soporta recarga F5 con el mismo token)
          const lockResult = await acquireSessionLock(
            session.user.id,
            session.user.email || profile?.email || '',
            true
          );

          if (!lockResult.ok) {
            await supabase.auth.signOut({ scope: 'local' });
            clearStoredSessionToken();
            set({
              session: null,
              profile: null,
              sessionToken: null,
              isInitialized: true,
              authError: lockResult.error,
            });
            return;
          }

          set({
            session,
            profile: (profile as UserProfile) ?? null,
            sessionToken: lockResult.sessionToken,
            isInitialized: true,
          });
          startSessionGuard(session.user.id, lockResult.sessionToken);
        } else {
          clearStoredSessionToken();
          set({
            session: null,
            profile: null,
            sessionToken: null,
            isInitialized: true,
          });
        }

        // Escucha cambios de sesión en tiempo real (una sola suscripción global)
        if (!authListenerRegistered) {
          authListenerRegistered = true;
          supabase.auth.onAuthStateChange(async (event, nextSession) => {
            // Evitar entrar al Dashboard mientras signInWithPassword valida sesión única
            if (isVerifyingLogin) return;

            if (!nextSession?.user) {
              stopSessionGuard();
              set({
                session: null,
                profile: null,
                sessionToken: null,
                usersList: [],
                activeScreen: 'DASHBOARD',
                isMenuOpen: false,
              });
              return;
            }

            // En refrescos de token actualizamos solo la referencia de session
            if (event === 'TOKEN_REFRESHED') {
              set({ session: nextSession });
              return;
            }

            const { data: nextProfile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', nextSession.user.id)
              .single();

            set({
              session: nextSession,
              profile: (nextProfile as UserProfile) ?? null,
            });
          });
        }
      } catch {
        set({ isInitialized: true });
      }
    },

    signInWithPassword: async (email, password) => {
      set({ isLoadingAuth: true, authError: null });
      isVerifyingLogin = true;

      try {
        const cleanEmail = email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error || !data.user || !data.session) {
          set({
            isLoadingAuth: false,
            authError: 'Credenciales inválidas. Verifica tu correo y contraseña.',
          });
          return false;
        }

        const { data: profile, error: profileErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();

        if (profileErr || !profile) {
          await supabase.auth.signOut({ scope: 'local' });
          set({
            isLoadingAuth: false,
            authError: 'No se encontró un perfil válido asociado a esta cuenta.',
          });
          return false;
        }

        if (!profile.is_active) {
          await supabase.auth.signOut({ scope: 'local' });
          set({
            isLoadingAuth: false,
            authError:
              'Esta cuenta se encuentra suspendida. Contacta al Administrador.',
          });
          return false;
        }

        // Control de Sesión Única (Same-Email Lock)
        const lockResult = await acquireSessionLock(
          data.user.id,
          cleanEmail,
          false
        );

        if (!lockResult.ok) {
          await supabase.auth.signOut({ scope: 'local' });
          set({
            session: null,
            profile: null,
            sessionToken: null,
            isLoadingAuth: false,
            authError: lockResult.error,
          });
          return false;
        }

        set({
          session: data.session,
          profile: profile as UserProfile,
          sessionToken: lockResult.sessionToken,
          isLoadingAuth: false,
          authError: null,
          activeScreen: 'DASHBOARD',
        });

        startSessionGuard(data.user.id, lockResult.sessionToken);
        logAction('LOGIN');
        return true;
      } finally {
        isVerifyingLogin = false;
      }
    },

    signOut: async () => {
      const { session, sessionToken } = get();
      set({ isLoadingAuth: true, isMenuOpen: false });
      stopSessionGuard();

      // Se registra antes de cerrar la sesión (después ya no hay usuario autenticado)
      if (session?.user?.id) {
        await supabase.rpc('log_action', { p_action: 'LOGOUT', p_details: {}, p_source: 'web' });
      }

      if (session?.user?.id) {
        await releaseSessionLock(session.user.id, sessionToken);
      } else {
        clearStoredSessionToken();
      }

      await supabase.auth.signOut({ scope: 'local' });
      set({
        session: null,
        profile: null,
        sessionToken: null,
        usersList: [],
        activeScreen: 'DASHBOARD',
        isLoadingAuth: false,
      });
    },

    fetchAllProfiles: async () => {
      set({ isLoadingUsers: true });
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('role', { ascending: true })
        .order('created_at', { ascending: true });

      if (!error && data) {
        set({ usersList: data as UserProfile[], isLoadingUsers: false });
      } else {
        set({ isLoadingUsers: false });
      }
    },

    createOperatorAccount: async ({ email, password, fullName }) => {
      const currentProfile = get().profile;
      if (currentProfile?.role !== 'admin') {
        return { ok: false, error: 'Solo el Administrador puede crear cuentas.' };
      }

      const { data, error } = await supabase.functions.invoke('admin-users', {
        body: {
          action: 'CREATE_USER',
          email,
          password,
          fullName,
        },
      });

      if (error || data?.error) {
        return {
          ok: false,
          error:
            data?.error || error?.message || 'No fue posible crear el usuario.',
        };
      }

      await get().fetchAllProfiles();
      return { ok: true };
    },

    updateUserAccount: async ({ userId, fullName, isActive }) => {
      const currentProfile = get().profile;
      if (currentProfile?.role !== 'admin') {
        return {
          ok: false,
          error: 'Solo el Administrador puede modificar usuarios.',
        };
      }

      const { data, error } = await supabase.functions.invoke('admin-users', {
        body: {
          action: 'UPDATE_USER',
          userId,
          fullName,
          isActive,
        },
      });

      if (error || data?.error) {
        return {
          ok: false,
          error: data?.error || error?.message || 'Error al actualizar el usuario.',
        };
      }

      await get().fetchAllProfiles();
      return { ok: true };
    },

    deleteUserAccount: async (userId) => {
      const currentProfile = get().profile;
      if (currentProfile?.role !== 'admin') {
        return {
          ok: false,
          error: 'Solo el Administrador puede eliminar usuarios.',
        };
      }

      if (userId === currentProfile.id) {
        return {
          ok: false,
          error: 'No puedes eliminar tu propia cuenta de Administrador.',
        };
      }

      const { data, error } = await supabase.functions.invoke('admin-users', {
        body: {
          action: 'DELETE_USER',
          userId,
        },
      });

      if (error || data?.error) {
        return {
          ok: false,
          error: data?.error || error?.message || 'Error al eliminar el usuario.',
        };
      }

      set((state) => ({
        usersList: state.usersList.filter((u) => u.id !== userId),
      }));
      return { ok: true };
    },
  };
});
