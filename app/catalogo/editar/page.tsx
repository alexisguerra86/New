"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import FormJuego from "@/components/FormJuego";
import { actualizarJuego, obtenerJuego, validarJuego, type Juego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";

function Editar() {
  const params = useSearchParams();
  const codigo = params.get("codigo") ?? "";
  const { usuario } = useUsuario();
  const [juego, setJuego] = useState<Juego | null>(null);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <>
      <h1>Editar {juego.nombre}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <FormJuego onGuardar={guardar} valores={valores} textoBoton="Guardar cambios" />
    </>
  );
}

export default function Pagina() {
  return <Protegido><Suspense fallback={<p>Cargando…</p>}><Editar /></Suspense></Protegido>;
}
