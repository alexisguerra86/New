import Link from "next/link";
import { listarCategorias, listarJuegos } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

export default async function Catalogo({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string }>;
}) {
  const { q, categoria } = await searchParams;
  const [juegos, categorias] = await Promise.all([
    listarJuegos({ texto: q, categoria }),
    listarCategorias(),
  ]);
  const enlaceCategoria = (c?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (c) p.set("categoria", c);
    const s = p.toString();
    return s ? `/catalogo?${s}` : "/catalogo";
  };

  return (
    <>
      <div className="acciones-bar">
        <h1 style={{ marginRight: "auto" }}>Catálogo de juegos</h1>
        <Link className="btn" href="/catalogo/nuevo">+ Agregar juego</Link>
      </div>

      <form className="buscador" role="search" action="/catalogo">
        <label htmlFor="q" className="skip">Buscar juego</label>
        <input id="q" name="q" type="search" placeholder="Nombre, categoría o código" defaultValue={q ?? ""} />
        {categoria && <input type="hidden" name="categoria" value={categoria} />}
        <button className="btn" type="submit">Buscar</button>
      </form>

      {categorias.length > 0 && (
        <nav aria-label="Filtrar por categoría" className="chips" style={{ marginBottom: "1rem" }}>
          <Link className={`chip ${!categoria ? "filtro-activo" : ""}`} href={enlaceCategoria()} aria-current={!categoria ? "page" : undefined}>Todas</Link>
          {categorias.map((c) => (
            <Link
              key={c}
              className={`chip ${categoria === c ? "filtro-activo" : ""}`}
              href={enlaceCategoria(c)}
              aria-current={categoria === c ? "page" : undefined}
            >
              {c}
            </Link>
          ))}
        </nav>
      )}

      {juegos.length === 0 ? (
        <p className="aviso">
          No encontramos juegos{q ? ` para “${q}”` : ""}{categoria ? ` en ${categoria}` : ""}.
          {" "}<Link href="/catalogo/nuevo">Agrega el primero</Link>.
        </p>
      ) : (
        <ul className="grid" style={{ listStyle: "none", padding: 0 }}>
          {juegos.map((j) => (
            <li key={j.id}>
              <Link className="tarjeta" href={`/catalogo/${encodeURIComponent(j.codigo_interno)}`}>
                <span className="codigo">{j.codigo_interno}{j.categoria ? ` · ${j.categoria}` : ""}</span>
                <h2>{j.nombre}</h2>
                <p>
                  {j.jugadores_min != null && j.jugadores_max != null
                    ? `${j.jugadores_min}–${j.jugadores_max} jugadores`
                    : "Jugadores sin registrar"}
                  {" · "}
                  {j.edad_min != null && j.edad_max != null ? `${j.edad_min}–${j.edad_max} años` : "Edad sin registrar"}
                </p>
                <div className="chips" aria-label="Disponibilidad">
                  <span className="chip ok">{j.disponibles} {j.disponibles === 1 ? "disponible" : "disponibles"}</span>
                  <span className="chip prestado">{j.prestados} {j.prestados === 1 ? "prestado" : "prestados"}</span>
                  {j.en_mantencion > 0 && <span className="chip mant">{j.en_mantencion} en revisión o mantención</span>}
                  <span className="chip">de {j.total} {j.total === 1 ? "ejemplar" : "ejemplares"}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
