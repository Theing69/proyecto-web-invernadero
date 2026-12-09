// src/services/climateService.ts
// Historial climático diario (vista public.daily_climate_summary, visible para todos los usuarios).
import { supabase } from '../lib/supabase';
import { getActiveDeviceId } from './mqttService';

export interface DailyClimate {
  day: string; // YYYY-MM-DD (hora de México)
  avgTemp: number | null;
  minTemp: number | null;
  maxTemp: number | null;
  avgHumidity: number | null;
  minHumidity: number | null;
  maxHumidity: number | null;
  avgLeftMoisture: number | null;
  avgRightMoisture: number | null;
  samples: number;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export async function fetchDailyClimate(
  days = 30
): Promise<{ data: DailyClimate[]; error?: string }> {
  const { data, error } = await supabase
    .from('daily_climate_summary')
    .select('*')
    .eq('device_id', getActiveDeviceId())
    .order('day', { ascending: false })
    .limit(days);

  if (error) return { data: [], error: error.message };

  return {
    data: (data ?? []).map((row: Record<string, unknown>) => ({
      day: String(row.day),
      avgTemp: num(row.avg_temp),
      minTemp: num(row.min_temp),
      maxTemp: num(row.max_temp),
      avgHumidity: num(row.avg_humidity),
      minHumidity: num(row.min_humidity),
      maxHumidity: num(row.max_humidity),
      avgLeftMoisture: num(row.avg_left_moisture),
      avgRightMoisture: num(row.avg_right_moisture),
      samples: Number(row.samples) || 0,
    })),
  };
}

/** "2026-12-08" -> "lun 08 dic 2026" sin desfase de zona horaria */
export const formatClimateDay = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('es-MX', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const fmt = (v: number | null, unit: string, digits = 1): string =>
  v === null ? '—' : `${v.toFixed(digits)}${unit}`;
