-- Reglas de préstamo y devolución en la base (aplican aunque la app falle).

-- Devolución con resultado distinto de "completa": el ejemplar queda en revisión y no se presta.
create or replace function marcar_revision_tras_devolucion() returns trigger
language plpgsql security definer set search_path = public as $$
declare ej record;
begin
  if new.resultado <> 'completa' then
    select e.id, e.estado into ej
    from prestamos p join ejemplares e on e.id = p.ejemplar_id
    where p.id = new.prestamo_id;
    if found and ej.estado <> 'revision' then
      update ejemplares set estado = 'revision' where id = ej.id;
      insert into historial_ejemplar (ejemplar_id, estado_anterior, estado_nuevo, motivo, usuario_id)
      values (ej.id, ej.estado, 'revision', 'Devolución con resultado: ' || new.resultado, new.docente_id);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists devolucion_revision on devoluciones;
create trigger devolucion_revision
  after insert on devoluciones
  for each row execute function marcar_revision_tras_devolucion();

-- Máximo de juegos abiertos por grupo (config_prestamos.max_juegos_por_grupo).
create or replace function validar_limite_grupo() returns trigger
language plpgsql security definer set search_path = public as $$
declare maximo int; abiertos int;
begin
  if new.grupo_nombre is null then return new; end if;
  select max_juegos_por_grupo into maximo from config_prestamos where id = 1;
  select count(*) into abiertos from prestamos
  where grupo_nombre = new.grupo_nombre and curso = new.curso
    and estado in ('activo','atrasado','con_observaciones','pendiente_revision');
  if abiertos >= maximo then
    raise exception 'El grupo % ya tiene el máximo de juegos prestados (%)', new.grupo_nombre, maximo;
  end if;
  return new;
end $$;

drop trigger if exists prestamo_limite_grupo on prestamos;
create trigger prestamo_limite_grupo
  before insert on prestamos
  for each row execute function validar_limite_grupo();
