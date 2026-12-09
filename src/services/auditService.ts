// src/services/auditService.ts
// Registro de actividad de los usuarios (tabla public.audit_log, solo visible para Administradores).
import { supabase } from '../lib/supabase';
import { CLIENT_SOURCE } from '../config/platform';

export type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'MODE_CHANGE'
  | 'AUTO_ENABLE'
  | 'AUTO_DISABLE'
  | 'VALVE_ARM'
  | 'VALVE_CLOSE'
  | 'PUMP_ON'
  | 'PUMP_OFF'
  | 'THRESHOLDS_UPDATE'
  | 'FAULT_RESET'
  | 'USER_CREATE'
  | 'USER_UPDATE'
  | 'USER_SUSPEND'
  | 'USER_REACTIVATE'
  | 'USER_DELETE';

export type AuditCategory = 'session' | 'irrigation' | 'config' | 'users';

export interface AuditEntry {
  id: number;
  created_at: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  action: string;
  details: Record<string, unknown>;
  source: string;
}

export const AUDIT_CATEGORIES: Record<AuditCategory, { label: string; actions: AuditAction[] }> = {
  session: { label: 'Sesiones', actions: ['LOGIN', 'LOGOUT'] },
  irrigation: {
    label: 'Riego',
    actions: ['MODE_CHANGE', 'AUTO_ENABLE', 'AUTO_DISABLE', 'VALVE_ARM', 'VALVE_CLOSE', 'PUMP_ON', 'PUMP_OFF'],
  },
  config: { label: 'Configuración', actions: ['THRESHOLDS_UPDATE', 'FAULT_RESET'] },
  users: {
    label: 'Usuarios',
    actions: ['USER_CREATE', 'USER_UPDATE', 'USER_SUSPEND', 'USER_REACTIVATE', 'USER_DELETE'],
  },
};

export const categoryOfAction = (action: string): AuditCategory | null => {
  for (const [key, cat] of Object.entries(AUDIT_CATEGORIES)) {
    if ((cat.actions as string[]).includes(action)) return key as AuditCategory;
  }
  return null;
};

/** Registra una acción del usuario actual. No bloquea la interfaz si falla. */
export function logAction(action: AuditAction, details: Record<string, unknown> = {}): void {
  void supabase
    .rpc('log_action', { p_action: action, p_details: details, p_source: CLIENT_SOURCE })
    .then(({ error }) => {
      if (error) console.warn('[Auditoría] No se pudo registrar la acción:', error.message);
    });
}

export async function fetchAuditLog(options: {
  limit?: number;
  before?: string;
  category?: AuditCategory | 'all';
}): Promise<{ data: AuditEntry[]; error?: string }> {
  let query = supabase
    .from('audit_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(options.limit ?? 50);

  if (options.before) query = query.lt('created_at', options.before);
  if (options.category && options.category !== 'all') {
    query = query.in('action', AUDIT_CATEGORIES[options.category].actions);
  }

  const { data, error } = await query;
  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as AuditEntry[] };
}

const wingName = (wing: unknown) =>
  wing === 'left' ? 'Ala Izquierda' : wing === 'right' ? 'Ala Derecha' : 'ambas alas';

const formatDuration = (totalSeconds: unknown): string => {
  const s = Number(totalSeconds) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => v.toString().padStart(2, '0')).join(':');
};

/** Convierte un registro en una frase legible en español */
export function describeAuditEntry(entry: AuditEntry): string {
  const d = entry.details || {};
  switch (entry.action) {
    case 'LOGIN':
      return 'Inició sesión';
    case 'LOGOUT':
      return 'Cerró sesión';
    case 'MODE_CHANGE':
      return `Cambió a modo ${d.to === 'AUTO' ? 'automático' : 'manual'}`;
    case 'AUTO_ENABLE':
      return 'Activó el riego automático';
    case 'AUTO_DISABLE':
      return 'Desactivó el riego automático';
    case 'VALVE_ARM':
      return `Activó la electroválvula de ${wingName(d.wing)} por ${formatDuration(d.seconds)}`;
    case 'VALVE_CLOSE':
      return `Apagó la electroválvula de ${wingName(d.wing)}`;
    case 'PUMP_ON':
      return 'Encendió la bomba';
    case 'PUMP_OFF':
      return 'Apagó la bomba';
    case 'THRESHOLDS_UPDATE': {
      const to = (d.to || {}) as { min?: number; max?: number };
      return `Cambió los umbrales de ${wingName(d.wing)} a ${to.min ?? '?'}% – ${to.max ?? '?'}%`;
    }
    case 'FAULT_RESET':
      return `Rearmó la falla de riego de ${wingName(d.wing)}`;
    case 'USER_CREATE':
      return `Añadió al usuario ${d.target_name ?? ''} (${d.target_email ?? ''})`;
    case 'USER_UPDATE':
      return `Editó al usuario ${d.target_name ?? d.target_email ?? ''}`;
    case 'USER_SUSPEND':
      return `Suspendió al usuario ${d.target_name ?? d.target_email ?? ''}`;
    case 'USER_REACTIVATE':
      return `Reactivó al usuario ${d.target_name ?? d.target_email ?? ''}`;
    case 'USER_DELETE':
      return `Eliminó al usuario ${d.target_name ?? d.target_email ?? ''}`;
    default:
      return entry.action;
  }
}

export const formatAuditDate = (iso: string): string => {
  const date = new Date(iso);
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};
