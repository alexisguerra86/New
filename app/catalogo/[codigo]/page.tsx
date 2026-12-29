import { notFound } from "next/navigation";
import { obtenerJuego } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

const ESTADOS: Record<string, string> = {
  disponible: "Disponible",
  prestado: "Prestado",
  revision: "En revisión",
  mantencion: "En mantención",
  extraviado: "Extraviado",
  dado_baja: "Dado de baja",
};

export default async function FichaJuego({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const juego = await obtenerJuego(decodeURIComponent(codigo));
  if (!juego) notFound();

  return (
    <>
      <p><a href="/catalogo">← Volver al catálogo</a></p>
      <h1>{juego.nombre}</h1>
      <p className="codigo">{juego.codigo_interno}</p>

      <section className="ficha" aria-labelledby="datos">
        <h2 id="datos">Datos del juego</h2>
        <dl>
          <dt>Categoría</dt><dd>{juego.categoria ?? "Sin categoría"}</dd>
          <dt>Editorial</dt><dd>{juego.editorial ?? "Sin registrar"}</dd>
          <dt>Autores</dt><dd>{juego.autores.length ? juego.autores.join(", ") : "Sin registrar"}</dd>
          <dt>Edad</dt><dd>{juego.edad_min ?? "?"}–{juego.edad_max ?? "?"} años</dd>
          <dt>Jugadores</dt><dd>{juego.jugadores_min ?? "?"}–{juego.jugadores_max ?? "?"}</dd>
          <dt>Duración</dt><dd>{juego.duracion_min_minutos ? `${juego.duracion_min_minutos} min aprox.` : "Sin registrar"}</dd>
          <dt>Mecánicas</dt><dd>{juego.mecanicas.join(", ") || "Sin registrar"}</dd>
          <dt>Habilidades</dt><dd>{juego.habilidades.join(", ") || "Sin registrar"}</dd>
          <dt>Descripción</dt><dd>{juego.descripcion ?? "Sin descripción"}</dd>
          <dt>Observaciones de mediación</dt><dd>{juego.observaciones_mediacion ?? "Sin observaciones"}</dd>
        </dl>
      </section>

      <h2 style={{ marginTop: "2rem" }}>Ejemplares</h2>
      {juego.ejemplares.length === 0 ? (
        <p className="aviso">Este juego no tiene ejemplares registrados.</p>
      ) : (
        <table>
          <caption className="skip">Ejemplares físicos de {juego.nombre}</caption>
          <thead>
            <tr><th scope="col">Código QR</th><th scope="col">Estado</th><th scope="col">Piezas esperadas</th><th scope="col">Observaciones</th></tr>
          </thead>
          <tbody>
            {juego.ejemplares.map((e) => (
              <tr key={e.id}>
                <td>{e.codigo_qr}</td>
                <td>{ESTADOS[e.estado] ?? e.estado}</td>
                <td>{e.piezas_esperadas ?? "Sin registrar"}</td>
                <td>{e.observaciones ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
