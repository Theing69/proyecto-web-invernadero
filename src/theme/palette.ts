// src/theme/palette.ts
import { ThemeColors, ThemeMode } from '../types/iot.types';

export const PALETTES: Record<ThemeMode, ThemeColors> = {
  light: {
    background: '#F9F8F6',         // Marfil / Papel cálido
    surface: '#FFFFFF',            // Blanco puro para tarjetas
    surfaceElevated: '#F1EFEA',    // Crema piedra para controles e inputs
    textPrimary: '#2C2C2A',        // Carbón cálido (AAA Contrast)
    textSecondary: '#66645E',      // Gris piedra (AA Contrast)
    border: '#E5E2DC',             // Micro-borde cálido
    primary: '#558b2f',            // Verde hoja principal
    success: '#2E6F40',            // Verde salvia profundo
    warning: '#B45309',            // Ámbar tostado
    danger: '#B91C1C',             // Rojo arcilla intenso
    chartTemp: '#558b2f',          // Línea temperatura
    chartMoistureLeft: '#558b2f',  // Humedad ala izquierda
    chartMoistureRight: '#4A7C59', // Verde botánico sobrio
  },
  dark: {
    background: '#191918',         // Pizarra cálido profundo
    surface: '#232321',            // Superficie elevada sobria
    surfaceElevated: '#2D2D2A',    // Contenedor secundario cálido
    textPrimary: '#EAE7E1',        // Blanco hueso suave (AAA Contrast)
    textSecondary: '#A3A09A',      // Gris piedra claro (AA Contrast)
    border: '#383834',             // Borde sutil grafito
    primary: '#558b2f',            // Verde hoja luminoso para modo oscuro
    success: '#529E66',            // Verde salvia suave
    warning: '#D97706',            // Ámbar cálido
    danger: '#DC2626',             // Carmesí sobrio
    chartTemp: '#558b2f',          // Línea temperatura
    chartMoistureLeft: '#558b2f',  // Humedad ala izquierda
    chartMoistureRight: '#68A67D', // Salvia claro
  },
};

export const DESIGN_TOKENS = {
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
  },
  spacing: {
    xs: 6,
    sm: 10,
    md: 16,
    lg: 22,
    xl: 28,
  },
  touchTarget: {
    minHeight: 48,
    minWidth: 48,
  },
};
