// src/screens/MapScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Menu,
  ArrowLeft,
  Sun,
  Moon,
  MapPin,
  LocateFixed,
  ExternalLink,
  Navigation,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useGreenhouseStore } from '../store/useGreenhouseStore';
import { PALETTES } from '../theme/palette';

const GREENHOUSE_COORDS = {
  lat: 21.371417,
  lng: -102.869333,
  title: 'Invernadero ITSN',
  description:
    '94CJ+H77 Col. Lindavista, Zacatecas (21°22\'17.1"N 102°52\'09.6"W)',
  googleMapsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=21.371417,-102.869333',
};

interface UserPosition {
  lat: number;
  lng: number;
  accuracy: number;
}

type GeoStatus = 'idle' | 'loading' | 'active' | 'denied' | 'error';

/**
 * Calcula la distancia en metros entre dos coordenadas usando la fórmula de Haversine.
 */
function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radio terrestre en metros
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

const createGreenhouseIcon = (primaryColor: string) =>
  L.divIcon({
    className: '',
    html: `
      <div style="
        width: 36px;
        height: 36px;
        border-radius: 50% 50% 50% 0;
        background: ${primaryColor};
        border: 3px solid #ffffff;
        transform: rotate(-45deg);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #ffffff;
          transform: rotate(45deg);
        "></div>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -34],
  });

const createUserIcon = () =>
  L.divIcon({
    className: '',
    html: `
      <div style="
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #2563EB;
        border: 3px solid #ffffff;
        box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.28), 0 2px 6px rgba(0,0,0,0.35);
      "></div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });

export const MapScreen: React.FC = () => {
  const { theme, toggleTheme } = useGreenhouseStore();
  const { setMenuOpen, setActiveScreen } = useAuthStore();
  const colors = PALETTES[theme];

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const greenhouseMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userCircleRef = useRef<L.Circle | null>(null);
  const connectingLineRef = useRef<L.Polyline | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [userPos, setUserPos] = useState<UserPosition | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const distanceMeters = userPos
    ? calculateDistanceMeters(
        userPos.lat,
        userPos.lng,
        GREENHOUSE_COORDS.lat,
        GREENHOUSE_COORDS.lng
      )
    : null;

  // Inicialización del mapa Leaflet + marcador fijo del Invernadero ITSN
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [GREENHOUSE_COORDS.lat, GREENHOUSE_COORDS.lng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const ghMarker = L.marker(
      [GREENHOUSE_COORDS.lat, GREENHOUSE_COORDS.lng],
      { icon: createGreenhouseIcon(colors.primary) }
    )
      .addTo(map)
      .bindPopup(
        `<div style="min-width: 200px; font-family: system-ui, sans-serif;">
          <strong style="font-size: 14px; color: #191918;">${GREENHOUSE_COORDS.title}</strong>
          <p style="margin: 4px 0 0; font-size: 12px; color: #555; line-height: 1.4;">
            ${GREENHOUSE_COORDS.description}
          </p>
        </div>`
      )
      .openPopup();

    mapInstanceRef.current = map;
    greenhouseMarkerRef.current = ghMarker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      greenhouseMarkerRef.current = null;
      userMarkerRef.current = null;
      userCircleRef.current = null;
      connectingLineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualiza el marcador del usuario y la línea de distancia en el mapa
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !userPos) return;

    const latLng: L.LatLngExpression = [userPos.lat, userPos.lng];

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(latLng, { icon: createUserIcon() })
        .addTo(map)
        .bindPopup('<strong>Tu ubicación actual</strong>');
    } else {
      userMarkerRef.current.setLatLng(latLng);
    }

    if (!userCircleRef.current) {
      userCircleRef.current = L.circle(latLng, {
        radius: Math.min(userPos.accuracy, 200),
        color: '#2563EB',
        fillColor: '#2563EB',
        fillOpacity: 0.12,
        weight: 1,
      }).addTo(map);
    } else {
      userCircleRef.current.setLatLng(latLng);
      userCircleRef.current.setRadius(Math.min(userPos.accuracy, 200));
    }

    const lineCoords: L.LatLngExpression[] = [
      latLng,
      [GREENHOUSE_COORDS.lat, GREENHOUSE_COORDS.lng],
    ];
    if (!connectingLineRef.current) {
      connectingLineRef.current = L.polyline(lineCoords, {
        color: colors.primary,
        weight: 2.5,
        dashArray: '6, 8',
        opacity: 0.85,
      }).addTo(map);
    } else {
      connectingLineRef.current.setLatLngs(lineCoords);
    }
  }, [userPos, colors.primary]);

  const handleGeoError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setGeoStatus('denied');
      setGeoMessage(
        'Permiso de ubicación denegado. Puedes habilitarlo en la configuración de tu navegador para calcular la distancia al invernadero.'
      );
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setGeoStatus('error');
      setGeoMessage('No fue posible determinar tu ubicación actual.');
    } else if (err.code === err.TIMEOUT) {
      setGeoStatus('error');
      setGeoMessage('Se agotó el tiempo de espera al obtener tu ubicación.');
    } else {
      setGeoStatus('error');
      setGeoMessage('Ocurrió un error al consultar la geolocalización.');
    }
  }, []);

  const requestUserLocation = useCallback(
    (centerAfterFix = false) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoStatus('error');
        setGeoMessage('Tu navegador no soporta la API de geolocalización.');
        return;
      }

      setGeoStatus('loading');
      setGeoMessage(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nextPos: UserPosition = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setUserPos(nextPos);
          setGeoStatus('active');
          setGeoMessage(null);

          if (centerAfterFix && mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([nextPos.lat, nextPos.lng], 16, {
              duration: 0.8,
            });
          }
        },
        handleGeoError,
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 10000,
        }
      );

      if (watchIdRef.current === null) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            setUserPos({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            });
            setGeoStatus('active');
            setGeoMessage(null);
          },
          () => {
            // El error inicial ya se maneja en getCurrentPosition
          },
          {
            enableHighAccuracy: true,
            maximumAge: 15000,
            timeout: 15000,
          }
        );
      }
    },
    [handleGeoError]
  );

  // Solicitar geolocalización al abrir la pantalla y limpiar watchPosition al salir
  useEffect(() => {
    requestUserLocation(false);

    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [requestUserLocation]);

  const handleCenterGreenhouse = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.flyTo(
      [GREENHOUSE_COORDS.lat, GREENHOUSE_COORDS.lng],
      17,
      { duration: 0.8 }
    );
    greenhouseMarkerRef.current?.openPopup();
  };

  const handleCenterUser = () => {
    if (userPos && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([userPos.lat, userPos.lng], 16, {
        duration: 0.8,
      });
      userMarkerRef.current?.openPopup();
    } else {
      requestUserLocation(true);
    }
  };

  return (
    <main className="w-full max-w-5xl mx-auto px-[18px] pt-5 pb-12 flex flex-col gap-4">
      {/* Cabecera Superior */}
      <header className="flex items-center justify-between mb-1 gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú de navegación"
          >
            <Menu size={22} color={colors.textPrimary} />
          </button>

          <div className="flex-1 min-w-0">
            <p
              className="text-[10px] font-bold tracking-widest m-0"
              style={{ color: colors.primary }}
            >
              GEOLOCALIZACIÓN EN TIEMPO REAL
            </p>
            <h1
              className="text-2xl font-bold leading-[30px] m-0 truncate"
              style={{ color: colors.textPrimary }}
            >
              Ubicación del Invernadero
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={() => setActiveScreen('DASHBOARD')}
            aria-label="Volver al Panel de Monitoreo"
            title="Volver al Panel de Monitoreo"
          >
            <ArrowLeft size={21} color={colors.textPrimary} />
          </button>

          <button
            type="button"
            className="w-12 h-12 rounded-xl border flex items-center justify-center transition-opacity hover:opacity-80"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
            }}
            onClick={toggleTheme}
            aria-label={
              theme === 'dark'
                ? 'Cambiar a modo claro cálido'
                : 'Cambiar a modo oscuro cálido'
            }
          >
            {theme === 'dark' ? (
              <Sun size={22} color={colors.primary} />
            ) : (
              <Moon size={22} color={colors.primary} />
            )}
          </button>
        </div>
      </header>

      {/* Tarjeta de Información del Invernadero y Distancia */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className="p-4 rounded-2xl border flex items-start gap-3"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div
            className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${colors.primary}18`,
              borderColor: `${colors.primary}45`,
            }}
          >
            <MapPin size={21} color={colors.primary} />
          </div>
          <div className="flex-1 min-w-0">
            <h2
              className="text-[15px] font-bold m-0"
              style={{ color: colors.textPrimary }}
            >
              {GREENHOUSE_COORDS.title}
            </h2>
            <p
              className="text-xs leading-relaxed mt-1 m-0"
              style={{ color: colors.textSecondary }}
            >
              {GREENHOUSE_COORDS.description}
            </p>
            <p
              className="text-[11px] font-mono mt-1.5 m-0"
              style={{ color: colors.textSecondary }}
            >
              Lat: {GREENHOUSE_COORDS.lat} · Lng: {GREENHOUSE_COORDS.lng}
            </p>
          </div>
        </div>

        <div
          className="p-4 rounded-2xl border flex items-start gap-3"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div
            className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            }}
          >
            {geoStatus === 'loading' ? (
              <Loader2
                size={20}
                className="animate-spin"
                color={colors.primary}
              />
            ) : (
              <Navigation
                size={20}
                color={distanceMeters !== null ? colors.success : colors.textSecondary}
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p
              className="text-xs font-medium m-0"
              style={{ color: colors.textSecondary }}
            >
              Distancia desde tu ubicación
            </p>
            <p
              className="text-2xl font-bold mt-1 m-0 tabular-nums"
              style={{ color: colors.textPrimary }}
            >
              {distanceMeters !== null
                ? formatDistance(distanceMeters)
                : geoStatus === 'loading'
                ? 'Localizando...'
                : 'No disponible'}
            </p>
            {userPos && (
              <p
                className="text-[11px] font-mono mt-1 m-0"
                style={{ color: colors.textSecondary }}
              >
                Tu GPS: {userPos.lat.toFixed(5)}, {userPos.lng.toFixed(5)}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Aviso si el usuario denegó permiso o falló la geolocalización */}
      {geoMessage && (
        <div
          className="flex items-center p-3.5 rounded-xl border gap-2.5"
          style={{
            backgroundColor: `${colors.warning}15`,
            borderColor: colors.warning,
          }}
          role="alert"
        >
          <AlertCircle size={20} color={colors.warning} className="shrink-0" />
          <p
            className="flex-1 text-[13px] font-medium leading-snug m-0"
            style={{ color: colors.textPrimary }}
          >
            {geoMessage}
          </p>
          <button
            type="button"
            onClick={() => requestUserLocation(true)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 text-white"
            style={{ backgroundColor: colors.primary }}
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Botones rápidos de control del mapa y enlace a Google Maps */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={handleCenterGreenhouse}
          className="min-h-12 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.textPrimary,
          }}
        >
          <MapPin size={18} color={colors.primary} />
          <span>Centrar en el Invernadero</span>
        </button>

        <button
          type="button"
          onClick={handleCenterUser}
          className="min-h-12 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border font-bold text-sm transition-opacity hover:opacity-85"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.textPrimary,
          }}
        >
          <LocateFixed size={18} color="#2563EB" />
          <span>Centrar en mi ubicación</span>
        </button>

        <a
          href={GREENHOUSE_COORDS.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-12 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm text-white no-underline transition-opacity hover:opacity-90"
          style={{ backgroundColor: colors.primary }}
        >
          <ExternalLink size={18} color="#FFFFFF" />
          <span>Cómo llegar (Google Maps)</span>
        </a>
      </div>

      {/* Contenedor del Mapa Interactivo Leaflet (aislado en z-0 para no cubrir el Drawer) */}
      <section
        className="rounded-2xl border overflow-hidden isolate relative z-0"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
        }}
        aria-label="Mapa interactivo de ubicación del Invernadero ITSN"
      >
        <div
          ref={mapContainerRef}
          className="w-full h-[420px] sm:h-[480px]"
        />
      </section>
    </main>
  );
};
