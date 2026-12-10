// src/components/ActivityLogSection.tsx
// Registro de actividad de los usuarios. SOLO se muestra a Administradores
// (y la base de datos tampoco lo entrega a otros roles: RLS en public.audit_log).
import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  LogIn,
  Droplet,
  SlidersHorizontal,
  UserCog,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  LucideIcon,
} from 'lucide-react';
import { ThemeColors } from '../types/iot.types';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import {
  AUDIT_CATEGORIES,
  AuditCategory,
  AuditEntry,
  categoryOfAction,
  describeAuditEntry,
  fetchAuditLog,
  formatAuditDate,
} from '../services/auditService';

const PAGE_SIZE = 30;

const CATEGORY_ICONS: Record<AuditCategory, LucideIcon> = {
  session: LogIn,
  irrigation: Droplet,
  sensors: AlertTriangle,
  config: SlidersHorizontal,
  users: UserCog,
};

const SOURCE_LABELS: Record<string, string> = {
  app: 'App',
  web: 'Web',
  server: 'Servidor',
  esp32: 'ESP32-S3',
};

export const ActivityLogSection: React.FC<{ colors: ThemeColors }> = ({ colors }) => {
  const sensorEventVersion = useGreenhouseStore((s) => s.sensorEventVersion);
  const [category, setCategory] = useState<AuditCategory | 'all'>('all');
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchAuditLog({ limit: PAGE_SIZE, category });
    setEntries(result.data);
    setHasMore(result.data.length === PAGE_SIZE);
    setError(result.error ? 'No se pudo cargar el registro de actividad.' : null);
    setLoading(false);
  }, [category]);

  useEffect(() => {
    void load();
  }, [load, sensorEventVersion]);

  const loadMore = async () => {
    const last = entries[entries.length - 1];
    if (!last) return;
    setLoadingMore(true);
    const result = await fetchAuditLog({ limit: PAGE_SIZE, category, before: last.created_at });
    setEntries((prev) => [...prev, ...result.data]);
    setHasMore(result.data.length === PAGE_SIZE);
    setLoadingMore(false);
  };

  const filters: { key: AuditCategory | 'all'; label: string }[] = [
    { key: 'all', label: 'Todo' },
    ...(Object.keys(AUDIT_CATEGORIES) as AuditCategory[]).map((key) => ({
      key,
      label: AUDIT_CATEGORIES[key].label,
    })),
  ];

  return (
    <section
      className="rounded-2xl border p-5 flex flex-col gap-4"
      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
      aria-labelledby="registro-actividad-titulo"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 id="registro-actividad-titulo" className="text-lg font-bold m-0" style={{ color: colors.textPrimary }}>
              Registro de Actividad
            </h2>
            <span
              className="text-[10px] font-bold tracking-wide border rounded-full px-2 py-0.5"
              style={{ color: colors.primary, borderColor: colors.primary }}
            >
              SOLO ADMIN
            </span>
          </div>
          <p className="text-[13px] leading-[18px] mt-1 m-0" style={{ color: colors.textSecondary }}>
            Movimientos de los usuarios y alertas de sensores (fallos, desconexiones y restablecimientos).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 hover:opacity-80"
          style={{ backgroundColor: colors.surfaceElevated, borderColor: colors.border }}
          aria-label="Actualizar registro de actividad"
          title="Actualizar"
        >
          <RefreshCw size={18} color={colors.primary} />
        </button>
      </div>

      <div className="flex gap-2 flex-wrap" role="group" aria-label="Filtrar por categoría">
        {filters.map((f) => {
          const active = category === f.key;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(f.key)}
              className="min-h-9 px-3.5 rounded-full border text-[13px] font-semibold"
              style={{
                backgroundColor: active ? colors.primary : colors.surfaceElevated,
                borderColor: active ? colors.primary : colors.border,
                color: active ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-6 flex justify-center">
          <Loader2 size={22} className="animate-spin" color={colors.primary} aria-label="Cargando" />
        </div>
      ) : error ? (
        <p className="text-[13px] m-0" style={{ color: colors.danger }} role="alert">
          {error}
        </p>
      ) : entries.length === 0 ? (
        <p className="text-[13px] m-0" style={{ color: colors.textSecondary }}>
          No hay movimientos registrados en esta categoría.
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
          {entries.map((e) => {
            const cat = categoryOfAction(e.action);
            const isSensorFault = e.action === 'SENSOR_FAULT';
            const isSensorRecovered = e.action === 'SENSOR_RECOVERED';
            const Icon = isSensorRecovered
              ? CheckCircle2
              : cat
              ? CATEGORY_ICONS[cat]
              : Info;
            const accentColor = isSensorFault
              ? colors.danger
              : isSensorRecovered
              ? colors.success
              : colors.primary;
            const actorLabel =
              e.source === 'esp32'
                ? `${e.user_name || 'Sistema ESP32-S3'}${e.user_email ? ` · ${e.user_email}` : ''}`
                : `${e.user_name || 'Usuario'} · ${e.user_email || 'sin correo'}`;

            return (
              <li
                key={e.id}
                className="flex gap-3 rounded-xl border p-3"
                style={{
                  backgroundColor: isSensorFault ? `${colors.danger}10` : colors.surfaceElevated,
                  borderColor: isSensorFault
                    ? `${colors.danger}70`
                    : isSensorRecovered
                    ? `${colors.success}60`
                    : colors.border,
                }}
              >
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${accentColor}18` }}
                  aria-hidden="true"
                >
                  <Icon size={17} color={accentColor} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p
                      className="text-sm font-semibold leading-[19px] m-0"
                      style={{ color: isSensorFault ? colors.danger : colors.textPrimary }}
                    >
                      {describeAuditEntry(e)}
                    </p>
                    {isSensorFault && (
                      <span
                        className="text-[10px] font-bold tracking-wide border rounded-full px-2 py-0.5"
                        style={{
                          color: colors.danger,
                          borderColor: colors.danger,
                          backgroundColor: `${colors.danger}14`,
                        }}
                      >
                        ALERTA · FALLO
                      </span>
                    )}
                    {isSensorRecovered && (
                      <span
                        className="text-[10px] font-bold tracking-wide border rounded-full px-2 py-0.5"
                        style={{
                          color: colors.success,
                          borderColor: colors.success,
                          backgroundColor: `${colors.success}14`,
                        }}
                      >
                        RESTABLECIDO
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-4 mt-0.5 m-0" style={{ color: colors.textSecondary }}>
                    {actorLabel}
                  </p>
                  <p className="text-xs leading-4 mt-0.5 m-0" style={{ color: colors.textSecondary }}>
                    <time dateTime={e.created_at}>{formatAuditDate(e.created_at)}</time> ·{' '}
                    {SOURCE_LABELS[e.source] ?? e.source}
                  </p>
                </div>
              </li>
            );
          })}
          {hasMore && (
            <li>
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="w-full min-h-11 rounded-xl border text-sm font-semibold flex items-center justify-center"
                style={{ borderColor: colors.border, color: colors.primary }}
              >
                {loadingMore ? <Loader2 size={18} className="animate-spin" /> : 'Cargar más'}
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
};
