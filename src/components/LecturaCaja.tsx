"use client";

import { useState } from "react";
import { supabase, CONFIGURADO } from "@/lib/api";

const URL_LECTURA = process.env.NEXT_PUBLIC_LECTURA_URL ?? "";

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

// Botón de foto: lee la caja y devuelve los datos. La foto no se guarda.
export default function LecturaCaja({ onLeido }: { onLeido: (d: DatosLeidos) => void }) {
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);

  if (!CONFIGURADO || !URL_LECTURA) {
    return <p className="aviso">La lectura automática no está activa. Escribe los datos a mano.</p>;
  }

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setOcupado(true);
    setMensaje("Leyendo la caja…");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setMensaje("Tu sesión no es válida. Vuelve a entrar."); return; }
      const foto = await reducir(archivo);
      const r = await fetch(URL_LECTURA, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" },
        body: foto,
      });
      const cuerpo = await r.json();
      if (!r.ok) { setMensaje(cuerpo.error ?? "No se pudo leer la caja. Escribe los datos a mano."); return; }
      onLeido(cuerpo.datos as DatosLeidos);
      setMensaje("Revisa los datos antes de guardar. Lo que no se leyó quedó vacío.");
    } catch {
      setMensaje("No se pudo leer la caja. Escribe los datos a mano.");
    } finally {
      setOcupado(false);
      e.target.value = "";
    }
  }

  return (
    <div className="lectura">
      <p><strong>Foto de la caja</strong>: muestra solo la caja, sin estudiantes. La foto no se guarda.</p>
      <input type="file" accept="image/*" capture="environment" onChange={alElegir} disabled={ocupado} aria-label="Tomar o elegir foto de la caja" />
      {mensaje && <p role="status">{mensaje}</p>}
    </div>
  );
}
