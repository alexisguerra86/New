"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Escaner from "@/components/Escaner";
import { agregarEjemplar, buscarJuegoPorCodigoBarras, type Juego } from "@/lib/api";
import { Protegido, PUEDE_EDITAR_CATALOGO, useUsuario } from "@/lib/sesion";

function Escanear() {
  const params = useSearchParams();
  const codigo = (params.get("codigo") ?? "").trim().slice(0, 64);
  const { usuario } = useUsuario();
  const [juego, setJuego] = useState<Juego | null | undefined>(undefined);
  const [manual, setManual] = useState(codigo);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [qr, setQr] = useState("");
  const [cbCopia, setCbCopia] = useState("");
  const [piezas, setPiezas] = useState("");

  useEffect(() => {
    if (!codigo) { setJuego(undefined); return; }
    buscarJuegoPorCodigoBarras(codigo).then(setJuego).catch((e) => setAviso({ tipo: "error", texto: (e as Error).message }));
  }, [codigo]);

  if (usuario && !PUEDE_EDITAR_CATALOGO.includes(usuario.rol)) {
    return <p className="error" role="alert">Tu rol no permite escanear juegos.</p>;
  }

  async function agregar(e: FormEvent) {
    e.preventDefault();
    if (!juego) return;
    const pz = piezas.trim();
    if (pz && !/^\d+$/.test(pz)) { setAviso({ tipo: "error", texto: "Las piezas deben ser un número." }); return; }
    const r = await agregarEjemplar(juego.codigo_interno, qr.trim() || null, cbCopia.trim() || null, pz ? Number(pz) : null, null);
    if (!r.ok) { setAviso({ tipo: "error", texto: r.error }); return; }
    setAviso({ tipo: "ok", texto: `Copia agregada con código ${r.datos}.` });
    setQr(""); setCbCopia(""); setPiezas("");
  }

  return (
    <>
      <h1>Escanear juego</h1>
      <p style={{ marginTop: 0 }}>Escanea el código de barras de la caja. Si el juego ya está en la ludoteca, puedes agregar otra copia. Si no está, lo registramos.</p>
      {aviso && <p className={aviso.tipo === "ok" ? "exito" : "error"} role={aviso.tipo === "ok" ? "status" : "alert"}>{aviso.texto}</p>}

      <Escaner destino="/escanear/" />

      <form className="formulario" style={{ marginTop: "1rem" }} role="search" onSubmit={(e) => { e.preventDefault(); window.location.assign(`/escanear/?codigo=${encodeURIComponent(manual.trim())}`); }}>
        <div>
          <label htmlFor="codigo"><strong>¿No se puede con la cámara? Escribe el código o usa un lector USB</strong></label>
          <input id="codigo" name="codigo" inputMode="numeric" className="campo" autoComplete="off" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Número del código de barras" />
        </div>
        <div><button className="btn btn-verde" type="submit">Buscar código</button></div>
      </form>

      {codigo && juego === null && (
        <section className="formulario seccion" aria-labelledby="no-existe">
          <h2 id="no-existe" style={{ margin: 0 }}>Este juego no está en la ludoteca</h2>
          <p style={{ margin: 0 }}>Código leído: <strong>{codigo}</strong></p>
          <div><a className="btn" href={`/catalogo/nuevo/?codigo_barras=${encodeURIComponent(codigo)}`}>Registrar juego nuevo</a></div>
        </section>
      )}

      {codigo && juego && (
        <form className="formulario seccion" onSubmit={agregar}>
          <h2 style={{ margin: 0 }}>Ya está en la ludoteca: {juego.nombre}</h2>
          <p style={{ margin: 0 }}>{juego.codigo_interno}</p>
          <div className="fila">
            <div><label htmlFor="codigo_qr">Código QR de la copia (opcional)</label><input id="codigo_qr" className="campo" value={qr} onChange={(e) => setQr(e.target.value)} placeholder="Si se deja vacío, se genera" /></div>
            <div><label htmlFor="codigo_barras_copia">Código de barras de la copia (opcional)</label><input id="codigo_barras_copia" className="campo" inputMode="numeric" value={cbCopia} onChange={(e) => setCbCopia(e.target.value)} /></div>
            <div><label htmlFor="piezas">Piezas esperadas</label><input id="piezas" className="campo" inputMode="numeric" value={piezas} onChange={(e) => setPiezas(e.target.value)} /></div>
          </div>
          <div><button className="btn" type="submit">Agregar otra copia</button></div>
          <p style={{ margin: 0 }}><a href={`/catalogo/ficha/?codigo=${encodeURIComponent(juego.codigo_interno)}`}>Ver la ficha del juego</a></p>
        </form>
      )}
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_EDITAR_CATALOGO}><Suspense fallback={<p>Cargando…</p>}><Escanear /></Suspense></Protegido>;
}
