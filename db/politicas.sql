-- Políticas de acceso por rol (RLS). Se aplica después de db/schema.sql.
-- Roles de aplicación: administrador, mediador, docente, consulta.
-- Requiere auth.uid() (Supabase lo provee).

create or replace function public.rol_actual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.rol from perfiles p where p.id = auth.uid() and p.activo
$$;

revoke all on function public.rol_actual() from public;
grant execute on function public.rol_actual() to authenticated;

-- perfiles: cada cual ve su perfil; el administrador ve y gestiona todos.
create policy perfiles_ver on perfiles for select to authenticated
  using (id = auth.uid() or public.rol_actual() = 'administrador');
create policy perfiles_admin on perfiles for all to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

-- configuración: lectura para el personal; cambios solo del administrador.
create policy config_leer on config_prestamos for select to authenticated
  using (public.rol_actual() in ('administrador','mediador','docente'));
create policy config_admin on config_prestamos for update to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

-- catálogo: todos los roles activos leen; solo el administrador escribe.
create policy juegos_leer on juegos for select to authenticated
  using (public.rol_actual() in ('administrador','mediador','docente','consulta'));
create policy juegos_escribir on juegos for all to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

create policy ejemplares_leer on ejemplares for select to authenticated
  using (public.rol_actual() in ('administrador','mediador','docente','consulta'));
create policy ejemplares_escribir on ejemplares for all to authenticated
  using (public.rol_actual() = 'administrador')
  with check (public.rol_actual() = 'administrador');

-- historial de ejemplares y auditoría: solo lectura para administración.
create policy historial_leer on historial_ejemplar for select to authenticated
  using (public.rol_actual() in ('administrador','mediador'));
create policy historial_insertar on historial_ejemplar for insert to authenticated
  with check (public.rol_actual() in ('administrador','mediador'));
create policy auditoria_leer on auditoria for select to authenticated
  using (public.rol_actual() = 'administrador');

-- datos de estudiantes: solo personal que registra préstamos.
create policy estudiantes_leer on estudiantes for select to authenticated
  using (public.rol_actual() in ('administrador','mediador'));
create policy estudiantes_escribir on estudiantes for all to authenticated
  using (public.rol_actual() in ('administrador','mediador'))
  with check (public.rol_actual() in ('administrador','mediador'));

-- préstamos: el personal de préstamo registra y consulta; el docente ve los suyos.
create policy prestamos_leer on prestamos for select to authenticated
  using (public.rol_actual() in ('administrador','mediador')
         or (public.rol_actual() = 'docente' and docente_responsable_id = auth.uid()));
create policy prestamos_registrar on prestamos for insert to authenticated
  with check (public.rol_actual() in ('administrador','mediador'));
create policy prestamos_actualizar on prestamos for update to authenticated
  using (public.rol_actual() in ('administrador','mediador'))
  with check (public.rol_actual() in ('administrador','mediador'));

-- devoluciones e incidencias: solo el personal de préstamo.
create policy devoluciones_leer on devoluciones for select to authenticated
  using (public.rol_actual() in ('administrador','mediador'));
create policy devoluciones_registrar on devoluciones for insert to authenticated
  with check (public.rol_actual() in ('administrador','mediador'));
create policy incidencias_leer on incidencias for select to authenticated
  using (public.rol_actual() in ('administrador','mediador'));
create policy incidencias_registrar on incidencias for all to authenticated
  using (public.rol_actual() in ('administrador','mediador'))
  with check (public.rol_actual() in ('administrador','mediador'));

-- Sin política para "anon": nadie sin sesión lee ni escribe nada.
