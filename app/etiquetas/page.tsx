import QRCode from "qrcode";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import { listarEtiquetas } from "@/lib/prestamos";
import { NOMBRE_APP, MARCA } from "@/config/marca";

export const dynamic = "force-dynamic";

export default async function Etiquetas() {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const copias = await listarEtiquetas(usuario.id);
  const etiquetas = await Promise.all(
    copias.map(async (c) => ({
      ...c,
      imagen: await QRCode.toDataURL(c.codigo_qr, { margin: 1, width: 240, errorCorrectionLevel: "M" }),
    })),
  );

  return (
    <>
      <div className="no-imprimir">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/wordmark.png" alt={`${MARCA} · ${NOMBRE_APP}`} height={56} style={{ marginBottom: "0.5rem" }} />
        <h1>Etiquetas de copias</h1>
        <p style={{ marginTop: 0 }}>
          Imprime esta página (Ctrl+P) y pega cada etiqueta en su caja o copia. Cada QR corresponde a una sola copia.
        </p>
      </div>
      <div className="etiquetas">
        {etiquetas.map((e) => (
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
      {etiquetas.length === 0 && <p>Todavía no hay copias registradas.</p>}
    </>
  );
}
