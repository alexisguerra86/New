import { conUsuario, esSinPermiso } from "./db";

export type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string };

export const ABIERTOS = `('activo','atrasado','con_observaciones','pendiente_revision')`;
const NO_PRESTABLES = ["revision", "mantencion", "extraviado", "dado_baja"];

export const MODALIDADES: Record<string, string> = {
  recreo: "Recreo",
  aula: "Aula",
  domiciliario: "Domiciliario",
};

export const TIPOS_INCIDENCIA: Record<string, string> = {
  perdida_no_intencional: "Pérdida no intencional",
  dano_no_intencional: "Daño no intencional",
  mal_uso_descuido: "Mal uso por descuido",
  mal_uso_intencional: "Mal uso intencional",
  devolucion_incompleta: "Devolución incompleta",
  atraso: "Atraso",
  conflicto: "Conflicto",
  otro: "Otro",
};

export type CopiaBuscada = {
  ejemplar_id: string;
  codigo_qr: string;
  juego_nombre: string;
  codigo_interno: string;
  estado_efectivo: string;
  prestamo_id: string | null;
  prestamo_estado: string | null;
  prestado_a: string | null;
  fecha_prevista: string | null;
};

export type PrestamoAbierto = {
  id: string;
  codigo_qr: string;
  juego_nombre: string;
  codigo_interno: string;
  modalidad: string;
  curso: string;
  prestado_a: string | null;
  fecha_prevista: string;
  estado: string;
  numero_correlativo: number;
};

export type Estudiante = { id: string; nombre: string; curso: string; identificador_interno: string };

export type Configuracion = {
  duracion_dias_default: number;
  max_juegos_por_grupo: number;
  modalidad_recreo_activa: boolean;
  modalidad_aula_activa: boolean;
  modalidad_domiciliario_activa: boolean;
  duracion_domiciliario_max_dias: number;
};

// Busca una copia por su código QR o de barras, con su préstamo abierto si lo tiene.
export async function buscarCopia(uid: string | null, codigo: string): Promise<CopiaBuscada | null> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<CopiaBuscada>(
      `select e.id as ejemplar_id, e.codigo_qr, j.nombre as juego_nombre, j.codigo_interno,
              case when p.id is not null then 'prestado' else e.estado end as estado_efectivo,
              p.id as prestamo_id, p.estado as prestamo_estado,
              coalesce(est.nombre, p.grupo_nombre) as prestado_a,
              p.fecha_prevista_devolucion::text as fecha_prevista
       from ejemplares e
       join juegos j on j.id = e.juego_id
       left join prestamos p on p.ejemplar_id = e.id and p.estado in ${ABIERTOS}
       left join estudiantes est on est.id = p.estudiante_id
       where e.codigo_qr = $1 or e.codigo_barras = $1
       limit 1`,
      [codigo],
    );
    return rows[0] ?? null;
  });
}

export async function listarPrestamosAbiertos(uid: string | null): Promise<PrestamoAbierto[]> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<PrestamoAbierto>(
      `select p.id, e.codigo_qr, j.nombre as juego_nombre, j.codigo_interno, p.modalidad, p.curso,
              coalesce(est.nombre, p.grupo_nombre, 'Estudiante registrado') as prestado_a,
              p.fecha_prevista_devolucion::text as fecha_prevista, p.estado, p.numero_correlativo::int
       from prestamos p
       join ejemplares e on e.id = p.ejemplar_id
       join juegos j on j.id = e.juego_id
       left join estudiantes est on est.id = p.estudiante_id
       where p.estado in ${ABIERTOS}
       order by p.fecha_prevista_devolucion, p.numero_correlativo`,
    );
    return rows;
  });
}

// Marca como atrasados los préstamos cuya fecha prevista ya pasó. Solo personal de préstamo.
export async function actualizarAtrasos(uid: string): Promise<number> {
  return conUsuario(uid, async (q) => {
    const r = await q.query(
      `update prestamos set estado = 'atrasado'
       where estado = 'activo' and fecha_prevista_devolucion < current_date`,
    );
    return r.rowCount ?? 0;
  });
}

export async function leerConfiguracion(uid: string | null): Promise<Configuracion | null> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<Configuracion>(
      `select duracion_dias_default, max_juegos_por_grupo, modalidad_recreo_activa,
              modalidad_aula_activa, modalidad_domiciliario_activa, duracion_domiciliario_max_dias
       from config_prestamos where id = 1`,
    );
    return rows[0] ?? null;
  });
}

export async function listarEstudiantes(uid: string | null): Promise<Estudiante[]> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<Estudiante>(
      `select id, nombre, curso, identificador_interno from estudiantes
       where activo order by curso, nombre`,
    );
    return rows;
  });
}

export async function crearEstudiante(
  uid: string,
  d: { identificador: string; nombre: string; curso: string },
): Promise<Resultado<null>> {
  try {
    await conUsuario(uid, (q) => q.query(
      `insert into estudiantes (identificador_interno, nombre, curso) values ($1, $2, $3)`,
      [d.identificador, d.nombre, d.curso],
    ));
    return { ok: true, datos: null };
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { ok: false, error: "Ya existe un estudiante con ese identificador." };
    if (esSinPermiso(e)) return { ok: false, error: "Tu rol no permite registrar estudiantes." };
    throw e;
  }
}

export type EntradaPrestamo = {
  codigo_copia: string;
  modalidad: string;
  estudiante_id: string | null;
  grupo_nombre: string | null;
  curso_grupo: string | null;
};

// Registra un préstamo en una sola transacción. Las reglas críticas también están en la base.
export async function registrarPrestamo(uid: string, e: EntradaPrestamo): Promise<Resultado<{ numero: number }>> {
  if (!(e.modalidad in MODALIDADES)) return { ok: false, error: "Elige una modalidad válida." };
  try {
    return await conUsuario(uid, async (q) => {
      const copia = await q.query<{ id: string; estado: string; abierto: boolean }>(
        `select e.id, e.estado,
                exists (select 1 from prestamos p where p.ejemplar_id = e.id and p.estado in ${ABIERTOS}) as abierto
         from ejemplares e where e.codigo_qr = $1 or e.codigo_barras = $1`,
        [e.codigo_copia],
      );
      if (copia.rowCount === 0) return { ok: false as const, error: "No encontramos esa copia en la ludoteca." };
      const c = copia.rows[0];
      if (c.abierto) return { ok: false as const, error: "Esta copia ya está prestada. Primero hay que registrar su devolución." };
      if (NO_PRESTABLES.includes(c.estado)) {
        return { ok: false as const, error: `Esta copia está en estado "${c.estado}" y no se puede prestar.` };
      }

      const cfg = await q.query<Configuracion>(
        `select duracion_dias_default, max_juegos_por_grupo, modalidad_recreo_activa,
                modalidad_aula_activa, modalidad_domiciliario_activa, duracion_domiciliario_max_dias
         from config_prestamos where id = 1`,
      );
      const conf = cfg.rows[0];
      if (!conf) return { ok: false as const, error: "Tu rol no permite registrar préstamos." };
      const activa = {
        recreo: conf.modalidad_recreo_activa,
        aula: conf.modalidad_aula_activa,
        domiciliario: conf.modalidad_domiciliario_activa,
      }[e.modalidad as "recreo" | "aula" | "domiciliario"];
      if (!activa) return { ok: false as const, error: `La modalidad ${MODALIDADES[e.modalidad]} está desactivada en la configuración.` };

      let curso: string;
      if (e.estudiante_id) {
        const est = await q.query<{ curso: string }>("select curso from estudiantes where id = $1 and activo", [e.estudiante_id]);
        if (est.rowCount === 0) return { ok: false as const, error: "No encontramos a ese estudiante." };
        curso = est.rows[0].curso;
        e = { ...e, grupo_nombre: null };
      } else {
        const nombre = (e.grupo_nombre ?? "").trim();
        const cursoGrupo = (e.curso_grupo ?? "").trim();
        if (!nombre || !cursoGrupo) return { ok: false as const, error: "Indica el grupo y el curso, o elige un estudiante." };
        curso = cursoGrupo;
      }

      const dias = e.modalidad === "domiciliario" ? conf.duracion_domiciliario_max_dias : conf.duracion_dias_default;
      const ins = await q.query<{ numero: number }>(
        `insert into prestamos (ejemplar_id, estudiante_id, grupo_nombre, curso, modalidad,
                                fecha_prevista_devolucion, docente_responsable_id)
         values ($1, $2, $3, $4, $5, current_date + $6::int, $7)
         returning numero_correlativo::int as numero`,
        [c.id, e.estudiante_id, e.grupo_nombre, curso, e.modalidad, dias, uid],
      );
      return { ok: true as const, datos: { numero: ins.rows[0].numero } };
    });
  } catch (err) {
    return traducirError(err);
  }
}

export type EntradaDevolucion = {
  codigo_copia: string;
  caja: boolean;
  piezas: boolean;
  manual: boolean;
  sin_danos: boolean;
  observaciones: string | null;
  incidencia: { tipo: string; nivel: number | null; accion: string | null } | null;
};

// Resultado según el checklist físico. La regla es directa: cualquier falta se anota tal cual.
export function resultadoDesdeChecklist(c: Pick<EntradaDevolucion, "caja" | "piezas" | "manual" | "sin_danos">): string {
  if (!c.sin_danos) return "danado";
  if (!c.piezas) return "con_faltantes";
  if (!c.caja || !c.manual) return "incompleto";
  return "completa";
}

export async function registrarDevolucion(uid: string, e: EntradaDevolucion): Promise<Resultado<{ resultado: string }>> {
  const resultado = resultadoDesdeChecklist(e);
  try {
    return await conUsuario(uid, async (q) => {
      const abierto = await q.query<{ prestamo_id: string; ejemplar_id: string }>(
        `select p.id as prestamo_id, p.ejemplar_id
         from prestamos p join ejemplares e on e.id = p.ejemplar_id
         where (e.codigo_qr = $1 or e.codigo_barras = $1) and p.estado in ${ABIERTOS}
         for update of p`,
        [e.codigo_copia],
      );
      if (abierto.rowCount === 0) return { ok: false as const, error: "Esta copia no tiene un préstamo abierto." };
      const { prestamo_id, ejemplar_id } = abierto.rows[0];

      const cierre = await q.query(
        `update prestamos set estado = 'devuelto', estado_al_entregar = $2 where id = $1`,
        [prestamo_id, resultado === "completa" ? "bueno" : "con_observaciones"],
      );
      if (cierre.rowCount === 0) return { ok: false as const, error: "Tu rol no permite registrar devoluciones." };

      await q.query(
        `insert into devoluciones (prestamo_id, docente_id, checklist, resultado, observaciones)
         values ($1, $2, $3, $4, $5)`,
        [
          prestamo_id, uid,
          JSON.stringify({ caja: e.caja, piezas: e.piezas, manual: e.manual, sin_danos: e.sin_danos }),
          resultado, e.observaciones,
        ],
      );

      if (e.incidencia) {
        await q.query(
          `insert into incidencias (ejemplar_id, prestamo_id, tipo, nivel_formativo, accion, registrado_por)
           values ($1, $2, $3, $4, $5, $6)`,
          [ejemplar_id, prestamo_id, e.incidencia.tipo, e.incidencia.nivel, e.incidencia.accion, uid],
        );
      }
      return { ok: true as const, datos: { resultado } };
    });
  } catch (err) {
    return traducirError(err);
  }
}

export type EtiquetaCopia = { codigo_qr: string; codigo_interno: string; juego_nombre: string };

export async function listarEtiquetas(uid: string | null): Promise<EtiquetaCopia[]> {
  return conUsuario(uid, async (q) => {
    const { rows } = await q.query<EtiquetaCopia>(
      `select e.codigo_qr, j.codigo_interno, j.nombre as juego_nombre
       from ejemplares e join juegos j on j.id = e.juego_id
       where e.estado not in ('dado_baja','extraviado')
       order by j.codigo_interno, e.codigo_qr`,
    );
    return rows;
  });
}

// Traduce errores de la base a mensajes para el personal, sin exponer detalles técnicos.
function traducirError<T>(err: unknown): Resultado<T> {
  const code = (err as { code?: string })?.code;
  if (code === "23505") return { ok: false, error: "Esta copia ya tiene un préstamo abierto." };
  if (code === "P0001") return { ok: false, error: (err as Error).message };
  if (esSinPermiso(err)) return { ok: false, error: "Tu rol no permite esta acción." };
  throw err;
}
