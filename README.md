# Ludoteca Viva

Aplicación web para gestionar ludotecas escolares: catálogo de juegos, ejemplares con código, préstamos y devoluciones.

**Estado:** Etapa 2 en curso (catálogo e inventario). Lo que ya funciona:
- Catálogo con búsqueda por nombre, categoría o código.
- Ficha de cada juego con sus ejemplares.
- Disponibilidad calculada desde los préstamos abiertos, no desde un campo editable.

Pendiente: alta y edición de juegos y ejemplares, etiquetas QR, escáner, préstamos y devoluciones desde la interfaz, autenticación y roles.

## Requisitos

- Node.js 22 o superior
- PostgreSQL 16 (local para pruebas; en producción, Supabase)

## Puesta en marcha local

```bash
npm install
cp .env.example .env.local      # completar DATABASE_URL
createdb ludoteca
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed_prueba.sql   # solo datos de prueba
npm run dev
```

Abrir http://localhost:3000/catalogo.

`db/schema.sql` necesita el esquema `auth` de Supabase (tabla `auth.users`). Fuera de Supabase, crea antes una tabla mínima `auth.users(id uuid primary key)`.

## Estructura

- `db/schema.sql`: modelo de datos (juegos, ejemplares, préstamos, devoluciones, incidencias, configuración, auditoría).
- `db/seed_prueba.sql`: datos de prueba, no el catálogo real.
- `src/lib/catalogo.ts`: consultas del catálogo y disponibilidad.
- `app/`: páginas (Next.js App Router).
- `app/globals.css`: paleta oficial de Semillero Lúdico, tomada del kit de marca.

## Reglas que ya cumple la base de datos

- Un ejemplar no puede tener dos préstamos abiertos.
- El préstamo domiciliario está desactivado por defecto (`config_prestamos.modalidad_domiciliario_activa`).
- Un préstamo necesita un estudiante o un grupo.
- No se guarda el RUN de los estudiantes.

## Seguridad

- No subir `.env.local` ni claves a GitHub.
- Las políticas RLS por rol todavía no están escritas. Hasta entonces, la aplicación no debe usarse con datos reales de estudiantes.
