// @ts-nocheck
// supabase/functions/admin-users/index.ts
import { serve } from 'https://deno.land/std@0.192.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';
import { getCorsHeaders, isOriginAllowed } from '../_shared/cors.ts';

type AdminActionPayload =
  | {
      action: 'CREATE_USER';
      email: string;
      password: string;
      fullName: string;
    }
  | {
      action: 'UPDATE_USER';
      userId: string;
      fullName: string;
      isActive: boolean;
    }
  | {
      action: 'DELETE_USER';
      userId: string;
    };

const MIN_PASSWORD_LENGTH = 8;

/** Guarda un movimiento en public.audit_log (con service_role, inmutable para los clientes) */
async function audit(
  adminClient: ReturnType<typeof createClient>,
  caller: { id: string; email?: string | null; full_name?: string | null },
  action: string,
  details: Record<string, unknown>
) {
  const { error } = await adminClient.from('audit_log').insert({
    user_id: caller.id,
    user_email: caller.email ?? null,
    user_name: caller.full_name ?? null,
    action,
    details,
    source: 'server',
  });
  if (error) console.error('[audit] No se pudo registrar:', error.message);
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (!isOriginAllowed(req)) {
    return new Response(JSON.stringify({ error: 'Origen no permitido.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No se proporcionó cabecera de autorización.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Cliente con el JWT del usuario que hace la petición para verificar su identidad
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: callerUser },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !callerUser) {
      return new Response(
        JSON.stringify({ error: 'Sesión inválida o expirada.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Cliente Admin con Service Role (privilegios totales en servidor)
    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 3. Verificar en public.profiles que quien llama tenga role = 'admin' y esté activo
    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, role, is_active, email, full_name')
      .eq('id', callerUser.id)
      .single();

    if (profileError || !callerProfile || callerProfile.role !== 'admin' || !callerProfile.is_active) {
      return new Response(
        JSON.stringify({
          error: 'Acceso denegado: Solo el Administrador del sistema puede gestionar usuarios.',
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body: AdminActionPayload = await req.json();

    // ========================================================================
    // ACCIÓN A: CREAR NUEVO OPERADOR
    // ========================================================================
    if (body.action === 'CREATE_USER') {
      const email = body.email.trim().toLowerCase();
      const fullName = body.fullName.trim();
      const password = body.password;

      if (!email || !fullName || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
        return new Response(
          JSON.stringify({
            error: `Datos inválidos. La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Crea el usuario en auth.users con email_confirm: true sin cerrar la sesión del Admin
      // El rol siempre es 'operador' porque solo puede existir 1 Admin en el sistema
      const { data: createdAuth, error: createError } =
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            role: 'operador',
          },
        });

      if (createError || !createdAuth.user) {
        return new Response(
          JSON.stringify({ error: createError?.message ?? 'Error al crear la cuenta.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: newProfile } = await adminClient
        .from('profiles')
        .select('*')
        .eq('id', createdAuth.user.id)
        .single();

      await audit(adminClient, callerProfile, 'USER_CREATE', {
        target_id: createdAuth.user.id,
        target_email: email,
        target_name: fullName,
      });

      return new Response(JSON.stringify({ profile: newProfile }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // ACCIÓN B: ACTUALIZAR USUARIO EXISTENTE
    // ========================================================================
    if (body.action === 'UPDATE_USER') {
      const { userId, fullName, isActive } = body;

      // Impedir que el Admin único se desactive a sí mismo
      if (userId === callerUser.id && !isActive) {
        return new Response(
          JSON.stringify({
            error: 'El Administrador principal no puede desactivar su propia cuenta.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: previousProfile } = await adminClient
        .from('profiles')
        .select('email, full_name, is_active')
        .eq('id', userId)
        .single();

      const { data: updatedProfile, error: updateError } = await adminClient
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          is_active: isActive,
        })
        .eq('id', userId)
        .select('*')
        .single();

      if (updateError) {
        return new Response(
          JSON.stringify({ error: updateError.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const action =
        previousProfile?.is_active && !isActive
          ? 'USER_SUSPEND'
          : previousProfile && !previousProfile.is_active && isActive
          ? 'USER_REACTIVATE'
          : 'USER_UPDATE';

      await audit(adminClient, callerProfile, action, {
        target_id: userId,
        target_email: previousProfile?.email ?? null,
        target_name: fullName.trim(),
        previous_name: previousProfile?.full_name ?? null,
        is_active: isActive,
      });

      return new Response(JSON.stringify({ profile: updatedProfile }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // ACCIÓN C: ELIMINAR USUARIO
    // ========================================================================
    if (body.action === 'DELETE_USER') {
      const { userId } = body;

      if (userId === callerUser.id) {
        return new Response(
          JSON.stringify({
            error: 'Operación bloqueada: No puedes eliminar tu propia cuenta de Administrador.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: targetProfile } = await adminClient
        .from('profiles')
        .select('email, full_name')
        .eq('id', userId)
        .single();

      // Al eliminar en auth.users, el ON DELETE CASCADE elimina automáticamente la fila en public.profiles
      const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);

      if (deleteError) {
        return new Response(
          JSON.stringify({ error: deleteError.message }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      await audit(adminClient, callerProfile, 'USER_DELETE', {
        target_id: userId,
        target_email: targetProfile?.email ?? null,
        target_name: targetProfile?.full_name ?? null,
      });

      return new Response(JSON.stringify({ deletedUserId: userId }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Acción no reconocida.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno del servidor';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
