"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { agregarEjemplar, cambiarEstadoEjemplar, obtenerJuego, type Copia, type Juego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";
import { claseCategoria, ETIQUETA_ESTADO, FotoCaja, Puntos } from "@/components/ui";

function Ficha() {
  const params = useSearchParams();
  const codigo = params.get("codigo") ?? "";
  const { usuario } = useUsuario();
  const [juego, setJuego] = useState<Juego | null>(null);
  const [copias, setCopias] = useState<Copia[]>([]);
  const [cargado, setCargado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [qr, setQr] = useState("");
  const [cb, setCb] = useState("");
  const [piezas, setPiezas] = useState("");
  const [obs, setObs] = useState("");

  const puedeEditar = usuario ? PUEDE_EDITAR_CATALOGO.includes(usuario.rol) : false;

  async function cargar() {
    if (!codigo) { setCargado(true); return; }
    try {
      const r = await obtenerJuego(codigo);
      setJuego(r?.juego ?? null);
      setCopias(r?.copias ?? []);
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    }
    setCargado(true);
  }

  useEffect(() => { cargar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [codigo]);

  async function agregar(e: FormEvent) {
    e.preventDefault();
    if (!juego) return;
    const pz = piezas.trim();
    if (pz && !/^\d+$/.test(pz)) { setAviso({ tipo: "error", texto: "Las piezas deben ser un número." }); return; }
    const r = await agregarEjemplar(juego.codigo_interno, qr.trim() || null, cb.trim() || null, pz ? Number(pz) : null, obs.trim() || null);
    if (!r.ok) { setAviso({ tipo: "error", texto: r.error }); return; }
    setAviso({ tipo: "ok", texto: `Ejemplar agregado con código ${r.datos}.` });
    setQr(""); setCb(""); setPiezas(""); setObs("");
    cargar();
  }

  async function cambiar(c: Copia, nuevo: string) {
    if (nuevo === c.estado) return;
    const r = await cambiarEstadoEjemplar(c.codigo_qr, nuevo, null);
    if (!r.ok) { setAviso({ tipo: "error", texto: r.error }); return; }
    setAviso({ tipo: "ok", texto: `Estado de ${c.codigo_qr} actualizado.` });
    cargar();
  }

  if (!cargado) return <p role="status">Cargando…</p>;
  if (!juego) return <p className="error" role="alert">No encontramos ese juego.</p>;

  const puntos = copias.filter((c) => c.estado_efectivo !== "dado_baja" && c.estado_efectivo !== "extraviado").map((c) => (c.estado_efectivo === "mantencion" ? "revision" : c.estado_efectivo));
  return (
    <>
      <p><a href="/catalogo/">← Volver al catálogo</a></p>
      {aviso && <p className={aviso.tipo === "ok" ? "exito" : "error"} role={aviso.tipo === "ok" ? "status" : "alert"}>{aviso.texto}</p>}

      <section className="ficha-cabecera">
        <div className={`franja ${claseCategoria(juego.categoria)}`}>
          <span className="cat">{juego.categoria ?? "Sin categoría"}</span>
          <span className="codigo-chip">{juego.codigo_interno}</span>
        </div>
        <div className="ficha-cuerpo">
          <FotoCaja url={juego.foto_url} nombre={juego.nombre} grande />
          <div>
            <h1>{juego.nombre}</h1>
            {juego.editorial && <p>Editorial: {juego.editorial}</p>}
            {juego.autores.length > 0 && <p>Autoría: {juego.autores.join(", ")}</p>}
            {puedeEditar && <p><a className="btn btn-sec btn-chico" href={`/catalogo/editar/?codigo=${encodeURIComponent(juego.codigo_interno)}`}>Editar juego</a>{" "}<a className="btn btn-sec btn-chico" href={`/catalogo/editar/?codigo=${encodeURIComponent(juego.codigo_interno)}#completar`}>Completar datos</a></p>}
          </div>
        </div>
      </section>

      <section className="seccion">
        <h2>Ejemplares físicos</h2>
        <p className="muted">Cada copia tiene su propio código.</p>
        <Puntos estados={puntos} />
        <ul className="ejemplares">
          {copias.map((c) => (
            <li key={c.id} className="ejemplar">
              <span className="qr">{c.codigo_qr}</span>
              <span>
                {c.estado_efectivo === "prestado" ? (
                  <>Prestado{c.prestado_a ? ` a ${c.prestado_a}` : ""}{c.fecha_prevista ? ` · vence el ${c.fecha_prevista}` : ""}</>
                ) : (
                  ETIQUETA_ESTADO[c.estado_efectivo]?.texto ?? c.estado_efectivo
                )}
              </span>
              {puedeEditar && c.estado_efectivo !== "prestado" && (
                <select aria-label={`Nuevo estado de ${c.codigo_qr}`} defaultValue={c.estado} onChange={(e) => cambiar(c, e.target.value)}>
                  {["disponible", "revision", "mantencion", "extraviado", "dado_baja"].map((s) => (
                    <option key={s} value={s}>{ETIQUETA_ESTADO[s]?.texto ?? s}</option>
                  ))}
                </select>
              )}
            </li>
          ))}
        </ul>
      </section>

      {puedeEditar && (
        <form className="formulario seccion" onSubmit={agregar}>
          <h2 style={{ margin: 0 }}>Agregar ejemplar</h2>
          <div className="fila">
            <div><label htmlFor="codigo_qr">Código QR (opcional)</label><input id="codigo_qr" className="campo" value={qr} onChange={(e) => setQr(e.target.value)} placeholder="Si se deja vacío, se genera" /></div>
            <div><label htmlFor="codigo_barras_copia">Código de barras de la copia (opcional)</label><input id="codigo_barras_copia" className="campo" inputMode="numeric" value={cb} onChange={(e) => setCb(e.target.value)} /></div>
            <div><label htmlFor="piezas">Piezas esperadas</label><input id="piezas" className="campo" inputMode="numeric" value={piezas} onChange={(e) => setPiezas(e.target.value)} /></div>
          </div>
          <div><label htmlFor="observaciones">Observaciones</label><input id="observaciones" className="campo" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
          <div><button className="btn btn-verde" type="submit">Agregar ejemplar</button></div>
        </form>
      )}
    </>
  );
}

export default function Pagina() {
  return <Protegido><Suspense fallback={<p>Cargando…</p>}><Ficha /></Suspense></Protegido>;
}
