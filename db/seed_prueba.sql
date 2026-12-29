-- DATOS DE PRUEBA. No son el catálogo real de la ludoteca.
-- Sirven para probar pantallas. Borrar antes de usar con datos reales.
insert into juegos (codigo_interno, nombre, categoria, edad_min, edad_max, jugadores_min, jugadores_max, duracion_min_minutos, mecanicas, habilidades, descripcion)
values
  ('LUD-T01', 'Juego de prueba cooperativo', 'cooperativos', 6, 10, 2, 4, 20, '{cooperación}', '{trabajo en equipo}', 'Ejemplo para probar la ficha.'),
  ('LUD-T02', 'Juego de prueba de memoria', 'memoria', 5, 8, 2, 6, 10, '{memoria}', '{atención}', 'Ejemplo para probar disponibilidad.');

insert into ejemplares (juego_id, codigo_qr, piezas_esperadas, estado, observaciones)
select id, 'QR-T01-A', 40, 'disponible', null from juegos where codigo_interno = 'LUD-T01'
union all select id, 'QR-T01-B', 40, 'disponible', 'Ejemplar de prueba (se presta en la prueba)' from juegos where codigo_interno = 'LUD-T01'
union all select id, 'QR-T01-C', 40, 'revision', 'Falta una ficha (prueba)' from juegos where codigo_interno = 'LUD-T01'
union all select id, 'QR-T02-A', 30, 'disponible', null from juegos where codigo_interno = 'LUD-T02';
