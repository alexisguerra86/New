"use client";

import { useEffect, useState } from "react";
import { supabase, CONFIGURADO } from "@/lib/api";

const URL_LECTURA = "/api/lectura";

// Reduce la foto en el teléfono (lado máximo 1024 px, JPEG) antes de enviarla.
async function reducir(archivo: File): Promise<Blob> {
  const mapa = await createImageBitmap(archivo);
  const escala = Math.min(1, 1024 / Math.max(mapa.width, mapa.height));
  const c = document.createElement("canvas");
  c.width = Math.round(mapa.width * escala);
  c.height = Math.round(mapa.height * escala);
  c.getContext("2d")?.drawImage(mapa, 0, 0, c.width, c.height);
  return await new Promise<Blob>((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("foto"))), "image/jpeg", 0.8));
}

export type DatosLeidos = {
  nombre: string | null; editorial: string | null; autores: string[];
  edad_min: number | null; edad_max: number | null; jugadores_min: number | null;
  jugadores_max: number | null; duracion_min_minutos: number | null;
};

// Foto de la caja: lee los datos y los devuelve para revisar. La foto no se guarda.
export default function LecturaCaja({ onLeido }: { onLeido: (d: DatosLeidos) => void }) {
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const [fotosLeidas, setFotosLeidas] = useState(0);

  useEffect(() => () => { if (miniatura) URL.revokeObjectURL(miniatura); }, [miniatura]);

  if (!CONFIGURADO) {
    return <p className="aviso">La lectura automática no está activa. Escribe los datos a mano.</p>;
  }

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setOcupado(true);
    setMensaje("Leyendo la caja…");
    try {
      const foto = await reducir(archivo);
      setMiniatura((anterior) => { if (anterior) URL.revokeObjectURL(anterior); return URL.createObjectURL(foto); });
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setMensaje("Tu sesión no es válida. Vuelve a entrar."); return; }
      const r = await fetch(URL_LECTURA, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" },
        body: foto,
      });
      const cuerpo = await r.json().catch(() => ({}));
      if (!r.ok) {
        const codigo = cuerpo.codigo ? ` Código: ${cuerpo.codigo}.` : "";
        const detalle = cuerpo.detalle ? ` Detalle: ${cuerpo.detalle}` : "";
        setMensaje(`${cuerpo.error ?? "No se pudo leer la caja. Escribe los datos a mano."}${codigo}${detalle}`);
        return;
      }
      onLeido(cuerpo.datos as DatosLeidos);
      setFotosLeidas((n) => n + 1);
      setMensaje("Revisa los datos antes de guardar. Lo que no se leyó quedó vacío. Si quieres, agrega la parte de atrás para completar edad, jugadores y duración.");
    } catch {
      setMensaje("No se pudo leer la caja. Escribe los datos a mano.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="lectura" aria-labelledby="titulo-lectura">
      <h2 id="titulo-lectura" className="lectura-titulo">Foto de la caja</h2>
      <p className="lectura-ayuda">Muestra solo la caja, sin estudiantes. La foto no se guarda.</p>
      <div className="lectura-botones">
        <label className="boton boton-grande">
          <span aria-hidden="true">📷</span> {fotosLeidas === 0 ? "Tomar foto de la caja (frente)" : "Agregar foto de la parte de atrás"}
          <input type="file" accept="image/*" capture="environment" onChange={alElegir} disabled={ocupado} className="oculto" />
        </label>
        <label className="boton boton-secundario">
          Elegir de la galería
          <input type="file" accept="image/*" onChange={alElegir} disabled={ocupado} className="oculto" />
        </label>
      </div>
      {miniatura && <img src={miniatura} alt="Foto de la caja elegida" className="lectura-miniatura" />}
      {mensaje && <p role="status" className="lectura-estado">{mensaje}</p>}
    </section>
  );
}
