// src/components/ControlPanel.tsx
import React, { useEffect, useState } from 'react';
import {
  SlidersHorizontal,
  Sprout,
  Hand,
  Power,
  PowerOff,
  StopCircle,
  PauseCircle,
  Waves,
  Droplet,
  Hourglass,
  RotateCcw,
  AlertCircle,
  AlertOctagon,
  Pencil,
} from 'lucide-react';
import { OperationMode, ThemeColors, WingId, WingState } from '../types/iot.types';
import { AlarmWheelPicker } from './AlarmWheelPicker';
import { THRESHOLD_LIMITS } from '../store/useGreenhouseStore';

interface ControlPanelProps {
  operationMode: OperationMode;
  autoEnabled: boolean;
  pumpActive: boolean;
  wings: Record<WingId, WingState>;
  colors: ThemeColors;
  onChangeMode: (mode: OperationMode) => void;
  onToggleAutoEnabled: () => void;
  onTogglePump: () => void;
  onActivateValveWithTimer: (
    wingId: WingId,
    hours: number,
    minutes: number,
    seconds: number
  ) => boolean;
  onDeactivateValve: (wingId: WingId) => void;
  onUpdateThresholds: (wingId: WingId, min: number, max: number) => boolean;
  onClearFault: (wingId: WingId) => void;
}

const FAULT_MESSAGES: Record<string, string> = {
  sensor: 'Sensor de humedad dañado o desconectado. El riego de esta ala quedó bloqueado.',
  no_response:
    'Se regó el tiempo máximo y la humedad no subió (¿sin agua, fuga o sensor fuera de la tierra?). Riego bloqueado.',
};

/** Estado visual de un ala: qué etiqueta y color mostrar */
const wingStatus = (
  wing: WingState,
  isManual: boolean,
  autoEnabled: boolean,
  colors: ThemeColors
): { label: string; color: string } => {
  if (!isManual && autoEnabled && (wing.autoState === 'fault' || wing.fault)) {
    return { label: 'FALLA', color: colors.danger };
  }
  if (!wing.sensorOk) return { label: 'SENSOR', color: colors.danger };
  if (wing.valveOpen) return { label: 'REGANDO', color: colors.success };
  if (isManual && wing.armed) return { label: 'ARMADA', color: colors.warning };
  if (!isManual && autoEnabled && wing.autoState === 'soaking') {
    return { label: 'PAUSA', color: colors.warning };
  }
  return { label: 'INACTIVA', color: colors.textSecondary };
};

const formatCountdown = (totalSeconds: number): string => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs.toString().padStart(2, '0')}:${mins
    .toString()
    .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
  operationMode,
  autoEnabled,
  pumpActive,
  wings,
  colors,
  onChangeMode,
  onToggleAutoEnabled,
  onTogglePump,
  onActivateValveWithTimer,
  onDeactivateValve,
  onUpdateThresholds,
  onClearFault,
}) => {
  const isManual = operationMode === 'MANUAL';

  const [timerModalWing, setTimerModalWing] = useState<WingId | null>(null);
  const [draftHours, setDraftHours] = useState<number>(0);
  const [draftMinutes, setDraftMinutes] = useState<number>(1);
  const [draftSeconds, setDraftSeconds] = useState<number>(0);
  const [zeroTimeError, setZeroTimeError] = useState<boolean>(false);

  const [showPumpWarningModal, setShowPumpWarningModal] = useState<boolean>(false);

  // Modal de umbrales del modo automático
  const [thresholdWing, setThresholdWing] = useState<WingId | null>(null);
  const [draftMin, setDraftMin] = useState<number>(40);
  const [draftMax, setDraftMax] = useState<number>(65);

  // Cierre de modales con tecla Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (timerModalWing !== null) setTimerModalWing(null);
        if (showPumpWarningModal) setShowPumpWarningModal(false);
        if (thresholdWing !== null) setThresholdWing(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [timerModalWing, showPumpWarningModal, thresholdWing]);

  const anyValveActiveWithTimer =
    (wings.left.armed && wings.left.remainingSeconds > 0) ||
    (wings.right.armed && wings.right.remainingSeconds > 0);

  const handlePumpButtonPress = () => {
    if (!pumpActive && !anyValveActiveWithTimer) {
      setShowPumpWarningModal(true);
      return;
    }
    onTogglePump();
  };

  const openTimerConfigModal = (wing: WingState) => {
    setDraftHours(wing.timerHours);
    setDraftMinutes(wing.timerMinutes);
    setDraftSeconds(wing.timerSeconds);
    setZeroTimeError(false);
    setTimerModalWing(wing.id);
  };

  const handleValveButtonPress = (wing: WingState) => {
    if (!isManual) return;

    if (wing.armed) {
      onDeactivateValve(wing.id);
    } else {
      openTimerConfigModal(wing);
    }
  };

  // Solo abre el selector: nada se envía al ESP32 hasta pulsar "Listo".
  // Al confirmar, el nuevo tiempo reemplaza al restante.
  const handleResetAndReconfigure = (wing: WingState) => {
    if (!isManual) return;
    openTimerConfigModal(wing);
  };

  const openThresholdModal = (wing: WingState) => {
    setDraftMin(wing.minMoistureThreshold);
    setDraftMax(wing.maxMoistureThreshold);
    setThresholdWing(wing.id);
  };

  const thresholdError =
    draftMin < THRESHOLD_LIMITS.min
      ? `El mínimo debe ser al menos ${THRESHOLD_LIMITS.min}%.`
      : draftMax > THRESHOLD_LIMITS.max
      ? `El máximo no puede superar ${THRESHOLD_LIMITS.max}%.`
      : draftMax - draftMin < THRESHOLD_LIMITS.minGap
      ? `Deja al menos ${THRESHOLD_LIMITS.minGap}% entre mínimo y máximo.`
      : null;

  const clampPct = (v: number) => Math.min(100, Math.max(0, v));

  const handleSaveThresholds = () => {
    if (!thresholdWing || thresholdError) return;
    if (onUpdateThresholds(thresholdWing, draftMin, draftMax)) {
      setThresholdWing(null);
    }
  };

  const handleConfirmTimerModal = () => {
    if (!timerModalWing) return;
    const totalSecs = draftHours * 3600 + draftMinutes * 60 + draftSeconds;
    if (totalSecs <= 0) {
      setZeroTimeError(true);
      return;
    }
    onActivateValveWithTimer(timerModalWing, draftHours, draftMinutes, draftSeconds);
    setTimerModalWing(null);
  };

  const renderWingCard = (wing: WingState) => {
    const status = wingStatus(wing, isManual, autoEnabled, colors);
    const statusColor = status.color;
    const isActiveStatus = status.label !== 'INACTIVA';
    const initialTotalSeconds =
      wing.timerHours * 3600 + wing.timerMinutes * 60 + wing.timerSeconds;
    const hasStartedCounting =
      wing.armed && wing.remainingSeconds < initialTotalSeconds;
    const hasFault = !isManual && autoEnabled && (wing.autoState === 'fault' || wing.fault !== '');

    return (
      <article
        key={wing.id}
        className="rounded-2xl p-[22px] border flex flex-col gap-4"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        {/* Cabecera del Ala */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              }}
            >
              <Droplet
                size={20}
                color={wing.valveOpen ? colors.primary : colors.textSecondary}
              />
            </div>
            <div>
              <h3
                className="text-base font-bold leading-snug m-0"
                style={{ color: colors.textPrimary }}
              >
                {wing.name}
              </h3>
              <button
                type="button"
                onClick={() => openThresholdModal(wing)}
                className="text-xs mt-0.5 inline-flex items-center gap-1.5 hover:underline"
                style={{ color: colors.textSecondary }}
                aria-label={`Editar umbrales automáticos de ${wing.name}`}
                title="Editar umbrales del modo automático"
              >
                Setpoint Auto: {wing.minMoistureThreshold}% – {wing.maxMoistureThreshold}%
                <Pencil size={12} color={colors.primary} />
              </button>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: isActiveStatus ? `${statusColor}18` : colors.surfaceElevated,
              borderColor: isActiveStatus ? `${statusColor}50` : colors.border,
            }}
            aria-label={`Estado de ${wing.name}: ${status.label.toLowerCase()}`}
          >
            <span
              className="w-[7px] h-[7px] rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <span
              className="text-[11px] font-bold tracking-wide"
              style={{ color: statusColor }}
            >
              {status.label}
            </span>
          </div>
        </div>

        {/* Métricas locales */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="p-3.5 rounded-xl border"
            style={{
              backgroundColor: wing.sensorOk ? colors.surfaceElevated : `${colors.danger}12`,
              borderColor: wing.sensorOk ? colors.border : colors.danger,
            }}
            aria-label={
              wing.sensorOk
                ? `Humedad del suelo en ${wing.name}: ${wing.soilMoisture.toFixed(1)} por ciento`
                : `Sensor de humedad en ${wing.name} desconectado o con fallo`
            }
          >
            <p
              className="text-xs font-medium m-0"
              style={{ color: wing.sensorOk ? colors.textSecondary : colors.danger }}
            >
              Humedad del Sustrato
            </p>
            {wing.sensorOk ? (
              <p
                className="text-2xl font-bold mt-1.5 m-0 tabular-nums"
                style={{ color: colors.textPrimary }}
              >
                {wing.soilMoisture.toFixed(1)}
                <span
                  className="text-sm font-semibold"
                  style={{ color: colors.primary }}
                >
                  {' '}
                  %
                </span>
              </p>
            ) : (
              <div className="flex items-center gap-1.5 mt-2" role="alert">
                <AlertCircle size={16} color={colors.danger} className="shrink-0" />
                <span
                  className="text-xs font-bold leading-snug"
                  style={{ color: colors.danger }}
                >
                  Sensor desconectado / fallo
                </span>
              </div>
            )}
          </div>

          <div
            className="p-3.5 rounded-xl border"
            style={{
              backgroundColor: wing.sensorOk ? colors.surfaceElevated : `${colors.danger}12`,
              borderColor: wing.sensorOk ? colors.border : colors.danger,
            }}
            aria-label={`Sensor de ${wing.name}: ${
              wing.sensorOk ? 'funcionando' : 'con falla'
            }, lectura cruda ${wing.rawAdc ?? 'sin dato'}`}
            title="Lectura cruda del ADC (útil para calibrar el sensor)"
          >
            <p
              className="text-xs font-medium m-0"
              style={{ color: wing.sensorOk ? colors.textSecondary : colors.danger }}
            >
              Sensor (ADC crudo)
            </p>
            <p
              className="text-2xl font-bold mt-1.5 m-0 tabular-nums"
              style={{ color: wing.sensorOk ? colors.textPrimary : colors.danger }}
            >
              {wing.rawAdc ?? '—'}
              <span
                className="text-sm font-semibold"
                style={{ color: wing.sensorOk ? colors.success : colors.danger }}
              >
                {wing.sensorOk ? ' OK' : ' FALLO'}
              </span>
            </p>
          </div>
        </div>

        {/* Aviso de sensor desconectado / fallo visible en cualquier modo */}
        {!wing.sensorOk && !hasFault && (
          <div
            role="alert"
            className="flex items-center gap-2.5 border rounded-xl p-3"
            style={{ backgroundColor: `${colors.danger}12`, borderColor: colors.danger }}
          >
            <AlertOctagon size={20} color={colors.danger} className="shrink-0" />
            <p className="flex-1 text-[13px] font-semibold leading-[18px] m-0" style={{ color: colors.danger }}>
              Sensor desconectado / fallo en {wing.name}. El riego automático de esta ala está bloqueado por seguridad.
            </p>
          </div>
        )}

        {/* Aviso de falla en modo automático con botón de rearme */}
        {hasFault && (
          <div
            role="alert"
            className="flex items-center gap-2.5 border rounded-xl p-3"
            style={{ backgroundColor: `${colors.danger}12`, borderColor: colors.danger }}
          >
            <AlertOctagon size={20} color={colors.danger} className="shrink-0" />
            <p className="flex-1 text-[13px] font-semibold leading-[18px] m-0" style={{ color: colors.danger }}>
              {FAULT_MESSAGES[wing.fault] ?? 'Riego bloqueado por seguridad.'}
            </p>
            <button
              type="button"
              onClick={() => onClearFault(wing.id)}
              className="min-h-10 px-3.5 rounded-lg font-bold text-[13px] text-white hover:opacity-90"
              style={{ backgroundColor: colors.danger }}
              aria-label={`Rearmar riego automático de ${wing.name}`}
            >
              Rearmar
            </button>
          </div>
        )}

        {/* Estado del Temporizador y Botones */}
        <div
          className="pt-3.5 border-t flex flex-col gap-3 mt-auto"
          style={{ borderTopColor: colors.border }}
        >
          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <p
              className="text-[13px] leading-relaxed flex-1 m-0"
              style={{ color: colors.textSecondary }}
            >
              {!isManual
                ? !autoEnabled
                  ? 'Riego automático en espera — Actívalo arriba para habilitar las válvulas.'
                  : wing.autoState === 'watering'
                  ? `Regando — se detendrá al llegar a ${wing.maxMoistureThreshold}% (máx. 10 min por ciclo).`
                  : wing.autoState === 'soaking'
                  ? 'Pausa de infiltración — el agua se absorbe antes de volver a medir.'
                  : wing.autoState === 'fault'
                  ? 'Riego bloqueado por seguridad — revisa el aviso y pulsa Rearmar.'
                  : `En reposo — regará cuando la humedad baje a ${wing.minMoistureThreshold}%.`
                : !wing.armed
                ? 'Configura un temporizador para habilitar el riego en esta ala.'
                : pumpActive
                ? 'Riego activo — El temporizador está descontando.'
                : hasStartedCounting
                ? 'Temporizador en pausa — Enciende la bomba para reanudar.'
                : 'Tiempo preparado — Enciende la bomba para iniciar el conteo.'}
            </p>

            {isManual && wing.armed && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border shrink-0"
                style={{
                  backgroundColor: pumpActive
                    ? `${colors.success}15`
                    : `${colors.warning}15`,
                  borderColor: pumpActive ? colors.success : colors.warning,
                }}
                aria-label={`Tiempo restante: ${formatCountdown(
                  wing.remainingSeconds
                )}`}
              >
                {pumpActive ? (
                  <Hourglass size={15} color={colors.success} />
                ) : (
                  <PauseCircle size={15} color={colors.warning} />
                )}
                <span
                  className="text-[13px] font-bold tabular-nums"
                  style={{ color: pumpActive ? colors.success : colors.warning }}
                >
                  {formatCountdown(wing.remainingSeconds)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!isManual}
              onClick={() => handleValveButtonPress(wing)}
              className="flex-1 min-h-12 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-opacity hover:opacity-90"
              style={{
                backgroundColor: !isManual
                  ? colors.surfaceElevated
                  : wing.armed
                  ? colors.danger
                  : colors.primary,
                border: !isManual ? `1px solid ${colors.border}` : '1px solid transparent',
                opacity: !isManual ? 0.6 : 1,
                color: !isManual ? colors.textSecondary : '#FFFFFF',
              }}
              aria-label={
                !isManual
                  ? `${wing.name} en modo automático`
                  : wing.armed
                  ? `Apagar electroválvula de ${wing.name}`
                  : `Configurar y encender electroválvula de ${wing.name}`
              }
            >
              {wing.armed ? (
                <PowerOff
                  size={18}
                  color={!isManual ? colors.textSecondary : '#FFFFFF'}
                />
              ) : (
                <Power
                  size={18}
                  color={!isManual ? colors.textSecondary : '#FFFFFF'}
                />
              )}
              <span>
                {!isManual
                  ? autoEnabled
                    ? 'Gestionado en Automático'
                    : 'Automático en Espera'
                  : wing.armed
                  ? 'Apagar Válvula'
                  : 'Encender Electroválvula'}
              </span>
            </button>

            {isManual && wing.armed && (
              <button
                type="button"
                onClick={() => handleResetAndReconfigure(wing)}
                className="min-h-12 flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl border font-semibold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
                aria-label={`Cambiar el tiempo de riego de ${wing.name}`}
              >
                <RotateCcw size={17} color={colors.textPrimary} />
                <span>Cambiar tiempo</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Selector Global de Modo: Automático vs Manual */}
      <section
        className="rounded-2xl p-[22px] border flex flex-col gap-4"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
          >
            <SlidersHorizontal size={20} color={colors.primary} />
          </div>
          <div className="flex-1">
            <h2
              className="text-base font-bold leading-snug m-0"
              style={{ color: colors.textPrimary }}
            >
              Régimen de Operación
            </h2>
            <p
              className="text-[13px] mt-0.5 m-0"
              style={{ color: colors.textSecondary }}
            >
              {operationMode === 'AUTO'
                ? 'Activa o desactiva el riego automático desde el botón inferior.'
                : 'Control directo por temporizador para cada electroválvula y bomba.'}
            </p>
          </div>
        </div>

        <div
          className="flex rounded-xl p-1 border gap-1"
          style={{
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          }}
          role="radiogroup"
          aria-label="Modo de operación"
        >
          <button
            type="button"
            role="radio"
            aria-checked={operationMode === 'AUTO'}
            aria-label="Modo Automático"
            onClick={() => onChangeMode('AUTO')}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 rounded-lg font-bold text-sm transition-colors"
            style={{
              backgroundColor:
                operationMode === 'AUTO' ? colors.primary : 'transparent',
              color:
                operationMode === 'AUTO' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            <Sprout
              size={17}
              color={operationMode === 'AUTO' ? '#FFFFFF' : colors.textSecondary}
            />
            <span>Automático</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={operationMode === 'MANUAL'}
            aria-label="Modo Manual"
            onClick={() => onChangeMode('MANUAL')}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 rounded-lg font-bold text-sm transition-colors"
            style={{
              backgroundColor:
                operationMode === 'MANUAL' ? colors.primary : 'transparent',
              color:
                operationMode === 'MANUAL' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            <Hand
              size={17}
              color={operationMode === 'MANUAL' ? '#FFFFFF' : colors.textSecondary}
            />
            <span>Manual</span>
          </button>
        </div>
      </section>

      {/* Control de Activación de Riego Automático (Exclusivo en Modo Automático) */}
      {!isManual && (
        <section
          className="rounded-2xl p-[22px] border flex flex-col gap-4"
          style={{
            backgroundColor: colors.surface,
            borderColor: autoEnabled ? colors.success : colors.border,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: autoEnabled
                  ? `${colors.success}18`
                  : colors.surfaceElevated,
                borderColor: autoEnabled ? `${colors.success}50` : colors.border,
              }}
            >
              <Sprout
                size={24}
                color={autoEnabled ? colors.success : colors.primary}
              />
            </div>
            <div className="flex-1">
              <h2
                className="text-base font-bold m-0"
                style={{ color: colors.textPrimary }}
              >
                Riego Automático
              </h2>
              <p
                className="text-[13px] mt-0.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                {autoEnabled
                  ? 'Activo — El ESP32 controla válvulas y bomba según humedad.'
                  : 'Desactivado — Presiona el botón para habilitar el riego automático.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAutoEnabled}
            className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl py-3 px-4 font-bold text-sm text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: autoEnabled ? colors.danger : colors.primary,
            }}
            aria-label={
              autoEnabled
                ? 'Desactivar riego automático'
                : 'Activar riego automático'
            }
          >
            {autoEnabled ? (
              <StopCircle size={19} color="#FFFFFF" />
            ) : (
              <Power size={19} color="#FFFFFF" />
            )}
            <span>
              {autoEnabled
                ? 'Desactivar Riego Automático'
                : 'Activar Riego Automático'}
            </span>
          </button>
        </section>
      )}

      {/* Bomba Principal (Exclusivo en Modo Manual) */}
      {isManual && (
        <section
          className="rounded-2xl p-[22px] border flex flex-col gap-4"
          style={{
            backgroundColor: colors.surface,
            borderColor: pumpActive ? colors.success : colors.border,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: pumpActive
                  ? `${colors.success}18`
                  : colors.surfaceElevated,
                borderColor: pumpActive ? `${colors.success}50` : colors.border,
              }}
            >
              <Waves
                size={24}
                color={pumpActive ? colors.success : colors.primary}
              />
            </div>
            <div className="flex-1">
              <h2
                className="text-base font-bold m-0"
                style={{ color: colors.textPrimary }}
              >
                Bomba Principal de Riego
              </h2>
              <p
                className="text-[13px] mt-0.5 m-0"
                style={{ color: colors.textSecondary }}
              >
                {pumpActive
                  ? 'Impulsando caudal — Los temporizadores están en marcha.'
                  : anyValveActiveWithTimer
                  ? 'Bomba en pausa — Presiona para iniciar o reanudar el conteo.'
                  : 'Configura al menos una electroválvula antes de activar el caudal.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePumpButtonPress}
            className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl py-3 px-4 font-bold text-sm text-white transition-opacity hover:opacity-90"
            style={{
              backgroundColor: pumpActive ? colors.danger : colors.primary,
            }}
            aria-label={
              pumpActive
                ? 'Apagar bomba y pausar contadores'
                : 'Encender bomba e iniciar contadores'
            }
          >
            {pumpActive ? (
              <PauseCircle size={19} color="#FFFFFF" />
            ) : (
              <Power size={19} color="#FFFFFF" />
            )}
            <span>
              {pumpActive
                ? 'Apagar Bomba (Pausar Contadores)'
                : 'Encender Bomba'}
            </span>
          </button>
        </section>
      )}

      {/* Tarjetas por Ala (Responsive: 1 columna en móvil, 2 en escritorio) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderWingCard(wings.left)}
        {renderWingCard(wings.right)}
      </div>

      {/* MODAL 1: Configurar Tiempo con Scroll (Horas, Minutos, Segundos) */}
      {timerModalWing !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => setTimerModalWing(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-2xl border p-[22px] flex flex-col gap-4 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Configurar temporizador de riego"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p
                className="text-[11px] font-bold tracking-widest m-0"
                style={{ color: colors.primary }}
              >
                TEMPORIZADOR DE RIEGO
              </p>
              <h3
                className="text-xl font-bold mt-1 m-0"
                style={{ color: colors.textPrimary }}
              >
                {wings[timerModalWing].name}
              </h3>
              <p
                className="text-[13px] leading-relaxed mt-1 m-0"
                style={{ color: colors.textSecondary }}
              >
                {wings[timerModalWing].armed
                  ? `Tiempo restante actual: ${formatCountdown(
                      wings[timerModalWing].remainingSeconds
                    )}. El nuevo tiempo lo reemplazará al pulsar Listo.`
                  : 'El conteo comenzará únicamente cuando enciendas la bomba principal.'}
              </p>
            </div>

            <AlarmWheelPicker
              hours={draftHours}
              minutes={draftMinutes}
              seconds={draftSeconds}
              colors={colors}
              onChange={(h, m, s) => {
                setDraftHours(h);
                setDraftMinutes(m);
                setDraftSeconds(s);
                if (h * 3600 + m * 60 + s > 0) setZeroTimeError(false);
              }}
            />

            {zeroTimeError && (
              <p
                className="text-[13px] font-semibold text-center m-0"
                style={{ color: colors.danger }}
                role="alert"
              >
                Selecciona una duración mayor a 00:00:00
              </p>
            )}

            <div className="flex gap-3 mt-1">
              <button
                type="button"
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
                onClick={() => setTimerModalWing(null)}
                aria-label="Cancelar configuración de tiempo"
              >
                Cancelar
              </button>

              <button
                type="button"
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: colors.primary }}
                onClick={handleConfirmTimerModal}
                aria-label="Confirmar tiempo seleccionado"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Umbrales de humedad del modo automático */}
      {thresholdWing !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => setThresholdWing(null)}
        >
          <div
            className="w-full max-w-[420px] rounded-2xl border p-[22px] flex flex-col gap-4 shadow-2xl"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}
            role="dialog"
            aria-modal="true"
            aria-label="Umbrales del modo automático"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-[11px] font-bold tracking-widest m-0" style={{ color: colors.primary }}>
                UMBRALES DEL MODO AUTOMÁTICO
              </p>
              <h3 className="text-xl font-bold mt-1 m-0" style={{ color: colors.textPrimary }}>
                {wings[thresholdWing].name}
              </h3>
              <p className="text-[13px] leading-relaxed mt-1 m-0" style={{ color: colors.textSecondary }}>
                El ESP32 abre la válvula al bajar del mínimo y la cierra al alcanzar el máximo. Se
                guarda en el ESP32 aunque se reinicie.
              </p>
            </div>

            {(
              [
                { key: 'min', label: 'Mínimo (inicia riego)', value: draftMin, set: setDraftMin },
                { key: 'max', label: 'Máximo (detiene riego)', value: draftMax, set: setDraftMax },
              ] as const
            ).map((row) => (
              <div key={row.key} className="flex flex-col gap-2">
                <label
                  htmlFor={`threshold-${row.key}`}
                  className="text-sm font-semibold"
                  style={{ color: colors.textPrimary }}
                >
                  {row.label}: <span className="tabular-nums">{row.value}%</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id={`threshold-${row.key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={row.value}
                    onChange={(e) => row.set(clampPct(Number(e.target.value)))}
                    className="flex-1"
                    style={{ accentColor: colors.primary }}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={row.value}
                    onChange={(e) => row.set(clampPct(Math.round(Number(e.target.value) || 0)))}
                    className="w-16 rounded-lg border px-2 py-1.5 text-sm tabular-nums"
                    style={{
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    }}
                    aria-label={`${row.label} en porcentaje`}
                  />
                </div>
              </div>
            ))}

            {thresholdError && (
              <p className="text-[13px] font-semibold text-center m-0" style={{ color: colors.danger }} role="alert">
                {thresholdError}
              </p>
            )}

            <div className="flex gap-3 mt-1">
              <button
                type="button"
                className="flex-1 min-h-12 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                }}
                onClick={() => setThresholdWing(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={Boolean(thresholdError)}
                className="flex-1 min-h-12 rounded-xl font-bold text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: colors.primary }}
                onClick={handleSaveThresholds}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Ventana emergente cuando no hay válvulas configuradas */}
      {showPumpWarningModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          style={{ backgroundColor: 'rgba(18, 18, 17, 0.6)' }}
          onClick={() => setShowPumpWarningModal(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-2xl border p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${colors.primary}18` }}
            >
              <AlertCircle size={28} color={colors.primary} />
            </div>

            <p
              className="text-[15px] font-semibold leading-relaxed m-0"
              style={{ color: colors.textPrimary }}
            >
              Debes configurar al menos una electroválvula antes de encender la bomba.
            </p>

            <button
              type="button"
              className="w-full min-h-12 rounded-xl font-bold text-sm text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: colors.primary }}
              onClick={() => setShowPumpWarningModal(false)}
              aria-label="Entendido, cerrar aviso"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
