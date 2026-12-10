-- =============================================================================
-- Invernadero ITSN · Migración: Eventos de fallo y restablecimiento de sensores
-- Ejecutar completo en Supabase -> SQL Editor (idempotente: se puede repetir).
-- Requiere haber ejecutado previamente 20261208000000_auditoria_y_clima.sql
-- (tablas public.audit_log y public.devices).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Índice auxiliar para deduplicación rápida de eventos de sensores
-- -----------------------------------------------------------------------------
create index if not exists audit_log_sensor_dedup_idx
  on public.audit_log (action, (details ->> 'sensor'), created_at desc)
  where action in ('SENSOR_FAULT', 'SENSOR_RECOVERED');

-- -----------------------------------------------------------------------------
-- 2. RPC para que el ESP32-S3 registre fallos y restablecimientos de sensores
--    (POST /rest/v1/rpc/log_device_sensor_event)
--    Autenticado con p_device_id + p_device_key (SHA-256 en public.devices).
--    Deduplica automáticamente durante 45 s para evitar registros repetidos.
-- -----------------------------------------------------------------------------
create or replace function public.log_device_sensor_event(
  p_device_id  text,
  p_device_key text,
  p_sensor     text,
  p_is_error   boolean,
  p_details    jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash        text;
  v_action      text;
  v_sensor      text := lower(trim(coalesce(p_sensor, '')));
  v_sensor_name text;
  v_exists      boolean;
begin
  select key_hash into v_hash
  from public.devices where id = p_device_id;

  if v_hash is null
     or v_hash <> encode(extensions.digest(coalesce(p_device_key, ''), 'sha256'), 'hex') then
    raise exception 'Dispositivo no autorizado' using errcode = '42501';
  end if;

  if v_sensor not in ('dht11', 'soil_left', 'soil_right') then
    raise exception 'Sensor inválido: %', p_sensor using errcode = '22023';
  end if;

  v_action := case when p_is_error then 'SENSOR_FAULT' else 'SENSOR_RECOVERED' end;
  v_sensor_name := case v_sensor
    when 'dht11'      then 'Sensor DHT11 (Temperatura/Humedad Ambiental)'
    when 'soil_left'  then 'Sensor de Humedad de Suelo - Ala Izquierda'
    when 'soil_right' then 'Sensor de Humedad de Suelo - Ala Derecha'
  end;

  -- Evitar duplicados si el mismo evento ya fue registrado en los últimos 45 segundos
  -- (por el ESP32 o como respaldo desde la sesión web).
  select exists (
    select 1
    from public.audit_log
    where action = v_action
      and details ->> 'sensor' = v_sensor
      and created_at >= now() - interval '45 seconds'
  ) into v_exists;

  if v_exists then
    return 'deduplicated';
  end if;

  insert into public.audit_log (user_id, user_email, user_name, action, details, source)
  values (
    null,
    p_device_id,
    'Sistema ESP32-S3',
    v_action,
    jsonb_build_object(
      'device_id',   p_device_id,
      'sensor',      v_sensor,
      'sensor_name', v_sensor_name
    ) || coalesce(p_details, '{}'::jsonb),
    'esp32'
  );

  return 'ok';
end;
$$;

revoke all on function public.log_device_sensor_event(text, text, text, boolean, jsonb) from public;
grant execute on function public.log_device_sensor_event(text, text, text, boolean, jsonb) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Actualizar public.log_action para deduplicar respaldos desde Web/App
--    cuando el ESP32 ya registró el mismo evento de sensor en los últimos 45 s.
-- -----------------------------------------------------------------------------
create or replace function public.log_action(
  p_action  text,
  p_details jsonb default '{}'::jsonb,
  p_source  text default 'app'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_profile record;
  v_action  text;
  v_sensor  text;
  v_exists  boolean;
begin
  if v_uid is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;

  select email, full_name, is_active into v_profile
  from public.profiles where id = v_uid;

  if not found or not v_profile.is_active then
    raise exception 'Perfil inactivo o inexistente' using errcode = '42501';
  end if;

  if p_action is null or length(p_action) = 0 or length(p_action) > 64 then
    raise exception 'Acción inválida' using errcode = '22023';
  end if;

  v_action := upper(p_action);

  -- Deduplicación de respaldo para eventos de sensor desde Web/App
  if v_action in ('SENSOR_FAULT', 'SENSOR_RECOVERED') then
    v_sensor := lower(trim(coalesce(p_details ->> 'sensor', '')));
    if v_sensor <> '' then
      select exists (
        select 1
        from public.audit_log
        where action = v_action
          and details ->> 'sensor' = v_sensor
          and created_at >= now() - interval '45 seconds'
      ) into v_exists;

      if v_exists then
        return;
      end if;
    end if;
  end if;

  insert into public.audit_log (user_id, user_email, user_name, action, details, source)
  values (
    v_uid,
    v_profile.email,
    v_profile.full_name,
    v_action,
    coalesce(p_details, '{}'::jsonb),
    case when p_source in ('app', 'web') then p_source else 'app' end
  );
end;
$$;

revoke all on function public.log_action(text, jsonb, text) from public;
grant execute on function public.log_action(text, jsonb, text) to authenticated;
