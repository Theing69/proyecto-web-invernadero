// src/components/DailyClimateSection.tsx
// Historial de temperatura y humedad promedio por día (visible para todos los usuarios).
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Thermometer, Droplets, Sprout, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ThemeColors } from '../types/iot.types';
import {
  DailyClimate,
  fetchDailyClimate,
  fmt,
  formatClimateDay,
} from '../services/climateService';

const RANGES = [7, 30, 90] as const;

export const DailyClimateSection: React.FC<{ colors: ThemeColors }> = ({ colors }) => {
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const [rows, setRows] = useState<DailyClimate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchDailyClimate(days);
    setRows(result.data);
    setError(result.error ? 'No se pudo cargar el historial climático.' : null);
    setLoading(false);
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const chartRows = [...rows].reverse().map((r) => ({
    label: `${r.day.slice(8, 10)}/${r.day.slice(5, 7)}`,
    temp: r.avgTemp,
    hum: r.avgHumidity,
  }));

  return (
    <section
      className="rounded-2xl border p-5 flex flex-col gap-4"
      style={{ backgroundColor: colors.surface, borderColor: colors.border }}
      aria-labelledby="clima-diario-titulo"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h2 id="clima-diario-titulo" className="text-lg font-bold m-0" style={{ color: colors.textPrimary }}>
            Historial Climático Diario
          </h2>
          <p className="text-[13px] leading-[18px] mt-1 m-0" style={{ color: colors.textSecondary }}>
            Promedios de temperatura y humedad registrados por el ESP32 cada día.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 hover:opacity-80"
          style={{ backgroundColor: colors.surfaceElevated, borderColor: colors.border }}
          aria-label="Actualizar historial climático"
          title="Actualizar"
        >
          <RefreshCw size={18} color={colors.primary} />
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label="Rango de días"
        className="flex rounded-xl border p-1 max-w-sm"
        style={{ backgroundColor: colors.surfaceElevated, borderColor: colors.border }}
      >
        {RANGES.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={days === r}
            onClick={() => setDays(r)}
            className="flex-1 min-h-10 rounded-lg text-[13px] font-semibold"
            style={{
              backgroundColor: days === r ? colors.primary : 'transparent',
              color: days === r ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            {r} días
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-6 flex justify-center">
          <Loader2 size={22} className="animate-spin" color={colors.primary} aria-label="Cargando" />
        </div>
      ) : error ? (
        <p className="text-[13px] m-0" style={{ color: colors.danger }} role="alert">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] leading-[19px] m-0" style={{ color: colors.textSecondary }}>
          Aún no hay registros. El ESP32 envía una lectura cada minuto; el primer promedio aparecerá
          en cuanto llegue.
        </p>
      ) : (
        <>
          {chartRows.length >= 2 && (
            <div
              className="w-full h-[220px]"
              role="img"
              aria-label={`Gráfica de temperatura y humedad promedio de los últimos ${chartRows.length} días`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={colors.border} strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: colors.textSecondary, fontSize: 11 }} stroke={colors.border} />
                  <YAxis tick={{ fill: colors.textSecondary, fontSize: 11 }} stroke={colors.border} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      borderRadius: 10,
                      color: colors.textPrimary,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: colors.textSecondary }} />
                  <Line
                    type="monotone"
                    dataKey="temp"
                    name="Temp. prom. (°C)"
                    stroke={colors.chartTemp}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="hum"
                    name="Humedad aire (%)"
                    stroke={colors.chartMoistureLeft}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: colors.border }}>
            <table className="w-full text-[13px] border-collapse min-w-[560px]">
              <caption className="sr-only">Promedios climáticos por día</caption>
              <thead>
                <tr style={{ backgroundColor: colors.surfaceElevated, color: colors.textSecondary }}>
                  <th scope="col" className="text-left font-semibold px-3 py-2.5">Día</th>
                  <th scope="col" className="text-right font-semibold px-3 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Thermometer size={14} color={colors.chartTemp} /> Temp. prom.
                    </span>
                  </th>
                  <th scope="col" className="text-right font-semibold px-3 py-2.5">Mín / Máx</th>
                  <th scope="col" className="text-right font-semibold px-3 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Droplets size={14} color={colors.chartMoistureLeft} /> Humedad aire
                    </span>
                  </th>
                  <th scope="col" className="text-right font-semibold px-3 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Sprout size={14} color={colors.primary} /> Sustrato izq. / der.
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.day} className="border-t" style={{ borderColor: colors.border, color: colors.textPrimary }}>
                    <th scope="row" className="text-left font-semibold px-3 py-2.5 capitalize whitespace-nowrap">
                      {formatClimateDay(r.day)}
                    </th>
                    <td className="text-right px-3 py-2.5 tabular-nums font-bold">{fmt(r.avgTemp, ' °C')}</td>
                    <td className="text-right px-3 py-2.5 tabular-nums" style={{ color: colors.textSecondary }}>
                      {fmt(r.minTemp, '°')} / {fmt(r.maxTemp, '°')}
                    </td>
                    <td className="text-right px-3 py-2.5 tabular-nums">{fmt(r.avgHumidity, ' %', 0)}</td>
                    <td className="text-right px-3 py-2.5 tabular-nums">
                      {fmt(r.avgLeftMoisture, '%', 0)} / {fmt(r.avgRightMoisture, '%', 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
