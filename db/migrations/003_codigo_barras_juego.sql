-- Código de barras comercial de la caja: es igual en todas las copias del juego.
-- Cada ejemplar conserva su propio código (QR o de barras) en la tabla ejemplares.
alter table juegos add column if not exists codigo_barras text unique;
