import Link from "next/link";
import { listarJuegos } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

export default async function Catalogo({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const juegos = await listarJuegos(q);

  return (
    <>
      <h1>Catálogo de juegos</h1>
      <form className="buscador" role="search" action="/catalogo">
        <label htmlFor="q" className="skip">Buscar juego</label>
        <input id="q" name="q" type="search" placeholder="Nombre, categoría o código" defaultValue={q ?? ""} />
        <button className="btn" type="submit">Buscar</button>
      </form>

      {juegos.length === 0 ? (
        <p className="aviso">No encontramos juegos{q ? ` para “${q}”` : ""}. Revisa la búsqueda o agrega juegos al catálogo.</p>
      ) : (
        <ul className="grid" style={{ listStyle: "none", padding: 0 }}>
          {juegos.map((j) => (
            <li key={j.id}>
              <Link className="tarjeta" href={`/catalogo/${encodeURIComponent(j.codigo_interno)}`}>
                <span className="codigo">{j.codigo_interno}{j.categoria ? ` · ${j.categoria}` : ""}</span>
                <h2>{j.nombre}</h2>
                <p>
                  {j.jugadores_min ?? "?"}–{j.jugadores_max ?? "?"} jugadores · {j.edad_min ?? "?"}–{j.edad_max ?? "?"} años
                </p>
                <div className="chips" aria-label="Disponibilidad">
                  <span className="chip ok">{j.disponibles} disponibles</span>
                  <span className="chip prestado">{j.prestados} prestados</span>
                  {j.en_mantencion > 0 && <span className="chip mant">{j.en_mantencion} en revisión</span>}
                  <span className="chip">de {j.total} ejemplares</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
