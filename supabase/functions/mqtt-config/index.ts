// @ts-nocheck
// supabase/functions/mqtt-config/index.ts
// Entrega la configuración del broker MQTT (con usuario y contraseña) SOLO a usuarios
// autenticados con perfil activo. Así las credenciales no se empaquetan en la app/web.
//
// Secretos necesarios (npx supabase secrets set NOMBRE=valor):
//   MQTT_WS_HOST      p. ej. xxxxxxxx.s1.eu.hivemq.cloud
//   MQTT_WS_PORT      p. ej. 8884  (WebSocket seguro)
//   MQTT_WS_PATH      p. ej. /mqtt
//   MQTT_USERNAME     usuario del broker para la app/web
//   MQTT_PASSWORD     contraseña de ese usuario
//   MQTT_DEVICE_ID    p. ej. diego_01
// Si MQTT_WS_HOST no está definido responde 404 y la app usa su configuración de respaldo.
import { serve } from 'https://deno.land/std@0.192.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';
import { getCorsHeaders, isOriginAllowed } from '../_shared/cors.ts';

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  if (!isOriginAllowed(req)) {
    return json({ error: 'Origen no permitido.' }, 403);
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const host = Deno.env.get('MQTT_WS_HOST');
    if (!host) return json({ error: 'MQTT no configurado en el servidor.' }, 404);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Sesión requerida.' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Sesión inválida o expirada.' }, 401);

    const adminClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: profile } = await adminClient
      .from('profiles')
      .select('is_active')
      .eq('id', user.id)
      .single();
    if (!profile?.is_active) return json({ error: 'Cuenta suspendida.' }, 403);

    return json({
      host,
      port: Number(Deno.env.get('MQTT_WS_PORT') ?? 8884),
      path: Deno.env.get('MQTT_WS_PATH') ?? '/mqtt',
      useSSL: true,
      username: Deno.env.get('MQTT_USERNAME') ?? '',
      password: Deno.env.get('MQTT_PASSWORD') ?? '',
      deviceId: Deno.env.get('MQTT_DEVICE_ID') ?? 'diego_01',
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Error interno' }, 500);
  }
});
