"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  actualizarJuego,
  cambiarEstadoEjemplar,
  crearEjemplar,
  crearJuego,
  parsearJuego,
} from "@/lib/inventario";
import { buscarJuegoPorCodigoBarras } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";

// Cada acción exige sesión y rol antes de tocar datos. RLS en la base es la segunda barrera.

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

const enlace = (codigo: string, mensaje: string, tipo: "error" | "ok") =>
  `/catalogo/${encodeURIComponent(codigo)}?${tipo}=${encodeURIComponent(mensaje)}`;

export async function guardarNuevo(f: FormData) {
  const u = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const r = parsearJuego(f);
  if (!r.ok) redirect(`/catalogo/nuevo?error=${encodeURIComponent(r.error)}`);
  let codigo: string;
  try {
    codigo = await crearJuego(u.id, r.datos);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") {
      redirect("/catalogo/nuevo?error=" + encodeURIComponent("Ya existe un juego con ese código de barras."));
    }
    throw e;
  }
  revalidatePath("/catalogo");
  redirect(enlace(codigo, "Juego creado. Ahora agrega sus ejemplares.", "ok"));
}

export async function guardarEdicion(codigo: string, f: FormData) {
  const u = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const r = parsearJuego(f);
  if (!r.ok) redirect(`/catalogo/${encodeURIComponent(codigo)}/editar?error=${encodeURIComponent(r.error)}`);
  const ok = await actualizarJuego(u.id, codigo, r.datos);
  if (!ok) redirect(`/catalogo?error=${encodeURIComponent("No encontramos ese juego o tu rol no puede editarlo.")}`);
  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/${codigo}`);
  redirect(enlace(codigo, "Datos guardados.", "ok"));
}

export async function agregarEjemplar(codigo: string, f: FormData) {
  const u = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const piezasRaw = texto(f, "piezas");
  if (piezasRaw && !/^\d+$/.test(piezasRaw)) redirect(enlace(codigo, "Las piezas deben ser un número.", "error"));
  const r = await crearEjemplar(u.id, codigo, {
    codigo_qr: texto(f, "codigo_qr") || null,
    codigo_barras: texto(f, "codigo_barras") || null,
    piezas: piezasRaw ? Number(piezasRaw) : null,
    observaciones: texto(f, "observaciones") || null,
  });
  if (!r.ok) redirect(enlace(codigo, r.error, "error"));
  revalidatePath(`/catalogo/${codigo}`);
  revalidatePath("/catalogo");
  redirect(enlace(codigo, `Ejemplar agregado con código ${r.codigo_qr}.`, "ok"));
}

export async function cambiarEstado(codigo: string, f: FormData) {
  const u = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const qr = texto(f, "codigo_qr");
  const r = await cambiarEstadoEjemplar(u.id, qr, texto(f, "estado"), texto(f, "motivo") || null);
  if (!r.ok) redirect(enlace(codigo, r.error, "error"));
  revalidatePath(`/catalogo/${codigo}`);
  revalidatePath("/catalogo");
  redirect(enlace(codigo, `Estado de ${qr} actualizado.`, "ok"));
}

// Desde el escáner: agrega una copia a un juego que ya existe, identificado por su código de barras.
export async function agregarCopiaPorCodigoBarras(f: FormData) {
  const u = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const cb = texto(f, "codigo_barras");
  const juego = await buscarJuegoPorCodigoBarras(u.id, cb);
  if (!juego) redirect("/escanear?codigo=" + encodeURIComponent(cb));
  const piezasRaw = texto(f, "piezas");
  const r = await crearEjemplar(u.id, juego.codigo_interno, {
    codigo_qr: texto(f, "codigo_qr") || null,
    codigo_barras: texto(f, "codigo_barras_copia") || null,
    piezas: piezasRaw && /^\d+$/.test(piezasRaw) ? Number(piezasRaw) : null,
    observaciones: null,
  });
  if (!r.ok) redirect(enlace(juego.codigo_interno, r.error, "error"));
  revalidatePath(`/catalogo/${juego.codigo_interno}`);
  revalidatePath("/catalogo");
  redirect(enlace(juego.codigo_interno, `Copia agregada con código ${r.codigo_qr}.`, "ok"));
}
