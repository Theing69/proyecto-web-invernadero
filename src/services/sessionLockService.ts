// src/services/sessionLockService.ts
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabase';

export const SESSION_TOKEN_KEY = 'invernadero_session_token';
export const SESSION_TTL_MS = 45_000; // 45 segundos de vigencia máxima sin heartbeat
export const HEARTBEAT_INTERVAL_MS = 15_000; // Heartbeat cada 15 segundos

export const SINGLE_SESSION_CONFLICT_MSG =
  'Ya existe una sesión activa con este correo en otro dispositivo o pestaña.';

export const SESSION_REVOKED_MSG =
  'Tu sesión fue cerrada porque se detectó un inicio de sesión en otro dispositivo o pestaña.';

interface ActiveSessionRow {
  user_id: string;
  email: string;
  session_token: string;
  last_seen_at: string;
}

const generateToken = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

export const getStoredSessionToken = (): string | null => {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
  }
  return null;
};

export const setStoredSessionToken = (token: string): void => {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  }
};

export const clearStoredSessionToken = (): void => {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
  }
};

const isSessionFresh = (lastSeenAt: string | null | undefined): boolean => {
  if (!lastSeenAt) return false;
  const lastSeenMs = Date.parse(lastSeenAt);
  if (Number.isNaN(lastSeenMs)) return false;
  return Date.now() - lastSeenMs < SESSION_TTL_MS;
};

export async function acquireSessionLock(
  userId: string,
  email: string,
  reuseExistingLocalToken = false
): Promise<{ ok: true; sessionToken: string } | { ok: false; error: string }> {
  const localToken = getStoredSessionToken();

  const { data: existing, error: fetchError } = await supabase
    .from('active_sessions')
    .select('user_id, email, session_token, last_seen_at')
    .eq('user_id', userId)
    .maybeSingle<ActiveSessionRow>();

  if (fetchError) {
    console.warn('[SessionLock] Error consultando active_sessions:', fetchError.message);
    // Si la tabla todavía no existe o hay error de permisos, fallamos de forma segura bloqueando o informando
    return {
      ok: false,
      error:
        'No se pudo verificar el estado de sesión única en el servidor. Intenta de nuevo.',
    };
  }

  // Si existe una sesión activa reciente perteneciente a otra pestaña/dispositivo, bloquear acceso
  if (
    existing &&
    existing.session_token !== localToken &&
    isSessionFresh(existing.last_seen_at)
  ) {
    return {
      ok: false,
      error: SINGLE_SESSION_CONFLICT_MSG,
    };
  }

  const nextToken =
    reuseExistingLocalToken && localToken ? localToken : generateToken();

  const { error: upsertError } = await supabase.from('active_sessions').upsert(
    {
      user_id: userId,
      email: email.trim().toLowerCase(),
      session_token: nextToken,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (upsertError) {
    console.warn('[SessionLock] Error registrando sesión activa:', upsertError.message);
    return {
      ok: false,
      error: 'No se pudo registrar la sesión activa. Intenta nuevamente.',
    };
  }

  setStoredSessionToken(nextToken);
  return { ok: true, sessionToken: nextToken };
}

/**
 * Actualiza last_seen_at únicamente si el session_token en BD coincide con el de esta pestaña.
 * Retorna false si otra instancia invalidó o eliminó el registro.
 */
export async function sendSessionHeartbeat(
  userId: string,
  sessionToken: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('active_sessions')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('session_token', sessionToken)
    .select('session_token')
    .maybeSingle();

  if (error) {
    // Ante una desconexión momentánea de red no cerramos sesión abruptamente
    console.warn('[SessionLock] Heartbeat fallido (red):', error.message);
    return true;
  }

  return Boolean(data && data.session_token === sessionToken);
}

export async function releaseSessionLock(
  userId: string,
  sessionToken: string | null
): Promise<void> {
  try {
    if (sessionToken) {
      await supabase
        .from('active_sessions')
        .delete()
        .eq('user_id', userId)
        .eq('session_token', sessionToken);
    }
  } catch (err) {
    console.warn('[SessionLock] Error al liberar sesión activa:', err);
  } finally {
    clearStoredSessionToken();
  }
}

/**
 * Envía una petición DELETE con keepalive al cerrar la pestaña/ventana (beforeunload).
 * Si el navegador no alcanza a enviarla, el TTL de 45 segundos libera el bloqueo automáticamente.
 */
export function releaseSessionLockKeepalive(
  userId: string,
  sessionToken: string,
  accessToken: string
): void {
  if (typeof fetch !== 'function') return;

  const url = `${SUPABASE_URL}/rest/v1/active_sessions?user_id=eq.${encodeURIComponent(
    userId
  )}&session_token=eq.${encodeURIComponent(sessionToken)}`;

  try {
    void fetch(url, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    // Silencioso durante unload
  }
}

export function subscribeToSessionChanges(
  userId: string,
  sessionToken: string,
  onInvalidated: () => void
): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`active-session-${userId}-${sessionToken.slice(0, 8)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'active_sessions',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          onInvalidated();
          return;
        }
        if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
          const nextRow = payload.new as Partial<ActiveSessionRow>;
          if (nextRow?.session_token && nextRow.session_token !== sessionToken) {
            onInvalidated();
          }
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
