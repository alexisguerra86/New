import { createClient } from "@supabase/supabase-js";

// Cliente del navegador. Usa la sesión de la persona: RLS y las funciones SQL deciden qué puede ver y cambiar.
// La URL y la clave publicable son públicas por diseño. Nunca va aquí una clave secreta.
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const CONFIGURADO = Boolean(URL_SUPABASE && CLAVE_PUBLICA);

export const supabase = createClient(
  URL_SUPABASE || "https://sin-configurar.invalid",
  CLAVE_PUBLICA || "sin-configurar",
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
);

type ErrorLike = { code?: string; message?: string } | null;

// Mensajes para el personal, sin detalles técnicos.
export function mensajeError(e: ErrorLike): string {
  if (!e) return "";
  if (e.code === "42501") return "Tu rol no permite esta acción.";
  if (e.code === "23505") return "Ya existe un registro con ese código o ese dato.";
  return e.message ?? "Ocurrió un error. Intenta de nuevo.";
}

export const ABIERTOS = ["activo", "atrasado", "con_observaciones", "pendiente_revision"];

export const MODALIDADES: Record<string, string> = { recreo: "Recreo", aula: "Aula", domiciliario: "Domiciliario" };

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

export type Juego = {
  id: string;
  codigo_interno: string;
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

export type Copia = {
  id: string;
  juego_id: string;
  codigo_qr: string;
  codigo_barras: string | null;
  piezas_esperadas: number | null;
  observaciones: string | null;
  estado: string;
  estado_efectivo: string;
  prestamo_id: string | null;
  fecha_prevista: string | null;
  modalidad: string | null;
  prestado_a: string | null;
};

export type PrestamoAbierto = {
  id: string;
  numero: number;
  codigo_qr: string;
  juego_nombre: string;
  codigo_interno: string;
  modalidad: string;
  curso: string;
  prestado_a: string;
  fecha_prevista: string;
  estado: string;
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

export type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string };

const JUEGO_COLUMNAS =
  "id,codigo_interno,nombre,categoria,editorial,autores,edad_min,edad_max,jugadores_min,jugadores_max,duracion_min_minutos,mecanicas,habilidades,descripcion,tutorial_url,manual_url,observaciones_mediacion,foto_url,codigo_barras";

// Quita caracteres que cambian el sentido de un filtro.
const limpiar = (t: string) => t.replace(/[,()%*]/g, " ").trim();

export async function listarJuegos(opciones: { texto?: string; categoria?: string } = {}) {
  let q = supabase.from("juegos").select("id,codigo_interno,nombre,categoria,edad_min,edad_max,jugadores_min,jugadores_max,duracion_min_minutos,foto_url,codigo_barras").order("codigo_interno");
  if (opciones.categoria) q = q.eq("categoria", opciones.categoria);
  const t = limpiar(opciones.texto ?? "");
  if (t) q = q.or(`nombre.ilike.%${t}%,codigo_interno.ilike.%${t}%,categoria.ilike.%${t}%`);
  const { data, error } = await q;
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as Array<Pick<Juego, "id" | "codigo_interno" | "nombre" | "categoria" | "edad_min" | "edad_max" | "jugadores_min" | "jugadores_max" | "duracion_min_minutos" | "foto_url" | "codigo_barras">>;
}

export async function listarCopiasDeJuegos(juegoIds: string[]) {
  if (juegoIds.length === 0) return [] as Array<{ juego_id: string; estado_efectivo: string }>;
  const { data, error } = await supabase.from("v_ejemplares").select("juego_id,estado_efectivo").in("juego_id", juegoIds);
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as Array<{ juego_id: string; estado_efectivo: string }>;
}

export async function listarCategorias(): Promise<string[]> {
  const { data, error } = await supabase.from("juegos").select("categoria");
  if (error) throw new Error(mensajeError(error));
  const set = new Set((data ?? []).map((r: { categoria: string | null }) => r.categoria).filter((c): c is string => !!c));
  return [...set].sort();
}

export async function obtenerJuego(codigo: string): Promise<{ juego: Juego; copias: Copia[] } | null> {
  const { data, error } = await supabase.from("juegos").select(JUEGO_COLUMNAS).eq("codigo_interno", codigo).maybeSingle();
  if (error) throw new Error(mensajeError(error));
  if (!data) return null;
  const juego = data as unknown as Juego;
  const { data: copias, error: e2 } = await supabase.from("v_ejemplares").select("*").eq("juego_id", juego.id).order("codigo_qr");
  if (e2) throw new Error(mensajeError(e2));
  return { juego, copias: (copias ?? []) as Copia[] };
}

export async function buscarJuegoPorCodigoBarras(codigo: string): Promise<Juego | null> {
  const { data, error } = await supabase.from("juegos").select(JUEGO_COLUMNAS).eq("codigo_barras", codigo).maybeSingle();
  if (error) throw new Error(mensajeError(error));
  return (data as unknown as Juego) ?? null;
}

// Busca una copia por código QR o de barras y devuelve también el nombre del juego.
export async function buscarCopia(codigo: string): Promise<{ copia: Copia; juego: { nombre: string; codigo_interno: string } } | null> {
  const c = limpiar(codigo);
  if (!c) return null;
  const { data, error } = await supabase.from("v_ejemplares").select("*").or(`codigo_qr.eq.${c},codigo_barras.eq.${c}`).limit(1).maybeSingle();
  if (error) throw new Error(mensajeError(error));
  if (!data) return null;
  const copia = data as Copia;
  const { data: j, error: e2 } = await supabase.from("juegos").select("nombre,codigo_interno").eq("id", copia.juego_id).single();
  if (e2) throw new Error(mensajeError(e2));
  return { copia, juego: j as { nombre: string; codigo_interno: string } };
}

export async function listarPrestamosAbiertos(): Promise<PrestamoAbierto[]> {
  const { data, error } = await supabase.from("v_prestamos_abiertos").select("*").order("fecha_prevista").order("numero");
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as PrestamoAbierto[];
}

export async function listarEstudiantes(): Promise<Estudiante[]> {
  const { data, error } = await supabase.from("estudiantes").select("id,nombre,curso,identificador_interno").eq("activo", true).order("curso").order("nombre");
  if (error) throw new Error(mensajeError(error));
  return (data ?? []) as Estudiante[];
}

export async function leerConfiguracion(): Promise<Configuracion | null> {
  const { data, error } = await supabase.from("config_prestamos").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(mensajeError(error));
  return (data as Configuracion) ?? null;
}

export async function listarEtiquetas(): Promise<Array<{ codigo_qr: string; codigo_interno: string; juego_nombre: string }>> {
  const { data: copias, error } = await supabase.from("v_ejemplares").select("codigo_qr,juego_id,estado").not("estado", "in", "(dado_baja,extraviado)").order("codigo_qr");
  if (error) throw new Error(mensajeError(error));
  const ids = [...new Set((copias ?? []).map((c: { juego_id: string }) => c.juego_id))];
  if (ids.length === 0) return [];
  const { data: juegos, error: e2 } = await supabase.from("juegos").select("id,codigo_interno,nombre").in("id", ids);
  if (e2) throw new Error(mensajeError(e2));
  const porId = new Map((juegos ?? []).map((j: { id: string; codigo_interno: string; nombre: string }) => [j.id, j]));
  return (copias ?? []).map((c: { codigo_qr: string; juego_id: string }) => {
    const j = porId.get(c.juego_id) as { codigo_interno: string; nombre: string } | undefined;
    return { codigo_qr: c.codigo_qr, codigo_interno: j?.codigo_interno ?? "", juego_nombre: j?.nombre ?? "" };
  }).sort((a, b) => a.codigo_interno.localeCompare(b.codigo_interno) || a.codigo_qr.localeCompare(b.codigo_qr));
}

export async function crearEstudiante(d: { identificador: string; nombre: string; curso: string }): Promise<Resultado<null>> {
  const { error } = await supabase.from("estudiantes").insert({ identificador_interno: d.identificador, nombre: d.nombre, curso: d.curso });
  if (error) return { ok: false, error: mensajeError(error) };
  return { ok: true, datos: null };
}

// Llamadas a funciones de la base. Cada una corre con la sesión de la persona.
async function llamar<T>(nombre: string, args: Record<string, unknown>): Promise<Resultado<T>> {
  const { data, error } = await supabase.rpc(nombre, args);
  if (error) return { ok: false, error: mensajeError(error) };
  return { ok: true, datos: data as T };
}

export const crearJuego = (datos: Record<string, unknown>) => llamar<string>("crear_juego", { datos });
export const actualizarJuego = (codigo: string, datos: Record<string, unknown>) => llamar<null>("actualizar_juego", { codigo, datos });
export const agregarEjemplar = (codigo_juego: string, codigo_qr: string | null, codigo_barras: string | null, piezas: number | null, observaciones: string | null) =>
  llamar<string>("agregar_ejemplar", { codigo_juego, codigo_qr, codigo_barras, piezas, observaciones });
export const cambiarEstadoEjemplar = (codigo_qr: string, nuevo: string, motivo: string | null) =>
  llamar<null>("cambiar_estado_ejemplar", { codigo_qr, nuevo, motivo });
export const registrarPrestamo = (d: { codigo_copia: string; modalidad: string; estudiante: string | null; grupo: string | null; curso_grupo: string | null }) =>
  llamar<number>("registrar_prestamo", d);
export const registrarDevolucion = (d: {
  codigo_copia: string; caja: boolean; piezas_ok: boolean; manual: boolean; sin_danos: boolean;
  observaciones: string | null; incidencia_tipo: string | null; incidencia_nivel: number | null; incidencia_accion: string | null;
}) => llamar<string>("registrar_devolucion", d);
export const marcarAtrasos = () => llamar<number>("marcar_atrasos", {});

// Validación de un juego en el navegador. Mismas reglas que tenía el servidor.
export type DatosJuego = Record<string, unknown>;
export function validarJuego(v: Record<string, string>): Resultado<DatosJuego> {
  const t = (k: string) => (v[k] ?? "").trim();
  const lista = (k: string) => t(k).split(",").map((x) => x.trim()).filter(Boolean);
  const entero = (k: string, nombre: string): { ok: true; n: number | null } | { ok: false; error: string } => {
    const s = t(k);
    if (!s) return { ok: true, n: null };
    if (!/^\d+$/.test(s)) return { ok: false, error: `${nombre} debe ser un número entero.` };
    return { ok: true, n: Number(s) };
  };
  if (!t("nombre")) return { ok: false, error: "El nombre del juego es obligatorio." };
  const campos: Record<string, number | null> = {};
  for (const [k, n] of [["edad_min", "La edad mínima"], ["edad_max", "La edad máxima"], ["jugadores_min", "El mínimo de jugadores"], ["jugadores_max", "El máximo de jugadores"], ["duracion_min_minutos", "La duración"]] as const) {
    const r = entero(k, n);
    if (!r.ok) return r;
    campos[k] = r.n;
  }
  if (campos.edad_min != null && campos.edad_max != null && campos.edad_max < campos.edad_min) return { ok: false, error: "La edad máxima no puede ser menor que la mínima." };
  if (campos.jugadores_min != null && campos.jugadores_max != null && campos.jugadores_max < campos.jugadores_min) return { ok: false, error: "El máximo de jugadores no puede ser menor que el mínimo." };
  const cb = t("codigo_barras");
  if (cb && !/^\d{8,14}$/.test(cb)) return { ok: false, error: "El código de barras debe tener entre 8 y 14 números." };
  for (const k of ["tutorial_url", "manual_url", "foto_url"]) {
    const x = t(k);
    if (x && !/^https:\/\/\S+$/.test(x)) return { ok: false, error: "Los enlaces deben empezar con https://" };
  }
  const opc = (k: string) => t(k) || null;
  return {
    ok: true,
    datos: {
      nombre: t("nombre"), categoria: opc("categoria"), editorial: opc("editorial"), autores: lista("autores"),
      edad_min: campos.edad_min, edad_max: campos.edad_max, jugadores_min: campos.jugadores_min, jugadores_max: campos.jugadores_max,
      duracion_min_minutos: campos.duracion_min_minutos, mecanicas: lista("mecanicas"), habilidades: lista("habilidades"),
      descripcion: opc("descripcion"), tutorial_url: opc("tutorial_url"), manual_url: opc("manual_url"),
      observaciones_mediacion: opc("observaciones_mediacion"), foto_url: opc("foto_url"), codigo_barras: cb || null,
    },
  };
}
