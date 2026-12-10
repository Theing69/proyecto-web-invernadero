// supabase/functions/_shared/cors.ts
// Orígenes web permitidos para las Edge Functions de Invernadero ITSN.
const ALLOWED_ORIGINS = new Set([
  'https://invernaderoitsn.com',
  'https://www.invernaderoitsn.com',
  'http://localhost:5173',
]);

export function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.get('Origin');
  // Peticiones sin cabecera Origin (p. ej. app móvil nativa) se permiten;
  // peticiones desde navegador deben coincidir con la lista blanca.
  return !origin || ALLOWED_ORIGINS.has(origin);
}

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : 'https://invernaderoitsn.com';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
