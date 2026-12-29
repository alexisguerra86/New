-- Agrega la foto de la caja a juegos. Aplicar después de schema.sql.
alter table juegos add column if not exists foto_url text;
