-- Ludoteca Viva · Etapa 1 · BORRADOR de modelo de datos (PostgreSQL / Supabase)
-- Estado: NO aplicado. Revisar con Alexis antes de ejecutar en cualquier proyecto.
-- Principios: juego ≠ ejemplar; un solo préstamo activo por ejemplar; sin RUN;
-- préstamo domiciliario configurable y desactivado al inicio.

create extension if not exists pgcrypto;

-- ---------- Perfiles y roles ----------
create table perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null check (rol in ('administrador','mediador','docente','consulta')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Configuración de préstamos ----------
create table config_prestamos (
  id int primary key default 1 check (id = 1),           -- una sola fila
  duracion_dias_default int not null default 7 check (duracion_dias_default > 0),
  max_juegos_por_grupo int not null default 2 check (max_juegos_por_grupo > 0),
  modalidad_recreo_activa boolean not null default true,
  modalidad_aula_activa boolean not null default true,
  modalidad_domiciliario_activa boolean not null default false,   -- desactivado al inicio
  duracion_domiciliario_max_dias int not null default 7 check (duracion_domiciliario_max_dias > 0),
  updated_at timestamptz not null default now()
);
insert into config_prestamos (id) values (1) on conflict do nothing;

-- ---------- Catálogo: juego (título) ----------
create table juegos (
  id uuid primary key default gen_random_uuid(),
  codigo_interno text not null unique,                    -- p. ej. LUD-001
  nombre text not null,
  editorial text,
  autores text[] not null default '{}',
  categoria text,
  edad_min int check (edad_min >= 0),
  edad_max int check (edad_max >= edad_min),
  jugadores_min int check (jugadores_min > 0),
  jugadores_max int check (jugadores_max >= jugadores_min),
  duracion_min_minutos int check (duracion_min_minutos > 0),
  mecanicas text[] not null default '{}',
  habilidades text[] not null default '{}',
  descripcion text,
  tutorial_url text,
  manual_url text,
  observaciones_mediacion text,
  foto_url text,                                            -- foto de la caja (https)
  codigo_barras text unique,                                -- código comercial de la caja (igual en todas las copias)
  created_at timestamptz not null default now()
);

-- ---------- Ejemplares: copias físicas ----------
create table ejemplares (
  id uuid primary key default gen_random_uuid(),
  juego_id uuid not null references juegos(id) on delete restrict,
  codigo_barras text unique,
  codigo_qr text not null unique,                          -- valor que se imprime en la etiqueta
  piezas_esperadas int check (piezas_esperadas >= 0),
  estado text not null default 'disponible' check (estado in
    ('disponible','prestado','revision','mantencion','extraviado','dado_baja')),
  observaciones text,
  created_at timestamptz not null default now()
);
create index on ejemplares (juego_id);

-- Historial de estados por ejemplar
create table historial_ejemplar (
  id bigint generated always as identity primary key,
  ejemplar_id uuid not null references ejemplares(id) on delete cascade,
  estado_anterior text,
  estado_nuevo text not null,
  motivo text,
  usuario_id uuid references perfiles(id),
  created_at timestamptz not null default now()
);

-- ---------- Estudiantes (datos mínimos, sin RUN) ----------
create table estudiantes (
  id uuid primary key default gen_random_uuid(),
  identificador_interno text not null unique,               -- ID del colegio, no RUN
  nombre text not null,
  curso text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Préstamos ----------
create table prestamos (
  id uuid primary key default gen_random_uuid(),
  numero_correlativo bigint generated always as identity unique,
  ejemplar_id uuid not null references ejemplares(id),
  estudiante_id uuid references estudiantes(id),            -- nulo si es préstamo grupal
  grupo_nombre text,
  curso text not null,
  modalidad text not null check (modalidad in ('recreo','aula','domiciliario')),
  fecha_prestamo timestamptz not null default now(),
  fecha_prevista_devolucion date not null,
  docente_responsable_id uuid not null references perfiles(id),
  estado text not null default 'activo' check (estado in
    ('activo','atrasado','con_observaciones','pendiente_revision','devuelto')),
  estado_al_entregar text check (estado_al_entregar in ('bueno','con_observaciones')),
  observaciones text,
  constraint prestamo_con_responsable check (estudiante_id is not null or grupo_nombre is not null)
);
-- Regla central: un ejemplar no puede tener dos préstamos abiertos.
create unique index prestamo_abierto_unico on prestamos (ejemplar_id)
  where estado in ('activo','atrasado','con_observaciones','pendiente_revision');

-- ---------- Devoluciones ----------
create table devoluciones (
  id uuid primary key default gen_random_uuid(),
  prestamo_id uuid not null unique references prestamos(id),
  fecha timestamptz not null default now(),
  docente_id uuid not null references perfiles(id),
  checklist jsonb not null default '{}'::jsonb,              -- caja, piezas, manual, sin daños
  resultado text not null check (resultado in
    ('completa','con_faltantes','danado','incompleto','requiere_revision')),
  observaciones text
);

-- ---------- Incidencias (cuatro niveles formativos del manual) ----------
create table incidencias (
  id uuid primary key default gen_random_uuid(),
  ejemplar_id uuid not null references ejemplares(id),
  prestamo_id uuid references prestamos(id),
  fecha timestamptz not null default now(),
  tipo text not null check (tipo in
    ('perdida_no_intencional','dano_no_intencional','mal_uso_descuido',
     'mal_uso_intencional','devolucion_incompleta','atraso','conflicto','otro')),
  nivel_formativo int check (nivel_formativo between 1 and 4),
  accion text,
  estado_final text check (estado_final in ('reparado','dado_baja','en_seguimiento')),
  registrado_por uuid references perfiles(id)
);

-- ---------- Auditoría ----------
create table auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid references perfiles(id),
  accion text not null,
  tabla text not null,
  registro_id uuid,
  detalle jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Seguridad: RLS activado en todas las tablas ----------
-- Las políticas por rol aún no están escritas: se escriben y prueban en la etapa 1.
alter table perfiles enable row level security;
alter table config_prestamos enable row level security;
alter table juegos enable row level security;
alter table ejemplares enable row level security;
alter table historial_ejemplar enable row level security;
alter table estudiantes enable row level security;
alter table prestamos enable row level security;
alter table devoluciones enable row level security;
alter table incidencias enable row level security;
alter table auditoria enable row level security;

-- ---------- Regla: no prestar si la modalidad está desactivada ----------
create or replace function validar_modalidad_prestamo() returns trigger
language plpgsql as $$
declare cfg config_prestamos%rowtype;
begin
  select * into cfg from config_prestamos where id = 1;
  if new.modalidad = 'recreo' and not cfg.modalidad_recreo_activa then
    raise exception 'La modalidad recreo está desactivada';
  elsif new.modalidad = 'aula' and not cfg.modalidad_aula_activa then
    raise exception 'La modalidad aula está desactivada';
  elsif new.modalidad = 'domiciliario' and not cfg.modalidad_domiciliario_activa then
    raise exception 'El préstamo domiciliario está desactivado en la configuración';
  end if;
  return new;
end $$;

create trigger prestamo_valida_modalidad
  before insert on prestamos
  for each row execute function validar_modalidad_prestamo();
