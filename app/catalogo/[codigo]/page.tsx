import Link from "next/link";
import { notFound } from "next/navigation";
import { agregarEjemplar, cambiarEstado } from "@/acciones";
import { ESTADOS_MANUALES } from "@/lib/inventario";
import { obtenerJuego } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";
import { claseCategoria, ETIQUETA_ESTADO, FotoCaja, Puntos } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function FichaJuego({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { codigo: raw } = await params;
  const { error, ok } = await searchParams;
  const codigo = decodeURIComponent(raw);
  const juego = await obtenerJuego(usuario.id, codigo);
  if (!juego) notFound();

  const puedeEditar = PUEDE_EDITAR_CATALOGO.includes(usuario.rol);
  const accionEjemplar = agregarEjemplar.bind(null, codigo);
  const accionEstado = cambiarEstado.bind(null, codigo);
  const cuenta = (e: string) => juego.ejemplares.filter((x) => x.estado === e).length;
  const disponibles = cuenta("disponible");
  const prestados = cuenta("prestado");
  const revision = juego.ejemplares.filter((x) => x.estado === "revision" || x.estado === "mantencion").length;
  const total = juego.ejemplares.filter((x) => x.estado !== "dado_baja" && x.estado !== "extraviado").length;

  return (
    <>
      <p className="migas"><Link href="/catalogo">← Volver al catálogo</Link></p>
      {error && <p className="error" role="alert">{error}</p>}
      {ok && <p className="exito" role="status">{ok}</p>}

      <article className="ficha-cabecera" aria-labelledby="nombre-juego">
        <div className={`franja ${claseCategoria(juego.categoria)}`}>
          <div>
            <p className="cod" style={{ margin: 0 }}>
              {juego.codigo_interno} · {juego.categoria ?? "Sin categoría"}
            </p>
            <h1 id="nombre-juego" style={{ fontSize: "clamp(2rem, 5vw, 3rem)" }}>{juego.nombre}</h1>
            {puedeEditar && (
              <p style={{ margin: ".6rem 0 0" }}>
                <Link className="btn btn-sec btn-chico" href={`/catalogo/${encodeURIComponent(codigo)}/editar`}>Editar datos</Link>
              </p>
            )}
          </div>
          <FotoCaja url={juego.foto_url} nombre={juego.nombre} grande />
        </div>

        <div className="cuerpo">
          <div className="stats" aria-label="Disponibilidad">
            <div className="stat disp"><div className="num">{disponibles}</div><div className="et">Disponibles</div></div>
            <div className="stat pres"><div className="num">{prestados}</div><div className="et">Prestados</div></div>
            <div className="stat revi"><div className="num">{revision}</div><div className="et">En revisión o mantención</div></div>
            <div className="stat tot"><div className="num">{total}</div><div className="et">Ejemplares en circulación</div></div>
          </div>

          <dl className="info-lista">
            <div><dt>Editorial</dt><dd>{juego.editorial ?? "Sin registrar"}</dd></div>
            <div><dt>Autores</dt><dd>{juego.autores.length ? juego.autores.join(", ") : "Sin registrar"}</dd></div>
            <div><dt>Edad</dt><dd>{juego.edad_min != null && juego.edad_max != null ? `${juego.edad_min}–${juego.edad_max} años` : "Sin registrar"}</dd></div>
            <div><dt>Jugadores</dt><dd>{juego.jugadores_min != null && juego.jugadores_max != null ? `${juego.jugadores_min}–${juego.jugadores_max}` : "Sin registrar"}</dd></div>
            <div><dt>Duración</dt><dd>{juego.duracion_min_minutos ? `${juego.duracion_min_minutos} min aprox.` : "Sin registrar"}</dd></div>
            <div><dt>Mecánicas</dt><dd>{juego.mecanicas.join(", ") || "Sin registrar"}</dd></div>
            <div><dt>Habilidades</dt><dd>{juego.habilidades.join(", ") || "Sin registrar"}</dd></div>
            <div><dt>Descripción</dt><dd>{juego.descripcion ?? "Sin descripción"}</dd></div>
            <div><dt>Observaciones de mediación</dt><dd>{juego.observaciones_mediacion ?? "Sin observaciones"}</dd></div>
          </dl>
        </div>
      </article>

      <section className="seccion" aria-labelledby="ejemplares-titulo">
        <h2 id="ejemplares-titulo">Ejemplares físicos</h2>
        <p style={{ margin: "0 0 1rem" }}>
          Cada copia tiene su propio código. <Puntos estados={juego.ejemplares.map((e) => e.estado === "mantencion" ? "revision" : e.estado)} />
        </p>

        {juego.ejemplares.length === 0 ? (
          <div className="aviso vacio" style={{ display: "block" }}>
            <p>Este juego todavía no tiene ejemplares.</p>
          </div>
        ) : (
          <ul className="ejemplares">
            {juego.ejemplares.map((e) => {
              const etiqueta = ETIQUETA_ESTADO[e.estado] ?? { texto: e.estado, punto: "libre" };
              const cambiable = e.estado !== "prestado" && puedeEditar;
              return (
                <li key={e.id} className="ejemplar">
                  <span className="qr">{e.codigo_qr}</span>
                  <span className="etiqueta-estado">
                    <span className={`punto ${etiqueta.punto}`} aria-hidden="true" />
                    {etiqueta.texto}
                  </span>
                  <span>Piezas: {e.piezas_esperadas ?? "sin registrar"}</span>
                  {e.observaciones && <span style={{ color: "var(--gris)" }}>{e.observaciones}</span>}
                  {cambiable && (
                    <form action={accionEstado} className="inline">
                      <input type="hidden" name="codigo_qr" value={e.codigo_qr} />
                      <label htmlFor={`estado-${e.id}`} className="skip">Nuevo estado de {e.codigo_qr}</label>
                      <select id={`estado-${e.id}`} name="estado" defaultValue={e.estado}>
                        {Object.entries(ESTADOS_MANUALES).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                      <button className="btn btn-sec btn-chico" type="submit">Cambiar</button>
                    </form>
                  )}
                  {e.estado === "prestado" && <span style={{ fontWeight: 700 }}>Tiene un préstamo abierto.</span>}
                </li>
              );
            })}
          </ul>
        )}

        {puedeEditar && (
          <form action={accionEjemplar} className="formulario seccion" aria-labelledby="nuevo-ejemplar">
            <h2 id="nuevo-ejemplar" style={{ margin: 0 }}>Agregar ejemplar</h2>
            <div className="fila">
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
            </div>
            <div>
              <label htmlFor="observaciones">Observaciones</label>
              <input id="observaciones" name="observaciones" className="campo" />
            </div>
            <div>
              <button className="btn" type="submit">Agregar ejemplar</button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
