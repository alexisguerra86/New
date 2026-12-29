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

// Nota: sin login todavía. Estas acciones deben protegerse por rol antes de usarse con datos reales.

const texto = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

const enlace = (codigo: string, mensaje: string, tipo: "error" | "ok") =>
  `/catalogo/${encodeURIComponent(codigo)}?${tipo}=${encodeURIComponent(mensaje)}`;

export async function guardarNuevo(f: FormData) {
  const r = parsearJuego(f);
  if (!r.ok) redirect(`/catalogo/nuevo?error=${encodeURIComponent(r.error)}`);
  const codigo = await crearJuego(r.datos);
  revalidatePath("/catalogo");
  redirect(enlace(codigo, "Juego creado. Ahora agrega sus ejemplares.", "ok"));
}

export async function guardarEdicion(codigo: string, f: FormData) {
  const r = parsearJuego(f);
  if (!r.ok) redirect(`/catalogo/${encodeURIComponent(codigo)}/editar?error=${encodeURIComponent(r.error)}`);
  const ok = await actualizarJuego(codigo, r.datos);
  if (!ok) redirect(`/catalogo?error=${encodeURIComponent("No encontramos ese juego.")}`);
  revalidatePath("/catalogo");
  revalidatePath(`/catalogo/${codigo}`);
  redirect(enlace(codigo, "Datos guardados.", "ok"));
}

export async function agregarEjemplar(codigo: string, f: FormData) {
  const piezasRaw = texto(f, "piezas");
  if (piezasRaw && !/^\d+$/.test(piezasRaw)) redirect(enlace(codigo, "Las piezas deben ser un número.", "error"));
  const r = await crearEjemplar(codigo, {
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
  const qr = texto(f, "codigo_qr");
  const r = await cambiarEstadoEjemplar(qr, texto(f, "estado"), texto(f, "motivo") || null);
  if (!r.ok) redirect(enlace(codigo, r.error, "error"));
  revalidatePath(`/catalogo/${codigo}`);
  revalidatePath("/catalogo");
  redirect(enlace(codigo, `Estado de ${qr} actualizado.`, "ok"));
}
