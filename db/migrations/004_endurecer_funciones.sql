-- Endurece funciones tras revisar el asesor de seguridad de Supabase.
-- rol_actual() solo debe ejecutarse con sesión iniciada (no como anon).
revoke execute on function public.rol_actual() from anon;
alter function public.validar_modalidad_prestamo() set search_path = public;
