// src/components/TelemetryChart.tsx
import React, { useState } from 'react';
import { Droplets, Thermometer, Radio } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import { TelemetryHistoryPoint, ThemeColors, WingId } from '../types/iot.types';

interface TelemetryChartProps {
  history: TelemetryHistoryPoint[];
  colors: ThemeColors;
}

type ChartMetric = 'MOISTURE' | 'TEMPERATURE';

const clampMoisture = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
};

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  history,
  colors,
}) => {
  const [selectedWing, setSelectedWing] = useState<WingId>('left');
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('MOISTURE');

  const isLeft = selectedWing === 'left';
  const isMoisture = selectedMetric === 'MOISTURE';
  const wingLabel = isLeft ? 'Ala Izquierda' : 'Ala Derecha';
  const moistureColor = isLeft
    ? colors.chartMoistureLeft
    : colors.chartMoistureRight;
  const activeColor = isMoisture ? moistureColor : colors.chartTemp;

  const chartData = history.map((pt) => {
    // null = sin lectura válida del sensor (hueco en la gráfica, sin valores engañosos)
    const rawMoisture = isLeft ? pt.leftMoisture : pt.rightMoisture;
    const value = isMoisture
      ? rawMoisture === null
        ? null
        : clampMoisture(rawMoisture)
      : pt.ambientTemp;
    return {
      timestamp: pt.timestamp,
      value,
    };
  });

  const latestReading = chartData[chartData.length - 1]?.value ?? null;

  return (
    <section
      className="rounded-2xl p-[22px] border mb-4"
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
      }}
    >
      {/* Selector de Ala (Tabs) */}
      <div
        className="flex rounded-xl p-1 border mb-4"
        style={{
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.border,
        }}
        role="tablist"
        aria-label="Seleccionar ala del invernadero"
      >
        <button
          type="button"
          role="tab"
          aria-selected={isLeft}
          aria-label="Ver gráfica del Ala Izquierda"
          onClick={() => setSelectedWing('left')}
          className="flex-1 min-h-11 flex items-center justify-center py-2.5 rounded-lg gap-2 transition-colors"
          style={
            isLeft
              ? {
                  backgroundColor: colors.surface,
                  border: `1px solid ${colors.border}`,
                }
              : { border: '1px solid transparent' }
          }
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: isLeft
                ? colors.chartMoistureLeft
                : colors.textSecondary,
            }}
          />
          <span
            className="text-[13px]"
            style={{
              color: isLeft ? colors.textPrimary : colors.textSecondary,
              fontWeight: isLeft ? 700 : 500,
            }}
          >
            Ala Izquierda
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={!isLeft}
          aria-label="Ver gráfica del Ala Derecha"
          onClick={() => setSelectedWing('right')}
          className="flex-1 min-h-11 flex items-center justify-center py-2.5 rounded-lg gap-2 transition-colors"
          style={
            !isLeft
              ? {
                  backgroundColor: colors.surface,
                  border: `1px solid ${colors.border}`,
                }
              : { border: '1px solid transparent' }
          }
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{
              backgroundColor: !isLeft
                ? colors.chartMoistureRight
                : colors.textSecondary,
            }}
          />
          <span
            className="text-[13px]"
            style={{
              color: !isLeft ? colors.textPrimary : colors.textSecondary,
              fontWeight: !isLeft ? 700 : 500,
            }}
          >
            Ala Derecha
          </span>
        </button>
      </div>

      {/* Cabecera de Gráfica + Conmutador Humedad / Temp */}
      <div className="flex items-center justify-between flex-wrap gap-2.5 mb-3">
        <div className="min-w-[140px]">
          <p
            className="text-[10px] font-semibold tracking-widest mb-0.5 m-0"
            style={{ color: colors.textSecondary }}
          >
            HISTORIAL EN TIEMPO REAL
          </p>
          <h2
            className="text-lg font-bold leading-6 m-0"
            style={{ color: colors.textPrimary }}
          >
            {isMoisture ? wingLabel : 'Temperatura ambiente'}
          </h2>
        </div>

        <div
          className="flex rounded-lg p-[3px] border"
          style={{
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          }}
          role="radiogroup"
          aria-label="Métrica de la gráfica"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isMoisture}
            aria-label="Mostrar gráfico de humedad"
            onClick={() => setSelectedMetric('MOISTURE')}
            className="min-h-[38px] flex items-center py-1.5 px-3 rounded-md gap-1.5 transition-colors"
            style={{
              backgroundColor: isMoisture ? colors.primary : 'transparent',
            }}
          >
            <Droplets
              size={15}
              color={isMoisture ? '#FFFFFF' : colors.textSecondary}
            />
            <span
              className="text-xs font-semibold"
              style={{
                color: isMoisture ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              Humedad
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={!isMoisture}
            aria-label="Mostrar gráfico de temperatura"
            onClick={() => setSelectedMetric('TEMPERATURE')}
            className="min-h-[38px] flex items-center py-1.5 px-3 rounded-md gap-1.5 transition-colors"
            style={{
              backgroundColor: !isMoisture ? colors.primary : 'transparent',
            }}
          >
            <Thermometer
              size={15}
              color={!isMoisture ? '#FFFFFF' : colors.textSecondary}
            />
            <span
              className="text-xs font-semibold"
              style={{
                color: !isMoisture ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              Temp.
            </span>
          </button>
        </div>
      </div>

      {/* Lienzo del Gráfico */}
      <div
        role="img"
        aria-label={`Gráfica de ${
          isMoisture ? 'humedad' : 'temperatura'
        } para ${wingLabel}. Última lectura: ${
          latestReading === null
            ? 'sin lectura'
            : isMoisture
            ? `${Math.round(latestReading)}%`
            : `${latestReading.toFixed(1)} °C`
        }.`}
      >
        {history.length === 0 ? (
          <div
            className="h-[220px] flex flex-col items-center justify-center rounded-xl border gap-2"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
          >
            <Radio size={26} color={colors.textSecondary} />
            <p className="text-[13px] m-0" style={{ color: colors.textSecondary }}>
              Esperando telemetría del ESP32...
            </p>
          </div>
        ) : (
          <div className="w-full h-[230px] pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 20, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  stroke={colors.border}
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="timestamp"
                  stroke={colors.textSecondary}
                  tick={{ fill: colors.textSecondary, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: colors.border }}
                />
                <YAxis
                  domain={isMoisture ? [0, 100] : ['auto', 'auto']}
                  ticks={isMoisture ? [0, 25, 50, 75, 100] : undefined}
                  stroke={colors.textSecondary}
                  tick={{ fill: colors.textSecondary, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val: number) =>
                    isMoisture ? `${Math.round(val)}%` : `${val}°`
                  }
                  width={42}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: colors.surfaceElevated,
                    borderColor: activeColor,
                    borderRadius: 10,
                    color: colors.textPrimary,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                  labelStyle={{ color: colors.textSecondary, marginBottom: 2 }}
                  formatter={(val: unknown) => {
                    const num = Number(val);
                    return [
                      isMoisture
                        ? `${Math.round(clampMoisture(num))}%`
                        : `${num.toFixed(1)} °C`,
                      isMoisture
                        ? `Humedad ${wingLabel}`
                        : 'Temperatura ambiente',
                    ];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={activeColor}
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: activeColor,
                    stroke: colors.surface,
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6,
                    fill: activeColor,
                    stroke: colors.surface,
                    strokeWidth: 2,
                  }}
                  isAnimationActive={false}
                >
                  {isMoisture && (
                    <LabelList
                      dataKey="value"
                      position="top"
                      offset={10}
                      formatter={(val: unknown) =>
                        val === null || val === undefined
                          ? ''
                          : `${Math.round(clampMoisture(Number(val)))}%`
                      }
                      style={{
                        fill: colors.textPrimary,
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                  )}
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};
