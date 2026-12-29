"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import FormJuego from "@/components/FormJuego";
import { buscarJuegoPorCodigoBarras, crearJuego, validarJuego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";

function Nuevo() {
  const params = useSearchParams();
  const codigoBarras = params.get("codigo_barras") ?? "";
  const { usuario } = useUsuario();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (usuario && !PUEDE_EDITAR_CATALOGO.includes(usuario.rol)) {
    return <p className="error" role="alert">Tu rol no permite agregar juegos.</p>;
  }

  async function guardar(v: Record<string, string>) {
    setError("");
    const r = validarJuego(v);
    if (!r.ok) { setError(r.error); return; }
    const cb = r.datos.codigo_barras as string | null;
    if (cb) {
      const existe = await buscarJuegoPorCodigoBarras(cb);
      if (existe) { setError(`Ese código de barras ya está en la ludoteca: ${existe.nombre} (${existe.codigo_interno}).`); return; }
    }
    setEnviando(true);
    const c = await crearJuego(r.datos);
    setEnviando(false);
    if (!c.ok) { setError(c.error); return; }
    window.location.assign(`/catalogo/ficha/?codigo=${encodeURIComponent(c.datos)}`);
  }

  return (
    <>
      <h1>Agregar juego</h1>
      <p style={{ marginTop: 0 }}>Solo el nombre es obligatorio. El resto se puede completar después.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <FormJuego onGuardar={guardar} valores={{ codigo_barras: codigoBarras }} textoBoton={enviando ? "Guardando…" : "Guardar juego"} />
    </>
  );
}

export default function Pagina() {
  return <Protegido><Suspense fallback={<p>Cargando…</p>}><Nuevo /></Suspense></Protegido>;
}
