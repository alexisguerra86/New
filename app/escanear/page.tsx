import Link from "next/link";
import Escaner from "@/components/Escaner";
import { agregarCopiaPorCodigoBarras } from "@/acciones";
import { buscarJuegoPorCodigoBarras, obtenerJuego } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function Escanear({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const { codigo: raw, error } = await searchParams;
  const codigo = (raw ?? "").trim().slice(0, 64);
  const juego = codigo ? await buscarJuegoPorCodigoBarras(usuario.id, codigo) : null;
  const detalle = juego ? await obtenerJuego(usuario.id, juego.codigo_interno) : null;

  return (
    <>
      <h1>Escanear juego</h1>
      <p style={{ marginTop: 0 }}>
        Escanea el código de barras de la caja. Si el juego ya está en la ludoteca, puedes agregar otra copia.
        Si no está, lo registramos.
      </p>
      {error && <p className="error" role="alert">{error}</p>}

      <Escaner />

      <form action="/escanear" className="formulario" style={{ marginTop: "1rem" }} role="search">
        <div>
          <label htmlFor="codigo"><strong>¿No se puede con la cámara? Escribe el código o usa un lector USB</strong></label>
          <input id="codigo" name="codigo" inputMode="numeric" className="campo" autoComplete="off" defaultValue={codigo} placeholder="Número del código de barras" />
        </div>
        <div>
          <button className="btn btn-verde" type="submit">Buscar código</button>
        </div>
      </form>

      {codigo && !juego && (
        <section className="formulario seccion" aria-labelledby="no-existe">
          <h2 id="no-existe" style={{ margin: 0 }}>Este juego no está en la ludoteca</h2>
          <p style={{ margin: 0 }}>Código leído: <strong>{codigo}</strong></p>
          <div>
            <Link className="btn" href={`/catalogo/nuevo?codigo_barras=${encodeURIComponent(codigo)}`}>Registrar juego nuevo</Link>
          </div>
        </section>
      )}

      {juego && detalle && (
        <section className="formulario seccion" aria-labelledby="existe">
          <h2 id="existe" style={{ margin: 0 }}>Ya está en la ludoteca: {juego.nombre}</h2>
          <p style={{ margin: 0 }}>
            {detalle.codigo_interno} · tiene {detalle.ejemplares.length} {detalle.ejemplares.length === 1 ? "copia" : "copias"} registradas.
          </p>
          <form action={agregarCopiaPorCodigoBarras} className="fila" style={{ alignItems: "end" }}>
            <input type="hidden" name="codigo_barras" value={codigo} />
            <div>
              <label htmlFor="codigo_qr">Código QR de la copia (opcional)</label>
              <input id="codigo_qr" name="codigo_qr" className="campo" placeholder="Si se deja vacío, se genera" />
            </div>
            <div>
              <label htmlFor="codigo_barras_copia">Código de barras de la copia (opcional)</label>
              <input id="codigo_barras_copia" name="codigo_barras_copia" inputMode="numeric" className="campo" />
            </div>
            <div>
              <label htmlFor="piezas">Piezas esperadas</label>
              <input id="piezas" name="piezas" inputMode="numeric" className="campo" />
            </div>
            <div>
              <button className="btn" type="submit">Agregar otra copia</button>
            </div>
          </form>
          <p style={{ margin: 0 }}>
            <Link href={`/catalogo/${encodeURIComponent(detalle.codigo_interno)}`}>Ver la ficha del juego</Link>
          </p>
        </section>
      )}
    </>
  );
}
