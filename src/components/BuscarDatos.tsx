"use client";

import { useState } from "react";
import { supabase } from "@/lib/api";
import type { DatosLeidos } from "@/components/LecturaCaja";

type Resultado = Partial<DatosLeidos> & { fuente: string; url: string | null; nombre: string | null; descripcion_fuente?: string | null; categorias?: string[]; mecanicas?: string[] };

// Busca el juego en fuentes públicas. Cada resultado muestra su fuente; el docente decide si lo usa.
export default function BuscarDatos({ nombreInicial, onElegir }: { nombreInicial: string; onElegir: (d: Resultado) => void }) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [resultados, setResultados] = useState<Resultado[] | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function buscar() {
    setOcupado(true); setMensaje("Buscando…"); setResultados(null);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const r = await fetch("/api/buscar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token ?? ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ nombre }),
      });
      const cuerpo = await r.json().catch(() => ({}));
      if (!r.ok) { setMensaje(`${cuerpo.error ?? "No se pudo buscar."}${cuerpo.codigo ? ` Código: ${cuerpo.codigo}.` : ""}`); return; }
      setResultados(cuerpo.resultados as Resultado[]);
      if (cuerpo.aviso) { setMensaje(cuerpo.aviso.error); return; }
      setMensaje(cuerpo.resultados.length ? "Elige el juego correcto. Los datos son sugeridos y se revisan antes de guardar." : "No encontramos nada con ese nombre.");
    } catch {
      setMensaje("No se pudo buscar ahora. Escribe los datos a mano.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="lectura" aria-labelledby="titulo-buscar">
      <h2 id="titulo-buscar" className="lectura-titulo">Buscar datos en internet</h2>
      <p className="lectura-ayuda">Sugerencias de fuentes públicas. Lo que dice la caja tiene prioridad.</p>
      <label htmlFor="buscar-nombre"><strong>Nombre del juego</strong></label>
      <input id="buscar-nombre" className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <button type="button" className="boton boton-secundario" onClick={buscar} disabled={ocupado || nombre.trim().length < 3}>Buscar datos</button>
      {mensaje && <p role="status" className="lectura-estado">{mensaje}</p>}
      {resultados?.map((r, i) => (
        <article key={i} className="lectura-resultado">
          <p><strong>{r.nombre ?? "Sin nombre"}</strong> · fuente: {r.fuente} {r.url && <a href={r.url} target="_blank" rel="noreferrer">ver</a>}</p>
          {r.autores && r.autores.length > 0 && <p>Autores: {r.autores.join(", ")}</p>}
          {r.editorial && <p>Editorial: {r.editorial}</p>}
          {r.categorias && r.categorias.length > 0 && <p>Categoría sugerida: {r.categorias[0]}</p>}
          {r.mecanicas && r.mecanicas.length > 0 && <p>Mecánicas sugeridas: {r.mecanicas.join(", ")}</p>}
          <button type="button" className="boton boton-secundario" onClick={() => onElegir(r)}>Usar estos datos</button>
        </article>
      ))}
    </section>
  );
}
