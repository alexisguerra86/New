import Link from "next/link";
import { notFound } from "next/navigation";
import { agregarEjemplar, cambiarEstado } from "@/acciones";
import { ESTADOS_MANUALES } from "@/lib/inventario";
import { obtenerJuego } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

const ETIQUETA: Record<string, string> = {
  ...ESTADOS_MANUALES,
  prestado: "Prestado",
};

export default async function FichaJuego({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { codigo: raw } = await params;
  const { error, ok } = await searchParams;
  const codigo = decodeURIComponent(raw);
  const juego = await obtenerJuego(codigo);
  if (!juego) notFound();
  const accionEjemplar = agregarEjemplar.bind(null, codigo);
  const accionEstado = cambiarEstado.bind(null, codigo);

  return (
    <>
      <p><Link href="/catalogo">← Volver al catálogo</Link></p>
      <div className="acciones-bar">
        <h1 style={{ marginRight: "auto" }}>{juego.nombre}</h1>
        <Link className="btn btn-sec" href={`/catalogo/${encodeURIComponent(codigo)}/editar`}>Editar datos</Link>
      </div>
      <p className="codigo">{juego.codigo_interno}</p>
      {error && <p className="error" role="alert">{error}</p>}
      {ok && <p className="exito" role="status">{ok}</p>}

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
        <p className="aviso">Este juego todavía no tiene ejemplares. Agrega el primero abajo.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table>
            <caption className="skip">Ejemplares físicos de {juego.nombre}</caption>
            <thead>
              <tr>
                <th scope="col">Código QR</th>
                <th scope="col">Estado</th>
                <th scope="col">Piezas</th>
                <th scope="col">Observaciones</th>
                <th scope="col">Cambiar estado</th>
              </tr>
            </thead>
            <tbody>
              {juego.ejemplares.map((e) => {
                const cambiable = e.estado !== "prestado";
                return (
                  <tr key={e.id}>
                    <td>{e.codigo_qr}</td>
                    <td>{ETIQUETA[e.estado] ?? e.estado}</td>
                    <td>{e.piezas_esperadas ?? "Sin registrar"}</td>
                    <td>{e.observaciones ?? ""}</td>
                    <td>
                      {cambiable ? (
                        <form action={accionEstado} className="inline">
                          <input type="hidden" name="codigo_qr" value={e.codigo_qr} />
                          <label htmlFor={`estado-${e.id}`} className="skip">Nuevo estado de {e.codigo_qr}</label>
                          <select id={`estado-${e.id}`} name="estado" defaultValue={e.estado}>
                            {Object.entries(ESTADOS_MANUALES).map(([v, l]) => (
                              <option key={v} value={v}>{l}</option>
                            ))}
                          </select>
                          <button className="btn btn-sec" type="submit">Guardar</button>
                        </form>
                      ) : (
                        <span>Con préstamo abierto</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="ficha" aria-labelledby="nuevo-ejemplar" style={{ marginTop: "1.5rem" }}>
        <h2 id="nuevo-ejemplar">Agregar ejemplar</h2>
        <form action={accionEjemplar} className="fila" style={{ alignItems: "end" }}>
          <div>
            <label htmlFor="codigo_qr">Código QR (opcional)</label>
            <input id="codigo_qr" name="codigo_qr" className="campo" placeholder="Si se deja vacío, se genera" />
          </div>
          <div>
            <label htmlFor="codigo_barras">Código de barras (opcional)</label>
            <input id="codigo_barras" name="codigo_barras" className="campo" />
          </div>
          <div>
            <label htmlFor="piezas">Piezas esperadas</label>
            <input id="piezas" name="piezas" inputMode="numeric" className="campo" />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor="observaciones">Observaciones</label>
            <input id="observaciones" name="observaciones" className="campo" />
          </div>
          <div>
            <button className="btn" type="submit">Agregar ejemplar</button>
          </div>
        </form>
      </section>
    </>
  );
}
