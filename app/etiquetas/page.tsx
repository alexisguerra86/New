"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { listarEtiquetas } from "@/lib/api";
import { Protegido, PUEDE_PRESTAR } from "@/lib/sesion";
import { NOMBRE_APP, MARCA } from "@/config/marca";

type Etiqueta = { codigo_qr: string; codigo_interno: string; juego_nombre: string; imagen: string };

function Etiquetas() {
  const [etiquetas, setEtiquetas] = useState<Etiqueta[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const copias = await listarEtiquetas();
        const conImagen = await Promise.all(copias.map(async (c) => ({
          ...c, imagen: await QRCode.toDataURL(c.codigo_qr, { margin: 1, width: 240, errorCorrectionLevel: "M" }),
        })));
        setEtiquetas(conImagen);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  return (
    <>
      <div className="no-imprimir">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/wordmark.png" alt={`${MARCA} · ${NOMBRE_APP}`} height={56} style={{ marginBottom: "0.5rem" }} />
        <h1>Etiquetas de copias</h1>
        <p style={{ marginTop: 0 }}>Imprime esta página (Ctrl+P) y pega cada etiqueta en su caja o copia. Cada QR corresponde a una sola copia.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="etiquetas">
        {(etiquetas ?? []).map((e) => (
          <div key={e.codigo_qr} className="etiqueta">
            <div className="etiqueta-marca">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/dado.png" alt="" width={22} height={22} />
              <span>{NOMBRE_APP}</span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.imagen} alt={`Código QR de la copia ${e.codigo_qr}`} width={120} height={120} />
            <div className="etiqueta-texto">
              <strong>{e.codigo_interno}</strong>
              <span>{e.juego_nombre}</span>
              <code>{e.codigo_qr}</code>
            </div>
          </div>
        ))}
      </div>
      {etiquetas && etiquetas.length === 0 && <p>Todavía no hay copias registradas.</p>}
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_PRESTAR}><Etiquetas /></Protegido>;
}
