# Invernadero ITSN · Página web (Vite + React)

Panel web para monitorear y controlar el riego del invernadero (ESP32-S3). Es el equivalente web de la
app móvil `App_invernadero`; **la documentación completa** (arquitectura, protocolo MQTT, base de datos,
Edge Functions y broker privado) está en el README de ese repositorio.

## Ejecutar
```bash
npm install
cp .env.example .env   # opcional
npm run dev
npm run build          # genera dist/
```

## Requisitos en Supabase
1. Ejecutar `supabase/active_sessions.sql` (sesión única por usuario en la web).
2. Ejecutar la migración `supabase/migrations/20261208000000_auditoria_y_clima.sql` del repo `App_invernadero`
   (registro de actividad, historial climático diario y protección de perfiles).
3. Desplegar las Edge Functions `admin-users` y `mqtt-config` (también en `App_invernadero`).

## Novedades
- **Configuración → Historial Climático Diario** (todos los usuarios): promedio, mínima y máxima de
  temperatura, humedad del aire y humedad del sustrato por día (7, 30 o 90 días).
- **Configuración → Registro de Actividad** (solo administradores): quién activó válvulas, encendió o apagó la
  bomba, cambió de modo o umbrales, rearmó fallas, inició sesión o gestionó usuarios, y cuándo.
- Edición de umbrales del modo automático por ala (lápiz junto a "Setpoint Auto").
- Avisos de falla del ESP32 (sensor dañado o riego sin respuesta) con botón **Rearmar**.
- Aviso cuando un comando no se pudo enviar (ESP32 fuera de línea o sin conexión al broker).
- La conexión MQTT ya no se corta al cambiar de pantalla.

## Código compartido con la app
`src/types/iot.types.ts`, `src/services/{mqttService,auditService,climateService}.ts`,
`src/store/useGreenhouseStore.ts` y `src/hooks/useMqttGreenhouse.ts` son idénticos en ambos repositorios.
Lo específico de la web está en `src/config/platform.ts`.
