-- Capa de datos para el sitio estático (sin servidor).
-- Las funciones y vistas corren con los permisos de la persona que llama:
-- las vistas usan security_invoker y las funciones no son SECURITY DEFINER,
-- así que RLS sigue siendo la barrera. Única excepción: esta_prestada(), que solo
-- responde sí/no sobre si una copia tiene préstamo abierto (no revela detalles).

-- ---------- Utilidades ----------
create or replace function _arr(j jsonb) returns text[]
language sql immutable as $$
  select coalesce(array(select jsonb_array_elements_text(coalesce(j, '[]'::jsonb))), '{}'::text[])
$$;

-- Sí/no: ¿la copia tiene un préstamo abierto? Única función con acceso sin RLS, sin detalles.
create or replace function esta_prestada(ej uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from prestamos p
    where p.ejemplar_id = ej
      and p.estado in ('activo','atrasado','con_observaciones','pendiente_revision'))
$$;
revoke all on function esta_prestada(uuid) from public;
grant execute on function esta_prestada(uuid) to authenticated;

-- ---------- Vistas (respetan RLS del usuario) ----------
create or replace view v_ejemplares with (security_invoker = true) as
select e.id, e.juego_id, e.codigo_qr, e.codigo_barras, e.piezas_esperadas, e.observaciones, e.estado,
  case when esta_prestada(e.id) then 'prestado' else e.estado end as estado_efectivo,
  p.id as prestamo_id,
  p.fecha_prevista_devolucion::text as fecha_prevista,
  p.modalidad,
  coalesce(est.nombre, p.grupo_nombre, 'Estudiante registrado') as prestado_a
from ejemplares e
left join lateral (
  select pp.* from prestamos pp
  where pp.ejemplar_id = e.id
    and pp.estado in ('activo','atrasado','con_observaciones','pendiente_revision')
  limit 1) p on true
left join estudiantes est on est.id = p.estudiante_id;

create or replace view v_prestamos_abiertos with (security_invoker = true) as
select p.id, p.numero_correlativo::int as numero, e.codigo_qr, j.nombre as juego_nombre,
  j.codigo_interno, p.modalidad, p.curso,
  coalesce(est.nombre, p.grupo_nombre, 'Estudiante registrado') as prestado_a,
  p.fecha_prevista_devolucion::text as fecha_prevista, p.estado
from prestamos p
join ejemplares e on e.id = p.ejemplar_id
join juegos j on j.id = e.juego_id
left join estudiantes est on est.id = p.estudiante_id
where p.estado in ('activo','atrasado','con_observaciones','pendiente_revision');

-- ---------- Catálogo ----------
create or replace function crear_juego(datos jsonb) returns text
language plpgsql as $$
declare siguiente int; codigo text;
begin
  if btrim(coalesce(datos->>'nombre', '')) = '' then
    raise exception 'Escribe el nombre del juego.';
  end if;
  select coalesce(max(substring(codigo_interno from '^LUD-([0-9]+)$')::int), 0) + 1
    into siguiente from juegos where codigo_interno ~ '^LUD-[0-9]+$';
  codigo := 'LUD-' || lpad(siguiente::text, 3, '0');
  insert into juegos (codigo_interno, nombre, editorial, autores, categoria, edad_min, edad_max,
    jugadores_min, jugadores_max, duracion_min_minutos, mecanicas, habilidades, descripcion,
    tutorial_url, manual_url, observaciones_mediacion, foto_url, codigo_barras)
  values (codigo, btrim(datos->>'nombre'), nullif(datos->>'editorial', ''), _arr(datos->'autores'),
    nullif(datos->>'categoria', ''), (datos->>'edad_min')::int, (datos->>'edad_max')::int,
    (datos->>'jugadores_min')::int, (datos->>'jugadores_max')::int, (datos->>'duracion_min_minutos')::int,
    _arr(datos->'mecanicas'), _arr(datos->'habilidades'), nullif(datos->>'descripcion', ''),
    nullif(datos->>'tutorial_url', ''), nullif(datos->>'manual_url', ''),
    nullif(datos->>'observaciones_mediacion', ''), nullif(datos->>'foto_url', ''),
    nullif(datos->>'codigo_barras', ''));
  return codigo;
end $$;

create or replace function actualizar_juego(codigo text, datos jsonb) returns void
language plpgsql as $$
declare n int;
begin
  if btrim(coalesce(datos->>'nombre', '')) = '' then
    raise exception 'Escribe el nombre del juego.';
  end if;
  update juegos set nombre = btrim(datos->>'nombre'), editorial = nullif(datos->>'editorial', ''),
    autores = _arr(datos->'autores'), categoria = nullif(datos->>'categoria', ''),
    edad_min = (datos->>'edad_min')::int, edad_max = (datos->>'edad_max')::int,
    jugadores_min = (datos->>'jugadores_min')::int, jugadores_max = (datos->>'jugadores_max')::int,
    duracion_min_minutos = (datos->>'duracion_min_minutos')::int,
    mecanicas = _arr(datos->'mecanicas'), habilidades = _arr(datos->'habilidades'),
    descripcion = nullif(datos->>'descripcion', ''), tutorial_url = nullif(datos->>'tutorial_url', ''),
    manual_url = nullif(datos->>'manual_url', ''), observaciones_mediacion = nullif(datos->>'observaciones_mediacion', ''),
    foto_url = nullif(datos->>'foto_url', ''), codigo_barras = nullif(datos->>'codigo_barras', '')
  where codigo_interno = codigo;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'No encontramos ese juego o tu rol no permite editarlo.';
  end if;
end $$;

-- Agrega una copia. Si no se entrega código QR, se genera uno único.
create or replace function agregar_ejemplar(codigo_juego text, codigo_qr text, codigo_barras text,
  piezas int, observaciones text) returns text
language plpgsql as $$
declare jid uuid; qr text;
begin
  select id into jid from juegos where juegos.codigo_interno = codigo_juego;
  if jid is null then
    raise exception 'No encontramos ese juego o tu rol no permite verlo.';
  end if;
  qr := coalesce(nullif(btrim(codigo_qr), ''),
    'QR-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 14)));
  insert into ejemplares (juego_id, codigo_qr, codigo_barras, piezas_esperadas, observaciones)
  values (jid, qr, nullif(btrim(codigo_barras), ''), piezas, nullif(btrim(observaciones), ''));
  return qr;
end $$;

-- Cambia el estado manual de una copia (no se puede si tiene préstamo abierto).
create or replace function cambiar_estado_ejemplar(codigo_qr text, nuevo text, motivo text) returns void
language plpgsql as $$
declare ej record; n int;
begin
  if nuevo not in ('disponible','revision','mantencion','extraviado','dado_baja') then
    raise exception 'Estado no válido.';
  end if;
  select id, estado into ej from ejemplares where ejemplares.codigo_qr = cambiar_estado_ejemplar.codigo_qr;
  if not found then
    raise exception 'No encontramos ese ejemplar o tu rol no permite verlo.';
  end if;
  if esta_prestada(ej.id) then
    raise exception 'Este ejemplar tiene un préstamo abierto. Primero hay que registrar su devolución.';
  end if;
  update ejemplares set estado = nuevo where id = ej.id;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'Tu rol no permite cambiar estados de ejemplares.';
  end if;
  insert into historial_ejemplar (ejemplar_id, estado_anterior, estado_nuevo, motivo, usuario_id)
  values (ej.id, ej.estado, nuevo, nullif(btrim(motivo), ''), auth.uid());
end $$;

-- ---------- Préstamos ----------
create or replace function registrar_prestamo(codigo_copia text, modalidad text, estudiante uuid,
  grupo text, curso_grupo text) returns int
language plpgsql as $$
declare ej record; cfg config_prestamos%rowtype; curso_final text; dias int; num int;
begin
  select id, estado into ej from ejemplares
    where ejemplares.codigo_qr = codigo_copia or ejemplares.codigo_barras = codigo_copia;
  if not found then
    raise exception 'No encontramos esa copia en la ludoteca.';
  end if;
  if esta_prestada(ej.id) then
    raise exception 'Esta copia ya está prestada. Primero hay que registrar su devolución.';
  end if;
  if ej.estado in ('revision','mantencion','extraviado','dado_baja') then
    raise exception 'Esta copia está en estado "%" y no se puede prestar.', ej.estado;
  end if;
  select * into cfg from config_prestamos where id = 1;
  if not found then
    raise exception 'Tu rol no permite registrar préstamos.';
  end if;
  if (modalidad = 'recreo' and not cfg.modalidad_recreo_activa)
     or (modalidad = 'aula' and not cfg.modalidad_aula_activa)
     or (modalidad = 'domiciliario' and not cfg.modalidad_domiciliario_activa) then
    raise exception 'Esa modalidad está desactivada en la configuración.';
  end if;
  if estudiante is not null then
    select est.curso into curso_final from estudiantes est where est.id = estudiante and est.activo;
    if not found then
      raise exception 'No encontramos a ese estudiante.';
    end if;
    grupo := null;
  else
    if btrim(coalesce(grupo, '')) = '' or btrim(coalesce(curso_grupo, '')) = '' then
      raise exception 'Indica el grupo y el curso, o elige un estudiante.';
    end if;
    curso_final := btrim(curso_grupo);
    grupo := btrim(grupo);
  end if;
  dias := case when modalidad = 'domiciliario' then cfg.duracion_domiciliario_max_dias else cfg.duracion_dias_default end;
  insert into prestamos (ejemplar_id, estudiante_id, grupo_nombre, curso, modalidad,
    fecha_prevista_devolucion, docente_responsable_id)
  values (ej.id, estudiante, grupo, curso_final, modalidad, current_date + dias, auth.uid())
  returning numero_correlativo::int into num;
  return num;
end $$;

-- Registra la devolución. El resultado sale del checklist; cualquier falta queda anotada.
create or replace function registrar_devolucion(codigo_copia text, caja boolean, piezas_ok boolean,
  manual boolean, sin_danos boolean, observaciones text, incidencia_tipo text,
  incidencia_nivel int, incidencia_accion text) returns text
language plpgsql as $$
declare pr record; resultado text; n int;
begin
  select p.id, p.ejemplar_id into pr from prestamos p
    join ejemplares e on e.id = p.ejemplar_id
    where (e.codigo_qr = codigo_copia or e.codigo_barras = codigo_copia)
      and p.estado in ('activo','atrasado','con_observaciones','pendiente_revision');
  if not found then
    raise exception 'Esta copia no tiene un préstamo abierto.';
  end if;
  resultado := case when not sin_danos then 'danado'
                    when not piezas_ok then 'con_faltantes'
                    when not caja or not manual then 'incompleto'
                    else 'completa' end;
  update prestamos set estado = 'devuelto',
    estado_al_entregar = case when resultado = 'completa' then 'bueno' else 'con_observaciones' end
    where id = pr.id;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'Tu rol no permite registrar devoluciones.';
  end if;
  insert into devoluciones (prestamo_id, docente_id, checklist, resultado, observaciones)
  values (pr.id, auth.uid(),
    jsonb_build_object('caja', caja, 'piezas', piezas_ok, 'manual', manual, 'sin_danos', sin_danos),
    resultado, nullif(btrim(observaciones), ''));
  if nullif(btrim(coalesce(incidencia_tipo, '')), '') is not null then
    insert into incidencias (ejemplar_id, prestamo_id, tipo, nivel_formativo, accion, registrado_por)
    values (pr.ejemplar_id, pr.id, incidencia_tipo, incidencia_nivel, nullif(btrim(incidencia_accion), ''), auth.uid());
  end if;
  return resultado;
end $$;

-- Marca como atrasados los préstamos vencidos. Devuelve cuántos cambió.
create or replace function marcar_atrasos() returns int
language plpgsql as $$
declare n int;
begin
  update prestamos set estado = 'atrasado'
    where estado = 'activo' and fecha_prevista_devolucion < current_date;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- Permisos de ejecución ----------
revoke all on function _arr(jsonb) from public;
revoke all on function crear_juego(jsonb) from public;
revoke all on function actualizar_juego(text, jsonb) from public;
revoke all on function agregar_ejemplar(text, text, text, int, text) from public;
revoke all on function cambiar_estado_ejemplar(text, text, text) from public;
revoke all on function registrar_prestamo(text, text, uuid, text, text) from public;
revoke all on function registrar_devolucion(text, boolean, boolean, boolean, boolean, text, text, int, text) from public;
revoke all on function marcar_atrasos() from public;
grant execute on function _arr(jsonb) to authenticated;
grant execute on function crear_juego(jsonb) to authenticated;
grant execute on function actualizar_juego(text, jsonb) to authenticated;
grant execute on function agregar_ejemplar(text, text, text, int, text) to authenticated;
grant execute on function cambiar_estado_ejemplar(text, text, text) to authenticated;
grant execute on function registrar_prestamo(text, text, uuid, text, text) to authenticated;
grant execute on function registrar_devolucion(text, boolean, boolean, boolean, boolean, text, text, int, text) to authenticated;
grant execute on function marcar_atrasos() to authenticated;

revoke all on v_ejemplares from anon;
revoke all on v_prestamos_abiertos from anon;
grant select on v_ejemplares to authenticated;
grant select on v_prestamos_abiertos to authenticated;
