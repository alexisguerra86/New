import type { PoolClient } from "pg";
import { conUsuario, esSinPermiso } from "./db";

export { esSinPermiso };

export type DatosJuego = {
  nombre: string;
  categoria: string | null;
  editorial: string | null;
  autores: string[];
  edad_min: number | null;
  edad_max: number | null;
  jugadores_min: number | null;
  jugadores_max: number | null;
  duracion_min_minutos: number | null;
  mecanicas: string[];
  habilidades: string[];
  descripcion: string | null;
  tutorial_url: string | null;
  manual_url: string | null;
  observaciones_mediacion: string | null;
  foto_url: string | null;
  codigo_barras: string | null;
};

export type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string };

// Estados que el personal puede fijar a mano. "prestado" sale solo de los préstamos.
export const ESTADOS_MANUALES: Record<string, string> = {
  disponible: "Disponible",
  revision: "En revisión",
  mantencion: "En mantención",
  extraviado: "Extraviado",
  dado_baja: "Dado de baja",
};

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

function entero(f: FormData, k: string, etiqueta: string): Resultado<number | null> {
  const raw = texto(f, k);
  if (raw === "") return { ok: true, datos: null };
  if (!/^\d+$/.test(raw) || Number(raw) <= 0) return { ok: false, error: `${etiqueta} debe ser un número mayor que cero.` };
  return { ok: true, datos: Number(raw) };
}

const lista = (f: FormData, k: string) =>
  texto(f, k).split(",").map((s) => s.trim()).filter(Boolean);

const opcional = (f: FormData, k: string) => texto(f, k) || null;

export function parsearJuego(f: FormData): Resultado<DatosJuego> {
  const nombre = texto(f, "nombre");
  if (!nombre) return { ok: false, error: "El nombre del juego es obligatorio." };

  const edadMin = entero(f, "edad_min", "La edad mínima");
  if (!edadMin.ok) return edadMin;
  const edadMax = entero(f, "edad_max", "La edad máxima");
  if (!edadMax.ok) return edadMax;
  const jugMin = entero(f, "jugadores_min", "El mínimo de jugadores");
  if (!jugMin.ok) return jugMin;
  const jugMax = entero(f, "jugadores_max", "El máximo de jugadores");
  if (!jugMax.ok) return jugMax;
  const duracion = entero(f, "duracion_min_minutos", "La duración");
  if (!duracion.ok) return duracion;

  if (edadMin.datos && edadMax.datos && edadMax.datos < edadMin.datos)
    return { ok: false, error: "La edad máxima no puede ser menor que la mínima." };
  if (jugMin.datos && jugMax.datos && jugMax.datos < jugMin.datos)
    return { ok: false, error: "El máximo de jugadores no puede ser menor que el mínimo." };

  const cb = texto(f, "codigo_barras");
  if (cb && !/^\d{8,14}$/.test(cb)) return { ok: false, error: "El código de barras debe tener entre 8 y 14 números." };

  for (const k of ["tutorial_url", "manual_url", "foto_url"]) {
    const v = texto(f, k);
    if (v && !/^https:\/\/\S+$/.test(v)) return { ok: false, error: "Los enlaces deben empezar con https://" };
  }

  return {
    ok: true,
    datos: {
      nombre,
      categoria: opcional(f, "categoria"),
      editorial: opcional(f, "editorial"),
      autores: lista(f, "autores"),
      edad_min: edadMin.datos,
      edad_max: edadMax.datos,
      jugadores_min: jugMin.datos,
      jugadores_max: jugMax.datos,
      duracion_min_minutos: duracion.datos,
      mecanicas: lista(f, "mecanicas"),
      habilidades: lista(f, "habilidades"),
      descripcion: opcional(f, "descripcion"),
      tutorial_url: opcional(f, "tutorial_url"),
      manual_url: opcional(f, "manual_url"),
      observaciones_mediacion: opcional(f, "observaciones_mediacion"),
      foto_url: opcional(f, "foto_url"),
      codigo_barras: cb || null,
    },
  };
}

const COLUMNAS_JUEGO = [
  "nombre", "categoria", "editorial", "autores", "edad_min", "edad_max", "jugadores_min",
  "jugadores_max", "duracion_min_minutos", "mecanicas", "habilidades", "descripcion",
  "tutorial_url", "manual_url", "observaciones_mediacion", "foto_url", "codigo_barras",
] as const;

function valoresJuego(d: DatosJuego): unknown[] {
  return COLUMNAS_JUEGO.map((c) => d[c]);
}

// Código LUD-### generado a partir del mayor número existente.
export async function crearJuego(uid: string, d: DatosJuego): Promise<string> {
  const cols = COLUMNAS_JUEGO.join(", ");
  const marcas = COLUMNAS_JUEGO.map((_, i) => `$${i + 1}`).join(", ");
  const { rows } = await conUsuario(uid, (q) => q.query<{ codigo_interno: string }>(
    `insert into juegos (codigo_interno, ${cols})
     select 'LUD-' || lpad((coalesce(max(substring(codigo_interno from 5)::int), 0) + 1)::text, 3, '0'), ${marcas}
     from juegos where codigo_interno ~ '^LUD-[0-9]+$'
     returning codigo_interno`,
    valoresJuego(d),
  ));
  return rows[0].codigo_interno;
}

export async function actualizarJuego(uid: string, codigo: string, d: DatosJuego): Promise<boolean> {
  const sets = COLUMNAS_JUEGO.map((c, i) => `${c} = $${i + 2}`).join(", ");
  const r = await conUsuario(uid, (q) => q.query(
    `update juegos set ${sets} where codigo_interno = $1`,
    [codigo, ...valoresJuego(d)],
  ));
  // Con RLS, una actualización sin permiso no falla: simplemente no cambia filas.
  return (r.rowCount ?? 0) > 0;
}

export async function crearEjemplar(
  uid: string,
  codigoJuego: string,
  entrada: { codigo_qr: string | null; codigo_barras: string | null; piezas: number | null; observaciones: string | null },
): Promise<{ ok: true; codigo_qr: string } | { ok: false; error: string }> {
  const juego = await conUsuario(uid, (q) =>
    q.query<{ id: string }>("select id from juegos where codigo_interno = $1", [codigoJuego]));
  if (juego.rowCount === 0) return { ok: false, error: "No encontramos ese juego o no tienes permiso para verlo." };

  // Si no se entrega código QR, se genera uno único y no adivinable.
  const qr = entrada.codigo_qr ?? `QR-${Math.random().toString(36).slice(2, 8).toUpperCase()}${Date.now().toString(36).toUpperCase()}`;
  try {
    await conUsuario(uid, (q) => q.query(
      `insert into ejemplares (juego_id, codigo_qr, codigo_barras, piezas_esperadas, observaciones)
       values ($1, $2, $3, $4, $5)`,
      [juego.rows[0].id, qr, entrada.codigo_barras, entrada.piezas, entrada.observaciones],
    ));
  } catch (e) {
    const codigo = (e as { code?: string }).code;
    if (codigo === "23505") return { ok: false, error: "Ese código (QR o de barras) ya está asignado a otro ejemplar." };
    if (esSinPermiso(e)) return { ok: false, error: "Tu rol no permite agregar ejemplares." };
    throw e;
  }
  return { ok: true, codigo_qr: qr };
}

export async function cambiarEstadoEjemplar(
  uid: string,
  codigoQr: string,
  estado: string,
  motivo: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(estado in ESTADOS_MANUALES)) return { ok: false, error: "Estado no válido." };
  try {
    return await conUsuario(uid, (client) => cambiar(client, codigoQr, estado, motivo));
  } catch (e) {
    if (esSinPermiso(e)) return { ok: false, error: "Tu rol no permite cambiar estados de ejemplares." };
    throw e;
  }
}

async function cambiar(
  client: PoolClient,
  codigoQr: string,
  estado: string,
  motivo: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const actual = await client.query<{ id: string; estado: string; abierto: boolean }>(
    `select e.id, e.estado,
            exists (select 1 from prestamos p where p.ejemplar_id = e.id
              and p.estado in ('activo','atrasado','con_observaciones','pendiente_revision')) as abierto
     from ejemplares e where e.codigo_qr = $1 for update`,
    [codigoQr],
  );
  if (actual.rowCount === 0) return { ok: false, error: "No encontramos ese ejemplar o no tienes permiso para cambiarlo." };
  const fila = actual.rows[0];
  if (fila.abierto) {
    return { ok: false, error: "Este ejemplar tiene un préstamo abierto. Primero hay que registrar su devolución." };
  }
  const upd = await client.query("update ejemplares set estado = $1 where id = $2", [estado, fila.id]);
  if (upd.rowCount === 0) return { ok: false, error: "Tu rol no permite cambiar estados de ejemplares." };
  await client.query(
    `insert into historial_ejemplar (ejemplar_id, estado_anterior, estado_nuevo, motivo)
     values ($1, $2, $3, $4)`,
    [fila.id, fila.estado, estado, motivo],
  );
  return { ok: true };
}
