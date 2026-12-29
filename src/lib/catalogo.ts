import { conUsuario } from "./db";

export type ResumenJuego = {
  id: string;
  codigo_interno: string;
  nombre: string;
  categoria: string | null;
  edad_min: number | null;
  edad_max: number | null;
  jugadores_min: number | null;
  jugadores_max: number | null;
  duracion_min_minutos: number | null;
  foto_url: string | null;
  codigo_barras: string | null;
  total: number;
  disponibles: number;
  prestados: number;
  en_mantencion: number;
};

export type Ejemplar = {
  id: string;
  codigo_qr: string;
  codigo_barras: string | null;
  estado: string;
  piezas_esperadas: number | null;
  observaciones: string | null;
};

export type DetalleJuego = Omit<ResumenJuego, "total" | "disponibles" | "prestados" | "en_mantencion"> & {
  editorial: string | null;
  autores: string[];
  mecanicas: string[];
  habilidades: string[];
  descripcion: string | null;
  tutorial_url: string | null;
  manual_url: string | null;
  observaciones_mediacion: string | null;
  ejemplares: Ejemplar[];
};

// Estado efectivo: un ejemplar con préstamo abierto figura como "prestado", aunque su columna diga otra cosa.
// Así la disponibilidad sale de los préstamos reales y no de un campo que podría quedar desfasado.
export const EJEMPLARES_EFECTIVOS = `
  select e.id, e.juego_id, e.codigo_qr, e.codigo_barras, e.piezas_esperadas, e.observaciones,
    case when exists (
      select 1 from prestamos p
      where p.ejemplar_id = e.id
        and p.estado in ('activo','atrasado','con_observaciones','pendiente_revision')
    ) then 'prestado' else e.estado end as estado
  from ejemplares e`;

const CONTEOS = `
  count(x.id) filter (where x.estado not in ('dado_baja','extraviado'))::int as total,
  count(x.id) filter (where x.estado = 'disponible')::int as disponibles,
  count(x.id) filter (where x.estado = 'prestado')::int as prestados,
  count(x.id) filter (where x.estado in ('mantencion','revision'))::int as en_mantencion`;

export async function listarJuegos(uid: string | null, opciones: { texto?: string; categoria?: string } = {}): Promise<ResumenJuego[]> {
  const params: string[] = [];
  const condiciones: string[] = [];
  if (opciones.texto && opciones.texto.trim()) {
    params.push(`%${opciones.texto.trim()}%`);
    condiciones.push(`(j.nombre ilike $${params.length} or j.categoria ilike $${params.length} or j.codigo_interno ilike $${params.length})`);
  }
  if (opciones.categoria && opciones.categoria.trim()) {
    params.push(opciones.categoria.trim());
    condiciones.push(`j.categoria = $${params.length}`);
  }
  const where = condiciones.length ? `where ${condiciones.join(" and ")}` : "";
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<ResumenJuego>(
      `select j.id, j.codigo_interno, j.nombre, j.categoria, j.edad_min, j.edad_max,
              j.jugadores_min, j.jugadores_max, j.duracion_min_minutos, j.foto_url, ${CONTEOS}
       from juegos j left join (${EJEMPLARES_EFECTIVOS}) x on x.juego_id = j.id
       ${where}
       group by j.id
       order by j.nombre`,
      params,
    );
    return rows;
  });
}

export async function listarCategorias(uid: string | null): Promise<string[]> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<{ categoria: string }>(
      `select distinct categoria from juegos where categoria is not null and categoria <> '' order by categoria`,
    );
    return rows.map((r) => r.categoria);
  });
}

export async function obtenerJuego(uid: string | null, codigo: string): Promise<DetalleJuego | null> {
  return conUsuario(uid, (q) => detalleJuego(q, codigo));
}

async function detalleJuego(pool: { query: typeof import("pg").Pool.prototype.query }, codigo: string): Promise<DetalleJuego | null> {
  const juego = await pool.query(
    `select j.id, j.codigo_interno, j.nombre, j.categoria, j.edad_min, j.edad_max,
            j.jugadores_min, j.jugadores_max, j.duracion_min_minutos, j.editorial,
            j.autores, j.mecanicas, j.habilidades, j.descripcion, j.tutorial_url,
            j.manual_url, j.observaciones_mediacion, j.foto_url, j.codigo_barras
     from juegos j where j.codigo_interno = $1`,
    [codigo],
  );
  if (juego.rowCount === 0) return null;
  const ejemplares = await pool.query<Ejemplar>(
    `select x.id, x.codigo_qr, x.codigo_barras, x.estado, x.piezas_esperadas, x.observaciones
     from (${EJEMPLARES_EFECTIVOS}) x join juegos j on j.id = x.juego_id
     where j.codigo_interno = $1
     order by x.codigo_qr`,
    [codigo],
  );
  return { ...juego.rows[0], ejemplares: ejemplares.rows };
}

// Busca un juego por el código de barras de su caja.
export async function buscarJuegoPorCodigoBarras(
  uid: string | null,
  codigoBarras: string,
): Promise<{ codigo_interno: string; nombre: string } | null> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<{ codigo_interno: string; nombre: string }>(
      "select codigo_interno, nombre from juegos where codigo_barras = $1",
      [codigoBarras],
    );
    return rows[0] ?? null;
  });
}
