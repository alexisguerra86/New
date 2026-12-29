"use client";

import { useEffect, useMemo, useState } from "react";
import { listarCategorias, listarCopiasDeJuegos, listarJuegos, CONFIGURADO } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";
import { claseCategoria, FotoCaja, Icono, Puntos } from "@/components/ui";

type Tarjeta = Awaited<ReturnType<typeof listarJuegos>>[number] & { estados: string[]; disponibles: number; prestados: number; en_mantencion: number };

function Catalogo() {
  const { usuario } = useUsuario();
  const [juegos, setJuegos] = useState<Tarjeta[] | null>(null);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [lista, cats] = await Promise.all([listarJuegos(), listarCategorias()]);
        const copias = await listarCopiasDeJuegos(lista.map((j) => j.id));
        const porJuego = new Map<string, string[]>();
        for (const c of copias) porJuego.set(c.juego_id, [...(porJuego.get(c.juego_id) ?? []), c.estado_efectivo]);
        setJuegos(lista.map((j) => {
          const estados = porJuego.get(j.id) ?? [];
          return {
            ...j,
            estados: estados.map((e) => (e === "mantencion" ? "revision" : e)).filter((e) => e !== "dado_baja" && e !== "extraviado"),
            disponibles: estados.filter((e) => e === "disponible").length,
            prestados: estados.filter((e) => e === "prestado").length,
            en_mantencion: estados.filter((e) => e === "mantencion" || e === "revision").length,
          };
        }));
        setCategorias(cats);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  const visibles = useMemo(() => {
    if (!juegos) return [];
    const t = texto.trim().toLowerCase();
    return juegos.filter((j) =>
      (!categoria || j.categoria === categoria) &&
      (!t || j.nombre.toLowerCase().includes(t) || j.codigo_interno.toLowerCase().includes(t) || (j.categoria ?? "").toLowerCase().includes(t)));
  }, [juegos, texto, categoria]);

  const puedeEditar = usuario ? PUEDE_EDITAR_CATALOGO.includes(usuario.rol) : false;

  if (!CONFIGURADO) return <p className="error" role="alert">Falta conectar la base de datos en la configuración de la publicación.</p>;

  return (
    <>
      <section className="acciones-bar" aria-labelledby="titulo">
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginRight: "auto" }}>
          <img src="/brand/dado.png" alt="" width={84} height={84} />
          <div>
            <h1 id="titulo">¿Qué jugamos hoy?</h1>
            <p style={{ margin: 0, color: "var(--gris)", fontWeight: 700 }}>
              {juegos ? `${juegos.length} ${juegos.length === 1 ? "juego" : "juegos"} en la ludoteca` : "Cargando…"}
            </p>
          </div>
        </div>
        {puedeEditar && <a className="btn" href="/catalogo/nuevo/">+ Agregar juego</a>}
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      <form className="buscador" role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="q" className="skip">Buscar juego</label>
        <input id="q" name="q" type="search" placeholder="Busca por nombre, categoría o código" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button className="btn btn-verde" type="submit">Buscar</button>
      </form>

      {categorias.length > 0 && (
        <nav aria-label="Filtrar por categoría" className="pastillas" style={{ marginBottom: "1.5rem" }}>
          <button type="button" className={`pastilla ${!categoria ? "activa" : ""}`} aria-pressed={!categoria} onClick={() => setCategoria("")}>Todas</button>
          {categorias.map((c) => (
            <button key={c} type="button" className={`pastilla ${categoria === c ? "activa" : ""}`} aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c}</button>
          ))}
        </nav>
      )}

      {juegos && visibles.length === 0 && (
        <div className="aviso vacio" style={{ display: "block" }}>
          <img src="/brand/dado.png" alt="" />
          <p>No encontramos juegos{texto ? ` para “${texto}”` : ""}{categoria ? ` en ${categoria}` : ""}.</p>
          {puedeEditar && <a className="btn" href="/catalogo/nuevo/">Agrega el primero</a>}
        </div>
      )}

      {visibles.length > 0 && (
        <ul className="catalogo">
          {visibles.map((j) => (
            <li key={j.id} style={{ display: "flex" }}>
              <a className="tarjeta" href={`/catalogo/ficha/?codigo=${encodeURIComponent(j.codigo_interno)}`}>
                <FotoCaja url={j.foto_url} nombre={j.nombre} />
                <div className={`banda ${claseCategoria(j.categoria)}`}>
                  <span className="cat">{j.categoria ?? "Sin categoría"}</span>
                  <span className="codigo-chip">{j.codigo_interno}</span>
                </div>
                <div className="cuerpo">
                  <h2>{j.nombre}</h2>
                  <div className="datos">
                    <span><Icono tipo="grupo" />{j.jugadores_min != null && j.jugadores_max != null ? `${j.jugadores_min}–${j.jugadores_max} jugadores` : "Jugadores sin registrar"}</span>
                    <span><Icono tipo="persona" />{j.edad_min != null && j.edad_max != null ? `${j.edad_min}–${j.edad_max} años` : "Edad sin registrar"}</span>
                    {j.duracion_min_minutos != null && <span><Icono tipo="reloj" />{j.duracion_min_minutos} min</span>}
                  </div>
                  <Puntos estados={j.estados} />
                  <p className="resumen-disp">
                    {j.disponibles} {j.disponibles === 1 ? "disponible" : "disponibles"} · {j.prestados} {j.prestados === 1 ? "prestado" : "prestados"} · de {j.estados.length} {j.estados.length === 1 ? "ejemplar" : "ejemplares"}
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function Pagina() {
  return <Protegido><Catalogo /></Protegido>;
}
