import Link from "next/link";
import { listarCategorias, listarJuegos, type ResumenJuego } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";
import { claseCategoria, FotoCaja, Icono, Puntos } from "@/components/ui";

export const dynamic = "force-dynamic";

function estadosDe(j: ResumenJuego): string[] {
  return [
    ...Array<string>(j.disponibles).fill("disponible"),
    ...Array<string>(j.prestados).fill("prestado"),
    ...Array<string>(j.en_mantencion).fill("revision"),
  ];
}

export default async function Catalogo({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { q, categoria, error } = await searchParams;
  const [juegos, categorias] = await Promise.all([
    listarJuegos(usuario.id, { texto: q, categoria }),
    listarCategorias(usuario.id),
  ]);
  const puedeEditar = PUEDE_EDITAR_CATALOGO.includes(usuario.rol);

  const enlaceCategoria = (c?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (c) p.set("categoria", c);
    const s = p.toString();
    return s ? `/catalogo?${s}` : "/catalogo";
  };

  return (
    <>
      <section className="acciones-bar" aria-labelledby="titulo">
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginRight: "auto" }}>
          <img src="/brand/dado.png" alt="" width={84} height={84} />
          <div>
            <h1 id="titulo">¿Qué jugamos hoy?</h1>
            <p style={{ margin: 0, color: "var(--gris)", fontWeight: 700 }}>
              {juegos.length} {juegos.length === 1 ? "juego" : "juegos"} en la ludoteca
            </p>
          </div>
        </div>
        {puedeEditar && <Link className="btn" href="/catalogo/nuevo">+ Agregar juego</Link>}
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      <form className="buscador" role="search" action="/catalogo">
        <label htmlFor="q" className="skip">Buscar juego</label>
        <input id="q" name="q" type="search" placeholder="Busca por nombre, categoría o código" defaultValue={q ?? ""} />
        {categoria && <input type="hidden" name="categoria" value={categoria} />}
        <button className="btn btn-verde" type="submit">Buscar</button>
      </form>

      {categorias.length > 0 && (
        <nav aria-label="Filtrar por categoría" className="pastillas" style={{ marginBottom: "1.5rem" }}>
          <Link className={`pastilla ${!categoria ? "activa" : ""}`} href={enlaceCategoria()} aria-current={!categoria ? "page" : undefined}>Todas</Link>
          {categorias.map((c) => (
            <Link
              key={c}
              className={`pastilla ${categoria === c ? "activa" : ""}`}
              href={enlaceCategoria(c)}
              aria-current={categoria === c ? "page" : undefined}
            >
              {c}
            </Link>
          ))}
        </nav>
      )}

      {juegos.length === 0 ? (
        <div className="aviso vacio" style={{ display: "block" }}>
          <img src="/brand/dado.png" alt="" />
          <p>
            No encontramos juegos{q ? ` para “${q}”` : ""}{categoria ? ` en ${categoria}` : ""}.
          </p>
          {puedeEditar && <Link className="btn" href="/catalogo/nuevo">Agrega el primero</Link>}
        </div>
      ) : (
        <ul className="catalogo">
          {juegos.map((j) => (
            <li key={j.id} style={{ display: "flex" }}>
              <Link className="tarjeta" href={`/catalogo/${encodeURIComponent(j.codigo_interno)}`}>
                <FotoCaja url={j.foto_url} nombre={j.nombre} />
                <div className={`banda ${claseCategoria(j.categoria)}`}>
                  <span className="cat">{j.categoria ?? "Sin categoría"}</span>
                  <span className="codigo-chip">{j.codigo_interno}</span>
                </div>
                <div className="cuerpo">
                  <h2>{j.nombre}</h2>
                  <div className="datos">
                    <span>
                      <Icono tipo="grupo" />
                      {j.jugadores_min != null && j.jugadores_max != null
                        ? `${j.jugadores_min}–${j.jugadores_max} jugadores`
                        : "Jugadores sin registrar"}
                    </span>
                    <span>
                      <Icono tipo="persona" />
                      {j.edad_min != null && j.edad_max != null ? `${j.edad_min}–${j.edad_max} años` : "Edad sin registrar"}
                    </span>
                    {j.duracion_min_minutos != null && (
                      <span>
                        <Icono tipo="reloj" />
                        {j.duracion_min_minutos} min
                      </span>
                    )}
                  </div>
                  <Puntos estados={estadosDe(j)} />
                  <p className="resumen-disp">
                    {j.disponibles} {j.disponibles === 1 ? "disponible" : "disponibles"}
                    {" · "}
                    {j.prestados} {j.prestados === 1 ? "prestado" : "prestados"}
                    {" · "}
                    de {j.total} {j.total === 1 ? "ejemplar" : "ejemplares"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
