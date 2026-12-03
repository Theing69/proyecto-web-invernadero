// src/components/AlarmWheelPicker.tsx
import React, { useEffect, useRef } from 'react';
import { ThemeColors } from '../types/iot.types';

interface AlarmWheelPickerProps {
  hours: number;
  minutes: number;
  seconds: number;
  colors: ThemeColors;
  onChange: (hours: number, minutes: number, seconds: number) => void;
}

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 3;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i);
const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => i);
const SECOND_OPTIONS = Array.from({ length: 60 }, (_, i) => i);

export const AlarmWheelPicker: React.FC<AlarmWheelPickerProps> = ({
  hours,
  minutes,
  seconds,
  colors,
  onChange,
}) => {
  const hourScrollRef = useRef<HTMLDivElement>(null);
  const minScrollRef = useRef<HTMLDivElement>(null);
  const secScrollRef = useRef<HTMLDivElement>(null);
  const scrollTimeouts = useRef<Record<string, number>>({});

  // Sincroniza la posición inicial de cada rueda al abrir el modal
  useEffect(() => {
    if (hourScrollRef.current) {
      hourScrollRef.current.scrollTop = hours * ITEM_HEIGHT;
    }
    if (minScrollRef.current) {
      minScrollRef.current.scrollTop = minutes * ITEM_HEIGHT;
    }
    if (secScrollRef.current) {
      secScrollRef.current.scrollTop = seconds * ITEM_HEIGHT;
    }
    // Solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = (
    e: React.UIEvent<HTMLDivElement>,
    type: 'hour' | 'min' | 'sec'
  ) => {
    const target = e.currentTarget;
    if (scrollTimeouts.current[type]) {
      window.clearTimeout(scrollTimeouts.current[type]);
    }

    scrollTimeouts.current[type] = window.setTimeout(() => {
      const maxIndex = type === 'hour' ? 23 : 59;
      const index = Math.min(
        maxIndex,
        Math.max(0, Math.round(target.scrollTop / ITEM_HEIGHT))
      );

      if (type === 'hour' && index !== hours) {
        onChange(index, minutes, seconds);
      } else if (type === 'min' && index !== minutes) {
        onChange(hours, index, seconds);
      } else if (type === 'sec' && index !== seconds) {
        onChange(hours, minutes, index);
      }
    }, 80);
  };

  const selectValueByTap = (val: number, type: 'hour' | 'min' | 'sec') => {
    if (type === 'hour') {
      hourScrollRef.current?.scrollTo({
        top: val * ITEM_HEIGHT,
        behavior: 'smooth',
      });
      onChange(val, minutes, seconds);
    } else if (type === 'min') {
      minScrollRef.current?.scrollTo({
        top: val * ITEM_HEIGHT,
        behavior: 'smooth',
      });
      onChange(hours, val, seconds);
    } else {
      secScrollRef.current?.scrollTo({
        top: val * ITEM_HEIGHT,
        behavior: 'smooth',
      });
      onChange(hours, minutes, val);
    }
  };

  const renderColumn = (
    options: number[],
    selectedValue: number,
    type: 'hour' | 'min' | 'sec',
    scrollRef: React.RefObject<HTMLDivElement | null>,
    unitLabel: string
  ) => (
    <div
      className="flex flex-col items-center flex-1"
      aria-label={`Selector de ${unitLabel}, valor actual ${selectedValue}`}
    >
      <span
        className="text-[11px] font-semibold tracking-wider mb-2"
        style={{ color: colors.textSecondary }}
      >
        {unitLabel}
      </span>

      <div
        className="w-full rounded-lg border overflow-hidden relative"
        style={{
          height: PICKER_HEIGHT,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
      >
        {/* Banda central de selección */}
        <div
          className="pointer-events-none absolute left-0 right-0 border-y z-10"
          style={{
            top: ITEM_HEIGHT,
            height: ITEM_HEIGHT,
            backgroundColor: `${colors.primary}18`,
            borderColor: `${colors.primary}55`,
          }}
        />

        <div
          ref={scrollRef}
          onScroll={(e) => handleScroll(e, type)}
          className="h-full overflow-y-auto snap-y snap-mandatory wheel-scroll"
          style={{
            paddingTop: ITEM_HEIGHT,
            paddingBottom: ITEM_HEIGHT,
          }}
        >
          {options.map((val) => {
            const isSelected = val === selectedValue;
            return (
              <button
                key={val}
                type="button"
                onClick={() => selectValueByTap(val, type)}
                className="w-full flex items-center justify-center snap-center transition-all"
                style={{ height: ITEM_HEIGHT }}
                aria-label={`${val} ${unitLabel}`}
              >
                <span
                  className="text-center tabular-nums"
                  style={{
                    color: isSelected ? colors.textPrimary : colors.textSecondary,
                    fontWeight: isSelected ? 700 : 400,
                    fontSize: isSelected ? 20 : 15,
                    opacity: isSelected ? 1 : 0.45,
                  }}
                >
                  {val.toString().padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="flex items-center justify-center py-3.5 px-3.5 rounded-xl border gap-2"
      style={{
        backgroundColor: colors.surfaceElevated,
        borderColor: colors.border,
      }}
    >
      {renderColumn(HOUR_OPTIONS, hours, 'hour', hourScrollRef, 'HORAS')}
      <span
        className="text-xl font-semibold mt-[18px]"
        style={{ color: colors.textSecondary }}
      >
        :
      </span>
      {renderColumn(MINUTE_OPTIONS, minutes, 'min', minScrollRef, 'MINUTOS')}
      <span
        className="text-xl font-semibold mt-[18px]"
        style={{ color: colors.textSecondary }}
      >
        :
      </span>
      {renderColumn(SECOND_OPTIONS, seconds, 'sec', secScrollRef, 'SEGUNDOS')}
    </div>
  );
};
