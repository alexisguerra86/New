"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import FormJuego from "@/components/FormJuego";
import LecturaCaja, { DatosLeidos } from "@/components/LecturaCaja";
import BuscarDatos from "@/components/BuscarDatos";
import { buscarJuegoPorCodigoBarras, crearJuego, validarJuego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";

function Nuevo() {
  const params = useSearchParams();
  const codigoBarras = params.get("codigo_barras") ?? "";
  const { usuario } = useUsuario();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [leido, setLeido] = useState<Partial<DatosLeidos> | null>(null);
  const [versionForm, setVersionForm] = useState(0);
  const [extra, setExtra] = useState<{ categoria: string; mecanicas: string[] }>({ categoria: "", mecanicas: [] });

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
      <LecturaCaja onLeido={(d) => {
        setLeido((prev) => {
          const u: Partial<DatosLeidos> = { ...(prev ?? {}) };
          for (const k of Object.keys(d) as (keyof DatosLeidos)[]) {
            const actual = u[k];
            const vacio = actual == null || (Array.isArray(actual) && actual.length === 0);
            if (vacio) (u as Record<string, unknown>)[k] = d[k];
          }
          return u;
        });
        setVersionForm((n) => n + 1);
      }} />
      <BuscarDatos
        nombreInicial={leido?.nombre ?? ""}
        onElegir={(d) => {
          setLeido((prev) => {
            const u: Partial<DatosLeidos> = { ...(prev ?? {}) };
            const campos: (keyof DatosLeidos)[] = ["nombre", "editorial", "autores", "edad_min", "edad_max", "jugadores_min", "jugadores_max", "duracion_min_minutos"];
            for (const k of campos) {
              const actual = u[k];
              const vacio = actual == null || (Array.isArray(actual) && actual.length === 0);
              if (vacio && d[k] != null) (u as Record<string, unknown>)[k] = d[k];
            }
            setExtra((x) => ({
              categoria: x.categoria || d.categorias?.[0] || "",
              mecanicas: x.mecanicas.length ? x.mecanicas : (d.mecanicas ?? []),
            }));
            return u;
          });
          setVersionForm((n) => n + 1);
        }}
      />
      <FormJuego
        key={versionForm}
        onGuardar={guardar}
        valores={{
          codigo_barras: codigoBarras,
          categoria: extra.categoria || undefined,
          mecanicas: extra.mecanicas.length ? extra.mecanicas : undefined,
          nombre: leido?.nombre ?? undefined,
          editorial: leido?.editorial ?? undefined,
          autores: leido?.autores ?? undefined,
          edad_min: leido?.edad_min ?? null,
          edad_max: leido?.edad_max ?? null,
          jugadores_min: leido?.jugadores_min ?? null,
          jugadores_max: leido?.jugadores_max ?? null,
          duracion_min_minutos: leido?.duracion_min_minutos ?? null,
        }}
        textoBoton={enviando ? "Guardando…" : "Guardar juego"}
      />
    </>
  );
}

export default function Pagina() {
  return <Protegido><Suspense fallback={<p>Cargando…</p>}><Nuevo /></Suspense></Protegido>;
}
