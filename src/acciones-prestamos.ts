"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import {
  crearEstudiante,
  EntradaDevolucion,
  registrarDevolucion,
  registrarPrestamo,
  TIPOS_INCIDENCIA,
} from "@/lib/prestamos";

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const marca = (f: FormData, k: string) => f.get(k) === "on";

function volver(ruta: string, mensaje: string, tipo: "error" | "ok"): never {
  const sep = ruta.includes("?") ? "&" : "?";
  redirect(`${ruta}${sep}${tipo}=${encodeURIComponent(mensaje)}`);
}

export async function nuevoPrestamo(f: FormData) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const codigo = texto(f, "codigo_copia");
  const estudiante = texto(f, "estudiante_id");
  const r = await registrarPrestamo(usuario.id, {
    codigo_copia: codigo,
    modalidad: texto(f, "modalidad"),
    estudiante_id: estudiante || null,
    grupo_nombre: texto(f, "grupo_nombre") || null,
    curso_grupo: texto(f, "curso_grupo") || null,
  });
  revalidatePath("/prestamos");
  if (!r.ok) volver(`/prestamos/nuevo?codigo=${encodeURIComponent(codigo)}`, r.error, "error");
  volver("/prestamos", `Préstamo n.º ${r.datos.numero} registrado.`, "ok");
}

export async function nuevoEstudiante(f: FormData) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const r = await crearEstudiante(usuario.id, {
    identificador: texto(f, "identificador"),
    nombre: texto(f, "nombre"),
    curso: texto(f, "curso"),
  });
  revalidatePath("/estudiantes");
  if (!r.ok) volver("/estudiantes", r.error, "error");
  volver("/estudiantes", "Estudiante registrado.", "ok");
}

export async function devolverCopia(f: FormData) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const codigo = texto(f, "codigo_copia");
  const tipo = texto(f, "incidencia_tipo");
  const nivelRaw = texto(f, "incidencia_nivel");
  const entrada: EntradaDevolucion = {
    codigo_copia: codigo,
    caja: marca(f, "caja"),
    piezas: marca(f, "piezas"),
    manual: marca(f, "manual"),
    sin_danos: marca(f, "sin_danos"),
    observaciones: texto(f, "observaciones") || null,
    incidencia: tipo && tipo in TIPOS_INCIDENCIA
      ? {
          tipo,
          nivel: nivelRaw ? Number(nivelRaw) : null,
          accion: texto(f, "incidencia_accion") || null,
        }
      : null,
  };
  const r = await registrarDevolucion(usuario.id, entrada);
  revalidatePath("/prestamos");
  if (!r.ok) volver(`/devolver?codigo=${encodeURIComponent(codigo)}`, r.error, "error");
  volver("/prestamos", `Devolución registrada. Resultado: ${r.datos.resultado.replace("_", " ")}.`, "ok");
}
