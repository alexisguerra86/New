"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import FormJuego from "@/components/FormJuego";
import BuscarDatos from "@/components/BuscarDatos";
import { actualizarJuego, obtenerJuego, validarJuego, type Juego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";

function Editar() {
  const params = useSearchParams();
  const codigo = params.get("codigo") ?? "";
  const { usuario } = useUsuario();
  const [juego, setJuego] = useState<Juego | null>(null);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState("");
  const [sugerido, setSugerido] = useState<Record<string, unknown> | null>(null);
  const [versionForm, setVersionForm] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const r = codigo ? await obtenerJuego(codigo) : null;
        setJuego(r?.juego ?? null);
      } catch (e) {
        setError((e as Error).message);
      }
      setCargado(true);
    })();
  }, [codigo]);

  if (usuario && !PUEDE_EDITAR_CATALOGO.includes(usuario.rol)) {
    return <p className="error" role="alert">Tu rol no permite editar juegos.</p>;
  }
  if (!cargado) return <p role="status">Cargando…</p>;
  if (!juego) return <p className="error" role="alert">No encontramos ese juego.</p>;

  async function guardar(v: Record<string, string>) {
    setError("");
    const r = validarJuego(v);
    if (!r.ok) { setError(r.error); return; }
    const u = await actualizarJuego(juego!.codigo_interno, r.datos);
    if (!u.ok) { setError(u.error); return; }
    window.location.assign(`/catalogo/ficha/?codigo=${encodeURIComponent(juego!.codigo_interno)}`);
  }

  const valores = {
    nombre: juego.nombre, categoria: juego.categoria ?? "", editorial: juego.editorial ?? "", autores: juego.autores,
    edad_min: juego.edad_min, edad_max: juego.edad_max, jugadores_min: juego.jugadores_min, jugadores_max: juego.jugadores_max,
    duracion_min_minutos: juego.duracion_min_minutos, mecanicas: juego.mecanicas, habilidades: juego.habilidades,
    descripcion: juego.descripcion ?? "", tutorial_url: juego.tutorial_url ?? "", manual_url: juego.manual_url ?? "",
    observaciones_mediacion: juego.observaciones_mediacion ?? "", foto_url: juego.foto_url ?? "", codigo_barras: juego.codigo_barras ?? "",
  };

  // Sugerencias: solo llenan campos vacíos. Lo ya guardado (por ejemplo lo leído en la caja) tiene prioridad.
  const vacio = (v: unknown) => v == null || v === "" || (Array.isArray(v) && v.length === 0);
  const usados: Record<string, unknown> = {};
  const diferentes: string[] = [];
  const sug: Record<string, unknown> | null = sugerido ? { ...sugerido, categoria: (sugerido.categorias as string[] | undefined)?.[0] ?? null } : null;
  if (sug) {
    for (const k of ["editorial", "autores", "edad_min", "edad_max", "jugadores_min", "jugadores_max", "duracion_min_minutos", "categoria", "mecanicas"]) {
      const actual = (valores as Record<string, unknown>)[k];
      const nuevo = sug[k];
      if (nuevo == null || (Array.isArray(nuevo) && nuevo.length === 0)) continue;
      if (vacio(actual)) usados[k] = nuevo;
      else if (JSON.stringify(actual) !== JSON.stringify(nuevo)) diferentes.push(`${k}: guardado "${String(actual)}", sugerido "${String(nuevo)}"`);
    }
  }
  const valoresFinales = { ...valores, ...usados } as typeof valores;

  return (
    <>
      <h1>Editar {juego.nombre}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <section id="completar" aria-label="Completar datos">
        <BuscarDatos
          nombreInicial={juego.nombre}
          onElegir={(d) => { setSugerido(d as Record<string, unknown>); setVersionForm((n) => n + 1); }}
        />
        {sugerido && (
          <p className="lectura-estado" role="status">
            Datos sugeridos por {String(sugerido.fuente)}{sugerido.url ? <> (<a href={String(sugerido.url)} target="_blank" rel="noreferrer">ver fuente</a>)</> : null}. Revisa antes de guardar.
            {diferentes.length > 0 && <><br />Diferencias que no se cambiaron: {diferentes.join("; ")}</>}
          </p>
        )}
        <p className="lectura-ayuda">Buscar manual y tutorial (enlaces de búsqueda, elige y pega tú):{" "}
          <a href={`https://www.google.com/search?q=${encodeURIComponent(juego.nombre + " reglas manual pdf")}`} target="_blank" rel="noreferrer">buscar manual</a>{" · "}
          <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(juego.nombre + " cómo jugar")}`} target="_blank" rel="noreferrer">buscar video</a>
        </p>
      </section>
      <FormJuego key={versionForm} onGuardar={guardar} valores={valoresFinales} textoBoton="Guardar cambios" />
    </>
  );
}

export default function Pagina() {
  return <Protegido><Suspense fallback={<p>Cargando…</p>}><Editar /></Suspense></Protegido>;
}
